import { NextResponse } from "next/server";
import { getAdminUserFromAuthHeader } from "@/lib/server/admin-auth";
import { redeemPromoCodeServer } from "@/lib/server/promo";

export async function POST(req: Request) {
  const user = await getAdminUserFromAuthHeader(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { promoId?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const promoId = body.promoId?.trim();
  if (!promoId) {
    return NextResponse.json({ ok: false, error: "missing promoId" }, { status: 400 });
  }

  const result = await redeemPromoCodeServer(promoId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 503 });
  }

  return NextResponse.json({ ok: true });
}
