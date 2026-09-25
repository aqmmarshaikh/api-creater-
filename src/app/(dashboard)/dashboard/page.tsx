"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ApiKeyRecord, ApiSlotStats } from "@/types/api-key";
import { ApiKeyService } from "@/services/api-key.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { ApiSlotIndicator } from "@/components/apis/api-slot-indicator";
import { ApiList } from "@/components/apis/api-list";
import { CreateApiModal } from "@/components/apis/create-api-modal";
import { OneTimeKeyDialog } from "@/components/apis/one-time-key-dialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Key, Plus, Activity, Globe, ShieldCheck, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [stats, setStats] = useState<ApiSlotStats>({
    usedSlots: 0,
    totalSlots: 5,
    availableSlots: 5,
    activeCount: 0,
    expiredCount: 0,
    revokedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newKeyResult, setNewKeyResult] = useState<{ apiKey: ApiKeyRecord; rawSecret: string } | null>(null);

  // Real-time Firestore onSnapshot listeners with clean unmount lifecycle
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    const unsubKeys = ApiKeyService.subscribeUserKeys(
      user.uid,
      (liveKeys, liveStats) => {
        clearTimeout(safetyTimer);
        setKeys(liveKeys);
        setStats(liveStats);
        setLoading(false);
      },
      (err) => {
        clearTimeout(safetyTimer);
        console.warn("[DashboardOverview] Keys subscription notice:", err);
        setLoading(false);
      }
    );

    const unsubSnapshots = SnapshotDataService.subscribeUserSnapshots(
      user.uid,
      (liveSnapshots) => {
        setSnapshots(liveSnapshots);
      },
      (err) => {
        console.warn("[DashboardOverview] Snapshots subscription notice:", err);
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      if (typeof unsubKeys === "function") unsubKeys();
      if (typeof unsubSnapshots === "function") unsubSnapshots();
    };
  }, [user]);

  // Aggregate real-time statistics directly from authoritative Firestore docs
  const totalRequestsUsed = keys.reduce((acc, k) => acc + (k.requestCount || 0), 0);

  return (
    <div className="space-y-8">
      {/* Page Header with Welcome */}
      <PageHeader
        title={`Welcome back, ${user?.displayName || "Developer"}`}
        description="Monitor your active API slots, request quotas, and live developer integrations."
        action={
          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={stats.availableSlots <= 0}
            className="shadow-sm"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create API Key
          </Button>
        }
      />

      {/* Primary KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 bg-card/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Active API Slots
            </CardTitle>
            <Key className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-foreground">
              {stats.usedSlots} <span className="text-sm font-normal text-muted-foreground">/ {stats.totalSlots}</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {stats.availableSlots} slot{stats.availableSlots === 1 ? "" : "s"} available
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Total Requests
            </CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-foreground">{totalRequestsUsed}</div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Authoritative quota across all keys
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Website Snapshots
            </CardTitle>
            <Globe className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-foreground">{snapshots.length}</div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Live intelligence snapshots
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Account Status
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize text-emerald-400">
              {user?.status || "Active"}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Role: <span className="font-mono text-foreground">{user?.role?.toUpperCase()}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 5-Slot Visual Indicator Card */}
      <ApiSlotIndicator stats={stats} />

      {/* Active API Keys & Management */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-foreground">Your API Keys</h2>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-mono text-muted-foreground">
              {keys.length}
            </span>
          </div>

          <Link href="/dashboard/apis" className="text-xs font-medium text-primary hover:underline flex items-center gap-1">
            View all keys <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-xl border border-border/80 bg-card/40 p-8 text-center flex flex-col items-center justify-center">
            <TerminalLoader
              message="Fetching live API telemetry..."
              title="Dashboard"
              size="sm"
            />
          </div>
        ) : (
          <ApiList
            keys={keys}
            stats={stats}
            onOpenCreate={() => setCreateModalOpen(true)}
            onRefresh={() => {}}
          />
        )}
      </div>

      {/* Modals & One-Time Key Display */}
      <CreateApiModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={(res) => {
          setNewKeyResult(res);
        }}
      />

      <OneTimeKeyDialog
        open={!!newKeyResult}
        apiKey={newKeyResult?.apiKey || null}
        rawSecret={newKeyResult?.rawSecret || null}
        onClose={() => setNewKeyResult(null)}
      />
    </div>
  );
}
