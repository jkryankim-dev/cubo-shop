"use client";

// =====================================================================
// 배송·교환·환불 안내(policy) — 고객 화면용 클라이언트 훅
//
// 초기값 = DEFAULT_SITE_CONTENT.policy → 첫 렌더부터 지금과 같은 문구가
// 보여 깜빡임·레이아웃 밀림이 없다. 마운트 후 Firestore 저장값으로 교체.
// 조회는 모듈 수준 Promise 캐시로 세션당 1번(한 화면에서 훅을 여러 번
// 불러도 Firestore 조회 1회). getSiteContent 는 문서가 없거나 읽기가
// 실패해도 기본값을 반환하므로 별도 에러 경로가 없다.
// =====================================================================

import { useEffect, useState } from "react";

import { DEFAULT_SITE_CONTENT, getSiteContent } from "@/lib/site-content";
import type { SitePolicySettings } from "@/types";

/** 모듈 수준 조회 캐시 — 최초 호출 1회만 Firestore 를 읽는다. */
let policyPromise: Promise<SitePolicySettings> | null = null;

function fetchPolicyOnce(): Promise<SitePolicySettings> {
  if (!policyPromise) {
    policyPromise = getSiteContent("policy");
  }
  return policyPromise;
}

/**
 * 배송·교환·환불 안내 문구. 저장값이 없으면 기본 문구가 그대로 보인다.
 * 마운트 후 저장값이 도착하면 교체하고, 언마운트된 뒤에는 갱신하지 않는다.
 */
export function useSitePolicy(): SitePolicySettings {
  const [policy, setPolicy] = useState<SitePolicySettings>(
    DEFAULT_SITE_CONTENT.policy,
  );

  useEffect(() => {
    let cancelled = false;
    fetchPolicyOnce().then((loaded) => {
      if (!cancelled) setPolicy(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return policy;
}
