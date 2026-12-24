"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronRight,
  Home as HomeIcon,
  Palette,
  Save,
  Settings as SettingsIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/components/auth/auth-provider";
import {
  getPaymentSettings,
  upsertPaymentSettings,
} from "@/lib/site-settings";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [loadingPay, setLoadingPay] = useState(true);
  const [savingPay, setSavingPay] = useState(false);
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [noticeText, setNoticeText] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const s = await getPaymentSettings();
        if (cancelled) return;
        if (s) {
          setBankName(s.bankName ?? "");
          setAccountNumber(s.accountNumber ?? "");
          setAccountHolder(s.accountHolder ?? "");
          setNoticeText(s.noticeText ?? "");
        }
      } catch (err) {
        if (!cancelled)
          toast.error(err instanceof Error ? err.message : "조회 실패");
      } finally {
        if (!cancelled) setLoadingPay(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingPay(true);
    try {
      await upsertPaymentSettings({
        bankName,
        accountNumber,
        accountHolder,
        noticeText: noticeText || undefined,
        updatedBy: user.uid,
      });
      toast.success("결제 계좌 정보가 저장되었습니다.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSavingPay(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <SettingsIcon className="size-5" />
        사이트 설정
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        결제 계좌는 이 화면에서 직접 수정합니다. 사업자·고객센터 정보는 아래
        &quot;사업자·고객센터 정보 수정&quot; 화면에서 직접 수정합니다.
      </p>

      <Link
        href="/admin/settings/home"
        className="mt-6 block rounded-xl border bg-card p-4 shadow transition-colors hover:bg-accent/40"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HomeIcon className="size-5 shrink-0 text-brand-pink" />
            <div>
              <p className="text-sm font-semibold">홈 화면 문구 편집</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                메인 페이지의 문구·배너·추천 섹션을 직접 수정합니다.
              </p>
            </div>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </div>
      </Link>

      <Link
        href="/admin/settings/branding"
        className="mt-4 block rounded-xl border bg-card p-4 shadow transition-colors hover:bg-accent/40"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Palette className="size-5 shrink-0 text-brand-pink" />
            <div>
              <p className="text-sm font-semibold">브랜딩 편집</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                로고·사이트명·글꼴·브랜드 색상을 코드 수정 없이 바꿉니다.
              </p>
            </div>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </div>
      </Link>

      <Link
        href="/admin/settings/company"
        className="mt-4 block rounded-xl border bg-card p-4 shadow transition-colors hover:bg-accent/40"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Building2 className="size-5 shrink-0 text-brand-pink" />
            <div>
              <p className="text-sm font-semibold">사업자·고객센터 정보 수정</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                홈페이지 맨 아래 사업자 정보와 문의하기 페이지 연락처를 직접
                수정합니다.
              </p>
            </div>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </div>
      </Link>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-base">
            무통장입금 받을 계좌
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            결제 화면·주문 완료 페이지·알림톡에 이 계좌가 안내됩니다.
            변경 즉시 새 주문부터 반영됩니다 (기존 주문에는 스냅샷이 박혀 있어 영향 없음).
          </p>
        </CardHeader>
        <CardContent>
          {loadingPay ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <form onSubmit={handleSavePayment} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>은행명 *</Label>
                  <Input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="예: 국민은행"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>예금주 *</Label>
                  <Input
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="예: 주식회사 쿠보"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>계좌번호 *</Label>
                <Input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="예: 123-456-789012"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>입금 안내 문구 (선택)</Label>
                <Textarea
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  rows={2}
                  placeholder="예: 입금자명에 주문자명(또는 상호명)을 적어주세요."
                />
              </div>
              <Button type="submit" disabled={savingPay}>
                <Save className="mr-1.5 size-4" />
                {savingPay ? "저장 중…" : "저장"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-base">환경변수 가이드</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            <code>.env.local.example</code> 파일에 모든 환경변수의 자리와
            설명이 정리되어 있어요. <code>.env.local</code> 또는 Netlify
            Environment Variables 에 같은 이름으로 등록하면 자동 반영됩니다.
          </p>
          <ul className="ml-4 list-disc space-y-1">
            <li>
              <code>NEXT_PUBLIC_BUSINESS_*</code> — 사업자 정보 기본값
              (관리자 화면에서 저장한 값이 우선 적용됩니다)
            </li>
            <li>
              <code>NEXT_PUBLIC_FIREBASE_*</code> — Firebase 클라이언트 SDK
            </li>
            <li>
              <code>FIREBASE_ADMIN_*</code> — 서버 SDK (관리자 액션 등)
            </li>
            <li>
              <code>POPBILL_*</code> — 팝빌 알림톡
            </li>
            <li>
              <code>NEXT_PUBLIC_SENTRY_DSN</code> — Sentry 모니터링
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
