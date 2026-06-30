import { NextResponse } from "next/server";
import {
  createMediaUrlServer,
  deleteMediaServer,
  patchSiteSlotServer,
  uploadMediaFileServer,
} from "@/lib/server/media-admin";

export async function POST(req: Request) {
  const contentType = req.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const action = String(form.get("action") ?? "upload");
    if (action === "upload") {
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json({ ok: false, error: "Thiếu file ảnh" }, { status: 400 });
      }
      const tagsRaw = String(form.get("tags") ?? "");
      let tags: string[] = [];
      if (tagsRaw) {
        try {
          tags = JSON.parse(tagsRaw) as string[];
        } catch {
          tags = tagsRaw.split(",").map((t) => t.trim()).filter(Boolean);
        }
      }
      const result = await uploadMediaFileServer(file, {
        name: String(form.get("name") ?? ""),
        alt: String(form.get("alt") ?? ""),
        tags,
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 503 });
    }
    return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
  }

  let body: {
    action?: string;
    name?: string;
    externalUrl?: string;
    alt?: string;
    id?: string;
    slotId?: string;
    patch?: Record<string, unknown>;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  switch (body.action) {
    case "create_url": {
      const url = body.externalUrl?.trim() ?? "";
      if (!url.startsWith("http")) {
        return NextResponse.json({ ok: false, error: "URL không hợp lệ" }, { status: 400 });
      }
      const result = await createMediaUrlServer(body.name ?? "Ảnh URL", url, body.alt);
      return NextResponse.json(result, { status: result.ok ? 200 : 503 });
    }
    case "delete": {
      const id = body.id?.trim();
      if (!id) {
        return NextResponse.json({ ok: false, error: "missing id" }, { status: 400 });
      }
      const result = await deleteMediaServer(id);
      return NextResponse.json(result, { status: result.ok ? 200 : 503 });
    }
    case "patch_slot": {
      const slotId = body.slotId?.trim();
      if (!slotId || !body.patch) {
        return NextResponse.json({ ok: false, error: "missing slotId or patch" }, { status: 400 });
      }
      const result = await patchSiteSlotServer(slotId, body.patch);
      return NextResponse.json(result, { status: result.ok ? 200 : 503 });
    }
    default:
      return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
  }
}
