"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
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
  validateSiteContent,
} from "@/lib/site-content";
import type { SiteSeoSettings } from "@/types";

// 권장 길이(안내만 — 넘겨도 저장 가능, 색으로만 알림)
const TITLE_RECOMMENDED = 30;
const DESCRIPTION_RECOMMENDED = 80;

function CharCount({ text, recommended }: { text: string; recommended: number }) {
  const over = text.length > recommended;
  return (
    <p
      className={`text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}
    >
      현재 {text.length}자 · 권장 {recommended}자 안팎
      {over && " — 길어도 저장할 수 있지만 검색 결과에서 잘려 보일 수 있어요"}
    </p>
  );
}

function SearchPreview({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <p className="truncate text-lg leading-snug text-blue-700 dark:text-blue-400">
        {title || "(사이트 제목을 입력하면 여기에 보입니다)"}
      </p>
      <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-400">
        cubomall.kr
      </p>
      <p className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground">
        {description || "(사이트 설명을 입력하면 여기에 보입니다)"}
      </p>
    </div>
  );
}

export default function AdminSeoSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SiteSeoSettings>(DEFAULT_SITE_CONTENT.seo);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const settings = await getSiteContent("seo");
        if (!cancelled) setForm(settings);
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

  function patch(p: Partial<SiteSeoSettings>) {
    setForm((f) => ({ ...f, ...p }));
  }

  function handleResetToDefaults() {
    if (
      !window.confirm(
        "모든 항목을 기본값으로 되돌립니다.\n확인을 눌러도 아직 저장되지 않으며, 저장 버튼을 따로 눌러야 반영됩니다.",
      )
    )
      return;
    setForm(structuredClone(DEFAULT_SITE_CONTENT.seo));
    toast.info("기본값으로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      // 저장 전에 검증·정리(trim, <meta> 태그 → 코드만 추출)을 직접 돌려
      // 그 결과값을 저장·화면 표시에 모두 쓴다(붙여넣은 태그가 코드로 정리된
      // 모습을 관리자가 바로 확인할 수 있게).
      const clean = validateSiteContent("seo", form);
      await upsertSiteContent("seo", clean, user.uid);
      setForm(clean);
      let message = "검색엔진 설정이 저장되었습니다.";
      try {
        const res = await revalidateSiteContentAction(await user.getIdToken());
        if (!res.success) {
          message += " 화면 반영까지 최대 5분 걸릴 수 있습니다.";
        }
      } catch {
        message += " 화면 반영까지 최대 5분 걸릴 수 있습니다.";
      }
      toast.success(message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">검색엔진 설정</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        검색 사이트에 보이는 제목·설명입니다. 저장하면 고객 화면에 바로
        반영됩니다(최대 5분). 바꿔도 검색 결과에는 며칠~몇 주 뒤에 반영됩니다.
      </p>

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          {/* ---------- 검색 결과 미리보기 ---------- */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">검색 결과 미리보기</CardTitle>
              <p className="text-xs text-muted-foreground">
                아래 제목·설명을 고르면 이 미리보기가 같이 바뀝니다. 실제 검색
                결과와 모양이 다를 수 있어요.
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              <SearchPreview title={form.title} description={form.description} />
              <p className="text-xs text-muted-foreground">
                참고: 카카오톡·SNS 로 주소를 공유할 때 보이는 그림(공유 이미지)
                속 문구는 이 화면에서 고칠 수 없습니다.
              </p>
            </CardContent>
          </Card>

          {/* ---------- 제목·설명 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">제목·설명</CardTitle>
              <p className="text-xs text-muted-foreground">
                브라우저 탭 이름·검색 결과·SNS 공유에 쓰이는 문구입니다.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="seo-title">사이트 제목 *</Label>
                <Input
                  id="seo-title"
                  value={form.title}
                  onChange={(e) => patch({ title: e.target.value })}
                  required
                />
                <CharCount text={form.title} recommended={TITLE_RECOMMENDED} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seo-description">사이트 설명 *</Label>
                <Textarea
                  id="seo-description"
                  value={form.description}
                  onChange={(e) => patch({ description: e.target.value })}
                  rows={3}
                  required
                />
                <CharCount
                  text={form.description}
                  recommended={DESCRIPTION_RECOMMENDED}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seo-og-description">
                  공유 미리보기 설명 (선택)
                </Label>
                <Textarea
                  id="seo-og-description"
                  value={form.ogDescription}
                  onChange={(e) => patch({ ogDescription: e.target.value })}
                  rows={2}
                />
                <p className="text-xs text-muted-foreground">
                  카카오톡·SNS 로 주소를 공유할 때 함께 보이는 설명입니다.
                  비워두면 &quot;사이트 설명&quot;이 대신 쓰입니다.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* ---------- 소유확인 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">
                검색 사이트 소유확인 (네이버·구글)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                네이버·구글에 내 사이트로 등록할 때 필요한 코드입니다. 등록하지
                않아도 쇼핑몰 운영에는 문제 없어요.
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-1.5">
                <Label htmlFor="seo-naver">네이버 소유확인 코드</Label>
                <Input
                  id="seo-naver"
                  value={form.naverVerification}
                  onChange={(e) =>
                    patch({ naverVerification: e.target.value })
                  }
                  placeholder="발급받은 코드 또는 <meta> 태그 전체"
                />
                <ul className="ml-4 list-disc space-y-1 text-xs text-muted-foreground">
                  <li>
                    ① 네이버 서치어드바이저(searchadvisor.naver.com)에서 사이트를
                    추가합니다
                  </li>
                  <li>
                    ② &quot;HTML 태그&quot; 방식을 고르면 나오는{" "}
                    <code className="break-all">
                      &lt;meta name=&quot;naver-site-verification&quot;
                      content=&quot;…&quot; /&gt;
                    </code>{" "}
                    를 통째로 붙여넣으세요(코드만 자동으로 뽑아 저장합니다)
                  </li>
                  <li>③ 저장 후 네이버 화면에서 &quot;소유확인&quot;을 누릅니다</li>
                </ul>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seo-google">구글 소유확인 코드</Label>
                <Input
                  id="seo-google"
                  value={form.googleVerification}
                  onChange={(e) =>
                    patch({ googleVerification: e.target.value })
                  }
                  placeholder="발급받은 코드 또는 <meta> 태그 전체"
                />
                <ul className="ml-4 list-disc space-y-1 text-xs text-muted-foreground">
                  <li>
                    ① 구글 서치콘솔(search.google.com/search-console)에서 사이트를
                    추가합니다
                  </li>
                  <li>
                    ② &quot;HTML 태그&quot; 방식을 고르면 나오는{" "}
                    <code className="break-all">
                      &lt;meta name=&quot;google-site-verification&quot;
                      content=&quot;…&quot; /&gt;
                    </code>{" "}
                    를 통째로 붙여넣으세요(코드만 자동으로 뽑아 저장합니다)
                  </li>
                  <li>③ 저장 후 구글 화면에서 &quot;소유확인&quot;을 누릅니다</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              <Save className="mr-1.5 size-4" />
              {saving ? "저장 중…" : "저장"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={handleResetToDefaults}
            >
              <RotateCcw className="mr-1.5 size-4" />
              기본값으로 되돌리기
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
