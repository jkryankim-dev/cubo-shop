import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SiteHomeSettings } from "@/types";

/**
 * 홈 히어로 바로 아래 전폭 프로모 배너.
 * 문구·링크는 관리자 설정(shop_site_settings/home) 기반.
 * 브랜드 컬러와 lucide 아이콘만 사용 (저작권 있는 아트워크·상품 사진 사용 금지).
 */
export function HomePromoBanner({
  banner,
}: {
  banner: SiteHomeSettings["promoBanner"];
}) {
  if (!banner.enabled) return null;

  const external = banner.cta.href.startsWith("https://");

  return (
    <section className="bg-brand-pink text-white" aria-label={banner.title}>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between md:py-10">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-1 size-6 shrink-0" aria-hidden />
          <div>
            {banner.badge && (
              <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold tracking-wide">
                {banner.badge}
              </span>
            )}
            <h2 className="text-xl font-bold tracking-tight md:text-2xl">
              {banner.title}
            </h2>
            {banner.subtitle && (
              <p className="mt-1 text-sm leading-6 text-white/85 md:text-base">
                {banner.subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {external ? (
            <a
              href={banner.cta.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-md bg-white px-6 text-sm font-semibold text-brand-pink transition-opacity hover:opacity-90"
            >
              {banner.cta.label}
              <ArrowRight className="size-4" aria-hidden />
            </a>
          ) : (
            <Button
              asChild
              size="lg"
              className="bg-white text-brand-pink shadow-none hover:opacity-90"
            >
              <Link href={banner.cta.href}>
                {banner.cta.label}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
