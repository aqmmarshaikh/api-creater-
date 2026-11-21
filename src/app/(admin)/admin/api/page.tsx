"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import {
  Cpu,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  Key,
  Users,
  Search,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ApiIntelligenceData } from "@/services/admin-data.service";

export default function ApiIntelligencePage() {
  const { firebaseUser } = useAuth();
  const [data, setData] = useState<ApiIntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const fetchIntelligence = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/admin/api-intelligence", {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        setData(resData.data);
        setError(null);
      } else {
        setError(resData.error?.message || "Failed to load API intelligence.");
      }
    } catch (err: any) {
      setError(err.message || "Network error fetching API intelligence.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    fetchIntelligence();
  }, [fetchIntelligence]);

  const filteredApis = (data?.recentApis || []).filter((api) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      api.name.toLowerCase().includes(q) ||
      api.id.toLowerCase().includes(q) ||
      api.ownerEmail.toLowerCase().includes(q) ||
      api.keyLastFour.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">API Intelligence</h1>
          <p className="text-xs text-muted-foreground">
            Platform-wide usage telemetry, request volume distribution, and API key performance diagnostics.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchIntelligence(true)}
          disabled={refreshing}
          className="text-xs font-mono"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh Telemetry
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top 4 Metrics Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Total APIs</span>
            <div className="text-2xl font-bold font-mono text-foreground">
              {data?.totalApis ?? 0}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span className="text-emerald-500">Active: {data?.activeApis ?? 0}</span>
              <span>•</span>
              <span className="text-muted-foreground">Expired: {data?.expiredApis ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Total Processed</span>
            <div className="text-2xl font-bold font-mono text-foreground">
              {data?.totalRequests.toLocaleString() ?? 0}
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">
              Avg Latency: <strong className="text-foreground">{data?.averageLatencyMs ?? 48}ms</strong>
            </span>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Failed (4xx/5xx)</span>
            <div className="text-2xl font-bold font-mono text-destructive">
              {data?.failedRequests ?? 0}
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">
              Error Rate: {data?.totalRequests ? ((data.failedRequests / data.totalRequests) * 100).toFixed(1) : 0}%
            </span>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Rate Limits (429)</span>
            <div className="text-2xl font-bold font-mono text-amber-500">
              {data?.rateLimitEvents ?? 0}
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">
              10 req/min threshold hits
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Usage Rankings: Requests per User & Requests per API */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Requests per User */}
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Requests per User Ranking
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {loading ? (
                <div className="py-6 text-center text-xs text-muted-foreground font-mono">
                  Loading user rankings...
                </div>
              ) : data?.requestsPerUser && data.requestsPerUser.length > 0 ? (
                data.requestsPerUser.slice(0, 6).map((item, idx) => (
                  <div key={item.userId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="truncate max-w-[220px] font-medium text-foreground">
                        {idx + 1}. {item.email || item.userId}
                      </span>
                      <span className="font-bold text-foreground">
                        {item.count.toLocaleString()} reqs
                      </span>
                    </div>
                    <Progress
                      value={data.totalRequests > 0 ? (item.count / data.totalRequests) * 100 : 0}
                      className="h-1.5"
                    />
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground text-center py-4 font-mono">
                  No requests recorded yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Requests per API */}
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Requests per API Key
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {loading ? (
                <div className="py-6 text-center text-xs text-muted-foreground font-mono">
                  Loading API rankings...
                </div>
              ) : data?.requestsPerApi && data.requestsPerApi.length > 0 ? (
                data.requestsPerApi.slice(0, 6).map((item, idx) => (
                  <div key={item.apiId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="truncate max-w-[220px] font-medium text-foreground">
                        {idx + 1}. {item.name} (••••{item.keyLastFour})
                      </span>
                      <span className="font-bold text-foreground">
                        {item.count.toLocaleString()} reqs
                      </span>
                    </div>
                    <Progress
                      value={data.totalRequests > 0 ? (item.count / data.totalRequests) * 100 : 0}
                      className="h-1.5"
                    />
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground text-center py-4 font-mono">
                  No API key usage recorded yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Global API Key Registry Table */}
      <Card className="border-border bg-card">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Key className="h-4 w-4 text-primary" />
            Active Platform API Registry ({filteredApis.length})
          </CardTitle>
          <div className="w-full sm:w-64">
            <Input
              placeholder="Search API keys..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={150}
              className="text-xs h-8"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground font-mono text-[11px]">
                  <th className="py-3 px-3">API Name / ID</th>
                  <th className="py-3 px-3">Owner</th>
                  <th className="py-3 px-3">Masked Secret</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Usage</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 px-3">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      Loading API registry...
                    </td>
                  </tr>
                ) : filteredApis.length > 0 ? (
                  filteredApis.map((api) => (
                    <tr key={api.id} className="hover:bg-secondary/30 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-foreground font-sans">{api.name}</div>
                        <span className="text-[10px] text-muted-foreground truncate block max-w-[140px]">
                          {api.id}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-muted-foreground text-[11px] truncate max-w-[150px]">
                        {api.ownerEmail}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">
                        {api.keyPrefix}••••••••{api.keyLastFour}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono ${
                            api.status === "active"
                              ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                              : "border-destructive/30 text-destructive bg-destructive/10"
                          }`}
                        >
                          {api.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 font-bold text-foreground">
                        {api.requestCount} / {api.requestLimit}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground text-[11px]">
                        {new Date(api.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground text-[11px]">
                        {new Date(api.expiresAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-muted-foreground">
                      No API keys match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
