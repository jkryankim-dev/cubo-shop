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
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/components/auth/auth-provider";
import { revalidateSiteContentAction } from "@/lib/actions/site-content";
import {
  DEFAULT_SITE_CONTENT,
  getSiteContent,
  upsertSiteContent,
} from "@/lib/site-content";
import type { SiteFaqSettings } from "@/types";

// ---------------------------------------------------------------------
// 화면 전용 항목 — id 는 이동·삭제 시 입력이 섞이지 않게 쓰는 임시 값.
// 저장 값에는 포함하지 않는다(서버에는 q·a 만 전송).
// ---------------------------------------------------------------------

interface FaqItemForm {
  id: string;
  q: string;
  a: string;
}

let idSeq = 0;
function nextId(): string {
  idSeq += 1;
  return `f${idSeq}`;
}

function toFormItems(items: SiteFaqSettings["items"]): FaqItemForm[] {
  return items.map((it) => ({ id: nextId(), q: it.q, a: it.a }));
}

// 답변 글자 수 상한 — lib/site-content.ts 의 저장 검증(FAQ_ANSWER_MAX)과
// 같은 값. 화면에는 카운터만 표시하고, 상한 초과는 저장 시 서버가 막는다.
const FAQ_ANSWER_MAX = 2000;
const FAQ_ANSWER_WARN_FROM = 1800;

function answerCountClass(len: number): string {
  if (len > FAQ_ANSWER_MAX) return "text-xs text-destructive";
  if (len >= FAQ_ANSWER_WARN_FROM) return "text-xs text-amber-600";
  return "text-xs text-muted-foreground";
}

export default function AdminFaqSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<FaqItemForm[]>([]);
  // 삭제 2단계 — "삭제" 누른 항목의 임시 id (한 번에 하나만 확인 상태).
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const faq = await getSiteContent("faq");
        if (cancelled) return;
        setItems(toFormItems(faq.items));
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

  function updateItem(
    id: string,
    patch: Partial<Pick<FaqItemForm, "q" | "a">>,
  ) {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    );
  }
  function addItem() {
    setItems((prev) => [...prev, { id: nextId(), q: "", a: "" }]);
  }
  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setConfirmDeleteId(null);
  }
  function moveItem(index: number, dir: -1 | 1) {
    setItems((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleResetToDefaults() {
    setItems(toFormItems(DEFAULT_SITE_CONTENT.faq.items));
    setConfirmDeleteId(null);
    toast.info("기본 문구로 채웠습니다. 저장 버튼을 눌러야 반영됩니다.");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    // 빈 질문·빈 답변이 있으면 저장하지 않고, 그 항목으로 스크롤해 알린다.
    const emptyIdx = items.findIndex((it) => !it.q.trim() || !it.a.trim());
    if (emptyIdx !== -1) {
      const target = items[emptyIdx];
      const emptyQuestion = !target.q.trim();
      toast.error(
        `${emptyIdx + 1}번 항목의 ${emptyQuestion ? "질문" : "답변"}을 입력해주세요.`,
      );
      document
        .getElementById(`faq-item-${target.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      document
        .getElementById(`faq-${emptyQuestion ? "q" : "a"}-${target.id}`)
        ?.focus();
      return;
    }

    setSaving(true);
    try {
      await upsertSiteContent(
        "faq",
        { items: items.map((it) => ({ q: it.q, a: it.a })) },
        user.uid,
      );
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
          ? "자주 묻는 질문이 저장되었습니다."
          : "자주 묻는 질문이 저장되었습니다. 화면 반영까지 최대 5분 걸릴 수 있습니다.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">자주 묻는 질문</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            쇼핑몰의 &apos;자주 묻는 질문&apos; 페이지에 그대로 나옵니다.
            배송·결제 기준을 바꿨다면 여기 답변도 함께 고쳐 주세요. 저장하면
            고객 화면에 바로 반영됩니다(최대 5분).
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/faq" target="_blank">
            <ExternalLink className="mr-1.5 size-4" />
            질문 페이지에서 보기
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">질문 목록</CardTitle>
              <p className="text-xs text-muted-foreground">
                답변의 줄바꿈(Enter) 은 고객 화면에 그대로 표시됩니다. 위·아래
                버튼으로 순서를 바꿀 수 있고, 저장 버튼을 눌러야 반영됩니다.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  등록된 질문이 없습니다. 항목 추가 버튼을 눌러 새 질문을
                  넣어주세요. 모두 삭제한 채로 저장하면 고객 화면에는 문의 안내만
                  표시됩니다.
                </p>
              )}
              {items.map((it, idx) => {
                const confirming = confirmDeleteId === it.id;
                return (
                  <div
                    key={it.id}
                    id={`faq-item-${it.id}`}
                    className="space-y-3 rounded-md border border-border p-3"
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
                          onClick={() => moveItem(idx, -1)}
                        >
                          <ArrowUp className="mr-1 size-3.5" />
                          위로
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                        >
                          <ArrowDown className="mr-1 size-3.5" />
                          아래로
                        </Button>
                        {confirming ? (
                          <>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => removeItem(it.id)}
                            >
                              정말 삭제
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              취소
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(it.id)}
                          >
                            <Trash2 className="mr-1 size-3.5" />
                            삭제
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`faq-q-${it.id}`}>질문 *</Label>
                      <Input
                        id={`faq-q-${it.id}`}
                        value={it.q}
                        onChange={(e) =>
                          updateItem(it.id, { q: e.target.value })
                        }
                        placeholder="예: 배송은 얼마나 걸리나요?"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`faq-a-${it.id}`}>답변 *</Label>
                      <Textarea
                        id={`faq-a-${it.id}`}
                        value={it.a}
                        onChange={(e) =>
                          updateItem(it.id, { a: e.target.value })
                        }
                        rows={4}
                        placeholder="예: 평일 오후 2시 이전 입금 확인 건은 당일 출고를 원칙으로 합니다."
                      />
                      <p className={answerCountClass(it.a.length)}>
                        글자 수 {it.a.length} / {FAQ_ANSWER_MAX}
                      </p>
                    </div>
                  </div>
                );
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addItem}
              >
                <Plus className="mr-1 size-3.5" />
                항목 추가
              </Button>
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
