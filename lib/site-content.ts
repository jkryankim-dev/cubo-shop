// =====================================================================
// 관리자 편집형 고객 안내 콘텐츠 — 기본값·병합·검증·읽기/저장
//
// 컬렉션: shop_site_settings/{key} (key = company|support|faq|policy|legal|seo)
// 누구나 read, 쓰기는 관리자만 (Firestore rules 가드 — rules 변경 불필요).
//
// ⚠️ 저장되는 값에 HTML 을 해석하는 경로는 없다. 전부 일반 텍스트이며
//    렌더 시 줄바꿈만 보존한다 (dangerouslySetInnerHTML 미사용).
//
// 이 모듈은 클라이언트·서버 양쪽에서 import 가능해야 한다:
// "use client"/"use server" 지시자도, Admin SDK import 도 쓰지 않는다.
// 서버 전용 읽기(Admin SDK + 데이터 캐시)는 lib/site-content-server.ts.
// =====================================================================

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "./firebase";
import type {
  SiteCompanySettings,
  SiteContentKey,
  SiteContentMap,
  SiteFaqSettings,
  SiteLegalDoc,
  SiteLegalSettings,
  SitePolicySettings,
  SiteSeoSettings,
  SiteSupportSettings,
} from "@/types";

export const SITE_CONTENT_COLLECTION = "shop_site_settings";

// ---------------------------------------------------------------------
// 기본값 — 현재 하드코딩 원문을 그대로 옮긴 것. 문서가 없으면 이 값이
// 고객 화면에 그대로 보인다(원문 보존 — 다듬거나 보태지 않는다).
// company/support 의 env override 는 기존 화면이 쓰던 것과 같은
// NEXT_PUBLIC_* 이름을 정적 참조로만 쓴다(클라이언트 번들 인라인용).
// ---------------------------------------------------------------------

