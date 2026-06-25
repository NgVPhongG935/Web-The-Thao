import Link from "next/link";
import Image from "next/image";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { categoryImage } from "@/lib/images";

const tiles = [
  { name: "Giày đá banh", href: "/category/giay-da-banh", seed: "giay-da-banh" },
  { name: "Áo đấu", href: "/category/ao-dau", seed: "ao-dau" },
  { name: "Bóng", href: "/category/bong", seed: "bong" },
  { name: "Phụ kiện", href: "/category/phu-kien", seed: "phu-kien" },
];

export function CategoryTiles() {
  return (
    <section className="container mx-auto px-4 py-14 md:py-20">
      <SectionHeading eyebrow="Danh mục" title="Mua theo danh mục" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {tiles.map((tile) => (
          <Link
            key={tile.name}
            href={tile.href}
            className="group relative aspect-[3/4] overflow-hidden rounded-xl ring-1 ring-border/60 transition-all duration-300 hover:ring-primary/30 hover:shadow-lg hover:shadow-primary/5"
          >
            <Image
              src={categoryImage(tile.seed, 600, 800)}
              alt={tile.name}
              fill
              sizes="(max-width: 768px) 50vw, 25vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent transition-opacity duration-300 group-hover:from-black/65" />
            <span className="absolute bottom-4 left-0 right-0 text-center text-white text-sm md:text-base font-medium tracking-wide">
              {tile.name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
