# Operations & Customer v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship admin dashboard (revenue/VIP/low stock), admin review moderation, customer review polish + card stars + wishlist UX, and in-app order status notifications on Profile.

**Architecture:** Extend PocketBase-backed libs (`lib/dashboard.ts`, `lib/reviews-admin.ts`, `lib/order-seen.ts`) and wire into existing admin/customer React components. No new PB collections; patch `product_reviews` deleteRule for admin. Customer review submit/edit/delete mostly exists — verify and connect batch star summaries.

**Tech Stack:** Next.js 16 (App Router), React 19, PocketBase JS SDK, Zustand, Tailwind, sonner toasts, timezone `Asia/Ho_Chi_Minh`.

## Global Constraints

- Revenue counts only `completed` and `delivered` orders.
- Low stock: size qty `0` = hết, `1–2` = sắp hết; max 10 alert rows on dashboard.
- VIP tiers hardcoded in `lib/vip/tiers.ts` — dashboard read-only stats only.
- Reviews public immediately; no admin approval queue.
- Order notifications in-app only (`localStorage`), same browser.
- PB list sort for new collections: prefer `sort: "-id"` (not `-created`).
- UI copy in Vietnamese; match existing admin dark styling.
- Verify with `npm run build` after each task (no automated test suite in repo).

**Spec:** `docs/superpowers/specs/2026-06-26-operations-customer-v2-design.md`

---

## File Map

| File | Responsibility |
|------|----------------|
| `lib/dashboard.ts` | `fetchDashboardStats()` — revenue buckets, status counts, VIP breakdown, low stock items |
| `lib/admin.ts` | Optionally re-export or delegate `fetchAdminStats` → dashboard |
| `components/admin/AdminDashboard.tsx` | New metric layout |
| `components/admin/OrderManager.tsx` | Read `?status=` from URL on mount |
| `lib/reviews-admin.ts` | Admin fetch/delete reviews |
| `components/admin/ReviewManager.tsx` | Admin review table UI |
| `components/admin/AdminPanel.tsx` | Add `reviews` tab |
| `scripts/setup-customer-pocketbase.mjs` | Patch deleteRule for admin |
| `lib/reviews.ts` | Add `getReviewSummariesForSlugs` |
| `components/product/ProductCard.tsx` | Optional `reviewSummary` prop |
| `components/product/ProductGrid.tsx` | Batch load summaries |
| `components/home/ProductSpotlight.tsx` | Batch load summaries |
| `components/product/CategoryPageContent.tsx` | Batch load summaries if grid parent |
| `components/layout/Header.tsx` | Wishlist count badge |
| `components/wishlist/WishlistButton.tsx` | Dispatch `sportkick:wishlist-changed` |
| `components/profile/ProfileWishlistTab.tsx` | Add-to-cart dialog |
| `lib/order-seen.ts` | localStorage seen-state helpers |
| `components/auth/ProfileContent.tsx` | Orders tab badge |
| `components/profile/ProfileOrdersTab.tsx` | Highlight unseen status changes |

---

### Task 1: Dashboard stats lib

**Files:**
- Create: `lib/dashboard.ts`
- Modify: `lib/admin.ts` (delegate `fetchAdminStats` or import re-use)

**Interfaces:**
- Produces:
  ```ts
  export interface LowStockItem {
    productId: string;
    productSlug: string;
    productName: string;
    size: string;
    quantity: number;
    level: "out" | "low";
  }
  export interface VipTierRow {
    tier: string;
    label: string;
    customerCount: number;
    totalLifetimeSpend: number;
  }
  export interface DashboardStats {
    revenueToday: number;
    revenue7d: number;
    revenue30d: number;
    revenueAllTime: number;
    ordersByStatus: Record<Order["status"], number>;
    vipBreakdown: VipTierRow[];
    lowStockItems: LowStockItem[];
    productCount: number;
    orderCount: number;
    customerCount: number;
    latestOrders: Order[];
  }
  export async function fetchDashboardStats(): Promise<DashboardStats>
  ```

- [ ] **Step 1: Create `lib/dashboard.ts`**

