import { getAdminToken, pbAdminRequest } from "@/lib/server/pb-admin";

export async function deleteThreadServer(
  threadId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await pbAdminRequest(
    auth.token,
    `/api/collections/support_threads/records/${threadId}`,
    { method: "DELETE" },
  );
  if (!res.ok) {
    return { ok: false, error: "cannot delete thread" };
  }
  return { ok: true };
}
