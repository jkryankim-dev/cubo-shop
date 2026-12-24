// =====================================================================
// 사이트 공통 설정 (관리자 입력 기반)
//
// 컬렉션: shop_site_settings/{key}
// 누구나 read (결제 화면 등에서 사용), 쓰기는 관리자만 (rules 가드).
// =====================================================================

import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from "firebase/firestore";

import { db } from "./firebase";
import { POKEMON_COLLECTION_ID } from "./collections";
import {
  DEFAULT_BRANDING,
  isBrandFontKey,
  isHexColor,
} from "./branding";
import type {
  HomeCta,
  HomeFeatureIcon,
  HomeFeatureItem,
  SiteBrandingSettings,
  SiteHomeSettings,
  SitePaymentSettings,
} from "@/types";

const COLLECTION = "shop_site_settings";
const PAYMENT_DOC = "payment";
const HOME_DOC = "home";
const BRANDING_DOC = "branding";

/** 무통장입금용 회사 법인계좌 설정 조회. 없으면 null. */
export async function getPaymentSettings(): Promise<SitePaymentSettings | null> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return null;
  const snap = await getDoc(doc(db, COLLECTION, PAYMENT_DOC));
  if (!snap.exists()) return null;
  return snap.data() as SitePaymentSettings;
}

export interface UpsertPaymentSettingsInput {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  noticeText?: string;
  updatedBy: string;
}

/** 무통장입금 계좌 정보 upsert (관리자 전용). */
export async function upsertPaymentSettings(
  input: UpsertPaymentSettingsInput,
): Promise<void> {
  const bankName = input.bankName.trim();
  const accountNumber = input.accountNumber.trim();
  const accountHolder = input.accountHolder.trim();
  if (!bankName || !accountNumber || !accountHolder) {
    throw new Error("은행명·계좌번호·예금주를 모두 입력해주세요.");
  }
  await setDoc(
    doc(db, COLLECTION, PAYMENT_DOC),
    {
      bankName,
      accountNumber,
      accountHolder,
      noticeText: input.noticeText?.trim() || "",
      updatedAt: serverTimestamp(),
      updatedBy: input.updatedBy,
    },
    { merge: true },
  );
}

// =====================================================================
// 홈 화면 문구·배너 설정 (shop_site_settings/home)
// =====================================================================

/** 홈 기본 문구. 관리자가 저장한 값이 없거나 일부 필드만 있을 때의 기본값. */
export const DEFAULT_HOME_SETTINGS: SiteHomeSettings = {
  hero: {
    eyebrow: "인형뽑기 전문 도매샵",
    title: "피규어, 가방, 봉제인형 등\n온라인 도매몰.",
    titleAccent: "온라인 도매몰.",
    subtitle:
      "인형뽑기 매장에 필요한 인기 라인업을 한 곳에서 도매가로 공급합니다. 사업자등록증만 등록하시면 사업자 회원 단가가 자동 적용됩니다.",
    primaryCta: { label: "상품 카탈로그", href: "/products" },
    secondaryCta: { label: "사업자 회원가입", href: "/signup" },
  },
  promoBanner: {
    enabled: true,
    badge: "NEW",
    title: "포켓몬카드 박스 입고",
    subtitle: "한글판·일어판 정품 박스를 도매가로 공급합니다.",
    cta: {
      label: "포켓몬카드 보러가기",
      href: `/collections/${POKEMON_COLLECTION_ID}`,
    },
  },
  spotlight: {
    enabled: true,
    collectionId: POKEMON_COLLECTION_ID,
    title: "포켓몬카드 박스",
    subtitle: "정품 박스 단위 도매. 한글판·일어판 준비 중.",
    limit: 8,
    emptyMessage: "입고 준비 중입니다.",
  },
  features: [
    {
      icon: "cards",
      title: "정품 포켓몬카드 박스",
      body: "한글판·일어판 정품 박스를 박스 단위로 도매 공급합니다.",
    },
    {
      icon: "boxes",
      title: "피규어부터 봉제인형까지",
      body: "피규어, 가방, 키링, 봉제인형 등 매장에 필요한 카테고리를 한 곳에서.",
    },
    {
      icon: "truck",
      title: "전국 빠른 택배 배송",
      body: "평일 오후 2시 이전 입금 확인 건은 당일 출고를 원칙으로 합니다.",
    },
    {
      icon: "shield",
      title: "사업자 회원 도매가",
      body: "사업자등록증 검토 후 사업자 단가가 자동 적용됩니다.",
    },
  ],
  featured: {
    title: "이번 주 추천 상품",
    subtitle: "매장 베스트 셀러부터 신상품까지, CUBO 가 고른 추천 라인업.",
  },
};

