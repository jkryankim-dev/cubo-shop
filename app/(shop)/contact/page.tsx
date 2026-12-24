import type { Metadata } from "next";
import { Mail, MessageCircle, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSiteContentServer } from "@/lib/site-content-server";

export const metadata: Metadata = {
  title: "문의하기",
};

export default async function ContactPage() {
  const support = await getSiteContentServer("support");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">문의하기</h1>
      <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
        {support.introText}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Phone className="size-4 text-brand-pink" /> 전화
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{support.phone}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {support.hoursText}
            </p>
            {support.hoursNote ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {support.hoursNote}
              </p>
            ) : null}
            <a
              href={`tel:${support.phone.replace(/[^0-9+]/g, "")}`}
              className="mt-3 inline-block"
            >
              <Button variant="outline" size="sm">
                전화 걸기
              </Button>
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="size-4 text-brand-pink" /> 이메일
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold break-all">{support.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {support.responseTimeText}
            </p>
            <a href={`mailto:${support.email}`} className="mt-3 inline-block">
              <Button variant="outline" size="sm">
                이메일 보내기
              </Button>
            </a>
          </CardContent>
        </Card>

        {support.kakaoChannelUrl ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageCircle className="size-4 text-brand-pink" /> 카카오톡
                채널
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                카카오톡 채널로 편하게 문의해주세요.
              </p>
              <a
                href={support.kakaoChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block"
              >
                <Button variant="outline" size="sm">
                  카카오톡 채널로 문의
                </Button>
              </a>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {support.inquiryGuideTitle !== "" ||
      support.inquiryGuideItems.length > 0 ? (
        <div className="mt-8 rounded-md border bg-muted/30 p-5 text-sm">
          {support.inquiryGuideTitle !== "" && (
            <p className="font-medium">{support.inquiryGuideTitle}</p>
          )}
          <ul className="mt-2 ml-4 list-disc space-y-1 text-muted-foreground">
            {support.inquiryGuideItems.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
