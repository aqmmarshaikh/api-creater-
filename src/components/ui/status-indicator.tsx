import * as React from "react";
import { cn } from "@/lib/utils/cn";
import { ApiKeyStatus } from "@/types/api-key";

export function StatusIndicator({ status }: { status: ApiKeyStatus }) {
  const configs: Record<ApiKeyStatus, { label: string; dotClass: string; badgeClass: string }> = {
    active: {
      label: "Active",
      dotClass: "bg-emerald-400 animate-pulse",
      badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    },
    expired: {
      label: "Expired",
      dotClass: "bg-zinc-500",
      badgeClass: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
    },
    exhausted: {
      label: "Exhausted",
      dotClass: "bg-amber-500",
      badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    },
    revoked: {
      label: "Revoked",
      dotClass: "bg-rose-500",
      badgeClass: "border-rose-500/30 bg-rose-500/10 text-rose-400",
    },
    disabled: {
      label: "Disabled",
      dotClass: "bg-amber-500",
      badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    },
  };

  const config = configs[status] || configs.expired;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        config.badgeClass
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", config.dotClass)} />
      {config.label}
    </span>
  );
}
