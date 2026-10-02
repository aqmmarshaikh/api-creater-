"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function TestLabRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard/tester");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground font-mono text-xs">
      Redirecting to Ultimate Tester...
    </div>
  );
}
