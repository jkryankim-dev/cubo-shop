// =====================================================================
// 도메인 타입 정의
// =====================================================================

import type { Timestamp } from "firebase/firestore";

// ---------------------------------------------------------------------
// Product — ERP `products` 컬렉션 (read-only from this app)
//
// ERP (cuboerp) 의 Product 타입과 동일 정의를 사용합니다.
// cuboerp 측 변경이 있으면 본 파일도 동기화해주세요.
//
// 노출 결정: lib/visibility.ts 의 isShoppableProduct() 만 사용.
// ---------------------------------------------------------------------

export type ProductTag =
  | "NEW"
  | "HOT"
  | "SALE"
  | "BEST"
  | "FRANCHISE_ONLY"
  | "NO_INVOICE"
  | "ON"; // 온라인 노출 가능

export interface Product {
  id: string;
  name: string;
  /** 규격/사양 (ERP 표기) */
  spec: string;
  barcode?: string;
  category: string;
  costPrice?: number;
  /** 기본가 (priceA 가 없을 때 fallback) */
  defaultPrice: number;
  /** 일반(B2C) 가격 — 쇼핑몰 노출가 */
  priceA?: number;
  priceB?: number;
  priceC?: number;
  stock?: number;
  bundleUnit?: number;
  originalBundleUnit?: number;
  imageUrl?: string;
  /** 상품 상세 페이지 — 단일 이미지 (Firebase Storage URL, ERP 가 등록) */
  detailImageUrl?: string;
  /** 상품 상세 페이지 — 자유 텍스트 (줄바꿈 유지, ERP 가 등록) */
  detailText?: string;
  tags?: ProductTag[];
  noInvoiceSince?: string;
  hidden?: boolean;
  franchiseOnlyUntil?: number | null;
  isDeleted?: boolean;
  /** ERP 고급피규어(메루카리 매입) 등급. 'A'|'B'|'C' 면 고급피규어 */
  advancedFigureGrade?: string | null;
  /** ERP 번들 상품 여부 */
  isBundle?: boolean;
  /** ERP 표기 — number (ms epoch). Timestamp 가 아님에 주의. */
  createdAt: number;
  /**
   * ERP C 번들에 묶여 쿠보몰이 팔면 안 되는 수량 (ERP 가 기록, 읽기 전용. 없으면 0).
   * 쿠보몰 가용재고 = stock − 안전재고 − bundleReservedQty.
   */
  bundleReservedQty?: number;
  /**
   * 제조사 (cubo-shop 의 /admin/product-info 에서 수정 가능).
   * 미입력 시 상품 상세에서 "중국" 으로 노출됨.
   *
   * ⚠️ ERP `products` 컬렉션의 원 데이터에 직접 쓰는 필드입니다.
   * cubo-shop 이 ERP 원본을 수정하는 두 필드 중 하나 (다른 하나 = origin).
   */
  manufacturer?: string;
  /**
   * 원산지 (cubo-shop 의 /admin/product-info 에서 수정 가능).
   * 미입력 시 상품 상세에서 "중국" 으로 노출됨.
   *
   * ⚠️ ERP `products` 컬렉션의 원 데이터에 직접 쓰는 필드입니다.
   */
  origin?: string;
  /**
   * 안전재고 (cubo-shop 측 정책, ERP 와 무관).
   * 코드에서 `shop_safety_stocks` 컬렉션의 값을 join 해서 채우는 임시 필드.
   * Firestore products 에는 저장되지 않음.
   */
  safetyStock?: number;
}

// ---------------------------------------------------------------------
// ShopSafetyStock — 안전재고 (cubo-shop 운영 정책)
// 컬렉션: shop_safety_stocks/{productId}
//
// 노출 정책: 실재고 stock <= safetyStock 이면 자동 품절 처리
//   (재고는 있으되 운영자가 정한 최소 보유선 밑이라 판매 X)
// ---------------------------------------------------------------------
export interface ShopSafetyStock {
  productId: string;
  /** 안전재고 임계값 — 실재고가 이 값 이하면 품절 */
  threshold: number;
  updatedAt?: Timestamp;
  updatedBy?: string;
}

