import type { CategorySlug } from "@/lib/types";

const U = "https://images.unsplash.com";

/** Verified Unsplash photo IDs (HTTP 200) mapped to product semantics */
const PHOTOS = {
  cleatsBlack: "photo-1579952363873-27f3bade9f55",
  cleatsWhite: "photo-1511886929837-354d827aae26",
  cleatsRed: "photo-1593341646782-e0b495cff86d",
  cleatsBlue: "photo-1611532736597-de2d4265fba3",
  cleatsGreen: "photo-1595950653106-6c9ebd614d3a",
  jerseyKit: "photo-1551958219-acbc608c6377",
  jerseyFans: "photo-1522778119026-d647f0596c20",
  matchAction: "photo-1574629810360-7efbbe195018",
  teamHuddle: "photo-1526232761682-d26e03ac148e",
  soccerBall: "photo-1529900748604-07564a03e7a6",
  soccerBall2: "photo-1543326727-cf6c39e8f84c",
  stadiumNight: "photo-1431324155629-1a6deb1dec8d",
  kidsSoccer: "photo-1560272564-c83b66b1ad12",
  socks: "photo-1552318965-6e6be7484ada",
  shinGuards: "photo-1571019613454-1cb2f99b2d8b",
  backpack: "photo-1553062407-98eeb64c6a62",
  goalkeeper: "photo-1461896836934-ffe607ba8211",
  matchWide: "photo-1577223625816-7546f13df25d",
} as const;

const MU_AWAY_JERSEY =
  "https://tse1.mm.bing.net/th/id/OIP.f5cg5lrTCM-Rp5MFFVDnjQHaHa?cb=thfvnextfalcon2&rs=1&pid=ImgDetMain&o=7&rm=3";

function resolveImage(photoOrUrl: string, width = 800, height?: number): string {
  if (photoOrUrl.startsWith("http://") || photoOrUrl.startsWith("https://")) {
    return photoOrUrl;
  }
  const h = height ?? width;
  return `${U}/${photoOrUrl}?w=${width}&h=${h}&fit=crop&q=80`;
}

/** Per-product images — visual matches product name & category */
const PRODUCT_PHOTOS: Record<string, string[]> = {
  "nike-phantom-gx-elite-fg": [PHOTOS.cleatsBlack, PHOTOS.cleatsWhite],
  "adidas-predator-accuracy-tf": [PHOTOS.cleatsWhite, PHOTOS.cleatsBlack],
  "puma-future-ultimate-ag": [PHOTOS.cleatsBlue, PHOTOS.cleatsGreen],
  "nike-mercurial-vapor-16-fg": [PHOTOS.cleatsRed, PHOTOS.cleatsBlack],
  "mizuno-morelia-neo-iv-fg": [PHOTOS.cleatsGreen, PHOTOS.cleatsWhite],
  "new-balance-furon-v7-fg": [PHOTOS.cleatsRed, PHOTOS.cleatsBlue],
  "ao-argentina-2024-san-nha": [PHOTOS.jerseyKit, PHOTOS.jerseyFans],
  "ao-real-madrid-2025-training": [PHOTOS.jerseyFans, PHOTOS.matchAction],
  "ao-mu-2025-san-khach": [MU_AWAY_JERSEY, PHOTOS.jerseyKit],
  "ao-viet-nam-2025-san-nha": [PHOTOS.teamHuddle, PHOTOS.jerseyFans],
  "ao-barcelona-2025-san-nha": [PHOTOS.jerseyKit, PHOTOS.teamHuddle],
  "nike-flight-ball": [PHOTOS.soccerBall, PHOTOS.soccerBall2],
  "adidas-al-rihla-pro": [PHOTOS.soccerBall2, PHOTOS.soccerBall],
  "mikasa-futsal-ffxt50": [PHOTOS.soccerBall, PHOTOS.stadiumNight],
  "nike-squad-socks-3-pack": [PHOTOS.socks, PHOTOS.shinGuards],
  "adidas-shin-guards": [PHOTOS.shinGuards, PHOTOS.socks],
  "nike-academy-backpack": [PHOTOS.backpack, PHOTOS.socks],
  "puma-ultra-grip-gloves": [PHOTOS.goalkeeper, PHOTOS.shinGuards],
  "nike-jr-phantom-gx-fg": [PHOTOS.kidsSoccer, PHOTOS.cleatsBlack],
  "adidas-jr-messi-f50": [PHOTOS.kidsSoccer, PHOTOS.cleatsRed],
};

const CATEGORY_PHOTOS: Record<CategorySlug, string> = {
  "giay-da-banh": PHOTOS.cleatsBlack,
  "ao-dau": PHOTOS.jerseyKit,
  bong: PHOTOS.soccerBall,
  "phu-kien": PHOTOS.backpack,
  "tre-em": PHOTOS.kidsSoccer,
  "hang-moi": PHOTOS.cleatsRed,
  "giam-gia": PHOTOS.matchAction,
};

const HERO_PHOTOS: Record<string, string> = {
  sale: PHOTOS.stadiumNight,
  boots: PHOTOS.cleatsBlack,
  jerseys: PHOTOS.jerseyKit,
  "euro-worldcup": PHOTOS.matchWide,
};

export function productImage(
  slug: string,
  width = 800,
  index = 0,
  category?: CategorySlug,
): string {
  const photos = PRODUCT_PHOTOS[slug];
  const photoId =
    photos?.[index] ??
    photos?.[0] ??
    (category ? CATEGORY_PHOTOS[category] : PHOTOS.matchAction);
  return resolveImage(photoId, width);
}

export function getProductImages(slug: string, category: CategorySlug): string[] {
  const photos = PRODUCT_PHOTOS[slug];
  if (photos?.length) {
    return photos.map((id) => resolveImage(id));
  }
  return [resolveImage(CATEGORY_PHOTOS[category])];
}

export function categoryImage(slug: string, width = 800, height = 800): string {
  const photoId =
    CATEGORY_PHOTOS[slug as CategorySlug] ?? PHOTOS.matchAction;
  return resolveImage(photoId, width, height);
}

export function heroImage(slide: string, width = 1600, height = 900): string {
  const photoId = HERO_PHOTOS[slide] ?? PHOTOS.stadiumNight;
  return resolveImage(photoId, width, height);
}
