import PocketBase, { ClientResponseError } from "pocketbase";

export const POCKETBASE_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL ?? "http://127.0.0.1:8080";

const pb = new PocketBase(POCKETBASE_URL);
pb.autoCancellation(false);

export default pb;

let refreshAuthPromise: Promise<void> | null = null;

/** Làm mới record user (role, name...) — dedupe + không throw */
export async function refreshAuth() {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return;
  if (refreshAuthPromise) return refreshAuthPromise;

  refreshAuthPromise = (async () => {
    const id = pb.authStore.record!.id;
    const token = pb.authStore.token;
    try {
      await pb.collection("users").authRefresh();
      return;
    } catch (err) {
      if (isPbAutoCancelled(err)) return;
    }
    try {
      const user = await pb.collection("users").getOne(id);
      pb.authStore.save(token, user);
    } catch (err) {
      if (isPbAutoCancelled(err)) return;
    }
  })().finally(() => {
    refreshAuthPromise = null;
  });

  return refreshAuthPromise;
}

const PB_MESSAGES: Record<string, string> = {
  "Failed to authenticate.":
    "Email hoặc mật khẩu không đúng, hoặc tài khoản chưa tồn tại trên PocketBase. Hãy đăng ký lại hoặc kiểm tra PocketBase đang chạy.",
  "Only superusers can perform this action.":
    "PocketBase chưa cho phép thao tác này. Vào API Rules của collection (products, orders, users…) và thêm rule cho admin: @request.auth.role = \"admin\".",
  "Something went wrong while processing your request.":
    "PocketBase từ chối lưu đơn — kiểm tra field collection orders (order_code, customer_name, phone, address, note, items JSON, total_price, status) và API Rules Create để trống.",
  "The email is invalid or already in use.":
    "Email đã được dùng — hãy đăng nhập thay vì đăng ký lại.",
  "The requested resource wasn't found.":
    "PocketBase từ chối cập nhật hồ sơ — vào collection users → API Rules → Update đặt: @request.auth.id = id. Thêm field phone (Text) và address (Text) nếu chưa có.",
  "Missing or invalid collection context.":
    "Collection PocketBase chưa tồn tại. Chạy: node scripts/setup-orders-pocketbase.mjs, node scripts/setup-customer-pocketbase.mjs và node scripts/setup-support-pocketbase.mjs",
};

export function isPbAutoCancelled(err: unknown): boolean {
  return (
    err instanceof ClientResponseError &&
    err.message.includes("autocancelled")
  );
}

export function pbErrorMessage(err: unknown): string | null {
  if (isPbAutoCancelled(err)) return null;
  if (err instanceof ClientResponseError) {
    if (err.message.includes("Invalid new files")) {
      return 'Field images trên PocketBase đang là kiểu File — không gửi được URL. Thêm field JSON "image_urls" trong collection products.';
    }
    if (
      err.message.includes("stock_by_size") ||
      err.message.includes("sizes") ||
      (typeof err.response?.data === "object" &&
        err.response?.data &&
        ("stock_by_size" in (err.response.data as object) ||
          "sizes" in (err.response.data as object)))
    ) {
      return 'Chưa có field stock_by_size hoặc sizes trên PocketBase. Vào Admin → products → thêm 2 field JSON → Save.';
    }
    const translated = PB_MESSAGES[err.message];
    if (translated) return translated;

    const data = err.response?.data as Record<string, { message?: string }> | undefined;
    if (data) {
      const fieldErrors = Object.entries(data)
        .map(([field, v]) => (v?.message ? `${field}: ${v.message}` : null))
        .filter(Boolean) as string[];
      if (fieldErrors.length > 0) {
        const joined = fieldErrors.join(" · ");
        if (joined.includes("status") && joined.includes("Invalid value")) {
          return `${joined} — Vào PocketBase Admin → collection orders → field status (Select) → thêm đủ 5 giá trị tiếng Việt: Chờ xử lý, Đang xử lý, Đang giao, Đã giao thành công, Đã hủy.`;
        }
        return joined;
      }
    }
    return err.message;
  }
  return "Đã xảy ra lỗi, vui lòng thử lại";
}
