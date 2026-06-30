# Customer Experience — Design Spec

**Date:** 2026-06-26  
**Project:** SPORTKICK (Next.js + PocketBase)  
**Status:** Approved (brainstorming)

## Summary

Nâng trải nghiệm khách hàng đã đăng nhập qua **3 phase**: lịch sử đơn trong Profile → yêu thích → đánh giá sản phẩm. Dữ liệu lưu PocketBase (đồng bộ thiết bị). Đánh giá **hiển thị ngay** sau khi gửi — không queue duyệt admin trong v1.

## Goals

- Khách xem và theo dõi đơn đã mua mà không cần tra cứu SĐT thủ công
- Lưu sản phẩm yêu thích, thêm nhanh vào giỏ
- Đánh giá sau khi nhận hàng; hiển thị sao + comment công khai trên trang sản phẩm
- Tận dụng stack hiện có (`fetchOrdersForCurrentUser`, VIP profile, admin panel)

## Non-Goals (v1)

- Thông báo email/Zalo khi đổi trạng thái đơn
- Đánh giá kèm ảnh upload
- Admin duyệt review trước khi hiện (chỉ **xóa** review vi phạm sau)
- Yêu thích cho guest (localStorage)
- Gợi ý sản phẩm AI / “Mua kèm”

## Implementation Order

| Phase | Feature | Ưu tiên |
|-------|---------|---------|
| **1** | Lịch sử đơn trong Profile | Cao |
| **2** | Yêu thích (wishlist) | Trung bình |
| **3** | Đánh giá sản phẩm | Trung bình |

---

## Phase 1 — Lịch sử đơn trong Profile

### UX

- `/profile` có tab **Đơn hàng** (cùng tab **Thông tin** / **VIP** hiện có)
- Danh sách: mã đơn, ngày, tổng tiền, badge trạng thái
- Bấm đơn → panel/modal chi tiết: items, size, giá, địa chỉ, trạng thái
- Nút **Mua lại**: thêm các dòng còn tồn kho vào giỏ; báo SP hết hàng nếu có

### Data

- Reuse `fetchOrdersForCurrentUser()` (`lib/orders.ts`)
- Filter PB: `user_id` + fallback SĐT hồ sơ (logic đã có)
- Không cần collection mới

### API / Rules

- `orders` List/View: `@request.auth.id = user_id` hoặc rule hiện tại cho user đọc đơn của mình

---

## Phase 2 — Yêu thích (Wishlist)

### UX

- Icon ❤️ trên `ProductCard` và `ProductDetail` — toggle khi đã login
- Guest bấm → toast + link đăng nhập
- Tab **Yêu thích** trong Profile: grid sản phẩm, xóa, thêm giỏ
- Header ❤️ → `/profile?tab=wishlist` (hoặc badge số lượng)

### Data Model — collection `wishlists`

| Field | Type | Notes |
|-------|------|-------|
| `user_id` | Relation → users | required |
| `product_slug` | Text | required, unique per user |

Index unique: `(user_id, product_slug)`.

### API Rules

| Action | Rule |
|--------|------|
| List / View | `@request.auth.id = user_id` |
| Create | `@request.auth.id = user_id` |
| Delete | `@request.auth.id = user_id` |

### Architecture

```
lib/wishlist.ts           — toggle, list, isWishlisted
components/wishlist/      — WishlistButton, WishlistGrid
scripts/setup-wishlist-pocketbase.mjs
```

---

## Phase 3 — Đánh giá sản phẩm

### UX

- Trang SP: block **Đánh giá** — trung bình sao, danh sách review
- User đã mua + đơn **completed**/**delivered** chứa SP → form 1–5 sao + comment
- **Sau khi gửi → hiển thị ngay** trên trang SP (không chờ admin duyệt)
- Mỗi user tối đa **1 review / sản phẩm** (sửa được review của mình)
- Admin: tab hoặc section xóa review spam (không bắt buộc UI riêng v1 — có thể xóa trên PB Admin)

### Eligibility

```text
canReview(user, productSlug) =
  ∃ order WHERE order.user_id = user.id
    AND order.status IN (completed, delivered)
    AND order.items contains productSlug
    AND NOT EXISTS review WHERE review.user_id = user.id AND review.product_slug = productSlug
```

Cho phép **sửa** review đã có của chính user (không tạo duplicate).

### Data Model — collection `product_reviews`

| Field | Type | Notes |
|-------|------|-------|
| `user_id` | Relation → users | required |
| `product_slug` | Text | required |
| `order_id` | Relation → orders | optional audit |
| `rating` | Number | 1–5, required |
| `comment` | Text | max 1000 chars |
| `author_name` | Text | snapshot tên hiển thị |

Không dùng field `approved` trong v1 — mọi review public ngay.

### API Rules

| Action | Rule |
|--------|------|
| List / View | `""` (public đọc) |
| Create | `@request.auth.id != ""` + validate eligibility server-side |
| Update | `@request.auth.id = user_id` |
| Delete | `@request.auth.id = user_id` OR `@request.auth.role = "admin"` |

### Hiển thị storefront

- `ProductDetail`: section reviews + form (nếu eligible)
- `ProductCard` (optional v1): `★ 4.8 (12)` khi có ≥1 review
- Aggregate: tính `avg(rating)`, `count` khi fetch reviews (client hoặc helper)

### Architecture

```
lib/reviews.ts            — fetchReviews, submitReview, canUserReview, getReviewSummary
components/product/       — ProductReviews, ReviewForm, StarRating
scripts/setup-reviews-pocketbase.mjs
```

---

## Profile Layout (sau cả 3 phase)

```
/profile
  Tabs: [ Thông tin | VIP | Đơn hàng | Yêu thích ]
  ?tab=orders | wishlist | vip | profile (default)
```

Phase 1 chỉ thêm tab **Đơn hàng**; phase 2 thêm **Yêu thích**.

---

## Error Handling

| Case | Behavior |
|------|----------|
| Chưa login | Redirect login với `?next=` |
| PB thiếu collection | Toast hướng dẫn chạy setup script |
| Mua lại — SP hết hàng | Bỏ qua dòng đó + toast |
| Review không đủ điều kiện | Ẩn form, hiện “Mua và nhận hàng để đánh giá” |
| Duplicate review | Chuyển sang chế độ sửa |

---

## Testing

| Phase | Cases |
|-------|-------|
| 1 | User có đơn theo `user_id`; user chỉ có đơn theo SĐT; đơn trống; mua lại |
| 2 | Toggle wishlist; unique constraint; guest blocked |
| 3 | Eligible submit → hiện ngay; ineligible hidden; edit own; admin delete |

---

## Migration / Rollout

1. Phase 1: chỉ UI — verify `orders.user_id` trên PB
2. `node scripts/setup-wishlist-pocketbase.mjs`
3. `node scripts/setup-reviews-pocketbase.mjs`
4. Deploy từng phase; không phụ thuộc chéo giữa wishlist và reviews

---

## Open Decisions (resolved)

| Question | Decision |
|----------|----------|
| Lưu wishlist | PocketBase collection |
| Review moderation v1 | **Hiển thị ngay**, admin chỉ xóa khi cần |
| Thứ tự build | Đơn hàng → Yêu thích → Đánh giá |
| Guest wishlist | Không — bắt đăng nhập |
| 1 review / SP / user | Có — cho phép sửa |
