// =====================================================================
// 적립금 — 서버 전용 트랜잭션 헬퍼 (Admin SDK)
//
// 컬렉션: shop_points/{uid} (잔액), shop_point_logs/{id} (내역)
//
// 잔액을 바꾸는 유일한 통로. 반드시 Firestore 트랜잭션 안에서
// readPointBalance(읽기 단계) → writePointChange(쓰기 단계) 순서로 쓴다.
// 호출처: lib/actions/checkout.ts (사용·되돌림), lib/actions/points.ts (관리자 지급·차감).
// 클라이언트에서 import 금지.
// =====================================================================

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/lib/firebaseAdmin";
import type { ShopPointLogType } from "@/types";

/** 트랜잭션 읽기 단계에서 현재 잔액을 읽는다. 문서가 없으면 0. */
export async function readPointBalance(
  tx: FirebaseFirestore.Transaction,
  uid: string,
): Promise<number> {
  const snap = await tx.get(adminDb().collection("shop_points").doc(uid));
  return (snap.data()?.balance as number | undefined) ?? 0;
}

export interface PointChange {
  uid: string;
  type: ShopPointLogType;
  /** 잔액 변화 (+/−) */
  amount: number;
  /** 반영 뒤 잔액 = 읽은 잔액 + amount. 호출처가 0 이상임을 보장한다. */
  balanceAfter: number;
  reason?: string;
  orderId?: string;
  adminUid?: string;
}

/** 트랜잭션 쓰기 단계에서 잔액과 내역을 함께 기록한다. */
export function writePointChange(
  tx: FirebaseFirestore.Transaction,
  change: PointChange,
): void {
  tx.set(
    adminDb().collection("shop_points").doc(change.uid),
    {
      uid: change.uid,
      balance: change.balanceAfter,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  const logRef = adminDb().collection("shop_point_logs").doc();
  tx.set(logRef, {
    id: logRef.id,
    ...change,
    createdAt: FieldValue.serverTimestamp(),
  });
}
