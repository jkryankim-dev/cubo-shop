"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/components/auth/auth-provider";
import { createBundle, deleteBundle, updateBundle } from "@/lib/bundles";
import { storage } from "@/lib/firebase";
import type { ShopBundle } from "@/types";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024; // Storage rules 와 동일 (2MB)

export function BundleForm({ bundle }: { bundle?: ShopBundle }) {
  const router = useRouter();
  const { user } = useAuth();
  const [name, setName] = useState(bundle?.name ?? "");
  const [description, setDescription] = useState(bundle?.description ?? "");
  const [priceText, setPriceText] = useState(
    bundle ? String(bundle.price) : "",
  );
  const [imageUrl, setImageUrl] = useState(bundle?.imageUrl ?? "");
  const [isPublic, setIsPublic] = useState(bundle?.isPublic ?? false);
  const [soldOut, setSoldOut] = useState(bundle?.soldOut ?? false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const localPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    };
  }, []);

  const price = Number(priceText);

  async function handleImageFile(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("PNG·JPEG·WebP 이미지 파일만 업로드할 수 있습니다.");
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      toast.error("이미지는 2MB 이하여야 합니다.");
      return;
    }
    if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    const objectUrl = URL.createObjectURL(file);
    localPreviewRef.current = objectUrl;
    setLocalPreview(objectUrl);

    setUploading(true);
    try {
      const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
      // storage.rules 의 shop-branding/{file} 은 하위 폴더를 덮지 않아 파일명 접두어로 구분
      const storageRef = ref(
        storage,
        `shop-branding/bundle-${Date.now()}.${ext}`,
      );
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setImageUrl(url);
      toast.success("사진을 업로드했습니다. 저장 버튼을 눌러야 반영됩니다.");
    } catch (err) {
      console.error("[bundle] 사진 업로드 실패:", err);
      toast.error(
        "업로드에 실패했습니다. 관리자로 로그인되어 있는지, 파일이 2MB 이하인지 확인해주세요.",
      );
      if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = null;
      setLocalPreview(null);
    } finally {
      setUploading(false);
    }
  }

  function handleRemoveImage() {
    if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    localPreviewRef.current = null;
    setLocalPreview(null);
    setImageUrl("");
  }

  async function handleSave() {
    if (!user) return;
    setSaving(true);
    try {
      const input = {
        name,
        description,
        price,
        imageUrl: imageUrl || undefined,
        isPublic,
        soldOut,
      };
      if (bundle) {
        await updateBundle(bundle.id, input);
        toast.success("저장되었습니다.");
      } else {
        await createBundle({ ...input, createdBy: user.uid });
        toast.success("번들이 생성되었습니다.");
      }
      router.push("/admin/bundles");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "저장 실패");
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!bundle) return;
    if (
      !window.confirm(
        `"${bundle.name}" 번들을 삭제할까요? 되돌릴 수 없습니다.`,
      )
    )
      return;
    try {
      await deleteBundle(bundle.id);
      toast.success("번들이 삭제되었습니다.");
      router.push("/admin/bundles");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "삭제 실패");
    }
  }

  const previewSrc = localPreview ?? (imageUrl || null);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link
        href="/admin/bundles"
        className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3" /> 번들 목록
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">
          {bundle ? bundle.name : "새 번들"}
        </h1>
        <div className="flex gap-2">
          {bundle && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="mr-1 size-4" /> 번들 삭제
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || uploading || !user}>
            {saving ? "저장 중…" : "저장"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">기본 정보</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>번들명</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 인기 피규어 5종 세트"
            />
          </div>
          <div className="space-y-1.5">
            <Label>설명</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="구성 등 고객에게 보여줄 설명"
            />
          </div>
          <div className="space-y-1.5">
            <Label>번들 가격 (원)</Label>
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>대표 사진</Label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="size-24 shrink-0 overflow-hidden rounded border bg-muted">
                {previewSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewSrc}
                    alt="번들 대표 사진 미리보기"
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="space-y-2">
                <Input
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  disabled={uploading}
                  onChange={(e) => {
                    handleImageFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  PNG·JPEG·WebP, 2MB 이하
                  {uploading ? " · 업로드 중…" : ""}
                </p>
                {previewSrc && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRemoveImage}
                    disabled={uploading}
                  >
                    사진 제거
                  </Button>
                )}
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            공개 (외부 노출)
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={soldOut}
              onChange={(e) => setSoldOut(e.target.checked)}
            />
            <span>
              품절로 표시
              <span className="block text-xs text-muted-foreground">
                진열은 되지만 주문은 막힙니다. 재고는 직접 확인해 켜고 꺼주세요.
              </span>
            </span>
          </label>
        </CardContent>
      </Card>
    </div>
  );
}
