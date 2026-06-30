"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ProductImage } from "@/components/product/ProductImage";
import { getFullCatalog, searchCatalogProducts } from "@/lib/catalog";
import { getEffectivePrice } from "@/lib/data/products";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SearchBarProps {
  className?: string;
  onNavigate?: () => void;
}

export function SearchBar({ className, onNavigate }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void getFullCatalog().then((next) => {
      if (!cancelled) setCatalog(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(
    () => searchCatalogProducts(catalog, query),
    [catalog, query],
  );

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const showDropdown = open && query.trim().length > 0;

  return (
    <div ref={ref} className={cn("relative w-full", className)}>
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/70 pointer-events-none" strokeWidth={1.75} />
        <Input
          type="search"
          placeholder="Tìm giày, áo, bóng..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="pl-10 h-10 rounded-xl border-border/60 bg-white/[0.04] shadow-inner shadow-black/10 focus-visible:ring-primary/30"
          aria-label="Tìm kiếm sản phẩm"
          aria-expanded={showDropdown}
          aria-haspopup="listbox"
          autoComplete="off"
        />
      </div>

      {showDropdown && (
        <div
          role="listbox"
          className="absolute top-full left-0 right-0 mt-2 z-[60] rounded-xl border border-border/80 bg-surface-elevated shadow-xl shadow-black/25 overflow-hidden"
        >
          {results.length > 0 ? (
            <ul className="max-h-80 overflow-y-auto py-1">
              {results.map((product) => (
                <li key={product.id} role="option">
                  <Link
                    href={`/product/${product.slug}`}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/60 transition-colors"
                    onClick={() => {
                      setQuery("");
                      setOpen(false);
                      onNavigate?.();
                    }}
                  >
                    <div className="relative h-12 w-12 shrink-0 rounded-sm overflow-hidden bg-secondary">
                      <ProductImage
                        src={product.images[0]}
                        alt={product.name}
                        sizes="48px"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {product.brand}
                      </p>
                      <p className="text-sm line-clamp-1">{product.name}</p>
                      <p className="text-xs font-medium tabular-nums mt-0.5">
                        {formatPrice(getEffectivePrice(product))}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-center text-muted-foreground">
              Không tìm thấy sản phẩm cho &ldquo;{query.trim()}&rdquo;
            </p>
          )}
        </div>
      )}
    </div>
  );
}
