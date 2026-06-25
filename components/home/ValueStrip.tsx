import { ShieldCheck, Truck, RotateCcw } from "lucide-react";

const items = [
  {
    icon: Truck,
    title: "Miễn phí vận chuyển",
    desc: "Đơn đầu tiên trên toàn quốc",
  },
  {
    icon: ShieldCheck,
    title: "Chính hãng 100%",
    desc: "Nike · Adidas · Puma",
  },
  {
    icon: RotateCcw,
    title: "Đổi trả 7 ngày",
    desc: "Dễ dàng, không rắc rối",
  },
];

export function ValueStrip() {
  return (
    <section className="border-y border-border/60 bg-secondary/40">
      <div className="container mx-auto px-4 py-8 md:py-10">
        <div className="grid gap-6 md:grid-cols-3 md:gap-8">
          {items.map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-4 md:flex-col md:items-center md:text-center"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/8 text-primary">
                <item.icon className="h-5 w-5" aria-hidden />
              </div>
              <div>
                <p className="font-heading text-sm font-semibold tracking-tight">
                  {item.title}
                </p>
                <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
