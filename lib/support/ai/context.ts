import type { RecordModel } from "pocketbase";
import { SUPPORT_FAQ } from "./faq";
import {
  fetchAllAdminRecords,
  fetchCollectionTotal,
  formatProductCatalog,
  formatUserOrders,
  toProductSnapshot,
} from "./pb-data";
import type { SupportMessage } from "../types";
import { getAdminToken } from "@/lib/server/pb-admin";

export async function buildSupportContext(
  userId: string,
  _customerMessage: string,
  history: SupportMessage[],
): Promise<string> {
  const blocks: string[] = [`### FAQ\n${SUPPORT_FAQ}`];
  const auth = await getAdminToken();

  if (!auth.ok) {
    blocks.push(`### Cảnh báo\nKhông đọc được PocketBase: ${auth.error}`);
    return blocks.join("\n\n");
  }

  const [productRecords, userOrderRecords, totalOrders, totalProducts] =
    await Promise.all([
      fetchAllAdminRecords(auth.token, "products"),
      fetchAllAdminRecords(
        auth.token,
        "orders",
        `filter=${encodeURIComponent(`user_id = "${userId}"`)}`,
      ),
      fetchCollectionTotal(auth.token, "orders"),
      fetchCollectionTotal(auth.token, "products"),
    ]);

  const products = productRecords.map((r) => toProductSnapshot(r as RecordModel));

  blocks.push(
    `### Thống kê shop
- Tổng sản phẩm: ${totalProducts}
- Tổng đơn hàng (toàn shop): ${totalOrders}
- Đơn hàng của khách hiện tại: ${userOrderRecords.length}`,
  );

  blocks.push(
    `### Danh sách sản phẩm (dữ liệu thực từ PocketBase)
${formatProductCatalog(products)}`,
  );

  blocks.push(
    `### Đơn hàng của khách (user ${userId})
${formatUserOrders(userOrderRecords)}`,
  );

  const recent = history.slice(-8);
  if (recent.length) {
    const hist = recent
      .map((m) => `${m.senderRole}: ${m.body || "[ảnh]"}`)
      .join("\n");
    blocks.push(`### Lịch sử chat gần đây\n${hist}`);
  }

  return blocks.join("\n\n");
}
