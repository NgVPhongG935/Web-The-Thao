import { HeroCarousel } from "@/components/home/HeroCarousel";
import { ValueStrip } from "@/components/home/ValueStrip";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { ProductSpotlight } from "@/components/home/ProductSpotlight";
import { CollectionBanner } from "@/components/home/CollectionBanner";

export default function HomePage() {
  return (
    <>
      <HeroCarousel />
      <ValueStrip />
      <CategoryTiles />
      <ProductSpotlight />
      <CollectionBanner />
    </>
  );
}
