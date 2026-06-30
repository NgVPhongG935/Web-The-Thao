import pb from "@/lib/pocketbase";
import { fetchOrdersForCurrentUser } from "@/lib/orders";
import type { RecordModel } from "pocketbase";

export interface ProductReview {
  id: string;
  productSlug: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
  orderId?: string;
}

export interface ReviewSummary {
  average: number;
  count: number;
}

export function mapReview(r: RecordModel): ProductReview {
  return {
    id: r.id,
    productSlug: String(r.product_slug ?? ""),
    userId: String(r.user_id ?? ""),
    authorName: String(r.author_name ?? "Khách hàng"),
    rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
    comment: String(r.comment ?? "").trim(),
    createdAt: r.created,
    orderId: (r.order_id as string) || undefined,
  };
}

const COMPLETED_STATUSES = new Set(["completed", "delivered", "paid", "confirmed"]);

export async function fetchProductReviews(productSlug: string): Promise<ProductReview[]> {
  try {
    const res = await pb.collection("product_reviews").getFullList({
      filter: `product_slug = "${productSlug.replace(/"/g, "")}"`,
      sort: "-id",
    });
    return res.map(mapReview);
  } catch {
    return [];
  }
}

export function summarizeReviews(reviews: ProductReview[]): ReviewSummary {
  if (reviews.length === 0) return { average: 0, count: 0 };
  const sum = reviews.reduce((s, r) => s + r.rating, 0);
  return {
    average: Math.round((sum / reviews.length) * 10) / 10,
    count: reviews.length,
  };
}

export async function getMyReviewForProduct(
  productSlug: string,
): Promise<ProductReview | null> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return null;
  const userId = pb.authStore.record.id;
  try {
    const res = await pb.collection("product_reviews").getList(1, 1, {
      filter: `user_id = "${userId}" && product_slug = "${productSlug.replace(/"/g, "")}"`,
    });
    const item = res.items[0];
    return item ? mapReview(item) : null;
  } catch {
    return null;
  }
}

export async function canUserReviewProduct(productSlug: string): Promise<boolean> {
  if (!pb.authStore.isValid) return false;
  const existing = await getMyReviewForProduct(productSlug);
  if (existing) return true;

  const orders = await fetchOrdersForCurrentUser();
  return orders.some(
    (o) =>
      COMPLETED_STATUSES.has(o.status) &&
      o.items.some((item) => item.slug === productSlug),
  );
}

export async function submitProductReview(input: {
  productSlug: string;
  rating: number;
  comment: string;
  authorName: string;
}): Promise<ProductReview> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) {
    throw new Error("Vui lòng đăng nhập để đánh giá");
  }

  const eligible = await canUserReviewProduct(input.productSlug);
  if (!eligible) {
    throw new Error("Chỉ khách đã nhận hàng mới được đánh giá sản phẩm này");
  }

  const userId = pb.authStore.record.id;
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const comment = input.comment.trim().slice(0, 1000);
  const existing = await getMyReviewForProduct(input.productSlug);

  const orders = await fetchOrdersForCurrentUser();
  const orderId = orders.find(
    (o) =>
      COMPLETED_STATUSES.has(o.status) &&
      o.items.some((item) => item.slug === input.productSlug),
  )?.id;

  const payload = {
    user_id: userId,
    product_slug: input.productSlug,
    rating,
    comment,
    author_name: input.authorName.trim() || "Khách hàng",
    order_id: orderId ?? "",
  };

  if (existing) {
    const updated = await pb.collection("product_reviews").update(existing.id, payload);
    return mapReview(updated);
  }

  const created = await pb.collection("product_reviews").create(payload);
  return mapReview(created);
}

export async function deleteMyReview(reviewId: string): Promise<void> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return;
  await pb.collection("product_reviews").delete(reviewId);
}

export async function getReviewSummariesForSlugs(
  slugs: string[],
): Promise<Map<string, ReviewSummary>> {
  const unique = [...new Set(slugs.filter(Boolean))];
  const map = new Map<string, ReviewSummary>();
  if (unique.length === 0) return map;

  try {
    const res = await pb.collection("product_reviews").getFullList({ sort: "-id" });
    const reviews = res.map(mapReview).filter((r) => unique.includes(r.productSlug));
    for (const slug of unique) {
      const list = reviews.filter((r) => r.productSlug === slug);
      map.set(slug, summarizeReviews(list));
    }
  } catch {
    // collection missing
  }
  return map;
}
