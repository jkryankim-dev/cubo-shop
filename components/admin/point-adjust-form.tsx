"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth/auth-provider";
import { adminAdjustPointsAction } from "@/lib/actions/points";
import { formatPriceKRW } from "@/lib/format";
import { cn } from "@/lib/utils";

/** 적립금 지급·차감 폼. 금액은 항상 양수로 입력받고 차감이면 음수로 바꿔 보낸다. */
export function PointAdjustForm({
  uid,
  orderId,
  grantOnly = false,
  onDone,
}: {
  uid: string;
  /** 관련 주문 ID — 고정 첨부(숨김). 없으면 선택 입력란을 보여준다. */
  orderId?: string;
  /** true 면 지급만 가능 (주문 상세의 차액 지급용) */
  grantOnly?: boolean;
  /** 성공 시 새 잔액 전달 */
  onDone?: (balance: number) => void;
}) {
  const { user } = useAuth();
  const [mode, setMode] = useState<"grant" | "deduct">("grant");
  const [amountText, setAmountText] = useState("");
  const [reason, setReason] = useState("");
  const [orderIdText, setOrderIdText] = useState("");
  const [saving, setSaving] = useState(false);

  const amount = Number(amountText);
  const valid = Number.isInteger(amount) && amount > 0 && reason.trim() !== "";
  const label = mode === "grant" ? "지급" : "차감";

  async function handleSubmit() {
    if (!user || !valid) return;
    const signed = mode === "grant" ? amount : -amount;
    if (
      !window.confirm(`${formatPriceKRW(amount)} 을(를) ${label}할까요?`)
    )
      return;
    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const result = await adminAdjustPointsAction({
        idToken,
        uid,
        amount: signed,
        reason: reason.trim(),
        orderId: orderId ?? (orderIdText.trim() || undefined),
      });
      if (result.success) {
        toast.success(result.message);
        setAmountText("");
        setReason("");
        setOrderIdText("");
        if (result.data) onDone?.(result.data.balance);
      } else {
        toast.error(result.message);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "처리 실패");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      {!grantOnly && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("grant")}
            className={cn(
              "rounded-md border py-2 text-sm font-medium",
              mode === "grant"
                ? "border-brand-mint bg-brand-mint/30"
                : "text-muted-foreground",
            )}
          >
            지급 (+)
          </button>
          <button
            type="button"
            onClick={() => setMode("deduct")}
            className={cn(
              "rounded-md border py-2 text-sm font-medium",
              mode === "deduct"
                ? "border-destructive bg-destructive/10 text-destructive"
                : "text-muted-foreground",
            )}
          >
            차감 (−)
          </button>
        </div>
      )}
      <div className="space-y-1.5">
        <Label>{label} 금액 (원)</Label>
        <Input
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          placeholder="양수로 입력"
        />
      </div>
      <div className="space-y-1.5">
        <Label>사유 (필수)</Label>
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="예: 재고 부족 차액 환급"
        />
      </div>
      {orderId === undefined && (
        <div className="space-y-1.5">
          <Label>관련 주문 ID (선택)</Label>
          <Input
            value={orderIdText}
            onChange={(e) => setOrderIdText(e.target.value)}
          />
        </div>
      )}
      <Button
        onClick={handleSubmit}
        disabled={saving || !valid || !user}
        variant={mode === "deduct" ? "destructive" : "default"}
        className="w-full"
      >
        {saving ? "처리 중…" : `적립금 ${label}`}
      </Button>
    </div>
  );
}