export const DEFAULT_SITE_CONTENT: SiteContentMap = {
  company: {
    name: process.env.NEXT_PUBLIC_BUSINESS_NAME || "쿠보유통",
    ceo: process.env.NEXT_PUBLIC_BUSINESS_CEO || "조원희",
    registrationNumber:
      process.env.NEXT_PUBLIC_BUSINESS_REG_NO || "170-85-03147",
    mailOrderNumber:
      process.env.NEXT_PUBLIC_BUSINESS_MAIL_ORDER_NO ||
      "제2025-충남천안-1814호",
    address:
      process.env.NEXT_PUBLIC_BUSINESS_ADDRESS ||
      "충청남도 천안시 동남구 서부대로 111",
    phone: process.env.NEXT_PUBLIC_BUSINESS_PHONE || "010-4557-4183",
    email: process.env.NEXT_PUBLIC_BUSINESS_EMAIL || "jkryankim@gmail.com",
    // 현재 화면에 표시되는 값 없음 — 관리자가 필요 시 입력.
    privacyOfficer: "",
    hostingProvider: "",
    footerTagline: "피규어ㆍ가방ㆍ봉제인형 등 온라인 도매몰.",
  },
  support: {
    introText:
      "주문·배송·환불 등 모든 문의는 아래로 연락해주세요. 평일 오전 10시~오후 6시 응대 (주말·공휴일 제외).",
    phone: process.env.NEXT_PUBLIC_BUSINESS_PHONE || "010-4557-4183",
    email: process.env.NEXT_PUBLIC_BUSINESS_EMAIL || "jkryankim@gmail.com",
    hoursText: "평일 10:00 ~ 18:00",
    // 현재 화면에 별도 보조 문구 없음 — 관리자가 필요 시 입력.
    hoursNote: "",
    responseTimeText: "영업일 기준 1일 이내 답변",
    kakaoChannelUrl: "",
    inquiryGuideTitle: "문의 시 다음 정보를 함께 알려주시면 빠릅니다.",
    inquiryGuideItems: [
      "주문번호 (주문 관련 문의 시)",
      "주문자 성함·연락처",
      "문의 유형 (주문·배송·환불·세금계산서 등)",
      "구체 내용",
    ],
  },
  faq: {
    items: [
      {
        q: "회원가입은 무료인가요?",
        a: "네, 무료입니다. 사업자등록증을 등록하시면 검토·승인 후 사업자 회원으로 승급되어 도매가가 자동 적용됩니다.",
      },
      {
        q: "사업자 회원과 일반 회원의 차이는 무엇인가요?",
        a: "사업자 회원에게는 도매가가 적용됩니다. 마이페이지에서 사업자등록증을 업로드하시면 검토 후 승급됩니다.",
      },
      {
        q: "결제 수단은 무엇이 있나요?",
        a: "무통장입금(법인계좌)만 지원합니다. 주문 접수 후 안내되는 계좌로 입금해주시면, 입금 확인 후 주문이 확정됩니다.",
      },
      {
        q: "주문했는데 아직 입금을 못 했어요.",
        a: "입금이 확인될 때까지 주문은 접수 상태로 유지됩니다. 주문을 취소하시려면 마이페이지 > 주문 내역에서 직접 취소하실 수 있습니다.",
      },
      {
        q: "당일 출고 가능한가요?",
        a: "평일 오후 2시 이전 입금 확인된 건은 당일 출고를 원칙으로 합니다. 주말·공휴일·천재지변 등에는 지연될 수 있습니다.",
      },
      {
        q: "배송비는 어떻게 계산되나요?",
        a: "주문 시점에 산출됩니다. 도서·산간 지역은 추가 배송비가 발생할 수 있습니다.",
      },
      {
        q: "교환·환불은 어떻게 하나요?",
        a: "상품 수령 후 7일 이내 가능합니다. 단순 변심의 경우 왕복 배송비는 고객 부담입니다. 자세한 사항은 이용약관을 참고해주세요.",
      },
      {
        q: "세금계산서 발행은 어떻게 신청하나요?",
        a: "마이페이지 > 세금계산서 정보에서 사업자 정보를 등록하시면, 결제 확정 주문에 대해 자동으로 발행됩니다. 사업자등록번호가 필수입니다.",
      },
      {
        q: "비회원으로 결제할 수 있나요?",
        a: "아니요, 주문·결제는 사업자등록증 검토 후 승인된 사업자 회원만 가능합니다. 회원가입 후 마이페이지에서 사업자등록증을 등록하고 승인을 받아주세요.",
      },
      {
        q: "알림톡이 안 와요.",
        a: "휴대폰 번호 정확성과 카카오톡 알림 차단 여부를 확인해주세요. 알림톡 미수신 시 SMS 로 자동 대체 발송됩니다.",
      },
    ],
  },
  policy: {
    shippingCardTitle: "전국 빠른 택배 배송",
    sameDayShippingNotice:
      "평일 오후 2시 이전 입금 확인 건은 당일 출고를 원칙으로 합니다.",
    shipping: [
      "전국 일반 택배 배송",
      "평일 오후 2시 이전 결제 확정 건 당일 출고",
      "도서·산간 추가 배송비 발생",
    ],
    exchange: [
      "상품 수령 후 7일 이내",
      "단순 변심 시 왕복 배송비 고객 부담",
      "재고 소진 시 환불 처리",
    ],
    refund: [
      "회수 확인 후 영업일 기준 3일 이내 환불",
      "결제 수단별 환불 처리 기간 차이 있음",
      "사용·훼손 시 환불 제한",
    ],
  },
  legal: {
    terms: {
      effectiveDate: "2026년 4월 27일",
      intro: "(초안 — 정식 약관은 법률 검토 후 게시 예정)",
      sections: [
        {
          title: "제 1 조 (목적)",
          body: "본 약관은 CUBO Shop (이하 “회사”) 이 운영하는 온라인 쇼핑몰 (이하 “쇼핑몰”) 의 이용 조건과 절차, 회사와 회원 간의 권리·의무·책임 사항을 규정함을 목적으로 합니다.",
        },
        {
          title: "제 2 조 (용어의 정의)",
          body: "1. “회원” 이란 본 약관에 동의하고 회원가입 절차를 마친 자를 말합니다.\n2. “사업자 회원” 이란 사업자등록증을 제출하여 회사의 검토 후 승인된 회원으로, 도매가가 적용되는 회원을 말합니다.\n3. “상품” 이란 쇼핑몰이 회원에게 판매하는 모든 재화를 말합니다.",
        },
        {
          title: "제 3 조 (회원가입)",
          body: "1. 회원가입은 본 약관 및 개인정보처리방침에 동의하고 회사가 정한 절차에 따라 가입 양식을 작성한 후, 회사의 승낙으로 성립합니다.\n2. 회사는 다음 각 호에 해당하는 신청에 대해 가입을 거부하거나 사후에 회원 자격을 상실시킬 수 있습니다.\n- 타인의 정보를 도용한 경우\n- 허위 정보를 기재한 경우\n- 이전에 회원 자격을 상실한 적이 있는 경우",
        },
        {
          title: "제 4 조 (사업자 회원)",
          body: "1. 사업자 회원은 사업자등록증 사본을 마이페이지에서 업로드하고 회사의 검토를 받아야 합니다.\n2. 승인된 사업자 회원만 상품을 구매할 수 있으며, 가격은 승인된 사업자 회원에게만 표시됩니다.\n3. 사업자 회원이 사업자 자격을 상실한 경우 즉시 회사에 통지해야 하며, 회사는 회원 등급을 일반으로 변경할 수 있습니다.",
        },
        {
          title: "제 5 조 (주문·결제)",
          body: "1. 주문은 회원이 쇼핑몰에서 상품을 선택하고 결제함으로써 성립합니다.\n2. 결제는 무통장입금 (회사 법인계좌) 만 지원하며, 회사가 입금을 확인한 후 주문이 확정됩니다.\n3. 회사는 재고 부족, 시스템 오류 등 불가피한 사유로 주문을 취소할 수 있으며, 이 경우 회원에게 즉시 통지하고 결제 금액을 환불합니다.",
        },
        {
          title: "제 6 조 (배송)",
          body: "1. 배송은 일반 택배 (로젠택배 등) 를 통해 이루어지며, 평일 오후 2시 이전 입금 확인 건은 당일 출고를 원칙으로 합니다.\n2. 송장번호는 출고 시점에 회원의 마이페이지·알림톡으로 안내됩니다.\n3. 도서·산간 지역, 천재지변, 명절 연휴 등에는 배송이 지연될 수 있습니다.",
        },
        {
          title: "제 7 조 (청약 철회·환불)",
          body: "1. 회원은 상품 수령 후 7일 이내에 청약을 철회할 수 있습니다 (전자상거래법 제 17 조).\n2. 다음 각 호의 경우 청약 철회가 제한될 수 있습니다.\n- 회원의 사용·일부 소비로 가치가 현저히 감소한 경우\n- 시간이 지나 재판매가 곤란한 경우\n- 주문 제작 상품 등 회원의 요청으로 개별 생산된 경우",
        },
        {
          title: "제 8 조 (회사의 의무)",
          body: "회사는 회원의 개인정보를 안전하게 보호하고, 시스템·데이터를 지속적으로 관리·점검하며, 회원이 안정적으로 서비스를 이용할 수 있도록 노력합니다.",
        },
        {
          title: "제 9 조 (회원의 의무)",
          body: "1. 회원은 가입 시 정확한 정보를 제공해야 합니다.\n2. 회원의 ID 와 비밀번호 관리 책임은 회원 본인에게 있으며, 무단 사용으로 인한 손해는 회원이 부담합니다.",
        },
        {
          title: "제 10 조 (분쟁 해결)",
          body: "회사와 회원 간 분쟁은 상호 협의로 해결하며, 협의되지 않을 경우 관련 법령 및 상관례에 따릅니다. 본 약관과 관련된 소송의 관할 법원은 회사 본사 소재지의 법원으로 합니다.",
        },
        {
          title: "부칙",
          body: "본 약관은 2026년 4월 27일부터 시행됩니다.",
        },
      ],
    },
    privacy: {
      effectiveDate: "2026년 4월 27일",
      intro: "(초안 — 정식 방침은 법률 검토 후 게시 예정)",
      sections: [
        {
          title: "1. 수집하는 개인정보 항목",
          body: "CUBO Shop (이하 “회사”) 은 다음 항목을 수집합니다.\n- 회원가입: 아이디, 비밀번호 (암호화 저장), 성함, 이메일, 휴대폰번호, 주소\n- 사업자 회원: 사업자등록증 사본\n- 주문·배송: 받는 사람의 성함·연락처·주소, 결제 수단 정보 (무통장입금)\n- 자동 수집: IP 주소, 쿠키, 접속 로그, 기기 정보 (서비스 운영·보안)",
        },
        {
          title: "2. 개인정보의 수집·이용 목적",
          body: "- 회원 식별, 로그인 및 본인 확인\n- 주문 처리, 결제, 배송, 환불\n- 사업자 회원 등급 검증 및 도매가 적용\n- 고객 문의 응대, 공지·알림 발송\n- 서비스 개선, 부정 이용 방지, 통계 분석",
        },
        {
          title: "3. 개인정보의 보유·이용 기간",
          body: "회사는 회원의 개인정보를 회원 탈퇴 시까지 보관하며, 다음 각 호의 정보는 관련 법령에 따라 일정 기간 보관 후 파기합니다.\n- 계약·청약 철회 등에 관한 기록: 5년 (전자상거래법)\n- 대금 결제·재화 공급 기록: 5년 (전자상거래법)\n- 소비자 불만·분쟁 처리 기록: 3년 (전자상거래법)\n- 표시·광고 기록: 6개월 (전자상거래법)\n- 로그인 기록: 3개월 (통신비밀보호법)",
        },
        {
          title: "4. 개인정보의 처리 위탁",
          body: "서비스 제공을 위해 다음과 같이 개인정보 처리를 위탁합니다.\nGoogle (Firebase): 회원 인증·DB·파일 저장\nNetlify: 사이트 호스팅\n팝빌: 알림톡·SMS 발송\n택배사: 배송 처리",
        },
        {
          title: "5. 이용자 및 법정대리인의 권리",
          body: "이용자는 언제든지 자신의 개인정보 열람·정정·삭제·처리정지를 요구할 수 있으며, 마이페이지에서 직접 또는 고객센터를 통해 처리할 수 있습니다. 만 14세 미만 아동의 개인정보 수집·이용에는 법정대리인의 동의가 필요합니다.",
        },
        {
          title: "6. 개인정보의 안전성 확보 조치",
          body: "- 비밀번호 단방향 암호화 저장\n- 서비스 통신 구간 SSL/TLS 암호화\n- 접근 권한 관리 및 침입 차단·탐지 시스템 운영\n- 주기적 보안 점검 및 임직원 교육",
        },
        {
          title: "7. 쿠키의 사용",
          body: "회사는 로그인 유지, 장바구니 등의 편의 제공을 위해 쿠키 (또는 localStorage 등) 를 사용합니다. 이용자는 브라우저 설정을 통해 쿠키 저장을 거부할 수 있으나, 이 경우 일부 서비스 이용에 제한이 있을 수 있습니다.",
        },
        {
          title: "8. 개인정보 보호책임자",
          body: "회사는 개인정보 처리에 관한 업무를 총괄하는 개인정보 보호책임자를 지정하고 있으며, 자세한 연락처는 푸터 또는 사업자 정보 페이지에 안내합니다.",
        },
        {
          title: "9. 정책 변경",
          body: "본 방침이 추가·삭제·수정될 경우 변경사항의 시행 7일 전부터 본 페이지를 통해 공지합니다.",
        },
        {
          title: "부칙",
          body: "본 방침은 2026년 4월 27일부터 시행됩니다.",
        },
      ],
    },
  },
  seo: {
    title: "CUBO Shop — 포켓몬카드 박스, 피규어, 봉제인형 온라인 도매몰",
    description:
      "포켓몬카드 박스, 피규어, 가방, 봉제인형 등 인형뽑기 매장에 필요한 인기 캐릭터 상품을 도매가로 공급합니다. 사업자 회원 도매 단가 자동 적용.",
    ogDescription:
      "포켓몬카드 박스, 피규어, 봉제인형 등 인형뽑기 매장용 캐릭터 상품을 도매가로.",
    naverVerification: "",
    googleVerification: "",
  },
};

