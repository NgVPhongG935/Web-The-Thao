"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { SupportChatPanel } from "@/components/support/SupportChatPanel";
import {
  getOrCreateThread,
  isSupportCollectionMissing,
  listThreadsForAdmin,
  markThreadRead,
} from "@/lib/support/threads";
import type { SupportThread } from "@/lib/support/types";
import { pbErrorMessage } from "@/lib/pocketbase";
import { cn } from "@/lib/utils";

export function SupportInbox({ initialUserId }: { initialUserId?: string | null }) {
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<SupportThread | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const loadThreads = useCallback(async (q?: string) => {
    try {
      const list = await listThreadsForAdmin(q);
      setThreads(list);
      return list;
    } catch (err) {
      const msg = pbErrorMessage(err);
      toast.error(
        isSupportCollectionMissing(err)
          ? "Chạy: node scripts/setup-support-pocketbase.mjs"
          : (msg ?? "Không tải được inbox"),
        { duration: 8000 },
      );
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!initialUserId) return;
    const userId = initialUserId;
    async function openUser() {
      try {
        const thread = await getOrCreateThread(userId);
        setSelected(thread);
        setMobileShowChat(true);
        void loadThreads();
      } catch (err) {
        const msg = pbErrorMessage(err);
        if (msg) toast.error(msg);
      }
    }
    void openUser();
  }, [initialUserId, loadThreads]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadThreads(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, loadThreads]);

  useEffect(() => {
    const onSupport = () => void loadThreads(search);
    window.addEventListener("sportkick:support-changed", onSupport);
    return () => window.removeEventListener("sportkick:support-changed", onSupport);
  }, [loadThreads, search]);

  const selectThread = (thread: SupportThread) => {
    setSelected(thread);
    setMobileShowChat(true);
    void markThreadRead(thread.id, "admin").catch(() => {});
  };

  const inboxList = (
    <div className="flex flex-col min-h-0 h-full">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm tên hoặc email..."
          className="pl-9 rounded-full bg-white/[0.04] border-white/10"
        />
      </div>
      <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
        {loading ? (
          <div className="flex justify-center py-12 text-muted-foreground text-sm">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Đang tải...
          </div>
        ) : threads.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center px-2">
            Chưa có hội thoại nào.
          </p>
        ) : (
          threads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              onClick={() => selectThread(thread)}
              className={cn(
                "w-full text-left rounded-xl px-3 py-3 transition-colors border",
                selected?.id === thread.id
                  ? "border-white/20 bg-white/[0.08]"
                  : "border-transparent hover:bg-white/[0.04]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-sm text-zinc-100 truncate">
                    {thread.customerName}
                  </p>
                  <p className="text-xs text-zinc-500 truncate">{thread.customerEmail}</p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {thread.escalatedToHuman && (
                    <span className="rounded-full bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 text-[9px] font-medium text-amber-200">
                      Cần nhân viên
                    </span>
                  )}
                  {thread.unreadByAdmin > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white">
                      {thread.unreadByAdmin > 9 ? "9+" : thread.unreadByAdmin}
                    </span>
                  )}
                </div>
              </div>
              {thread.lastMessagePreview && (
                <p className="mt-1.5 text-xs text-zinc-400 truncate">{thread.lastMessagePreview}</p>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );

  const chatPane = selected ? (
    <div className="flex flex-col min-h-0 h-full rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
      <div className="border-b border-white/10 px-4 py-3 flex items-center gap-2">
        <button
          type="button"
          className="md:hidden rounded-full p-1.5 hover:bg-white/10"
          onClick={() => setMobileShowChat(false)}
          aria-label="Quay lại danh sách"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <p className="font-medium text-sm text-zinc-100 truncate">{selected.customerName}</p>
          <p className="text-xs text-zinc-500 truncate">
            {selected.escalatedToHuman ? "Đã chuyển nhân viên" : "AI đang hỗ trợ"} ·{" "}
            {selected.customerEmail}
          </p>
        </div>
      </div>
      <SupportChatPanel
        threadId={selected.id}
        threadMeta={selected}
        viewerRole="admin"
        onThreadUpdate={(t) => {
          setSelected(t);
          setThreads((prev) => prev.map((item) => (item.id === t.id ? t : item)));
        }}
        className="flex-1 min-h-0 px-2 pb-2"
      />
    </div>
  ) : (
    <div className="hidden md:flex flex-1 items-center justify-center rounded-2xl border border-dashed border-white/10 text-sm text-zinc-500">
      Chọn hội thoại để trả lời khách
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] uppercase tracking-wider text-zinc-500">Hỗ trợ khách</p>
        <h2 className="font-heading text-xl font-semibold text-zinc-50 mt-1">Inbox chat</h2>
      </div>

      <div className="grid md:grid-cols-[280px_1fr] gap-4 min-h-[520px]">
        <div className={cn("min-h-0", mobileShowChat ? "hidden md:block" : "block")}>
          {inboxList}
        </div>
        <div className={cn("min-h-[480px]", !mobileShowChat && "hidden md:block")}>{chatPane}</div>
      </div>
    </div>
  );
}
