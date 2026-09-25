"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import {
  Users,
  Cpu,
  Key,
  Database,
  Activity,
  AlertTriangle,
  Flame,
  Search,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";
import { OverviewMetrics } from "@/services/admin-data.service";

export default function AdminOverviewPage() {
  const { firebaseUser } = useAuth();
  const [data, setData] = useState<OverviewMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/admin/overview", {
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
        setError(resData.error?.message || "Failed to load overview metrics.");
      }
    } catch (err: any) {
      setError(err.message || "Network error fetching overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin Overview</h1>
          <p className="text-xs text-muted-foreground">
            Real-time operational intelligence and platform telemetry across TechyBoy infrastructure.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchOverview(true)}
            disabled={refreshing}
            className="text-xs font-mono"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh Data
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main 5 Real Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* 1. Users Card */}
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase font-mono">
              Total Users
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-16 bg-secondary animate-pulse rounded" />
            ) : (
              <div>
                <div className="text-2xl font-bold text-foreground font-mono">
                  {data?.totalUsers ?? 0}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Active: <strong className="text-foreground">{data?.activeUsers ?? 0}</strong>
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. API Usage Card */}
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase font-mono">
              API Requests
            </CardTitle>
            <Cpu className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-16 bg-secondary animate-pulse rounded" />
            ) : (
              <div>
                <div className="text-2xl font-bold text-foreground font-mono">
                  {data?.totalApiRequests.toLocaleString() ?? 0}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Last 24h: <strong className="text-foreground">{data?.todayApiRequests.toLocaleString() ?? 0}</strong>
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. API Keys Card */}
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase font-mono">
              API Keys
            </CardTitle>
            <Key className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-16 bg-secondary animate-pulse rounded" />
            ) : (
              <div>
                <div className="text-2xl font-bold text-foreground font-mono">
                  {data?.totalApiKeys ?? 0}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Active Keys: <strong className="text-emerald-500">{data?.activeApiKeys ?? 0}</strong>
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. Database / Storage Card */}
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase font-mono">
              DB Storage
            </CardTitle>
            <Database className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-16 bg-secondary animate-pulse rounded" />
            ) : (
              <div>
                <div className="text-2xl font-bold text-foreground font-mono">
                  {data?.databaseStoragePct ?? 0}%
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 truncate" title={data?.databaseStorageLabel}>
                  {data?.databaseStorageLabel || "Firestore Standard"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 5. System Health Card */}
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase font-mono">
              System Health
            </CardTitle>
            <Activity className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-7 w-16 bg-secondary animate-pulse rounded" />
            ) : (
              <div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {data?.systemHealth === "healthy" ? (
                    <Badge variant="outline" className="border-emerald-500/30 text-emerald-500 bg-emerald-500/10 text-xs font-mono">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> HEALTHY
                    </Badge>
                  ) : data?.systemHealth === "warning" ? (
                    <Badge variant="outline" className="border-amber-500/30 text-amber-500 bg-amber-500/10 text-xs font-mono">
                      <AlertCircle className="h-3 w-3 mr-1" /> WARNING
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-destructive/30 text-destructive bg-destructive/10 text-xs font-mono">
                      <XCircle className="h-3 w-3 mr-1" /> DEGRADED
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">
                  All 6 core services monitored
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Access Admin Navigation Hub */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
        <Link href="/admin/database" className="block group">
          <Card className="border-border bg-card hover:border-primary/50 transition-all">
            <CardContent className="p-5 flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm text-foreground">Database Health</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  View Firestore document counts, sizes, and collection breakdowns.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/users" className="block group">
          <Card className="border-border bg-card hover:border-primary/50 transition-all">
            <CardContent className="p-5 flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm text-foreground">User Management</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Inspect registered users, manage roles, and review usage.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/api" className="block group">
          <Card className="border-border bg-card hover:border-primary/50 transition-all">
            <CardContent className="p-5 flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm text-foreground">API Intelligence</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Real API usage rankings, latency metrics, and error rates.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/system" className="block group">
          <Card className="border-border bg-card hover:border-primary/50 transition-all">
            <CardContent className="p-5 flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm text-foreground">System Health</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Live latency diagnostics for gateway, crawler, and DB.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Danger Zone Notice Card */}
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive shrink-0">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-foreground">Master Danger Zone</h3>
              <p className="text-xs text-muted-foreground">
                High-security destructive operations with 4-step multi-confirmation and re-authentication.
              </p>
            </div>
          </div>
          <Link href="/admin/danger">
            <Button variant="destructive" size="sm" className="text-xs">
              Open Danger Zone
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
