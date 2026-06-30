"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ClearChatDialog } from "@/components/support/ClearChatDialog";
import { SupportChatPanel } from "@/components/support/SupportChatPanel";
import pb, { pbErrorMessage } from "@/lib/pocketbase";
import { requestClearThread } from "@/lib/support/client";
import { getOrCreateThreadForCurrentUser } from "@/lib/support/threads";
import type { SupportThread } from "@/lib/support/types";

export function ProfileSupportTab() {
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadThread = async () => {
    if (!pb.authStore.isValid) return;
    const t = await getOrCreateThreadForCurrentUser();
    setThread(t);
  };

  useEffect(() => {
    async function init() {
      if (!pb.authStore.isValid) return;
      try {
        await loadThread();
      } catch (err) {
        const msg = pbErrorMessage(err);
        if (msg) toast.error(msg, { duration: 8000 });
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, []);

  const handleDelete = async () => {
    if (!thread?.id) return;
    setDeleting(true);
    try {
      const ok = await requestClearThread(thread.id);
      if (!ok) {
        toast.error("Không xóa được cuộc trò chuyện");
        return;
      }
      const fresh = await getOrCreateThreadForCurrentUser();
      setThread(fresh);
      setDeleteOpen(false);
      toast.success("Đã xóa cuộc trò chuyện — bắt đầu chat mới");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground py-8 text-center">Đang tải hỗ trợ...</p>;
  }

  if (!thread) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        Không mở được hội thoại. Chạy{" "}
        <code className="text-foreground">node scripts/setup-support-pocketbase.mjs</code> nếu chưa
        setup PocketBase.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Cùng hội thoại với nút chat góc màn hình — tin nhắn được đồng bộ realtime.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-sm text-destructive border-destructive/30 hover:bg-destructive/10"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Xóa cuộc trò chuyện
        </Button>
      </div>

      <ClearChatDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        deleting={deleting}
        showCloseOnly={false}
        onDelete={handleDelete}
      />

      <div className="rounded-xl border border-border overflow-hidden min-h-[420px] flex flex-col">
        <SupportChatPanel
          key={thread.id}
          threadId={thread.id}
          threadMeta={thread}
          viewerRole="customer"
          onThreadUpdate={setThread}
          className="flex-1 min-h-[420px]"
        />
      </div>
    </div>
  );
}
