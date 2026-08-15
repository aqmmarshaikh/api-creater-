"use client";

import React, { useState } from "react";
import { ApiKeyRecord } from "@/types/api-key";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { maskApiKey } from "@/lib/utils/formatters";
import { formatShortDate, getRemainingTimeText } from "@/lib/utils/time";
import { Clock, Activity, ShieldBan } from "lucide-react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ApiKeyService } from "@/services/api-key.service";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";

interface ApiCardProps {
  apiKey: ApiKeyRecord;
  onUpdated: () => void;
}

export function ApiCard({ apiKey, onUpdated }: ApiCardProps) {
  const { user } = useAuth();
  const { success, error } = useToast();
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const isUsable = apiKey.status === "active";
  const maskedKey = maskApiKey(apiKey.keyPrefix, apiKey.keyLastFour);
  const remainingReqs = Math.max(0, apiKey.requestLimit - apiKey.requestCount);
  const remainingTime = getRemainingTimeText(apiKey.expiresAt);

  const handleRevoke = async () => {
    if (!user) return;
    setRevoking(true);
    try {
      await ApiKeyService.revokeKey(apiKey.id, user.uid);
      success(`API Key '${apiKey.name}' has been permanently revoked.`);
      setRevokeOpen(false);
      onUpdated();
    } catch (err: any) {
      error(err.message || "Failed to revoke API key.");
    } finally {
      setRevoking(false);
    }
  };

  return (
    <>
      <div className="rounded-xl border border-border/80 bg-card p-5 shadow-sm transition-all hover:border-border/100">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/50">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="font-semibold text-foreground text-base">{apiKey.name}</h3>
              <StatusIndicator status={apiKey.status} />
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                {apiKey.type}
              </Badge>
            </div>
            {apiKey.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{apiKey.description}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isUsable && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRevokeOpen(true)}
                className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
              >
                <ShieldBan className="h-3.5 w-3.5 mr-1" />
                Revoke Key
              </Button>
            )}
          </div>
        </div>

        {/* Key Identifier & Permissions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 text-xs">
          <div>
            <span className="text-muted-foreground block mb-1">Key Identifier</span>
            <div className="font-mono text-xs bg-secondary/40 rounded px-2.5 py-1.5 border border-border/50 inline-block text-foreground select-all">
              {maskedKey}
            </div>
          </div>

          <div>
            <span className="text-muted-foreground block mb-1">Scope Permissions</span>
            <div className="flex flex-wrap gap-1">
              {apiKey.permissions.map((p) => (
                <span
                  key={p}
                  className="rounded bg-secondary/60 px-2 py-0.5 font-mono text-[10px] text-foreground border border-border/40"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Quota & Lifecycle Progress Bar */}
        <div className="space-y-2 pt-2 border-t border-border/40">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Activity className="h-3.5 w-3.5 text-primary" />
              Request Usage: <strong className="text-foreground">{apiKey.requestCount} / {apiKey.requestLimit}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Expires: <strong className="text-foreground">{isUsable ? remainingTime : "Expired"}</strong>
            </span>
          </div>

          <Progress
            value={apiKey.requestCount}
            max={apiKey.requestLimit}
            className="h-2 bg-secondary/80"
            indicatorClassName={
              apiKey.requestCount >= apiKey.requestLimit || !isUsable
                ? "bg-zinc-500"
                : apiKey.requestCount > 80
                ? "bg-amber-500"
                : "bg-emerald-500"
            }
          />

          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
            <span>Created {formatShortDate(apiKey.createdAt)}</span>
            <span>{isUsable ? `${remainingReqs} requests remaining` : "No requests remaining"}</span>
          </div>
        </div>
      </div>

      {/* Revocation Confirmation Dialog */}
      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
        <DialogHeader>
          <DialogTitle className="text-destructive flex items-center gap-2">
            <ShieldBan className="h-5 w-5" />
            Revoke API Key
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to revoke <strong className="text-foreground">{apiKey.name}</strong>?
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-xs text-destructive-foreground">
          Any external website or application currently using this API key will immediately receive <strong>401 Unauthorized</strong> errors. This action is irreversible and frees up 1 API slot.
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setRevokeOpen(false)} disabled={revoking}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleRevoke} loading={revoking}>
            Confirm Revocation
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
