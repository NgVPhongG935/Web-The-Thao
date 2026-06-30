# VIP Member — Design Spec

**Date:** 2026-06-26  
**Project:** SPORTKICK (Next.js + PocketBase)  
**Status:** Approved (brainstorming)

## Summary

Hệ thống VIP member cho khách hàng thân thiết: tự động lên hạng theo tổng chi tiêu tích lũy, admin có thể gán/khóa hạng thủ công. Giảm giá VIP **tự áp dụng** khi khách **đã đăng nhập** tại checkout — không cần nhập mã. Giảm luôn tính trên **giá gốc** (`price`), **bỏ qua** `sale_price`.

## Goals

- Khuyến khích khách quay lại mua nhiều
- Hiển thị rõ hạng VIP và tiết kiệm được bao nhiêu
- Admin quản lý và can thiệp hạng khi cần
- Lưu audit trên đơn hàng (hạng + % + số tiền giảm lúc đặt)

## Non-Goals (v1)

- Mã giảm giá nhập tay / chia sẻ
- Cấu hình ngưỡng hạng trên admin UI (hardcode trong code)
- VIP theo danh mục sản phẩm riêng lẻ
- Điểm VIP hết hạn theo thời gian
- Guest checkout được giảm VIP

## VIP Tiers

| Hạng | `vip_tier` value | Ngưỡng `lifetime_spend` | Giảm trên `price` |
|------|------------------|-------------------------|-------------------|
| Không VIP | `none` | < 11.000.000đ | 0% |
| Member | `member` | ≥ 11.000.000đ | 3% |
| Silver | `silver` | ≥ 15.000.000đ | 7% |
| Gold | `gold` | ≥ 25.000.000đ | 12% |
| Diamond | `diamond` | ≥ 40.000.000đ | 20% |

Ngưỡng và phần trăm định nghĩa tập trung trong `lib/vip/tiers.ts`.

## Tier Assignment Rules

### Tự động

1. Chỉ đơn trạng thái **`completed`** hoặc **`delivered`** được cộng vào `lifetime_spend`.
2. Khi đơn chuyển sang một trong hai trạng thái trên: `lifetime_spend += order.total` (sau giảm VIP).
3. Gọi `recalculateVipTier(userId)` nếu `vip_locked = false`.
4. Khi đơn **`cancelled`** sau khi đã được tính vào spend: trừ `order.total` khỏi `lifetime_spend`, tính lại hạng (trừ khi `vip_locked`).

### Admin thủ công

- Admin gán hạng + bật `vip_locked = true` + set `vip_locked_tier`.
- Khi `vip_locked = true`, hệ thống **không** tự đổi `vip_tier` khi có đơn mới.
- Admin **mở khóa** (`vip_locked = false`) → tính lại hạng từ `lifetime_spend`.

## Pricing Rules

### Giỏ hàng & checkout (đã đăng nhập)

```
unitPrice     = product.price          // bỏ qua sale_price
lineTotal     = unitPrice × quantity
subtotal      = Σ lineTotal
vipPercent    = tierPercent(user.vip_tier)
vipDiscount   = round(subtotal × vipPercent / 100)
total         = subtotal - vipDiscount
```

### Chưa đăng nhập

- `vipPercent = 0`, giá item vẫn dùng logic hiện tại của storefront (có thể hiển thị `sale_price` trên catalog — chỉ checkout VIP dùng `price` gốc).

### Snapshot giỏ hàng

- Khi thêm vào giỏ cho user đã login (hoặc tại checkout): lưu `price` gốc vào cart item, không `sale_price`.
- Tier tính tại **thời điểm submit đơn**, không tại lúc thêm giỏ.

## Data Model (PocketBase)

### `users` — fields mới

| Field | Type | Notes |
|-------|------|-------|
| `vip_tier` | Select | `none`, `member`, `silver`, `gold`, `diamond` — default `none` |
| `lifetime_spend` | Number | Integer VND, default `0` |
| `vip_locked` | Bool | default `false` |
| `vip_locked_tier` | Select | same values as `vip_tier`, optional when unlocked |

