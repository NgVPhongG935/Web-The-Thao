"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import pb from "@/lib/pocketbase";

export function GuestOnly({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (pb.authStore.isValid) {
      const next = searchParams.get("next") ?? "/profile";
      router.replace(next);
      return;
    }
    setReady(true);
  }, [router, searchParams]);

  if (!ready) {
    return <p className="text-sm text-center text-muted-foreground">Đang kiểm tra...</p>;
  }

  return children;
}
