"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import pb, { pbErrorMessage } from "@/lib/pocketbase";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const validate = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Vui lòng nhập họ tên";
    else if (name.trim().length < 2) next.name = "Họ tên quá ngắn";
    if (!email.trim()) next.email = "Vui lòng nhập email";
    else if (!isValidEmail(email)) next.email = "Email không hợp lệ";
    if (!password) next.password = "Vui lòng nhập mật khẩu";
    else if (password.length < 8) next.password = "Mật khẩu tối thiểu 8 ký tự";
    if (!confirmPassword) next.confirmPassword = "Vui lòng xác nhận mật khẩu";
    else if (confirmPassword !== password)
      next.confirmPassword = "Mật khẩu xác nhận không khớp";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const identity = email.trim().toLowerCase();
      await pb.collection("users").create({
        name: name.trim(),
        email: identity,
        emailVisibility: true,
        password,
        passwordConfirm: confirmPassword,
      });
      await pb.collection("users").authWithPassword(identity, password);
      toast.success("Đăng ký thành công — tài khoản đã lưu trên PocketBase");
      router.push("/");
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
        <Label htmlFor="register-name">Họ và tên</Label>
        <Input
          id="register-name"
          type="text"
          placeholder="Nguyễn Văn A"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name}
          disabled={loading}
        />
        {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="register-email">Email</Label>
        <Input
          id="register-email"
          type="email"
          placeholder="ban@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!errors.email}
          disabled={loading}
        />
        {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="register-password">Mật khẩu</Label>
        <Input
          id="register-password"
          type="password"
          placeholder="Tối thiểu 8 ký tự"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!errors.password}
          disabled={loading}
        />
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="register-confirm">Xác nhận mật khẩu</Label>
        <Input
          id="register-confirm"
          type="password"
          placeholder="Nhập lại mật khẩu"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={!!errors.confirmPassword}
          disabled={loading}
        />
        {errors.confirmPassword && (
          <p className="text-xs text-destructive">{errors.confirmPassword}</p>
        )}
      </div>

      <Button type="submit" className="w-full h-10 rounded-sm" disabled={loading}>
        {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Đã có tài khoản?{" "}
        <Link href="/login" className="text-foreground font-medium hover:underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
