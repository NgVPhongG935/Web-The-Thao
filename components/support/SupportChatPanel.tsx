"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  groupMessagesByDay,
  SupportMessageBubble,
} from "@/components/support/SupportMessageBubble";
import { requestAiReply, requestEscalate } from "@/lib/support/client";
import { fetchMessages, sendMessage, sortSupportMessages, validateSupportImage } from "@/lib/support/messages";
import { markThreadRead, refreshThread } from "@/lib/support/threads";
import { subscribeToThread, subscribeToThreadMeta } from "@/lib/support/subscribe";
import {
  SUPPORT_MAX_BODY,
  type SupportMessage,
  type SupportSenderRole,
  type SupportThread,
} from "@/lib/support/types";
import { pbErrorMessage } from "@/lib/pocketbase";
import { cn } from "@/lib/utils";

export function SupportChatPanel({
  threadId,
  threadMeta,
  viewerRole,
  onThreadUpdate,
  className,
  compact = false,
}: {
  threadId: string;
  threadMeta?: Pick<SupportThread, "escalatedToHuman"> | null;
  viewerRole: SupportSenderRole;
  onThreadUpdate?: (thread: SupportThread) => void;
  className?: string;
  compact?: boolean;
}) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [aiTyping, setAiTyping] = useState(false);
  const [escalated, setEscalated] = useState(threadMeta?.escalatedToHuman ?? false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stickToBottomRef = useRef(true);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "instant") => {
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
  }, []);

  const handleListScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = gap < 72;
  }, []);

  const syncThread = useCallback(async () => {
    const t = await refreshThread(threadId);
    if (!t) return;
    setEscalated(t.escalatedToHuman);
    onThreadUpdate?.(t);
  }, [threadId, onThreadUpdate]);

  useEffect(() => {
    setEscalated(threadMeta?.escalatedToHuman ?? false);
  }, [threadMeta?.escalatedToHuman]);

  useEffect(() => {
    stickToBottomRef.current = true;
    setLoading(true);
    const unsub = subscribeToThread(threadId, (msgs) => {
      setMessages(sortSupportMessages(msgs));
      setLoading(false);
    });
    return unsub;
  }, [threadId]);

  useEffect(() => {
    return subscribeToThreadMeta(threadId, () => {
      void syncThread();
    });
  }, [threadId, syncThread]);

  useEffect(() => {
    void markThreadRead(threadId, viewerRole === "admin" ? "admin" : "customer").catch(() => {});
  }, [threadId, viewerRole, messages.length]);

  useLayoutEffect(() => {
    if (loading) return;
    if (stickToBottomRef.current || aiTyping) {
      scrollToBottom();
    }
  }, [messages, aiTyping, loading, scrollToBottom]);

  useEffect(() => {
    stickToBottomRef.current = true;
    scrollToBottom();
  }, [threadId, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const handlePickImage = (file: File | null) => {
    if (!file) return;
    const err = validateSupportImage(file);
    if (err) {
      toast.error(err);
      return;
    }
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const reloadMessages = useCallback(async () => {
    try {
      const msgs = await fetchMessages(threadId);
      setMessages(msgs);
    } catch {
      // collection chưa setup
    } finally {
      setLoading(false);
    }
  }, [threadId]);

  const runAiReply = async (text: string) => {
    const t = await refreshThread(threadId);
    if (t?.escalatedToHuman) return;

    setAiTyping(true);
    stickToBottomRef.current = true;
    scrollToBottom();
    try {
      const result = await requestAiReply(threadId, text);
      await syncThread();
      await reloadMessages();
      window.dispatchEvent(new Event("sportkick:support-changed"));

      if (!result.ok) {
        if (result.error === "ai_not_configured") {
          toast.error(
            "Chưa cấu hình AI. Thêm OPENAI_API_KEY (Groq gsk_...) vào .env.local, restart npm run dev.",
            { duration: 14000 },
          );
        } else if (result.error === "ai_quota_exceeded") {
          toast.error(
            "Groq hết hạn mức request. Đợi vài phút hoặc nhắn «nhân viên».",
            { duration: 12000 },
          );
        } else if (result.error === "ai_temporarily_unavailable") {
          toast.error(
            "Trợ lý AI tạm lỗi. Đợi vài phút hoặc nhắn «nhân viên».",
            { duration: 10000 },
          );
        } else {
          toast.error("Không nhận được phản hồi từ Trợ lý AI. Vui lòng thử lại.");
        }
        return;
      }
      if (result.escalated) {
        if (result.reason === "no_ai_trigger") {
          toast.info(
            "Câu hỏi cần nhân viên — hãy nhắn có từ khóa như size, giá, đơn hàng hoặc #ai để hỏi Trợ lý AI.",
          );
        } else {
          toast.info("Đã chuyển cho nhân viên hỗ trợ");
        }
      }
    } catch {
      toast.info("Đang chuyển nhân viên hỗ trợ...");
      await requestEscalate(threadId);
      await syncThread();
      await reloadMessages();
    } finally {
      setAiTyping(false);
    }
  };

  const handleEscalate = async () => {
    setSending(true);
    try {
      const ok = await requestEscalate(threadId);
      if (ok) {
        await syncThread();
        toast.success("Đã chuyển cho nhân viên");
      }
    } finally {
      setSending(false);
    }
  };

  const handleSend = async () => {
    const trimmed = body.trim();
    if (!trimmed && !imageFile) return;
    if (trimmed.length > SUPPORT_MAX_BODY) {
      toast.error(`Tin nhắn tối đa ${SUPPORT_MAX_BODY} ký tự`);
      return;
    }

    setSending(true);
    stickToBottomRef.current = true;
    try {
      const sent = await sendMessage({
        threadId,
        body: trimmed,
        imageFile,
        senderRole: viewerRole === "admin" ? "admin" : "customer",
      });
      setBody("");
      clearImage();
      setMessages((prev) =>
        sortSupportMessages([...prev.filter((m) => m.id !== sent.id), sent]),
      );
      scrollToBottom();
      await syncThread();
      if (viewerRole === "customer" && trimmed) {
        await runAiReply(trimmed);
      } else {
        await reloadMessages();
      }
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg?.includes("collection") || msg?.includes("Missing")) {
        toast.error(
          "Chưa setup chat v2. Chạy: node scripts/setup-support-v2-pocketbase.mjs",
          { duration: 10000 },
        );
      } else if (msg) {
        toast.error(msg);
      }
    } finally {
      setSending(false);
    }
  };

  const groups = groupMessagesByDay(messages);
  const statusLabel =
    viewerRole === "customer"
      ? escalated
        ? "Nhân viên sẽ phản hồi sớm"
        : "Trợ lý AI SPORTKICK đang hỗ trợ"
      : escalated
        ? "Khách đã chuyển nhân viên"
        : "AI đang hỗ trợ khách";

  return (
    <div className={cn("flex flex-col min-h-0", className)}>
      {viewerRole === "customer" && (
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 bg-muted/30">
          <p className="text-[11px] text-muted-foreground">{statusLabel}</p>
          {!escalated && (
            <button
              type="button"
              onClick={() => void handleEscalate()}
              disabled={sending}
              className="text-[11px] text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline shrink-0"
            >
              Nói chuyện với nhân viên
            </button>
          )}
        </div>
      )}

      <div
        ref={listRef}
        onScroll={handleListScroll}
        className={cn(
          "flex-1 min-h-0 overflow-y-auto overflow-x-hidden",
          compact ? "px-3 py-3" : "px-1 py-2 min-h-[280px]",
        )}
      >
        <div
          className={cn(
            "flex w-full flex-col space-y-3 pb-1",
            messages.length > 0 || aiTyping ? "min-h-full justify-end" : "",
          )}
        >
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Đang tải hội thoại...
            </div>
          ) : messages.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-12 px-4">
              {escalated
                ? "Nhân viên sẽ phản hồi sớm. Bạn có thể mô tả vấn đề trước."
                : "Nhắn từ khóa: size, giá, còn hàng, đơn hàng, #ai — Trợ lý AI sẽ trả lời."}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="space-y-2">
                <p className="text-center text-[11px] text-muted-foreground py-1">
                  {group.label}
                </p>
                {group.items.map((msg) => (
                  <SupportMessageBubble key={msg.id} message={msg} viewerRole={viewerRole} />
                ))}
              </div>
            ))
          )}
          {aiTyping && (
            <div className="flex justify-start">
              <p className="rounded-2xl rounded-bl-md bg-muted border border-sky-500/25 px-3 py-2 text-[11px] text-muted-foreground animate-pulse">
                Trợ lý AI đang soạn...
              </p>
            </div>
          )}
          <div ref={bottomRef} className="h-px w-full shrink-0" aria-hidden />
        </div>
      </div>

      {imagePreview && (
        <div className="relative mx-3 mb-2 w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagePreview}
            alt="Xem trước"
            className="h-16 w-16 rounded-lg object-cover border border-border"
          />
          <button
            type="button"
            onClick={clearImage}
            className="absolute -right-2 -top-2 rounded-full bg-background border border-border p-0.5 shadow-sm"
            aria-label="Bỏ ảnh"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <div
        className={cn(
          "border-t border-border flex gap-2 items-end",
          compact ? "p-3" : "pt-3",
        )}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => handlePickImage(e.target.files?.[0] ?? null)}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0 rounded-full h-9 w-9"
          disabled={sending}
          onClick={() => fileRef.current?.click()}
          aria-label="Đính kèm ảnh"
        >
          <ImagePlus className="h-4 w-4" />
        </Button>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Nhập tin nhắn..."
          rows={2}
          maxLength={SUPPORT_MAX_BODY}
          disabled={sending}
          className="flex-1 min-h-[40px] max-h-28 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:opacity-50"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
        />
        <Button
          type="button"
          size="icon"
          className="shrink-0 rounded-full h-9 w-9"
          disabled={sending || (!body.trim() && !imageFile)}
          onClick={() => void handleSend()}
          aria-label="Gửi"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
