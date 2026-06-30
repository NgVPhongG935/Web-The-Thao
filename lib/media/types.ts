export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  alt?: string;
  tags: string[];
  hasFile: boolean;
  externalUrl?: string;
  createdAt: string;
}

export interface SiteSlot {
  id: string;
  slotKey: string;
  imageUrl: string;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  ctaLabel?: string;
  href: string;
  enabled: boolean;
  sortOrder: number;
  mediaId?: string;
}

export interface HeroSlideContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
  imageSrc: string;
}

export interface CategoryTileContent {
  name: string;
  href: string;
  imageSrc: string;
  seed: string;
}

export interface BannerContent {
  eyebrow: string;
  title: string;
  cta: string;
  href: string;
  imageSrc: string;
}

export interface HomeSiteContent {
  heroSlides: HeroSlideContent[];
  categoryTiles: CategoryTileContent[];
  banner: BannerContent;
}
