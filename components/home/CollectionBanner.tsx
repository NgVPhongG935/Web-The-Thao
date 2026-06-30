import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { heroImage } from "@/lib/images";
import type { BannerContent } from "@/lib/media/types";

const FALLBACK: BannerContent = {
  eyebrow: "Bộ sưu tập đặc biệt",
  title: "Euro & World Cup",
  cta: "Khám phá ngay",
  href: "/category/ao-dau",
  imageSrc: heroImage("euro-worldcup"),
};

export function CollectionBanner({ banner }: { banner?: BannerContent }) {
  const data = banner ?? FALLBACK;

  return (
    <section className="container mx-auto px-4 py-10 md:py-14">
      <div className="relative min-h-[14rem] md:min-h-[18rem] overflow-hidden rounded-2xl ring-1 ring-border/50 shadow-lg">
        <Image
          src={data.imageSrc}
          alt={data.title}
          fill
          sizes="(max-width: 768px) 100vw, 1200px"
          className="object-cover object-top"
          unoptimized={!data.imageSrc.includes("images.unsplash.com")}
        />
        <div className="absolute inset-0 hero-gradient flex flex-col items-center justify-center text-white text-center px-4">
          <p className="text-[11px] uppercase tracking-[0.25em] mb-2 opacity-90">
            {data.eyebrow}
          </p>
          <h3 className="font-heading text-2xl md:text-4xl font-semibold tracking-tight mb-5 text-balance">
            {data.title}
          </h3>
          <Link
            href={data.href}
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "rounded-full border border-white/80 bg-white/10 text-white backdrop-blur-sm hover:bg-white hover:text-zinc-950",
            )}
          >
            {data.cta}
          </Link>
        </div>
      </div>
    </section>
  );
}
