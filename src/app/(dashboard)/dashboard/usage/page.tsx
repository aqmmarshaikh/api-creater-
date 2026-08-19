"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Activity, Key, ShieldCheck, Clock } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ApiKeyService } from "@/services/api-key.service";
import { ApiSlotStats, ApiKeyRecord } from "@/types/api-key";

import { GeminiAnalyticsDashboard } from "@/components/analytics/gemini-analytics-dashboard";

export default function UsagePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<ApiSlotStats | null>(null);
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = ApiKeyService.subscribeUserKeys(
      user.uid,
      (liveKeys, liveStats) => {
        setKeys(liveKeys);
        setStats(liveStats);
      },
      (err) => {
        console.warn("[UsagePage] Realtime subscription notice:", err);
      }
    );

    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [user]);

  const totalUsed = keys.reduce((acc, k) => acc + (k.requestCount || 0), 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Usage & Quotas"
        description="Authoritative real-time request counts, slot capacity monitoring, and Gemini Gateway telemetry."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Lifetime Quota Per Key</span>
              <Activity className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">100 requests</div>
            <p className="text-xs text-muted-foreground mt-1">Strict server-enforced cap per key</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Short-Window Rate Limit</span>
              <Clock className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">10 req / min</div>
            <p className="text-xs text-muted-foreground mt-1">Token Bucket anti-abuse protection</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Total Processed</span>
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-emerald-400">{totalUsed} requests</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active Slots: {stats?.usedSlots || 0} / 5
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Gemini Gateway Real-Time Telemetry & Analytics Dashboard */}
      <GeminiAnalyticsDashboard />
    </div>
  );
}
