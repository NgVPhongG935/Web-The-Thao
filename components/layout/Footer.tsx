"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Mail, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import { categories } from "@/lib/data/categories";

const helpLinks = [
  { label: "Kiểm tra trạng thái đơn hàng", href: "/track-order" },
  { label: "Câu hỏi thường gặp", href: "#" },
  { label: "Liên hệ", href: "#" },
  { label: "Chính sách giao hàng", href: "#" },
  { label: "Chính sách đổi trả", href: "#" },
];

const aboutLinks = [
  { label: "Về SPORTKICK", href: "#" },
  { label: "Cửa hàng", href: "#" },
  { label: "Khuyến mãi", href: "/category/giam-gia" },
];

export function Footer() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleNewsletterSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      toast.error("Vui lòng nhập email");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };

      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Đăng ký thất bại. Vui lòng thử lại.");
        return;
      }

      setEmail("");
      toast.success("Chúc mừng! Bạn đã đăng ký nhận ưu đãi thành công");
    } catch {
      toast.error("Không gửi được yêu cầu. Kiểm tra kết nối và thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="mt-auto border-t border-border/60 bg-secondary/30">
      <div className="section-rule" />
      <div className="container mx-auto px-4 py-14 md:py-16">
        <div className="surface-card mx-auto max-w-2xl p-8 md:p-10 text-center mb-14 md:mb-16">
          <p className="text-[11px] uppercase tracking-[0.22em] text-primary font-medium mb-3">
            Bản tin
          </p>
          <h2 className="font-heading text-xl md:text-2xl font-semibold tracking-tight mb-2 text-balance">
            Nhận ưu đãi bóng đá mới nhất
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Giảm giá độc quyền, ra mắt sản phẩm mới — gửi thẳng vào inbox.
          </p>
          <form
            className="flex flex-col sm:flex-row max-w-md mx-auto gap-2"
            onSubmit={(e) => void handleNewsletterSubmit(e)}
          >
            <input
              type="email"
              placeholder="Địa chỉ email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
              className="flex-1 border border-border bg-background/80 px-4 py-2.5 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-6 py-2.5 text-sm font-medium hover:opacity-90 transition-opacity rounded-lg shrink-0 disabled:opacity-60 disabled:pointer-events-none"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Đang xử lý...
                </>
              ) : (
                "Đăng ký"
              )}
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-10 text-sm">
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.15em] font-semibold mb-4 text-foreground">
              Danh mục
            </h3>
            <ul className="space-y-2.5 text-muted-foreground">
              {categories.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    href={`/category/${cat.slug}`}
                    className="hover:text-primary transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.15em] font-semibold mb-4 text-foreground">
              Cần giúp đỡ?
            </h3>
            <ul className="space-y-2.5 text-muted-foreground">
              {helpLinks.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="hover:text-primary transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.15em] font-semibold mb-4 text-foreground">
              Về chúng tôi
            </h3>
            <ul className="space-y-2.5 text-muted-foreground">
              {aboutLinks.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="hover:text-primary transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.15em] font-semibold mb-4 text-foreground">
              Liên hệ
            </h3>
            <ul className="space-y-3 text-muted-foreground text-sm">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary/80" strokeWidth={1.75} />
                Hotline: 1900 888 999
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary/80" strokeWidth={1.75} />
                support@sportkick.vn
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary/80" strokeWidth={1.75} />
                TP. Hồ Chí Minh, Việt Nam
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border/50 mt-12 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p className="font-heading tracking-[0.12em]">
            SPORT<span className="text-primary">KICK</span>
          </p>
          <p>© {new Date().getFullYear()} — Cửa hàng bóng đá chính hãng</p>
        </div>
      </div>
    </footer>
  );
}
