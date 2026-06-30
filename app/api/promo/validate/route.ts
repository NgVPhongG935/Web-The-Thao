import { NextResponse } from "next/server";
import { getCustomerUserFromAuthHeader } from "@/lib/server/support-auth";
import { validatePromoCodeServer } from "@/lib/server/promo";

export async function POST(req: Request) {
  const user = await getCustomerUserFromAuthHeader(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Vui lòng đăng nhập" }, { status: 401 });
  }

  let body: { code?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const result = await validatePromoCodeServer({
    code: String(body.code ?? ""),
    userId: user.id,
    email: user.email,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    promoId: result.promoId,
    code: result.code,
    percent: result.percent,
  });
}
