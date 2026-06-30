import { HeroCarousel } from "@/components/home/HeroCarousel";
import { ValueStrip } from "@/components/home/ValueStrip";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { ProductSpotlight } from "@/components/home/ProductSpotlight";
import { CollectionBanner } from "@/components/home/CollectionBanner";
import { getHomeSiteContent } from "@/lib/site-content";

export const revalidate = 60;

export default async function HomePage() {
  const site = await getHomeSiteContent();

  return (
    <>
      <HeroCarousel slides={site.heroSlides} />
      <ValueStrip />
      <CategoryTiles tiles={site.categoryTiles} />
      <ProductSpotlight />
      <CollectionBanner banner={site.banner} />
    </>
  );
}
