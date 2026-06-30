"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CircleHelp,
  CircleUserRound,
  Globe2,
  Heart,
  Menu,
  PackageSearch,
  ShoppingBag,
  Sparkles,
  Store,
  X,
  ChevronDown,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { HeaderAction } from "@/components/layout/HeaderAction";
import { useCartStore } from "@/lib/store/cart";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { navItems } from "@/components/layout/MegaMenu";
import { SearchBar } from "@/components/layout/SearchBar";
import pb from "@/lib/pocketbase";
import { fetchWishlistCount } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

function isNavActive(href: string, pathname: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

const utilityLinks = [
  { href: "/track-order", label: "Kiểm tra đơn hàng", icon: PackageSearch },
  { href: "#", label: "Cửa hàng", icon: Store },
  { href: "#", label: "FAQ", icon: CircleHelp },
] as const;

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const openCart = useCartStore((s) => s.openCart);

  const refreshWishlistCount = useCallback(async () => {
    if (!pb.authStore.isValid) {
      setWishlistCount(0);
      return;
    }
    try {
      const count = await fetchWishlistCount();
      setWishlistCount(count);
    } catch {
      setWishlistCount(0);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    setLoggedIn(pb.authStore.isValid);
    void refreshWishlistCount();
    const unsub = pb.authStore.onChange(() => {
      setLoggedIn(pb.authStore.isValid);
      void refreshWishlistCount();
    });
    const onWishlist = () => void refreshWishlistCount();
    window.addEventListener("sportkick:wishlist-changed", onWishlist);
    return () => {
      unsub();
      window.removeEventListener("sportkick:wishlist-changed", onWishlist);
    };
  }, [refreshWishlistCount]);

  const profileHref = mounted && loggedIn ? "/profile" : "/login";
  const wishlistHref =
    mounted && loggedIn ? "/profile?tab=wishlist" : "/login?next=/profile?tab=wishlist";

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 shadow-[0_8px_32px_-12px_rgba(0,0,0,0.45)]">
        <div className="border-b border-border/40 hidden md:block">
          <div className="container mx-auto flex items-center justify-between gap-4 px-4 py-2 text-[11px] tracking-wide text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 text-primary/90">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
              Miễn phí ship đơn đầu · Chính hãng 100%
            </span>
            <div className="flex items-center gap-5">
              {utilityLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                  >
                    <Icon className="h-3.5 w-3.5 opacity-70" strokeWidth={1.75} />
                    {link.label}
                  </Link>
                );
              })}
              <span className="inline-flex items-center gap-1.5 border-l border-border/60 pl-5">
                <Globe2 className="h-3.5 w-3.5 opacity-70" strokeWidth={1.75} />
                Việt Nam · VND
              </span>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4">
          <div className="flex h-14 items-center gap-2 md:h-16 md:gap-4">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.04] text-zinc-300 transition-colors hover:border-primary/30 hover:text-primary md:hidden -ml-1"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Menu"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" strokeWidth={1.75} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              )}
            </button>

            <Link
              href="/"
              className="group flex shrink-0 min-w-0 items-center gap-2 truncate font-heading text-lg font-semibold tracking-[0.14em] sm:text-xl md:text-2xl"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 ring-1 ring-primary/25 transition group-hover:bg-primary/20 md:h-10 md:w-10">
                <Sparkles className="h-4 w-4 text-primary" strokeWidth={1.75} />
              </span>
              <span>
                SPORT
                <span className="text-primary">KICK</span>
              </span>
            </Link>

            <SearchBar className="hidden min-w-0 max-w-md flex-1 md:block" />

            <div className="relative z-30 ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              <HeaderAction href={profileHref} label="Tài khoản" icon={CircleUserRound} />
              <HeaderAction
                href={wishlistHref}
                label="Yêu thích"
                icon={Heart}
                badge={mounted && loggedIn ? wishlistCount : undefined}
                badgeClassName="bg-[var(--sale)] text-white"
                className="[&_svg]:hover:fill-primary/20"
              />
              <HeaderAction
                label="Giỏ hàng"
                icon={ShoppingBag}
                badge={mounted && totalItems > 0 ? totalItems : undefined}
                onClick={() => openCart()}
              />
            </div>
          </div>

          <nav className="hidden items-center justify-center gap-1 pb-3 md:flex">
            {navItems.map((item) => {
              const active = isNavActive(item.href, pathname);
              return (
                <div key={item.label} className="group/nav relative">
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-1 rounded-full px-4 py-2 text-[13px] tracking-wide transition-all",
                      item.highlight
                        ? "bg-[var(--sale)]/10 font-medium text-[var(--sale)] ring-1 ring-[var(--sale)]/20"
                        : active
                          ? "bg-white/[0.06] font-medium text-foreground"
                          : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
                    )}
                  >
                    {item.label}
                    {item.children && (
                      <ChevronDown
                        className="h-3 w-3 opacity-60 transition group-hover/nav:rotate-180"
                        strokeWidth={1.75}
                      />
                    )}
                  </Link>
                  {item.children && (
                    <div className="pointer-events-none invisible absolute top-full left-1/2 z-50 min-w-[240px] -translate-x-1/2 pt-2 opacity-0 transition-all group-hover/nav:pointer-events-auto group-hover/nav:visible group-hover/nav:opacity-100">
                      <div className="overflow-hidden rounded-xl border border-border/80 bg-surface-elevated py-1.5 shadow-xl shadow-black/30">
                        {item.children.map((child) => (
                          <Link
                            key={child.label}
                            href={child.href}
                            className="block px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-primary/8 hover:text-foreground"
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {mobileOpen && (
          <nav className="border-t border-border/60 bg-background px-4 py-4 md:hidden">
            <div className="mb-4 border-b border-border/60 pb-4">
              <SearchBar onNavigate={() => setMobileOpen(false)} />
            </div>
            <div className="mb-4 grid grid-cols-2 gap-2 border-b border-border/60 pb-4">
              <Link
                href={profileHref}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "flex items-center justify-center gap-2 rounded-xl border-white/10 bg-white/[0.03]",
                )}
                onClick={() => setMobileOpen(false)}
              >
                <CircleUserRound className="h-4 w-4" strokeWidth={1.75} />
                Tài khoản
              </Link>
              <Link
                href={wishlistHref}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "flex items-center justify-center gap-2 rounded-xl border-white/10 bg-white/[0.03]",
                )}
                onClick={() => setMobileOpen(false)}
              >
                <Heart className="h-4 w-4" strokeWidth={1.75} />
                Yêu thích
              </Link>
            </div>
            {navItems.map((item) => {
              const active = isNavActive(item.href, pathname);
              return (
                <div key={item.label}>
                  <Link
                    href={item.href}
                    className={cn(
                      "block border-b border-border/60 py-3.5 text-sm",
                      item.highlight
                        ? "font-medium text-[var(--sale)]"
                        : active
                          ? "font-medium text-foreground"
                          : "text-muted-foreground",
                    )}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </Link>
                  {item.children && (
                    <div className="space-y-2 py-2 pl-4">
                      {item.children.map((child) => (
                        <Link
                          key={child.label}
                          href={child.href}
                          className="block text-xs text-muted-foreground"
                          onClick={() => setMobileOpen(false)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        )}
      </header>
      <CartDrawer />
    </>
  );
}