// ---------------------------------------------------------------------
// ShopCustomer — 쇼핑몰 회원 (Firebase Auth uid 기준)
// 컬렉션: shop_customers/{uid}
// ---------------------------------------------------------------------
export type CustomerGrade =
  | "general" // 일반 회원
  | "business"; // 사업자 회원 (사업자등록증 검증 완료)

export interface ShopCustomer {
  uid: string;
  /** 로그인용 ID (영문/숫자, 4-12자). ERP 비가맹 마이그레이션 회원은 ERP users 문서ID */
  loginId: string;
  /**
   * 가짜 이메일 (Firebase Auth 식별자, `${loginId}@cubo.shop.local`).
   * ERP 비가맹 마이그레이션 회원은 비어있을 수 있음 (커스텀 토큰 흐름).
   */
  authEmail?: string;
  /** 사용자가 입력한 실제 이메일 */
  email: string;
  name: string;
  /** 사업자 회원 상호 (ERP 의 거래처 표시명으로 사용 — taxInvoiceInfo.companyName 과 별도) */
  companyName?: string;
  phone: string;
  phoneVerified?: boolean;
  defaultAddress?: ShippingAddress;
  businessLicense?: BusinessLicense;
  /** 세금계산서 정보 (선택, 회원가입/마이페이지에서 입력) */
  taxInvoiceInfo?: TaxInvoiceInfo;
  grade: CustomerGrade;
  marketingOptIn?: boolean;
  /**
   * 영업링크 (`?ref=<code>`) 로 들어와 가입한 경우 그 코드.
   * ERP `shop_sales_links/{code}` 와 연결되어 영업자/배포자 추적용.
   */
  salesRef?: string;
  /**
   * ERP `entities/{id}` 와 연결된 거래처 ID.
   * ERP 비가맹 회원 마이그레이션 시 반드시 기록 (중복 거래처 생성 방지).
   */
  erpEntityId?: string;
  /** 첫 로그인 동의 정보 (cubo-shop 약관/개인정보/마케팅/카카오톡) */
  consents?: ShopCustomerConsents;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ShopCustomerConsents {
  /** 이용약관 (필수) */
  terms: boolean;
  /** 개인정보 처리방침 (필수) */
  privacy: boolean;
  /** 마케팅/신상품 수신 (선택) */
  marketing: boolean;
  /** 카카오톡 알림톡 수신 (선택) */
  kakao: boolean;
  agreedAt?: Timestamp;
}

export interface BusinessLicense {
  url: string;
  storagePath: string;
  status: "pending" | "approved" | "rejected";
  uploadedAt?: Timestamp;
  reviewedAt?: Timestamp;
  reviewerUid?: string;
  rejectionReason?: string;
}

// ---------------------------------------------------------------------
// TaxInvoiceInfo — 세금계산서 발행용 정보
//
// 사업자 회원이든 일반 회원이든 입력 가능.
// 회원가입 시 또는 마이페이지에서 추후 입력 가능.
// 한국 전자세금계산서 발행에 사업자등록번호도 보통 필요하지만,
// 우선 사용자 명시 6개 필드만 보관 (필요 시 추가).
// ---------------------------------------------------------------------
export interface TaxInvoiceAddress {
  postcode: string;
  address1: string;
  address2?: string;
}

export interface TaxInvoiceInfo {
  /** 사업자등록번호 (000-00-00000) */
  businessRegNo: string;
  /** 대표자명 */
  ceo: string;
  /** 상호명 */
  companyName: string;
  /** 업종 */
  industry: string;
  /** 업태 */
  businessType: string;
  /** 사업장 주소 */
  address: TaxInvoiceAddress;
  /** 세금계산서 수신용 이메일 */
  email: string;
  updatedAt?: Timestamp;
}
export interface ShippingAddress {
  recipient: string;
  phone: string;
  postcode: string;
  address1: string;
  address2?: string;
  memo?: string;
}

// ---------------------------------------------------------------------
// ShopOrder — 쇼핑몰 주문
// 컬렉션: shop_orders/{orderId}
// ---------------------------------------------------------------------
export type ShopOrderStatus =
  | "pending"
  | "paid"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface ShopOrderVirtualAccount {
  /** 토스 응답의 은행 코드 (예: "20" = 국민) */
  bankCode?: string;
  /** 한국어 은행명 (lib/banks.ts 매핑) */
  bankName?: string;
  /** 발급된 가상계좌 번호 */
  accountNumber: string;
  /** 입금 기한 ISO datetime (토스 응답 그대로) */
  dueDate?: string;
}

export interface ShopOrderItem {
  /** 일반 상품이면 ERP products ID. 번들 줄(kind="bundle")이면 shop_bundles ID. */
  productId: string;
  /** "bundle" 이면 쿠보몰 번들 한 줄 (재고 차감 없음 — 현장 구성). 없으면 일반 상품. */
  kind?: "bundle";
  /** 상품명 스냅샷 (ERP productName 과 매핑) */
  name: string;
  unitPrice: number;
  quantity: number;
  /** unitPrice * quantity (스냅샷, 부가세 포함가) */
  totalPrice: number;
  image?: string;
}

export interface ShopOrder {
  id: string;
  customerUid: string;
  /** 주문자 이름 (스냅샷, ERP 표시용) */
  customerName: string;
  /** 주문자 사업자 상호 (있으면, ERP 표시명 "쿠보몰 (상호)" 에 사용) */
  customerCompany?: string;
  /** 주문자 등급 (스냅샷) */
  customerGrade?: "general" | "business";
  /** 주문자 휴대폰 (스냅샷) */
  customerPhone: string;
  /** 주문자 이메일 (스냅샷) */
  customerEmail: string;
  items: ShopOrderItem[];
  /** 상품 합계 (적립금 차감 전). ERP 미러링·세금계산서 기준 금액. */
  totalAmount: number;
  /** 이 주문에 쓴 적립금 (원). 없으면 0. 취소·환불 시 되돌려준다. */
  pointsUsed?: number;
  /** 실제 입금할 금액 = totalAmount − pointsUsed. 없으면(예전 주문) totalAmount 와 같다. */
  payableAmount?: number;
  status: ShopOrderStatus;
  shippingAddress: ShippingAddress;
  trackingNumber?: string;
  carrier?: string;
  /** 결제 수단 (현재 운영: "BANK_TRANSFER" 만. 과거 토스 흐름의 CARD/VIRTUAL_ACCOUNT 호환용으로 string) */
  paymentMethod?: string;
  /** 입금받을 회사 법인계좌 스냅샷 (주문 시점의 settings 값). 무통장입금 안내 표시용. */
  depositAccount?: ShopOrderDepositAccount;
  /** @deprecated 토스 가상계좌 흐름은 폐기됨. 기존 주문 호환용으로만 유지. */
  paymentId?: string;
  /** @deprecated 토스 가상계좌 흐름은 폐기됨. 기존 주문 호환용으로만 유지. */
  virtualAccount?: ShopOrderVirtualAccount;
  /** @deprecated 2026-08 입금대기 6시간 자동취소 폐지. 그 이전 주문에만 남아있는 필드. */
  expiresAt?: Timestamp;
  /** 무통장입금 수동 입금 마킹 시 (관리자 uid) */
  manuallyPaidBy?: string;
  /** 취소 사유 (user-cancel / manual 등) */
  cancelReason?: string;
  /**
   * 주문시각 — ERP 미러링용 (ms epoch number, ERP 의 createdAt 관례와 동일).
   * createdAt(Firestore Timestamp) 과 같은 시각이지만 타입이 다름.
   */
  orderedAt?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** 무통장입금 안내용 회사 법인계좌 스냅샷. 주문 시점의 settings 값을 박아둠. */
export interface ShopOrderDepositAccount {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  /** 입금자명 가이드 (예: 주문자명 또는 회사명) */
  depositorGuide?: string;
}

// ---------------------------------------------------------------------
// ShopCart — 장바구니 (localStorage 우선)
// ---------------------------------------------------------------------
export interface ShopCartItem {
  /** 일반 상품이면 ERP products ID. kind="bundle" 이면 shop_bundles ID. */
  productId: string;
  quantity: number;
  /** "bundle" 이면 쿠보몰 번들. 없으면 일반 상품. */
  kind?: "bundle";
}

export interface ShopCart {
  uid: string;
  items: ShopCartItem[];
  updatedAt?: Timestamp;
}

// ---------------------------------------------------------------------
// ShopAdmin — 쇼핑몰 관리자
// 컬렉션: shop_admins/{uid}
// ---------------------------------------------------------------------
export interface ShopAdmin {
  uid: string;
  email?: string;
  displayName?: string;
  role: "owner" | "admin";
  createdAt?: Timestamp;
}

// ---------------------------------------------------------------------
// ShopCollection — 쇼핑몰 컬렉션 (큐레이션 페이지)
// 컬렉션: shop_collections/{collectionId}
//
// 예: "Event", "봉제인형", "가방류", "디자인류" 같은 카테고리 페이지.
// productIds 에 등록된 상품만 해당 컬렉션 페이지에 노출됩니다.
// 단, 각 상품이 ERP 의 'ON' 태그를 가지고 있어야 실제로 보입니다
// (isShoppableProduct() 가 한 번 더 필터링).
//
// id 는 슬러그 (영문/숫자/하이픈) 로 권장 — URL `/collections/{id}` 에 사용.
// ---------------------------------------------------------------------
export interface ShopCollection {
  id: string;
  /** 표시명 (예: "이벤트", "봉제인형") */
  name: string;
  /** 컬렉션 페이지 상단 설명 */
  description?: string;
  /** 이 컬렉션에 포함된 상품 ID 목록 */
  productIds: string[];
  /** 헤더/사이드바 정렬 순서 (작은 값이 먼저) */
  order: number;
  /**
   * 상위 카테고리 ID (소카테고리 — 깊이 2단계까지만 허용).
   * 없거나 null/빈 문자열이면 최상위 카테고리. 필드가 없는 기존 문서도 최상위로 동작.
   */
  parentId?: string | null;
  /** 외부 노출 여부 */
  isPublic: boolean;
  createdBy?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// ---------------------------------------------------------------------
// ShopBundle — 쿠보몰 번들 (관리자가 만드는 묶음 상품)
// 컬렉션: shop_bundles/{bundleId}
//
// /admin/bundles 에서 관리자가 이름·설명·가격·사진을 정한다.
// 쿠보몰은 번들의 구성품·재고를 모른다 — 실제 구성과 재고 차감은 현장에서
// (ERP 에서 수동으로) 한다. 수량 제한 없음, 품절은 관리자가 soldOut 으로 직접 표시.
// ---------------------------------------------------------------------
export interface ShopBundle {
  id: string;
  name: string;
  description?: string;
  /** 번들 1세트 판매가 (원, 부가세 포함가 — 일반 상품 노출가와 같은 기준) */
  price: number;
  /** 대표 사진 (Storage 다운로드 URL) */
  imageUrl?: string;
  /** 외부 노출 여부 */
  isPublic: boolean;
  /** true 면 진열은 하되 주문 불가 (관리자가 수동으로 켜고 끔) */
  soldOut?: boolean;
  createdBy?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// ---------------------------------------------------------------------
// 적립금 — 아이디별 잔액과 내역
// 컬렉션: shop_points/{uid} (잔액), shop_point_logs/{id} (내역)
//
// 지급·차감은 관리자가 수동으로 (/admin, adminAdjustPointsAction).
// 사용은 주문 시 입금액에서 차감, 주문 취소·환불 시 되돌려준다.
// 쓰기는 전부 서버(Admin SDK)에서만 — lib/actions/points.ts, checkout.ts.
// ---------------------------------------------------------------------
export interface ShopPointAccount {
  uid: string;
  /** 현재 잔액 (원, 0 이상 정수) */
  balance: number;
  updatedAt?: Timestamp;
}

export type ShopPointLogType =
  | "grant" // 관리자 지급
  | "deduct" // 관리자 차감
  | "use" // 주문에 사용
  | "restore"; // 주문 취소·환불로 되돌림

export interface ShopPointLog {
  id: string;
  uid: string;
  type: ShopPointLogType;
  /** 잔액 변화 (지급·되돌림은 +, 차감·사용은 −) */
  amount: number;
  /** 이 내역 반영 뒤 잔액 */
  balanceAfter: number;
  /** 관리자가 적은 사유 (grant/deduct) */
  reason?: string;
  orderId?: string;
  /** 지급·차감한 관리자 uid */
  adminUid?: string;
  createdAt?: Timestamp;
}

// ---------------------------------------------------------------------
// SitePaymentSettings — 무통장입금용 회사 법인계좌 설정
// 컬렉션: shop_site_settings/payment
//
// /admin/settings 에서 관리자가 입력. 결제·주문 안내 화면이 이 값을 읽음.
// ---------------------------------------------------------------------
export interface SitePaymentSettings {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  /** 입금 시 안내 문구 (예: "입금자명에 주문자명을 적어주세요") */
  noticeText?: string;
  updatedAt?: Timestamp;
  updatedBy?: string;
}

// ---------------------------------------------------------------------
// SiteHomeSettings — 메인 페이지 문구·배너 설정 (관리자 편집형)
// 컬렉션: shop_site_settings/home
//
// /admin/settings/home 에서 관리자가 입력, 메인 페이지(`/`)가 읽음.
// 문서가 없거나 일부 필드만 있으면 lib/site-settings.ts 의
// DEFAULT_HOME_SETTINGS 와 깊은 병합된 값으로 렌더 (기본 문구 보장).
// ---------------------------------------------------------------------

/** "왜 CUBO" 항목 아이콘 키 (컴포넌트에서 lucide 아이콘으로 매핑) */
export type HomeFeatureIcon =
  | "boxes"
  | "truck"
  | "shield"
  | "sparkles"
  | "badge-check"
  | "cards";

/** 홈 내부 버튼 링크. 내부 경로는 "/" 로 시작, 외부 링크는 "https://" 로 시작 */
export interface HomeCta {
  label: string;
  href: string;
}

export interface HomeFeatureItem {
  icon: HomeFeatureIcon;
  title: string;
  body: string;
}

export interface SiteHomeSettings {
  hero: {
    /** 상단 작은 라벨. 예: "인형뽑기 전문 도매샵" */
    eyebrow: string;
    /** 줄바꿈(\n)은 <br/> 로 렌더 */
    title: string;
    /** 제목 중 브랜드 핑크로 강조할 부분 문자열(첫 번째 일치만 강조). 비어있으면 강조 없음 */
    titleAccent?: string;
    subtitle: string;
    primaryCta: HomeCta;
    /** 문구(label)를 비워두면 버튼 숨김 */
    secondaryCta?: HomeCta;
  };
  promoBanner: {
    enabled: boolean;
    /** 예: "NEW" */
    badge?: string;
    /** 예: "포켓몬카드 박스 입고" */
    title: string;
    subtitle?: string;
    cta: HomeCta;
  };
  spotlight: {
    enabled: boolean;
    /** 예: "pokemon-card" */
    collectionId: string;
    title: string;
    subtitle?: string;
    /** 노출 상품 수 (기본 8, 4~16 범위) */
    limit: number;
    /** 노출 가능 상품이 0개일 때 문구 */
    emptyMessage?: string;
  };
  /** "왜 CUBO" 항목 3~4개 (저장값이 있으면 통째로 대체) */
  features: HomeFeatureItem[];
  /** "이번 주 추천 상품" 섹션 헤더 */
  featured: { title: string; subtitle?: string };
  updatedAt?: Timestamp;
  updatedBy?: string;
}

// ---------------------------------------------------------------------
// SiteBrandingSettings — 브랜딩 설정 (로고·사이트명·글꼴·브랜드 색상)
// 컬렉션: shop_site_settings/branding
//
// /admin/settings/branding 에서 관리자가 편집. 문서가 없거나 일부 필드만
// 있으면 lib/branding.ts 의 DEFAULT_BRANDING 와 깊은 병합된 값으로 동작.
// 전역 적용은 components/shop/branding-provider.tsx (CSS 변수 오버라이드).
// ---------------------------------------------------------------------

/** 선택 가능한 글꼴 키 (lib/branding.ts 의 FONT_PRESETS 참고) */
export type BrandFontKey =
  | "pretendard"
  | "noto-sans-kr"
  | "nanum-gothic"
  | "gmarket-sans"
  | "suit"
  | "system";

export interface SiteBrandingSettings {
  /** 사이트명. <title>, aria-label, 텍스트 로고에 사용. 기본 "CUBO Shop" */
  siteName: string;
  logo: {
    /**
     * mask  = 검은 PNG 를 CSS mask 로 브랜드색에 입혀 렌더 (기본 로고 방식)
     * image = 업로드한 이미지를 원본 그대로 렌더
     * text  = siteName 텍스트를 로고로 렌더
     */
    mode: "mask" | "image" | "text";
    /** image·mask 모드의 이미지 URL (Storage 다운로드 URL). 없으면 기본 /cubo-logo.png */
    url?: string;
    /** 헤더 로고 높이 (기본 32, 범위 20~64) */
    heightPx: number;
  };
  font: {
    /** 본문 글꼴 (기본 "pretendard") */
    body: BrandFontKey;
    /** 제목 글꼴. 없으면 body 와 동일 */
    heading?: BrandFontKey;
  };
  colors: {
    /** #RRGGBB — 민트 (매장 벽) */
    mint: string;
    /** #RRGGBB — 핑크 (CUBO 로고색, primary) */
    pink: string;
    /** #RRGGBB — 레드 (도어/창틀, destructive) */
    red: string;
  };
  updatedAt?: Timestamp;
  updatedBy?: string;
}

// ---------------------------------------------------------------------
// SiteContent* — 관리자 편집형 고객 안내 콘텐츠
// 컬렉션: shop_site_settings/{company|support|faq|policy|legal|seo}
//
// 오너가 코드에 박힌 고객 안내 문구(푸터 사업자 정보·고객센터·FAQ·배송/
// 교환·환불 안내·약관·개인정보처리방침·SEO)를 관리자 페이지에서 직접
// 고칠 수 있게 하는 설정. 기본값(DEFAULT_SITE_CONTENT)·병합·검증·읽기/
// 저장은 lib/site-content.ts, 서버(Admin SDK + 캐시) 읽기는
// lib/site-content-server.ts.
//
// 값은 전부 일반 텍스트 — 저장·렌더 어디에도 HTML 해석 경로가 없다.
// ---------------------------------------------------------------------

/** 사업자(푸터) 정보 — shop_site_settings/company */
export interface SiteCompanySettings {
  /** 상호 */
  name: string;
  /** 대표자 */
  ceo: string;
  /** 사업자등록번호 */
  registrationNumber: string;
  /** 통신판매업번호 */
  mailOrderNumber: string;
  /** 주소 */
  address: string;
  /** 전화 */
  phone: string;
  /** 이메일 */
  email: string;
  /** 개인정보보호책임자 (빈 값 허용) */
  privacyOfficer: string;
  /** 호스팅 제공자 (빈 값 허용) */
  hostingProvider: string;
  /** 푸터 태그라인 */
  footerTagline: string;
}

/** 고객센터·문의 정보 — shop_site_settings/support */
export interface SiteSupportSettings {
  /** 문의 페이지 상단 안내 문구 */
  introText: string;
  /** 고객센터 전화 */
  phone: string;
  /** 고객센터 이메일 */
  email: string;
  /** 운영시간 문구 (전화 카드) */
  hoursText: string;
  /** 운영시간 보조 문구 (운영시간 아래 작은 안내, 빈 값이면 숨김) */
  hoursNote: string;
  /** 답변 소요 안내 문구 (이메일 카드) */
  responseTimeText: string;
  /** 카카오톡 채널 URL. 빈 값이면 숨김, 채울 때는 https:// 로 시작 */
  kakaoChannelUrl: string;
  /** 문의 시 안내 박스 제목 */
  inquiryGuideTitle: string;
  /** 문의 시 안내 박스 항목 */
  inquiryGuideItems: string[];
}

/** 자주 묻는 질문 — shop_site_settings/faq */
export interface SiteFaqSettings {
  items: { q: string; a: string }[];
}

/** 배송·교환·환불 안내 — shop_site_settings/policy */
export interface SitePolicySettings {
  /** 상품·번들 상세 배송 카드(트럭 카드) 제목 */
  shippingCardTitle: string;
  /** 당일 출고 기준 한 줄 — 트럭 카드 부제·결제 하단·주문 완료 하단이 공유 */
  sameDayShippingNotice: string;
  /** 배송 안내 (한 줄 = 한 항목) */
  shipping: string[];
  /** 교환 안내 (한 줄 = 한 항목) */
  exchange: string[];
  /** 환불 안내 (한 줄 = 한 항목) */
  refund: string[];
}

/** 약관·방침 한 편. body 는 일반 텍스트(줄바꿈 보존 렌더). */
export interface SiteLegalDoc {
  /** 시행일 (예: "2026년 4월 27일") */
  effectiveDate: string;
  /** 조문 앞 머리말 (예: "(초안 — 정식 약관은 법률 검토 후 게시 예정)") */
  intro: string;
  /**
   * 조(章) 하나 = 항목 하나. 본문 줄 규약: 번호 목록(ol) 은 "1. …" 줄,
   * 글머리 목록(ul) 은 "- …" 줄, 표는 "항목: 내용" 줄.
   */
  sections: { title: string; body: string }[];
}

/** 이용약관·개인정보처리방침 — shop_site_settings/legal */
export interface SiteLegalSettings {
  terms: SiteLegalDoc;
  privacy: SiteLegalDoc;
}

/** 검색엔진(브라우저 탭·검색 결과·SNS 공유) 설정 — shop_site_settings/seo */
export interface SiteSeoSettings {
  /** 브라우저 탭·검색 결과 제목 */
  title: string;
  /** 검색 결과 설명 */
  description: string;
  /** SNS(OG) 공유 설명 */
  ogDescription: string;
  /** 네이버 서치어드바이저 인증 코드 (빈 값 허용) */
  naverVerification: string;
  /** 구글 서치콘솔 인증 코드 (빈 값 허용) */
  googleVerification: string;
}

/** 관리자 편집 콘텐츠 전체 — 문서 키 = 아래 필드명 그대로 */
export interface SiteContentMap {
  company: SiteCompanySettings;
  support: SiteSupportSettings;
  faq: SiteFaqSettings;
  policy: SitePolicySettings;
  legal: SiteLegalSettings;
  seo: SiteSeoSettings;
}

export type SiteContentKey = keyof SiteContentMap;

// ---------------------------------------------------------------------
// ShopSalesLink — 영업/배포 추적 링크
// 컬렉션: shop_sales_links/{code}
//
// ERP 에서 발급. cubo-shop 은 ?ref=<code> 진입 시 visits/signups 만 증가.
// 가입 완료 시 shop_customers/{uid}.salesRef 에 code 박음.
// ---------------------------------------------------------------------
export interface ShopSalesLink {
  /** 문서 ID = 링크 코드 */
  salesPerson?: string;
  distributor?: string;
  createdBy?: string;
  createdByName?: string;
  createdAt?: Timestamp;
  active?: boolean;
  visits?: number;
  signups?: number;
}

// ---------------------------------------------------------------------
// ShopErrorLog — 쿠보몰 전역 오류 수집
// 컬렉션: shop_error_logs/{id}
//
// 수집 진입점:
//   - server: lib/error-logger.ts:logServerError (server actions catch)
//   - client: lib/log-client-error.ts → /api/log-error (window.onerror,
//     unhandledrejection, global-error.tsx)
//
// 관리자 페이지 /admin/error-logs 에서 최근순으로 조회.
// ---------------------------------------------------------------------
export interface ShopErrorLog {
  id: string;
  timestamp?: Timestamp;
  /** 발생 위치 — server action / api route / 브라우저 / Next.js global error */
  source: "server" | "client" | "global";
  level: "error" | "warn";
  /** 오류 메시지 (최대 2000자) */
  message: string;
  /** 스택 트레이스 (최대 5000자) */
  stack?: string;
  /** Next.js 가 production 빌드에서 부여하는 익명 식별자 */
  digest?: string;
  /** client/global 에러 발생 시점 URL */
  url?: string;
  userAgent?: string;
  /** 로그인된 사용자 uid (있으면) */
  userUid?: string;
  /** 발생 컨텍스트 — server action 이름, route 경로 등 */
  context?: string;
  /** 임의 추가 정보 */
  extra?: Record<string, unknown>;
}
