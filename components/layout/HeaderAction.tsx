"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function HeaderAction({
  href,
  onClick,
  label,
  icon: Icon,
  badge,
  badgeClassName,
  className,
}: {
  href?: string;
  onClick?: () => void;
  label: string;
  icon: LucideIcon;
  badge?: number;
  badgeClassName?: string;
  className?: string;
}) {
  const inner = (
    <>
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
      {badge != null && badge > 0 && (
        <span
          className={cn(
            "absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums shadow-sm",
            badgeClassName ?? "bg-primary text-primary-foreground",
          )}
        >
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </>
  );

  const styles = cn(
    "relative flex h-10 w-10 items-center justify-center rounded-xl",
    "border border-white/[0.06] bg-white/[0.04] text-zinc-300",
    "transition-all duration-200",
    "hover:border-primary/30 hover:bg-primary/10 hover:text-primary",
    "hover:shadow-[0_0_24px_-4px] hover:shadow-primary/25",
    "active:scale-95",
    className,
  );

  if (href) {
    return (
      <Link href={href} aria-label={label} className={styles}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} aria-label={label} className={styles}>
      {inner}
    </button>
  );
}
