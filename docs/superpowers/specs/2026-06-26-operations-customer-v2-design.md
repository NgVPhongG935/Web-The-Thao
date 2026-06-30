# Operations & Customer v2 — Design Spec

**Date:** 2026-06-26  
**Project:** SPORTKICK (Next.js + PocketBase)  
**Status:** Approved (brainstorming)

## Summary

Nâng cấp song song **vận hành admin** và **trải nghiệm khách v2**: dashboard doanh thu/VIP/tồn kho, quản lý đánh giá spam, **khách đánh giá/sửa/xóa review của mình** trên trang SP, polish storefront (sao trên card, badge yêu thích, thêm giỏ từ wishlist), thông báo đổi trạng thái đơn **chỉ in-app** trên Profile.

## Goals

- Admin có cái nhìn tổng quan theo ngày/tuần/tháng và cảnh báo tồn kho sớm
- Admin xóa review spam mà không vào PocketBase Admin
- **Khách đã nhận hàng** có thể **gửi, sửa và xóa** đánh giá của mình trên trang sản phẩm — hiển thị công khai ngay
- Khách thấy uy tín SP (sao trên card), tiện mua lại từ yêu thích
- Khách biết đơn đổi trạng thái khi quay lại Profile

## Non-Goals (v1)

- Email / Zalo / SMS / browser push
- Sửa ngưỡng VIP trên admin UI (giữ hardcode `lib/vip/tiers.ts`)
- Top sản phẩm bán chạy
- Duyệt review trước khi hiện
- Đồng bộ `orderSeen` đa thiết bị
- Thêm hàng loạt toàn bộ wishlist vào giỏ

## Locked Decisions

| Topic | Decision |
|-------|----------|
| Scope | A (customer polish) + C (admin operations) |
| Order notifications | In-app only on Profile |
| VIP config | Hardcoded tiers; dashboard read-only stats |
| Dashboard depth | Revenue periods + status counts + VIP + low stock (not top sellers) |
| Build order | Sequential phases 1→4 |
| Low stock threshold | Size = 0 (hết), size 1–2 (sắp hết) |
| Revenue orders | Only `completed` and `delivered` |
| Timezone | `Asia/Ho_Chi_Minh` for “hôm nay” |

---

## Implementation Order

| Phase | Feature |
|-------|---------|
| **1** | Extended dashboard stats + `AdminDashboard` UI |
| **2** | `ReviewManager` tab + admin delete + PB rule patch |
| **3** | **Customer reviews** (gửi/sửa/xóa) + stars on card + wishlist badge + add-to-cart from wishlist |
| **4** | In-app order status notifications (`order-seen`) |

---

## Phase 1 — Dashboard Admin

### Revenue metrics

Tính từ `orders` (sau `dedupeOrdersByCode`):

| Metric | Filter |
|--------|--------|
| Hôm nay | `status IN (completed, delivered)` AND `createdAt >= 00:00 Asia/Ho_Chi_Minh` |
| 7 ngày | same status AND `createdAt >= now - 7d` |
| 30 ngày | same status AND `createdAt >= now - 30d` |
| All-time | same status, no date filter (giữ metric hiện tại) |

`revenue = Σ order.total`

### Order status breakdown

5 counts: `pending`, `processing`, `shipping`, `completed`, `cancelled`.

Click ô → `/admin?tab=orders&status={status}` (thêm filter tối thiểu trên `OrderManager` nếu chưa có).

### VIP breakdown

Từ `users` where `role != "admin"`:

| Column | Source |
|--------|--------|
| Hạng | `vip_tier` grouped |
| Số khách | count per tier |
| Tổng spend | `Σ lifetime_spend` per tier |

Footnote: ngưỡng đọc từ `lib/vip/tiers.ts`. Link → tab Khách VIP.

### Low stock alerts

Duyệt `products.stock_by_size` (fallback `stock` tổng nếu thiếu):

| Level | Condition | UI |
|-------|-----------|-----|
| Hết | size qty = 0 | red badge |
| Sắp hết | size qty 1–2 | amber badge |

List tối đa 10 dòng: `{productName} · {size} — {qty} sp`. Link → tab Sản phẩm.

### Architecture

