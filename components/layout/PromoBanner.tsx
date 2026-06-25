"use client";

const promos = [
  "Miễn phí vận chuyển cho đơn hàng đầu tiên",
  "Ưu đãi lên đến 50% + Giảm thêm 10% khi mua từ 2 sản phẩm giảm giá",
  "Đổi trả dễ dàng trong vòng 7 ngày kể từ khi nhận sản phẩm",
];

export function PromoBanner() {
  return (
    <div className="relative overflow-hidden bg-foreground text-background text-[11px] md:text-xs py-2.5 tracking-wide">
      <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-transparent to-primary/20 pointer-events-none" />
      <div className="animate-marquee whitespace-nowrap flex relative">
        {[...promos, ...promos].map((text, i) => (
          <span key={i} className="mx-8 inline-flex items-center gap-2">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full bg-primary shrink-0"
              aria-hidden
            />
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}
