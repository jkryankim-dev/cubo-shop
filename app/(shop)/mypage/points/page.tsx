"use client";

import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth/auth-provider";
import { formatPriceKRW } from "@/lib/format";
import { getPointBalance, listPointLogs } from "@/lib/points";
import type { ShopPointLog } from "@/types";

const TYPE_LABEL: Record<ShopPointLog["type"], string> = {
  grant: "지급",
  deduct: "차감",
  use: "주문 사용",
  restore: "주문 취소 복원",
};

export default function PointsPage() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(0);
  const [logs, setLogs] = useState<ShopPointLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([getPointBalance(user.uid), listPointLogs(user.uid)])
      .then(([b, l]) => {
        if (cancelled) return;
        setBalance(b);
        setLogs(l);
      })
      .catch((err) => console.error("[points]", err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>적립금</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <p className="text-sm text-muted-foreground">
              현재 잔액{" "}
              <span className="ml-1 text-2xl font-bold text-brand-pink">
                {formatPriceKRW(balance)}
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">적립금 내역</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-24 w-full" />
          ) : logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              적립금 내역이 없습니다.
            </p>
          ) : (
            <ul className="divide-y text-sm">
              {logs.map((l, i) => (
                <li
                  key={l.id ?? i}
                  className="flex flex-wrap items-start justify-between gap-2 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{TYPE_LABEL[l.type]}</p>
                    {l.reason && (
                      <p className="text-xs text-muted-foreground">
                        {l.reason}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {l.createdAt
                        ? new Date(l.createdAt.toMillis()).toLocaleString(
                            "ko-KR",
                          )
                        : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={
                        l.amount >= 0
                          ? "font-semibold text-brand-pink"
                          : "font-semibold text-destructive"
                      }
                    >
                      {l.amount >= 0 ? "+" : "−"}
                      {formatPriceKRW(Math.abs(l.amount))}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      잔액 {formatPriceKRW(l.balanceAfter)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