```ts
import pb from "@/lib/pocketbase";
import { dedupeOrdersByCode, mapOrder, mapProduct } from "@/lib/admin";
import { getTierLabel, VIP_TIER_LADDER, type VipTier } from "@/lib/vip/tiers";
import type { Order, StockBySize } from "@/lib/types";

const REVENUE_STATUSES = new Set<Order["status"]>(["completed", "delivered"]);
const TZ = "Asia/Ho_Chi_Minh";

function startOfTodayInTz(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return new Date(`${y}-${m}-${d}T00:00:00+07:00`);
}

function isRevenueOrder(o: Order) {
  return REVENUE_STATUSES.has(o.status);
}

function sumRevenue(orders: Order[], since?: Date) {
  return orders
    .filter((o) => isRevenueOrder(o) && (!since || new Date(o.createdAt) >= since))
    .reduce((s, o) => s + o.total, 0);
}

function collectLowStock(products: ReturnType<typeof mapProduct>[]) {
  const items: LowStockItem[] = [];
  for (const p of products) {
    const bySize: StockBySize | undefined = p.stockBySize;
    if (bySize && Object.keys(bySize).length > 0) {
      for (const [size, qty] of Object.entries(bySize)) {
        const q = Number(qty);
        if (q <= 2) {
          items.push({
            productId: p.id,
            productSlug: p.slug,
            productName: p.name,
            size,
            quantity: q,
            level: q <= 0 ? "out" : "low",
          });
        }
      }
    } else if ((p.stock ?? 0) <= 2) {
      items.push({
        productId: p.id,
        productSlug: p.slug,
        productName: p.name,
        size: "Tổng",
        quantity: p.stock ?? 0,
        level: (p.stock ?? 0) <= 0 ? "out" : "low",
      });
    }
  }
  return items
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 10);
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const [ordersRaw, productsRaw, usersRaw] = await Promise.all([
    pb.collection("orders").getFullList({ sort: "-id" }),
    pb.collection("products").getFullList({ sort: "-id" }),
    pb.collection("users").getFullList({ sort: "-id" }),
  ]);

  const { orders } = dedupeOrdersByCode(ordersRaw.map(mapOrder));
  const products = productsRaw.map(mapProduct);
  const customers = usersRaw.filter((u) => String(u.role ?? "") !== "admin");

  const todayStart = startOfTodayInTz();
  const d7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const ordersByStatus = {
    pending: 0,
    processing: 0,
    shipping: 0,
    completed: 0,
    cancelled: 0,
  } satisfies Record<Order["status"], number>;
  for (const o of orders) ordersByStatus[o.status]++;

  const tierKeys = ["none", "member", "silver", "gold", "diamond"] as const;
  const vipBreakdown: VipTierRow[] = tierKeys.map((tier) => {
    const rows = customers.filter((u) => String(u.vip_tier ?? "none") === tier);
    return {
      tier,
      label: getTierLabel(tier as VipTier),
      customerCount: rows.length,
      totalLifetimeSpend: rows.reduce((s, u) => s + Number(u.lifetime_spend ?? 0), 0),
    };
  });

  return {
    revenueToday: sumRevenue(orders, todayStart),
    revenue7d: sumRevenue(orders, d7),
    revenue30d: sumRevenue(orders, d30),
    revenueAllTime: sumRevenue(orders),
    ordersByStatus,
    vipBreakdown,
    lowStockItems: collectLowStock(products),
    productCount: products.length,
    orderCount: orders.length,
    customerCount: customers.length,
    latestOrders: orders.slice(0, 5),
  };
}
```

Note: export `mapOrder`/`mapProduct`/`dedupeOrdersByCode` from `lib/admin.ts` if currently private — or duplicate minimal mapping inside `dashboard.ts` to avoid circular imports. Prefer exporting helpers from `admin.ts`.

- [ ] **Step 2: Wire `fetchAdminStats`**

In `lib/admin.ts`, either replace body of `fetchAdminStats` with `fetchDashboardStats` mapping, or deprecate and update `AdminDashboard` import to `@/lib/dashboard`.

- [ ] **Step 3: Verify build**

Run: `npm run build`  
Expected: PASS

---

### Task 2: AdminDashboard UI

**Files:**
- Modify: `components/admin/AdminDashboard.tsx`

**Interfaces:**
- Consumes: `fetchDashboardStats()` from Task 1

- [ ] **Step 1: Update state type to `DashboardStats`**

Replace single `revenue` metric with 4 revenue cards: Hôm nay, 7 ngày, 30 ngày, All-time.

