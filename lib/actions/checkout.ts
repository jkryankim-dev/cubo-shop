"use server";

// =====================================================================
// 결제·주문 Server Actions (무통장입금 단일 결제)
//
// 흐름:
//   1) createPendingOrderAction: 사업자 승인 회원만, 재고 차감 + 주문 생성
//      → status="pending", paymentMethod="BANK_TRANSFER", 회사 계좌 스냅샷 박음
//      → 즉시 ERP webhook 호출 → ERP 에 "접수대기" 로 미러링
//   2) 고객이 회사 법인계좌로 입금
//   3) adminUpdateOrderAction: 관리자가 /admin/orders/{id} 상태 드롭다운에서
//      입금확인(→paid)·발송(→shipped) 처리 + 알림톡 + ERP webhook
//   4) cancelMyPendingOrderAction: 고객이 직접 취소 시 재고 복원 + cancelled
//
// ⚠️ 2026-08: 입금 대기 6시간 자동취소 폐지.
//    pending 은 "결제 대기" 가 아니라 "주문 접수" 를 뜻하며, ERP 가 이를 접수대기로
//    미러링한다. 시간 경과로 상태를 자동 변경하면 ERP 와 재고가 어긋나므로
//    절대 되살리지 말 것.
//
// ⚠️ 상태를 바꾸는 코드를 새로 추가하면 notifyErpOrderSync 호출도 반드시 같이 붙일 것.
//    ERP 엔 폴링이 없어 이 webhook 이 유일한 트리거다 (2026-08-11 사고).
// =====================================================================

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import {
  sendBankTransferRequestedAlimtalk,
  sendCancelledAlimtalk,
  sendPaymentConfirmedAlimtalk,
} from "@/lib/alimtalk";
import { logServerError } from "@/lib/error-logger";
import { readPointBalance, writePointChange } from "@/lib/points-server";
import {
  getBundleUnit,
  getDisplayPrice,
  hasShopOnFlag,
  needsCollectionGate,
} from "@/lib/visibility";
import type {
  Product,
  ShippingAddress,
  ShopBundle,
  ShopCartItem,
  ShopOrder,
  ShopOrderDepositAccount,
} from "@/types";

interface ActionResult<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

async function verifyAuth(idToken: string): Promise<string | null> {
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    return decoded.uid;
  } catch {
    return null;
  }
}

async function verifyAdmin(idToken: string): Promise<string | null> {
  const uid = await verifyAuth(idToken);
  if (!uid) return null;
  const adminDoc = await adminDb().collection("shop_admins").doc(uid).get();
  return adminDoc.exists ? uid : null;
}

/** 회사 법인계좌 (shop_site_settings/payment) 스냅샷 fetch. 미설정 시 null. */
async function fetchDepositAccountSnapshot(): Promise<ShopOrderDepositAccount | null> {
  const snap = await adminDb()
    .collection("shop_site_settings")
    .doc("payment")
    .get();
  if (!snap.exists) return null;
  const data = snap.data() as {
    bankName?: string;
    accountNumber?: string;
    accountHolder?: string;
    noticeText?: string;
  };
  if (!data.bankName || !data.accountNumber || !data.accountHolder) return null;
  return {
    bankName: data.bankName,
    accountNumber: data.accountNumber,
    accountHolder: data.accountHolder,
    depositorGuide: data.noticeText || undefined,
  };
}

// ---------------------------------------------------------------------
// 1) 주문 생성 + 재고 차감 (트랜잭션)
// ---------------------------------------------------------------------
export interface BuyerInfo {
  name: string;
  phone: string;
  email: string;
}

export interface CreatePendingOrderInput {
  idToken: string;
  items: ShopCartItem[];
  shippingAddress: ShippingAddress;
  /** 주문자 정보 (회원이면 프로필보다 입력값 우선) */
  buyerInfo?: BuyerInfo;
  /** 이 주문에 쓸 적립금 (원, 0 이상 정수). 잔액·주문 금액을 넘으면 주문 실패. */
  usePoints?: number;
}

export async function createPendingOrderAction(
  input: CreatePendingOrderInput,
): Promise<
  ActionResult<{
    orderId: string;
    amount: number;
    orderName: string;
    depositAccount: ShopOrderDepositAccount;
  }>
