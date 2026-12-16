"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth/auth-provider";
import { BundleImage } from "@/components/shop/bundle-image";
import { listBundles } from "@/lib/bundles";
import { formatPriceKRW } from "@/lib/format";
import type { ShopBundle } from "@/types";

export default function BundlesView() {
  const { canViewPrice, loading: authLoading } = useAuth();
  const [bundles, setBundles] = useState<ShopBundle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const list = await listBundles({ publicOnly: true });
        if (cancelled) return;
        setBundles(list);
      } catch (err) {
        if (!cancelled) console.error("[bundles]", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">번들</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        묶음 구성으로 판매하는 세트 상품입니다.
      </p>

      <div className="mt-8">
        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full" />
            ))}
          </div>
        ) : bundles.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            등록된 번들이 없습니다.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {bundles.map((b) => {
              const soldOut = !!b.soldOut;
              return (
                <Link key={b.id} href={`/bundles/${b.id}`} className="group">
                  <Card className="overflow-hidden transition-shadow group-hover:shadow-lg">
                    <div className="relative aspect-square w-full">
                      <BundleImage
                        url={b.imageUrl}
                        alt={b.name}
                        className="h-full w-full"
                      />
                      <span className="absolute left-2 top-2 rounded-md bg-brand-pink px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                        번들
                      </span>
                      {soldOut && (
                        <span className="absolute right-2 top-2 rounded-md bg-foreground/80 px-2 py-0.5 text-xs font-semibold text-background">
                          품절
                        </span>
                      )}
                    </div>
                    <CardContent className="space-y-1 p-3">
                      <p className="line-clamp-2 text-sm font-medium text-foreground/90">
                        {b.name}
                      </p>
                      {!authLoading && canViewPrice && (
                        <p className="text-base font-bold text-brand-pink">
                          {formatPriceKRW(b.price)}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
