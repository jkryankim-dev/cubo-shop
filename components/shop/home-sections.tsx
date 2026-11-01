"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  ShieldCheck,
  Sparkles,
  Truck,
  WalletCards,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CollectionProductGrid } from "@/components/shop/collection-product-grid";
import { FeaturedCollections } from "@/components/shop/featured-collections";
import { HomePromoBanner } from "@/components/shop/home-promo-banner";
import { cn } from "@/lib/utils";
import { DEFAULT_HOME_SETTINGS, getHomeSettings } from "@/lib/site-settings";
import type { HomeFeatureIcon, SiteHomeSettings } from "@/types";

/** "왜 CUBO" 아이콘 키 → lucide 아이콘 컴포넌트 매핑 */
const FEATURE_ICONS: Record<
  HomeFeatureIcon,
  React.ComponentType<{ className?: string }>
> = {
  boxes: Boxes,
  truck: Truck,
  shield: ShieldCheck,
  sparkles: Sparkles,
  "badge-check": BadgeCheck,
  cards: WalletCards,
};

/** features 개수에 따라 그리드 열 배치 (3개 = 기존 3칸, 4개 = 2×2/4열) */
function featureGridCols(count: number): string {
  switch (count) {
    case 4:
      return "md:grid-cols-2 lg:grid-cols-4";
    case 2:
      return "md:grid-cols-2";
    case 1:
      return "";
    default:
      return "md:grid-cols-3";
  }
}

/** 텍스트의 줄바꿈(\n)을 <br/> 로 렌더 */
function MultiLineText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </>
  );
}

/** 히어로 제목 — accent 문자열이 포함되면 첫 번째 일치만 브랜드 핑크로 강조 */
function HeroTitle({ title, accent }: { title: string; accent?: string }) {
  const a = accent?.trim();
  if (!a || !title.includes(a)) return <MultiLineText text={title} />;

  const idx = title.indexOf(a);
  return (
    <>
      <MultiLineText text={title.slice(0, idx)} />
      <span className="text-brand-pink">
        <MultiLineText text={a} />
      </span>
      <MultiLineText text={title.slice(idx + a.length)} />
    </>
  );
}

/**
 * 메인 페이지 본문. 문구·배너는 shop_site_settings/home 설정 기반.
 * 로딩 중엔 기본 문구(DEFAULT_HOME_SETTINGS)로 즉시 렌더하고
 * 설정 도착 시 교체해 깜빡임을 최소화합니다.
 */
export function HomeSections() {
  const [settings, setSettings] = useState<SiteHomeSettings>(
    DEFAULT_HOME_SETTINGS,
  );

  useEffect(() => {
    let cancelled = false;
    getHomeSettings()
      .then((s) => {
        if (!cancelled) setSettings(s);
      })
      .catch((err: unknown) => {
        // 설정 조회 실패 시 기본 문구 유지
        console.error("[home-settings]", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { hero, promoBanner, spotlight, features, featured } = settings;

  return (
    <div>
      <section className="bg-brand-mint/30">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-pink">
              {hero.eyebrow}
            </p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
              <HeroTitle title={hero.title} accent={hero.titleAccent} />
            </h1>
            <p className="mt-5 text-base leading-7 text-foreground/80 md:text-lg">
              {hero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={hero.primaryCta.href}>
                <Button size="lg">{hero.primaryCta.label}</Button>
              </Link>
              {hero.secondaryCta?.label && (
                <Link href={hero.secondaryCta.href}>
                  <Button size="lg" variant="outline">
                    {hero.secondaryCta.label}
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <HomePromoBanner banner={promoBanner} />

      {spotlight.enabled && (
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
                {spotlight.title}
              </h2>
              {spotlight.subtitle && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {spotlight.subtitle}
                </p>
              )}
            </div>
            <Link
              href={`/collections/${spotlight.collectionId}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-pink hover:underline"
            >
              전체 보기
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="mt-8">
            <CollectionProductGrid
              collectionId={spotlight.collectionId}
              limit={spotlight.limit}
              emptyMessage={spotlight.emptyMessage || "입고 준비 중입니다."}
              emptyAsCard
            />
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
          왜 CUBO 인가요
        </h2>
        <div className={cn("mt-8 grid gap-4", featureGridCols(features.length))}>
          {features.map((f, i) => (
            <Feature key={i} item={f} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
          {featured.title}
        </h2>
        {featured.subtitle && (
          <p className="mt-2 text-sm text-muted-foreground">
            {featured.subtitle}
          </p>
        )}
        <div className="mt-8">
          <FeaturedCollections />
        </div>
      </section>
    </div>
  );
}

function Feature({ item }: { item: SiteHomeSettings["features"][number] }) {
  const Icon = FEATURE_ICONS[item.icon];
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center gap-2">
          <Icon className="size-5 text-brand-pink" />
          <h3 className="text-base font-semibold">{item.title}</h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{item.body}</p>
      </CardContent>
    </Card>
  );
}
