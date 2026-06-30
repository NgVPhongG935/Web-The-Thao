"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import pb from "@/lib/pocketbase";
import { isProductWishlisted, toggleWishlist } from "@/lib/wishlist";
import { pbErrorMessage } from "@/lib/pocketbase";
import { cn } from "@/lib/utils";

export function WishlistButton({
  productSlug,
  className,
  size = "icon",
}: {
  productSlug: string;
  className?: string;
  size?: "icon" | "sm";
}) {
  const router = useRouter();
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!pb.authStore.isValid) return;
    void isProductWishlisted(productSlug).then(setActive);
  }, [productSlug]);

  const handleClick = async () => {
    if (!pb.authStore.isValid) {
      toast.error("Đăng nhập để lưu yêu thích");
      router.push(`/login?next=/product/${productSlug}`);
      return;
    }
    setLoading(true);
    try {
      const next = await toggleWishlist(productSlug);
      setActive(next);
      toast.success(next ? "Đã thêm yêu thích" : "Đã bỏ yêu thích");
      window.dispatchEvent(new CustomEvent("sportkick:wishlist-changed"));
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Thao tác thất bại");
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) {
    return (
      <Button variant="ghost" size={size === "icon" ? "icon" : "sm"} className={className} aria-hidden>
        <Heart className="h-4 w-4 opacity-0" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={size === "icon" ? "icon" : "sm"}
      className={cn(className)}
      disabled={loading}
      aria-label={active ? "Bỏ yêu thích" : "Thêm yêu thích"}
      onClick={() => void handleClick()}
    >
      <Heart
        className={cn(
          size === "icon" ? "h-[18px] w-[18px]" : "h-4 w-4",
          active && "fill-[var(--sale)] text-[var(--sale)]",
        )}
      />
    </Button>
  );
}
