"use client";

// =====================================================================
// 영업링크 (?ref=<code>) 부트스트랩
//
// 모든 페이지 진입 시 1회 실행:
//   1) ?ref=<code> 있으면 쿠키/localStorage 에 저장
//   2) recordSalesLinkVisitAction 호출 (세션 1회만)
//   3) 비로그인 상태면 익명 인증 (가격 노출 게이트 통과용)
//
// 익명 인증된 사용자는 결제 시도 시 거절되어 가입으로 유도됨 (checkout-view).
// =====================================================================

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signInAnonymously } from "firebase/auth";

import { useAuth } from "@/components/auth/auth-provider";
import { auth } from "@/lib/firebase";
import { recordSalesLinkVisitAction } from "@/lib/actions/sales-links";
import {
  getSalesRef,
  isVisitRecorded,
  markVisitRecorded,
  setSalesRef,
} from "@/lib/sales-ref";

export function SalesRefBootstrap() {
  const params = useSearchParams();
  const { user, loading } = useAuth();
  const refParam = params.get("ref");

  // 서버 검증을 통과해 코드가 저장되면 올려서 2) 를 다시 돌린다.
  const [storedTick, setStoredTick] = useState(0);

  // 1) URL ?ref 캡처 + visits++ (세션 1회)
  //    서버가 "발급된 활성 코드" 라고 확인한 경우에만 저장 — 아무 값이나 붙여도
  //    가격이 열리던 구멍을 막는다.
  useEffect(() => {
    if (!refParam) return;
    if (isVisitRecorded(refParam)) return;
    recordSalesLinkVisitAction(refParam)
      .then((res) => {
        if (!res.success) return;
        setSalesRef(refParam);
        markVisitRecorded(refParam);
        setStoredTick((n) => n + 1);
      })
      .catch((err) => console.warn("[sales-ref] visit 기록 실패", err));
  }, [refParam]);

  // 2) ?ref 보유 + 비로그인 → 익명 인증으로 가격 노출 게이트 통과
  useEffect(() => {
    if (loading) return;
    if (user) return;
    const code = getSalesRef();
    if (!code) return;
    signInAnonymously(auth).catch((err) =>
      console.warn("[sales-ref] anonymous sign-in 실패", err),
    );
  }, [loading, user, storedTick]);

  return null;
}
