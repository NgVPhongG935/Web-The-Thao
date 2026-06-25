import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="container mx-auto px-4 py-24 text-center">
      <h1 className="text-4xl font-bold mb-4">404</h1>
      <p className="text-muted-foreground mb-8">Trang không tồn tại</p>
      <Link href="/" className={cn(buttonVariants(), "rounded-none")}>
        Về trang chủ
      </Link>
    </div>
  );
}
