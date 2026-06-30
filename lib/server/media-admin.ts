import { getAdminToken, PB_URL } from "@/lib/server/pb-admin";
import { resolveMediaRecordUrl, parseTags } from "@/lib/media/resolve";
import type { MediaAsset } from "@/lib/media/types";

function mapRecord(r: Record<string, unknown>): MediaAsset {
  const url = resolveMediaRecordUrl(r as Parameters<typeof resolveMediaRecordUrl>[0]) ?? "";
  const file = Array.isArray(r.file) ? r.file[0] : r.file;
  return {
    id: String(r.id),
    name: String(r.name ?? "Ảnh"),
    url,
    alt: String(r.alt ?? "").trim() || undefined,
    tags: parseTags(r.tags),
    hasFile: Boolean(file),
    externalUrl: String(r.external_url ?? "").trim() || undefined,
    createdAt: String(r.created ?? ""),
  };
}

export async function uploadMediaFileServer(
  file: File,
  meta: { name?: string; alt?: string; tags?: string[] },
): Promise<{ ok: true; asset: MediaAsset } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const form = new FormData();
  form.append("name", meta.name?.trim() || file.name || "Ảnh");
  if (meta.alt?.trim()) form.append("alt", meta.alt.trim());
  if (meta.tags?.length) form.append("tags", JSON.stringify(meta.tags));
  form.append("file", file);

  const res = await fetch(`${PB_URL}/api/collections/media/records`, {
    method: "POST",
    headers: { Authorization: auth.token },
    body: form,
    cache: "no-store",
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: data.message ?? `Upload thất bại HTTP ${res.status}` };
  }

  const record = (await res.json()) as Record<string, unknown>;
  return { ok: true, asset: mapRecord(record) };
}

export async function createMediaUrlServer(
  name: string,
  externalUrl: string,
  alt?: string,
): Promise<{ ok: true; asset: MediaAsset } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await fetch(`${PB_URL}/api/collections/media/records`, {
    method: "POST",
    headers: {
      Authorization: auth.token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: name.trim() || "Ảnh URL",
      external_url: externalUrl.trim(),
      alt: alt?.trim() ?? "",
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: data.message ?? `Lưu URL thất bại HTTP ${res.status}` };
  }

  const record = (await res.json()) as Record<string, unknown>;
  return { ok: true, asset: mapRecord(record) };
}

export async function deleteMediaServer(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await fetch(`${PB_URL}/api/collections/media/records/${id}`, {
    method: "DELETE",
    headers: { Authorization: auth.token },
    cache: "no-store",
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: data.message ?? `Xóa thất bại HTTP ${res.status}` };
  }
  return { ok: true };
}

export async function patchSiteSlotServer(
  id: string,
  patch: Record<string, unknown>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await fetch(`${PB_URL}/api/collections/site_slots/records/${id}`, {
    method: "PATCH",
    headers: {
      Authorization: auth.token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patch),
    cache: "no-store",
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: data.message ?? `Cập nhật slot thất bại HTTP ${res.status}` };
  }
  return { ok: true };
}
