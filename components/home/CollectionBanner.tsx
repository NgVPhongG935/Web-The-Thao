import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { heroImage } from "@/lib/images";

export function CollectionBanner() {
  return (
    <section className="container mx-auto px-4 py-10 md:py-14">
      <div className="relative min-h-[14rem] md:min-h-[18rem] overflow-hidden rounded-2xl ring-1 ring-border/50 shadow-lg">
        <Image
          src={heroImage("euro-worldcup")}
          alt="BST Euro & World Cup"
          fill
          sizes="(max-width: 768px) 100vw, 1200px"
          className="object-cover"
        />
        <div className="absolute inset-0 hero-gradient flex flex-col items-center justify-center text-white text-center px-4">
          <p className="text-[11px] uppercase tracking-[0.25em] mb-2 opacity-90">
            Bộ sưu tập đặc biệt
          </p>
          <h3 className="font-heading text-2xl md:text-4xl font-semibold tracking-tight mb-5 text-balance">
            Euro & World Cup
          </h3>
          <Link
            href="/category/ao-dau"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "rounded-full border border-white/80 bg-white/10 text-white backdrop-blur-sm hover:bg-white hover:text-foreground",
            )}
          >
            Khám phá ngay
          </Link>
        </div>
      </div>
    </section>
  );
}
