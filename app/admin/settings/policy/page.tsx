"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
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
import { useAuth } from "@/components/auth/auth-provider";
import { revalidateSiteContentAction } from "@/lib/actions/site-content";
import {
  DEFAULT_SITE_CONTENT,
  getSiteContent,
  upsertSiteContent,
} from "@/lib/site-content";
import type { SitePolicySettings } from "@/types";

/** 목록 항목 정리 — 앞뒤 공백 제거 후 빈 줄 삭제 (저장되는 값을 폼에도 반영). */
function cleanList(items: string[]): string[] {
  return items.map((it) => it.trim()).filter((it) => it !== "");
}

/** 한 줄 목록 편집기 — 항목 추가·삭제·위/아래 이동을 버튼으로 조작. */
function ListEditor({
  id,
  items,
  onItems,
}: {
  /** 입력칸 id 접두어 — 항목별 `${id}-${idx}` 로 Label 과 연결 */
  id: string;
  items: string[];
  onItems: (items: string[]) => void;
}) {
  function update(idx: number, value: string) {
    onItems(items.map((it, i) => (i === idx ? value : it)));
  }
  function add() {
    onItems([...items, ""]);
  }
  function remove(idx: number) {
    onItems(items.filter((_, i) => i !== idx));
  }
  function move(idx: number, dir: -1 | 1) {
    const next = idx + dir;
    if (next < 0 || next >= items.length) return;
    const copied = [...items];
    [copied[idx], copied[next]] = [copied[next], copied[idx]];
    onItems(copied);
  }

  return (
    <div className="space-y-3">
      {items.map((it, idx) => (
        <div key={idx} className="space-y-2 rounded-md border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor={`${id}-${idx}`}
              className="text-xs font-semibold text-muted-foreground"
            >
              항목 {idx + 1}
            </Label>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                aria-label="위로 이동"
              >
                <ArrowUp className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={idx === items.length - 1}
                onClick={() => move(idx, 1)}
                aria-label="아래로 이동"
              >
                <ArrowDown className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => remove(idx)}
                aria-label="삭제"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
          <Input
            id={`${id}-${idx}`}
            value={it}
            onChange={(e) => update(idx, e.target.value)}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= 100}
        onClick={add}
      >
        <Plus className="mr-1 size-3.5" />
        항목 추가
      </Button>
    </div>
  );
}

export default function AdminPolicySettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SitePolicySettings>(
    DEFAULT_SITE_CONTENT.policy,
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const settings = await getSiteContent("policy");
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

  function patchPolicy(patch: Partial<SitePolicySettings>) {
    setForm((f) => ({ ...f, ...patch }));
  }

  function handleResetToDefaults() {
    if (
      !window.confirm(
        "모든 항목을 기본 문구로 되돌립니다.\n확인을 눌러도 아직 저장되지 않으며, 저장 버튼을 따로 눌러야 반영됩니다.",
      )
    )
      return;
    setForm(structuredClone(DEFAULT_SITE_CONTENT.policy));
    toast.info("기본 문구로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      // 빈 항목·앞뒤 공백 정리 — 저장되는 값을 폼에도 그대로 반영
      const clean: SitePolicySettings = {
        shippingCardTitle: form.shippingCardTitle.trim(),
        sameDayShippingNotice: form.sameDayShippingNotice.trim(),
        shipping: cleanList(form.shipping),
        exchange: cleanList(form.exchange),
        refund: cleanList(form.refund),
      };
      await upsertSiteContent("policy", clean, user.uid);
      setForm(clean);
      // 저장은 이미 끝났으므로, 화면 갱신 실패는 안내만 하고 저장을 되돌리지 않는다.
      let revalidated = false;
      try {
        const result = await revalidateSiteContentAction(
          await user.getIdToken(),
        );
        revalidated = result.success;
      } catch {
        revalidated = false;
      }
      toast.success(
        revalidated
          ? "배송·교환·환불 안내가 저장되었습니다."
          : "배송·교환·환불 안내가 저장되었습니다. 화면 반영까지 최대 5분 걸릴 수 있습니다.",
      );
    } catch (err) {
      // upsertSiteContent 검증 오류의 한국어 메시지를 그대로 안내
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            배송·교환·환불 안내
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            고객 화면 곳곳에 보이는 배송·교환·환불 안내 문구를 직접 수정합니다.
            저장하면 고객 화면에 바로 반영됩니다(최대 5분).
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/products" target="_blank">
            <ExternalLink className="mr-1.5 size-4" />
            고객 화면에서 보기
          </Link>
        </Button>
      </div>

      <div className="mt-4 rounded-md border border-brand-pink/40 bg-brand-pink/5 p-3 text-xs text-foreground/80">
        여기서 바꾼 문구는{" "}
        <Link
          href="/admin/settings/legal"
          className="font-medium text-brand-pink hover:underline"
        >
          이용약관
        </Link>
        ·
        <Link
          href="/admin/settings/faq"
          className="font-medium text-brand-pink hover:underline"
        >
          자주 묻는 질문
        </Link>
        ·알림톡에는 자동으로 반영되지 않습니다. 당일 출고 기준 등을 바꾸면
        그쪽도 함께 고쳐 주세요.
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          {/* ---------- 상품·번들 상세 배송 카드 ---------- */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">
                상품·번들 상세 배송 카드
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                상품 상세·번들 상세 화면의 초록 배송 카드(트럭 아이콘) 문구입니다.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="shipping-card-title">배송 카드 제목</Label>
                <Input
                  id="shipping-card-title"
                  value={form.shippingCardTitle}
                  onChange={(e) =>
                    patchPolicy({ shippingCardTitle: e.target.value })
                  }
                  placeholder="예: 전국 빠른 택배 배송"
                />
                <p className="text-xs text-muted-foreground">
                  상품 상세, 번들 상세 화면의 배송 카드 제목에 나옵니다.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="same-day-shipping-notice">
                  당일 출고 안내 문구
                </Label>
                <Input
                  id="same-day-shipping-notice"
                  value={form.sameDayShippingNotice}
                  onChange={(e) =>
                    patchPolicy({ sameDayShippingNotice: e.target.value })
                  }
                  placeholder="예: 평일 오후 2시 이전 입금 확인 건은 당일 출고를 원칙으로 합니다."
                />
                <p className="text-xs text-muted-foreground">
                  상품·번들 상세 배송 카드, 결제 화면, 주문 완료 화면에 나옵니다.
                  비워 두면 이 줄이 숨겨집니다.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* ---------- 상품 상세 하단 안내 3종 ---------- */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">배송 안내 항목</CardTitle>
              <p className="text-xs text-muted-foreground">
                상품 상세 화면 맨 아래 &quot;배송 안내&quot; 카드에 한 줄씩
                나옵니다. 항목을 모두 지우면 고객 화면에서 이 카드가 숨겨집니다.
              </p>
            </CardHeader>
            <CardContent>
              <ListEditor
                id="shipping-items"
                items={form.shipping}
                onItems={(items) => patchPolicy({ shipping: items })}
              />
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">교환 안내 항목</CardTitle>
              <p className="text-xs text-muted-foreground">
                상품 상세 화면 맨 아래 &quot;교환 안내&quot; 카드에 한 줄씩
                나옵니다. 항목을 모두 지우면 숨겨집니다.
              </p>
            </CardHeader>
            <CardContent>
              <ListEditor
                id="exchange-items"
                items={form.exchange}
                onItems={(items) => patchPolicy({ exchange: items })}
              />
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">환불 안내 항목</CardTitle>
              <p className="text-xs text-muted-foreground">
                상품 상세 화면 맨 아래 &quot;환불 안내&quot; 카드에 한 줄씩
                나옵니다. 항목을 모두 지우면 숨겨집니다.
              </p>
            </CardHeader>
            <CardContent>
              <ListEditor
                id="refund-items"
                items={form.refund}
                onItems={(items) => patchPolicy({ refund: items })}
              />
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
