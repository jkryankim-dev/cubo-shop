"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, LogIn, LogOut, Menu, Search, ShoppingCart, User, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CuboLogo } from "@/components/shop/logo";
import { ThemeToggle } from "@/components/shop/theme-toggle";
import { useAuth } from "@/components/auth/auth-provider";
import { useBranding } from "@/components/shop/branding-provider";
import { signOut } from "@/lib/auth";
import { listBundles } from "@/lib/bundles";
import { getCartItems } from "@/lib/cart";
import {
  buildCollectionTree,
  FEATURED_COLLECTION_ID,
  listCollections,
  POKEMON_COLLECTION_ID,
} from "@/lib/collections";
import { cn } from "@/lib/utils";
import type { ShopCollection } from "@/types";

interface NavItem {
  href: string;
  label: string;
  /** true 면 브랜드 핑크 강조 (포켓몬카드) */
  accent?: boolean;
}

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [collections, setCollections] = useState<ShopCollection[]>([]);
  const [hasBundles, setHasBundles] = useState(false);
  const { user, profile, admin, loading } = useAuth();
  const { branding } = useBranding();

  useEffect(() => {
    const update = () => {
      const total = getCartItems().reduce((sum, it) => sum + it.quantity, 0);
      setCartCount(total);
    };
    update();
    window.addEventListener("cubo-cart-changed", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("cubo-cart-changed", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listCollections({ publicOnly: true })
      .then((items) => {
        if (!cancelled) setCollections(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listBundles({ publicOnly: true })
      .then((items) => {
        if (!cancelled) setHasBundles(items.length > 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // 관리자가 만든 공개 컬렉션이 그대로 메뉴가 된다 (관리자 정렬 순서).
  // 홈 추천(featured)은 홈 화면 전용이라 메뉴에서 제외.
  // 소카테고리(parentId) 를 가진 컬렉션은 부모 메뉴 아래에 펼쳐진다.
  const collectionTree = useMemo(
    () =>
      buildCollectionTree(
        collections.filter((c) => c.id !== FEATURED_COLLECTION_ID),
      ),
    [collections],
  );
  const extraNavItems: NavItem[] = [
    ...(hasBundles ? [{ href: "/bundles", label: "번들" }] : []),
    { href: "/cart", label: "장바구니" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="shrink-0" aria-label={`${branding.siteName} 홈으로`}>
          <CuboLogo />
        </Link>

        <nav className="hidden min-w-0 md:flex md:items-center md:gap-5">
          {collectionTree.map((node) =>
            node.children.length > 0 ? (
              // 소카테고리가 있는 카테고리 — 마우스를 올리면(또는 키보드 포커스가
              // 안에 있으면) 바로 아래에 패널이 펼쳐진다.
              // absolute 래퍼의 pt-2 가 부모 링크와 패널 사이에 마우스가 빠지는
              // 틈을 메운다.
              <div
                key={node.id}
                className="group relative shrink-0 whitespace-nowrap"
              >
                <Link
                  href={`/collections/${node.id}`}
                  className={cn(
                    "flex items-center gap-0.5 text-sm font-medium transition-colors hover:text-brand-pink",
                    node.id === POKEMON_COLLECTION_ID
                      ? "text-brand-pink font-semibold"
                      : "text-foreground/80",
                  )}
                >
                  {node.name}
                  <ChevronDown
                    className="size-3 transition-transform group-hover:rotate-180"
                    aria-hidden
                  />
                </Link>
                <div className="invisible absolute left-0 top-full z-50 pt-2 group-hover:visible group-focus-within:visible">
                  <div className="max-h-80 overflow-y-auto rounded-lg border border-border bg-background py-2 shadow-lg">
                    {node.children.map((child) => (
                      <Link
                        key={child.id}
                        href={`/collections/${child.id}`}
                        className="block whitespace-nowrap px-4 py-1.5 text-sm text-foreground/80 transition-colors hover:bg-accent/40 hover:text-foreground"
                      >
                        {child.name}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={node.id}
                href={`/collections/${node.id}`}
                className={cn(
                  "shrink-0 whitespace-nowrap text-sm font-medium transition-colors hover:text-brand-pink",
                  node.id === POKEMON_COLLECTION_ID
                    ? "text-brand-pink font-semibold"
                    : "text-foreground/80",
                )}
              >
                {node.name}
              </Link>
            ),
          )}
          {extraNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "shrink-0 whitespace-nowrap text-sm font-medium transition-colors hover:text-brand-pink",
                item.accent
                  ? "text-brand-pink font-semibold"
                  : "text-foreground/80",
              )}
            >
              {item.label}
            </Link>
          ))}
          {admin && (
            <Link
              href="/admin"
              className="shrink-0 whitespace-nowrap text-sm font-medium text-brand-pink hover:underline"
            >
              관리자
            </Link>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap md:gap-2">
          <Link href="/search" aria-label="검색">
            <Button variant="ghost" size="icon">
              <Search />
            </Button>
          </Link>
          <ThemeToggle />
          <Link href="/cart" className="relative" aria-label="장바구니">
            <Button variant="ghost" size="icon">
              <ShoppingCart />
            </Button>
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-pink px-1 text-xs font-bold leading-none text-primary-foreground">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>

          {!loading && user ? (
            <div className="hidden md:flex md:items-center md:gap-2">
              <Link href="/mypage">
                <Button variant="ghost" size="sm">
                  <User className="mr-1.5" />
                  {profile?.name ?? "마이페이지"}
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => signOut()}
                aria-label="로그아웃"
              >
                <LogOut />
              </Button>
            </div>
          ) : !loading ? (
            <div className="hidden md:flex md:items-center md:gap-1">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  로그인
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm">회원가입</Button>
              </Link>
            </div>
          ) : null}

          <Link href="/mypage" className="md:hidden" aria-label="마이페이지">
            <Button variant="ghost" size="icon">
              {user ? <User /> : <LogIn />}
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="메뉴 열기"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "md:hidden border-t border-border bg-background",
          mobileOpen ? "block" : "hidden",
        )}
      >
        <nav className="mx-auto flex max-w-6xl flex-col px-4 py-2 sm:px-6">
          {collectionTree.map((node) => (
            <div key={node.id}>
              <Link
                href={`/collections/${node.id}`}
                className={cn(
                  "block rounded-md px-3 py-3 text-base font-medium transition-colors hover:bg-accent",
                  node.id === POKEMON_COLLECTION_ID
                    ? "text-brand-pink font-semibold hover:text-brand-pink"
                    : "text-foreground/90 hover:text-accent-foreground",
                )}
                onClick={() => setMobileOpen(false)}
              >
                {node.name}
              </Link>
              {node.children.length > 0 && (
                // 소카테고리 — 들여쓰고 항상 펼쳐진 상태로 나열
                <div className="ml-5 flex flex-col border-l border-border pb-1 pl-2">
                  {node.children.map((child) => (
                    <Link
                      key={child.id}
                      href={`/collections/${child.id}`}
                      className="rounded-md px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-accent hover:text-accent-foreground"
                      onClick={() => setMobileOpen(false)}
                    >
                      {child.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          {extraNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-3 text-base font-medium text-foreground/90 transition-colors hover:bg-accent hover:text-accent-foreground"
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          {admin && (
            <Link
              href="/admin"
              className="rounded-md px-3 py-3 text-base font-medium text-brand-pink"
              onClick={() => setMobileOpen(false)}
            >
              관리자
            </Link>
          )}
          {!user && (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-3 text-base font-medium"
                onClick={() => setMobileOpen(false)}
              >
                로그인
              </Link>
              <Link
                href="/signup"
                className="rounded-md px-3 py-3 text-base font-medium text-brand-pink"
                onClick={() => setMobileOpen(false)}
              >
                회원가입
              </Link>
            </>
          )}
          {user && (
            <button
              type="button"
              className="rounded-md px-3 py-3 text-left text-base font-medium text-destructive"
              onClick={() => {
                setMobileOpen(false);
                signOut();
              }}
            >
              로그아웃
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