// ---------- 병합 헬퍼 (저장 문서 → SiteHomeSettings 보정) ----------

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** 문자열이면 그 값, 아니면 기본값. (빈 문자열은 "명시적으로 끔" 이므로 유지) */
function strOr(v: unknown, fallback: string): string {
  return typeof v === "string" ? v : fallback;
}

function boolOr(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function ctaOr(v: unknown, fallback: HomeCta): HomeCta {
  if (!isPlainObj(v)) return { ...fallback };
  return {
    label: strOr(v.label, fallback.label),
    href: strOr(v.href, fallback.href),
  };
}

function optionalCtaOr(v: unknown, fallback?: HomeCta): HomeCta | undefined {
  if (!isPlainObj(v)) return fallback ? { ...fallback } : undefined;
  return { label: strOr(v.label, ""), href: strOr(v.href, "") };
}

const FEATURE_ICON_KEYS: readonly HomeFeatureIcon[] = [
  "boxes",
  "truck",
  "shield",
  "sparkles",
  "badge-check",
  "cards",
];

function isFeatureIcon(v: unknown): v is HomeFeatureIcon {
  return (
    typeof v === "string" &&
    (FEATURE_ICON_KEYS as readonly string[]).includes(v)
  );
}

/** 저장된 features 배열 보정 — 고장난 항목은 걸러내고, 전부 고장났으면 기본값. */
function featuresOr(v: unknown): HomeFeatureItem[] {
  if (!Array.isArray(v) || v.length === 0) {
    return DEFAULT_HOME_SETTINGS.features.map((f) => ({ ...f }));
  }
  const items: HomeFeatureItem[] = [];
  for (const it of v) {
    if (!isPlainObj(it)) continue;
    const title = strOr(it.title, "");
    if (!title.trim()) continue;
    items.push({
      icon: isFeatureIcon(it.icon) ? it.icon : "sparkles",
      title,
      body: strOr(it.body, ""),
    });
  }
  return items.length > 0
    ? items
    : DEFAULT_HOME_SETTINGS.features.map((f) => ({ ...f }));
}

/** limit 보정 — 숫자가 아니면 기본값, 숫자면 4~16 으로 클램프 */
function limitOr(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    return DEFAULT_HOME_SETTINGS.spotlight.limit;
  }
  return Math.min(16, Math.max(4, Math.round(v)));
}

/**
 * 저장된 문서 데이터를 DEFAULT_HOME_SETTINGS 와 깊은 병합.
 * 누락/타입 이상 필드는 기본값으로 보정하고, features 배열은
 * 저장값이 유효하면 통째로 대체합니다.
 */
