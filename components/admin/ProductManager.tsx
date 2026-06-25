"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  adjustProductStock,
  backfillStockBySize,
  deleteProduct,
  fetchInventoryHistoryByProduct,
  fetchAllProducts,
  getProductsCollectionSchema,
  resolveProductSizes,
  saveProduct,
  seedMockProducts,
  type PbProduct,
  type ProductsCollectionSchema,
} from "@/lib/admin";
import { parsePbCategory } from "@/lib/catalog";
import { getProductBySlug } from "@/lib/data/products";
import { buildStockBySizeForSizes, isLegacyPoolStock } from "@/lib/inventory";
import type { InventoryHistoryItem, StockBySize } from "@/lib/types";
import { formatPrice, getDiscountPercent, salePriceFromPercent } from "@/lib/format";
import { pbErrorMessage } from "@/lib/pocketbase";
import { PbRulesHint } from "@/components/admin/PbRulesHint";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  "giay-da-banh": "Giày đá banh",
  "ao-dau": "Áo đấu",
  bong: "Bóng",
  "phu-kien": "Phụ kiện",
  "giam-gia": "Giảm giá",
  "hang-moi": "Hàng mới",
  "tre-em": "Trẻ em",
  "": "Chưa phân loại - cần chọn lại",
};

/** Danh mục thật — dùng trong form (không gồm giam-gia / hang-moi) */
const ADMIN_CATEGORY_OPTIONS = [
  { value: "giay-da-banh", label: "Giày đá banh" },
  { value: "ao-dau", label: "Áo đấu" },
  { value: "bong", label: "Bóng" },
  { value: "phu-kien", label: "Phụ kiện" },
  { value: "tre-em", label: "Trẻ em" },
] as const;

const SIZE_PRESETS: Record<string, { label: string; sizes: string[] }> = {
  shoes: { label: "Giày 38–45", sizes: ["38", "39", "40", "41", "42", "43", "44", "45"] },
  jersey: { label: "Áo S–XXL", sizes: ["S", "M", "L", "XL", "XXL"] },
  one: { label: "Free size", sizes: ["Free size"] },
};

const STOCK_REASON_OPTIONS = [
  { value: "stock_import", label: "Nhập kho" },
  { value: "stock_export", label: "Xuất kho" },
  { value: "admin_manual_adjust", label: "Điều chỉnh thủ công" },
] as const;

const empty: Omit<PbProduct, "id"> = {
  name: "",
  slug: "",
  brand: "",
  price: 0,
  stock: 0,
  stockBySize: {},
  sizes: [],
  category: "giay-da-banh",
  description: "",
  images: [],
};

function sizesForForm(product: {
  slug: string;
  sizes: string[];
  stockBySize: StockBySize;
}): string[] {
  return resolveProductSizes(product);
}

function detectActivePreset(sizes: string[]): keyof typeof SIZE_PRESETS | null {
  if (sizes.length === 0) return null;
  for (const [key, preset] of Object.entries(SIZE_PRESETS)) {
    if (
      preset.sizes.length === sizes.length &&
      preset.sizes.every((s, i) => s === sizes[i])
    ) {
      return key as keyof typeof SIZE_PRESETS;
    }
  }
  return null;
}

function syncStockBySizeWithSizes(stockBySize: StockBySize, sizes: string[]): StockBySize {
  const next: StockBySize = {};
  for (const size of sizes) {
    next[size] = stockBySize[size] ?? 0;
  }
  return next;
}