**API rules:** user chỉ đọc field VIP của chính mình; admin đọc/ghi tất cả.

### `orders` — fields mới

| Field | Type | Notes |
|-------|------|-------|
| `subtotal` | Number | Tổng trước giảm VIP |
| `vip_tier_applied` | Select | Hạng tại lúc đặt |
| `vip_discount_percent` | Number | 0–20 |
| `vip_discount_amount` | Number | VND |
| `total` | Number | Đã có — cập nhật = subtotal - vip_discount_amount |

`order.items` giữ snapshot `price` đã dùng (giá gốc khi VIP áp dụng).

## Architecture

```
lib/vip/
  tiers.ts        — constants, resolveTierFromSpend(), getTierPercent()
  pricing.ts      — applyVipDiscount(cartItems, tier)
  recalculate.ts  — updateUserSpendAndTier(), onOrderStatusChange()

lib/admin/vip.ts  — fetchVipMembers(), setVipTierManual(), unlockVipTier()

components/
  checkout/       — hiển thị dòng giảm VIP
  cart/           — hiển thị tiết kiệm VIP (logged in)
  auth/ProfileContent — badge hạng + progress tới hạng kế
  admin/VipManager.tsx — quản lý khách VIP
```

## User Flows

### Checkout (logged in)

1. Load profile → `vip_tier`
2. Tính subtotal từ `price` gốc
3. Hiển thị: Subtotal, Giảm VIP (X%), Tổng thanh toán
4. `submitOrder` gửi kèm `subtotal`, `vip_*`, `total`
5. Lưu order; **chưa** cộng `lifetime_spend` (chờ hoàn tất)

### Order complete → tier upgrade

1. Admin / hook đổi status → `completed` hoặc `delivered`
2. `onOrderStatusChange` cộng `order.total` vào `lifetime_spend`
3. Nếu không locked → `recalculateVipTier`

### Profile

- Hiển thị hạng hiện tại, % giảm, `lifetime_spend`
- Progress bar: còn bao nhiêu để lên hạng kế tiếp

## Admin UI

Tab **Khách VIP** trong admin panel:

- Bảng: tên, email, hạng, chi tiêu tích lũy, khóa tay?
- Actions: Gán hạng + khóa, Mở khóa & tính lại
- Dashboard widget (optional v1): đếm user theo hạng

## Error Handling

- User locked nhưng `vip_locked_tier` trống → fallback `vip_tier` hiện tại
- `lifetime_spend` âm sau trừ đơn hủy → clamp về `0`
- Submit order khi tier thay đổi giữa load trang và submit → server validate tier lại từ PB auth record

## Testing

| Case | Expected |
|------|----------|
| Guest checkout | 0% VIP |
| Member user, subtotal 500k | 3% off price base |
| Product có sale_price 800k, price 1M | VIP tính trên 1M |
| Order completed +2M spend | lifetime_spend tăng, tier recalc |
| Order cancelled after counted | spend trừ lại, tier recalc |
| vip_locked + manual gold | auto recalc bị bỏ qua |
| Unlock manual | tier từ lifetime_spend |

Unit tests: `lib/vip/tiers.ts`, `lib/vip/pricing.ts`.

## Migration / Rollout

1. Thêm fields PB (`users`, `orders`)
2. Backfill `lifetime_spend` từ orders completed/delivered hiện có (script một lần)
3. Backfill `vip_tier` từ spend
4. Deploy checkout + admin UI

## Open Decisions (resolved)

| Question | Decision |
|----------|----------|
| Lên hạng | Auto + admin khóa tay |
| Mã giảm | Không — tự áp dụng |
| Số hạng | 4 (Member → Diamond) |
| Điều kiện auto | Tổng chi tiêu |
| Stack sale_price | Không — VIP trên `price` gốc |
