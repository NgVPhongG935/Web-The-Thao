"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Crown,
  History,
  ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  ShoppingCart,
  Star,
  Users,
} from "lucide-react";
import pb, { refreshAuth } from "@/lib/pocketbase";
import { isAdminUser } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { ProductManager } from "@/components/admin/ProductManager";
import { OrderManager } from "@/components/admin/OrderManager";
import { AccountManager } from "@/components/admin/AccountManager";
import { SubscriberManager } from "@/components/admin/SubscriberManager";
import { InventoryHistoryManager } from "@/components/admin/InventoryHistoryManager";
import { VipManager } from "@/components/admin/VipManager";
import { MediaManager } from "@/components/admin/MediaManager";
import { ReviewManager } from "@/components/admin/ReviewManager";
import { SupportInbox } from "@/components/admin/SupportInbox";
import { fetchAdminUnreadThreadCount } from "@/lib/support/threads";

const tabs = [
  { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { id: "products", label: "Sản phẩm", icon: Package },
  { id: "media", label: "Thư viện ảnh", icon: ImageIcon },
  { id: "inventory", label: "Lịch sử kho", icon: History },
  { id: "vip", label: "Khách VIP", icon: Crown },
  { id: "orders", label: "Đơn hàng", icon: ShoppingCart },
  { id: "reviews", label: "Đánh giá", icon: Star },
  { id: "support", label: "Hỗ trợ", icon: MessageCircle },
  { id: "newsletter", label: "Đăng ký ưu đãi", icon: Mail },
  { id: "accounts", label: "Quản lý tài khoản", icon: Users },
] as const;

type TabId = (typeof tabs)[number]["id"];

function readTabFromLocation(): TabId | null {
  if (typeof window === "undefined") return null;
  const requestedTab = new URLSearchParams(window.location.search).get("tab");
  if (!requestedTab) return null;
  if (requestedTab === "customers") return "accounts";
  return tabs.some((item) => item.id === requestedTab)
    ? (requestedTab as TabId)
    : null;
}

function readUserIdFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("userId");
}

export function AdminPanel() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [manualTab, setManualTab] = useState<TabId | null>(null);
  const [supportUserId, setSupportUserId] = useState<string | null>(null);
  const [supportBadge, setSupportBadge] = useState(0);
  const tab = manualTab ?? "overview";

  useEffect(() => {
    const requestedTab = readTabFromLocation();
    const userId = readUserIdFromLocation();
    if (userId) setSupportUserId(userId);
    if (!requestedTab) return;
    const timer = window.setTimeout(() => {
      setManualTab((current) => current ?? requestedTab);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    async function check() {
      if (!pb.authStore.isValid) {
        router.replace("/login?next=/admin");
        return;
      }
      await refreshAuth();
      if (!isAdminUser()) {
        router.replace("/profile?error=no-admin");
        return;
      }
      setReady(true);
    }
    void check();
  }, [router]);

  useEffect(() => {
    if (!ready) return;
    const refresh = () => void fetchAdminUnreadThreadCount().then(setSupportBadge);
    refresh();
    window.addEventListener("sportkick:support-changed", refresh);
    return () => window.removeEventListener("sportkick:support-changed", refresh);
  }, [ready]);

  const handleLogout = () => {
    pb.authStore.clear();
    router.replace("/login");
    router.refresh();
  };

  if (!ready) {
    return <p className="text-center py-20 text-muted-foreground text-sm">Đang kiểm tra quyền...</p>;
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 lg:gap-8 min-h-[70vh]">
      <aside className="md:w-56 shrink-0 md:min-h-[70vh] flex flex-col">
        <div className="flex flex-1 flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <p className="mb-3 px-2 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
            SPORTKICK Admin
          </p>
          <nav className="flex-1 space-y-0.5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setManualTab(t.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors",
                    active
                      ? "bg-primary/15 font-medium text-primary"
                      : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100",
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
                  <span className="flex-1 text-left">{t.label}</span>
                  {t.id === "support" && supportBadge > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-medium text-white tabular-nums">
                      {supportBadge > 9 ? "9+" : supportBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="mt-3 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-zinc-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        {tab === "overview" && (
          <AdminDashboard
            onViewOrders={() => setManualTab("orders")}
            onViewVip={() => setManualTab("vip")}
            onViewProducts={() => setManualTab("products")}
          />
        )}
        {tab === "products" && <ProductManager />}
        {tab === "media" && <MediaManager />}
        {tab === "inventory" && <InventoryHistoryManager />}
        {tab === "vip" && <VipManager />}
        {tab === "orders" && <OrderManager />}
        {tab === "reviews" && <ReviewManager />}
        {tab === "support" && <SupportInbox initialUserId={supportUserId} />}
        {tab === "newsletter" && <SubscriberManager />}
        {tab === "accounts" && <AccountManager />}
      </div>
    </div>
  );
}