// ---------------------------------------------------------------------
// 병합 헬퍼 (저장 문서 → SiteContentMap[key] 보정)
// ---------------------------------------------------------------------

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** 문자열이면 그 값, 아니면 기본값. (빈 문자열은 유효값 — 명시적 빈 표시) */
function strOr(v: unknown, fallback: string): string {
  return typeof v === "string" ? v : fallback;
}

/** 문자열 배열 — raw 에 배열이 있으면 통째로 교체(문자열이 아닌 항목은 버림). */
function strListOr(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return [...fallback];
  return v.filter((it): it is string => typeof it === "string");
}

/** FAQ 항목 — 배열이면 q·a 가 둘 다 문자열인 항목만 남겨 통째로 교체. */
function faqItemsOr(
  v: unknown,
  fallback: SiteFaqSettings["items"],
): SiteFaqSettings["items"] {
  if (!Array.isArray(v)) return fallback.map((it) => ({ ...it }));
  const items: SiteFaqSettings["items"] = [];
  for (const it of v) {
    if (!isPlainObj(it)) continue;
    if (typeof it.q !== "string" || typeof it.a !== "string") continue;
    items.push({ q: it.q, a: it.a });
  }
  return items;
}

/** legal 조문 배열 — title·body 가 둘 다 문자열인 항목만 남겨 교체. */
function legalSectionsOr(
  v: unknown,
  fallback: SiteLegalDoc["sections"],
): SiteLegalDoc["sections"] {
  if (!Array.isArray(v)) return fallback.map((s) => ({ ...s }));
  const sections: SiteLegalDoc["sections"] = [];
  for (const it of v) {
    if (!isPlainObj(it)) continue;
    if (typeof it.title !== "string" || typeof it.body !== "string") continue;
    sections.push({ title: it.title, body: it.body });
  }
  return sections;
}

