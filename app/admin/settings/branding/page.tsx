"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import {
  ExternalLink,
  ImageUp,
  RotateCcw,
  Save,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth/auth-provider";
import { useBranding } from "@/components/shop/branding-provider";
import { storage } from "@/lib/firebase";
import {
  DEFAULT_BRANDING,
  FONT_PRESETS,
  brandingToCssVars,
  ensureFontCssLoaded,
  isHexColor,
} from "@/lib/branding";
import { getBrandingSettings, upsertBrandingSettings } from "@/lib/site-settings";
import type { BrandFontKey, SiteBrandingSettings } from "@/types";

const SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

const LOGO_ACCEPT = ".png,.svg,.jpg,.jpeg,.webp";
const LOGO_TYPES = ["image/png", "image/svg+xml", "image/jpeg", "image/webp"];
const LOGO_MAX_BYTES = 2 * 1024 * 1024; // Storage rules 와 동일 (2MB)

const COLOR_FIELDS = [
  { key: "mint", label: "민트", desc: "포인트 배경·강조 (기본 #7FD9C7)" },
  { key: "pink", label: "핑크", desc: "대표색·버튼 primary (기본 #E91E63)" },
  { key: "red", label: "레드", desc: "삭제·경고 destructive (기본 #E63946)" },
] as const;

type ColorKey = (typeof COLOR_FIELDS)[number]["key"];

const MODE_OPTIONS: {
  value: SiteBrandingSettings["logo"]["mode"];
  label: string;
  help: string;
}[] = [
  {
    value: "mask",
    label: "기본 로고 (색 입히기)",
    help: "검은색 로고 이미지에 브랜드 핑크 색을 입혀 표시합니다. 검은 단색 이미지일 때만 효과가 있어요.",
  },
  {
    value: "image",
    label: "업로드한 이미지",
    help: "업로드한 이미지 파일을 그대로 표시합니다. 투명한 배경의 PNG 를 권장해요.",
  },
  {
    value: "text",
    label: "텍스트 로고",
    help: "위에 입력한 사이트명을 글자로 표시합니다.",
  },
];

