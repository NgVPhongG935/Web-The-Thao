"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductImageEditor } from "@/components/admin/ProductImageEditor";
import { saveProduct, type PbProduct } from "@/lib/admin";
import { pbErrorMessage } from "@/lib/pocketbase";

export function ProductImagesDialog({
  product,
  open,
  onOpenChange,
  onSaved,
}: {
  product: PbProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (updated: PbProduct) => void;
}) {
  const [images, setImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (product && open) {
      setImages(product.images);
    }
  }, [product, open]);

  const handleSave = async () => {
    if (!product) return;
    setSaving(true);
    try {
      const { id, ...data } = product;
      const saved = await saveProduct({ ...data, images }, id);
      onSaved(saved);
      toast.success("Đã lưu ảnh sản phẩm");
      onOpenChange(false);
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Lưu ảnh thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90vh,820px)] flex-col overflow-hidden border-white/10 bg-zinc-950/95 p-0 text-zinc-100 sm:max-w-xl">
        <DialogHeader className="shrink-0 border-b border-white/10 px-6 pb-4 pt-6">
          <DialogTitle className="font-heading text-xl tracking-tight">
            Ảnh sản phẩm
          </DialogTitle>
          {product && (
            <p className="text-sm text-zinc-400 truncate">{product.name}</p>
          )}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <ProductImageEditor
            images={images}
            onChange={setImages}
            uploadPrefix={product?.name}
          />
        </div>
        <div className="shrink-0 border-t border-white/10 px-6 py-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-full border-white/10"
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button
            type="button"
            className="rounded-full"
            disabled={saving || !product}
            onClick={() => void handleSave()}
          >
            {saving ? "Đang lưu…" : "Lưu ảnh"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
