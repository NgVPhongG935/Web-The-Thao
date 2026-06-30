const PB_BASE = (
  process.env.NEXT_PUBLIC_POCKETBASE_URL ?? "http://127.0.0.1:8080"
).replace(/\/$/, "");

export function isHttpUrl(value: string): boolean {
  return value.startsWith("http://") || value.startsWith("https://");
}

/** Resolve public URL từ record media (file PB hoặc external_url) */
export function resolveMediaRecordUrl(
  record: {
    id?: string;
    file?: string | string[];
    external_url?: unknown;
    collectionId?: string;
  } | null | undefined,
): string | null {
  if (!record) return null;
  const external = String(record.external_url ?? "").trim();
  if (external && isHttpUrl(external)) return external;

  const file = Array.isArray(record.file) ? record.file[0] : record.file;
  if (!file || !record.id) return null;

  const collection = record.collectionId ?? "media";
  return `${PB_BASE}/api/files/${collection}/${record.id}/${file}`;
}

export function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map((t) => String(t).trim()).filter(Boolean);
      }
    } catch {
      // ignore
    }
  }
  return [];
}
