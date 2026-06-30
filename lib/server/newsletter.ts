import PocketBase, { ClientResponseError } from "pocketbase";
import { createCustomerPromoServer } from "@/lib/server/promo";

const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL ?? "http://127.0.0.1:8080";

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function getAdminPb(): Promise<PocketBase | null> {
  const identity =
    process.env.POCKETBASE_ADMIN_EMAIL ??
    process.env.POCKETBASE_SUPERUSER_EMAIL;
  const password =
    process.env.POCKETBASE_ADMIN_PASSWORD ??
    process.env.POCKETBASE_SUPERUSER_PASSWORD;
  if (!identity || !password) return null;

  const pb = new PocketBase(PB_URL);
  await pb.collection("_superusers").authWithPassword(identity, password);
  return pb;
}

export async function subscribeNewsletter(
  rawEmail: string,
): Promise<
  | { ok: true }
  | { ok: false; error: string; status: number }
> {
  const email = normalizeEmail(rawEmail);
  if (!email) {
    return { ok: false, error: "Vui lòng nhập email", status: 400 };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: "Email không hợp lệ", status: 400 };
  }

  let pb: PocketBase;
  try {
    const client = await getAdminPb();
    if (!client) {
      return {
        ok: false,
        error: "Chưa cấu hình PocketBase admin trên server",
        status: 503,
      };
    }
    pb = client;
  } catch {
    return {
      ok: false,
      error: "Không kết nối được PocketBase",
      status: 503,
    };
  }

  try {
    const existing = await pb.collection("subscribers").getList(1, 1, {
      filter: `email = "${email.replace(/"/g, '\\"')}"`,
    });
    if (existing.totalItems > 0) {
      return {
        ok: false,
        error: "Email này đã đăng ký rồi",
        status: 409,
      };
    }

    const now = new Date().toISOString();
    await pb.collection("subscribers").create({
      email,
      subscribed_at: now,
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof ClientResponseError) {
      const emailErr = err.response?.data?.email;
      const code =
        typeof emailErr === "object" && emailErr && "code" in emailErr
          ? String((emailErr as { code?: string }).code)
          : "";
      if (
        code === "validation_not_unique" ||
        err.message.toLowerCase().includes("unique")
      ) {
        return {
          ok: false,
          error: "Email này đã đăng ký rồi",
          status: 409,
        };
      }
      if (err.status === 404) {
        return {
          ok: false,
          error: 'Chưa setup collection "subscribers". Chạy: node scripts/setup-newsletter-pocketbase.mjs',
          status: 503,
        };
      }
    }
    return {
      ok: false,
      error: "Không lưu được email. Vui lòng thử lại sau.",
      status: 500,
    };
  }
}

function generateDiscountCode(percent: number): string {
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SPORT${percent}-${suffix}`;
}

async function sendDiscountEmail(
  to: string,
  code: string,
  percent: number,
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { sent: false };

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ?? "SPORTKICK <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `Mã giảm ${percent}% dành riêng cho bạn — SPORTKICK`,
        html: `
          <div style="font-family:sans-serif;line-height:1.6;color:#111">
            <h2>Chào bạn từ SPORTKICK!</h2>
            <p>Cảm ơn bạn đã đăng ký nhận ưu đãi. Dưới đây là mã giảm giá của bạn:</p>
            <p style="font-size:22px;font-weight:700;letter-spacing:1px">${code}</p>
            <p>Giảm <strong>${percent}%</strong> cho đơn hàng tiếp theo trên sportkick.vn.</p>
            <p style="color:#666;font-size:13px">Mã có thể có điều kiện áp dụng. Liên hệ hỗ trợ nếu cần trợ giúp.</p>
          </div>
        `,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { sent: false, error: text.slice(0, 200) };
    }
    return { sent: true };
  } catch {
    return { sent: false, error: "Không gửi được email" };
  }
}

export async function sendDiscountToSubscriber(input: {
  subscriberId: string;
  percent: number;
}): Promise<
  | {
      ok: true;
      email: string;
      code: string;
      percent: number;
      emailSent: boolean;
      emailNote?: string;
    }
  | { ok: false; error: string; status: number }
> {
  const percent = Math.trunc(input.percent);
  if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
    return { ok: false, error: "Chọn mức giảm từ 1% đến 90%", status: 400 };
  }

  let pb: PocketBase;
  try {
    const client = await getAdminPb();
    if (!client) {
      return {
        ok: false,
        error: "Chưa cấu hình PocketBase admin trên server",
        status: 503,
      };
    }
    pb = client;
  } catch {
    return { ok: false, error: "Không kết nối được PocketBase", status: 503 };
  }

  try {
    const record = await pb.collection("subscribers").getOne(input.subscriberId);
    const email = normalizeEmail(String(record.email ?? ""));
    if (!email) {
      return { ok: false, error: "Subscriber không hợp lệ", status: 404 };
    }

    const code = generateDiscountCode(percent);
    const now = new Date().toISOString();

    await pb.collection("subscribers").update(input.subscriberId, {
      last_discount_code: code,
      last_discount_percent: percent,
      last_discount_sent_at: now,
    });

    await createCustomerPromoServer({
      email,
      code,
      percent,
      body: `Cảm ơn bạn đã đăng ký nhận tin SPORTKICK! Dùng mã ${code} giảm ${percent}% khi thanh toán.`,
    });

    const mail = await sendDiscountEmail(email, code, percent);
    const emailNote = mail.sent
      ? undefined
      : mail.error
        ? `Đã lưu mã nhưng gửi email thất bại: ${mail.error}`
        : "Chưa cấu hình RESEND_API_KEY — hãy copy mã và gửi thủ công cho khách.";

    return {
      ok: true,
      email,
      code,
      percent,
      emailSent: mail.sent,
      emailNote,
    };
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) {
      return { ok: false, error: "Không tìm thấy email đăng ký", status: 404 };
    }
    return {
      ok: false,
      error: "Không tạo được mã ưu đãi",
      status: 500,
    };
  }
}
