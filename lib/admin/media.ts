import pb from "@/lib/pocketbase";
import {
  fetchMediaLibrary,
  fetchSiteSlots,
  mapMediaRecord,
  mapSiteSlot,
} from "@/lib/site-content";
import type { MediaAsset, SiteSlot } from "@/lib/media/types";
import type { RecordModel } from "pocketbase";

export async function loadMediaAssets(): Promise<MediaAsset[]> {
  return fetchMediaLibrary();
}

export async function loadSiteSlots(): Promise<SiteSlot[]> {
  return fetchSiteSlots();
}

export async function saveSiteSlot(
  slotId: string,
  patch: {
    mediaId?: string | null;
    fallbackUrl?: string;
    title?: string;
    subtitle?: string;
    eyebrow?: string;
    ctaLabel?: string;
    href?: string;
    enabled?: boolean;
    sortOrder?: number;
  },
): Promise<SiteSlot> {
  const payload: Record<string, unknown> = {};
  if (patch.mediaId !== undefined) payload.media_id = patch.mediaId || "";
  if (patch.fallbackUrl !== undefined) payload.fallback_url = patch.fallbackUrl;
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.subtitle !== undefined) payload.subtitle = patch.subtitle;
  if (patch.eyebrow !== undefined) payload.eyebrow = patch.eyebrow;
  if (patch.ctaLabel !== undefined) payload.cta_label = patch.ctaLabel;
  if (patch.href !== undefined) payload.href = patch.href;
  if (patch.enabled !== undefined) payload.enabled = patch.enabled;
  if (patch.sortOrder !== undefined) payload.sort_order = patch.sortOrder;

  const res = await fetch("/api/admin/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "patch_slot", slotId, patch: payload }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error ?? "Không lưu được slot");
  }

  const updated = await pb.collection("site_slots").getOne(slotId, { expand: "media_id" });
  return mapSiteSlot(updated as RecordModel);
}

export async function uploadMediaFile(
  file: File,
  meta?: { name?: string; alt?: string },
): Promise<MediaAsset> {
  const form = new FormData();
  form.append("action", "upload");
  form.append("file", file);
  if (meta?.name) form.append("name", meta.name);
  if (meta?.alt) form.append("alt", meta.alt);

  const res = await fetch("/api/admin/media", { method: "POST", body: form });
  const data = (await res.json()) as { ok: boolean; asset?: MediaAsset; error?: string };
  if (!res.ok || !data.ok || !data.asset) {
    throw new Error(data.error ?? "Upload thất bại");
  }
  return data.asset;
}

export async function createMediaFromUrl(
  name: string,
  externalUrl: string,
  alt?: string,
): Promise<MediaAsset> {
  const res = await fetch("/api/admin/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "create_url", name, externalUrl, alt }),
  });
  const data = (await res.json()) as { ok: boolean; asset?: MediaAsset; error?: string };
  if (!res.ok || !data.ok || !data.asset) {
    throw new Error(data.error ?? "Lưu URL thất bại");
  }
  return data.asset;
}

export async function deleteMediaAsset(id: string): Promise<void> {
  const res = await fetch("/api/admin/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete", id }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error ?? "Xóa ảnh thất bại");
  }
}

export { mapMediaRecord };
