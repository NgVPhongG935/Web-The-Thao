"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CircleUserRound, LogOut, Shield, User } from "lucide-react";
import { isAdminUser } from "@/lib/admin";
import pb from "@/lib/pocketbase";
import { getCurrentUserProfile } from "@/lib/user-profile";
import { isVipCustomerRole } from "@/lib/vip/eligibility";
import { getTierLabel } from "@/lib/vip/tiers";
import { cn } from "@/lib/utils";

const triggerClass = cn(
  "relative flex h-10 w-10 items-center justify-center rounded-xl",
  "border border-white/[0.06] bg-white/[0.04] text-zinc-300",
  "transition-all duration-200",
  "hover:border-primary/30 hover:bg-primary/10 hover:text-primary",
  "hover:shadow-[0_0_24px_-4px] hover:shadow-primary/25",
  "active:scale-95",
);

export function UserMenu() {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [badge, setBadge] = useState<string | null>(null);

  const syncProfile = () => {
    const valid = pb.authStore.isValid;
    setLoggedIn(valid);
    if (!valid) {
      setName("");
      setEmail("");
      setBadge(null);
      return;
    }
    const profile = getCurrentUserProfile();
    if (!profile) return;
    setName(profile.name);
    setEmail(profile.email);
    if (profile.role === "admin") {
      setBadge("Admin");
    } else if (isVipCustomerRole(profile.role) && profile.vipPercent > 0) {
      setBadge(`VIP ${getTierLabel(profile.vipTier)} · ${profile.vipPercent}%`);
    } else {
      setBadge(null);
    }
  };

  useEffect(() => {
    setMounted(true);
    syncProfile();
    const unsub = pb.authStore.onChange(() => syncProfile());
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleLogout = () => {
    pb.authStore.clear();
    setOpen(false);
    router.replace("/");
    router.refresh();
  };

  if (!mounted) {
    return (
      <div className={cn(triggerClass, "pointer-events-none")}>
        <CircleUserRound className="h-[18px] w-[18px] opacity-50" strokeWidth={1.75} />
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <Link href="/login" aria-label="Tài khoản" className={triggerClass}>
        <CircleUserRound className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </Link>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Tài khoản"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
        className={cn(triggerClass, open && "border-primary/30 bg-primary/10 text-primary")}
      >
        <CircleUserRound className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-[60] mt-2 w-64 overflow-hidden rounded-xl border border-border/80 bg-surface-elevated shadow-xl shadow-black/30"
        >
          <div className="border-b border-border/60 px-4 py-3">
            <p className="truncate font-heading text-sm font-semibold text-foreground">
              {name || "Khách hàng"}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{email}</p>
            {badge && (
              <p className="mt-2 inline-flex rounded-sm bg-primary/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-primary">
                {badge}
              </p>
            )}
          </div>

          <div className="py-1">
            <Link
              href="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-primary/8 hover:text-foreground"
            >
              <User className="h-4 w-4 shrink-0 opacity-70" />
              Quản lý tài khoản
            </Link>
            {isAdminUser() && (
              <Link
                href="/admin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-primary/8 hover:text-foreground"
              >
                <Shield className="h-4 w-4 shrink-0 opacity-70" />
                Vào Admin
              </Link>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4 shrink-0 opacity-70" />
              Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
