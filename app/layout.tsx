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
import { getSiteContentServer } from "@/lib/site-content-server";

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

// 검색엔진 설정(제목·설명·소유확인 코드)은 /admin/settings/seo 에서 편집해
// shop_site_settings/seo 에 저장된 값을 쓴다. 문서가 없으면 기본값
// (DEFAULT_SITE_CONTENT.seo = 옛 하드코딩 원문)이 그대로 적용된다.
// cookies()/headers()/searchParams 같은 요청 정보를 읽지 않으므로 정적
// 페이지의 프리렌더(○)는 유지된다.
export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSiteContentServer("seo");

  // 소유확인 코드가 입력된 것만 노출 — 비어 있으면 verification 키 자체를
  // 넣지 않는다(빈 <meta> 태그 출력 방지).
  const verification: Metadata["verification"] =
    seo.googleVerification || seo.naverVerification
      ? {
          ...(seo.googleVerification
            ? { google: seo.googleVerification }
            : {}),
          ...(seo.naverVerification
            ? {
                other: {
                  "naver-site-verification": seo.naverVerification,
                },
              }
            : {}),
        }
      : undefined;

  return {
    metadataBase: SITE_URL_OBJ,
    title: {
      default: seo.title,
      template: "%s | CUBO Shop",
    },
    description: seo.description,
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: "./",
      siteName: "CUBO Shop",
      title: seo.title,
      // 비어 있으면 Next 가 description 값을 물려준다(빈 meta 미출력).
      description: seo.ogDescription,
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.ogDescription,
    },
    // "./" = 각 페이지 자기 주소 (Next 가 현재 경로로 풀어줌). SITE_URL 을 박으면
    // 모든 하위 페이지가 "대표 주소는 홈" 이라고 알려 검색에서 빠진다.
    alternates: {
      canonical: "./",
    },
    verification,
  };
}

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