> {
  try {
    return await createPendingOrderImpl(input);
  } catch (err) {
    // server-side throw 를 그대로 노출하면 production 빌드에서
    // "An error occurred in the Server Components render. ..." 형태의
    // cryptic 메시지가 client toast 에 그대로 박힘. friendly 메시지로 변환.
    console.error("[checkout] createPendingOrderAction", err);
    void logServerError({
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
      context: "createPendingOrderAction",
    });
    const msg =
      err instanceof Error ? err.message : "주문 처리 중 오류가 발생했습니다.";
    return { success: false, message: msg };
  }
}

async function createPendingOrderImpl(
  input: CreatePendingOrderInput,
): Promise<
  ActionResult<{
    orderId: string;
    amount: number;
    orderName: string;
    depositAccount: ShopOrderDepositAccount;
  }>
> {
  const uid = await verifyAuth(input.idToken);
  if (!uid) return { success: false, message: "로그인이 필요합니다." };

  if (!input.items.length)
    return { success: false, message: "장바구니가 비어있습니다." };

  // 사업자 승인 회원만 결제 가능 — 서버 측 강제 검증
  const customerSnap = await adminDb()
    .collection("shop_customers")
    .doc(uid)
    .get();
  if (!customerSnap.exists) {
    return {
      success: false,
      message:
        "회원 정보가 없습니다. 회원가입 후 사업자등록증을 등록해주세요.",
    };
  }
  const customer = customerSnap.data() as {
    name?: string;
    companyName?: string;
    grade?: "general" | "business";
    phone?: string;
    email?: string;
    businessLicense?: { status?: "pending" | "approved" | "rejected" };
    erpEntityId?: string;
  };
  // 결제 자격: 사업자 등급 + (사업자등록증 승인 OR ERP 비가맹 마이그레이션 회원)
  // auth-provider 의 approvedBusiness 조건과 일치.
  const hasApprovedLicense =
    customer.businessLicense?.status === "approved";
  const isMigratedFromErp = !!customer.erpEntityId;
  if (
    customer.grade !== "business" ||
    (!hasApprovedLicense && !isMigratedFromErp)
  ) {
    return {
      success: false,
      message:
        "사업자 승인 회원만 주문 가능합니다. 마이페이지에서 사업자등록증을 등록·승인받아주세요.",
    };
  }

  // 회사 법인계좌 설정 필수 — 미설정 시 결제 차단
  const depositAccount = await fetchDepositAccountSnapshot();
  if (!depositAccount) {
    return {
      success: false,
      message:
        "결제 계좌가 설정되지 않았습니다. 운영자에게 문의해주세요.",
    };
  }

  const buyerName = input.buyerInfo?.name?.trim() || customer?.name || "";
  const buyerPhone = input.buyerInfo?.phone?.trim() || customer?.phone || "";
  const buyerEmail = input.buyerInfo?.email?.trim() || customer?.email || "";
  if (!buyerName || !buyerPhone || !buyerEmail) {
    return {
      success: false,
      message: "주문자 정보(이름·전화·이메일)를 모두 입력해주세요.",
    };
  }

  const orderId = adminDb().collection("shop_orders").doc().id;

  const txResult = await adminDb().runTransaction(async (tx) => {
    // ⚠️ Firestore 트랜잭션은 "모든 읽기 → 모든 쓰기" 순서 강제.
    // 상품별로 읽기·쓰기를 섞으면 두 번째 상품 읽기에서 즉시 실패하므로
    // 1단계에서 전 품목을 읽고, 2단계에서 검증·쓰기를 몰아서 수행한다.

    // ---- 1단계: 읽기 전부 ----
    for (const it of input.items) {
      if (it.quantity <= 0) {
        throw new Error("수량이 0 이하인 항목이 있습니다.");
      }
    }
    // 번들 줄(kind="bundle")은 shop_bundles 에서 이름·가격만 읽는다.
    // 번들은 재고를 차감하지 않는다 — 구성과 재고 차감은 현장(ERP)에서 수동으로 한다.
    const bundleLines = input.items.filter((it) => it.kind === "bundle");
    const bundleSnaps = bundleLines.length
      ? await tx.getAll(
          ...bundleLines.map((it) =>
            adminDb().collection("shop_bundles").doc(it.productId),
          ),
        )
      : [];
    const bundlesById = new Map<string, ShopBundle>();
    bundleLines.forEach((it, i) => {
      const snap = bundleSnaps[i];
      if (!snap.exists) {
        throw new Error("판매가 종료된 번들이 장바구니에 있습니다.");
      }
      const bundle = snap.data() as ShopBundle;
      if (bundle.isPublic !== true) {
        throw new Error(`현재 판매하지 않는 번들: ${bundle.name}`);
      }
      if (bundle.soldOut === true) {
        throw new Error(`품절된 번들: ${bundle.name}`);
      }
      if (!Number.isInteger(it.quantity)) {
        throw new Error(`${bundle.name} 수량이 올바르지 않습니다.`);
      }
      if (!Number.isInteger(bundle.price) || bundle.price <= 0) {
        throw new Error(`번들 설정 오류: ${bundle.name} (운영자에게 문의해주세요)`);
      }
      bundlesById.set(it.productId, bundle);
    });

    // 상품별 총 차감 수량 (같은 상품이 여러 줄이어도 합산해 한 번만 검증·차감).
    const demand = new Map<string, number>();
    for (const it of input.items) {
      if (it.kind === "bundle") continue;
      demand.set(it.productId, (demand.get(it.productId) ?? 0) + it.quantity);
    }

    const productIds = [...demand.keys()];
    const [productSnaps, safetySnaps] = productIds.length
      ? await Promise.all([
          tx.getAll(
            ...productIds.map((id) => adminDb().collection("products").doc(id)),
          ),
          tx.getAll(
            ...productIds.map((id) =>
              adminDb().collection("shop_safety_stocks").doc(id),
            ),
          ),
        ])
      : [[], []];
    const productsById = new Map<string, Product>();
    const effectiveStockById = new Map<string, number>();
    productIds.forEach((id, i) => {
      const productSnap = productSnaps[i];
      if (!productSnap.exists) return;
      const product = productSnap.data() as Product;
      const safetySnap = safetySnaps[i];
      const safetyStock = safetySnap.exists
        ? ((safetySnap.data()?.threshold as number | undefined) ?? 0)
        : 0;
      productsById.set(id, product);
      effectiveStockById.set(
        id,
        // lib/visibility.ts 의 effectiveStockOf 와 같은 식 (ERP C 번들 예약분 포함).
        Math.max(
          0,
          (product.stock ?? 0) - safetyStock - (product.bundleReservedQty ?? 0),
        ),
      );
    });

    // ON 태그 없는 고급피규어는 공개 컬렉션에 등록된 것만 주문 가능 (lib/visibility.ts needsCollectionGate).
    const exposedIds = new Set<string>();
    if ([...productsById.values()].some((p) => needsCollectionGate(p))) {
      const colSnap = await tx.get(
        adminDb().collection("shop_collections").where("isPublic", "==", true),
      );
      for (const d of colSnap.docs) {
        for (const pid of (d.data().productIds as string[] | undefined) ?? []) {
          exposedIds.add(pid);
        }
      }
    }

    // 적립금 사용 — 잔액은 트랜잭션 안에서 읽어 동시 주문에도 초과 사용을 막는다.
    const pointsUsed = input.usePoints ?? 0;
    if (!Number.isInteger(pointsUsed) || pointsUsed < 0) {
      throw new Error("적립금 사용 금액이 올바르지 않습니다.");
    }
    // 운영 Firestore 규칙이 shop_points 쓰기를 잠그기 전에는 잔액을 믿을 수 없다.
    // 규칙 반영 후 Netlify 환경변수 SHOP_POINTS_ENABLED=true 로 켠다.
    if (pointsUsed > 0 && process.env.SHOP_POINTS_ENABLED !== "true") {
      throw new Error("적립금은 아직 사용할 수 없습니다.");
    }
    const pointBalance = pointsUsed > 0 ? await readPointBalance(tx, uid) : 0;

    // ---- 2단계: 검증 + 쓰기 전부 ----
    let totalAmount = 0;
    const orderItems: ShopOrder["items"] = [];

    for (const it of input.items) {
      if (it.kind === "bundle") {
        const bundle = bundlesById.get(it.productId)!;
        const lineTotal = bundle.price * it.quantity;
        totalAmount += lineTotal;
        orderItems.push({
          productId: it.productId,
          kind: "bundle",
          name: bundle.name,
          unitPrice: bundle.price,
          quantity: it.quantity,
          totalPrice: lineTotal,
          image: bundle.imageUrl || undefined,
        });
        continue;
      }

      const product = productsById.get(it.productId);
      if (!product) {
        throw new Error(`존재하지 않는 상품: ${it.productId}`);
      }
      if (product.isDeleted === true || product.hidden === true) {
        throw new Error(`판매 중지 상품: ${product.name ?? it.productId}`);
      }
      if (
        !hasShopOnFlag(product) ||
        (needsCollectionGate(product) && !exposedIds.has(it.productId))
      ) {
        throw new Error(`현재 판매하지 않는 상품: ${product.name ?? it.productId}`);
      }
      const bundleUnit = getBundleUnit(product);
      if (it.quantity % bundleUnit !== 0) {
        throw new Error(
          `${product.name} 은 ${bundleUnit}개 단위로 구매해야 합니다 (요청 ${it.quantity})`,
        );
      }
      const unitPrice = getDisplayPrice(product);
      const lineTotal = unitPrice * it.quantity;
      totalAmount += lineTotal;
      orderItems.push({
        productId: it.productId,
        name: product.name,
        unitPrice,
        quantity: it.quantity,
        totalPrice: lineTotal,
        image: product.imageUrl,
      });
    }

    // 재고 검증 + 차감 — 상품별 합산 수량 기준 (위에서 모든 상품의 존재는 확인됨).
    for (const [productId, qty] of demand) {
      const product = productsById.get(productId)!;
      const effectiveStock = effectiveStockById.get(productId) ?? 0;
      if (effectiveStock < qty) {
        throw new Error(
          `${product.name} 재고 부족 (가용 ${effectiveStock}, 요청 ${qty})`,
        );
      }
      tx.update(adminDb().collection("products").doc(productId), {
        stock: FieldValue.increment(-qty),
      });
    }

    if (pointsUsed > 0) {
      if (pointsUsed > pointBalance) {
        throw new Error(
          `적립금이 부족합니다 (보유 ${pointBalance.toLocaleString("ko-KR")}원)`,
        );
      }
      if (pointsUsed > totalAmount) {
        throw new Error("적립금은 주문 금액까지만 사용할 수 있습니다.");
      }
      writePointChange(tx, {
        uid,
        type: "use",
        amount: -pointsUsed,
        balanceAfter: pointBalance - pointsUsed,
        orderId,
      });
    }
    const payableAmount = totalAmount - pointsUsed;

    const now = Date.now();
    // 적립금 전액 결제(입금액 0원)는 입금할 것이 없으므로 바로 결제 완료로 만든다.
    const fullyPaidByPoints = payableAmount === 0;

    tx.set(adminDb().collection("shop_orders").doc(orderId), {
      id: orderId,
      customerUid: uid,
      customerName: buyerName,
      customerCompany:
        customer?.companyName ??
        (customer?.grade === "business" ? customer.name : undefined),
      customerGrade: customer?.grade ?? "business",
      customerPhone: buyerPhone,
      customerEmail: buyerEmail,
      items: orderItems,
      // totalAmount = 상품 합계 (적립금 차감 전, ERP 기준 금액). 입금할 금액은 payableAmount.
      totalAmount,
      pointsUsed,
      payableAmount,
      status: fullyPaidByPoints ? "paid" : "pending",
      paymentMethod: "BANK_TRANSFER",
      depositAccount,
      shippingAddress: input.shippingAddress,
      // ERP 미러링용 주문시각 — ERP 관례 (ms epoch number). createdAt(Timestamp) 과 별개.
      orderedAt: now,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      totalAmount,
      pointsUsed,
      payableAmount,
      orderName: orderItems[0]?.name ?? "주문",
      orderItems,
    };
  });

  const orderName =
    input.items.length > 1
      ? `${txResult.orderName} 외 ${input.items.length - 1}건`
      : txResult.orderName;

  // 무통장입금 안내 알림톡 (실패해도 주문 결과 영향 X)
  const orderForAlimtalk: ShopOrder = {
    id: orderId,
    customerUid: uid,
    customerName: buyerName,
    customerPhone: buyerPhone,
    customerEmail: buyerEmail,
    items: txResult.orderItems,
    totalAmount: txResult.totalAmount,
    pointsUsed: txResult.pointsUsed,
    payableAmount: txResult.payableAmount,
    status: txResult.payableAmount === 0 ? "paid" : "pending",
    shippingAddress: input.shippingAddress,
    paymentMethod: "BANK_TRANSFER",
    depositAccount,
  };
  if (txResult.payableAmount === 0) {
    sendPaymentConfirmedAlimtalk(orderForAlimtalk).catch((err) =>
      console.warn("[alimtalk] paid 발송 실패", err),
    );
  } else {
    sendBankTransferRequestedAlimtalk(orderForAlimtalk).catch((err) =>
      console.warn("[alimtalk] bank-transfer-requested 발송 실패", err),
    );
  }

  // ERP 전송용 타이틀 (구매자명(상호명)_주문일자 및 시간)
  const orderTime = new Date();
  const dateStr = `${orderTime.getFullYear()}-${String(orderTime.getMonth() + 1).padStart(2, "0")}-${String(orderTime.getDate()).padStart(2, "0")} ${String(orderTime.getHours()).padStart(2, "0")}:${String(orderTime.getMinutes()).padStart(2, "0")}`;
  const companyStr = customer?.companyName ? `(${customer.companyName})` : (customer?.grade === "business" ? `(${customer.name})` : "");
  const erpTitle = `${buyerName}${companyStr}_${dateStr}`;

  // 주문 생성 즉시 ERP로 전송 (보통 pending, 적립금 전액 결제면 paid 로 생성됨)
  await notifyErpOrderSync("order-created", orderId, erpTitle).catch((err) =>
    console.warn("[erp-sync] order-created 호출 실패", err),
  );

  return {
    success: true,
    message:
      txResult.payableAmount > 0
        ? "주문이 접수되었습니다. 안내된 계좌로 입금해주세요."
        : "주문이 접수되었습니다. (적립금으로 전액 결제)",
    data: {
      orderId,
      // 실제 입금할 금액 (상품 합계 − 적립금 사용액)
      amount: txResult.payableAmount,
      orderName,
      depositAccount,
    },
  };
}

/**
 * ERP 의 shop-orders sync 엔드포인트 호출 (best-effort).
 * cubo-shop → ERP 자동 반영의 단일 진입점입니다.
 * 호출 실패해도 주문 처리 결과에는 영향이 없도록 catch 처리.
 *
 * ⚠️ ERP 는 payload 의 trigger 를 분기에 쓰지 않고 `shop_orders` 를 status 로 전수
 *    재스캔한다 (cuboerp/app/api/shop-orders/sync/route.ts). 즉 **신호를 한 번 보내는
 *    것 자체가 동기화** 이며, 멱등이다. 따라서 상태가 바뀌면 종류를 가리지 말고 부를 것.
 *    trigger 는 ERP 로그 판독용 라벨이다.
 *
 * trigger 종류:
 *   - "order-created"    : 주문 생성 (pending) 시 즉시 전송 → ERP 접수대기로 미러링
 *   - "payment-confirm"  : 입금 확인 (→ paid) — ERP 가 CONFIRMED 로 올리는 신호
 *   - "shipped"          : 송장 입력·발송 처리 (→ shipped)
 *                          → ERP 가 이 시점에 전자세금계산서 발행하도록 합의됨
 *   - "status-changed"   : 그 외 상태 전환 (preparing/delivered/cancelled/refunded)
 */
type ErpSyncTrigger =
  | "order-created"
  | "payment-confirm"
  | "shipped"
  | "status-changed";

async function notifyErpOrderSync(
  trigger: ErpSyncTrigger,
  orderId: string,
  erpTitle?: string,
): Promise<void> {
  const url = process.env.ERP_SYNC_URL;
  const secret = process.env.ERP_SYNC_SECRET;
  if (!url || !secret) return; // 미설정 시 조용히 skip
  await fetch(`${url}?key=${encodeURIComponent(secret)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ source: "cubo-shop", trigger, orderId, erpTitle }),
    signal: AbortSignal.timeout(5000),
  });
}

// ---------------------------------------------------------------------
// 2) 주문 취소 — 재고 복원 + status=cancelled (사용자 / 만료 / 관리자)
// ---------------------------------------------------------------------
/**
 * 주문이 차감했던 재고를 되돌린다 (트랜잭션 쓰기 단계에서 호출).
 * 번들 줄은 재고를 차감한 적이 없으므로 건너뛴다.
 */
function restoreOrderStock(
  tx: FirebaseFirestore.Transaction,
  order: ShopOrder,
): void {
  const restore = new Map<string, number>();
  for (const it of order.items) {
    if (it.kind === "bundle") continue;
    restore.set(it.productId, (restore.get(it.productId) ?? 0) + it.quantity);
  }
  for (const [productId, qty] of restore) {
    tx.update(adminDb().collection("products").doc(productId), {
      stock: FieldValue.increment(qty),
    });
  }
}

/** 주문에 쓴 적립금을 되돌린다 (쓰기 단계). balance 는 같은 트랜잭션에서 미리 읽은 잔액. */
function restoreOrderPoints(
  tx: FirebaseFirestore.Transaction,
  order: ShopOrder,
  balance: number,
): void {
  const used = order.pointsUsed ?? 0;
  if (used <= 0) return;
  writePointChange(tx, {
    uid: order.customerUid,
    type: "restore",
    amount: used,
    balanceAfter: balance + used,
    orderId: order.id,
  });
}

const isClosedStatus = (s: ShopOrder["status"]) =>
  s === "cancelled" || s === "refunded";

async function cancelOrderInternal(
  orderId: string,
  reason: string,
): Promise<void> {
  let cancelled: ShopOrder | null = null;

  await adminDb().runTransaction(async (tx) => {
    const orderRef = adminDb().collection("shop_orders").doc(orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) throw new Error("주문 없음");
    const order = orderSnap.data() as ShopOrder;
    if (order.status !== "pending") return; // 이미 처리됨
    // 읽기는 쓰기보다 먼저 — 적립금을 쓴 주문만 잔액을 읽는다.
    const pointBalance = order.pointsUsed
      ? await readPointBalance(tx, order.customerUid)
      : 0;

    restoreOrderStock(tx, order);
    restoreOrderPoints(tx, order, pointBalance);
    tx.update(orderRef, {
      status: "cancelled",
      cancelReason: reason,
      updatedAt: FieldValue.serverTimestamp(),
    });
    cancelled = { ...order, status: "cancelled", cancelReason: reason };
  });

  if (cancelled) {
    await sendCancelledAlimtalk(cancelled, reason).catch((err) =>
      console.warn("[alimtalk] cancelled 발송 실패", err),
    );
    // 취소도 ERP 에 알린다 — 안 보내면 ERP 는 접수대기로 들고 있는데
    // 쿠보몰은 이미 재고를 복원한 상태로 어긋난다.
    await notifyErpOrderSync("status-changed", orderId).catch((err) =>
      console.warn("[erp-sync] cancelled 호출 실패", err),
    );
  }
}

export async function cancelMyPendingOrderAction(
  idToken: string,
  orderId: string,
): Promise<ActionResult> {
  const uid = await verifyAuth(idToken);
  if (!uid) return { success: false, message: "인증 실패" };
  const orderSnap = await adminDb()
    .collection("shop_orders")
    .doc(orderId)
    .get();
  if (!orderSnap.exists) return { success: false, message: "주문 없음" };
  const order = orderSnap.data() as ShopOrder;
  if (order.customerUid !== uid)
    return { success: false, message: "권한 없음" };
  if (order.status !== "pending")
    return { success: false, message: "이미 처리된 주문은 취소할 수 없습니다." };
  try {
    await cancelOrderInternal(orderId, "user-cancel");
    return { success: true, message: "주문이 취소되었습니다." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "취소 실패",
    };
  }
}

// ---------------------------------------------------------------------
// 3) 관리자 — 주문 상태/송장 변경 + 알림톡 자동 발송
// ---------------------------------------------------------------------
export interface AdminUpdateOrderInput {
  idToken: string;
  orderId: string;
  status?: ShopOrder["status"];
  trackingNumber?: string;
  carrier?: string;
}

export async function adminUpdateOrderAction(
  input: AdminUpdateOrderInput,
): Promise<ActionResult> {
  const adminUid = await verifyAdmin(input.idToken);
  if (!adminUid)
    return { success: false, message: "관리자 권한이 필요합니다." };

  const orderRef = adminDb().collection("shop_orders").doc(input.orderId);
  const patch: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (input.status) patch.status = input.status;
  if (input.trackingNumber !== undefined)
    patch.trackingNumber = input.trackingNumber;
  if (input.carrier !== undefined) patch.carrier = input.carrier;

  // 취소·환불로 바뀌면(입금 후 포함) 같은 트랜잭션에서 재고와 사용 적립금을 복원한다.
  // 단, 배송 시작 뒤의 취소·환불은 적립금만 복원하고 재고는 그대로 둔다.
  // 이미 취소·환불된 주문은 복원이 끝난 상태라 다른 상태로 되돌릴 수 없다.
  let before: ShopOrder;
  try {
    before = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) throw new Error("주문 없음");
      const order = snap.data() as ShopOrder;
      const statusChanged = !!input.status && input.status !== order.status;
      if (statusChanged && isClosedStatus(order.status)) {
        throw new Error(
          "취소·환불된 주문은 재고·적립금이 이미 복원되어 상태를 바꿀 수 없습니다.",
        );
      }
      if (statusChanged && isClosedStatus(input.status!)) {
        // 읽기는 쓰기보다 먼저
        const pointBalance = order.pointsUsed
          ? await readPointBalance(tx, order.customerUid)
          : 0;
        // 배송이 시작된 뒤(shipped·delivered)에는 물건이 이미 나갔으므로 재고를 자동으로
        // 되돌리지 않는다. 물건이 실제로 돌아오면 ERP 에서 반품 입고로 올린다.
        const alreadyShipped =
          order.status === "shipped" || order.status === "delivered";
        if (!alreadyShipped) restoreOrderStock(tx, order);
        restoreOrderPoints(tx, order, pointBalance);
      }
      tx.update(orderRef, patch);
      return order;
    });
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "주문 갱신 실패",
    };
  }

  const after: ShopOrder = {
    ...before,
    ...(input.status ? { status: input.status } : {}),
    ...(input.trackingNumber !== undefined
      ? { trackingNumber: input.trackingNumber }
      : {}),
    ...(input.carrier !== undefined ? { carrier: input.carrier } : {}),
  };

  try {
    const { sendShippedAlimtalk, sendRefundedAlimtalk } = await import(
      "@/lib/alimtalk"
    );
    const transitioned = before.status !== after.status;
    const trackingAdded =
      input.trackingNumber && before.trackingNumber !== input.trackingNumber;
    if (
      (transitioned && after.status === "shipped") ||
      (after.status === "shipped" && trackingAdded)
    ) {
      await sendShippedAlimtalk(after);
    } else if (transitioned && after.status === "refunded") {
      await sendRefundedAlimtalk(after);
    }
  } catch (err) {
    console.warn("[alimtalk] status-transition 발송 실패", err);
  }

  // 상태가 바뀌면 종류를 가리지 않고 ERP 에 신호를 보낸다.
  // 2026-08-11 사고: 입금확인(→paid)이 여기서 ERP 로 안 나가, 관리자가 매번 ERP 에서
  // 수동 동기화를 눌러야 했음. shipped 만 보내던 조건을 전체 전환으로 넓힘.
  // 송장만 수정한 경우(재발송)는 status 변동이 없으므로 보내지 않는다.
  if (before.status !== after.status) {
    const trigger: ErpSyncTrigger =
      after.status === "paid"
        ? "payment-confirm"
        : after.status === "shipped"
          ? "shipped"
          : "status-changed";
    await notifyErpOrderSync(trigger, input.orderId).catch((err) =>
      console.warn(`[erp-sync] ${trigger} 호출 실패`, err),
    );
  }

  return { success: true, message: "주문이 갱신되었습니다." };
}


