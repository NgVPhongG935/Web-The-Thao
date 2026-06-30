const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL ?? "http://127.0.0.1:8080";

export async function getAdminToken(): Promise<
  { ok: true; token: string } | { ok: false; error: string }
> {
  const identity =
    process.env.POCKETBASE_ADMIN_EMAIL ??
    process.env.POCKETBASE_SUPERUSER_EMAIL;
  const password =
    process.env.POCKETBASE_ADMIN_PASSWORD ??
    process.env.POCKETBASE_SUPERUSER_PASSWORD;
  if (!identity || !password) {
    return {
      ok: false,
      error:
        "Thiếu POCKETBASE_ADMIN_EMAIL / POCKETBASE_ADMIN_PASSWORD trong .env.local",
    };
  }

  const res = await fetch(
    `${PB_URL}/api/collections/_superusers/auth-with-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identity, password }),
      cache: "no-store",
    },
  );
  if (!res.ok) {
    return {
      ok: false,
      error: "Không đăng nhập được Superuser PocketBase",
    };
  }
  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    return { ok: false, error: "PocketBase không trả token đăng nhập" };
  }
  return { ok: true, token: data.token };
}

export async function pbAdminRequest(
  token: string,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return fetch(`${PB_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
}

export { PB_URL };
