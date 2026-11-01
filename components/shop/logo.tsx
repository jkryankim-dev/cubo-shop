"use client";

import { useBranding } from "@/components/shop/branding-provider";
import { cn } from "@/lib/utils";

interface CuboLogoProps {
  className?: string;
  /**
   * Tailwind 색상 클래스 (예: "bg-brand-pink", "bg-background", "bg-foreground", "bg-primary").
   * mask 모드에서 로고를 채울 색. 기본은 `bg-primary` — primary 토큰이 라이트/다크
   * 모두 핑크라 다크모드 자동 호환. 어두운 헤더 위에선 "bg-background" 처럼
   * 밝은 색으로 호출.
   */
  color?: string;
  /**
   * 로고 높이(px). 생략하면 브랜딩 설정(관리자 편집, 기본 32)을 따름.
   * 헤더보다 작은 자리(푸터·관리자 헤더)에서 사용.
   */
  heightPx?: number;
}

function maskStyle(url: string): React.CSSProperties {
  return {
    WebkitMaskImage: `url(${url})`,
    maskImage: `url(${url})`,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskSize: "contain",
    maskSize: "contain",
    WebkitMaskPosition: "center",
    maskPosition: "center",
  };
}

/**
 * CUBO 워드마크 로고 — 브랜딩 설정(/admin/settings/branding)을 따름.
 *
 * - mask  (기본): 검은 PNG 를 CSS mask 로 브랜드색에 입혀 렌더.
 *                 기본 이미지는 /public/cubo-logo.png (검은 단색 PNG 전제).
 * - image      : 관리자가 업로드한 이미지를 원본 그대로 렌더.
 * - text       : 사이트명 텍스트를 제목 글꼴·브랜드 핑크로 렌더.
 */
export function CuboLogo({
  className,
  color = "bg-primary",
  heightPx,
}: CuboLogoProps) {
  const { branding } = useBranding();
  const height = heightPx ?? branding.logo.heightPx;
  const url = branding.logo.url || "/cubo-logo.png";

  if (branding.logo.mode === "text") {
    return (
      <span
        className={cn(
          "font-heading font-extrabold leading-none text-brand-pink",
          className,
        )}
        style={{ fontSize: Math.round(height * 0.55) }}
      >
        {branding.siteName}
      </span>
    );
  }

  if (branding.logo.mode === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Storage 다운로드 URL 의 도메인이 가변이라 next/image remotePatterns 등록이 필요함. 설정 이미지 하나에 그 설정을 요구하지 않도록 <img> 사용.
      <img
        src={url}
        alt={branding.siteName}
        className={cn("object-contain", className)}
        style={{ height, width: "auto" }}
      />
    );
  }

  // mask 모드 (기본) — 원본 PNG 가 2:1 이라 가로는 높이의 2 배로 잡음.
  return (
    <div
      role="img"
      aria-label={branding.siteName}
      className={cn(color, className)}
      style={{ height, width: height * 2, ...maskStyle(url) }}
    />
  );
}
