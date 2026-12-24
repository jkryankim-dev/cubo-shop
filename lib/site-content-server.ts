// =====================================================================
// 사이트 콘텐츠 — 서버 전용 읽기 (Admin SDK + Next 데이터 캐시)
//
// 루트 레이아웃(metadata)·푸터 등 모든 서버 렌더 화면이 이 모듈로
// shop_site_settings/{key} 를 읽는다. 그래서 어떤 실패(빌드 시 자격증명
// 없음·네트워크 오류 포함)에도 throw 하지 않고 기본값을 반환한다.
//
// 캐시: unstable_cache 로 300초 재검증 + SITE_CONTENT_TAG 태그.
// 관리자 저장 직후 lib/actions/site-content.ts 가 이 태그를 무효화한다.
// (프로젝트가 cacheComponents 비활성이라 'use cache' 대신 unstable_cache
// 사용 — 문서: node_modules/next/dist/docs/01-app/02-guides/
// caching-without-cache-components.md § unstable_cache)
//
// 이 모듈을 불러도 페이지가 동적 렌더로 바뀌지 않는다(정적 프리렌더·ISR
// 유지). unstable_cache 는 데이터 캐시일 뿐 라우트를 동적으로 만들지
// 않는다 — 문서: node_modules/next/dist/docs/01-app/03-api-reference/
// 04-functions/unstable_cache.md
// =====================================================================

import "server-only";

import { unstable_cache } from "next/cache";

import { adminDb } from "@/lib/firebaseAdmin";
import {
  SITE_CONTENT_COLLECTION,
  mergeSiteContent,
} from "@/lib/site-content";
import type { SiteContentKey, SiteContentMap } from "@/types";

export const SITE_CONTENT_TAG = "site-content";

/** 재검증 주기(초) — 관리자 저장 직후엔 태그 무효화로 즉시 갱신. */
const REVALIDATE_SECONDS = 300;

/** Admin SDK 로 Firestore 를 읽는 실제 작업 (unstable_cache 내부에서 실행). */
async function fetchSiteContentUncached<K extends SiteContentKey>(
  key: K,
): Promise<SiteContentMap[K]> {
  const snap = await adminDb()
    .collection(SITE_CONTENT_COLLECTION)
    .doc(key)
    .get();
  // Admin SDK DocumentSnapshot.exists 는 프로퍼티(Web SDK 과 달리 메서드 아님)
  if (!snap.exists) return mergeSiteContent(key, {});
  return mergeSiteContent(key, snap.data());
}

const fetchSiteContentCached = unstable_cache(
  fetchSiteContentUncached,
  [SITE_CONTENT_TAG, SITE_CONTENT_COLLECTION],
  { tags: [SITE_CONTENT_TAG], revalidate: REVALIDATE_SECONDS },
);

/**
 * 콘텐츠 서버 조회. 요청마다 Firestore 를 읽지 않도록 Next 데이터 캐시로
 * 감싼다(300초 재검증 + SITE_CONTENT_TAG). Admin SDK 환경변수가 없거나
 * 읽기가 실패하면 기본값(DEFAULT_SITE_CONTENT 병합값)을 반환 — throw 없음.
 * 결과는 병합 과정에서 Timestamp 등 비직렬화 필드가 떨어져 나가므로
 * 항상 직렬화 가능하다.
 */
export async function getSiteContentServer<
  K extends SiteContentKey,
>(key: K): Promise<SiteContentMap[K]> {
  try {
    // 빌드 시점(자격증명 없음)에는 Firestore 를 부르지 않고 기본값.
    // app/sitemap.ts 와 같은 가드.
    if (
      !process.env.FIREBASE_ADMIN_PROJECT_ID ||
      !process.env.FIREBASE_ADMIN_CLIENT_EMAIL ||
      !process.env.FIREBASE_ADMIN_PRIVATE_KEY
    ) {
      return mergeSiteContent(key, {});
    }
    return await fetchSiteContentCached(key);
  } catch {
    // 네트워크 오류 등 모든 실패 → 기본값. 여기서 던지면 전 페이지가 죽는다.
    return mergeSiteContent(key, {});
  }
}
