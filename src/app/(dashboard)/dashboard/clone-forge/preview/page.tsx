"use client";

import { useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";

export default function LegacyPreviewRedirect() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");

  useEffect(() => {
    if (id) {
      router.replace(`/preview?id=${id}`);
    } else {
      router.replace("/dashboard/clone-forge");
    }
  }, [id, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-slate-950 text-slate-400 text-sm">
      <div className="flex items-center gap-2">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span>Opening standalone preview...</span>
      </div>
    </div>
  );
}
