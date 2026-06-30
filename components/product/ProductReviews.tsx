"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StarRating } from "@/components/product/StarRating";
import {
  canUserReviewProduct,
  deleteMyReview,
  fetchProductReviews,
  getMyReviewForProduct,
  submitProductReview,
  summarizeReviews,
  type ProductReview,
} from "@/lib/reviews";
import { pbErrorMessage } from "@/lib/pocketbase";
import pb from "@/lib/pocketbase";

export function ProductReviews({ productSlug, productName }: { productSlug: string; productName: string }) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [canReview, setCanReview] = useState(false);
  const [myReview, setMyReview] = useState<ProductReview | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const [list, mine, eligible] = await Promise.all([
        fetchProductReviews(productSlug),
        getMyReviewForProduct(productSlug),
        canUserReviewProduct(productSlug),
      ]);
      setReviews(list);
      setMyReview(mine);
      setCanReview(eligible);
      if (mine) {
        setRating(mine.rating);
        setComment(mine.comment);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [productSlug]);

  const summary = summarizeReviews(reviews);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      toast.error("Vui lòng nhập nội dung đánh giá");
      return;
    }
    setSubmitting(true);
    try {
      const name = String(pb.authStore.record?.name ?? "Khách hàng");
      const saved = await submitProductReview({
        productSlug,
        rating,
        comment,
        authorName: name,
      });
      setMyReview(saved);
      setReviews((prev) => {
        const without = prev.filter((r) => r.id !== saved.id);
        return [saved, ...without];
      });
      toast.success(myReview ? "Đã cập nhật đánh giá" : "Đã gửi đánh giá");
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Gửi đánh giá thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!myReview || !confirm("Xóa đánh giá của bạn?")) return;
    try {
      await deleteMyReview(myReview.id);
      setMyReview(null);
      setComment("");
      setRating(5);
      setReviews((prev) => prev.filter((r) => r.id !== myReview.id));
      toast.success("Đã xóa đánh giá");
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Xóa thất bại");
    }
  };

  return (
    <section className="mt-14 pt-10 border-t border-border space-y-6">
      <div>
        <h2 className="font-heading text-xl font-semibold">Đánh giá</h2>
        {summary.count > 0 && (
          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
            <StarRating value={Math.round(summary.average)} readOnly size="sm" />
            <span className="tabular-nums">
              {summary.average}/5 · {summary.count} đánh giá
            </span>
          </p>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Đang tải đánh giá...</p>
      ) : (
        <>
          {canReview && (
            <form onSubmit={(e) => void handleSubmit(e)} className="surface-card p-5 space-y-4">
              <p className="text-sm font-medium">
                {myReview ? "Sửa đánh giá của bạn" : `Đánh giá ${productName}`}
              </p>
              <div className="space-y-2">
                <Label>Số sao</Label>
                <StarRating value={rating} onChange={setRating} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="review-comment">Nhận xét</Label>
                <textarea
                  id="review-comment"
                  className="flex min-h-[100px] w-full rounded-sm border border-border bg-background px-3 py-2 text-sm"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Chất liệu, form, size có vừa không..."
                  maxLength={1000}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="rounded-sm" disabled={submitting}>
                  {submitting ? "Đang gửi..." : myReview ? "Cập nhật" : "Gửi đánh giá"}
                </Button>
                {myReview && (
                  <Button type="button" variant="outline" className="rounded-sm" onClick={() => void handleDelete()}>
                    Xóa
                  </Button>
                )}
              </div>
            </form>
          )}

          {!canReview && !pb.authStore.isValid && (
            <p className="text-sm text-muted-foreground">
              Đăng nhập và mua sản phẩm để đánh giá.
            </p>
          )}

          <ul className="space-y-4">
            {reviews.map((review) => (
              <li key={review.id} className="border-b border-border/60 pb-4 last:border-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{review.authorName}</p>
                  <span className="text-xs text-muted-foreground">
                    {new Date(review.createdAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>
                <div className="mt-1">
                  <StarRating value={review.rating} readOnly size="sm" />
                </div>
                {review.comment && (
                  <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{review.comment}</p>
                )}
              </li>
            ))}
            {reviews.length === 0 && (
              <p className="text-sm text-muted-foreground">Chưa có đánh giá nào.</p>
            )}
          </ul>
        </>
      )}
    </section>
  );
}