export default function AdminBrandingSettingsPage() {
  const { user } = useAuth();
  const { refresh } = useBranding();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<SiteBrandingSettings>(DEFAULT_BRANDING);
  /** hex 입력 중(아직 유효하지 않은) 임시 값 — 미리보기는 마지막 유효값 유지 */
  const [hexDraft, setHexDraft] = useState<Partial<Record<ColorKey, string>>>(
    {},
  );
  /** 업로드 직후 로컬 미리보기용 object URL (저장 전 실제 URL 이 없을 때) */
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const uploadPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const settings = await getBrandingSettings();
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

  // 미리보기 object URL 정리
  useEffect(() => {
    return () => {
      if (uploadPreviewRef.current) URL.revokeObjectURL(uploadPreviewRef.current);
    };
  }, []);

  // 글꼴 선택이 바뀌면 미리보기를 위해 CDN CSS 를 즉시 로드
  const headingFont = form.font.heading ?? form.font.body;
  useEffect(() => {
    ensureFontCssLoaded(form.font.body);
    ensureFontCssLoaded(headingFont);
  }, [form.font.body, headingFont]);

  function patchLogo(patch: Partial<SiteBrandingSettings["logo"]>) {
    setForm((f) => ({ ...f, logo: { ...f.logo, ...patch } }));
  }

  function setSiteName(value: string) {
    setForm((f) => ({ ...f, siteName: value }));
  }

  function setColorText(key: ColorKey, raw: string) {
    const v = raw.trim().toLowerCase();
    if (isHexColor(v)) {
      setHexDraft((d) => ({ ...d, [key]: undefined }));
      setForm((f) => ({ ...f, colors: { ...f.colors, [key]: v } }));
    } else {
      // 타이핑 중인 잘못된 값은 폼에 반영하지 않고 임시 보관
      setHexDraft((d) => ({ ...d, [key]: raw }));
    }
  }

  async function handleLogoFile(file: File | undefined) {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) {
      toast.error("PNG·SVG·JPEG·WebP 이미지 파일만 업로드할 수 있습니다.");
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error("로고 이미지는 2MB 이하여야 합니다.");
      return;
    }
    // 업로드 전 로컬 미리보기 먼저 표시
    if (uploadPreviewRef.current) URL.revokeObjectURL(uploadPreviewRef.current);
    const objectUrl = URL.createObjectURL(file);
    uploadPreviewRef.current = objectUrl;
    setUploadPreview(objectUrl);

    setUploading(true);
    try {
      const ext =
        file.type === "image/svg+xml"
          ? "svg"
          : file.type === "image/jpeg"
            ? "jpg"
            : (file.type.split("/")[1] ?? "png");
      const storageRef = ref(storage, `shop-branding/logo-${Date.now()}.${ext}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setForm((f) => ({ ...f, logo: { ...f.logo, url } }));
      toast.success("로고 이미지를 업로드했습니다. 저장 버튼을 눌러야 반영됩니다.");
    } catch (err) {
      // 폼 상태(기존 url)는 유지 — 관리자 화면 Storage 권한/용량 문제 안내
      console.error("[branding] 로고 업로드 실패:", err);
      toast.error(
        "로고 업로드에 실패했습니다. 관리자로 로그인되어 있는지, 파일이 2MB 이하인지 확인해주세요.",
      );
    } finally {
      setUploading(false);
    }
  }

  function handleResetLogo() {
    if (uploadPreviewRef.current) URL.revokeObjectURL(uploadPreviewRef.current);
    uploadPreviewRef.current = null;
    setUploadPreview(null);
    setForm((f) => ({
      ...f,
      logo: { mode: "mask", heightPx: DEFAULT_BRANDING.logo.heightPx },
    }));
    toast.info("기본 로고 설정으로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  function handleResetToDefaults() {
    if (
      !window.confirm(
        "모든 항목을 기본값으로 되돌립니다.\n확인을 눌러도 아직 저장되지 않으며, 저장 버튼을 따로 눌러야 반영됩니다.",
      )
    )
      return;
    setHexDraft({});
    setForm(structuredClone(DEFAULT_BRANDING));
    toast.info("기본값으로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await upsertBrandingSettings(form, user.uid);
      toast.success("브랜딩 설정이 저장되었습니다.");
      // 저장 즉시 사이트 전체에 반영되도록 프로바이더가 다시 읽게 함
      try {
        await refresh();
      } catch {
        toast.info("변경 사항 확인을 위해 페이지를 새로고침해주세요.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  }

  const fontOptions = Object.entries(FONT_PRESETS) as [
    BrandFontKey,
    (typeof FONT_PRESETS)[BrandFontKey],
  ][];

  const previewCss = brandingToCssVars(form, "[data-brand-preview]");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            브랜딩 (로고·글꼴·색상)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            로고, 사이트명, 글꼴, 브랜드 색상을 이 화면에서 직접 수정합니다.
            저장하면 즉시 반영됩니다.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/" target="_blank">
            <ExternalLink className="mr-1.5 size-4" />
            쇼핑몰에서 보기
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          {/* 저장 전 미리보기 전용 스타일 — 폼 상태를 반영하되 사이트 전체에는 영향 없음 */}
          <style dangerouslySetInnerHTML={{ __html: previewCss }} />

          {/* ---------- 사이트명 ---------- */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">사이트명</CardTitle>
              <p className="text-xs text-muted-foreground">
                브라우저 탭 제목 대신 로고·화면 판독기에서 사용됩니다. 1~30자.
              </p>
            </CardHeader>
            <CardContent>
              <Input
                value={form.siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="예: CUBO Shop"
                maxLength={30}
                required
              />
            </CardContent>
          </Card>

          {/* ---------- 로고 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">로고</CardTitle>
              <p className="text-xs text-muted-foreground">
                헤더·푸터에 표시되는 로고입니다. 표시 방식과 이미지를 바꿀 수
                있어요.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-medium">표시 방식</legend>
                {MODE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 transition-colors hover:bg-accent/30 has-[:checked]:border-primary has-[:checked]:bg-accent/40"
                  >
                    <input
                      type="radio"
                      name="logo-mode"
                      className="mt-1"
                      checked={form.logo.mode === opt.value}
                      onChange={() => patchLogo({ mode: opt.value })}
                    />
                    <span>
                      <span className="block text-sm font-medium">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {opt.help}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              {form.logo.mode !== "text" && (
                <div className="space-y-1.5">
                  <Label>로고 이미지 파일</Label>
                  <Input
                    type="file"
                    accept={LOGO_ACCEPT}
                    disabled={uploading}
                    onChange={(e) => handleLogoFile(e.target.files?.[0])}
                  />
                  <p className="text-xs text-muted-foreground">
                    PNG·SVG·JPEG·WebP, 2MB 이하. 선택하면 바로 업로드되고,
                    저장을 눌러야 실제 적용됩니다. &quot;색 입히기&quot;
                    방식은 검은 단색 이미지여야 색이 입혀져요.
                  </p>
                  {uploading && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Upload className="size-3.5 animate-bounce" />
                      업로드 중…
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>로고 높이</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {form.logo.heightPx}px
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={64}
                  step={1}
                  value={form.logo.heightPx}
                  onChange={(e) =>
                    patchLogo({ heightPx: Number(e.target.value) })
                  }
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  기본 32px. 헤더 높이(64px)를 넘지 않는 범위에서 조절하세요.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label>미리보기 (라이트 / 다크 배경)</Label>
                <div data-brand-preview className="grid grid-cols-2 gap-2">
                  <div className="flex min-h-24 items-center justify-center rounded-md border bg-white p-4">
                    <LogoPreview form={form} previewUrl={uploadPreview} />
                  </div>
                  <div className="flex min-h-24 items-center justify-center rounded-md border bg-neutral-900 p-4">
                    <LogoPreview form={form} previewUrl={uploadPreview} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  다크 배경에서 로고가 안 보이면 밝은 색 이미지를 업로드하거나
                  텍스트 로고를 사용해보세요.
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={handleResetLogo}
              >
                <ImageUp className="mr-1.5 size-4" />
                기본 로고로 되돌리기
              </Button>
            </CardContent>
          </Card>

          {/* ---------- 글꼴 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">글꼴</CardTitle>
              <p className="text-xs text-muted-foreground">
                사이트 전체 글꼴을 한국어 최적화 글꼴로 바꿀 수 있어요.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>본문 글꼴</Label>
                  <select
                    value={form.font.body}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        font: { ...f.font, body: e.target.value as BrandFontKey },
                      }))
                    }
                    className={SELECT_CLASS}
                  >
                    {fontOptions.map(([key, preset]) => (
                      <option key={key} value={key}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>제목 글꼴</Label>
                  <select
                    value={form.font.heading ?? ""}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        font: {
                          ...f.font,
                          heading: (e.target.value || undefined) as
                            | BrandFontKey
                            | undefined,
                        },
                      }))
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="">본문 글꼴과 동일</option>
                    {fontOptions.map(([key, preset]) => (
                      <option key={key} value={key}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div data-brand-preview className="space-y-2 rounded-md border p-4">
                <p className="text-sm">가나다라 ABC 123 ₩12,000 (본문)</p>
                <p className="font-heading text-lg font-bold">
                  가나다라 ABC 123 ₩12,000 (제목)
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                선택하면 위 미리보기에 바로 적용됩니다. 저장을 눌러야 사이트
                전체에 반영돼요.
              </p>
            </CardContent>
          </Card>

          {/* ---------- 브랜드 색상 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">브랜드 색상</CardTitle>
              <p className="text-xs text-muted-foreground">
                버튼·강조색 등 사이트 곳곳에 쓰이는 3가지 색입니다.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {COLOR_FIELDS.map(({ key, label, desc }) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.colors[key]}
                      onChange={(e) => setColorText(key, e.target.value)}
                      className="size-9 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
                      aria-label={`${label} 색 선택`}
                    />
                    <Input
                      value={hexDraft[key] ?? form.colors[key]}
                      onChange={(e) => setColorText(key, e.target.value)}
                      placeholder="#RRGGBB"
                      className="w-32 font-mono"
                    />
                    <span
                      className="size-9 shrink-0 rounded-md border border-border"
                      style={{ backgroundColor: form.colors[key] }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
              ))}

              <div className="space-y-2">
                <Label>미리보기 카드</Label>
                <div
                  data-brand-preview
                  className="space-y-3 rounded-lg border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" type="button">
                      primary 버튼
                    </Button>
                    <Button size="sm" type="button" variant="mint">
                      mint 버튼
                    </Button>
                    <Button size="sm" type="button" variant="destructive">
                      destructive 버튼
                    </Button>
                  </div>
                  <p className="text-sm">
                    <span className="font-semibold text-brand-pink">
                      브랜드 핑크 텍스트
                    </span>
                    <span className="mx-2 text-muted-foreground">|</span>
                    <span className="rounded bg-brand-mint px-2 py-0.5 text-foreground">
                      민트 배경 뱃지
                    </span>
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  저장 전이라 사이트 전체에는 아직 반영되지 않아요. 색을 너무
                  연하게 바꾸면 글자가 안 보일 수 있으니 위 미리보기로 꼭
                  확인하세요.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || uploading}>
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
              전체 기본값으로 되돌리기
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** 폼 상태(저장 전) 기준 로고 미리보기 — CuboLogo 는 저장된 설정을 읽으므로 별도 렌더 */
function LogoPreview({
  form,
  previewUrl,
}: {
  form: SiteBrandingSettings;
  previewUrl: string | null;
}) {
  const height = form.logo.heightPx;
  const url = previewUrl ?? form.logo.url ?? "/cubo-logo.png";

  if (form.logo.mode === "text") {
    return (
      <span
        className="font-heading font-extrabold leading-none text-brand-pink"
        style={{ fontSize: Math.round(height * 0.55) }}
      >
        {form.siteName}
      </span>
    );
  }
  if (form.logo.mode === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 관리자 미리보기 전용 (Storage 다운로드 URL / object URL)
      <img
        src={url}
        alt="로고 미리보기"
        className="object-contain"
        style={{ height, width: "auto" }}
      />
    );
  }
  return (
    <div
      className="bg-primary"
      style={{
        height,
        width: height * 2,
        WebkitMaskImage: `url(${url})`,
        maskImage: `url(${url})`,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
    />
  );
}
