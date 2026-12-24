"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/components/auth/auth-provider";
import { revalidateSiteContentAction } from "@/lib/actions/site-content";
import {
  DEFAULT_SITE_CONTENT,
  getSiteContent,
  upsertSiteContent,
} from "@/lib/site-content";
import type { SiteCompanySettings, SiteSupportSettings } from "@/types";

export default function AdminCompanySettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingSupport, setSavingSupport] = useState(false);
  const [company, setCompany] = useState<SiteCompanySettings>(
    DEFAULT_SITE_CONTENT.company,
  );
  const [support, setSupport] = useState<SiteSupportSettings>(
    DEFAULT_SITE_CONTENT.support,
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [companySettings, supportSettings] = await Promise.all([
          getSiteContent("company"),
          getSiteContent("support"),
        ]);
        if (cancelled) return;
        setCompany(companySettings);
        setSupport(supportSettings);
      } catch (err) {
        if (!cancelled)
          toast.error(err instanceof Error ? err.message : "조회 실패");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  function patchCompany(patch: Partial<SiteCompanySettings>) {
    setCompany((c) => ({ ...c, ...patch }));
  }
  function patchSupport(patch: Partial<SiteSupportSettings>) {
    setSupport((s) => ({ ...s, ...patch }));
  }

  function updateGuideItem(idx: number, value: string) {
    setSupport((s) => ({
      ...s,
      inquiryGuideItems: s.inquiryGuideItems.map((it, i) =>
        i === idx ? value : it,
      ),
    }));
  }
  function addGuideItem() {
    setSupport((s) => ({
      ...s,
      inquiryGuideItems: [...s.inquiryGuideItems, ""],
    }));
  }
  function removeGuideItem(idx: number) {
    setSupport((s) => ({
      ...s,
      inquiryGuideItems: s.inquiryGuideItems.filter((_, i) => i !== idx),
    }));
  }
  function moveGuideItem(idx: number, dir: -1 | 1) {
    setSupport((s) => {
      const target = idx + dir;
      if (target < 0 || target >= s.inquiryGuideItems.length) return s;
      const items = [...s.inquiryGuideItems];
      [items[idx], items[target]] = [items[target], items[idx]];
      return { ...s, inquiryGuideItems: items };
    });
  }

  /** 저장 성공 후 고객 화면 캐시 갱신 — 실패해도 저장은 유지되므로
   *  성공 토스트에 "최대 5분" 지연 안내만 덧붙인다. */
  async function notifySaved(successMessage: string) {
    let refreshed = false;
    if (user) {
      try {
        const result = await revalidateSiteContentAction(
          await user.getIdToken(),
        );
        refreshed = result.success;
      } catch {
        refreshed = false;
      }
    }
    toast.success(
      refreshed
        ? successMessage
        : `${successMessage} 화면 반영까지 최대 5분 걸릴 수 있습니다.`,
    );
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingCompany(true);
    try {
      await upsertSiteContent("company", company, user.uid);
      await notifySaved("사업자 정보가 저장되었습니다.");
    } catch (err) {
      // upsertSiteContent 검증 오류 — 한국어 메시지를 그대로 보여준다.
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSavingCompany(false);
    }
  }

  async function handleSaveSupport(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingSupport(true);
    try {
      await upsertSiteContent("support", support, user.uid);
      await notifySaved("고객센터 정보가 저장되었습니다.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSavingSupport(false);
    }
  }

  function handleResetCompany() {
    if (
      !window.confirm(
        "사업자 정보를 기본값으로 되돌립니다.\n확인을 눌러도 아직 저장되지 않으며, 저장 버튼을 따로 눌러야 반영됩니다.",
      )
    )
      return;
    setCompany(structuredClone(DEFAULT_SITE_CONTENT.company));
    toast.info("기본값으로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  function handleResetSupport() {
    if (
      !window.confirm(
        "고객센터 정보를 기본값으로 되돌립니다.\n확인을 눌러도 아직 저장되지 않으며, 저장 버튼을 따로 눌러야 반영됩니다.",
      )
    )
      return;
    setSupport(structuredClone(DEFAULT_SITE_CONTENT.support));
    toast.info("기본값으로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">
        사업자·고객센터 정보
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        홈페이지 맨 아래 사업자 정보와 문의하기 페이지 내용을 이 화면에서 직접
        수정합니다. 저장하면 고객 화면에 바로 반영됩니다(최대 5분).
      </p>

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* ---------- 사업자 정보 ---------- */}
          <form onSubmit={handleSaveCompany}>
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-base">사업자 정보</CardTitle>
                <p className="text-xs text-muted-foreground">
                  홈페이지 맨 아래(푸터)에 표시되는 사업자 정보입니다.
                </p>
                <p className="text-xs text-destructive">
                  사업자등록번호·통신판매업번호 등은 법으로 표시해야 하는
                  정보입니다. 비워서 저장할 수 없습니다.
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="company-name">상호 *</Label>
                    <Input
                      id="company-name"
                      value={company.name}
                      onChange={(e) => patchCompany({ name: e.target.value })}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      홈페이지 맨 아래 사업자 정보와 저작권 표시에 쓰입니다.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="company-ceo">대표자 *</Label>
                    <Input
                      id="company-ceo"
                      value={company.ceo}
                      onChange={(e) => patchCompany({ ceo: e.target.value })}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      홈페이지 맨 아래 사업자 정보에 표시됩니다.
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="company-reg-no">사업자등록번호 *</Label>
                    <Input
                      id="company-reg-no"
                      value={company.registrationNumber}
                      onChange={(e) =>
                        patchCompany({ registrationNumber: e.target.value })
                      }
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      홈페이지 맨 아래 사업자 정보에 표시됩니다.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="company-mail-order-no">
                      통신판매업번호 (선택)
                    </Label>
                    <Input
                      id="company-mail-order-no"
                      value={company.mailOrderNumber}
                      onChange={(e) =>
                        patchCompany({ mailOrderNumber: e.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      홈페이지 맨 아래 사업자 정보에 표시됩니다.
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="company-address">주소 *</Label>
                  <Input
                    id="company-address"
                    value={company.address}
                    onChange={(e) => patchCompany({ address: e.target.value })}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    홈페이지 맨 아래 사업자 정보에 표시됩니다.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="company-phone">전화 *</Label>
                    <Input
                      id="company-phone"
                      value={company.phone}
                      onChange={(e) => patchCompany({ phone: e.target.value })}
                      placeholder="예: 010-4557-4183"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      홈페이지 맨 아래 사업자 정보에 표시됩니다.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="company-email">이메일 *</Label>
                    <Input
                      id="company-email"
                      type="email"
                      value={company.email}
                      onChange={(e) => patchCompany({ email: e.target.value })}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      홈페이지 맨 아래 사업자 정보에 표시됩니다.
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="company-privacy-officer">
                      개인정보보호책임자 (선택)
                    </Label>
                    <Input
                      id="company-privacy-officer"
                      value={company.privacyOfficer}
                      onChange={(e) =>
                        patchCompany({ privacyOfficer: e.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      입력하면 홈페이지 맨 아래에 표시됩니다. 비워두면
                      숨겨집니다.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="company-hosting-provider">
                      호스팅 제공자 (선택)
                    </Label>
                    <Input
                      id="company-hosting-provider"
                      value={company.hostingProvider}
                      onChange={(e) =>
                        patchCompany({ hostingProvider: e.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      입력하면 홈페이지 맨 아래에 표시됩니다. 비워두면
                      숨겨집니다.
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="company-footer-tagline">
                    푸터 태그라인 (선택)
                  </Label>
                  <Input
                    id="company-footer-tagline"
                    value={company.footerTagline}
                    onChange={(e) =>
                      patchCompany({ footerTagline: e.target.value })
                    }
                    placeholder="예: 피규어ㆍ가방ㆍ봉제인형 등 온라인 도매몰."
                  />
                  <p className="text-xs text-muted-foreground">
                    홈페이지 맨 아래 로고 옆에 표시되는 짧은 소개 문구입니다.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Button type="submit" disabled={savingCompany}>
                    <Save className="mr-1.5 size-4" />
                    {savingCompany ? "저장 중…" : "저장"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingCompany}
                    onClick={handleResetCompany}
                  >
                    <RotateCcw className="mr-1.5 size-4" />
                    기본값으로 되돌리기
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>

          {/* ---------- 고객센터 정보 ---------- */}
          <form onSubmit={handleSaveSupport}>
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base">고객센터 정보</CardTitle>
                <p className="text-xs text-muted-foreground">
                  문의하기 페이지에 표시되는 연락처·안내 문구입니다.
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="support-intro">
                    문의 페이지 안내 문구 (선택)
                  </Label>
                  <Textarea
                    id="support-intro"
                    value={support.introText}
                    onChange={(e) => patchSupport({ introText: e.target.value })}
                    rows={2}
                    placeholder="예: 주문·배송·환불 등 모든 문의는 아래로 연락해주세요."
                  />
                  <p className="text-xs text-muted-foreground">
                    문의하기 페이지 상단에 표시됩니다. 줄바꿈은 Enter 로
                    입력하세요.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="support-phone">고객센터 전화 *</Label>
                    <Input
                      id="support-phone"
                      value={support.phone}
                      onChange={(e) => patchSupport({ phone: e.target.value })}
                      placeholder="예: 010-4557-4183"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      문의하기 페이지의 전화 카드에 표시됩니다.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="support-email">고객센터 이메일 *</Label>
                    <Input
                      id="support-email"
                      type="email"
                      value={support.email}
                      onChange={(e) => patchSupport({ email: e.target.value })}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      문의하기 페이지의 이메일 카드에 표시됩니다.
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="support-hours">운영시간 문구 (선택)</Label>
                    <Input
                      id="support-hours"
                      value={support.hoursText}
                      onChange={(e) =>
                        patchSupport({ hoursText: e.target.value })
                      }
                      placeholder="예: 평일 10:00 ~ 18:00"
                    />
                    <p className="text-xs text-muted-foreground">
                      문의하기 페이지 전화 카드의 운영시간에 표시됩니다.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="support-hours-note">
                      운영시간 보조 문구 (선택)
                    </Label>
                    <Input
                      id="support-hours-note"
                      value={support.hoursNote}
                      onChange={(e) =>
                        patchSupport({ hoursNote: e.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      운영시간 아래에 작게 표시됩니다. 비워두면 숨겨집니다.
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="support-response-time">
                    답변 소요 안내 문구 (선택)
                  </Label>
                  <Input
                    id="support-response-time"
                    value={support.responseTimeText}
                    onChange={(e) =>
                      patchSupport({ responseTimeText: e.target.value })
                    }
                    placeholder="예: 영업일 기준 1일 이내 답변"
                  />
                  <p className="text-xs text-muted-foreground">
                    문의하기 페이지 이메일 카드에 표시됩니다.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="support-kakao-url">
                    카카오톡 채널 URL (선택)
                  </Label>
                  <Input
                    id="support-kakao-url"
                    value={support.kakaoChannelUrl}
                    onChange={(e) =>
                      patchSupport({ kakaoChannelUrl: e.target.value })
                    }
                    placeholder="예: https://pf.kakao.com/_xXxXxX"
                  />
                  <p className="text-xs text-muted-foreground">
                    입력하면 문의하기 페이지에 &quot;카카오톡 채널로 문의&quot;
                    버튼이 생깁니다. https:// 로 시작해야 하며, 비워두면
                    숨겨집니다.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="support-guide-title">
                    문의 시 안내 제목 (선택)
                  </Label>
                  <Input
                    id="support-guide-title"
                    value={support.inquiryGuideTitle}
                    onChange={(e) =>
                      patchSupport({ inquiryGuideTitle: e.target.value })
                    }
                    placeholder="예: 문의 시 다음 정보를 함께 알려주시면 빠릅니다."
                  />
                  <p className="text-xs text-muted-foreground">
                    문의하기 페이지 아래쪽 안내 박스의 제목입니다.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>문의 시 안내 항목</Label>
                  <p className="text-xs text-muted-foreground">
                    문의하기 페이지 아래쪽 안내 박스에 목록으로 표시됩니다.
                  </p>
                  <div className="space-y-2">
                    {support.inquiryGuideItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-md border border-border p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-muted-foreground">
                            항목 {idx + 1}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={idx === 0}
                              onClick={() => moveGuideItem(idx, -1)}
                            >
                              <ArrowUp className="mr-1 size-3.5" />
                              위로
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={
                                idx === support.inquiryGuideItems.length - 1
                              }
                              onClick={() => moveGuideItem(idx, 1)}
                            >
                              <ArrowDown className="mr-1 size-3.5" />
                              아래로
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeGuideItem(idx)}
                            >
                              <Trash2 className="mr-1 size-3.5" />
                              삭제
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`support-guide-item-${idx}`}>
                            내용 *
                          </Label>
                          <Input
                            id={`support-guide-item-${idx}`}
                            value={item}
                            onChange={(e) =>
                              updateGuideItem(idx, e.target.value)
                            }
                            required
                          />
                        </div>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addGuideItem}
                    >
                      <Plus className="mr-1 size-3.5" />
                      항목 추가
                    </Button>
                  </div>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Button type="submit" disabled={savingSupport}>
                    <Save className="mr-1.5 size-4" />
                    {savingSupport ? "저장 중…" : "저장"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingSupport}
                    onClick={handleResetSupport}
                  >
                    <RotateCcw className="mr-1.5 size-4" />
                    기본값으로 되돌리기
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </>
      )}
    </div>
  );
}
