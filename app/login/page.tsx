import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { GuestOnly } from "@/components/auth/GuestOnly";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description: "Đăng nhập tài khoản SPORTKICK",
};

export default function LoginPage() {
  return (
    <div className="container mx-auto px-4 py-12 md:py-20">
      <div className="mx-auto w-full max-w-md">
        <div className="text-center mb-8">
          <Link
            href="/"
            className="font-heading text-xl font-semibold tracking-[0.15em] inline-block mb-6"
          >
            SPORTKICK
          </Link>
          <h1 className="font-heading text-2xl md:text-3xl font-semibold tracking-tight">
            Đăng nhập
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Chào mừng trở lại — tiếp tục mua sắm bóng đá chính hãng
          </p>
        </div>

        <div className="surface-card p-6 md:p-8">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Đang tải...</p>}>
            <GuestOnly>
              <LoginForm />
            </GuestOnly>
          </Suspense>
        </div>
      </div>
    </div>
  );
}
