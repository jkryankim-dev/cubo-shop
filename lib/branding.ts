// =====================================================================
// 브랜딩 상수·헬퍼 (글꼴 프리셋, 기본값, CSS 변수 생성)
//
// 클라이언트·서버 양쪽에서 import 가능 (Firebase 의존 없음).
// 저장/조회는 lib/site-settings.ts 의 getBrandingSettings /
// upsertBrandingSettings, 전역 적용은 components/shop/branding-provider.tsx.
// =====================================================================

import type { BrandFontKey, SiteBrandingSettings } from "@/types";

/** 시스템 폴백 — CDN 글꼴 로드 실패 시 이 스택으로 자연 폴백 */
const SYSTEM_FALLBACK =
  '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

/** 기본 글꼴(프리텐다드) CDN — app/layout.tsx 에 정적 <link> 로 포함됨 */
export const PRETENDARD_CSS_URL =
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";

export interface FontPreset {
  /** 관리자 화면 셀렉트에 표시할 라벨 */
  label: string;
  /** CSS font-family 값 (시스템 폴백 포함) */
  family: string;
  /** CDN 스타일시트 URL (없으면 로드 불필요) */
  cssUrl?: string;
  /** @font-face 직접 선언이 필요한 글꼴 (cssUrl 대신 사용) */
  fontFaceCss?: string;
}

export const FONT_PRESETS: Record<BrandFontKey, FontPreset> = {
  pretendard: {
    label: "프리텐다드 (추천)",
    family: `"Pretendard Variable", Pretendard, ${SYSTEM_FALLBACK}`,
    cssUrl: PRETENDARD_CSS_URL,
  },
  "noto-sans-kr": {
    label: "Noto Sans KR (구글)",
    family: `"Noto Sans KR", ${SYSTEM_FALLBACK}`,
    cssUrl:
      "https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap",
  },
  "nanum-gothic": {
    label: "나눔고딕 (구글)",
    family: `"Nanum Gothic", ${SYSTEM_FALLBACK}`,
    cssUrl: "https://fonts.googleapis.com/css2?family=Nanum+Gothic:wght@400;700&display=swap",
  },
  "gmarket-sans": {
    label: "지마켓 산스",
    family: `"GmarketSans", ${SYSTEM_FALLBACK}`,
    // 눈누 CDN 은 woff 단일 weight 라 @font-face 를 직접 선언 (Medium 400 + Bold 700)
    fontFaceCss: [
      '@font-face{font-family:"GmarketSans";src:url("https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansMedium.woff") format("woff");font-weight:400;font-style:normal;font-display:swap}',
      '@font-face{font-family:"GmarketSans";src:url("https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansBold.woff") format("woff");font-weight:700;font-style:normal;font-display:swap}',
    ].join("\n"),
  },
  suit: {
    label: "SUIT",
    family: `"SUIT Variable", SUIT, ${SYSTEM_FALLBACK}`,
    cssUrl:
      "https://cdn.jsdelivr.net/gh/sunn-us/SUIT/fonts/variable/woff2/SUIT-Variable.css",
  },
  system: {
    label: "시스템 기본 글꼴",
    family: SYSTEM_FALLBACK,
  },
};

export const BRAND_FONT_KEYS = Object.keys(FONT_PRESETS) as BrandFontKey[];

/** 브랜딩 기본값 — globals.css 의 정적 값과 동일 (미설정 시 이 값으로 동작) */
export const DEFAULT_BRANDING: SiteBrandingSettings = {
  siteName: "CUBO Shop",
  logo: { mode: "mask", heightPx: 32 },
  font: { body: "pretendard" },
  colors: {
    mint: "#7fd9c7",
    pink: "#e91e63",
    red: "#e63946",
  },
};

/** #RRGGBB 형식 검사 (대소문자 모두 허용) */
export function isHexColor(s: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(s);
}

export function isBrandFontKey(v: unknown): v is BrandFontKey {
  return (
    typeof v === "string" &&
    (BRAND_FONT_KEYS as readonly string[]).includes(v)
  );
}

/**
 * 브랜딩 설정을 CSS 변수 오버라이드 문자열로 변환.
 *
 * 기본(selector 생략)은 사이트 전역용 — :root + .dark 두 벌을 생성해서
 * 다크모드의 --primary/--accent/--destructive/--ring 재정의까지 덮어씀.
 * selector 를 넘기면(예: "[data-brand-preview]") 해당 범위에만 적용되는
 * 한 벌만 생성 (관리자 화면의 저장 전 미리보기용).
 */
export function brandingToCssVars(
  b: SiteBrandingSettings,
  selector = ":root",
): string {
  const colorVars = [
    `--brand-mint:${b.colors.mint}`,
    `--brand-pink:${b.colors.pink}`,
    `--brand-red:${b.colors.red}`,
    `--primary:${b.colors.pink}`,
    `--accent:${b.colors.mint}`,
    `--destructive:${b.colors.red}`,
    `--ring:${b.colors.pink}`,
  ].join(";");
  const headingKey = b.font.heading ?? b.font.body;
  const fontVars = [
    `--font-sans:${FONT_PRESETS[b.font.body].family}`,
    `--font-heading:${FONT_PRESETS[headingKey].family}`,
  ].join(";");
  if (selector === ":root") {
    return `:root{${colorVars};${fontVars}}.dark{${colorVars}}`;
  }
  return `${selector}{${colorVars};${fontVars}}`;
}

/**
 * 글꼴 키의 CDN CSS 가 아직 로드되지 않았으면 <head> 에 추가 (중복 로드 방지).
 * 관리자 미리보기·BrandingProvider 공용. 서버 사이드 호출은 no-op.
 */
export function ensureFontCssLoaded(key: BrandFontKey): void {
  if (typeof document === "undefined") return;
  const preset = FONT_PRESETS[key];
  if (!preset) return;
  if (preset.cssUrl) {
    if (
      document.querySelector(`link[rel="stylesheet"][href="${preset.cssUrl}"]`)
    ) {
      return;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = preset.cssUrl;
    document.head.appendChild(link);
    return;
  }
  if (preset.fontFaceCss) {
    const id = `branding-fontface-${key}`;
    if (document.getElementById(id)) return;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = preset.fontFaceCss;
    document.head.appendChild(style);
  }
}

/** 글꼴 키의 CDN 애셋을 <head> 에서 제거 (다른 글꼴로 바꿨을 때 정리용) */
export function removeFontCss(key: BrandFontKey): void {
  if (typeof document === "undefined") return;
  const preset = FONT_PRESETS[key];
  if (!preset) return;
  if (preset.cssUrl) {
    document
      .querySelector(`link[rel="stylesheet"][href="${preset.cssUrl}"]`)
      ?.remove();
    return;
  }
  if (preset.fontFaceCss) {
    document.getElementById(`branding-fontface-${key}`)?.remove();
  }
}
