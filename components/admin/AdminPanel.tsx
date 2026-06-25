"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import pb, { refreshAuth } from "@/lib/pocketbase";
import { isAdminUser } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { ProductManager } from "@/components/admin/ProductManager";
import { OrderManager } from "@/components/admin/OrderManager";
import { AccountManager } from "@/components/admin/AccountManager";
import { InventoryHistoryManager } from "@/components/admin/InventoryHistoryManager";

const tabs = [
  { id: "overview", label: "Tổng quan" },
  { id: "products", label: "Sản phẩm" },
  { id: "inventory", label: "Lịch sử kho" },
  { id: "orders", label: "Đơn hàng" },
  { id: "accounts", label: "Quản lý tài khoản" },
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

export function AdminPanel() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [manualTab, setManualTab] = useState<TabId | null>(null);
  const tab = manualTab ?? "overview";

  useEffect(() => {
    const requestedTab = readTabFromLocation();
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

  if (!ready) {
    return <p className="text-center py-20 text-muted-foreground text-sm">Đang kiểm tra quyền...</p>;
  }

  return (
    <div className="flex flex-col md:flex-row gap-8 min-h-[70vh]">
      <aside className="md:w-52 shrink-0 space-y-1">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-3 px-2">
          SPORTKICK Admin
        </p>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setManualTab(t.id)}
            className={cn(
              "w-full text-left px-3 py-2 text-sm rounded-sm transition-colors",
              tab === t.id
                ? "bg-muted font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
            )}
          >
            {t.label}
          </button>
        ))}
      </aside>

      <div className="flex-1 min-w-0">
        {tab === "overview" && <AdminDashboard onViewOrders={() => setManualTab("orders")} />}
        {tab === "products" && <ProductManager />}
        {tab === "inventory" && <InventoryHistoryManager />}
        {tab === "orders" && <OrderManager />}
        {tab === "accounts" && <AccountManager />}
      </div>
    </div>
  );
}
