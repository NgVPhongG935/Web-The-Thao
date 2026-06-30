import { PB_URL } from "@/lib/server/pb-admin";

export async function getAdminUserFromAuthHeader(
  req: Request,
): Promise<{ id: string; email: string } | null> {
  const header = req.headers.get("Authorization");
  if (!header) return null;
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  try {
    const res = await fetch(`${PB_URL}/api/collections/users/auth-refresh`, {
      method: "POST",
      headers: { Authorization: token },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      record?: { id?: string; role?: string; email?: string };
    };
    const record = data.record;
    if (!record?.id || record.role !== "admin") return null;
    return { id: record.id, email: String(record.email ?? "") };
  } catch {
    return null;
  }
}
