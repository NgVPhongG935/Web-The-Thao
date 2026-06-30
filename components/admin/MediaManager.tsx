"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createMediaFromUrl,
  deleteMediaAsset,
  loadMediaAssets,
  loadSiteSlots,
  saveSiteSlot,
  uploadMediaFile,
} from "@/lib/admin/media";
import { pbErrorMessage } from "@/lib/pocketbase";
import type { MediaAsset, SiteSlot } from "@/lib/media/types";
import { isHttpUrl } from "@/lib/media/resolve";
import { adminSelectSmClassName } from "@/lib/admin/select-styles";
import { cn } from "@/lib/utils";

const SLOT_GROUPS = [
  { label: "Hero carousel", prefix: "hero-" },
  { label: "Banner", prefix: "banner-" },
  { label: "Danh mục trang chủ", prefix: "category-" },
] as const;

function slotLabel(key: string) {
  if (key.startsWith("hero-")) return `Hero slide ${key.replace("hero-", "")}`;
  if (key.startsWith("category-")) return key.replace("category-", "").replaceAll("-", " ");
  if (key === "banner-euro") return "Banner Euro & World Cup";
  return key;
}

export function MediaPickerDialog({
  open,
  onClose,
  onSelect,
  multiple = true,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (urls: string[]) => void;
  multiple?: boolean;
}) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    loadMediaAssets()
      .then(setAssets)
      .catch((err) => toast.error(pbErrorMessage(err) ?? "Không tải thư viện"))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const toggle = (url: string) => {
    if (!url) return;
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else if (multiple) next.add(url);
      else {
        next.clear();
        next.add(url);
      }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl flex flex-col">
        <div className="border-b border-white/10 px-5 py-4 flex items-center justify-between">
          <h3 className="font-heading text-lg font-semibold text-zinc-50">Chọn từ thư viện</h3>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <p className="text-sm text-zinc-400 text-center py-12">Đang tải...</p>
          ) : assets.length === 0 ? (
            <p className="text-sm text-zinc-400 text-center py-12">Chưa có ảnh trong thư viện</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {assets.map((asset) => {
                const selected = picked.has(asset.url);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => toggle(asset.url)}
                    className={`relative aspect-square rounded-lg overflow-hidden ring-2 transition ${
                      selected ? "ring-amber-400" : "ring-transparent hover:ring-white/20"
                    }`}
                  >
                    {asset.url ? (
                      <Image src={asset.url} alt={asset.alt ?? asset.name} fill className="object-cover" unoptimized />
                    ) : (
                      <div className="absolute inset-0 bg-zinc-800" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="button"
            disabled={picked.size === 0}
            onClick={() => {
              onSelect([...picked]);
              onClose();
            }}
          >
            Chọn {picked.size > 0 ? `(${picked.size})` : ""}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function MediaManager() {
  const [view, setView] = useState<"library" | "slots">("library");
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [slots, setSlots] = useState<SiteSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [urlName, setUrlName] = useState("");
  const [urlValue, setUrlValue] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [draftSlots, setDraftSlots] = useState<Record<string, Partial<SiteSlot>>>({});

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [media, siteSlots] = await Promise.all([loadMediaAssets(), loadSiteSlots()]);
      setAssets(media);
      setSlots(siteSlots);
      setDraftSlots(
        Object.fromEntries(
          siteSlots.map((s) => [
            s.id,
            {
              title: s.title,
              subtitle: s.subtitle,
              eyebrow: s.eyebrow,
              ctaLabel: s.ctaLabel,
              href: s.href,
              mediaId: s.mediaId,
            },
          ]),
        ),
      );
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of files) {
        await uploadMediaFile(file, { name: file.name });
      }
      toast.success(`Đã upload ${files.length} ảnh`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload thất bại");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleAddUrl = async () => {
    const url = urlValue.trim();
    if (!isHttpUrl(url)) {
      toast.error("URL phải bắt đầu bằng http:// hoặc https://");
      return;
    }
    setBusy(true);
    try {
      await createMediaFromUrl(urlName.trim() || "Ảnh URL", url);
      toast.success("Đã thêm URL vào thư viện");
      setUrlName("");
      setUrlValue("");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lưu URL thất bại");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (asset: MediaAsset) => {
    if (!confirm(`Xóa "${asset.name}"?`)) return;
    setBusy(true);
    try {
      await deleteMediaAsset(asset.id);
      toast.success("Đã xóa ảnh");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xóa thất bại");
    } finally {
      setBusy(false);
    }
  };

  const updateDraft = (slotId: string, patch: Partial<SiteSlot>) => {
    setDraftSlots((prev) => ({ ...prev, [slotId]: { ...prev[slotId], ...patch } }));
  };

  const saveSlot = async (slot: SiteSlot) => {
    const draft = draftSlots[slot.id] ?? {};
    setBusy(true);
    try {
      await saveSiteSlot(slot.id, {
        mediaId: draft.mediaId ?? slot.mediaId ?? null,
        title: draft.title ?? slot.title,
        subtitle: draft.subtitle ?? slot.subtitle,
        eyebrow: draft.eyebrow ?? slot.eyebrow,
        ctaLabel: draft.ctaLabel ?? slot.ctaLabel,
        href: draft.href ?? slot.href,
      });
      toast.success(`Đã lưu ${slotLabel(slot.slotKey)}`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lưu slot thất bại");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] p-6 md:p-8">
        <Badge variant="outline" className="rounded-full border-white/10 px-3 text-zinc-300">
          Thư viện & Giao diện
        </Badge>
        <h1 className="mt-3 font-heading text-3xl font-semibold text-zinc-50">Quản lý hình ảnh</h1>
        <p className="mt-2 text-sm text-zinc-400 max-w-[62ch]">
          Upload ảnh lên PocketBase hoặc thêm URL ngoài. Gán cho hero, danh mục, banner.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={view === "library" ? "default" : "outline"} className="rounded-full" onClick={() => setView("library")}>
            Thư viện ({assets.length})
          </Button>
          <Button type="button" size="sm" variant={view === "slots" ? "default" : "outline"} className="rounded-full" onClick={() => setView("slots")}>
            Vùng hiển thị ({slots.length})
          </Button>
        </div>
      </section>

      {view === "library" && (
        <section className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 space-y-6">
          <div className="flex flex-wrap gap-3 items-end">
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void handleUpload(e.target.files)} />
            <Button type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
              Upload ảnh
            </Button>
            <div className="flex flex-wrap gap-2 flex-1 min-w-[240px]">
              <Input placeholder="Tên ảnh" value={urlName} onChange={(e) => setUrlName(e.target.value)} className="max-w-[160px]" />
              <Input placeholder="https://..." value={urlValue} onChange={(e) => setUrlValue(e.target.value)} className="flex-1 min-w-[200px]" />
              <Button type="button" variant="outline" disabled={busy} onClick={() => void handleAddUrl()}>
                Thêm URL
              </Button>
            </div>
          </div>
          {loading ? (
            <p className="text-sm text-zinc-400">Đang tải...</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {assets.map((asset) => (
                <div key={asset.id} className="group relative rounded-xl overflow-hidden border border-white/10 bg-zinc-900/50">
                  <div className="relative aspect-square">
                    {asset.url ? (
                      <Image src={asset.url} alt={asset.alt ?? asset.name} fill className="object-cover" unoptimized />
                    ) : (
                      <div className="absolute inset-0 bg-zinc-800" />
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium text-zinc-200 truncate">{asset.name}</p>
                  </div>
                  <Button type="button" size="sm" variant="destructive" className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition h-7 text-xs" disabled={busy} onClick={() => void handleDelete(asset)}>
                    Xóa
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {view === "slots" && (
        <section className="space-y-8">
          {SLOT_GROUPS.map((group) => {
            const groupSlots = slots.filter((s) => s.slotKey.startsWith(group.prefix));
            if (groupSlots.length === 0) return null;
            return (
              <div key={group.prefix} className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 space-y-4">
                <h2 className="font-heading text-lg font-semibold text-zinc-50">{group.label}</h2>
                {groupSlots.map((slot) => {
                  const draft = draftSlots[slot.id] ?? {};
                  const previewAsset = assets.find((a) => a.id === (draft.mediaId ?? slot.mediaId));
                  const previewUrl = previewAsset?.url ?? slot.imageUrl;
                  const isRich = group.prefix === "hero-" || group.prefix === "banner-";
                  return (
                    <div key={slot.id} className="grid gap-4 md:grid-cols-[120px_1fr] border-t border-white/8 pt-4 first:border-0 first:pt-0">
                      <div className="relative aspect-video md:aspect-square rounded-lg overflow-hidden bg-zinc-900 ring-1 ring-white/10">
                        {previewUrl ? <Image src={previewUrl} alt="" fill className="object-cover" unoptimized /> : null}
                      </div>
                      <div className="space-y-3">
                        <p className="text-sm font-medium text-zinc-200">{slotLabel(slot.slotKey)}</p>
                        <div className="flex flex-wrap gap-2 items-center">
                          <Label className="text-xs text-zinc-500">Ảnh</Label>
                          <select className={cn(adminSelectSmClassName, "rounded-lg")} value={draft.mediaId ?? slot.mediaId ?? ""} onChange={(e) => updateDraft(slot.id, { mediaId: e.target.value || undefined })}>
                            <option value="">— Chưa chọn —</option>
                            {assets.map((a) => (
                              <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                          </select>
                        </div>
                        {isRich ? (
                          <>
                            <Input placeholder="Eyebrow" value={draft.eyebrow ?? slot.eyebrow ?? ""} onChange={(e) => updateDraft(slot.id, { eyebrow: e.target.value })} />
                            <Input placeholder="Tiêu đề" value={draft.title ?? slot.title} onChange={(e) => updateDraft(slot.id, { title: e.target.value })} />
                            <Input placeholder="Mô tả" value={draft.subtitle ?? slot.subtitle ?? ""} onChange={(e) => updateDraft(slot.id, { subtitle: e.target.value })} />
                            <div className="grid grid-cols-2 gap-2">
                              <Input placeholder="CTA" value={draft.ctaLabel ?? slot.ctaLabel ?? ""} onChange={(e) => updateDraft(slot.id, { ctaLabel: e.target.value })} />
                              <Input placeholder="Link" value={draft.href ?? slot.href} onChange={(e) => updateDraft(slot.id, { href: e.target.value })} />
                            </div>
                          </>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <Input placeholder="Tên" value={draft.title ?? slot.title} onChange={(e) => updateDraft(slot.id, { title: e.target.value })} />
                            <Input placeholder="Link" value={draft.href ?? slot.href} onChange={(e) => updateDraft(slot.id, { href: e.target.value })} />
                          </div>
                        )}
                        <Button type="button" size="sm" disabled={busy} onClick={() => void saveSlot(slot)}>
                          Lưu slot
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
