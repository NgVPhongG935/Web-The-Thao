import { PB_URL, getAdminToken, pbAdminRequest } from "@/lib/server/pb-admin";

export async function getUserIdFromAuthHeader(req: Request): Promise<string | null> {
  const user = await getCustomerUserFromAuthHeader(req);
  return user?.id ?? null;
}

export async function getCustomerUserFromAuthHeader(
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
      record?: { id?: string; email?: string };
    };
    const record = data.record;
    if (!record?.id) return null;
    return { id: record.id, email: String(record.email ?? "") };
  } catch {
    return null;
  }
}
