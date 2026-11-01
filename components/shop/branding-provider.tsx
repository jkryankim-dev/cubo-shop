"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_BRANDING,
  brandingToCssVars,
  ensureFontCssLoaded,
  removeFontCss,
} from "@/lib/branding";
import { getBrandingSettings } from "@/lib/site-settings";
import type { BrandFontKey, SiteBrandingSettings } from "@/types";

interface BrandingContextValue {
  /** 현재 브랜딩 설정 (로딩 전에는 DEFAULT_BRANDING 로 동작 — 깜빡임 최소화) */
  branding: SiteBrandingSettings;
  /** 설정을 다시 읽어와 즉시 반영 (관리자 저장 후 호출) */
  refresh: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue | undefined>(
  undefined,
);

const VARS_STYLE_ID = "branding-vars";

/** 기본값과 완전히 같으면 아무것도 주입하지 않기 위한 비교 */
function isDefaultBranding(b: SiteBrandingSettings): boolean {
  const d = DEFAULT_BRANDING;
  return (
    b.siteName === d.siteName &&
    b.logo.mode === d.logo.mode &&
    b.logo.url === d.logo.url &&
    b.logo.heightPx === d.logo.heightPx &&
    b.font.body === d.font.body &&
    (b.font.heading ?? null) === (d.font.heading ?? null) &&
    b.colors.mint === d.colors.mint &&
    b.colors.pink === d.colors.pink &&
    b.colors.red === d.colors.red
  );
}

/**
 * 브랜딩(로고·사이트명·글꼴·색상) 전역 적용 프로바이더.
 *
 * - 저장된 설정(shop_site_settings/branding)을 한 번 읽어 context 로 제공
 * - CSS 변수(<style id="branding-vars">)로 색상·글꼴 오버라이드
 * - 기본값(pretendard)이 아닌 글꼴의 CDN CSS 만 동적으로 로드
 * - document.title 은 건드리지 않음 (metadata 는 app/layout.tsx 정적값)
 */
export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<SiteBrandingSettings>(() =>
    structuredClone(DEFAULT_BRANDING),
  );

  useEffect(() => {
    let cancelled = false;
    getBrandingSettings()
      .then((s) => {
        if (!cancelled) setBranding(s);
      })
      .catch((err) => {
        // 설정 로드 실패 시 기본값 유지 (사이트 동작에는 영향 없음)
        console.error("[branding] 설정 로드 실패:", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    setBranding(await getBrandingSettings());
  }, []);

  // 색상·글꼴 CSS 변수를 <head> 에 주입 (기본값이면 주입하지 않음)
  useEffect(() => {
    if (isDefaultBranding(branding)) {
      document.getElementById(VARS_STYLE_ID)?.remove();
      return;
    }
    let el = document.getElementById(VARS_STYLE_ID) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = VARS_STYLE_ID;
      document.head.appendChild(el);
    }
    el.textContent = brandingToCssVars(branding);
  }, [branding]);

  // 기본 글꼴(pretendard, layout 에 정적 포함) 외 선택된 글꼴의 CDN 로드.
  // 키가 바뀌면 이전 키의 <link>/<style> 제거.
  const appliedFontsRef = useRef<Set<BrandFontKey>>(new Set());
  const { body: bodyFont, heading: headingFont } = branding.font;
  useEffect(() => {
    const heading = headingFont ?? bodyFont;
    const wanted = new Set<BrandFontKey>();
    if (bodyFont !== DEFAULT_BRANDING.font.body) wanted.add(bodyFont);
    if (heading !== DEFAULT_BRANDING.font.body) wanted.add(heading);

    for (const key of appliedFontsRef.current) {
      if (!wanted.has(key)) removeFontCss(key);
    }
    for (const key of wanted) ensureFontCssLoaded(key);
    appliedFontsRef.current = wanted;
  }, [bodyFont, headingFont]);

  return (
    <BrandingContext.Provider value={{ branding, refresh }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) {
    throw new Error(
      "useBranding 은 BrandingProvider 내부에서만 사용 가능합니다.",
    );
  }
  return ctx;
}
