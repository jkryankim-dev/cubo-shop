import { cn } from "@/lib/utils";

/** 번들 대표 이미지 — 단일 imageUrl (없으면 "이미지 없음" 자리표시). */
export function BundleImage({
  url,
  alt,
  className,
}: {
  url?: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden bg-muted", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} className="h-full w-full object-contain" />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
          이미지 없음
        </div>
      )}
    </div>
  );
}
