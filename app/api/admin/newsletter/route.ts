import { NextResponse } from "next/server";
import { getAdminUserFromAuthHeader } from "@/lib/server/admin-auth";
import { sendDiscountToSubscriber } from "@/lib/server/newsletter";

export async function POST(req: Request) {
  const admin = await getAdminUserFromAuthHeader(req);
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { action?: string; subscriberId?: string; percent?: number };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  if (body.action !== "send_discount") {
    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  }

  const subscriberId = body.subscriberId?.trim();
  if (!subscriberId) {
    return NextResponse.json({ ok: false, error: "Thiếu subscriberId" }, { status: 400 });
  }

  const result = await sendDiscountToSubscriber({
    subscriberId,
    percent: Number(body.percent),
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    email: result.email,
    code: result.code,
    percent: result.percent,
    emailSent: result.emailSent,
    emailNote: result.emailNote,
  });
}