```
lib/dashboard.ts              — fetchDashboardStats()
components/admin/AdminDashboard.tsx  — extended layout
lib/admin.ts                  — optionally delegate from fetchAdminStats
```

### Dashboard layout

```
[ Today ] [ 7d ] [ 30d ] [ All-time revenue cards ]
[ Order status — 5 clickable cells ]
[ VIP table ] [ Low stock list ]
[ Latest 5 orders — existing ]
[ Seed demo — keep for dev ]
```

---

## Phase 2 — Admin Review Management

### UX — tab `reviews` in AdminPanel

- Table: rating, author, product slug/name, comment excerpt, date
- Filters: product slug search, rating 1–5 / all
- Actions: Delete (confirm), View product link
- Sort: `-id`
- Client-side pagination if > 50 rows

### API

```
lib/reviews-admin.ts
  fetchAllReviews({ slug?, rating? })
  deleteReviewAsAdmin(id)
```

### PocketBase rule update

`product_reviews` deleteRule:

```
@request.auth.id = user_id || @request.auth.role = "admin"
```

Patch `scripts/setup-customer-pocketbase.mjs` + note for manual PB update on existing installs.

### Component

```
components/admin/ReviewManager.tsx
```

---

## Phase 3 — Customer Polish & Reviews (storefront)

> Kế thừa `2026-06-26-customer-experience-design.md` Phase 3. Code cơ bản đã có (`ProductReviews`, `lib/reviews.ts`); v2 **bảo đảm hoàn thiện + đồng bộ** với admin review và sao trên card.

### 3a. Khách đánh giá / sửa / xóa (trang sản phẩm)

**Vị trí:** section **Đánh giá** cuối `ProductDetail` — `components/product/ProductReviews.tsx`.

**Điều kiện được đánh giá (`canUserReviewProduct`):**

```text
loggedIn AND (
  đã có review của mình cho SP này   → cho phép sửa/xóa
  OR
  ∃ order completed/delivered chứa productSlug
)
```

**Hành vi:**

| Hành động | UX | API |
|-----------|-----|-----|
| **Gửi mới** | Form 1–5 sao + comment (bắt buộc) | `submitProductReview` → `create` |
| **Sửa** | Cùng form, pre-fill review hiện tại, nút **Cập nhật** | `submitProductReview` → `update` |
| **Xóa** | Nút **Xóa** + `confirm()` | `deleteMyReview(id)` |
| **Sau gửi/sửa** | Hiển thị **ngay** trên trang — không chờ admin duyệt | — |
| **Sau xóa** | Review biến mất khỏi list; form quay chế độ “chưa đánh giá” nếu vẫn eligible | — |

**Guest / chưa đủ điều kiện:**

- Chưa login: “Đăng nhập và mua sản phẩm để đánh giá”
- Đã login nhưng chưa nhận hàng: ẩn form, chỉ xem review người khác

**Giới hạn:**

- Tối đa **1 review / user / sản phẩm**
- Comment tối đa 1000 ký tự
- Không upload ảnh trong v1

**PB rules (đã có từ setup-customer):**

| Action | Rule |
|--------|------|
| List / View | public |
| Create | `@request.auth.id != ""` + eligibility trong app |
| Update | `@request.auth.id = user_id` |
| Delete | `@request.auth.id = user_id` (admin thêm OR qua Phase 2) |

**Lib hiện có (giữ / hoàn thiện nếu thiếu):**

```
lib/reviews.ts
  fetchProductReviews, getMyReviewForProduct, canUserReviewProduct
  submitProductReview, deleteMyReview, summarizeReviews
components/product/ProductReviews.tsx, StarRating.tsx
```

**Đồng bộ sau xóa/sửa:**

- Cập nhật list local trong `ProductReviews` ngay (đã có)
- Phase 3b: `getReviewSummariesForSlugs` phải phản ánh thay đổi khi user quay lại grid (cache theo page load là đủ v1)

### 3b. Stars on ProductCard

Display `★ {average} ({count})` below product name when `count >= 1`.

```
lib/reviews.ts
  getReviewSummariesForSlugs(slugs: string[]) → Map<slug, ReviewSummary>
```

Batch load in grid parents (`ProductGrid`, category page, `ProductSpotlight`); pass `reviewSummary?` to `ProductCard`.

