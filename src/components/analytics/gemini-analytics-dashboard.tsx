"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { TelemetryService } from "@/services/telemetry.service";
import { GeminiTelemetryRecord, TelemetryDailyAggregate } from "@/types/telemetry";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Zap,
  Bot,
  ShieldAlert,
  BarChart3,
  Key,
} from "lucide-react";

export interface GeminiAnalyticsDashboardProps {
  filterKeyLastFour?: string;
}

export function GeminiAnalyticsDashboard({ filterKeyLastFour }: GeminiAnalyticsDashboardProps = {}) {
  const { user } = useAuth();
  const [logs, setLogs] = useState<GeminiTelemetryRecord[]>([]);
  const [aggregates, setAggregates] = useState<TelemetryDailyAggregate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const uid = user.uid;

    // Realtime subscription for telemetry logs
    const unsubLogs = TelemetryService.subscribeUserTelemetry(
      uid,
      (liveLogs) => {
        setLogs(liveLogs);
        setLoading(false);
      },
      () => setLoading(false),
      100
    );

    // Realtime subscription for daily aggregates
    const unsubAggs = TelemetryService.subscribeUserAggregates(
      uid,
      (liveAggs) => {
        setAggregates(liveAggs);
      },
      () => {}
    );

    return () => {
      if (typeof unsubLogs === "function") unsubLogs();
      if (typeof unsubAggs === "function") unsubAggs();
    };
  }, [user]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-48 bg-secondary/40 rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-card/40 border border-border/80 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  // Filter logs if a specific API Key is selected
  const effectiveLogs =
    filterKeyLastFour && filterKeyLastFour !== "all"
      ? logs.filter((l) => l.apiKeyLastFour === filterKeyLastFour)
      : logs;

  // Calculate real metrics from aggregates + logs
  const totalRequests =
    filterKeyLastFour && filterKeyLastFour !== "all"
      ? effectiveLogs.length
      : aggregates.reduce((acc, a) => acc + (a.totalRequests || 0), 0) || logs.length;

  const successfulRequests =
    filterKeyLastFour && filterKeyLastFour !== "all"
      ? effectiveLogs.filter((l) => l.success).length
      : aggregates.reduce((acc, a) => acc + (a.successful || 0), 0) || logs.filter((l) => l.success).length;

  const failedRequests = Math.max(0, totalRequests - successfulRequests);
  const successRate = totalRequests > 0 ? ((successfulRequests / totalRequests) * 100).toFixed(1) : "100.0";

  const totalLatencyMs = effectiveLogs.reduce((acc, l) => acc + (l.latencyMs || 0), 0);
  const avgLatencyMs =
    effectiveLogs.length > 0
      ? Math.round(totalLatencyMs / effectiveLogs.length)
      : 0;

  const rateLimitEvents =
    filterKeyLastFour && filterKeyLastFour !== "all"
      ? effectiveLogs.filter((l) => l.statusCode === 429).length
      : aggregates.reduce((acc, a) => acc + (a.rateLimitEvents || 0), 0) || logs.filter((l) => l.statusCode === 429).length;

  // Model breakdown
  const modelMap: Record<string, number> = {};
  effectiveLogs.forEach((l) => {
    const m = l.model || "gemini-1.5-flash";
    modelMap[m] = (modelMap[m] || 0) + 1;
  });

  // API Key usage breakdown
  const keyMap: Record<string, number> = {};
  effectiveLogs.forEach((l) => {
    const k = l.apiKeyLastFour ? `TB_live_••••${l.apiKeyLastFour}` : "Direct Gateway";
    keyMap[k] = (keyMap[k] || 0) + 1;
  });

  // Error breakdown
  const errorMap: Record<string, number> = {};
  effectiveLogs.forEach((l) => {
    if (l.errorCategory) {
      errorMap[l.errorCategory] = (errorMap[l.errorCategory] || 0) + 1;
    }
  });

  if (totalRequests === 0) {
    return (
      <Card className="bg-card/40 border-border/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              Gemini Gateway Telemetry & Analytics
            </span>
            {filterKeyLastFour && filterKeyLastFour !== "all" && (
              <Badge variant="outline" className="font-mono text-xs text-primary border-primary/40">
                Key: ••••{filterKeyLastFour}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={BarChart3}
            title={filterKeyLastFour && filterKeyLastFour !== "all" ? `No telemetry for key ••••${filterKeyLastFour}` : "No Gemini Gateway requests yet"}
            description="Send a POST request to /api/v1/ai/gemini with your TechyBoy API key to inspect live gateway telemetry and model analytics."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            Gemini Gateway Telemetry & Analytics
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time latency, model utilization, and status telemetry for calls routed through TechyBoy.
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-xs text-emerald-400 border-emerald-500/30">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse mr-1.5" />
          Realtime Active
        </Badge>
      </div>

      {/* Top Level Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 space-y-1">
            <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Total Requests</span>
              <Activity className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="text-2xl font-bold font-mono">{totalRequests}</div>
            <p className="text-[11px] text-muted-foreground">Passed through Gateway</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 space-y-1">
            <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Success Rate</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-400">{successRate}%</div>
            <p className="text-[11px] text-muted-foreground">{successfulRequests} successful / {failedRequests} failed</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 space-y-1">
            <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Average Latency</span>
              <Zap className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-amber-400">{avgLatencyMs}ms</div>
            <p className="text-[11px] text-muted-foreground">Server boundary latency</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardContent className="p-4 space-y-1">
            <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Rate Limit Events</span>
              <Clock className="h-3.5 w-3.5 text-sky-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-sky-400">{rateLimitEvents}</div>
            <p className="text-[11px] text-muted-foreground">10 req/min short-window</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80 col-span-2 lg:col-span-1">
          <CardContent className="p-4 space-y-1">
            <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Active Models</span>
              <Bot className="h-3.5 w-3.5 text-purple-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-purple-400">{Object.keys(modelMap).length}</div>
            <p className="text-[11px] text-muted-foreground">Unique Gemini models used</p>
          </CardContent>
        </Card>
      </div>

      {/* Model & Key Usage Distribution Grids */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Model Usage Breakdown */}
        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Bot className="h-3.5 w-3.5 text-primary" />
              Model Utilization Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(modelMap).map(([modelName, count]) => {
              const pct = Math.round((count / logs.length) * 100);
              return (
                <div key={modelName} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-foreground font-semibold">{modelName}</span>
                    <span className="text-muted-foreground">{count} calls ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full bg-secondary/80 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Per-Key Usage */}
        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Key className="h-3.5 w-3.5 text-primary" />
              Per-API Key Request Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(keyMap).map(([keyIdent, count]) => {
              const pct = Math.round((count / logs.length) * 100);
              return (
                <div key={keyIdent} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-foreground font-medium">{keyIdent}</span>
                    <span className="text-emerald-400">{count} reqs</span>
                  </div>
                  <div className="h-2 w-full bg-secondary/80 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Recent Gemini Gateway Requests Stream */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-primary" />
            Recent Gemini Gateway Requests Stream
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-border/60 text-muted-foreground uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-2 px-3">Endpoint</th>
                  <th className="py-2 px-3">Model</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Latency</th>
                  <th className="py-2 px-3">Key</th>
                  <th className="py-2 px-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {effectiveLogs.slice(0, 10).map((log) => (
                  <tr key={log.id || log.requestId} className="hover:bg-muted/20">
                    <td className="py-2 px-3 text-foreground font-semibold">/api/v1/ai/gemini</td>
                    <td className="py-2 px-3 text-primary">{log.model || "gemini-1.5-flash"}</td>
                    <td className="py-2 px-3">
                      <Badge variant={log.success ? "success" : "destructive"} className="text-[10px]">
                        {log.statusCode} {log.success ? "OK" : log.errorCategory || "ERR"}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-muted-foreground">{log.latencyMs}ms</td>
                    <td className="py-2 px-3 text-muted-foreground">
                      {log.apiKeyLastFour ? `••••${log.apiKeyLastFour}` : "—"}
                    </td>
                    <td className="py-2 px-3 text-right text-muted-foreground text-[11px]">
                      {new Date(log.startedAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
