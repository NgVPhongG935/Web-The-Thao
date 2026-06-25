"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import pb, { pbErrorMessage, refreshAuth } from "@/lib/pocketbase";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const validate = () => {
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Vui lòng nhập email";
    else if (!isValidEmail(email)) next.email = "Email không hợp lệ";
    if (!password) next.password = "Vui lòng nhập mật khẩu";
    else if (password.length < 8) next.password = "Mật khẩu tối thiểu 8 ký tự";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const identity = email.trim().toLowerCase();
      await pb.collection("users").authWithPassword(identity, password);
      await refreshAuth();
      toast.success("Đăng nhập thành công");
      router.push(next === "/login" || next === "/register" ? "/profile" : next);
      router.refresh();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <Label htmlFor="login-email">Email</Label>
        <Input
          id="login-email"
          type="email"
          placeholder="ban@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!errors.email}
          disabled={loading}
        />
        {errors.email && (
          <p className="text-xs text-destructive">{errors.email}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="login-password">Mật khẩu</Label>
        <Input
          id="login-password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!errors.password}
          disabled={loading}
        />
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password}</p>
        )}
      </div>

      <Button type="submit" className="w-full h-10 rounded-sm" disabled={loading}>
        {loading ? "Đang đăng nhập..." : "Đăng nhập"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="text-foreground font-medium hover:underline">
          Đăng ký
        </Link>
      </p>

      {next === "/admin" && (
        <p className="text-xs text-muted-foreground text-center leading-relaxed border-t border-border pt-4">
          <strong>Admin:</strong> Đăng ký tài khoản → vào PocketBase Admin (
          <span className="tabular-nums">127.0.0.1:8080/_</span>) → collection{" "}
          <code className="text-foreground">users</code> → đặt field{" "}
          <code className="text-foreground">role</code> = <code className="text-foreground">admin</code>
        </p>
      )}
    </form>
  );
}
