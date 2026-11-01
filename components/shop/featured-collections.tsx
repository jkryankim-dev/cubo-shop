"use client";

import { CollectionProductGrid } from "@/components/shop/collection-product-grid";
import { FEATURED_COLLECTION_ID } from "@/lib/collections";

/** 메인 페이지의 "추천 상품" 그리드.
 *
 * `shop_collections/featured` 컬렉션에 등록된 상품을 productIds 순서대로 노출합니다.
 * 해당 컬렉션이 없거나 노출 가능한 상품이 없으면 안내 메시지를 띄웁니다.
 */
export function FeaturedCollections() {
  return (
    <CollectionProductGrid
      collectionId={FEATURED_COLLECTION_ID}
      emptyMessage="관리자가 홈 추천 컬렉션에 상품을 등록하면 이 자리에 표시됩니다."
    />
  );
}
