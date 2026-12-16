"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PointAdjustForm } from "@/components/admin/point-adjust-form";
import { listAllCustomers } from "@/lib/admin";
import { formatPriceKRW } from "@/lib/format";
import { getPointBalance, listPointLogs } from "@/lib/points";
import type { ShopCustomer, ShopPointLog, ShopPointLogType } from "@/types";

const TYPE_LABEL: Record<ShopPointLogType, string> = {
  grant: "지급",
  deduct: "차감",
  use: "주문 사용",
  restore: "주문 취소 복원",
};

function formatSigned(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${formatPriceKRW(Math.abs(n))}`;
}

export default function AdminPointsPage() {
  const [customers, setCustomers] = useState<ShopCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<ShopCustomer | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [logs, setLogs] = useState<ShopPointLog[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listAllCustomers()
      .then((list) => {
        if (!cancelled) setCustomers(list);
      })
      .catch((err) => {
        if (!cancelled)
          toast.error(err instanceof Error ? err.message : "로드 실패");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadDetail(uid: string) {
    setDetailLoading(true);
    try {
      const [b, l] = await Promise.all([getPointBalance(uid), listPointLogs(uid)]);
      setBalance(b);
      setLogs(l);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "적립금 조회 실패");
    } finally {
      setDetailLoading(false);
    }
  }

  function handleSelect(c: ShopCustomer) {
    setSelected(c);
    setBalance(null);
    setLogs([]);
    loadDetail(c.uid);
  }

  const q = filter.trim();
  const filtered = q
    ? customers.filter(
        (c) =>
          c.name?.includes(q) ||
          c.loginId?.includes(q) ||
          c.email?.includes(q) ||
          c.phone?.includes(q),
      )
    : customers;
  const shown = [...filtered]
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "ko"))
    .slice(0, 30);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">적립금 관리</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        회원을 선택해 적립금을 지급·차감하고 내역을 확인하세요.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <CardHeader className="space-y-3">
            <CardTitle className="text-base">회원 선택</CardTitle>
            <Input
              type="search"
              placeholder="이름/아이디/이메일/전화 검색"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <Skeleton className="m-4 h-24" />
            ) : shown.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                일치하는 회원이 없습니다.
              </p>
            ) : (
              <ul className="max-h-[480px] divide-y overflow-y-auto">
                {shown.map((c) => (
                  <li key={c.uid}>
                    <button
                      type="button"
                      onClick={() => handleSelect(c)}
                      className={`w-full px-4 py-2 text-left text-sm transition-colors hover:bg-muted/40 ${
                        selected?.uid === c.uid ? "bg-brand-mint/20" : ""
                      }`}
                    >
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.loginId}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {!selected ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              왼쪽에서 회원을 선택해주세요.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card>
              <CardContent className="space-y-1 p-5">
                <p className="text-sm font-medium">
                  {selected.name}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({selected.loginId})
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">현재 적립금</p>
                <p className="text-2xl font-bold text-brand-pink">
                  {balance === null ? "…" : formatPriceKRW(balance)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">지급 / 차감</CardTitle>
              </CardHeader>
              <CardContent>
                <PointAdjustForm
                  key={selected.uid}
                  uid={selected.uid}
                  onDone={() => loadDetail(selected.uid)}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">내역</CardTitle>
              </CardHeader>
              <CardContent>
                {detailLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : logs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    내역이 없습니다.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b text-left text-xs text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">일시</th>
                          <th className="py-2 pr-3">구분</th>
                          <th className="py-2 pr-3 text-right">금액</th>
                          <th className="py-2 pr-3 text-right">잔액</th>
                          <th className="py-2 pr-3">사유</th>
                          <th className="py-2 pr-3">주문 ID</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {logs.map((l) => (
                          <tr key={l.id}>
                            <td className="whitespace-nowrap py-2 pr-3 text-xs text-muted-foreground">
                              {l.createdAt
                                ? l.createdAt
                                    .toDate()
                                    .toLocaleString("ko-KR")
                                : "—"}
                            </td>
                            <td className="whitespace-nowrap py-2 pr-3">
                              {TYPE_LABEL[l.type]}
                            </td>
                            <td
                              className={`whitespace-nowrap py-2 pr-3 text-right font-medium ${
                                l.amount < 0 ? "text-destructive" : ""
                              }`}
                            >
                              {formatSigned(l.amount)}
                            </td>
                            <td className="whitespace-nowrap py-2 pr-3 text-right">
                              {formatPriceKRW(l.balanceAfter)}
                            </td>
                            <td className="py-2 pr-3 text-xs">
                              {l.reason ?? "—"}
                            </td>
                            <td className="py-2 pr-3 text-xs text-muted-foreground">
                              {l.orderId ? l.orderId.slice(0, 12) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
