import pb from "@/lib/pocketbase";
import { categoryImage, heroImage } from "@/lib/images";
import { resolveMediaRecordUrl, parseTags } from "@/lib/media/resolve";
import type {
  BannerContent,
  CategoryTileContent,
  HeroSlideContent,
  HomeSiteContent,
  MediaAsset,
  SiteSlot,
} from "@/lib/media/types";
import type { RecordModel } from "pocketbase";

const DEFAULT_HERO: HeroSlideContent[] = [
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

const DEFAULT_TILES: CategoryTileContent[] = [
  { name: "Giày đá banh", href: "/category/giay-da-banh", seed: "giay-da-banh", imageSrc: categoryImage("giay-da-banh", 600, 800) },
  { name: "Áo đấu", href: "/category/ao-dau", seed: "ao-dau", imageSrc: categoryImage("ao-dau", 600, 800) },
  { name: "Bóng", href: "/category/bong", seed: "bong", imageSrc: categoryImage("bong", 600, 800) },
  { name: "Phụ kiện", href: "/category/phu-kien", seed: "phu-kien", imageSrc: categoryImage("phu-kien", 600, 800) },
];

const DEFAULT_BANNER: BannerContent = {
  eyebrow: "Bộ sưu tập đặc biệt",
  title: "Euro & World Cup",
  cta: "Khám phá ngay",
  href: "/category/ao-dau",
  imageSrc: heroImage("euro-worldcup"),
};

function mapMediaRecord(r: RecordModel): MediaAsset {
  const url =
    resolveMediaRecordUrl(r as RecordModel & { collectionId?: string }) ?? "";
  const file = Array.isArray(r.file) ? r.file[0] : r.file;
  return {
    id: r.id,
    name: String(r.name ?? "Ảnh"),
    url,
    alt: String(r.alt ?? "").trim() || undefined,
    tags: parseTags(r.tags),
    hasFile: Boolean(file),
    externalUrl: String(r.external_url ?? "").trim() || undefined,
    createdAt: r.created,
  };
}

function slotImageUrl(r: RecordModel): string {
  const expand = r.expand as { media_id?: RecordModel } | undefined;
  const fromMedia = resolveMediaRecordUrl(expand?.media_id);
  if (fromMedia) return fromMedia;
  const fallback = String(r.fallback_url ?? "").trim();
  if (fallback) return fallback;
  return "";
}

export function mapSiteSlot(r: RecordModel): SiteSlot {
  const mediaExpand = r.expand as { media_id?: RecordModel } | undefined;
  return {
    id: r.id,
    slotKey: String(r.slot_key ?? ""),
    imageUrl: slotImageUrl(r),
    title: String(r.title ?? ""),
    subtitle: String(r.subtitle ?? "").trim() || undefined,
    eyebrow: String(r.eyebrow ?? "").trim() || undefined,
    ctaLabel: String(r.cta_label ?? "").trim() || undefined,
    href: String(r.href ?? "/"),
    enabled: r.enabled !== false,
    sortOrder: Number(r.sort_order ?? 0),
    mediaId: (r.media_id as string) || mediaExpand?.media_id?.id || undefined,
  };
}

export async function fetchSiteSlots(): Promise<SiteSlot[]> {
  try {
    const res = await pb.collection("site_slots").getFullList({
      sort: "sort_order",
      expand: "media_id",
    });
    return res.map(mapSiteSlot);
  } catch {
    return [];
  }
}

export async function fetchMediaLibrary(): Promise<MediaAsset[]> {
  try {
    const res = await pb.collection("media").getFullList({ sort: "-id" });
    return res.map(mapMediaRecord);
  } catch {
    return [];
  }
}

function slotByPrefix(slots: SiteSlot[], prefix: string): SiteSlot[] {
  return slots
    .filter((s) => s.enabled && s.slotKey.startsWith(prefix))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getHomeSiteContent(): Promise<HomeSiteContent> {
  const slots = await fetchSiteSlots();
  if (slots.length === 0) {
    return {
      heroSlides: DEFAULT_HERO,
      categoryTiles: DEFAULT_TILES,
      banner: DEFAULT_BANNER,
    };
  }

  const heroFromSlots = slotByPrefix(slots, "hero-").map((s) => ({
    eyebrow: s.eyebrow ?? "",
    title: s.title,
    subtitle: s.subtitle ?? "",
    cta: s.ctaLabel ?? "Xem thêm",
    href: s.href,
    imageSrc: s.imageUrl || heroImage("sale"),
  }));

  const tileFromSlots = slotByPrefix(slots, "category-").map((s) => {
    const seed = s.slotKey.replace(/^category-/, "");
    return {
      name: s.title,
      href: s.href,
      seed,
      imageSrc: s.imageUrl || categoryImage(seed, 600, 800),
    };
  });

  const bannerSlot = slots.find((s) => s.slotKey === "banner-euro" && s.enabled);
  const banner: BannerContent = bannerSlot
    ? {
        eyebrow: bannerSlot.eyebrow ?? DEFAULT_BANNER.eyebrow,
        title: bannerSlot.title || DEFAULT_BANNER.title,
        cta: bannerSlot.ctaLabel ?? DEFAULT_BANNER.cta,
        href: bannerSlot.href || DEFAULT_BANNER.href,
        imageSrc: bannerSlot.imageUrl || DEFAULT_BANNER.imageSrc,
      }
    : DEFAULT_BANNER;

  return {
    heroSlides: heroFromSlots.length > 0 ? heroFromSlots : DEFAULT_HERO,
    categoryTiles: tileFromSlots.length > 0 ? tileFromSlots : DEFAULT_TILES,
    banner,
  };
}

export { mapMediaRecord };
