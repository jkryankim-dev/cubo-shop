import Link from "next/link";

import { CuboLogo } from "@/components/shop/logo";
import { getSiteContentServer } from "@/lib/site-content-server";

// 사업자 정보 — /admin/settings/company 에서 편집 (shop_site_settings/company).
// 아무도 저장하지 않았으면 lib/site-content.ts 의 DEFAULT_SITE_CONTENT 값이
// 그대로 표시된다 (env NEXT_PUBLIC_BUSINESS_* 는 그 기본값의 fallback).
export async function Footer() {
  const company = await getSiteContentServer("company");

  return (
    <footer className="mt-16 border-t border-border bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <CuboLogo heightPx={28} />
            <p className="mt-3 text-sm text-muted-foreground">
              {company.footerTagline}
            </p>
          </div>

          <div className="text-sm text-muted-foreground">
            <p className="mb-2 font-semibold text-foreground">고객 지원</p>
            <ul className="space-y-1">
              <li>
                <Link href="/terms" className="hover:text-brand-pink">
                  이용약관
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-brand-pink">
                  개인정보처리방침
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-brand-pink">
                  문의하기
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-brand-pink">
                  자주 묻는 질문
                </Link>
              </li>
            </ul>
          </div>

          <div className="text-sm text-muted-foreground">
            <p className="mb-2 font-semibold text-foreground">사업자 정보</p>
            <dl className="space-y-1 [&>div]:flex [&>div]:gap-2">
              <div>
                <dt className="shrink-0">상호</dt>
                <dd className="min-w-0 break-words">{company.name}</dd>
              </div>
              <div>
                <dt className="shrink-0">대표자</dt>
                <dd className="min-w-0 break-words">{company.ceo}</dd>
              </div>
              <div>
                <dt className="shrink-0">사업자등록번호</dt>
                <dd className="min-w-0 break-words">
                  {company.registrationNumber}
                </dd>
              </div>
              <div>
                <dt className="shrink-0">통신판매업번호</dt>
                <dd className="min-w-0 break-words">
                  {company.mailOrderNumber}
                </dd>
              </div>
              <div>
                <dt className="shrink-0">주소</dt>
                <dd className="min-w-0 break-words">{company.address}</dd>
              </div>
              <div>
                <dt className="shrink-0">전화</dt>
                <dd className="min-w-0 break-words">{company.phone}</dd>
              </div>
              <div>
                <dt className="shrink-0">이메일</dt>
                <dd className="min-w-0 break-words">{company.email}</dd>
              </div>
              {company.privacyOfficer ? (
                <div>
                  <dt className="shrink-0">개인정보보호책임자</dt>
                  <dd className="min-w-0 break-words">
                    {company.privacyOfficer}
                  </dd>
                </div>
              ) : null}
              {company.hostingProvider ? (
                <div>
                  <dt className="shrink-0">호스팅 제공자</dt>
                  <dd className="min-w-0 break-words">
                    {company.hostingProvider}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} {company.name}. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