- [ ] **Step 2: Add order status row**

5 clickable cells. On click:

```ts
router.push(`/admin?tab=orders&status=${status}`);
```

Use `useRouter` from `next/navigation`.

- [ ] **Step 3: Add VIP table + low stock list**

VIP table: map `stats.vipBreakdown`. Footnote linking to VIP tab.  
Low stock: list `stats.lowStockItems` with red/amber badges; link `onClick={() => router.push("/admin?tab=products")}`.

- [ ] **Step 4: Keep latest orders + seed demo**

Preserve existing seed block at bottom.

- [ ] **Step 5: Verify build**

Run: `npm run build`  
Manual: open `/admin` → overview shows new sections.

---

### Task 3: OrderManager URL status filter

**Files:**
- Modify: `components/admin/OrderManager.tsx`

**Interfaces:**
- Consumes: URL `?status=pending|processing|...`

- [ ] **Step 1: Read status from URL on mount**

```ts
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const s = params.get("status");
  if (s && ORDER_FLOW.includes(s as OrderFlowStatus)) {
    setStatusFilter(s as OrderFlowStatus);
  }
}, []);
```

- [ ] **Step 2: Verify**

Manual: click dashboard status cell → OrderManager opens with filter applied.

---

### Task 4: Admin reviews — lib + PB rule

**Files:**
- Create: `lib/reviews-admin.ts`
- Modify: `scripts/setup-customer-pocketbase.mjs`
- Modify: `note`

**Interfaces:**
- Produces:
  ```ts
  export async function fetchAllReviews(opts?: {
    slug?: string;
    rating?: number;
  }): Promise<ProductReview[]>
  export async function deleteReviewAsAdmin(id: string): Promise<void>
  ```

- [ ] **Step 1: Create `lib/reviews-admin.ts`**

```ts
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
```

Export `mapReview` from `lib/reviews.ts` (currently private — rename to exported or duplicate thin mapper).

- [ ] **Step 2: Patch setup script deleteRule**

In `scripts/setup-customer-pocketbase.mjs`, add `patchCollectionRules` for existing `product_reviews`:

```js
const ADMIN_DELETE_RULE =
  '@request.auth.id = user_id || @request.auth.role = "admin"';
// after ensureCollection, if collection exists, PATCH deleteRule
```

Add note line for manual PB update if script already ran.

- [ ] **Step 3: Run script**

```bash
node scripts/setup-customer-pocketbase.mjs
```

- [ ] **Step 4: Verify build**

`npm run build`

---

### Task 5: ReviewManager UI + AdminPanel tab

**Files:**
- Create: `components/admin/ReviewManager.tsx`
- Modify: `components/admin/AdminPanel.tsx`

- [ ] **Step 1: Build `ReviewManager.tsx`**

Pattern: copy table/filter style from `InventoryHistoryManager.tsx` or `OrderManager.tsx`.

State: `reviews`, `slugQuery`, `ratingFilter`, `loading`.  
Load via `fetchAllReviews`. Delete with `confirm()` + `deleteReviewAsAdmin`.  
Columns: sao, author, slug, comment excerpt (80 chars), date, actions (Xóa, Xem SP).

- [ ] **Step 2: Add tab to AdminPanel**

```ts
{ id: "reviews", label: "Đánh giá" },
// ...
{tab === "reviews" && <ReviewManager />}
```

- [ ] **Step 3: Manual test**

Admin deletes another user's review → success. Customer can still delete own on product page.

---

### Task 6: Verify customer reviews (Phase 3a)

**Files:**
- Modify (only if gaps): `components/product/ProductReviews.tsx`, `lib/reviews.ts`

**Interfaces:**
- Consumes: existing `submitProductReview`, `deleteMyReview`, `canUserReviewProduct`

- [ ] **Step 1: Audit existing flow**

Confirm `ProductDetail` renders `<ProductReviews />`. Read `canUserReviewProduct` — must return `true` when `getMyReviewForProduct` exists (edit/delete path).

- [ ] **Step 2: Fix gaps if any**

- Export `mapReview` if needed by admin lib
- Ensure delete button only shows when `myReview` set
- After delete, `setCanReview` stays true if user still eligible to re-review (spec: after delete, can submit again if still has completed order)

Update `canUserReviewProduct` if delete should allow re-submit:

