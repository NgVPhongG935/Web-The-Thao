import type { Product } from "@/lib/types";
import { getProductImages } from "@/lib/images";

const shoeSizes = ["38", "39", "40", "41", "42", "43", "44", "45"];
const jerseySizes = ["S", "M", "L", "XL", "XXL"];
const oneSize = ["Free size"];

export const products: Product[] = [
  {
    id: "1",
    slug: "nike-phantom-gx-elite-fg",
    name: "Giày Nike Phantom GX Elite FG",
    brand: "Nike",
    price: 4290000,
    salePrice: 3290000,
    category: "giay-da-banh",
    images: [
      "https://images.unsplash.com/photo-1517467867927-ff53d95fc401?w=800&q=80",
      "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80",
    ],
    sizes: shoeSizes,
    surface: "FG",
    tags: ["Giảm giá", "FG"],
    description:
      "Giày đá banh cao cấp với công nghệ Gripknit và đế FG cho sân cỏ tự nhiên.",
    specs: {
      "Loại sân": "FG - Sân cỏ tự nhiên",
      "Chất liệu": "Flyknit + TPU",
      "Mùa giải": "2025/26",
    },
    isNew: true,
    createdAt: "2025-08-01",
  },
  {
    id: "2",
    slug: "adidas-predator-accuracy-tf",
    name: "Giày Adidas Predator Accuracy.3 TF",
    brand: "Adidas",
    price: 2290000,
    salePrice: 1890000,
    category: "giay-da-banh",
    images: [
      "https://images.unsplash.com/photo-1556906781-95a6e4ef97fb?w=800&q=80",
    ],
    sizes: shoeSizes,
    surface: "TF",
    tags: ["Giảm giá", "TF"],
    description: "Giày sân nhân tạo với vùng tiếp xúc bóng được tối ưu cho kiểm soát.",
    specs: {
      "Loại sân": "TF - Sân nhân tạo",
      "Chất liệu": "Synthetic upper",
      "Mùa giải": "2025/26",
    },
    createdAt: "2025-07-15",
  },
  {
    id: "3",
    slug: "puma-future-ultimate-ag",
    name: "Giày Puma Future Ultimate AG",
    brand: "Puma",
    price: 3190000,
    category: "giay-da-banh",
    images: [
      "https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=800&q=80",
    ],
    sizes: shoeSizes,
    surface: "AG",
    tags: ["Hàng mới", "AG"],
    description: "Thiết kế FUZIONFIT360 ôm chân, đế AG cho sân cỏ nhân tạo dài.",
    specs: {
      "Loại sân": "AG - Cỏ nhân tạo",
      "Chất liệu": "Engineered mesh",
      "Mùa giải": "2025/26",
    },
    isNew: true,
    createdAt: "2025-09-01",
  },
  {
    id: "4",
    slug: "nike-mercurial-vapor-16-fg",
    name: "Giày Nike Mercurial Vapor 16 FG",
    brand: "Nike",
    price: 3890000,
    category: "giay-da-banh",
    images: [
      "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=800&q=80",
    ],
    sizes: shoeSizes,
    surface: "FG",
    tags: ["Hàng mới", "FG"],
    description: "Giày tốc độ nhẹ nhất dòng Mercurial, phù hợp cầu thủ chạy cánh.",
    specs: {
      "Loại sân": "FG",
      "Trọng lượng": "195g",
      "Mùa giải": "2025/26",
    },
    isNew: true,
    createdAt: "2025-09-10",
  },
  {
    id: "5",
    slug: "mizuno-morelia-neo-iv-fg",
    name: "Giày Mizuno Morelia Neo IV FG",
    brand: "Mizuno",
    price: 4590000,
    salePrice: 3990000,
    category: "giay-da-banh",
    images: [
      "https://images.unsplash.com/photo-1593341646782-e0b495cff86d?w=800&q=80",
    ],
    sizes: shoeSizes,
    surface: "FG",
    tags: ["Giảm giá", "FG"],
    description: "Da kangaroo cao cấp, cảm giác bóng truyền thống Nhật Bản.",
    specs: {
      "Loại sân": "FG",
      "Chất liệu": "Kangaroo leather",
      "Mùa giải": "2024/25",
    },
    createdAt: "2025-05-20",
  },
  {
    id: "6",
    slug: "ao-argentina-2024-san-nha",
    name: "Áo đấu Argentina 2024 Sân nhà",
    brand: "Adidas",
    price: 1190000,
    salePrice: 890000,
    category: "ao-dau",
    images: [
      "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800&q=80",
    ],
    sizes: jerseySizes,
    tags: ["Giảm giá", "Fan"],
    description: "Áo đấu chính thức đội tuyển Argentina, sọc xanh trắng iconic.",
    specs: {
      "Phiên bản": "Fan version",
      "Chất liệu": "100% Polyester tái chế",
      "Mùa giải": "2024",
    },
    createdAt: "2025-06-01",
  },
  {
    id: "7",
    slug: "ao-real-madrid-2025-training",
    name: "Áo Real Madrid 2025 Training",
    brand: "Adidas",
    price: 990000,
    category: "ao-dau",
    images: [
      "https://images.unsplash.com/photo-1551958219-acbc608c6377?w=800&q=80",
    ],
    sizes: jerseySizes,
    tags: ["Hàng mới", "Training"],
    description: "Áo tập luyện CLB Real Madrid mùa giải mới, thoáng khí AEROREADY.",
    specs: {
      "Phiên bản": "Training",
      "Chất liệu": "Polyester",
      "Mùa giải": "2025/26",
    },
    isNew: true,
    createdAt: "2025-08-20",
  },
  {
    id: "8",
    slug: "ao-mu-2025-san-khach",
    name: "Áo Manchester United 2025 Sân khách",
    brand: "Adidas",
    price: 1290000,
    salePrice: 990000,
    category: "ao-dau",
    images: [
      "https://tse1.mm.bing.net/th/id/OIP.f5cg5lrTCM-Rp5MFFVDnjQHaHa?cb=thfvnextfalcon2&rs=1&pid=ImgDetMain&o=7&rm=3",
    ],
    sizes: jerseySizes,
    tags: ["Giảm giá"],
    description: "Áo sân khách MU phong cách retro, logo 3 sọc Adidas.",
    specs: {
      "Phiên bản": "Fan version",
      "Chất liệu": "Polyester",
      "Mùa giải": "2025/26",
    },
    createdAt: "2025-07-01",
  },
  {
    id: "9",
    slug: "ao-viet-nam-2025-san-nha",
    name: "Áo đấu Việt Nam 2025 Sân nhà",
    brand: "Kamito",
    price: 690000,
    category: "ao-dau",
    images: [
      "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800&q=80",
    ],
    sizes: jerseySizes,
    tags: ["Hàng mới", "Fan"],
    description: "Áo đỏ truyền thống ĐTQG Việt Nam, thiết kế lấy cảm hứng sao vàng.",
    specs: {
      "Phiên bản": "Fan version",
      "Chất liệu": "Polyester",
      "Mùa giải": "2025",
    },
    isNew: true,
    createdAt: "2025-09-15",
  },
  {
    id: "10",
    slug: "nike-flight-ball",
    name: "Bóng Nike Flight",
    brand: "Nike",
    price: 1590000,
    salePrice: 1290000,
    category: "bong",
    images: [
      "https://images.unsplash.com/photo-1614632537428-9e0c4b0b8b8b?w=800&q=80",
    ],
    sizes: oneSize,
    tags: ["Giảm giá"],
    description: "Bóng thi đấu chính thức Premier League, công nghệ Aerowsculpt.",
    specs: {
      Size: "Size 5",
      "Chứng nhận": "FIFA Quality Pro",
      "Mùa giải": "2025/26",
    },
    createdAt: "2025-06-15",
  },
  {
    id: "11",
    slug: "adidas-al-rihla-pro",
    name: "Bóng Adidas Al Rihla Pro",
    brand: "Adidas",
    price: 1890000,
    category: "bong",
    images: [
      "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80",
    ],
    sizes: oneSize,
    tags: ["Hàng mới"],
    description: "Bóng thi đấu cao cấp, thiết kế lấy cảm hứng World Cup.",
    specs: {
      Size: "Size 5",
      "Chứng nhận": "FIFA Quality Pro",
      "Mùa giải": "2025",
    },
    isNew: true,
    createdAt: "2025-08-05",
  },
  {
    id: "12",
    slug: "mikasa-futsal-ffxt50",
    name: "Bóng Futsal Mikasa FFXT50",
    brand: "Mikasa",
    price: 890000,
    category: "bong",
    images: [
      "https://images.unsplash.com/photo-1518607929223-4ae3c7fb7a83?w=800&q=80",
    ],
    sizes: oneSize,
    tags: ["Futsal"],
    description: "Bóng futsal chính thức, độ nảy ổn định cho sân trong nhà.",
    specs: {
      Size: "Size 4",
      "Loại sân": "Futsal / IC",
      "Chứng nhận": "FIFA Approved",
    },
    createdAt: "2025-04-10",
  },
  {
    id: "13",
    slug: "nike-squad-socks-3-pack",
    name: "Tất Nike Squad 3 Đôi",
    brand: "Nike",
    price: 290000,
    salePrice: 190000,
    category: "phu-kien",
    images: [
      "https://images.unsplash.com/photo-1552318965-6e6be7484ada?w=800&q=80",
    ],
    sizes: ["S", "M", "L"],
    tags: ["Giảm giá"],
    description: "Tất đá banh Dri-FIT, gói 3 đôi, thoáng khí và co giãn.",
    specs: {
      "Chất liệu": "Polyester / Nylon / Spandex",
      "Số lượng": "3 đôi",
    },
    createdAt: "2025-03-01",
  },
  {
    id: "14",
    slug: "adidas-shin-guards",
    name: "Băng ống đồng Adidas",
    brand: "Adidas",
    price: 390000,
    category: "phu-kien",
    images: [
      "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&q=80",
    ],
    sizes: ["S", "M", "L"],
    tags: ["Bảo vệ"],
    description: "Ống đồng nhẹ với lớp đệm EVA, túi giữ chắc chắn.",
    specs: {
      "Chất liệu": "Polypropylene + EVA",
      "Bảo vệ": "Ống chân",
    },
    createdAt: "2025-02-15",
  },
  {
    id: "15",
    slug: "nike-academy-backpack",
    name: "Balo Nike Academy",
    brand: "Nike",
    price: 890000,
    salePrice: 690000,
    category: "phu-kien",
    images: [
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80",
    ],
    sizes: oneSize,
    tags: ["Giảm giá"],
    description: "Balo thể thao 24L, ngăn riêng đựng giày và bóng.",
    specs: {
      "Dung tích": "24L",
      "Ngăn giày": "Có",
    },
    createdAt: "2025-05-01",
  },
  {
    id: "16",
    slug: "puma-ultra-grip-gloves",
    name: "Găng tay thủ môn Puma Ultra Grip",
    brand: "Puma",
    price: 790000,
    category: "phu-kien",
    images: [
      "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800&q=80",
    ],
    sizes: ["7", "8", "9", "10"],
    tags: ["Thủ môn"],
    description: "Găng tay latex 4mm, grip mạnh trên mọi điều kiện thời tiết.",
    specs: {
      "Chất liệu": "Latex 4mm",
      "Cut": "Negative",
    },
    isNew: true,
    createdAt: "2025-09-01",
  },
  {
    id: "17",
    slug: "nike-jr-phantom-gx-fg",
    name: "Giày Nike Jr Phantom GX FG Trẻ em",
    brand: "Nike",
    price: 1590000,
    salePrice: 1290000,
    category: "tre-em",
    images: [
      "https://images.unsplash.com/photo-1560272564-c83b66b1ad12?w=800&q=80",
    ],
    sizes: ["32", "33", "34", "35", "36", "37", "38"],
    surface: "FG",
    tags: ["Giảm giá", "Trẻ em"],
    description: "Phiên bản trẻ em của Phantom GX, hỗ trợ phát triển kỹ thuật.",
    specs: {
      "Loại sân": "FG",
      "Độ tuổi": "8-14 tuổi",
    },
    createdAt: "2025-07-20",
  },
  {
    id: "18",
    slug: "adidas-jr-messi-f50",
    name: "Giày Adidas Jr Messi F50 FG",
    brand: "Adidas",
    price: 1390000,
    category: "tre-em",
    images: [
      "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80",
    ],
    sizes: ["32", "33", "34", "35", "36", "37"],
    surface: "FG",
    tags: ["Hàng mới", "Trẻ em"],
    description: "Giày Messi F50 phiên bản nhí, nhẹ và linh hoạt.",
    specs: {
      "Loại sân": "FG",
      "Độ tuổi": "8-12 tuổi",
    },
    isNew: true,
    createdAt: "2025-08-25",
  },
  {
    id: "19",
    slug: "new-balance-furon-v7-fg",
    name: "Giày New Balance Furon v7 FG",
    brand: "New Balance",
    price: 2790000,
    salePrice: 2190000,
    category: "giay-da-banh",
    images: [
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80",
    ],
    sizes: shoeSizes,
    surface: "FG",
    tags: ["Giảm giá", "FG"],
    description: "Giày tấn công với upper Hypoknit siêu mỏng.",
    specs: {
      "Loại sân": "FG",
      "Chất liệu": "Hypoknit",
    },
    createdAt: "2025-06-10",
  },
  {
    id: "20",
    slug: "ao-barcelona-2025-san-nha",
    name: "Áo Barcelona 2025 Sân nhà",
    brand: "Nike",
    price: 1290000,
    category: "ao-dau",
    images: [
      "https://images.unsplash.com/photo-1551958219-acbc608c6377?w=800&q=80",
    ],
    sizes: jerseySizes,
    tags: ["Hàng mới"],
    description: "Áo sọc blaugrana truyền thống, logo Spotify sponsor.",
    specs: {
      "Phiên bản": "Fan version",
      "Mùa giải": "2025/26",
    },
    isNew: true,
    createdAt: "2025-09-05",
  },
];

// Gán ảnh đúng loại sản phẩm (giày/áo/bóng/phụ kiện)
for (const p of products) {
  p.images = getProductImages(p.slug, p.category);
}

export function getProductBySlug(slug: string) {
  return products.find((p) => p.slug === slug);
}

export function searchProducts(query: string, limit = 8) {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return products
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    )
    .slice(0, limit);
}

export function getProductsByCategory(slug: string) {
  if (slug === "giam-gia") {
    return products.filter((p) => p.salePrice !== undefined);
  }
  if (slug === "hang-moi") {
    return products.filter((p) => p.isNew);
  }
  return products.filter((p) => p.category === slug);
}

export function getSpotlightProducts() {
  return products.filter((p) => p.isNew || p.salePrice).slice(0, 8);
}

export function getRelatedProducts(product: Product, limit = 4) {
  return products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, limit);
}

export function getEffectivePrice(product: Product) {
  return product.salePrice ?? product.price;
}