function mergeHomeSettings(raw: Record<string, unknown>): SiteHomeSettings {
  const d = DEFAULT_HOME_SETTINGS;
  const hero = isPlainObj(raw.hero) ? raw.hero : {};
  const promo = isPlainObj(raw.promoBanner) ? raw.promoBanner : {};
  const spot = isPlainObj(raw.spotlight) ? raw.spotlight : {};
  const featured = isPlainObj(raw.featured) ? raw.featured : {};

  return {
    hero: {
      eyebrow: strOr(hero.eyebrow, d.hero.eyebrow),
      title: strOr(hero.title, d.hero.title),
      titleAccent: strOr(hero.titleAccent, d.hero.titleAccent ?? ""),
      subtitle: strOr(hero.subtitle, d.hero.subtitle),
      primaryCta: ctaOr(hero.primaryCta, d.hero.primaryCta),
      secondaryCta: optionalCtaOr(hero.secondaryCta, d.hero.secondaryCta),
    },
    promoBanner: {
      enabled: boolOr(promo.enabled, d.promoBanner.enabled),
      badge: strOr(promo.badge, d.promoBanner.badge ?? ""),
      title: strOr(promo.title, d.promoBanner.title),
      subtitle: strOr(promo.subtitle, d.promoBanner.subtitle ?? ""),
      cta: ctaOr(promo.cta, d.promoBanner.cta),
    },
    spotlight: {
      enabled: boolOr(spot.enabled, d.spotlight.enabled),
      collectionId: strOr(spot.collectionId, d.spotlight.collectionId),
      title: strOr(spot.title, d.spotlight.title),
      subtitle: strOr(spot.subtitle, d.spotlight.subtitle ?? ""),
      limit: limitOr(spot.limit),
      emptyMessage: strOr(spot.emptyMessage, d.spotlight.emptyMessage ?? ""),
    },
    features: featuresOr(raw.features),
    featured: {
      title: strOr(featured.title, d.featured.title),
      subtitle: strOr(featured.subtitle, d.featured.subtitle ?? ""),
    },
    updatedAt: raw.updatedAt as Timestamp | undefined,
    updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : undefined,
  };
}

/** 홈 문구·배너 설정 조회. 문서가 없거나 env 미설정이면 기본값을 반환. */
export async function getHomeSettings(): Promise<SiteHomeSettings> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
    return mergeHomeSettings({});
  }
  const snap = await getDoc(doc(db, COLLECTION, HOME_DOC));
  if (!snap.exists()) return mergeHomeSettings({});
  return mergeHomeSettings(snap.data() as Record<string, unknown>);
}

// ---------- 저장 (관리자 전용, Firestore rules 가드) ----------

function requiredText(v: string | undefined, label: string): string {
  const s = (v ?? "").trim();
  if (!s) throw new Error(`${label} 은(는) 필수 입력입니다.`);
  return s;
}

/** 내부 경로("/") 또는 외부 링크("https://") 만 허용 */
function validHref(v: string | undefined, label: string): string {
  const s = (v ?? "").trim();
  if (!s.startsWith("/") && !s.startsWith("https://")) {
    throw new Error(
      `${label} 링크는 / 로 시작하는 내부 경로 또는 https:// 로 시작해야 합니다.`,
    );
  }
  return s;
}

/**
 * 홈 문구·배너 설정 전체 저장 (upsert).
 * merge:false 로 통째로 덮어써 과거 필드가 남지 않게 합니다.
 */