```ts
if (existing) return true; // edit mode
// no existing → check orders
```

After delete, `existing` is null → order check allows new review. OK.

- [ ] **Step 3: Manual test**

Login as customer with completed order → submit review → appears immediately → edit → delete.

---

### Task 7: Review summaries on ProductCard

**Files:**
- Modify: `lib/reviews.ts`
- Modify: `components/product/ProductCard.tsx`
- Modify: `components/product/ProductGrid.tsx`
- Modify: `components/home/ProductSpotlight.tsx`
- Modify: `components/product/CategoryPageContent.tsx` (if applicable)

**Interfaces:**
- Produces:
  ```ts
  export async function getReviewSummariesForSlugs(
    slugs: string[],
  ): Promise<Map<string, ReviewSummary>>
  ```

- [ ] **Step 1: Add helper in `lib/reviews.ts`**

```ts
export async function getReviewSummariesForSlugs(slugs: string[]) {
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
    // empty map
  }
  return map;
}
```

- [ ] **Step 2: Extend ProductCard**

```tsx
interface ProductCardProps {
  product: Product;
  reviewSummary?: ReviewSummary;
}
// below name:
{reviewSummary && reviewSummary.count > 0 && (
  <p className="text-xs text-muted-foreground flex items-center gap-1">
    ★ {reviewSummary.average} ({reviewSummary.count})
  </p>
)}
```

- [ ] **Step 3: Batch in ProductGrid**

```tsx
const [summaries, setSummaries] = useState<Map<string, ReviewSummary>>(new Map());
useEffect(() => {
  void getReviewSummariesForSlugs(merged.map((p) => p.slug)).then(setSummaries);
}, [merged]);
// pass reviewSummary={summaries.get(product.slug)}
```

Repeat in `ProductSpotlight` and category grid parent.

- [ ] **Step 4: Verify**

Product with reviews shows stars on category/home grids.

---

### Task 8: Wishlist header badge

**Files:**
- Modify: `components/layout/Header.tsx`
- Modify: `components/wishlist/WishlistButton.tsx`
- Modify: `components/profile/ProfileWishlistTab.tsx` (dispatch event on remove)

**Interfaces:**
- Event name: `sportkick:wishlist-changed`

- [ ] **Step 1: Dispatch from WishlistButton**

After successful toggle:

```ts
window.dispatchEvent(new CustomEvent("sportkick:wishlist-changed"));
```

Also dispatch from `ProfileWishlistTab` after remove.

- [ ] **Step 2: Header badge**

```tsx
const [wishlistCount, setWishlistCount] = useState(0);

const refreshWishlistCount = useCallback(async () => {
  if (!pb.authStore.isValid) { setWishlistCount(0); return; }
  try {
    const entries = await fetchMyWishlist();
    setWishlistCount(entries.length);
  } catch { setWishlistCount(0); }
}, []);

useEffect(() => {
  void refreshWishlistCount();
  const onAuth = () => void refreshWishlistCount();
  const onWishlist = () => void refreshWishlistCount();
  const unsub = pb.authStore.onChange(onAuth);
  window.addEventListener("sportkick:wishlist-changed", onWishlist);
  return () => { unsub(); window.removeEventListener("sportkick:wishlist-changed", onWishlist); };
}, [refreshWishlistCount]);
```

Render badge on heart link mirroring cart badge markup.

- [ ] **Step 3: Manual test**

Toggle wishlist → header count updates without full page reload.

---

### Task 9: Add to cart from wishlist

**Files:**
- Modify: `components/profile/ProfileWishlistTab.tsx`
- Create (optional): `components/profile/WishlistAddToCartDialog.tsx`

- [ ] **Step 1: Add dialog component**

Props: `product: Product`, `open`, `onClose`.  
Load `stockBySize` via `getStockBySizeForSlug`. Render size buttons; on pick:

```ts
const added = addItem({ productId, slug, name, image, size, price, basePrice }, lineStock);
if (added) { toast.success("Đã thêm vào giỏ"); openCart(); onClose(); }
```

- [ ] **Step 2: Add button per card in ProfileWishlistTab**

```tsx
<Button size="sm" onClick={() => setPickerProduct(product)}>Thêm giỏ</Button>
```

- [ ] **Step 3: Manual test**

Wishlist tab → pick size → cart opens with item.

---

### Task 10: In-app order notifications