function legalDocOr(v: unknown, fallback: SiteLegalDoc): SiteLegalDoc {
  if (!isPlainObj(v)) {
    return { ...fallback, sections: fallback.sections.map((s) => ({ ...s })) };
  }
  return {
    effectiveDate: strOr(v.effectiveDate, fallback.effectiveDate),
    intro: strOr(v.intro, fallback.intro),
    sections: legalSectionsOr(v.sections, fallback.sections),
  };
}

function mergeCompany(raw: Record<string, unknown>): SiteCompanySettings {
  const d = DEFAULT_SITE_CONTENT.company;
  return {
    name: strOr(raw.name, d.name),
    ceo: strOr(raw.ceo, d.ceo),
    registrationNumber: strOr(raw.registrationNumber, d.registrationNumber),
    mailOrderNumber: strOr(raw.mailOrderNumber, d.mailOrderNumber),
    address: strOr(raw.address, d.address),
    phone: strOr(raw.phone, d.phone),
    email: strOr(raw.email, d.email),
    privacyOfficer: strOr(raw.privacyOfficer, d.privacyOfficer),
    hostingProvider: strOr(raw.hostingProvider, d.hostingProvider),
    footerTagline: strOr(raw.footerTagline, d.footerTagline),
  };
}

function mergeSupport(raw: Record<string, unknown>): SiteSupportSettings {
  const d = DEFAULT_SITE_CONTENT.support;
  return {
    introText: strOr(raw.introText, d.introText),
    phone: strOr(raw.phone, d.phone),
    email: strOr(raw.email, d.email),
    hoursText: strOr(raw.hoursText, d.hoursText),
    hoursNote: strOr(raw.hoursNote, d.hoursNote),
    responseTimeText: strOr(raw.responseTimeText, d.responseTimeText),
    kakaoChannelUrl: strOr(raw.kakaoChannelUrl, d.kakaoChannelUrl),
    inquiryGuideTitle: strOr(raw.inquiryGuideTitle, d.inquiryGuideTitle),
    inquiryGuideItems: strListOr(raw.inquiryGuideItems, d.inquiryGuideItems),
  };
}