export async function upsertHomeSettings(
  input: SiteHomeSettings,
  updatedBy: string,
): Promise<void> {
  const hero = input.hero;
  const secondaryLabel = hero.secondaryCta?.label?.trim() ?? "";
  const secondaryHref = hero.secondaryCta?.href?.trim() ?? "";
  const promo = input.promoBanner;
  const spot = input.spotlight;

  const features = (input.features ?? []).map((f) => ({
    icon: isFeatureIcon(f.icon) ? f.icon : "sparkles",
    title: requiredText(f.title, "왜 CUBO 항목 제목"),
    body: requiredText(f.body, "왜 CUBO 항목 설명"),
  }));
  if (features.length < 3 || features.length > 4) {
    throw new Error("왜 CUBO 항목은 3~4개로 맞춰주세요.");
  }
  if (!Number.isInteger(spot.limit) || spot.limit < 4 || spot.limit > 16) {
    throw new Error("스포트라이트 상품 수는 4~16 사이의 정수로 입력해주세요.");
  }

  const payload: SiteHomeSettings = {
    hero: {
      eyebrow: requiredText(hero.eyebrow, "히어로 상단 문구"),
      title: requiredText(hero.title, "히어로 제목"),
      titleAccent: hero.titleAccent?.trim() ?? "",
      subtitle: requiredText(hero.subtitle, "히어로 설명 문구"),
      primaryCta: {
        label: requiredText(hero.primaryCta.label, "히어로 기본 버튼 문구"),
        href: validHref(hero.primaryCta.href, "히어로 기본 버튼"),
      },
      // 보조 버튼은 문구가 비어있으면 버튼 자체를 숨김 (빈 값 그대로 저장)
      secondaryCta: {
        label: secondaryLabel,
        href: secondaryLabel
          ? validHref(secondaryHref, "히어로 보조 버튼")
          : secondaryHref,
      },
    },
    promoBanner: {
      enabled: promo.enabled === true,
      badge: promo.badge?.trim() ?? "",
      // 숨김 상태에서는 필수 검증 생략 (빈 값 저장 가능)
      title: promo.enabled
        ? requiredText(promo.title, "배너 제목")
        : promo.title?.trim() ?? "",
      subtitle: promo.subtitle?.trim() ?? "",
      cta: {
        label: promo.enabled
          ? requiredText(promo.cta?.label, "배너 버튼 문구")
          : promo.cta?.label?.trim() ?? "",
        href: promo.enabled
          ? validHref(promo.cta?.href, "배너 버튼")
          : promo.cta?.href?.trim() ?? "",
      },
    },
    spotlight: {
      enabled: spot.enabled === true,
      collectionId: spot.enabled
        ? requiredText(spot.collectionId, "스포트라이트 컬렉션")
        : spot.collectionId?.trim() ?? "",
      title: spot.enabled
        ? requiredText(spot.title, "스포트라이트 제목")
        : spot.title?.trim() ?? "",
      subtitle: spot.subtitle?.trim() ?? "",
      limit: spot.limit,
      emptyMessage: spot.emptyMessage?.trim() ?? "",
    },
    features,
    featured: {
      title: requiredText(input.featured.title, "추천 섹션 제목"),
      subtitle: input.featured.subtitle?.trim() ?? "",
    },
  };

  await setDoc(
    doc(db, COLLECTION, HOME_DOC),
    {
      ...payload,
      updatedAt: serverTimestamp(),
      updatedBy,
    },
    { merge: false },
  );
}

// =====================================================================
// 브랜딩 설정 (shop_site_settings/branding) — 로고·사이트명·글꼴·브랜드 색상
// =====================================================================

const LOGO_MODES = ["mask", "image", "text"] as const;
type LogoMode = (typeof LOGO_MODES)[number];

function isLogoMode(v: unknown): v is LogoMode {
  return typeof v === "string" && (LOGO_MODES as readonly string[]).includes(v);
}

/** 로고 URL 보정 — "/..." 내부 경로 또는 "https://..." 만 허용, 아니면 undefined */
function logoUrlOr(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  const s = v.trim();
  return s.startsWith("/") || s.startsWith("https://") ? s : undefined;
}

/** hex 문자열 보정 — #RRGGBB 면 소문자로 정규화, 아니면 기본값 */
function hexOr(v: unknown, fallback: string): string {
  return typeof v === "string" && isHexColor(v) ? v.toLowerCase() : fallback;
}

/** heightPx 보정 — 숫자 아니면 기본값, 20~64 정수로 클램프 */
function heightPxOr(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    return DEFAULT_BRANDING.logo.heightPx;
  }
  return Math.min(64, Math.max(20, Math.round(v)));
}

/**
 * 저장된 브랜딩 문서를 DEFAULT_BRANDING 와 깊은 병합.
 * 누락/타입 이상 필드는 기본값으로 보정합니다.
 */
