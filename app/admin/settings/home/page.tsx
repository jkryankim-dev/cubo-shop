"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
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
import { listCollections } from "@/lib/collections";
import {
  DEFAULT_HOME_SETTINGS,
  getHomeSettings,
  upsertHomeSettings,
} from "@/lib/site-settings";
import type {
  HomeFeatureIcon,
  HomeFeatureItem,
  ShopCollection,
  SiteHomeSettings,
} from "@/types";

const FEATURE_ICON_OPTIONS: { value: HomeFeatureIcon; label: string }[] = [
  { value: "cards", label: "카드 (포켓몬카드용)" },
  { value: "boxes", label: "박스 (다양한 상품)" },
  { value: "truck", label: "트럭 (배송)" },
  { value: "shield", label: "방패 (도매가/검증)" },
  { value: "sparkles", label: "반짝임 (신상)" },
  { value: "badge-check", label: "인증 배지 (승인)" },
];

const SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

const HREF_HELP =
  "링크는 / 로 시작하는 내부 경로(예: /products) 또는 https:// 로 시작하는 외부 링크만 가능합니다.";

export default function AdminHomeSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [collections, setCollections] = useState<ShopCollection[]>([]);
  const [form, setForm] = useState<SiteHomeSettings>(DEFAULT_HOME_SETTINGS);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [settings, cols] = await Promise.all([
          getHomeSettings(),
          listCollections({ publicOnly: true }),
        ]);
        if (cancelled) return;
        setForm(settings);
        setCollections(cols);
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

  function patchHero(patch: Partial<SiteHomeSettings["hero"]>) {
    setForm((f) => ({ ...f, hero: { ...f.hero, ...patch } }));
  }
  function patchPromo(patch: Partial<SiteHomeSettings["promoBanner"]>) {
    setForm((f) => ({ ...f, promoBanner: { ...f.promoBanner, ...patch } }));
  }
  function patchSpotlight(patch: Partial<SiteHomeSettings["spotlight"]>) {
    setForm((f) => ({ ...f, spotlight: { ...f.spotlight, ...patch } }));
  }
  function patchFeatured(patch: Partial<SiteHomeSettings["featured"]>) {
    setForm((f) => ({ ...f, featured: { ...f.featured, ...patch } }));
  }

  function updateFeature(idx: number, patch: Partial<HomeFeatureItem>) {
    setForm((f) => ({
      ...f,
      features: f.features.map((it, i) =>
        i === idx ? { ...it, ...patch } : it,
      ),
    }));
  }
  function addFeature() {
    setForm((f) =>
      f.features.length >= 4
        ? f
        : {
            ...f,
            features: [
              ...f.features,
              { icon: "sparkles", title: "", body: "" },
            ],
          },
    );
  }
  function removeFeature(idx: number) {
    setForm((f) =>
      f.features.length <= 3
        ? f
        : { ...f, features: f.features.filter((_, i) => i !== idx) },
    );
  }

  function handleResetToDefaults() {
    if (
      !window.confirm(
        "모든 항목을 기본 문구로 되돌립니다.\n확인을 눌러도 아직 저장되지 않으며, 저장 버튼을 따로 눌러야 반영됩니다.",
      )
    )
      return;
    setForm(structuredClone(DEFAULT_HOME_SETTINGS));
    toast.info("기본 문구로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await upsertHomeSettings(form, user.uid);
      toast.success("홈 화면 문구가 저장되었습니다.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  }

  const spotlightIdMissing =
    form.spotlight.collectionId !== "" &&
    !collections.some((c) => c.id === form.spotlight.collectionId);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">홈 화면 문구</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            메인 페이지의 문구·배너를 이 화면에서 직접 수정합니다. 저장하면
            즉시 반영됩니다.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/" target="_blank">
            <ExternalLink className="mr-1.5 size-4" />
            홈에서 보기
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          {/* ---------- 히어로 ---------- */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">
                메인 상단 문구 (히어로)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                쇼핑몰 첫 화면 가장 위에 크게 표시되는 문구입니다.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>상단 작은 문구 *</Label>
                <Input
                  value={form.hero.eyebrow}
                  onChange={(e) => patchHero({ eyebrow: e.target.value })}
                  placeholder="예: 인형뽑기 전문 도매샵"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>제목 *</Label>
                <Textarea
                  value={form.hero.title}
                  onChange={(e) => patchHero({ title: e.target.value })}
                  rows={2}
                  placeholder={"예: 피규어, 가방, 봉제인형 등\n온라인 도매몰."}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  줄바꿈은 Enter 로 입력하세요. 입력한 그대로 화면에 표시됩니다.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>제목 강조 단어 (선택)</Label>
                <Input
                  value={form.hero.titleAccent ?? ""}
                  onChange={(e) =>
                    patchHero({ titleAccent: e.target.value })
                  }
                  placeholder="예: 온라인 도매몰."
                />
                <p className="text-xs text-muted-foreground">
                  제목에 포함된 단어를 입력하면 그 부분만 핑크색으로 강조됩니다.
                  비워두면 강조 없음.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>설명 문구 *</Label>
                <Textarea
                  value={form.hero.subtitle}
                  onChange={(e) => patchHero({ subtitle: e.target.value })}
                  rows={3}
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>기본 버튼 문구 *</Label>
                  <Input
                    value={form.hero.primaryCta.label}
                    onChange={(e) =>
                      patchHero({
                        primaryCta: {
                          ...form.hero.primaryCta,
                          label: e.target.value,
                        },
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>기본 버튼 링크 *</Label>
                  <Input
                    value={form.hero.primaryCta.href}
                    onChange={(e) =>
                      patchHero({
                        primaryCta: {
                          ...form.hero.primaryCta,
                          href: e.target.value,
                        },
                      })
                    }
                    placeholder="예: /products"
                    required
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>보조 버튼 문구 (선택)</Label>
                  <Input
                    value={form.hero.secondaryCta?.label ?? ""}
                    onChange={(e) =>
                      patchHero({
                        secondaryCta: {
                          label: e.target.value,
                          href: form.hero.secondaryCta?.href ?? "",
                        },
                      })
                    }
                    placeholder="예: 사업자 회원가입"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>보조 버튼 링크</Label>
                  <Input
                    value={form.hero.secondaryCta?.href ?? ""}
                    onChange={(e) =>
                      patchHero({
                        secondaryCta: {
                          label: form.hero.secondaryCta?.label ?? "",
                          href: e.target.value,
                        },
                      })
                    }
                    placeholder="예: /signup"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                보조 버튼은 문구를 비워두면 화면에서 숨겨집니다. {HREF_HELP}
              </p>
            </CardContent>
          </Card>

          {/* ---------- 상단 배너 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">
                상단 프로모 배너 (히어로 바로 아래)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                분홍색 전체 폭 배너입니다. 새 상품 홍보 등에 사용하세요.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>배너 표시 여부</Label>
                <select
                  value={form.promoBanner.enabled ? "on" : "off"}
                  onChange={(e) =>
                    patchPromo({ enabled: e.target.value === "on" })
                  }
                  className={SELECT_CLASS}
                >
                  <option value="on">표시</option>
                  <option value="off">숨김</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>배지 (선택)</Label>
                  <Input
                    value={form.promoBanner.badge ?? ""}
                    onChange={(e) =>
                      patchPromo({ badge: e.target.value })
                    }
                    placeholder="예: NEW"
                  />
                  <p className="text-xs text-muted-foreground">
                    배너 제목 위에 작은 라벨로 표시됩니다.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>제목 *</Label>
                  <Input
                    value={form.promoBanner.title}
                    onChange={(e) => patchPromo({ title: e.target.value })}
                    placeholder="예: 포켓몬카드 박스 입고"
                    required={form.promoBanner.enabled}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>부제 (선택)</Label>
                <Input
                  value={form.promoBanner.subtitle ?? ""}
                  onChange={(e) => patchPromo({ subtitle: e.target.value })}
                  placeholder="예: 한글판·일어판 정품 박스를 도매가로 공급합니다."
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>버튼 문구 *</Label>
                  <Input
                    value={form.promoBanner.cta.label}
                    onChange={(e) =>
                      patchPromo({
                        cta: { ...form.promoBanner.cta, label: e.target.value },
                      })
                    }
                    required={form.promoBanner.enabled}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>버튼 링크 *</Label>
                  <Input
                    value={form.promoBanner.cta.href}
                    onChange={(e) =>
                      patchPromo({
                        cta: { ...form.promoBanner.cta, href: e.target.value },
                      })
                    }
                    placeholder="예: /collections/pokemon-card"
                    required={form.promoBanner.enabled}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                숨김으로 바꾸면 제목·버튼 없이도 저장할 수 있습니다. {HREF_HELP}
              </p>
            </CardContent>
          </Card>

          {/* ---------- 스포트라이트 컬렉션 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">스포트라이트 컬렉션</CardTitle>
              <p className="text-xs text-muted-foreground">
                메인 중간에 크게 노출할 상품 그룹입니다 (현재: 포켓몬카드).
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>스포트라이트 표시 여부</Label>
                <select
                  value={form.spotlight.enabled ? "on" : "off"}
                  onChange={(e) =>
                    patchSpotlight({ enabled: e.target.value === "on" })
                  }
                  className={SELECT_CLASS}
                >
                  <option value="on">표시</option>
                  <option value="off">숨김</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>컬렉션 *</Label>
                <select
                  value={form.spotlight.collectionId}
                  onChange={(e) =>
                    patchSpotlight({ collectionId: e.target.value })
                  }
                  className={SELECT_CLASS}
                >
                  {spotlightIdMissing && (
                    <option value={form.spotlight.collectionId}>
                      {form.spotlight.collectionId} (목록에 없음 — 삭제되었을 수
                      있음)
                    </option>
                  )}
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.id})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  공개 중인 컬렉션만 목록에 표시됩니다. 새 컬렉션은 관리자
                  &quot;상품 노출 관리&quot; 화면에서 만들 수 있어요.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>제목 *</Label>
                  <Input
                    value={form.spotlight.title}
                    onChange={(e) =>
                      patchSpotlight({ title: e.target.value })
                    }
                    required={form.spotlight.enabled}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>상품 수 (4~16)</Label>
                  <Input
                    type="number"
                    min={4}
                    max={16}
                    value={form.spotlight.limit}
                    onChange={(e) =>
                      patchSpotlight({ limit: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>부제 (선택)</Label>
                <Input
                  value={form.spotlight.subtitle ?? ""}
                  onChange={(e) =>
                    patchSpotlight({ subtitle: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>상품이 없을 때 문구 (선택)</Label>
                <Input
                  value={form.spotlight.emptyMessage ?? ""}
                  onChange={(e) =>
                    patchSpotlight({ emptyMessage: e.target.value })
                  }
                  placeholder="예: 입고 준비 중입니다."
                />
                <p className="text-xs text-muted-foreground">
                  컬렉션에 노출 가능한 상품이 하나도 없을 때 이 문구가 카드로
                  표시됩니다.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* ---------- 왜 CUBO ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">왜 CUBO (강점 3~4개)</CardTitle>
              <p className="text-xs text-muted-foreground">
                메인 중간의 특징 카드입니다. 3개 또는 4개로 맞춰주세요.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {form.features.map((f, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-md border border-border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      항목 {idx + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={form.features.length <= 3}
                      onClick={() => removeFeature(idx)}
                    >
                      <Trash2 className="mr-1 size-3.5" />
                      삭제
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>아이콘</Label>
                      <select
                        value={f.icon}
                        onChange={(e) =>
                          updateFeature(idx, {
                            icon: e.target.value as HomeFeatureIcon,
                          })
                        }
                        className={SELECT_CLASS}
                      >
                        {FEATURE_ICON_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>제목 *</Label>
                      <Input
                        value={f.title}
                        onChange={(e) =>
                          updateFeature(idx, { title: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>설명 *</Label>
                    <Textarea
                      value={f.body}
                      onChange={(e) =>
                        updateFeature(idx, { body: e.target.value })
                      }
                      rows={2}
                      required
                    />
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={form.features.length >= 4}
                onClick={addFeature}
              >
                <Plus className="mr-1 size-3.5" />
                항목 추가
              </Button>
            </CardContent>
          </Card>

          {/* ---------- 추천 섹션 헤더 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">
                추천 상품 섹션 문구 (맨 아래)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                &quot;이번 주 추천 상품&quot; 섹션의 제목·설명입니다. 상품
                목록은 관리자 &quot;상품 노출 관리&quot; 의 featured 컬렉션에서
                관리합니다.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>제목 *</Label>
                <Input
                  value={form.featured.title}
                  onChange={(e) => patchFeatured({ title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>설명 (선택)</Label>
                <Input
                  value={form.featured.subtitle ?? ""}
                  onChange={(e) =>
                    patchFeatured({ subtitle: e.target.value })
                  }
                />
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
