import { BadgeCheck, PackageCheck, RefreshCw } from "lucide-react";

const items = [
  {
    icon: PackageCheck,
    title: "Miễn phí vận chuyển",
    desc: "Đơn đầu tiên trên toàn quốc",
    accent: "from-emerald-500/20 to-emerald-500/5 text-emerald-400 ring-emerald-500/20",
  },
  {
    icon: BadgeCheck,
    title: "Chính hãng 100%",
    desc: "Nike · Adidas · Puma",
    accent: "from-sky-500/20 to-sky-500/5 text-sky-400 ring-sky-500/20",
  },
  {
    icon: RefreshCw,
    title: "Đổi trả 7 ngày",
    desc: "Dễ dàng, không rắc rối",
    accent: "from-violet-500/20 to-violet-500/5 text-violet-400 ring-violet-500/20",
  },
];

export function ValueStrip() {
  return (
    <section className="border-y border-border/50 bg-gradient-to-b from-secondary/50 to-background">
      <div className="container mx-auto px-4 py-8 md:py-10">
        <div className="grid gap-4 md:grid-cols-3 md:gap-5">
          {items.map((item) => (
            <div
              key={item.title}
              className="group flex items-center gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4 transition hover:border-white/10 hover:bg-white/[0.05] md:flex-col md:items-center md:p-6 md:text-center"
            >
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ring-1 transition group-hover:scale-105 ${item.accent}`}
              >
                <item.icon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
              </div>
              <div>
                <p className="font-heading text-sm font-semibold tracking-tight text-zinc-100">
                  {item.title}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
