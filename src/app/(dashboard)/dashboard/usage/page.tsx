"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Clock, ShieldCheck, Globe, Bot, Layers, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ApiKeyService } from "@/services/api-key.service";
import { ApiSlotStats, ApiKeyRecord } from "@/types/api-key";
import { GeminiAnalyticsDashboard } from "@/components/analytics/gemini-analytics-dashboard";
import Link from "next/link";

export default function UsagePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<ApiSlotStats | null>(null);
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [selectedScope, setSelectedScope] = useState<"stats_only" | "all" | string>("stats_only");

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

  // Identify Statistics Key vs Crawl Data Source Key
  const statsKey =
    keys.find((k) => k.keyLastFour === "63f3" || !k.permissions?.includes("website.read")) ||
    keys[0];
  const crawlKey = keys.find(
    (k) => k.permissions?.includes("website.read") || k.keyLastFour === "e1ed"
  );

  // Determine current active key according to selected scope
  const activeKey =
    selectedScope === "stats_only"
      ? statsKey
      : selectedScope === "all"
      ? null
      : keys.find((k) => k.id === selectedScope) || statsKey;

  const totalUsed =
    selectedScope === "all"
      ? keys.reduce((acc, k) => acc + (k.requestCount || 0), 0)
      : activeKey?.requestCount || 0;

  const filterKeyLastFour =
    selectedScope === "all"
      ? "all"
      : activeKey?.keyLastFour || statsKey?.keyLastFour || "63f3";

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <PageHeader
          title="Usage & Quotas"
          description="Authoritative real-time request counts, slot capacity monitoring, and Gemini Gateway telemetry."
        />

        {/* Scope / Key Filter Switcher */}
        {keys.length > 0 && (
          <div className="flex items-center gap-2 bg-card/70 border border-border/80 p-1.5 rounded-xl text-xs shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={() => setSelectedScope("stats_only")}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                selectedScope === "stats_only"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              Statistics Key ({statsKey?.keyLastFour ? `••••${statsKey.keyLastFour}` : "Only"})
            </button>

            <button
              type="button"
              onClick={() => setSelectedScope("all")}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                selectedScope === "all"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              All Keys Combined
            </button>
          </div>
        )}
      </div>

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
              <span>
                {selectedScope === "all" ? "Total Combined Processed" : "Statistics Key Processed"}
              </span>
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-emerald-400">{totalUsed} requests</div>
            <p className="text-xs text-muted-foreground mt-1">
              {selectedScope === "all" ? (
                <>Active Slots: {stats?.usedSlots || 0} / 5</>
              ) : (
                <>
                  Active: {activeKey?.name || "Statistics Key"} (
                  <span className="font-mono text-emerald-400">••••{activeKey?.keyLastFour}</span>)
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Notice & Direct Link for Website Crawl Data API Key */}
      {crawlKey && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-xl border border-sky-500/25 bg-sky-950/20 text-xs text-sky-200/90 gap-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0">
              <Globe className="h-4 w-4 text-sky-400" />
            </div>
            <div>
              <div className="font-semibold text-foreground flex items-center gap-2">
                <span>Crawl Data Source Key ({crawlKey.name})</span>
                <Badge variant="outline" className="font-mono text-[10px] text-sky-400 border-sky-500/30">
                  ••••{crawlKey.keyLastFour}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Crawl request logs, scraped website structure, and live playground tests are isolated in this key&apos;s dedicated Details section.
              </p>
            </div>
          </div>
          <Link
            href={`/dashboard/apis/${crawlKey.id}`}
            className="shrink-0 font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-500/30 hover:bg-sky-500/10 transition-colors"
          >
            <span>Open Crawl Details & Playground</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Gemini Gateway Real-Time Telemetry & Analytics Dashboard */}
      <GeminiAnalyticsDashboard filterKeyLastFour={filterKeyLastFour} />
    </div>
  );
}

