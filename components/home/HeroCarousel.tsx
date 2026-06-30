"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { heroImage } from "@/lib/images";
import type { HeroSlideContent } from "@/lib/media/types";

const FALLBACK_SLIDES: HeroSlideContent[] = [
  {
    eyebrow: "Khuyến mãi",
    title: "Ưu đãi lên đến 50%",
    subtitle: "Giảm thêm 10% khi mua từ 2 sản phẩm giảm giá",
    cta: "Mua ngay",
    href: "/category/giam-gia",
    imageSrc: heroImage("sale"),
  },
  {
    eyebrow: "Bộ sưu tập mới",
    title: "Giày FG mùa giải mới",
    subtitle: "Nike Phantom · Mercurial · Predator",
    cta: "Khám phá",
    href: "/category/giay-da-banh",
    imageSrc: heroImage("boots"),
  },
  {
    eyebrow: "Đội tuyển & CLB",
    title: "Áo đấu chính hãng",
    subtitle: "Barcelona · Real Madrid · Việt Nam",
    cta: "Xem bộ sưu tập",
    href: "/category/ao-dau",
    imageSrc: heroImage("jerseys"),
  },
];

export function HeroCarousel({ slides }: { slides?: HeroSlideContent[] }) {
  const items = slides?.length ? slides : FALLBACK_SLIDES;

  return (
    <section className="relative">
      <Carousel opts={{ loop: true }}>
        <CarouselContent>
          {items.map((slide) => (
            <CarouselItem key={`${slide.title}-${slide.href}`}>
              <div className="relative min-h-[70dvh] w-full">
                <Image
                  src={slide.imageSrc}
                  alt={slide.title}
                  fill
                  sizes="100vw"
                  className="object-cover object-top"
                  priority
                  unoptimized={!slide.imageSrc.includes("images.unsplash.com")}
                />
                <div className="absolute inset-0 hero-gradient flex flex-col items-center justify-end md:justify-center text-center px-4 pb-20 md:pb-0 text-white">
                  <p className="text-[11px] uppercase tracking-[0.28em] mb-4 opacity-90 font-medium">
                    {slide.eyebrow}
                  </p>
                  <h2 className="font-heading text-3xl md:text-5xl lg:text-6xl font-semibold tracking-tight mb-4 text-balance max-w-3xl">
                    {slide.title}
                  </h2>
                  <p className="text-sm md:text-base opacity-90 mb-8 max-w-xl">{slide.subtitle}</p>
                  <Link
                    href={slide.href}
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "rounded-full px-8 bg-white text-zinc-950 hover:bg-white/90 hover:text-zinc-950",
                    )}
                  >
                    {slide.cta}
                  </Link>
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="left-4 border-white/30 bg-black/20 text-white hover:bg-black/40" />
        <CarouselNext className="right-4 border-white/30 bg-black/20 text-white hover:bg-black/40" />
      </Carousel>
    </section>
  );
}
