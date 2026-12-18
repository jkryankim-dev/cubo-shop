"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { collection, getDocs } from "firebase/firestore";

import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/shop/product-card";
import { db } from "@/lib/firebase";
import {
  getCollection,
  listCollections,
  mergeCollectionProductIds,
  normalizeParentId,
} from "@/lib/collections";
import { getDisplayPrice, isShoppableProduct } from "@/lib/visibility";
import { cn } from "@/lib/utils";
import type { Product, ShopCollection } from "@/types";

type SortKey = "curated" | "name" | "priceAsc" | "priceDesc" | "newest";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "curated", label: "추천 순" },
  { value: "name", label: "이름 순" },
  { value: "priceAsc", label: "가격 낮은 순" },
  { value: "priceDesc", label: "가격 높은 순" },
  { value: "newest", label: "최신 등록" },
];

/** 제목 아래 소카테고리 칩 (링크) — active 면 현재 위치 표시 */
interface CollectionChip {
  id: string;
  name: string;
  href: string;
  active: boolean;
}

export default function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [coll, setColl] = useState<ShopCollection | null>(null);
  const [chips, setChips] = useState<CollectionChip[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("curated");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        // 컬렉션 문서 + 공개 컬렉션 전체 (소카테고리 판정) 를 1회씩 조회한다.
        // 비공개 소카테고리는 부모 페이지에 합산하지 않는다.
        const [c, allPublic] = await Promise.all([
          getCollection(slug),
          listCollections({ publicOnly: true }),
        ]);
        if (cancelled) return;
        if (!c || !c.isPublic) {
          notFound();
          return;
        }
        setColl(c);

        // 현재 컬렉션의 공개 소카테고리
        const children = allPublic.filter(
          (x) => x.id !== slug && normalizeParentId(x) === slug,
        );
        // 소카테고리면 부모(공개된 경우) 를 찾는다
        const pid = normalizeParentId(c);
        const parent =
          pid && pid !== slug
            ? allPublic.find((p) => p.id === pid) ?? null
            : null;

        let nextChips: CollectionChip[] = [];
        let ids = c.productIds;
        if (children.length > 0) {
          // 부모 페이지 — 부모 상품 뒤에 소카테고리 상품을 이어 붙인다
          ids = mergeCollectionProductIds(c, children);
          nextChips = [
            {
              id: slug,
              name: "전체",
              href: `/collections/${slug}`,
              active: true,
            },
            ...children.map((ch) => ({
              id: ch.id,
              name: ch.name,
              href: `/collections/${ch.id}`,
              active: false,
            })),
          ];
        } else if (parent) {
          // 소카테고리 페이지 — 부모의 전체 + 형제들 칩, 자기 자신 활성
          const siblings = allPublic.filter(
            (x) => x.id !== parent.id && normalizeParentId(x) === parent.id,
          );
          nextChips = [
            {
              id: parent.id,
              name: "전체",
              href: `/collections/${parent.id}`,
              active: false,
            },
            ...siblings.map((ch) => ({
              id: ch.id,
              name: ch.name,
              href: `/collections/${ch.id}`,
              active: ch.id === slug,
            })),
          ];
        }
        setChips(nextChips);

        if (ids.length === 0) {
          setProducts([]);
          return;
        }

        const snap = await getDocs(collection(db, "products"));
        if (cancelled) return;
        const map = new Map(
          snap.docs.map((d) => [d.id, { id: d.id, ...d.data() } as Product]),
        );
        const arranged: Product[] = [];
        for (const productId of ids) {
          const p = map.get(productId);
          if (p && isShoppableProduct(p)) arranged.push(p);
        }
        setProducts(arranged);
      } catch (err) {
        if (!cancelled) console.error("[collection]", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const sorted = useMemo(() => {
    const arr = [...products];
    switch (sortKey) {
      case "name":
        return arr.sort((a, b) =>
          (a.name ?? "").localeCompare(b.name ?? "", "ko"),
        );
      case "priceAsc":
        return arr.sort((a, b) => getDisplayPrice(a) - getDisplayPrice(b));
      case "priceDesc":
        return arr.sort((a, b) => getDisplayPrice(b) - getDisplayPrice(a));
      case "newest":
        return arr.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      case "curated":
      default:
        return arr;
    }
  }, [products, sortKey]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!coll) return null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{coll.name}</h1>
          {coll.description && (
            <p className="mt-2 text-sm text-muted-foreground">
              {coll.description}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            상품 {sorted.length}개
          </p>
        </div>

        {sorted.length > 1 && (
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </header>

      {chips.length > 0 && (
        // 소카테고리 칩 줄 — 모바일에서는 가로 스크롤
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {chips.map((chip) => (
            <Link
              key={chip.id}
              href={chip.href}
              aria-current={chip.active ? "page" : undefined}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors",
                chip.active
                  ? "border-brand-pink/50 bg-brand-pink/10 font-medium text-brand-pink"
                  : "border-border bg-background text-foreground/80 hover:bg-accent/40 hover:text-foreground",
              )}
            >
              {chip.name}
            </Link>
          ))}
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-muted/30 p-8 text-center">
          <p className="text-base font-semibold">
            아직 등록된 상품이 없습니다.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            관리자가 상품을 추가하면 자동으로 표시됩니다.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
