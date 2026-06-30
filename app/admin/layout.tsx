import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dark min-h-[70vh] text-zinc-50">
      <div className="container mx-auto px-4 py-10 md:py-14">{children}</div>
    </div>
  );
}