No per-card N+1 requests.

### 3c. Wishlist header badge

On `Header` heart icon when logged in and `count > 0`.

Sync via `window` event `sportkick:wishlist-changed` dispatched from `WishlistButton` after toggle.

```
lib/wishlist.ts — fetchMyWishlist().length (existing)
```

### 3d. Add to cart from wishlist

`ProfileWishlistTab`: per product, **Thêm giỏ** → size picker (dialog) → `addItem` + toast + `openCart()`.

Only in-stock sizes. Disabled when all sizes out.

Reuse `getCatalogProductBySlug`, `getStockBySizeForSlug`, `isSizeInStock`.

---

## Phase 4 — In-App Order Notifications

### Storage — `lib/order-seen.ts`

```text
localStorage key: sportkick-order-seen-{userId}
value: Record<orderCode, OrderStatus>
```

| Function | Purpose |
|----------|---------|
| `loadOrderSeen(userId)` | Read map |
| `saveOrderSeen(userId, map)` | Persist |
| `markOrdersSeen(userId, orders)` | Set each order's current status |
| `getUnseenUpdates(orders, seen)` | Orders where seen[code] exists AND seen[code] !== current status |

### Rules

| Scenario | Show update? |
|----------|--------------|
| Order not in seen map (first encounter) | No — silently seed `seen[code] = status` |
| Order in seen map, status changed | Yes — badge + highlight |
| User opens Orders tab | `markOrdersSeen` → clear badge/highlights |

### UX

- `ProfileContent`: badge on **Đơn hàng** tab (count or dot)
- `ProfileOrdersTab`: **Cập nhật** label + subtle border on changed orders; optional subtext `old → new` status
- Optional banner on profile entry: “N đơn có cập nhật trạng thái”

### Limits

- Same browser only
- Refresh on profile/orders tab load — not realtime websocket

---

## Error Handling

| Case | Behavior |
|------|----------|
| PB collection missing | Toast + setup script hint |
| No orders / no reviews | Empty states, zeros on dashboard |
| Admin delete denied | Toast + deleteRule hint |
| Customer delete own review | `deleteMyReview` — PB rule `user_id = auth` |
| Customer submit ineligible | Toast / ẩn form |
| Wishlist count fetch fails | Hide badge silently |
| Add to cart no size selected | Toast |

---

## Testing

| Phase | Cases |
|-------|-------|
| 1 | Revenue buckets; VIP counts; low stock at 0/1/2/3; empty PB |
| 2 | Admin delete other's review; user can still delete own; list filters |
| 3 | **Customer submit → hiện ngay; edit; delete own**; card stars batch; badge after toggle; wishlist add-to-cart |
| 4 | Status change → badge; open tab clears; different users separate maps |

---

## Migration / Rollout

1. Phase 1–2: no new collections; patch `product_reviews` deleteRule
2. Phase 3–4: frontend only
3. Deploy phases independently; phase 4 depends on profile orders tab (already shipped)

---

## File Summary

| New / modified | Purpose |
|----------------|---------|
| `lib/dashboard.ts` | Dashboard stats |
| `lib/reviews-admin.ts` | Admin review CRUD |
| `lib/order-seen.ts` | In-app notification state |
| `components/admin/ReviewManager.tsx` | Review admin UI |
| `components/admin/AdminDashboard.tsx` | Extended dashboard |
| `components/admin/AdminPanel.tsx` | Add reviews tab |
| `components/admin/OrderManager.tsx` | Optional status filter from dashboard |
| `components/product/ProductCard.tsx` | Review summary line |
| `components/product/ProductReviews.tsx` | Customer submit/edit/delete (verify complete) |
| `components/product/StarRating.tsx` | Star input/display |
| `lib/reviews.ts` | Customer + `getReviewSummariesForSlugs` |
| `components/layout/Header.tsx` | Wishlist badge |
| `components/profile/ProfileWishlistTab.tsx` | Add to cart |
| `components/auth/ProfileContent.tsx` | Orders tab badge |
| `components/profile/ProfileOrdersTab.tsx` | Highlight updates |
| `components/wishlist/WishlistButton.tsx` | Dispatch change event |
| `scripts/setup-customer-pocketbase.mjs` | Admin delete rule |
