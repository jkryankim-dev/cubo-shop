"use server";

// =====================================================================
// 적립금 Server Actions — 관리자 수동 지급·차감
//
// 사용(주문 시 차감)과 되돌림(취소·환불)은 lib/actions/checkout.ts 가 처리.
// =====================================================================

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { readPointBalance, writePointChange } from "@/lib/points-server";

interface ActionResult<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

async function verifyAdmin(idToken: string): Promise<string | null> {
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    const adminDoc = await adminDb()
      .collection("shop_admins")
      .doc(decoded.uid)
      .get();
    return adminDoc.exists ? decoded.uid : null;
  } catch {
    return null;
  }
}

export interface AdminAdjustPointsInput {
  idToken: string;
  /** 대상 회원 uid (shop_customers 문서 ID) */
  uid: string;
  /** 지급이면 양수, 차감이면 음수 (원, 0 이 아닌 정수) */
  amount: number;
  /** 사유 (필수 — 예: "주문 ○○ 재고 부족 차액") */
  reason: string;
  /** 관련 주문 ID (선택) */
  orderId?: string;
}

export async function adminAdjustPointsAction(
  input: AdminAdjustPointsInput,
): Promise<ActionResult<{ balance: number }>> {
  const adminUid = await verifyAdmin(input.idToken);
  if (!adminUid)
    return { success: false, message: "관리자 권한이 필요합니다." };

  const reason = input.reason.trim();
  if (!Number.isInteger(input.amount) || input.amount === 0)
    return { success: false, message: "금액은 0 이 아닌 정수로 입력해주세요." };
  if (!reason) return { success: false, message: "사유를 입력해주세요." };

  try {
    const balance = await adminDb().runTransaction(async (tx) => {
      const customerSnap = await tx.get(
        adminDb().collection("shop_customers").doc(input.uid),
      );
      if (!customerSnap.exists) throw new Error("회원을 찾을 수 없습니다.");
      const current = await readPointBalance(tx, input.uid);
      const next = current + input.amount;
      if (next < 0) {
        throw new Error(
          `차감액이 잔액보다 큽니다 (보유 ${current.toLocaleString("ko-KR")}원)`,
        );
      }
      writePointChange(tx, {
        uid: input.uid,
        type: input.amount > 0 ? "grant" : "deduct",
        amount: input.amount,
        balanceAfter: next,
        reason,
        orderId: input.orderId?.trim() || undefined,
        adminUid,
      });
      return next;
    });
    return {
      success: true,
      message: input.amount > 0 ? "적립금을 지급했습니다." : "적립금을 차감했습니다.",
      data: { balance },
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "적립금 처리 실패",
    };
  }
}
