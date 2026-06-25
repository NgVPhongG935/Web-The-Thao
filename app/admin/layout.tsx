import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="container mx-auto px-4 py-10 md:py-14">{children}</div>;
}