function mergeFaq(raw: Record<string, unknown>): SiteFaqSettings {
  return {
    items: faqItemsOr(raw.items, DEFAULT_SITE_CONTENT.faq.items),
  };
}

function mergePolicy(raw: Record<string, unknown>): SitePolicySettings {
  const d = DEFAULT_SITE_CONTENT.policy;
  return {
    shippingCardTitle: strOr(raw.shippingCardTitle, d.shippingCardTitle),
    sameDayShippingNotice: strOr(
      raw.sameDayShippingNotice,
      d.sameDayShippingNotice,
    ),
    shipping: strListOr(raw.shipping, d.shipping),
    exchange: strListOr(raw.exchange, d.exchange),
    refund: strListOr(raw.refund, d.refund),
  };
}

function mergeLegal(raw: Record<string, unknown>): SiteLegalSettings {
  const d = DEFAULT_SITE_CONTENT.legal;
  return {
    terms: legalDocOr(raw.terms, d.terms),
    privacy: legalDocOr(raw.privacy, d.privacy),
  };
}

function mergeSeo(raw: Record<string, unknown>): SiteSeoSettings {
  const d = DEFAULT_SITE_CONTENT.seo;
  return {
    title: strOr(raw.title, d.title),
    description: strOr(raw.description, d.description),
    ogDescription: strOr(raw.ogDescription, d.ogDescription),
    naverVerification: strOr(raw.naverVerification, d.naverVerification),
    googleVerification: strOr(raw.googleVerification, d.googleVerification),
  };
}

