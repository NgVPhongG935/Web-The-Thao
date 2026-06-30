"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductGrid } from "@/components/product/ProductGrid";
import { getCategoryBySlug } from "@/lib/data/categories";
import { getProductsByCategory } from "@/lib/data/products";
import { getCatalogProductsByCategory } from "@/lib/catalog";
import type { Product, SurfaceType } from "@/lib/types";

const shoeSizes = ["38", "39", "40", "41", "42", "43", "44", "45"];
const brands = ["Nike", "Adidas", "Puma", "Mizuno", "New Balance", "Kamito", "Mikasa"];
const surfaces: SurfaceType[] = ["FG", "AG", "TF", "SG"];

interface CategoryPageContentProps {
  slug: string;
}

type SortOption = "newest" | "price-asc" | "price-desc";

export function CategoryPageContent({ slug }: CategoryPageContentProps) {
  const searchParams = useSearchParams();
  const initialSurface = searchParams.get("surface") as SurfaceType | null;

  const category = getCategoryBySlug(slug);
  const [allProducts, setAllProducts] = useState<Product[]>(() =>
    getProductsByCategory(slug),
  );

  useEffect(() => {
    let cancelled = false;
    void getCatalogProductsByCategory(slug).then((next) => {
      if (!cancelled) setAllProducts(next);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedSurface, setSelectedSurface] = useState<SurfaceType | "">(
    initialSurface ?? "",
  );
  const [sort, setSort] = useState<SortOption>("newest");

  useEffect(() => {
    const fromUrl = searchParams.get("surface") as SurfaceType | null;
    const next =
      fromUrl && surfaces.includes(fromUrl) ? fromUrl : ("" as const);
    setSelectedSurface(next);
  }, [searchParams, slug]);

  const filteredProducts = useMemo(() => {
    let result = [...allProducts];

    if (selectedSizes.length > 0) {
      result = result.filter((p) =>
        p.sizes.some((s) => selectedSizes.includes(s)),
      );
    }
    if (selectedBrands.length > 0) {
      result = result.filter((p) => selectedBrands.includes(p.brand));
    }
    if (selectedSurface) {
      result = result.filter((p) => p.surface === selectedSurface);
    }

    switch (sort) {
      case "price-asc":
        result.sort(
          (a, b) =>
            (a.salePrice ?? a.price) - (b.salePrice ?? b.price),
        );
        break;
      case "price-desc":
        result.sort(
          (a, b) =>
            (b.salePrice ?? b.price) - (a.salePrice ?? a.price),
        );
        break;
      default:
        result.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
    }

    return result;
  }, [allProducts, selectedSizes, selectedBrands, selectedSurface, sort]);

  const toggleFilter = (
    value: string,
    selected: string[],
    setter: (v: string[]) => void,
  ) => {
    setter(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  };

  const showShoeFilters = slug === "giay-da-banh" || slug === "tre-em";

  return (
    <div className="container mx-auto px-4 py-10 md:py-14">
      <div className="text-center mb-10 md:mb-12">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground mb-2">
          Danh mục
        </p>
        <h1 className="font-heading text-2xl md:text-4xl font-semibold tracking-tight text-balance">
          {category?.name ?? "Danh mục"}
        </h1>
        {category?.description && (
          <p className="text-muted-foreground mt-3 text-sm max-w-lg mx-auto text-pretty">
            {category.description}
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-3 tabular-nums">
          {filteredProducts.length} sản phẩm
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        <aside className="lg:w-64 shrink-0 space-y-6 surface-card p-5 h-fit lg:sticky lg:top-24">
          <div>
            <h3 className="text-sm font-semibold mb-3">Sắp xếp</h3>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="w-full border border-border px-3 py-2 text-sm bg-background rounded-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="newest">Mới nhất</option>
              <option value="price-asc">Giá tăng dần</option>
              <option value="price-desc">Giá giảm dần</option>
            </select>
          </div>

          {showShoeFilters && (
            <>
              <div>
                <h3 className="text-sm font-semibold mb-3">Loại sân</h3>
                <div className="space-y-2">
                  {surfaces.map((s) => (
                    <label key={s} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name="surface"
                        checked={selectedSurface === s}
                        onChange={() =>
                          setSelectedSurface(selectedSurface === s ? "" : s)
                        }
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-3">Size giày</h3>
                <div className="flex flex-wrap gap-2">
                  {shoeSizes.map((size) => (
                    <button
                      key={size}
                      onClick={() =>
                        toggleFilter(size, selectedSizes, setSelectedSizes)
                      }
                      className={`w-10 h-8 text-xs border rounded-sm transition-colors ${
                        selectedSizes.includes(size)
                          ? "bg-foreground text-background border-foreground"
                          : "border-border hover:border-foreground"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <h3 className="text-sm font-semibold mb-3">Thương hiệu</h3>
            <div className="space-y-2">
              {brands.map((brand) => (
                <label key={brand} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBrands.includes(brand)}
                    onChange={() =>
                      toggleFilter(brand, selectedBrands, setSelectedBrands)
                    }
                  />
                  {brand}
                </label>
              ))}
            </div>
          </div>
        </aside>

        <div className="flex-1">
          <ProductGrid products={filteredProducts} />
        </div>
      </div>
    </div>
  );
}