**Files:**
- Create: `lib/order-seen.ts`
- Modify: `components/auth/ProfileContent.tsx`
- Modify: `components/profile/ProfileOrdersTab.tsx`

**Interfaces:**
- Produces:
  ```ts
  export function loadOrderSeen(userId: string): Record<string, OrderStatus>
  export function saveOrderSeen(userId: string, map: Record<string, OrderStatus>): void
  export function markOrdersSeen(userId: string, orders: Order[]): void
  export function getUnseenUpdates(
    orders: Order[],
    seen: Record<string, OrderStatus>,
  ): Array<{ order: Order; previousStatus: OrderStatus }>
  export function seedUnseenOrders(
    orders: Order[],
    seen: Record<string, OrderStatus>,
  ): Record<string, OrderStatus>
  ```

- [ ] **Step 1: Create `lib/order-seen.ts`**

```ts
import type { Order, OrderStatus } from "@/lib/types";

const prefix = "sportkick-order-seen-";

export function loadOrderSeen(userId: string): Record<string, OrderStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${prefix}${userId}`);
    return raw ? (JSON.parse(raw) as Record<string, OrderStatus>) : {};
  } catch {
    return {};
  }
}

export function saveOrderSeen(userId: string, map: Record<string, OrderStatus>) {
  localStorage.setItem(`${prefix}${userId}`, JSON.stringify(map));
}

export function seedUnseenOrders(orders: Order[], seen: Record<string, OrderStatus>) {
  const next = { ...seen };
  for (const o of orders) {
    if (!(o.orderCode in next)) next[o.orderCode] = o.status;
  }
  return next;
}

export function getUnseenUpdates(orders: Order[], seen: Record<string, OrderStatus>) {
  return orders
    .filter((o) => o.orderCode in seen && seen[o.orderCode] !== o.status)
    .map((o) => ({ order: o, previousStatus: seen[o.orderCode]! }));
}

export function markOrdersSeen(userId: string, orders: Order[]) {
  const seen = loadOrderSeen(userId);
  for (const o of orders) seen[o.orderCode] = o.status;
  saveOrderSeen(userId, seen);
}
```

- [ ] **Step 2: ProfileContent badge**

On load orders (or delegate to child), compute unseen count. Show on **Đơn hàng** tab label.

Pass `unseenOrderCodes` set to `ProfileOrdersTab`.

When user switches to `tab === "orders"`, call `markOrdersSeen` and clear badge.

- [ ] **Step 3: ProfileOrdersTab highlights**

For orders in `unseenOrderCodes`, show `Badge` "Cập nhật" and optional `{orderStatusLabel(prev)} → {orderStatusLabel(cur)}`.

- [ ] **Step 4: Manual test**

1. Place order as customer, note status `pending`
2. Open profile orders tab once (seeds seen)
3. Admin changes to `shipping`
4. Customer reopens profile → badge on tab + highlight on order
5. Open orders tab → badge clears

- [ ] **Step 5: Final build**

Run: `npm run build`  
Expected: PASS

---

## Spec Coverage Checklist

| Spec requirement | Task |
|------------------|------|
| Revenue today/7d/30d/all-time | 1, 2 |
| Order status breakdown + click filter | 2, 3 |
| VIP breakdown read-only | 1, 2 |
| Low stock alerts ≤2 / =0 | 1, 2 |
| Admin review tab + delete | 4, 5 |
| PB admin deleteRule | 4 |
| Customer submit/edit/delete review | 6 |
| Stars on ProductCard | 7 |
| Wishlist header badge | 8 |
| Add to cart from wishlist | 9 |
| In-app order notifications | 10 |

## Manual Test Checklist (end-to-end)

- [ ] Admin dashboard metrics populate with real PB data
- [ ] Dashboard status click filters orders
- [ ] Admin deletes spam review; gone from product page
- [ ] Customer submits/edits/deletes own review
- [ ] Product cards show ★ average (count)
- [ ] Wishlist badge syncs on toggle
- [ ] Wishlist add-to-cart works with size picker
- [ ] Order status change shows profile badge then clears on view

---

## Execution Handoff

Plan saved. Two execution options:

**1. Subagent-Driven (recommended)** — fresh subagent per task, review between tasks

**2. Inline Execution** — implement tasks in this session with checkpoints

Which approach?
