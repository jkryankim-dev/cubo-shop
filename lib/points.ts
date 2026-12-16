// =====================================================================
// 적립금 — 클라이언트 읽기 전용 (잔액·내역 조회)
//
// 쓰기는 서버(Admin SDK)에서만: lib/actions/points.ts, lib/actions/checkout.ts.
// firestore.rules: 본인·관리자만 읽기, 클라이언트 쓰기 금지.
// =====================================================================

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "./firebase";
import type { ShopOrder, ShopPointLog } from "@/types";

/** 회원의 현재 적립금 잔액. 문서가 없으면 0. */
export async function getPointBalance(uid: string): Promise<number> {
  const snap = await getDoc(doc(db, "shop_points", uid));
  return (snap.data()?.balance as number | undefined) ?? 0;
}

/** 회원의 적립금 내역 (최신순). */
export async function listPointLogs(uid: string): Promise<ShopPointLog[]> {
  const snap = await getDocs(
    query(collection(db, "shop_point_logs"), where("uid", "==", uid)),
  );
  const logs = snap.docs.map((d) => d.data() as ShopPointLog);
  logs.sort(
    (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0),
  );
  return logs;
}

/** 주문의 실제 입금액 = 상품 합계 − 적립금 사용액. 예전 주문은 totalAmount 그대로. */
export function payableAmountOf(
  order: Pick<ShopOrder, "totalAmount" | "payableAmount">,
): number {
  return order.payableAmount ?? order.totalAmount;
}
