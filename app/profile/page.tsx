import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileContent } from "@/components/auth/ProfileContent";

export const metadata: Metadata = {
  title: "Tài khoản",
  description: "Thông tin tài khoản SPORTKICK",
};

export default function ProfilePage() {
  return (
    <div className="container mx-auto px-4 py-12 md:py-20">
      <Suspense fallback={<p className="text-center text-muted-foreground text-sm py-16">Đang tải...</p>}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
