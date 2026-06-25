import type { Category } from "@/lib/types";
import { categoryImage } from "@/lib/images";

export const categories: Category[] = [
  {
    slug: "hang-moi",
    name: "Hàng mới",
    description: "Giày và áo đấu mùa giải 2025/26",
    image: categoryImage("hang-moi"),
  },
  {
    slug: "giam-gia",
    name: "Giảm giá",
    description: "Ưu đãi lên đến 50% cuối mùa",
    image: categoryImage("giam-gia"),
  },
  {
    slug: "giay-da-banh",
    name: "Giày đá banh",
    description: "FG, AG, TF cho mọi loại sân",
    image: categoryImage("giay-da-banh"),
  },
  {
    slug: "ao-dau",
    name: "Áo đấu",
    description: "Áo sân nhà, sân khách và training",
    image: categoryImage("ao-dau"),
  },
  {
    slug: "bong",
    name: "Bóng",
    description: "Bóng thi đấu và tập luyện chính hãng",
    image: categoryImage("bong"),
  },
  {
    slug: "phu-kien",
    name: "Phụ kiện",
    description: "Tất, băng gối, găng tay và balo",
    image: categoryImage("phu-kien"),
  },
  {
    slug: "tre-em",
    name: "Trẻ em",
    description: "Giày và áo size nhỏ cho cầu thủ nhí",
    image: categoryImage("tre-em"),
  },
];

export function getCategoryBySlug(slug: string) {
  return categories.find((c) => c.slug === slug);
}
