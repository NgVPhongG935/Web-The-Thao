import { POCKETBASE_URL } from "@/lib/pocketbase";

export const PB_ADMIN_RULE = '@request.auth.role = "admin"';

export function PbRulesHint({
  collection,
  publicCreate = false,
}: {
  collection: string;
  /** Create để trống — cho phép khách checkout tạo đơn không cần đăng nhập */
  publicCreate?: boolean;
}) {
  return (
    <div className="text-sm border border-border rounded-sm bg-muted/30 p-4 space-y-2">
      <p className="font-medium">Cấu hình PocketBase (bắt buộc)</p>
      {collection === "orders" && (
        <p className="text-xs text-muted-foreground">
          Fields: <code className="text-foreground">order_code</code>,{" "}
          <code className="text-foreground">customer_name</code>,{" "}
          <code className="text-foreground">phone</code>,{" "}
          <code className="text-foreground">address</code>,{" "}
          <code className="text-foreground">note</code>,{" "}
          <code className="text-foreground">items</code> (JSON),{" "}
          <code className="text-foreground">total_price</code>,{" "}
          <code className="text-foreground">status</code> (Select — đúng 5 giá trị:{" "}
          <strong className="text-foreground">Chờ xử lý</strong>,{" "}
          <strong className="text-foreground">Đang xử lý</strong>,{" "}
          <strong className="text-foreground">Đang giao</strong>,{" "}
          <strong className="text-foreground">Đã giao thành công</strong>,{" "}
          <strong className="text-foreground">Đã hủy</strong>).
        </p>
      )}
      {collection === "orders" && (
        <p className="text-xs text-muted-foreground">
          <strong className="text-foreground">Trừ tồn kho:</strong> chạy{" "}
          <code className="text-foreground">pocketbase serve</code> từ thư mục dự án (có{" "}
          <code className="text-foreground">pb_hooks/orders_stock.pb.js</code>). Sau khi tạo
          đơn, web gọi <code className="text-foreground">/api/sportkick/apply-order-stock</code>.
          Tùy chọn field <code className="text-foreground">stock_deducted</code> (Bool) trên
          orders để tránh trừ trùng.
        </p>
      )}
      {collection === "orders" && (
        <p className="text-xs text-muted-foreground">
          Đơn trùng <code className="text-foreground">order_code</code> trên PB: xóa thủ
          công trong PocketBase Admin → collection orders.
        </p>
      )}
      {collection === "products" && (
        <div className="rounded-sm border border-amber-500/30 bg-amber-500/8 px-3 py-3 space-y-2">
          <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
            Tạo field <code className="text-foreground">stock_by_size</code> (chưa có thì bảng
            tồn kho trên web sẽ không hiện)
          </p>
          <ol className="list-decimal list-inside text-xs text-muted-foreground space-y-1">
            <li>
              Mở{" "}
              <a
                href={`${POCKETBASE_URL}/_/#/collections?collection=products`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground underline"
              >
                PocketBase → collection products
              </a>
            </li>
            <li>
              Bấm <strong className="text-foreground">+ New field</strong>
            </li>
            <li>
              Name: <code className="text-foreground">stock_by_size</code> · Type:{" "}
              <strong className="text-foreground">JSON</strong> · Required: tắt
            </li>
            <li>
              Thêm field <code className="text-foreground">sizes</code> · Type:{" "}
              <strong className="text-foreground">JSON</strong> (mảng chuỗi size)
            </li>
            <li>Save collection</li>
            <li>
              Quay lại trang admin web → bấm{" "}
              <strong className="text-foreground">Đồng bộ tồn kho theo size</strong>
            </li>
          </ol>
        </div>
      )}
      {collection === "products" && (
        <p className="text-xs text-muted-foreground">
          Collection <strong className="text-foreground">products</strong> cần field{" "}
          <code className="text-foreground">image_urls</code> kiểu <strong>JSON</strong> (mảng
          URL ảnh),           <code className="text-foreground">stock_by_size</code> kiểu{" "}
          <strong>JSON</strong> (vd.{" "}
          <code className="text-foreground">{`{"42": 5, "43": 3}`}</code>),{" "}
          <code className="text-foreground">sizes</code> kiểu <strong>JSON</strong> (mảng size, vd.{" "}
          <code className="text-foreground">{`["S","M","L"]`}</code>) và{" "}
          <code className="text-foreground">stock</code> kiểu <strong>Number</strong> (tổng tồn,
          tự đồng bộ). Field <code className="text-foreground">images</code> kiểu File không nhận
          link Unsplash.
        </p>
      )}
      {collection === "products" && (
        <p className="text-xs text-muted-foreground">
          <strong className="text-foreground">Trừ / hoàn kho:</strong> chạy{" "}
          <code className="text-foreground">pocketbase serve</code> từ thư mục dự án (có{" "}
          <code className="text-foreground">pb_hooks/orders_stock.pb.js</code>) — trừ tồn khi tạo
          đơn, hoàn khi đổi trạng thái sang <strong className="text-foreground">Đã hủy</strong>.
        </p>
      )}
      {collection === "products" && (
        <p className="text-xs text-muted-foreground">
          <strong className="text-foreground">List / View</strong> nên để trống để web đọc catalog
          và tồn kho. <strong className="text-foreground">Update</strong> products: hook hệ thống
          hoặc chỉ admin.
        </p>
      )}
      {collection === "users" && (
        <div className="rounded-sm border border-violet-500/30 bg-violet-500/8 px-3 py-3 space-y-2">
          <p className="text-xs font-medium text-violet-100">
            Field bắt buộc cho phân quyền admin
          </p>
          <ol className="list-decimal list-inside text-xs text-muted-foreground space-y-1">
            <li>
              Collection <strong className="text-foreground">users</strong> → thêm field{" "}
              <code className="text-foreground">role</code> · Type: <strong>Text</strong>
            </li>
            <li>
              Giá trị: <code className="text-foreground">admin</code> (nhân viên) hoặc{" "}
              <code className="text-foreground">user</code> / để trống (khách hàng)
            </li>
            <li>
              Tùy chọn: <code className="text-foreground">phone</code>,{" "}
              <code className="text-foreground">address</code> · Type: Text
            </li>
            <li>
              <strong className="text-foreground">Create</strong> để trống (khách đăng ký) — admin
              tạo nhân viên qua trang web dùng rule admin bên dưới
            </li>
          </ol>
        </div>
      )}
      {collection === "subscribers" && (
        <p className="text-xs text-muted-foreground">
          Chạy{" "}
          <code className="text-foreground">node scripts/setup-newsletter-pocketbase.mjs</code>{" "}
          để tạo collection với field <code className="text-foreground">email</code> (unique).
          Khách đăng ký qua form footer; chỉ admin xem/xóa danh sách.
        </p>
      )}
      <ol className="list-decimal list-inside text-muted-foreground space-y-1">
        <li>
          Mở{" "}
          <a
            href={`${POCKETBASE_URL}/_/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline"
          >
            PocketBase Admin
          </a>
        </li>
        <li>
          Collection <strong className="text-foreground">{collection}</strong> → ⚙ →{" "}
          <strong className="text-foreground">API Rules</strong>
        </li>
        <li>
          <strong className="text-foreground">List / View / Update / Delete</strong>:
        </li>
      </ol>
      <code className="block text-xs bg-background border border-border rounded-sm px-3 py-2 text-foreground select-all">
        {PB_ADMIN_RULE}
      </code>
      <p className="text-muted-foreground">
        <strong className="text-foreground">Create</strong>:{" "}
        {publicCreate ? (
          <>để <strong className="text-foreground">trống</strong> (khách checkout không cần đăng nhập)</>
        ) : (
          <code className="text-foreground">{PB_ADMIN_RULE}</code>
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        Lưu rules → thử lại. Đảm bảo tài khoản đang đăng nhập có <code>role = admin</code>.
      </p>
    </div>
  );
}
