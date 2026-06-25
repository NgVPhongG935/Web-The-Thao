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

const slides = [
  {
    eyebrow: "Khuyến mãi",
    title: "Ưu đãi lên đến 50%",
    subtitle: "Giảm thêm 10% khi mua từ 2 sản phẩm giảm giá",
    cta: "Mua ngay",
    href: "/category/giam-gia",
    seed: "sale",
  },
  {
    eyebrow: "Bộ sưu tập mới",
    title: "Giày FG mùa giải mới",
    subtitle: "Nike Phantom · Mercurial · Predator",
    cta: "Khám phá",
    href: "/category/giay-da-banh",
    seed: "boots",
  },
  {
    eyebrow: "Đội tuyển & CLB",
    title: "Áo đấu chính hãng",
    subtitle: "Barcelona · Real Madrid · Việt Nam",
    cta: "Xem bộ sưu tập",
    href: "/category/ao-dau",
    seed: "jerseys",
  },
];

export function HeroCarousel() {
  return (
    <section className="relative">
      <Carousel opts={{ loop: true }}>
        <CarouselContent>
          {slides.map((slide) => (
            <CarouselItem key={slide.title}>
              <div className="relative min-h-[70dvh] w-full">
                <Image
                  src={heroImage(slide.seed)}
                  alt={slide.title}
                  fill
                  sizes="100vw"
                  className="object-cover"
                  priority
                />
                <div className="absolute inset-0 hero-gradient flex flex-col items-center justify-end md:justify-center text-center px-4 pb-20 md:pb-0 text-white">
                  <p className="text-[11px] uppercase tracking-[0.28em] mb-4 opacity-90 font-medium">
                    {slide.eyebrow}
                  </p>
                  <h2 className="font-heading text-3xl md:text-5xl lg:text-[3.5rem] font-semibold tracking-tight mb-4 text-balance max-w-3xl leading-[1.08]">
                    {slide.title}
                  </h2>
                  <p className="text-sm md:text-base mb-10 max-w-lg opacity-90 text-pretty leading-relaxed">
                    {slide.subtitle}
                  </p>
                  <Link
                    href={slide.href}
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "rounded-full px-10 font-medium tracking-wide shadow-lg shadow-black/25 hover:shadow-primary/20 transition-shadow",
                    )}
                  >
                    {slide.cta}
                  </Link>
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="left-4 border-white/30 bg-black/20 text-white hover:bg-black/40 hover:text-white" />
        <CarouselNext className="right-4 border-white/30 bg-black/20 text-white hover:bg-black/40 hover:text-white" />
      </Carousel>
    </section>
  );
}
