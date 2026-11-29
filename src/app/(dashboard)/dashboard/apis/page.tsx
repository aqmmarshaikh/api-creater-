"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ApiKeyRecord, ApiSlotStats } from "@/types/api-key";
import { ApiKeyService } from "@/services/api-key.service";
import { ApiSlotIndicator } from "@/components/apis/api-slot-indicator";
import { ApiList } from "@/components/apis/api-list";
import { CreateApiModal } from "@/components/apis/create-api-modal";
import { OneTimeKeyDialog } from "@/components/apis/one-time-key-dialog";
import { TerminalLoader } from "@/components/ui/terminal-loader";
import { Plus } from "lucide-react";

export default function ApiKeysManagementPage() {
  const { user } = useAuth();
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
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

  // Real-time Firestore subscription with proper lifecycle cleanup
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    const unsubscribe = ApiKeyService.subscribeUserKeys(
      user.uid,
      (liveKeys, liveStats) => {
        clearTimeout(safetyTimer);
        setKeys(liveKeys);
        setStats(liveStats);
        setLoading(false);
        if (typeof window !== "undefined" && (window as any).techyApiNative) {
          liveKeys.forEach((k: any) => (window as any).techyApiNative.localStore.saveApiKey(k).catch(() => {}));
        }
      },
      (err) => {
        clearTimeout(safetyTimer);
        console.warn("[ApiKeysPage] Realtime subscription notice:", err);
        setLoading(false);
        if (typeof window !== "undefined" && (window as any).techyApiNative) {
          (window as any).techyApiNative.localStore.getApiKeys().then((cached: any[]) => {
            if (Array.isArray(cached) && cached.length > 0) setKeys(cached);
          }).catch(() => {});
        }
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [user]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="API Keys Management"
        description="Manage your 5-slot API keys, monitor real-time request counts, and revoke active tokens."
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

      {/* 5-Slot visual bar */}
      <ApiSlotIndicator stats={stats} />

      {/* List */}
      {loading ? (
        <div className="rounded-xl border border-border/80 bg-card/40 p-8 text-center flex flex-col items-center justify-center">
          <TerminalLoader
            message="Loading API key slots..."
            title="API Keys"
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

      {/* Creation & One-Time Token Dialogs */}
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
