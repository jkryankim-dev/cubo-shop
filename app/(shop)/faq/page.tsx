import type { Metadata } from "next";

import { Card, CardContent } from "@/components/ui/card";
import { getSiteContentServer } from "@/lib/site-content-server";

export const metadata: Metadata = {
  title: "자주 묻는 질문",
};

export default async function FAQPage() {
  const { items } = await getSiteContentServer("faq");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">자주 묻는 질문</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        궁금한 점이 있다면 먼저 아래에서 확인해보세요. 그 외 문의는{" "}
        <a href="/contact" className="text-brand-pink hover:underline">
          문의하기
        </a>{" "}
        를 이용해주세요.
      </p>

      {items.length > 0 ? (
        <div className="mt-8 space-y-3">
          {items.map((faq, i) => (
            <Card key={i}>
              <CardContent className="space-y-2 p-5">
                <p className="text-sm font-semibold">Q. {faq.q}</p>
                <p className="whitespace-pre-wrap text-sm leading-6 text-foreground/80">
                  A. {faq.a}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className="mt-8 text-sm text-muted-foreground">
          등록된 질문이 없습니다.{" "}
          <a href="/contact" className="text-brand-pink hover:underline">
            문의 페이지
          </a>
          를 이용해 주세요.
        </p>
      )}
    </div>
  );
}
