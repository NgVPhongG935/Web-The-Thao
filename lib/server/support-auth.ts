import { PB_URL, getAdminToken, pbAdminRequest } from "@/lib/server/pb-admin";

export async function getUserIdFromAuthHeader(req: Request): Promise<string | null> {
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
    const data = (await res.json()) as { record?: { id?: string } };
    return data.record?.id ?? null;
  } catch {
    return null;
  }
}
