"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { listBundles } from "@/lib/bundles";
import { formatPriceKRW } from "@/lib/format";
import type { ShopBundle } from "@/types";

export default function AdminBundlesPage() {
  const [bundles, setBundles] = useState<ShopBundle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const items = await listBundles();
        if (cancelled) return;
        setBundles(items);
      } catch (err) {
        if (!cancelled)
          toast.error(err instanceof Error ? err.message : "조회 실패");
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">번들 관리</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            묶음 상품을 한 가격에 파는 번들을 만들고 관리하세요.
          </p>
        </div>
        <Link href="/admin/bundles/new">
          <Button size="sm">
            <Plus className="mr-1 size-4" />
            번들 만들기
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : bundles.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm font-medium">아직 만든 번들이 없어요.</p>
            <p className="text-xs text-muted-foreground">
              묶음 세트 상품을 만들어보세요.
            </p>
            <Link href="/admin/bundles/new" className="mt-1">
              <Button size="sm">
                <Plus className="mr-1 size-4" />첫 번들 만들기
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {bundles.map((b) => (
            <Link key={b.id} href={`/admin/bundles/${b.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="flex gap-3 p-4 text-sm">
                  <div className="size-16 shrink-0 overflow-hidden rounded bg-muted">
                    {b.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={b.imageUrl}
                        alt={b.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">{b.name}</p>
                      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        {b.isPublic ? (
                          <>
                            <Eye className="size-4 text-brand-mint" /> 공개
                          </>
                        ) : (
                          <>
                            <EyeOff className="size-4" /> 비공개
                          </>
                        )}
                      </span>
                    </div>
                    <p className="font-bold text-brand-pink">
                      {formatPriceKRW(b.price)}
                    </p>
                    {b.soldOut && (
                      <span className="inline-block rounded bg-destructive/10 px-1.5 py-0.5 text-xs font-semibold text-destructive">
                        품절
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
