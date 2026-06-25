"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Heart,
  ShoppingBag,
  Menu,
  X,
  User,
  ChevronDown,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCartStore } from "@/lib/store/cart";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { navItems } from "@/components/layout/MegaMenu";
import { ThemeToggle, ThemeSelectorInline } from "@/components/theme/ThemeToggle";
import { SearchBar } from "@/components/layout/SearchBar";
import { isAdminUser } from "@/lib/admin";
import pb from "@/lib/pocketbase";
import { cn } from "@/lib/utils";

function isNavActive(href: string, pathname: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const openCart = useCartStore((s) => s.openCart);

  useEffect(() => {
    setMounted(true);
    setLoggedIn(pb.authStore.isValid);
    return pb.authStore.onChange(() => setLoggedIn(pb.authStore.isValid));
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65 shadow-sm shadow-black/5">
        <div className="border-b border-border/60 hidden md:block">
          <div className="container mx-auto px-4 py-1.5 flex justify-end gap-6 text-[11px] tracking-wide text-muted-foreground">
            <Link href="/track-order" className="hover:text-foreground transition-colors">
              Kiểm tra đơn hàng
            </Link>
            <Link href="#" className="hover:text-foreground transition-colors">
              Cửa hàng
            </Link>
            <Link href="#" className="hover:text-foreground transition-colors">
              FAQ
            </Link>
            <span>Việt Nam · VND</span>
          </div>
        </div>

        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-14 md:h-16">
            <button
              className="md:hidden p-2 -ml-2"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              href="/"
              className="font-heading text-xl md:text-2xl font-semibold tracking-[0.18em] absolute left-1/2 -translate-x-1/2 md:static md:translate-x-0 shrink-0 group"
            >
              <span className="relative">
                SPORT
                <span className="text-primary">KICK</span>
              </span>
            </Link>

            <SearchBar className="hidden md:block flex-1 max-w-md mx-4" />

            <div className="flex items-center gap-1 md:gap-2 ml-auto">
              <ThemeToggle />
              <Link
                href={mounted && loggedIn ? "/profile" : "/login"}
                aria-label="Tài khoản"
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "hidden md:flex")}
              >
                <User className="h-[18px] w-[18px]" />
              </Link>
              <Button variant="ghost" size="icon" className="hidden md:flex">
                <Heart className="h-[18px] w-[18px]" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                onClick={openCart}
              >
                <ShoppingBag className="h-[18px] w-[18px]" />
                {mounted && totalItems > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 bg-primary text-primary-foreground text-[10px] rounded-full h-4 w-4 flex items-center justify-center tabular-nums font-medium"
                    suppressHydrationWarning
                  >
                    {totalItems}
                  </span>
                )}
              </Button>
            </div>
          </div>

          <nav className="hidden md:flex items-center justify-center gap-8 pb-3 text-[13px] tracking-wide">
            {navItems.map((item) => {
              const active = isNavActive(item.href, pathname);
              return (
                <div
                  key={item.label}
                  className="relative group"
                  onMouseEnter={() =>
                    item.children && setOpenDropdown(item.label)
                  }
                  onMouseLeave={() => setOpenDropdown(null)}
                >
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-1 transition-colors py-1",
                      item.highlight
                        ? "text-[var(--sale)] font-medium"
                        : active
                          ? "text-foreground font-medium"
                          : "text-muted-foreground hover:text-foreground",
                      active &&
                        !item.highlight &&
                        "after:absolute after:-bottom-3 after:left-0 after:right-0 after:h-0.5 after:rounded-full after:bg-primary",
                    )}
                  >
                    {item.label}
                    {item.children && <ChevronDown className="h-3 w-3 opacity-60" />}
                  </Link>
                  {item.children && openDropdown === item.label && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2 z-50">
                      <div className="bg-surface-elevated border border-border shadow-lg min-w-[200px] py-2 rounded-sm">
                        {item.children.map((child) => (
                          <Link
                            key={child.label}
                            href={child.href}
                            className="block px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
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
          <nav className="md:hidden border-t bg-background px-4 py-4 space-y-1">
            <div className="pb-4 mb-2 border-b border-border/60">
              <SearchBar onNavigate={() => setMobileOpen(false)} />
            </div>
            {navItems.map((item) => {
              const active = isNavActive(item.href, pathname);
              return (
                <div key={item.label}>
                  <Link
                    href={item.href}
                    className={cn(
                      "block py-3 text-sm border-b border-border/60",
                      item.highlight
                        ? "text-[var(--sale)] font-medium"
                        : active
                          ? "font-medium"
                          : "",
                    )}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </Link>
                  {item.children && (
                    <div className="pl-4 py-2 space-y-2">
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
            <ThemeSelectorInline />
          </nav>
        )}
      </header>
      <CartDrawer />
    </>
  );
}
