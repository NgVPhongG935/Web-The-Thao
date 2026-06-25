import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TrackOrderContent } from "@/components/orders/TrackOrderContent";

export const metadata: Metadata = {
  title: "Kiểm tra đơn hàng",
  description: "Tra cứu trạng thái đơn hàng SPORTKICK",
};

export default function TrackOrderPage() {
  return (
    <div className="container mx-auto px-4 py-10 md:py-14">
      <SectionHeading title="Giỏ hàng" />
      <Suspense fallback={<p className="text-center text-muted-foreground">Đang tải...</p>}>
        <TrackOrderContent />
      </Suspense>
    </div>
  );
}
