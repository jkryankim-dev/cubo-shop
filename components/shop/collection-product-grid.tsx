"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";

import { ProductCard } from "@/components/shop/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/firebase";
import {
  getCollection,
  listCollections,
  mergeCollectionProductIds,
  normalizeParentId,
} from "@/lib/collections";
import { getSafetyStockMap } from "@/lib/safety-stocks";
import { isShoppableProduct } from "@/lib/visibility";
import type { Product, ShopCollection } from "@/types";

// 홈에서 스포트라이트·추천 두 그리드가 ERP products 전체를 중복 조회하지
// 않도록, 한 번 읽은 결과를 모듈 레벨로 재사용합니다 (페이지 로드당 1회).
let allProductsCache: Promise<Map<string, Product>> | null = null;

function loadAllProducts(): Promise<Map<string, Product>> {
  if (!allProductsCache) {
    allProductsCache = getDocs(collection(db, "products"))
      .then(
        (snap) =>
          new Map(
            snap.docs.map(
              (d) => [d.id, { id: d.id, ...d.data() } as Product] as const,
            ),
          ),
      )
      .catch((err: unknown) => {
        // 실패한 캐시는 재사용하지 않고 다음 마운트에서 재시도
        allProductsCache = null;
        throw err;
      });
  }
  return allProductsCache;
}

let safetyMapCache: Promise<Map<string, number>> | null = null;

function loadSafetyMap(): Promise<Map<string, number>> {
  if (!safetyMapCache) {
    safetyMapCache = getSafetyStockMap().catch((err: unknown) => {
      safetyMapCache = null;
      throw err;
    });
  }
  return safetyMapCache;
}

// 공개 컬렉션 목록도 마찬가지로 홈의 두 그리드가 재조회하지 않도록 캐시.
// 소카테고리 합산 판정에 쓴다 (부모 → 공개 자식 productIds).
let publicCollectionsCache: Promise<ShopCollection[]> | null = null;

function loadPublicCollections(): Promise<ShopCollection[]> {
  if (!publicCollectionsCache) {
    publicCollectionsCache = listCollections({ publicOnly: true }).catch(
      (err: unknown) => {
        publicCollectionsCache = null;
        throw err;
      },
    );
  }
  return publicCollectionsCache;
}

/**
 * 컬렉션에 등록된 상품을 productIds 순서대로 노출하는 그리드.
 *
 * - 컬렉션이 없거나 비공개면 상품 0개 취급 (콘솔 에러 없음)
 * - isShoppableProduct(ON 태그·삭제·숨김) 로 한 번 더 필터
 * - 안전재고를 join 해 품절 표시에 반영 (ProductCard 가 계산)
 * - limit 지정 시 앞에서부터 최대 limit 개만 노출
 */
export function CollectionProductGrid({
  collectionId,
  limit,
  emptyMessage = "등록된 상품이 없습니다.",
  emptyAsCard = false,
}: {
  collectionId: string;
  /** 최대 노출 상품 수 (지정 안 하면 전체) */
  limit?: number;
  /** 노출 가능 상품이 0개일 때 표시할 문구 */
  emptyMessage?: string;
  /** true 면 빈 상태를 점선 카드 안내로 표시 (스포트라이트용) */
  emptyAsCard?: boolean;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [c, allPublic] = await Promise.all([
          getCollection(collectionId),
          loadPublicCollections(),
        ]);
        if (cancelled) return;
        if (!c || !c.isPublic) {
          setProducts([]);
          return;
        }
        // 대상 컬렉션이 부모면 공개 소카테고리의 상품을 이어 붙인다
        // (비공개 소카테고리는 합산하지 않는다)
        const children = allPublic.filter(
          (x) => x.id !== collectionId && normalizeParentId(x) === collectionId,
        );
        const ids = mergeCollectionProductIds(c, children);
        if (ids.length === 0) {
          setProducts([]);
          return;
        }

        const [productMap, safetyMap] = await Promise.all([
          loadAllProducts(),
          loadSafetyMap(),
        ]);
        if (cancelled) return;
        const arranged: Product[] = [];
        for (const pid of ids) {
          const p = productMap.get(pid);
          if (!p) continue;
          const withSafety: Product = {
            ...p,
            safetyStock: safetyMap.get(p.id) ?? 0,
          };
          if (isShoppableProduct(withSafety)) arranged.push(withSafety);
        }
        setProducts(limit && limit > 0 ? arranged.slice(0, limit) : arranged);
      } catch (err) {
        if (!cancelled) console.error("[collection-grid]", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [collectionId, limit]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[3/4] w-full" />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    if (emptyAsCard) {
      return (
        <div className="rounded-md border border-dashed border-border bg-muted/30 p-8 text-center">
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        </div>
      );
    }
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