const MERGE_BY_KEY: {
  [K in SiteContentKey]: (raw: Record<string, unknown>) => SiteContentMap[K];
} = {
  company: mergeCompany,
  support: mergeSupport,
  faq: mergeFaq,
  policy: mergePolicy,
  legal: mergeLegal,
  seo: mergeSeo,
};

/**
 * 저장된 문서 데이터를 DEFAULT_SITE_CONTENT 와 깊은 병합.
 * raw 가 객체가 아니면 기본값. 필드별로 타입이 맞는 값만 채택하고 나머지는
 * 기본값으로 보정한다. 배열 필드는 raw 에 배열이 있으면 통째로 교체
 * (항목 단위 병합 금지 — 관리자가 지운 항목이 되살아나면 안 됨)하고,
 * 형식이 틀린 항목만 버린다. 초과 필드·Timestamp 등은 여기서 떨어져
 * 나가므로 결과는 항상 직렬화 가능한 평범한 객체다.
 */
export function mergeSiteContent<K extends SiteContentKey>(
  key: K,
  raw: unknown,
): SiteContentMap[K] {
  const merge = MERGE_BY_KEY[key];
  return merge(isPlainObj(raw) ? raw : {});
}

// ---------------------------------------------------------------------
// 검증 (저장 직전) — trim 하고 문제 있으면 한국어 메시지로 throw
// ---------------------------------------------------------------------

const ONE_LINE_MAX = 200;
const FAQ_ANSWER_MAX = 2000;
const LEGAL_BODY_MAX = 20000;
const LIST_MAX = 100;

function limitedText(s: string, label: string, max = ONE_LINE_MAX): string {
  if (s.length > max) {
    throw new Error(`${label} 은(는) ${max}자 이하로 입력해주세요.`);
  }
  return s;
}

/** 필수 한 줄 필드 — trim 후 비어 있으면 throw. */
function requiredText(
  v: string | undefined,
  label: string,
  max = ONE_LINE_MAX,
): string {
  const s = (v ?? "").trim();
  if (!s) throw new Error(`${label} 은(는) 필수 입력입니다.`);
  return limitedText(s, label, max);
}

/** 선택 한 줄 필드 — trim 후 길이만 확인. */
function optionalText(
  v: string | undefined,
  label: string,
  max = ONE_LINE_MAX,
): string {
  return limitedText((v ?? "").trim(), label, max);
}

