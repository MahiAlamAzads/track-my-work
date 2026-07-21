"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AppLogo } from "@/components/app-logo";
import { useAuth } from "@/components/auth/auth-provider";

const PUBLIC_PATHS = new Set(["/login", "/register"]);

export function AuthBoundary({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const isPublic = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (status === "loading") return;
    if (!isPublic && status === "unauthenticated") {
      const query = searchParams.toString();
      const next = `${pathname}${query ? `?${query}` : ""}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    } else if (isPublic && status === "authenticated") {
      router.replace("/");
    }
  }, [isPublic, pathname, router, searchParams, status]);

  if (status === "loading" || (!isPublic && status === "unauthenticated") || (isPublic && status === "authenticated")) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background px-6">
        <div className="space-y-4 text-center">
          <div className="flex justify-center"><AppLogo /></div>
          <div className="mx-auto h-1.5 w-36 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-foreground" />
          </div>
        </div>
      </div>
    );
  }

  return children;
}
