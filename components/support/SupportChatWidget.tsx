"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Headset, X } from "lucide-react";import { toast } from "sonner";
import { ClearChatDialog } from "@/components/support/ClearChatDialog";
import { SupportChatPanel } from "@/components/support/SupportChatPanel";
import pb from "@/lib/pocketbase";
import { requestClearThread } from "@/lib/support/client";
import {
  fetchCustomerUnreadCount,
  getOrCreateThreadForCurrentUser,
} from "@/lib/support/threads";
import { subscribeToThreadMeta } from "@/lib/support/subscribe";
import type { SupportThread } from "@/lib/support/types";
import { cn } from "@/lib/utils";

export function SupportChatWidget() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const refreshUnread = useCallback(async () => {
    const count = await fetchCustomerUnreadCount();
    setUnread(count);
  }, []);

  const loadThread = useCallback(async () => {
    if (!pb.authStore.isValid) {
      setThread(null);
      setUnread(0);
      return;
    }
    setLoading(true);
    try {
      const t = await getOrCreateThreadForCurrentUser();
      setThread(t);
      setUnread(t?.unreadByCustomer ?? 0);
    } catch {
      setThread(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoggedIn(pb.authStore.isValid);
    void loadThread();
    const unsub = pb.authStore.onChange(() => {
      setLoggedIn(pb.authStore.isValid);
      void loadThread();
    });
    const onSupport = () => void refreshUnread();
    window.addEventListener("sportkick:support-changed", onSupport);
    return () => {
      unsub();
      window.removeEventListener("sportkick:support-changed", onSupport);
    };
  }, [loadThread, refreshUnread]);

  useEffect(() => {
    if (!thread?.id || open) return;
    return subscribeToThreadMeta(thread.id, () => void refreshUnread());
  }, [thread?.id, open, refreshUnread]);

  const handleClearAndClose = async () => {
    if (!thread?.id) {
      setOpen(false);
      setCloseDialogOpen(false);
      return;
    }
    setDeleting(true);
    try {
      const ok = await requestClearThread(thread.id);
      if (!ok) {
        toast.error("Không xóa được cuộc trò chuyện");
        return;
      }
      const fresh = await getOrCreateThreadForCurrentUser();
      setThread(fresh);
      setUnread(0);
      setOpen(false);
      setCloseDialogOpen(false);
      toast.success("Đã xóa cuộc trò chuyện");
    } finally {
      setDeleting(false);
    }
  };

  if (pathname.startsWith("/admin")) return null;

  const handleToggle = () => {
    if (!loggedIn) {
      toast.info("Đăng nhập để chat với hỗ trợ");
      router.push(`/login?next=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    if (!open) void loadThread();
    setOpen((v) => !v);
    if (!open) setUnread(0);
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      <ClearChatDialog
        open={closeDialogOpen}
        onOpenChange={setCloseDialogOpen}
        deleting={deleting}
        showCloseOnly
        onCloseOnly={() => setOpen(false)}
        onDelete={handleClearAndClose}
      />

      {open && loggedIn && (
        <div className="mb-3 w-[min(100vw-2rem,380px)] h-[min(70vh,520px)] flex flex-col rounded-2xl border border-border bg-card shadow-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 bg-muted/40">
            <div>
              <p className="text-sm font-medium">Hỗ trợ SPORTKICK</p>
              <p className="text-[11px] text-muted-foreground">
                {thread
                  ? thread.escalatedToHuman
                    ? "Nhân viên sẽ phản hồi sớm"
                    : "Trợ lý AI đang online"
                  : "Đang kết nối..."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCloseDialogOpen(true)}
              className="rounded-full p-1.5 hover:bg-muted transition-colors"
              aria-label="Đóng chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {loading || !thread ? (
            <p className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
              {loading ? "Đang mở hội thoại..." : "Không tải được chat"}
            </p>
          ) : (
            <SupportChatPanel
              threadId={thread.id}
              threadMeta={thread}
              viewerRole="customer"
              onThreadUpdate={setThread}
              compact
              className="flex-1 min-h-0"
            />
          )}
        </div>
      )}

      <button
        type="button"
        onClick={handleToggle}
        className={cn(
          "relative flex h-14 w-14 items-center justify-center rounded-full",
          "bg-gradient-to-br from-primary via-primary to-emerald-600 text-primary-foreground",
          "shadow-[0_10px_40px_-8px] shadow-primary/50 ring-2 ring-white/10",
          "transition-all duration-200 hover:scale-105 hover:shadow-primary/60 active:scale-95",
          open && "ring-primary/40",
        )}
        aria-label="Mở chat hỗ trợ"
      >
        <Headset className="h-6 w-6" strokeWidth={1.75} />        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}