export function ProductManager() {
  const [list, setList] = useState<PbProduct[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PbProduct | null>(null);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [sizeInput, setSizeInput] = useState("");
  const [activePreset, setActivePreset] = useState<keyof typeof SIZE_PRESETS | null>(null);
  const [salePercent, setSalePercent] = useState<number | "">("");
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [pbSchema, setPbSchema] = useState<ProductsCollectionSchema | null>(null);
  const [stockDelta, setStockDelta] = useState<Record<string, number | "">>({});
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustingStock, setAdjustingStock] = useState(false);
  const [stockHistory, setStockHistory] = useState<InventoryHistoryItem[]>([]);
  const [stockReasonType, setStockReasonType] =
    useState<(typeof STOCK_REASON_OPTIONS)[number]["value"]>("stock_import");

  const load = () =>
    fetchAllProducts()
      .then(setList)
      .catch((e) => {
        const msg = pbErrorMessage(e);
        if (msg) toast.error(msg);
      });

  useEffect(() => {
    load();
    void getProductsCollectionSchema().then(setPbSchema);
  }, []);

  const applySavedToForm = (saved: PbProduct) => {
    const sizes = sizesForForm(saved);
    setEditing(saved);
    setForm({
      ...saved,
      sizes,
      stockBySize: syncStockBySizeWithSizes(saved.stockBySize, sizes),
    });
    setSalePercent(
      saved.sale_price && saved.price > 0
        ? getDiscountPercent(saved.price, saved.sale_price)
        : "",
    );
    setActivePreset(detectActivePreset(sizes));
    setImageUrl("");
  };

  const totalStockUnits = list.reduce((sum, product) => sum + (product.stock ?? 0), 0);
  const categories = new Set(list.map((product) => product.category)).size;
  const needsStockBySizeSetup = list.some(
    (p) =>
      !p.stockBySize ||
      Object.keys(p.stockBySize).length === 0 ||
      isLegacyPoolStock(p.stockBySize),
  );

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setImageUrl("");
    setSizeInput("");
    setSalePercent("");
    setActivePreset(null);
    setStockDelta({});
    setAdjustReason("");
    setStockHistory([]);
    setStockReasonType("stock_import");
    setOpen(true);
  };

  const openEdit = (p: PbProduct) => {
    const sizes = sizesForForm(p);
    setEditing(p);
    setForm({
      ...p,
      category: parsePbCategory(p.category) ?? "ao-dau",
      sizes,
      stockBySize: syncStockBySizeWithSizes(p.stockBySize, sizes),
    });
    setImageUrl("");
    setSizeInput("");
    setSalePercent(
      p.sale_price && p.price > 0 ? getDiscountPercent(p.price, p.sale_price) : "",
    );
    setActivePreset(detectActivePreset(sizes));
    setStockDelta({});
    setAdjustReason("");
    void fetchInventoryHistoryByProduct(p.id).then(setStockHistory);
    setStockReasonType("stock_import");
    setOpen(true);
  };

  const formSizes = sizesForForm(form);

  const updateSizeStock = (size: string, qty: number) => {
    const next = { ...form.stockBySize, [size]: Math.max(0, qty) };
    const total = Object.values(next).reduce((s, n) => s + n, 0);
    setForm({ ...form, stockBySize: next, stock: total });
  };

  const applyDefaultStockForSizes = () => {
    const sizes = sizesForForm(form);
    if (sizes.length === 0) {
      toast.error("Thêm ít nhất một size trước (hoặc chọn preset Giày/Áo)");
      return;
    }
    const next = buildStockBySizeForSizes(sizes, 10);
    setForm({
      ...form,
      sizes,
      stockBySize: next,
      stock: sizes.length * 10,
    });
  };

  const addSize = (raw: string) => {
    const size = raw.trim();
    if (!size) return;
    if (form.sizes.includes(size)) {
      toast.error(`Size "${size}" đã có`);
      return;
    }
    const sizes = [...form.sizes, size];
    setForm({
      ...form,
      sizes,
      stockBySize: { ...form.stockBySize, [size]: form.stockBySize[size] ?? 0 },
    });
    setActivePreset(null);
    setSizeInput("");
  };

  const removeSize = (size: string) => {
    const sizes = form.sizes.filter((s) => s !== size);
    const stockBySize = { ...form.stockBySize };
    delete stockBySize[size];
    const stock = Object.values(stockBySize).reduce((s, n) => s + n, 0);
    setForm({ ...form, sizes, stockBySize, stock });
    setActivePreset(null);
  };

  const clearAllSizes = () => {
    setForm({ ...form, sizes: [], stockBySize: {}, stock: 0 });
    setActivePreset(null);
  };

  const applySizePreset = (key: keyof typeof SIZE_PRESETS) => {
    const preset = SIZE_PRESETS[key];
    const stockBySize: StockBySize = {};
    for (const size of preset.sizes) {
      stockBySize[size] = form.stockBySize[size] ?? 0;
    }
    const stock = Object.values(stockBySize).reduce((s, n) => s + n, 0);
    setForm({ ...form, sizes: [...preset.sizes], stockBySize, stock });
    setActivePreset(key);
    toast.success(`Đã chọn preset: ${preset.label}`);
  };

  const importSizesFromMock = () => {
    const mock = getProductBySlug(form.slug);
    if (!mock?.sizes?.length) {
      toast.error("Slug này không có trên web mock — hãy thêm size thủ công");
      return;
    }
    const merged = [...new Set([...form.sizes, ...mock.sizes])];
    const stockBySize = { ...form.stockBySize };
    for (const size of mock.sizes) {
      if (stockBySize[size] === undefined) stockBySize[size] = 0;
    }
    setForm({ ...form, sizes: merged, stockBySize });
    toast.success("Đã lấy size từ sản phẩm trên web");
  };

  const getCategoryLabel = (category?: string) => {
    if (!category) {
      return "Chưa phân loại";
    }
    return CATEGORY_LABELS[category] ?? category.replaceAll("-", " ");
  };

  const addImageUrl = () => {
    const url = imageUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      toast.error("URL phải bắt đầu bằng http:// hoặc https://");
      return;
    }
    if (form.images.includes(url)) return;
    setForm({ ...form, images: [...form.images, url] });
    setImageUrl("");
  };

  const removeImageUrl = (url: string) => {
    setForm({ ...form, images: form.images.filter((u) => u !== url) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const sizes = sizesForForm(form);
      if (sizes.length === 0) {
        toast.error("Thêm ít nhất một size cho sản phẩm");
        setLoading(false);
        return;
      }
      const stockBySize = syncStockBySizeWithSizes(form.stockBySize, sizes);
      const stock = Object.values(stockBySize).reduce((s, n) => s + n, 0);

      const percent =
        salePercent === "" ? 0 : Math.min(100, Math.max(0, Number(salePercent) || 0));
      if (percent >= 100) {
        toast.error("Giảm giá phải nhỏ hơn 100%");
        setLoading(false);
        return;
      }
      const sale_price =
        percent > 0 && form.price > 0
          ? salePriceFromPercent(form.price, percent)
          : undefined;

      if (!parsePbCategory(form.category)) {
        toast.error(
          "Chọn danh mục hợp lệ: Giày đá banh, Áo đấu, Bóng, Phụ kiện hoặc Trẻ em",
        );
        setLoading(false);
        return;
      }

      const saved = await saveProduct(
        { ...form, sizes, stockBySize, stock, sale_price },
        editing?.id,
      );
      applySavedToForm(saved);
      toast.success(
        saved.images.length > 0
          ? "Đã lưu — ảnh đã đồng bộ từ PocketBase"
          : "Đã lưu — chưa có ảnh trên PB (kiểm tra field image_urls)",
      );
      load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleAdjustStock = async () => {
    if (!editing) return;
    const updates = sizesForForm(editing)
      .map((size) => ({
        size,
        delta: Number(stockDelta[size] ?? 0),
      }))
      .filter((item) => Number.isFinite(item.delta) && item.delta !== 0);

    if (updates.length === 0) {
      toast.error("Nhập ít nhất một số lượng tăng/giảm cho size");
      return;
    }

    setAdjustingStock(true);
    try {
      const normalizedUpdates = updates.map((item) => {
        if (stockReasonType === "stock_import") {
          return { ...item, delta: Math.abs(item.delta) };
        }
        if (stockReasonType === "stock_export") {
          return { ...item, delta: -Math.abs(item.delta) };
        }
        return item;
      });

      const result = await adjustProductStock(
        editing,
        normalizedUpdates,
        adjustReason,
        stockReasonType,
      );
      if (!result.changed) {
        toast.info("Không có thay đổi tồn kho");
        return;
      }
      const nextList = await fetchAllProducts();
      setList(nextList);
      const saved = nextList.find((item) => item.id === editing.id);
      if (saved) {
        applySavedToForm(saved);
        setStockHistory(await fetchInventoryHistoryByProduct(saved.id));
      }
      setStockDelta({});
      setAdjustReason("");
      setStockReasonType("stock_import");
      toast.success("Đã cập nhật tồn kho và ghi lịch sử");
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setAdjustingStock(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Xóa sản phẩm này?")) return;
    try {
      await deleteProduct(id);
      toast.success("Đã xóa");
      load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    }
  };

  const handleBackfillStock = async () => {
    setBackfilling(true);
    try {
      const result = await backfillStockBySize();
      if (result.updated > 0) {
        toast.success(`Đã đồng bộ tồn kho theo size cho ${result.updated} sản phẩm`);
      } else if (result.skipped > 0 && result.failed.length === 0) {
        toast.info("Tất cả sản phẩm đã có stock_by_size");
      } else {
        toast.warning("Chưa đồng bộ được sản phẩm nào");
      }
      if (result.failed.length > 0) {
        toast.error(result.failed.slice(0, 3).join(" · "));
      }
      load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setBackfilling(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedMockProducts();
      toast.success(
        count > 0
          ? `Đã nhập ${count} sản phẩm mẫu vào PocketBase`
          : "Tất cả sản phẩm mẫu đã có trên PocketBase",
      );
      load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium tracking-[0.16em] text-zinc-300"
            >
              Quản lý sản phẩm
            </Badge>
            <div className="space-y-2">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
                Danh mục bán hàng
              </h1>
              <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
                Theo dõi số lượng sản phẩm, danh mục đang bán và cập nhật nội dung
                hiển thị trên cửa hàng từ một nơi gọn hơn.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[480px]">
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Tổng sản phẩm
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {list.length}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Danh mục
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {categories}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Tổng tồn kho
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {totalStockUnits}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <p className="text-sm text-zinc-400">
            Quản lý dữ liệu sản phẩm đang hiển thị trong PocketBase.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {list.length === 0 && (
            <Button
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.03] hover:bg-white/[0.08]"
              onClick={handleSeed}
              disabled={seeding}
            >
              {seeding ? "Đang nhập..." : "Nhập sản phẩm mẫu"}
            </Button>
          )}
          {list.length > 0 && needsStockBySizeSetup && (
            <Button
              variant="outline"
              className="rounded-full border-amber-500/30 bg-amber-500/10 text-amber-100 hover:bg-amber-500/20"
              onClick={handleBackfillStock}
              disabled={backfilling}
            >
              {backfilling ? "Đang đồng bộ..." : "Đồng bộ tồn kho theo size"}
            </Button>
          )}
          <Button className="rounded-full gap-1.5 px-4" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Thêm
          </Button>
        </div>
      </div>

      {list.length === 0 && (
        <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.22)]">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
              Chưa có sản phẩm trên PocketBase
            </h2>
            <p className="text-sm leading-6 text-zinc-400">
              Trang chủ hiện vẫn đang dùng dữ liệu từ{" "}
              <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-200">
                lib/data/products.ts
              </code>
              . Sau khi cấu hình rules, bạn có thể nhập dữ liệu mẫu để bắt đầu quản lý
              trực tiếp từ admin.
            </p>
          </div>
          <div className="mt-5">
            <PbRulesHint collection="products" />
          </div>
        </section>
      )}

      {list.length > 0 && needsStockBySizeSetup && (
        <section className="overflow-hidden rounded-[28px] border border-amber-500/25 bg-amber-500/8 p-5 shadow-[0_18px_60px_rgba(0,0,0,0.18)]">
          <p className="text-sm font-medium text-amber-100">
            Chưa có tồn kho theo size trên PocketBase
          </p>
          <p className="mt-1 text-sm text-amber-200/80">
            Tạo field JSON <code className="text-amber-50">stock_by_size</code> trong collection
            products, sau đó bấm nút đồng bộ bên trên.
          </p>
          <div className="mt-4">
            <PbRulesHint collection="products" />
          </div>
        </section>
      )}

      {pbSchema && !pbSchema.hasImageUrls && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          Thiếu field <code className="text-rose-50">image_urls</code> (JSON) trên PocketBase —
          ảnh URL sẽ không lưu được khi bấm Lưu.
        </div>
      )}

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="flex flex-col gap-2 border-b border-white/8 px-6 py-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            Danh sách sản phẩm
          </p>
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
                Sản phẩm đang bán
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Chỉnh sửa nhanh tên, giá, danh mục và hình ảnh sản phẩm trong cửa hàng.
              </p>
            </div>
            <Badge
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.04] px-3 py-1 text-zinc-300"
            >
              {list.length} sản phẩm
            </Badge>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500">
              <tr>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Sản phẩm
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Giá
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Tồn kho
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Danh mục
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr
                  key={p.id}
                  className="border-t border-white/8 text-zinc-200 transition-colors hover:bg-white/[0.025]"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
                        {p.images[0] && !brokenImages[p.id] ? (
                          <Image
                            src={p.images[0]}
                            alt={p.name}
                            fill
                            className="object-cover"
                            unoptimized
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [p.id]: true }))
                            }
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.09),transparent_65%)] px-2 text-center text-[10px] font-medium leading-4 text-zinc-500">
                            Ảnh sản phẩm
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-medium text-zinc-100">{p.name}</p>
                        <p className="truncate text-xs text-zinc-500">{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="font-medium tabular-nums text-zinc-100">
                        {formatPrice(p.price)}
                      </p>
                      {p.sale_price && p.price > 0 ? (
                        <p className="text-xs tabular-nums text-emerald-300">
                          Giảm {getDiscountPercent(p.price, p.sale_price)}% →{" "}
                          {formatPrice(p.sale_price)}
                        </p>
                      ) : (
                        <p className="text-xs text-zinc-500">Chưa giảm giá</p>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p
                      className={cn(
                        "font-medium tabular-nums",
                        (p.stock ?? 0) <= 0
                          ? "text-rose-300"
                          : (p.stock ?? 0) <= 5
                            ? "text-amber-300"
                            : "text-zinc-100",
                      )}
                    >
                      {p.stock ?? 0}
                    </p>
                    {Object.keys(p.stockBySize).length > 0 && !p.stockBySize["*"] && (
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {Object.keys(p.stockBySize).length} size
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant="outline"
                      className="rounded-full border-white/10 bg-white/[0.04] px-3 py-1 text-zinc-300"
                    >
                      {getCategoryLabel(p.category)}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="rounded-full hover:bg-white/[0.08]"
                        onClick={() => openEdit(p)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="rounded-full text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
                        onClick={() => handleDelete(p.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center">
                    <div className="mx-auto max-w-md space-y-2">
                      <p className="font-heading text-lg font-semibold text-zinc-100">
                        Chưa có sản phẩm trong kho admin
                      </p>
                      <p className="text-sm leading-6 text-zinc-400">
                        Bắt đầu bằng cách nhập sản phẩm mẫu hoặc thêm thủ công sản phẩm đầu
                        tiên để hoàn thiện danh mục.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[min(90vh,900px)] flex-col overflow-hidden border-white/10 bg-zinc-950/95 p-0 text-zinc-100 shadow-[0_22px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:max-w-2xl">
          <DialogHeader className="shrink-0 border-b border-white/10 px-6 pb-4 pt-6">
            <DialogTitle className="font-heading text-2xl tracking-tight">
              {editing ? "Sửa sản phẩm" : "Thêm sản phẩm"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label className="text-zinc-300">Tên</Label>
              <Input
                className="border-white/10 bg-white/[0.03]"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-zinc-300">Slug</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300">Danh mục</Label>
                <select
                  className="border-white/10 bg-white/[0.03]"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  required
                >
                  {ADMIN_CATEGORY_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-zinc-300">Giá (VND)</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: +e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300">Giảm giá (%)</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  type="number"
                  min={0}
                  max={99}
                  step={1}
                  placeholder="vd. 20"
                  value={salePercent}
                  onChange={(e) =>
                    setSalePercent(e.target.value === "" ? "" : +e.target.value)
                  }
                />
                {salePercent !== "" && salePercent > 0 && form.price > 0 && (
                  <p className="text-xs text-emerald-300/90 tabular-nums">
                    Giá sau giảm: {formatPrice(salePriceFromPercent(form.price, salePercent))}
                  </p>
                )}
              </div>
              <div className="space-y-2 col-span-2">
                <Label className="text-zinc-300">Danh sách size</Label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(SIZE_PRESETS).map(([key, preset]) => (
                    <Button
                      key={key}
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn(
                        "rounded-full border-white/10 bg-white/[0.03] text-xs",
                        activePreset === key &&
                          "border-primary bg-primary/15 text-primary-foreground",
                      )}
                      onClick={() => applySizePreset(key as keyof typeof SIZE_PRESETS)}
                    >
                      {preset.label}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full border-white/10 bg-white/[0.03] text-xs"
                    onClick={importSizesFromMock}
                  >
                    Lấy size từ web
                  </Button>
                  {form.sizes.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full border-rose-500/30 bg-rose-500/10 text-xs text-rose-200"
                      onClick={clearAllSizes}
                    >
                      Xóa hết size
                    </Button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    className="border-white/10 bg-white/[0.03]"
                    placeholder="Nhập size (vd. 42, M, Free size)"
                    value={sizeInput}
                    onChange={(e) => setSizeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSize(sizeInput);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0 rounded-full border-white/10"
                    onClick={() => addSize(sizeInput)}
                  >
                    Thêm
                  </Button>
                </div>
                {form.sizes.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {form.sizes.map((size) => (
                      <Badge
                        key={size}
                        variant="outline"
                        className="rounded-full border-white/10 bg-white/[0.04] pl-3 pr-1 py-1 gap-1"
                      >
                        {size}
                        <button
                          type="button"
                          className="rounded-full p-0.5 hover:bg-white/10"
                          onClick={() => removeSize(size)}
                          aria-label={`Xóa size ${size}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 rounded-lg border border-dashed border-white/10 px-3 py-3">
                    Thêm size thủ công hoặc chọn preset Giày/Áo — không cần slug khớp web.
                  </p>
                )}
              </div>
              <div className="space-y-2 col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-zinc-300">
                    Tồn kho theo size
                    {form.stock > 0 && (
                      <span className="ml-2 text-xs font-normal text-zinc-500">
                        (tổng {form.stock})
                      </span>
                    )}
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full border-white/10 bg-white/[0.03] text-xs"
                    onClick={applyDefaultStockForSizes}
                  >
                    Mặc định 10/size
                  </Button>
                </div>
                {formSizes.length === 0 ? (
                  <p className="text-xs text-zinc-500 rounded-lg border border-dashed border-white/10 px-3 py-4">
                    Thêm size ở mục trên để nhập tồn kho từng size.
                  </p>
                ) : (
                  <div className="max-h-52 overflow-y-auto rounded-lg border border-white/10 p-2">
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {formSizes.map((size) => (
                        <div key={size} className="space-y-1">
                          <Label className="text-[11px] text-zinc-500">{size}</Label>
                          <Input
                            className="border-white/10 bg-white/[0.03] h-9"
                            type="number"
                            min={0}
                            value={form.stockBySize[size] ?? 0}
                            onChange={(e) => updateSizeStock(size, +e.target.value || 0)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {editing && formSizes.length > 0 && (
                <div className="space-y-3 col-span-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="space-y-1">
                    <Label className="text-zinc-200">Nhập / xuất kho thủ công</Label>
                    <p className="text-xs text-zinc-500">
                      Chọn loại biến động kho, nhập số lượng theo từng size và lưu lý do để
                      lịch sử kho rõ ràng hơn.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-zinc-300">Loại biến động kho</Label>
                    <select
                      className="h-10 rounded-full border border-white/10 bg-white/[0.03] px-3 text-sm text-zinc-100 [color-scheme:dark]"
                      value={stockReasonType}
                      onChange={(e) =>
                        setStockReasonType(
                          e.target.value as (typeof STOCK_REASON_OPTIONS)[number]["value"],
                        )
                      }
                    >
                      {STOCK_REASON_OPTIONS.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                          className="bg-zinc-950 text-zinc-100"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {formSizes.map((size) => (
                      <div key={size} className="space-y-1">
                        <Label className="text-[11px] text-zinc-500">{size}</Label>
                        <Input
                          className="border-white/10 bg-white/[0.03] h-9"
                          type="number"
                          step={1}
                          min={0}
                          value={stockDelta[size] ?? ""}
                          onChange={(e) =>
                            setStockDelta((prev) => ({
                              ...prev,
                              [size]: e.target.value === "" ? "" : Math.abs(Number(e.target.value)),
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-zinc-300">Lý do chỉnh kho</Label>
                    <Input
                      className="border-white/10 bg-white/[0.03]"
                      placeholder="vd. nhập hàng mới, kiểm kho thực tế..."
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full border-white/10"
                    disabled={adjustingStock}
                    onClick={() => void handleAdjustStock()}
                  >
                    {adjustingStock
                      ? "Đang cập nhật kho..."
                      : stockReasonType === "stock_import"
                        ? "Xác nhận nhập kho"
                        : stockReasonType === "stock_export"
                          ? "Xác nhận xuất kho"
                          : "Áp dụng điều chỉnh kho"}
                  </Button>
                </div>
              )}
              <div className="space-y-2 col-span-2">
                <Label className="text-zinc-300">Mô tả</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-300">Ảnh (image_urls)</Label>
              <div className="flex gap-2">
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  placeholder="https://images.unsplash.com/..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addImageUrl();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 rounded-full border-white/10 bg-white/[0.03] hover:bg-white/[0.08]"
                  onClick={addImageUrl}
                >
                  Thêm ảnh
                </Button>
              </div>
              {form.images.length > 0 && (
                <ul className="space-y-2 pt-1">
                  {form.images.map((url) => (
                    <li
                      key={url}
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                    >
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/[0.05]">
                        <Image src={url} alt="" fill className="object-cover" unoptimized />
                      </div>
                      <p className="flex-1 truncate text-xs text-zinc-400">{url}</p>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="shrink-0 rounded-full hover:bg-white/[0.08]"
                        onClick={() => removeImageUrl(url)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {editing && (
              <div className="space-y-3 border-t border-white/8 pt-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                    Lịch sử kho gần đây
                  </p>
                  <h3 className="mt-2 font-heading text-lg font-semibold text-zinc-50">
                    Biến động tồn kho
                  </h3>
                </div>
                {stockHistory.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-white/10 px-4 py-4 text-sm text-zinc-500">
                    Chưa có lịch sử kho hoặc collection `inventory_history` chưa được tạo.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {stockHistory.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-zinc-100">
                            Size {entry.size} · {entry.direction === "in" ? "+" : "-"}
                            {entry.quantity}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {entry.reason === "stock_import"
                              ? "nhập kho"
                              : entry.reason === "stock_export"
                                ? "xuất kho"
                                : entry.reason.replaceAll("_", " ")}{" "}
                            · {entry.stockBefore} → {entry.stockAfter}
                          </p>
                        </div>
                        <p className="text-xs text-zinc-500">
                          {new Date(entry.createdAt).toLocaleString("vi-VN")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>

            <div className="shrink-0 border-t border-white/10 bg-zinc-950/95 px-6 py-4">
              <Button type="submit" className="w-full rounded-full" disabled={loading}>
                {loading ? "Đang lưu..." : "Lưu"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
