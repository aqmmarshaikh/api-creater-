import React from "react";
import { Progress } from "@/components/ui/progress";
import { ApiSlotStats } from "@/types/api-key";
import { Key, ShieldCheck } from "lucide-react";

export function ApiSlotIndicator({ stats }: { stats: ApiSlotStats }) {
  const isUnrestricted = stats.totalSlots > 5;
  const isMaxed = !isUnrestricted && stats.usedSlots >= stats.totalSlots;

  return (
    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {isUnrestricted ? (
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          ) : (
            <Key className="h-4 w-4 text-primary" />
          )}
          <h4 className="text-sm font-semibold text-foreground">
            {isUnrestricted ? "Super Admin API Allowance" : "API Slots Allowance"}
          </h4>
        </div>
        <span className="font-mono text-sm font-bold text-foreground">
          {isUnrestricted ? `${stats.usedSlots} Active (Unlimited)` : `${stats.usedSlots} / ${stats.totalSlots} used`}
        </span>
      </div>

      <Progress
        value={isUnrestricted ? Math.min(100, stats.usedSlots * 5) : stats.usedSlots}
        max={isUnrestricted ? 100 : stats.totalSlots}
        className="h-2.5 bg-secondary/80"
        indicatorClassName={isUnrestricted ? "bg-emerald-500" : isMaxed ? "bg-amber-500" : "bg-primary"}
      />

      <div className="flex items-center justify-between text-xs text-muted-foreground mt-3 pt-2 border-t border-border/40">
        <span>
          {isUnrestricted
            ? "Unlimited API key slots available"
            : isMaxed
            ? "All 5 slots currently occupied."
            : `${stats.availableSlots} slot${stats.availableSlots === 1 ? "" : "s"} available.`}
        </span>
        <span className="font-mono text-[11px]">
          {isUnrestricted ? "Unlimited Quota • No Expiration" : "Limit: 100 reqs / 3 days per key"}
        </span>
      </div>
    </div>
  );
}
