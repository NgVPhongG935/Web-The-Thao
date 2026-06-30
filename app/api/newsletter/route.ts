import { NextResponse } from "next/server";
import { subscribeNewsletter } from "@/lib/server/newsletter";

export async function POST(req: Request) {
  let body: { email?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu không hợp lệ" },
      { status: 400 },
    );
  }

  const result = await subscribeNewsletter(String(body.email ?? ""));

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, message: "Success" });
}
