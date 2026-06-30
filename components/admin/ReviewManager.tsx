"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteReviewAsAdmin, fetchAllReviews } from "@/lib/reviews-admin";
import { pbErrorMessage } from "@/lib/pocketbase";
import type { ProductReview } from "@/lib/reviews";
import { adminSelectRoundClassName } from "@/lib/admin/select-styles";

export function ReviewManager() {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [slugQuery, setSlugQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState<"all" | "1" | "2" | "3" | "4" | "5">("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rating =
        ratingFilter === "all" ? undefined : Number.parseInt(ratingFilter, 10);
      const items = await fetchAllReviews({
        slug: slugQuery.trim() || undefined,
        rating,
      });
      setReviews(items);
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Không tải được đánh giá");
    } finally {
      setLoading(false);
    }
  }, [slugQuery, ratingFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const displayReviews = useMemo(() => reviews.slice(0, 100), [reviews]);

  const handleDelete = async (id: string) => {
    if (!confirm("Xóa đánh giá này?")) return;
    setDeletingId(id);
    try {
      await deleteReviewAsAdmin(id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      toast.success("Đã xóa đánh giá");
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Xóa thất bại");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold text-zinc-50">Quản lý đánh giá</h1>
        <p className="text-sm text-zinc-400 mt-1">Xóa review spam — khách vẫn tự sửa/xóa review của mình.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          placeholder="Lọc theo slug sản phẩm..."
          value={slugQuery}
          onChange={(e) => setSlugQuery(e.target.value)}
          className="flex h-10 flex-1 rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm text-zinc-100"
        />
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value as typeof ratingFilter)}
          className={adminSelectRoundClassName}
        >
          <option value="all">Tất cả sao</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={String(n)}>
              {n} sao
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" onClick={() => void load()} className="rounded-full">
          Làm mới
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Đang tải...</p>
      ) : displayReviews.length === 0 ? (
        <p className="text-sm text-zinc-500">Chưa có đánh giá hoặc không khớp bộ lọc.</p>
      ) : (
        <div className="overflow-x-auto rounded-[28px] border border-white/10">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Sao</th>
                <th className="px-4 py-3">Khách</th>
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3">Nội dung</th>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {displayReviews.map((r) => (
                <tr key={r.id} className="border-t border-white/8 text-zinc-200">
                  <td className="px-4 py-3 tabular-nums">{r.rating}/5</td>
                  <td className="px-4 py-3">{r.authorName}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/product/${r.productSlug}`}
                      className="text-primary hover:underline"
                      target="_blank"
                    >
                      {r.productSlug}
                    </Link>
                  </td>
                  <td className="px-4 py-3 max-w-xs truncate text-zinc-400">{r.comment || "—"}</td>
                  <td className="px-4 py-3 text-zinc-500 whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={deletingId === r.id}
                      className="rounded-full text-rose-200 border-rose-500/30"
                      onClick={() => void handleDelete(r.id)}
                    >
                      Xóa
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reviews.length > 100 && (
        <Badge variant="outline" className="text-zinc-400">
          Hiển thị 100 / {reviews.length} đánh giá
        </Badge>
      )}
    </div>
  );
}
