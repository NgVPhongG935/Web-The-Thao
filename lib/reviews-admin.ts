import pb from "@/lib/pocketbase";
import { mapReview, type ProductReview } from "@/lib/reviews";

export async function fetchAllReviews(opts?: {
  slug?: string;
  rating?: number;
}): Promise<ProductReview[]> {
  const filters: string[] = [];
  if (opts?.slug?.trim()) {
    filters.push(`product_slug ~ "${opts.slug.trim().replace(/"/g, "")}"`);
  }
  if (opts?.rating != null && opts.rating >= 1 && opts.rating <= 5) {
    filters.push(`rating = ${opts.rating}`);
  }
  const filter = filters.length ? filters.join(" && ") : "";
  const res = await pb.collection("product_reviews").getFullList({
    filter,
    sort: "-id",
  });
  return res.map(mapReview);
}

export async function deleteReviewAsAdmin(id: string): Promise<void> {
  await pb.collection("product_reviews").delete(id);
}
