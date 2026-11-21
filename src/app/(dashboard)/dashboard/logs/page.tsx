"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "@/context/auth-context";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { RequestLogRecord } from "@/types/request-log";
import { RequestLogService } from "@/services/request-log.service";
import { RefreshCw, FileText, Search, Activity, ShieldAlert, CheckCircle2, Clock, Radio } from "lucide-react";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function LogsPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<RequestLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [liveStatus, setLiveStatus] = useState<"connected" | "reconnecting" | "offline">("connected");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "2xx" | "4xx" | "429">("all");
  const [latestRequestId, setLatestRequestId] = useState<string | null>(null);

  // Set up real-time listener with proper lifecycle cleanup
  useEffect(() => {
    const uid = user?.uid || "dev_user_local";
    setLoading(true);

    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    const unsubscribe = RequestLogService.subscribeUserLogs(
      uid,
      (liveLogs) => {
        clearTimeout(safetyTimer);
        if (liveLogs.length > 0) {
          setLatestRequestId(liveLogs[0].requestId);
        }
        setLogs(liveLogs);
        setLoading(false);
        setLiveStatus("connected");
      },
      (err) => {
        clearTimeout(safetyTimer);
        console.warn("[LogsPage] Live connection notice:", err);
        setLoading(false);
        setLiveStatus("reconnecting");
      },
      100
    );

    // Guaranteed cleanup on unmount or user change
    return () => {
      clearTimeout(safetyTimer);
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [user]);

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    // Status filter
    if (statusFilter === "2xx" && (log.statusCode < 200 || log.statusCode >= 300)) return false;
    if (statusFilter === "4xx" && (log.statusCode < 400 || log.statusCode >= 500)) return false;
    if (statusFilter === "429" && log.statusCode !== 429) return false;

    // Search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const matchEndpoint = log.endpoint?.toLowerCase().includes(query);
      const matchRequestId = log.requestId?.toLowerCase().includes(query);
      const matchKey = log.apiKeyLastFour?.toLowerCase().includes(query);
      const matchMethod = log.method?.toLowerCase().includes(query);
      const matchError = log.errorCode?.toLowerCase().includes(query);
      return matchEndpoint || matchRequestId || matchKey || matchMethod || matchError;
    }

    return true;
  });

  const getStatusBadge = (statusCode: number) => {
    if (statusCode >= 200 && statusCode < 300) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="h-3 w-3" />
          {statusCode} OK
        </span>
      );
    }
    if (statusCode === 429) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <Clock className="h-3 w-3" />
          429 Rate Limited
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-red-500/10 text-red-400 border border-red-500/20">
        <ShieldAlert className="h-3 w-3" />
        {statusCode} Error
      </span>
    );
  };

  const formatTimestamp = (ts: number | Date) => {
    const d = typeof ts === "number" ? new Date(ts) : ts;
    return (
      d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
      " · " +
      d.toLocaleDateString([], { month: "short", day: "numeric" })
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Request Logs & Telemetry"
        description="Real-time stream of safe API request headers, response status codes, latencies, and sanitized telemetry."
        action={
          <div className="flex items-center gap-2">
            {/* Live Real-time Status Pill */}
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border shadow-xs transition-colors ${
                liveStatus === "connected"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : liveStatus === "reconnecting"
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                  : "bg-muted text-muted-foreground border-border"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveStatus === "connected"
                    ? "bg-emerald-400 animate-pulse"
                    : liveStatus === "reconnecting"
                    ? "bg-amber-400 animate-ping"
                    : "bg-muted-foreground"
                }`}
              />
              <span className="text-[11px] font-mono">
                {liveStatus === "connected"
                  ? "Live Realtime"
                  : liveStatus === "reconnecting"
                  ? "Reconnecting..."
                  : "Offline"}
              </span>
            </div>
          </div>
        }
      />

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-1 shadow-sm">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Total Processed</span>
            <Activity className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">{logs.length}</div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-1 shadow-sm">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Success (2xx)</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400">
            {logs.filter((l) => l.statusCode >= 200 && l.statusCode < 300).length}
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-1 shadow-sm">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Client Errors (4xx)</span>
            <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-red-400">
            {logs.filter((l) => l.statusCode >= 400 && l.statusCode < 500 && l.statusCode !== 429).length}
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-1 shadow-sm">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Rate Limited (429)</span>
            <Clock className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-400">
            {logs.filter((l) => l.statusCode === 429).length}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search endpoint, request ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            maxLength={150}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Button
            variant={statusFilter === "all" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("all")}
            className="h-8 text-xs font-medium"
          >
            All
          </Button>
          <Button
            variant={statusFilter === "2xx" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("2xx")}
            className="h-8 text-xs font-medium text-emerald-400"
          >
            2xx Success
          </Button>
          <Button
            variant={statusFilter === "4xx" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("4xx")}
            className="h-8 text-xs font-medium text-red-400"
          >
            4xx Errors
          </Button>
          <Button
            variant={statusFilter === "429" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("429")}
            className="h-8 text-xs font-medium text-amber-400"
          >
            429 Rate Limits
          </Button>
        </div>
      </div>

      {/* Logs Table / Empty State */}
      {loading ? (
        <div className="rounded-xl border border-border/80 bg-card/40 p-12 text-center flex flex-col items-center justify-center">
          <TerminalLoader
            message="Connecting to realtime log stream..."
            title="Telemetry Stream"
            size="sm"
          />
        </div>
      ) : filteredLogs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={logs.length === 0 ? "No Live Request Logs Recorded" : "No Matching Logs"}
          description={
            logs.length === 0
              ? "Send live requests with your API key to /api/v1/website or /api/v1/test/auth to view live telemetry."
              : "Try adjusting your search query or status filter."
          }
        />
      ) : (
        <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/60 bg-muted/40 text-muted-foreground uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Method & Endpoint</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Latency</th>
                  <th className="py-3 px-4">Key ID</th>
                  <th className="py-3 px-4">Request ID</th>
                  <th className="py-3 px-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono">
                {filteredLogs.map((log) => {
                  const isNew = log.requestId === latestRequestId;
                  return (
                    <tr
                      key={log.requestId}
                      className={`hover:bg-muted/20 transition-all duration-300 ${
                        isNew ? "bg-primary/5" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-sans">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded font-mono ${
                              log.method === "POST"
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                            }`}
                          >
                            {log.method}
                          </span>
                          <span className="font-mono text-foreground font-medium">
                            {log.endpoint}
                          </span>
                        </div>
                        {log.errorCode && (
                          <div className="text-[11px] text-red-400/90 font-mono mt-0.5">
                            Error: {log.errorCode}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(log.statusCode)}</td>
                      <td className="py-3 px-4 text-muted-foreground">{log.latencyMs}ms</td>
                      <td className="py-3 px-4 text-muted-foreground">
                        {log.apiKeyLastFour ? `TB_live_••••${log.apiKeyLastFour}` : "—"}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground text-[11px]">
                        {log.requestId}
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground font-sans text-[11px]">
                        {formatTimestamp(log.timestamp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