function mergeBrandingSettings(
  raw: Record<string, unknown>,
): SiteBrandingSettings {
  const d = DEFAULT_BRANDING;
  const logo = isPlainObj(raw.logo) ? raw.logo : {};
  const font = isPlainObj(raw.font) ? raw.font : {};
  const colors = isPlainObj(raw.colors) ? raw.colors : {};

  return {
    siteName: strOr(raw.siteName, d.siteName).trim() || d.siteName,
    logo: {
      mode: isLogoMode(logo.mode) ? logo.mode : d.logo.mode,
      url: logoUrlOr(logo.url),
      heightPx: heightPxOr(logo.heightPx),
    },
    font: {
      body: isBrandFontKey(font.body) ? font.body : d.font.body,
      heading: isBrandFontKey(font.heading) ? font.heading : undefined,
    },
    colors: {
      mint: hexOr(colors.mint, d.colors.mint),
      pink: hexOr(colors.pink, d.colors.pink),
      red: hexOr(colors.red, d.colors.red),
    },
    updatedAt: raw.updatedAt as Timestamp | undefined,
    updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : undefined,
  };
}

/** 브랜딩 설정 조회. 문서가 없거나 env 미설정이면 기본값을 반환. */
export async function getBrandingSettings(): Promise<SiteBrandingSettings> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
    return mergeBrandingSettings({});
  }
  const snap = await getDoc(doc(db, COLLECTION, BRANDING_DOC));
  if (!snap.exists()) return mergeBrandingSettings({});
  return mergeBrandingSettings(snap.data() as Record<string, unknown>);
}

/**
 * 브랜딩 설정 전체 저장 (upsert, 관리자 전용 — Firestore rules 가드).
 * merge:false 로 통째로 덮어써 과거 필드가 남지 않게 합니다.
 */
export async function upsertBrandingSettings(
  input: SiteBrandingSettings,
  updatedBy: string,
): Promise<void> {
  const siteName = input.siteName.trim();
  if (siteName.length < 1 || siteName.length > 30) {
    throw new Error("사이트명은 1~30자로 입력해주세요.");
  }
  if (!isLogoMode(input.logo.mode)) {
    throw new Error("로고 표시 방식이 올바르지 않습니다.");
  }
  const url = logoUrlOr(input.logo.url);
  if (input.logo.url?.trim() && !url) {
    throw new Error(
      "로고 이미지 주소는 / 로 시작하는 내부 경로 또는 https:// 로 시작해야 합니다.",
    );
  }
  if (
    !Number.isInteger(input.logo.heightPx) ||
    input.logo.heightPx < 20 ||
    input.logo.heightPx > 64
  ) {
    throw new Error("로고 높이는 20~64 사이의 정수로 입력해주세요.");
  }
  if (!isBrandFontKey(input.font.body)) {
    throw new Error("본문 글꼴 선택이 올바르지 않습니다.");
  }
  if (input.font.heading !== undefined && !isBrandFontKey(input.font.heading)) {
    throw new Error("제목 글꼴 선택이 올바르지 않습니다.");
  }
  for (const [key, label] of [
    ["mint", "민트"],
    ["pink", "핑크"],
    ["red", "레드"],
  ] as const) {
    if (!isHexColor(input.colors[key])) {
      throw new Error(`${label} 색상은 #RRGGBB 형식으로 입력해주세요.`);
    }
  }

  const payload: SiteBrandingSettings = {
    siteName,
    // 클라이언트 Web SDK 는 undefined 값을 거부하므로 비어 있는 선택 필드는 키 자체를 생략한다.
    logo: {
      mode: input.logo.mode,
      ...(url ? { url } : {}),
      heightPx: input.logo.heightPx,
    },
    font: {
      body: input.font.body,
      ...(isBrandFontKey(input.font.heading)
        ? { heading: input.font.heading }
        : {}),
    },
    colors: {
      mint: input.colors.mint.toLowerCase(),
      pink: input.colors.pink.toLowerCase(),
      red: input.colors.red.toLowerCase(),
    },
  };

  await setDoc(
    doc(db, COLLECTION, BRANDING_DOC),
    {
      ...payload,
      updatedAt: serverTimestamp(),
      updatedBy,
    },
    { merge: false },
  );
}