/** 목록 — 항목 수 상한 확인. */
function limitedList<T>(items: T[], label: string): T[] {
  if (items.length > LIST_MAX) {
    throw new Error(`${label} 은(는) 최대 ${LIST_MAX}개까지 입력할 수 있습니다.`);
  }
  return items;
}

/** 한 줄 문항 목록(trim + 상한). */
function lineList(items: string[], label: string): string[] {
  return limitedList(
    items.map((it) => limitedText(it.trim(), label)),
    label,
  );
}

/**
 * 인증 코드 정리 — 관리자가 <meta ...> 태그 전체를 붙여넣어도
 * content="..." 값을 추출해 돌려준다. 빈 값이면 "".
 */
function cleanVerificationCode(v: string): string {
  const s = v.trim();
  if (!s) return "";
  const matched = s.match(/content\s*=\s*["']([^"']*)["']/i);
  return (matched ? matched[1] : s).replace(/\s+/g, "");
}

function validVerification(v: string | undefined, label: string): string {
  const code = cleanVerificationCode(v ?? "");
  if (code && !/^[A-Za-z0-9_-]+$/.test(code)) {
    throw new Error(
      `${label} 인증 코드가 올바르지 않습니다. 발급받은 코드 값만 또는 <meta> 태그 전체를 붙여넣어주세요.`,
    );
  }
  return code;
}

function validateCompany(value: SiteCompanySettings): SiteCompanySettings {
  return {
    name: requiredText(value.name, "상호"),
    ceo: requiredText(value.ceo, "대표자"),
    registrationNumber: requiredText(value.registrationNumber, "사업자등록번호"),
    mailOrderNumber: requiredText(value.mailOrderNumber, "통신판매업번호"),
    address: requiredText(value.address, "주소"),
    phone: requiredText(value.phone, "전화"),
    email: requiredText(value.email, "이메일"),
    privacyOfficer: optionalText(value.privacyOfficer, "개인정보보호책임자"),
    hostingProvider: optionalText(value.hostingProvider, "호스팅 제공자"),
    footerTagline: optionalText(value.footerTagline, "푸터 태그라인"),
  };
}

function validKakaoChannelUrl(v: string | undefined): string {
  const s = (v ?? "").trim();
  if (s && !s.startsWith("https://")) {
    throw new Error("카카오톡 채널 URL 은 https:// 로 시작해야 합니다.");
  }
  return limitedText(s, "카카오톡 채널 URL");
}

function validateSupport(value: SiteSupportSettings): SiteSupportSettings {
  return {
    introText: optionalText(value.introText, "문의 페이지 안내 문구"),
    phone: requiredText(value.phone, "고객센터 전화"),
    email: requiredText(value.email, "고객센터 이메일"),
    hoursText: optionalText(value.hoursText, "운영시간 문구"),
    hoursNote: optionalText(value.hoursNote, "운영시간 보조 문구"),
    responseTimeText: optionalText(value.responseTimeText, "답변 소요 안내 문구"),
    kakaoChannelUrl: validKakaoChannelUrl(value.kakaoChannelUrl),
    inquiryGuideTitle: optionalText(value.inquiryGuideTitle, "문의 시 안내 제목"),
    inquiryGuideItems: lineList(value.inquiryGuideItems, "문의 시 안내 항목"),
  };
}

function validateFaq(value: SiteFaqSettings): SiteFaqSettings {
  return {
    items: limitedList(value.items, "FAQ 항목").map((it) => ({
      q: requiredText(it.q, "FAQ 질문"),
      a: requiredText(it.a, "FAQ 답변", FAQ_ANSWER_MAX),
    })),
  };
}

function validatePolicy(value: SitePolicySettings): SitePolicySettings {
  return {
    shippingCardTitle: optionalText(value.shippingCardTitle, "배송 카드 제목"),
    sameDayShippingNotice: optionalText(
      value.sameDayShippingNotice,
      "당일 출고 안내 문구",
    ),
    shipping: lineList(value.shipping, "배송 안내 항목"),
    exchange: lineList(value.exchange, "교환 안내 항목"),
    refund: lineList(value.refund, "환불 안내 항목"),
  };
}

