"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { authenticated, loading, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Only redirect if initialization has completed and user is genuinely unauthenticated
    if (!loading && status === "UNAUTHENTICATED" && !authenticated) {
      const redirectUrl = `/login?redirect=${encodeURIComponent(pathname)}`;
      router.replace(redirectUrl);
    }
  }, [authenticated, loading, status, router, pathname]);

  if (loading || status === "INITIALIZING") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background text-foreground p-4">
        <TerminalLoader
          message="Restoring secure session..."
          title="AuthGuard"
          size="md"
        />
      </div>
    );
  }

  if (!authenticated) {
    return null;
  }

  return <>{children}</>;
}
