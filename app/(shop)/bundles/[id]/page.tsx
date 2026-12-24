"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { notFound, useRouter } from "next/navigation";
import { ShoppingCart, Truck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/components/auth/auth-provider";
import { BundleImage } from "@/components/shop/bundle-image";
import { useSitePolicy } from "@/components/shop/site-policy";
import { getBundle } from "@/lib/bundles";
import { addToCart } from "@/lib/cart";
import { formatPriceKRW } from "@/lib/format";
import type { ShopBundle } from "@/types";

export default function BundleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const {
    user,
    profile,
    approvedBusiness,
    canViewPrice,
    loading: authLoading,
  } = useAuth();
  const policy = useSitePolicy();
  const [bundle, setBundle] = useState<ShopBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
        setLoading(false);
        return;
      }
      try {
        const b = await getBundle(id);
        if (cancelled) return;
        if (!b || !b.isPublic) {
          notFound();
          return;
        }
        setBundle(b);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "번들 로드 실패");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-2">
          <Skeleton className="aspect-square w-full" />
          <div className="space-y-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <p className="text-base font-medium">
          {error ?? "번들을 찾을 수 없습니다."}
        </p>
      </div>
    );
  }

  const soldOut = !!bundle.soldOut;
  const qty = quantity;
  const subTotal = bundle.price * qty;

  function decreaseQty() {
    setQuantity(Math.max(1, qty - 1));
  }
  function increaseQty() {
    setQuantity(qty + 1);
  }
  function handleAddToCart() {
    addToCart(bundle!.id, qty, "bundle");
    toast.success("장바구니에 담았어요.");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <BundleImage
            url={bundle.imageUrl}
            alt={bundle.name}
            className="aspect-square w-full rounded-lg"
          />
        </div>

        <div className="space-y-5">
          <div>
            <span className="rounded-md bg-brand-pink px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              번들
            </span>
            {soldOut && (
              <span className="ml-1.5 rounded-md bg-foreground/80 px-2 py-0.5 text-xs font-semibold text-background">
                품절
              </span>
            )}
            <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight md:text-3xl">
              {bundle.name}
            </h1>
          </div>

          {bundle.description && (
            <p className="whitespace-pre-line text-sm text-foreground/90">
              {bundle.description}
            </p>
          )}

          {!authLoading && canViewPrice && (
            <div className="space-y-1">
              <span className="text-3xl font-extrabold text-brand-pink">
                {formatPriceKRW(bundle.price)}
              </span>
            </div>
          )}

          <Separator />

          {!authLoading && !approvedBusiness ? (
            <div className="rounded-md border border-dashed border-brand-pink/40 bg-brand-pink/5 p-4 text-center">
              <p className="text-sm font-semibold">
                구매는 사업자 승인 회원만 가능합니다
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {!user || user.isAnonymous
                  ? "사업자 회원 가입·로그인 후 구매 진행이 가능합니다."
                  : profile?.businessLicense?.status === "pending"
                    ? "사업자등록증 검토 중입니다. 승인되면 결제가 활성화됩니다."
                    : profile?.businessLicense?.status === "rejected"
                      ? "사업자등록증이 반려되었습니다. 마이페이지에서 다시 업로드해주세요."
                      : "사업자등록증을 등록하시면 검토 후 결제가 활성화됩니다."}
              </p>
              <div className="mt-3 flex justify-center gap-2">
                {!user || user.isAnonymous ? (
                  <>
                    <Link href="/login">
                      <Button size="sm" variant="outline">
                        로그인
                      </Button>
                    </Link>
                    <Link href="/signup">
                      <Button size="sm">사업자 회원가입</Button>
                    </Link>
                  </>
                ) : (
                  <Link href="/mypage/business-license">
                    <Button size="sm">사업자등록증 등록</Button>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    수량 (세트)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={decreaseQty}
                      disabled={soldOut || qty <= 1}
                    >
                      −
                    </Button>
                    <span className="min-w-10 text-center text-sm">{qty}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={increaseQty}
                      disabled={soldOut}
                    >
                      +
                    </Button>
                  </div>
                </div>
                <div className="flex items-baseline justify-between rounded-md bg-muted/40 px-3 py-2">
                  <span className="text-sm text-muted-foreground">총 상품 금액</span>
                  <span className="text-xl font-bold text-brand-pink">
                    {formatPriceKRW(subTotal)}
                  </span>
                </div>
              </div>

              <Button
                variant="outline"
                size="lg"
                className="w-full"
                disabled={soldOut}
                onClick={handleAddToCart}
              >
                <ShoppingCart className="mr-1.5 size-4" /> 장바구니 담기
              </Button>
              <Button
                size="lg"
                className="w-full"
                disabled={soldOut}
                onClick={() => {
                  addToCart(bundle.id, qty, "bundle");
                  router.push("/checkout");
                }}
              >
                바로 구매
              </Button>
              {soldOut && (
                <p className="text-sm text-destructive">현재 품절입니다.</p>
              )}
            </>
          )}

          {(policy.shippingCardTitle || policy.sameDayShippingNotice) && (
            <Card className="border-brand-mint/40 bg-brand-mint/10">
              <CardContent className="flex items-center gap-3 p-4 text-sm">
                <Truck className="size-5 shrink-0 text-foreground/80" />
                <div>
                  {policy.shippingCardTitle && (
                    <p className="font-medium">{policy.shippingCardTitle}</p>
                  )}
                  {policy.sameDayShippingNotice && (
                    <p className="text-xs text-muted-foreground">
                      {policy.sameDayShippingNotice}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
