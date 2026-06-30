import { NextResponse } from "next/server";
import { getThreadServer } from "@/lib/server/support-admin";
import { deleteThreadServer } from "@/lib/server/support-delete";
import { getUserIdFromAuthHeader } from "@/lib/server/support-auth";

export async function POST(req: Request) {
  const userId = await getUserIdFromAuthHeader(req);
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: { threadId?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const threadId = body.threadId?.trim();
  if (!threadId) {
    return NextResponse.json({ ok: false, error: "missing threadId" }, { status: 400 });
  }

  const thread = await getThreadServer(threadId);
  if (!thread) {
    return NextResponse.json({ ok: false, error: "thread not found" }, { status: 404 });
  }
  if (String(thread.user_id) !== userId) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const result = await deleteThreadServer(threadId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 503 });
  }

  return NextResponse.json({ ok: true });
}
