import Link from "next/link";
import { categories } from "@/lib/data/categories";

const navItems = [
  { label: "Hàng mới", href: "/category/hang-moi" },
  { label: "Giảm giá", href: "/category/giam-gia", highlight: true },
  {
    label: "Giày đá banh",
    href: "/category/giay-da-banh",
    children: [
      { label: "FG - Sân cỏ tự nhiên", href: "/category/giay-da-banh?surface=FG" },
      { label: "AG - Cỏ nhân tạo", href: "/category/giay-da-banh?surface=AG" },
      { label: "TF - Sân nhân tạo", href: "/category/giay-da-banh?surface=TF" },
      { label: "Xem tất cả", href: "/category/giay-da-banh" },
    ],
  },
  { label: "Áo đấu", href: "/category/ao-dau" },
  { label: "Bóng", href: "/category/bong" },
  { label: "Phụ kiện", href: "/category/phu-kien" },
  { label: "Trẻ em", href: "/category/tre-em" },
];

export { navItems };

export function MegaMenuContent() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-6">
      {categories
        .filter((c) => !["giam-gia", "hang-moi"].includes(c.slug))
        .map((cat) => (
          <div key={cat.slug}>
            <Link
              href={`/category/${cat.slug}`}
              className="font-semibold text-sm hover:underline"
            >
              {cat.name}
            </Link>
            <p className="text-xs text-muted-foreground mt-1">{cat.description}</p>
          </div>
        ))}
    </div>
  );
}
