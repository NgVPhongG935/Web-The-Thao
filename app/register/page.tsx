import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { GuestOnly } from "@/components/auth/GuestOnly";

export const metadata: Metadata = {
  title: "Đăng ký",
  description: "Tạo tài khoản SPORTKICK",
};

export default function RegisterPage() {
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
            Đăng ký
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Tạo tài khoản để theo dõi đơn hàng và nhận ưu đãi
          </p>
        </div>

        <div className="surface-card p-6 md:p-8">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Đang tải...</p>}>
            <GuestOnly>
              <RegisterForm />
            </GuestOnly>
          </Suspense>
        </div>
      </div>
    </div>
  );
}
