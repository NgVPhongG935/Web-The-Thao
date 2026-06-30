import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import { PromoBanner } from "@/components/layout/PromoBanner";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SupportChatWidget } from "@/components/support/SupportChatWidget";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
});

const outfit = Outfit({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: "SPORTKICK — Cửa hàng bóng đá chính hãng",
    template: "%s | SPORTKICK",
  },
  description:
    "Mua giày đá banh, áo đấu, bóng và phụ kiện bóng đá chính hãng. Miễn phí vận chuyển đơn đầu tiên.",
  keywords: ["giày đá banh", "áo đấu", "bóng đá", "Nike", "Adidas", "thể thao"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${outfit.variable} dark h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-background grain">
        <ThemeProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-foreground focus:text-background focus:px-4 focus:py-2 focus:text-sm"
          >
            Chuyển tới nội dung chính
          </a>
          <PromoBanner />
          <Header />
          <main id="main-content" className="flex-1 page-glow">
            {children}
          </main>
          <Footer />
          <SupportChatWidget />
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
