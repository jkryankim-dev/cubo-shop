"use server";

// =====================================================================
// 사이트 콘텐츠 캐시 무효화 Server Action
//
// 관리자가 lib/site-content.ts 의 upsertSiteContent 로 콘텐츠
// (company/support/faq/policy/legal/seo)를 저장한 직후에 호출 →
// SITE_CONTENT_TAG 데이터 캐시를 즉시 만료시켜 다음 요청부터 고객
// 화면(서버 렌더)에 새 값이 보이게 한다.
//
// 저장 자체는 이미 끝난 뒤이므로 이 액션이 실패해도 저장은 유지된다
// (최악의 경우 300초 재검증 주기에 자동 반영).
//
// 인증: shop_admins/{uid} 에 등록된 관리자만.
// =====================================================================

import { revalidateTag } from "next/cache";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { SITE_CONTENT_TAG } from "@/lib/site-content-server";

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

export async function revalidateSiteContentAction(
  idToken: string,
): Promise<{ success: boolean; message?: string }> {
  const adminUid = await verifyAdmin(idToken);
  if (!adminUid) {
    return { success: false, message: "관리자 권한이 필요합니다." };
  }
  try {
    // { expire: 0 } = 즉시 만료 — 다음 요청이 새 값을 가져온다.
    // (v16 부터 revalidateTag(tag) 단일 인자는 deprecated — 두 인자 시그니처.
    //  문서: node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidateTag.md)
    revalidateTag(SITE_CONTENT_TAG, { expire: 0 });
    return { success: true };
  } catch {
    return {
      success: false,
      message: "화면 갱신에 실패했습니다. 잠시 후 자동으로 반영됩니다.",
    };
  }
}
