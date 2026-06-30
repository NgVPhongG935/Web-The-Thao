import type { VipTier } from "@/lib/vip/tiers";

export type CategorySlug =
  | "giay-da-banh"
  | "ao-dau"
  | "bong"
  | "phu-kien"
  | "giam-gia"
  | "hang-moi"
  | "tre-em";

export type SurfaceType = "FG" | "AG" | "TF" | "SG" | "IC";

export interface Category {
  slug: CategorySlug;
  name: string;
  description: string;
  image: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  price: number;
  salePrice?: number;
  category: CategorySlug;
  images: string[];
  sizes: string[];
  surface?: SurfaceType;
  tags: string[];
  description: string;
  specs: Record<string, string>;
  isNew?: boolean;
  createdAt: string;
  /** Tồn kho theo size từ PocketBase */
  stockBySize?: StockBySize;
  /** Tổng tồn (hiển thị) — derived từ stockBySize */
  stock?: number;
}

export type StockBySize = Record<string, number>;

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  size: string;
  price: number;
  quantity: number;
  /** Giá gốc (price) — dùng tính VIP, bỏ qua sale_price */
  basePrice?: number;
  /** Snapshot tồn kho size này lúc thêm giỏ */
  stock?: number;
}

export type OrderStatus =
  | "pending"
  | "processing"
  | "shipping"
  | "completed"
  | "cancelled"
  | "paid"
  | "confirmed"
  | "delivered";

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  phone: string;
  address: string;
  note?: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  /** PocketBase users.id — gắn khi khách đặt hàng đã đăng nhập */
  userId?: string;
  /** true khi đã có trên PocketBase — đơn local chỉ giữ khi false */
  pbSynced?: boolean;
  /** true khi hệ thống đã trừ tồn kho cho đơn này */
  stockDeducted?: boolean;
  /** Tổng trước giảm VIP */
  subtotal?: number;
  vipTierApplied?: VipTier;
  vipDiscountPercent?: number;
  vipDiscountAmount?: number;
  promoCode?: string;
  promoDiscountPercent?: number;
  promoDiscountAmount?: number;
  paymentMethod?: string;
  /** Đơn đã cộng vào lifetime_spend */
  spendCounted?: boolean;
}

export interface OrderStatusHistoryItem {
  id: string;
  orderId: string;
  orderCode: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  editedByUserId?: string;
  editedByName: string;
  editedByEmail?: string;
  editedAt: string;
}

export type InventoryHistoryReason =
  | "order_deduct"
  | "order_cancel_restore"
  | "admin_manual_adjust"
  | "stock_import"
  | "stock_export";

export type InventoryHistoryDirection = "in" | "out";

export interface InventoryHistoryActorInput {
  userId?: string;
  name?: string;
  email?: string;
}

export interface InventoryHistoryItem {
  id: string;
  productId?: string;
  productSlug: string;
  productName: string;
  orderId?: string;
  orderCode?: string;
  size: string;
  quantity: number;
  direction: InventoryHistoryDirection;
  reason: InventoryHistoryReason;
  stockBefore: number;
  stockAfter: number;
  actorUserId?: string;
  actorName?: string;
  actorEmail?: string;
  note?: string;
  createdAt: string;
}

export interface AdminOrderDetail extends Order {
  statusHistory: OrderStatusHistoryItem[];
  inventoryHistory?: InventoryHistoryItem[];
}
