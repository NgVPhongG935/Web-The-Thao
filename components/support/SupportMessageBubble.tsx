"use client";

import Image from "next/image";
import { Bot } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatSupportDayLabel, formatSupportMessageDateTime } from "@/lib/support/date";
import type { SupportMessage, SupportSenderRole } from "@/lib/support/types";

function isOwnMessage(message: SupportMessage, viewerRole: SupportSenderRole) {
  if (viewerRole === "customer") return message.senderRole === "customer";
  if (viewerRole === "admin") return message.senderRole === "admin";
  return false;
}

export function SupportMessageBubble({
  message,
  viewerRole,
}: {
  message: SupportMessage;
  viewerRole: SupportSenderRole;
}) {
  const isOwn = isOwnMessage(message, viewerRole);
  const isAi = message.senderRole === "ai";
  const timeLabel = formatSupportMessageDateTime(message.createdAt);

  return (
    <div className={cn("flex", isOwn ? "justify-end" : "justify-start", "w-full")}>
      <div className={cn("max-w-[85%] space-y-0.5", isOwn ? "items-end" : "items-start")}>
        {!isOwn && (isAi || message.senderRole === "admin") && (
          <p className="text-[10px] text-muted-foreground px-1 flex items-center gap-1 mb-0.5">
            {isAi && <Bot className="h-3 w-3" />}
            {isAi ? "Trợ lý AI" : "Nhân viên"}
          </p>
        )}
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm",
            isOwn
              ? "bg-primary text-primary-foreground rounded-br-sm"
              : isAi
                ? "bg-muted text-foreground rounded-bl-sm border border-sky-500/25"
                : "bg-muted text-foreground rounded-bl-sm",
          )}
        >
          {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
          {message.imageUrl && (
            <a
              href={message.imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn("block", message.body && "mt-2")}
            >
              <Image
                src={message.imageUrl}
                alt="Ảnh đính kèm"
                width={240}
                height={180}
                unoptimized
                className="max-h-44 w-auto rounded-lg object-cover"
              />
            </a>
          )}
          {timeLabel && (
            <p
              className={cn(
                "mt-1 text-[10px] tabular-nums leading-none text-right",
                isOwn ? "text-primary-foreground/70" : "text-muted-foreground",
              )}
            >
              {timeLabel}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function groupMessagesByDay(messages: SupportMessage[]) {
  const groups: { label: string; items: SupportMessage[] }[] = [];
  let currentLabel = "";

  for (const msg of messages) {
    const label = formatSupportDayLabel(msg.createdAt);
    if (label !== currentLabel) {
      currentLabel = label;
      groups.push({ label, items: [msg] });
    } else {
      groups[groups.length - 1].items.push(msg);
    }
  }

  return groups;
}
