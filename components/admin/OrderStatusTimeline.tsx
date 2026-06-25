import { orderStatusLabel } from "@/lib/orders";
import type { OrderStatusHistoryItem } from "@/lib/types";

function formatHistoryAction(item: OrderStatusHistoryItem) {
  if (!item.fromStatus) {
    return `Đặt trạng thái thành ${orderStatusLabel(item.toStatus)}`;
  }
  return `${orderStatusLabel(item.fromStatus)} -> ${orderStatusLabel(item.toStatus)}`;
}

export function OrderStatusTimeline({
  history,
}: {
  history: OrderStatusHistoryItem[];
}) {
  if (history.length === 0) {
    return (
      <div className="rounded-2xl border border-white/8 bg-black/20 px-6 py-12 text-center">
        <p className="font-heading text-lg font-semibold text-zinc-100">
          Chưa có lịch sử chỉnh trạng thái
        </p>
        <p className="mt-2 text-sm text-zinc-400">
          Khi admin cập nhật trạng thái đơn hàng, lịch sử nhân viên chỉnh sửa sẽ xuất
          hiện tại đây.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((item) => (
        <div
          key={item.id}
          className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="space-y-1">
              <p className="font-medium text-zinc-100">
                {item.editedByName}
                {item.editedByEmail ? (
                  <span className="text-zinc-500"> · {item.editedByEmail}</span>
                ) : null}
              </p>
              <p className="text-sm text-zinc-300">{formatHistoryAction(item)}</p>
            </div>
            <p className="text-sm text-zinc-500">
              {new Date(item.editedAt).toLocaleString("vi-VN")}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
