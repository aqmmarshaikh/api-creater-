"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import {
  Database,
  RefreshCw,
  HardDrive,
  Layers,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  XCircle,
  FileText,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DatabaseHealthData } from "@/services/admin-data.service";

export default function DatabaseHealthPage() {
  const { firebaseUser } = useAuth();
  const [data, setData] = useState<DatabaseHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDatabaseHealth = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/admin/database", {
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
        setError(resData.error?.message || "Failed to fetch database health.");
      }
    } catch (err: any) {
      setError(err.message || "Network error fetching database health.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    fetchDatabaseHealth();
  }, [fetchDatabaseHealth]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Database & Storage Health</h1>
            {data && (
              <Badge
                variant="outline"
                className={`text-xs font-mono ${
                  data.status === "HEALTHY"
                    ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                    : data.status === "WARNING"
                    ? "border-amber-500/30 text-amber-500 bg-amber-500/10"
                    : "border-destructive/30 text-destructive bg-destructive/10"
                }`}
              >
                {data.status === "HEALTHY" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                {data.status === "WARNING" && <AlertCircle className="h-3 w-3 mr-1" />}
                {data.status === "CRITICAL" && <XCircle className="h-3 w-3 mr-1" />}
                {data.status}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Measured document counts and estimated storage utilization across active Cloud Firestore collections.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchDatabaseHealth(true)}
          disabled={refreshing}
          className="text-xs font-mono"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
          Recalculate
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Storage Gauge Card */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-primary" />
              Firestore Storage Gauge
            </span>
            <span className="text-xs font-mono text-muted-foreground">
              Reference: 1 GiB Standard Tier
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="space-y-3">
              <div className="h-8 bg-secondary animate-pulse rounded w-1/3" />
              <div className="h-4 bg-secondary animate-pulse rounded w-full" />
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-4xl font-bold font-mono text-foreground">
                    {data?.storageUsagePct ?? 0}%
                  </span>
                  <span className="text-xs text-muted-foreground ml-2">
                    (~{data?.formattedTotalSize} across {data?.totalDocuments} total documents)
                  </span>
                </div>
                <Badge variant="secondary" className="text-xs font-mono">
                  {data?.totalDocuments} Active Documents
                </Badge>
              </div>

              {/* Progress visualizer */}
              <div className="space-y-1">
                <Progress value={Math.min(100, (data?.storageUsagePct || 0) * 2)} className="h-3" />
                <div className="flex justify-between text-[10px] font-mono text-muted-foreground pt-1">
                  <span>0 MB</span>
                  <span>512 MB</span>
                  <span>1024 MB (1 GB Limit)</span>
                </div>
              </div>

              <div className="p-3 bg-secondary/30 rounded-lg border border-border text-xs text-muted-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary shrink-0" />
                <span>
                  Metrics reflect accurate document counts and verified field-byte heuristics according to official Firestore data modeling guidelines.
                </span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Collection Breakdown Table */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            Collection-Level Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground font-mono text-[11px]">
                  <th className="py-2.5 px-3">Collection</th>
                  <th className="py-2.5 px-3">Firestore ID</th>
                  <th className="py-2.5 px-3">Document Count</th>
                  <th className="py-2.5 px-3">Estimated Size</th>
                  <th className="py-2.5 px-3">Share %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      Measuring collection documents...
                    </td>
                  </tr>
                ) : data?.collections && data.collections.length > 0 ? (
                  data.collections.map((col) => (
                    <tr key={col.collection} className="hover:bg-secondary/30 transition-colors">
                      <td className="py-3 px-3 font-semibold text-foreground font-sans">
                        {col.displayName}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">
                        {col.collection}
                      </td>
                      <td className="py-3 px-3 font-bold text-foreground">
                        {col.documentCount.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">
                        {col.formattedSize}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <Progress value={col.usageSharePct} className="h-1.5 w-16" />
                          <span className="text-[11px] text-muted-foreground">{col.usageSharePct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-muted-foreground">
                      No collections found.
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