function validateLegalDoc(doc: SiteLegalDoc, label: string): SiteLegalDoc {
  const sections = limitedList(doc.sections, `${label} 조문`).map((s, i) => ({
    title: requiredText(s.title, `${label} ${i + 1}번째 조문 제목`),
    body: requiredText(s.body, `${label} ${i + 1}번째 조문 내용`, LEGAL_BODY_MAX),
  }));
  if (sections.length === 0) {
    throw new Error(`${label} 조문을 1개 이상 입력해주세요.`);
  }
  return {
    effectiveDate: requiredText(doc.effectiveDate, `${label} 시행일`),
    intro: optionalText(doc.intro, `${label} 머리말`),
    sections,
  };
}

function validateLegal(value: SiteLegalSettings): SiteLegalSettings {
  return {
    terms: validateLegalDoc(value.terms, "이용약관"),
    privacy: validateLegalDoc(value.privacy, "개인정보처리방침"),
  };
}

function validateSeo(value: SiteSeoSettings): SiteSeoSettings {
  return {
    title: requiredText(value.title, "사이트 제목"),
    description: requiredText(value.description, "사이트 설명"),
    ogDescription: optionalText(value.ogDescription, "SNS 공유 설명"),
    naverVerification: validVerification(value.naverVerification, "네이버"),
    googleVerification: validVerification(value.googleVerification, "구글"),
  };
}

const VALIDATE_BY_KEY: {
  [K in SiteContentKey]: (value: SiteContentMap[K]) => SiteContentMap[K];
} = {
  company: validateCompany,
  support: validateSupport,
  faq: validateFaq,
  policy: validatePolicy,
  legal: validateLegal,
  seo: validateSeo,
};

/**
 * 저장 직전 검증·정리 — 모든 문자열을 trim 하고 정리한 값을 반환.
 * 필수 필드가 비었거나 길이·형식 규칙(한 줄 200자·FAQ 답변 2000자·
 * legal 본문 20000자·목록 100항목·https:// URL·인증 코드 문자셋)을
 * 어기면 한국어 메시지로 throw 한다.
 */
export function validateSiteContent<K extends SiteContentKey>(
  key: K,
  value: SiteContentMap[K],
): SiteContentMap[K] {
  return VALIDATE_BY_KEY[key](value);
}

// ---------------------------------------------------------------------
// 읽기 / 저장
// ---------------------------------------------------------------------

/**
 * 콘텐츠 조회 (클라이언트 Web SDK — Firestore rules 로 보호된 read).
 * 문서가 없거나 env 미설정·읽기 실패면 기본값을 반환.
 */
export async function getSiteContent<K extends SiteContentKey>(
  key: K,
): Promise<SiteContentMap[K]> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
    return mergeSiteContent(key, {});
  }
  try {
    const snap = await getDoc(doc(db, SITE_CONTENT_COLLECTION, key));
    if (!snap.exists()) return mergeSiteContent(key, {});
    return mergeSiteContent(key, snap.data());
  } catch {
    return mergeSiteContent(key, {});
  }
}

/**
 * 콘텐츠 저장 (upsert, 관리자 전용 — Firestore rules 가드).
 * validateSiteContent 로 정리·검증한 뒤 통째로 덮어쓴다(merge:false —
 * 과거 필드가 남지 않게). updatedAt/updatedBy 를 함께 기록.
 * 저장 후 고객 화면(서버 렌더)에 바로 반영하려면 호출측에서
 * lib/actions/site-content.ts 의 revalidateSiteContentAction 을 호출할 것.
 */
export async function upsertSiteContent<K extends SiteContentKey>(
  key: K,
  value: SiteContentMap[K],
  updatedBy: string,
): Promise<void> {
  const clean = validateSiteContent(key, value);
  await setDoc(
    doc(db, SITE_CONTENT_COLLECTION, key),
    {
      ...clean,
      updatedAt: serverTimestamp(),
      updatedBy,
    },
    { merge: false },
  );
}
