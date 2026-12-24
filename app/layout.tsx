import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import "./globals.css";
import { Analytics } from "@/components/shop/analytics";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ConsentModal } from "@/components/auth/consent-modal";
import { BrandingProvider } from "@/components/shop/branding-provider";
import { ClientErrorListener } from "@/components/client-error-listener";
import { SalesRefBootstrap } from "@/components/sales-ref-bootstrap";
import { PRETENDARD_CSS_URL } from "@/lib/branding";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const FALLBACK_SITE_URL = "https://cubomall.kr";

function resolveSiteUrl(): URL {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL ?? FALLBACK_SITE_URL).trim();
  try {
    return new URL(raw);
  } catch {
    // 환경변수가 잘못된 형식 (https:// 누락 등) 이면 fallback 으로 대체.
    // 이 안전망 없으면 root layout 의 metadataBase 가 throw → 전 페이지 SSR 깨짐.
    return new URL(FALLBACK_SITE_URL);
  }
}

const SITE_URL_OBJ = resolveSiteUrl();

export const metadata: Metadata = {
  metadataBase: SITE_URL_OBJ,
  title: {
    default: "CUBO Shop — 포켓몬카드 박스, 피규어, 봉제인형 온라인 도매몰",
    template: "%s | CUBO Shop",
  },
  description:
    "포켓몬카드 박스, 피규어, 가방, 봉제인형 등 인형뽑기 매장에 필요한 인기 캐릭터 상품을 도매가로 공급합니다. 사업자 회원 도매 단가 자동 적용.",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "./",
    siteName: "CUBO Shop",
    title: "CUBO Shop — 포켓몬카드 박스, 피규어, 봉제인형 온라인 도매몰",
    description:
      "포켓몬카드 박스, 피규어, 봉제인형 등 인형뽑기 매장용 캐릭터 상품을 도매가로.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CUBO Shop — 포켓몬카드 박스, 피규어, 봉제인형 온라인 도매몰",
    description:
      "포켓몬카드 박스, 피규어, 봉제인형 등 인형뽑기 매장용 캐릭터 상품을 도매가로.",
  },
  // "./" = 각 페이지 자기 주소 (Next 가 현재 경로로 풀어줌). SITE_URL 을 박으면
  // 모든 하위 페이지가 "대표 주소는 홈" 이라고 알려 검색에서 빠진다.
  alternates: {
    canonical: "./",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* 기본 글꼴(프리텐다드) CDN — 설정 로드 전에도 한글 최적화 글꼴 적용.
            관리자가 다른 글꼴을 고르면 BrandingProvider 가 추가 로드·전환함. */}
        <link rel="stylesheet" href={PRETENDARD_CSS_URL} precedence="font" />
        <Analytics />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <BrandingProvider>
            <AuthProvider>
              <Suspense fallback={null}>
                <SalesRefBootstrap />
              </Suspense>
              <ClientErrorListener />
              {children}
              <ConsentModal />
            </AuthProvider>
          </BrandingProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
