"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MediaPickerDialog } from "@/components/admin/MediaManager";
import { loadMediaAssets, uploadMediaFile } from "@/lib/admin/media";
import { adminSelectMdClassName } from "@/lib/admin/select-styles";
import { pbErrorMessage } from "@/lib/pocketbase";
import type { MediaAsset } from "@/lib/media/types";
import { cn } from "@/lib/utils";

interface ProductImageEditorProps {
  images: string[];
  onChange: (images: string[]) => void;
  /** Tiền tố tên file khi upload (vd. tên sản phẩm) */
  uploadPrefix?: string;
}

function findAssetByUrl(assets: MediaAsset[], url: string) {
  return assets.find((a) => a.url === url);
}

export function ProductImageEditor({ images, onChange, uploadPrefix }: ProductImageEditorProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoadingAssets(true);
    loadMediaAssets()
      .then(setAssets)
      .catch((err) => toast.error(pbErrorMessage(err) ?? "Không tải thư viện"))
      .finally(() => setLoadingAssets(false));
  }, []);

  const addUrls = (urls: string[]) => {
    const merged = [...images];
    for (const url of urls) {
      if (url && !merged.includes(url)) merged.push(url);
    }
    onChange(merged);
  };

  const addUrl = () => {
    const url = urlInput.trim();
    if (!/^https?:\/\//i.test(url)) {
      toast.error("URL phải bắt đầu bằng http:// hoặc https://");
      return;
    }
    addUrls([url]);
    setUrlInput("");
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const asset = await uploadMediaFile(file, {
          name: uploadPrefix ? `${uploadPrefix} — ${file.name}` : file.name,
        });
        urls.push(asset.url);
      }
      addUrls(urls);
      const fresh = await loadMediaAssets();
      setAssets(fresh);
      toast.success(`Đã upload ${files.length} ảnh`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload thất bại");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const replaceAt = (index: number, url: string) => {
    if (!url) return;
    const next = [...images];
    next[index] = url;
    onChange(next);
  };

  const removeAt = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleUpload(e.target.files)}
        />
        <Button
          type="button"
          size="sm"
          disabled={busy}
          className="rounded-full"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-4 w-4 mr-1.5" />
          Upload ảnh
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          className="rounded-full border-white/10"
          onClick={() => setPickerOpen(true)}
        >
          Chọn từ thư viện
        </Button>
        {loadingAssets && (
          <span className="text-xs text-zinc-500">Đang tải thư viện…</span>
        )}
      </div>

      <div className="flex gap-2">
        <Input
          className="border-white/10 bg-white/[0.03]"
          placeholder="https://images.unsplash.com/..."
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addUrl();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="shrink-0 rounded-full border-white/10"
          disabled={busy}
          onClick={addUrl}
        >
          Thêm URL
        </Button>
      </div>

      {images.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-zinc-500">
          Chưa có ảnh. Upload, chọn từ thư viện hoặc dán URL.
        </p>
      ) : (
        <div className="space-y-3">
          {images.map((url, index) => {
            const linked = findAssetByUrl(assets, url);
            return (
              <div
                key={`${url}-${index}`}
                className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 md:grid-cols-[88px_1fr_auto]"
              >
                <div className="relative aspect-square w-[88px] overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/10">
                  <Image src={url} alt="" fill className="object-cover object-top" unoptimized />
                  {index === 0 && (
                    <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                      Ảnh chính
                    </span>
                  )}
                </div>

                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label className="text-xs text-zinc-500 shrink-0">Ảnh</Label>
                    <select
                      className={cn(adminSelectMdClassName, "h-9 min-w-0 flex-1 rounded-lg")}
                      value={linked?.id ?? ""}
                      onChange={(e) => {
                        const asset = assets.find((a) => a.id === e.target.value);
                        if (asset?.url) replaceAt(index, asset.url);
                      }}
                    >
                      <option value="">{linked ? "— URL tùy chỉnh —" : "— Chọn từ thư viện —"}</option>
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="truncate text-xs text-zinc-500" title={url}>
                    {url}
                  </p>
                </div>

                <div className="flex items-start gap-1 md:flex-col">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="rounded-full"
                    disabled={index === 0}
                    title="Đưa lên"
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="rounded-full"
                    disabled={index === images.length - 1}
                    title="Đưa xuống"
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="rounded-full hover:bg-red-500/10 hover:text-red-400"
                    title="Xóa"
                    onClick={() => removeAt(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MediaPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(urls) => {
          addUrls(urls);
          void loadMediaAssets().then(setAssets);
        }}
      />
    </div>
  );
}
