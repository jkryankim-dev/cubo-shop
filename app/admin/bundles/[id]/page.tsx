"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { BundleForm } from "@/components/admin/bundle-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getBundle } from "@/lib/bundles";
import type { ShopBundle } from "@/types";

export default function EditBundlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [bundle, setBundle] = useState<ShopBundle | null>(null);

  useEffect(() => {
    let cancelled = false;
    getBundle(id)
      .then((b) => {
        if (cancelled) return;
        if (!b) {
          toast.error("번들을 찾을 수 없습니다.");
          router.replace("/admin/bundles");
          return;
        }
        setBundle({ ...b, id });
      })
      .catch((err) => {
        if (!cancelled)
          toast.error(err instanceof Error ? err.message : "로드 실패");
      });
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  if (!bundle) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-64 w-full" />
      </div>
    );
  }

  return <BundleForm bundle={bundle} />;
}
