import Image from "next/image";
import { cn } from "@/lib/utils";

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

export function ProductImage({
  src,
  alt,
  className,
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority,
}: ProductImageProps) {
  const useUnoptimized =
    src.startsWith("http") && !src.includes("images.unsplash.com");

  return (
    <Image
      src={src}
      alt={alt}
      fill
      className={cn("object-cover object-top", className)}
      sizes={sizes}
      priority={priority}
      unoptimized={useUnoptimized}
    />
  );
}
