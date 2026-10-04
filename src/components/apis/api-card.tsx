"use client";

import React, { useState } from "react";
import { ApiKeyRecord } from "@/types/api-key";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { maskApiKey } from "@/lib/utils/formatters";
import { formatShortDate, getRemainingTimeText } from "@/lib/utils/time";
import { Clock, Activity, Trash2, ExternalLink } from "lucide-react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ApiKeyService } from "@/services/api-key.service";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";

interface ApiCardProps {
  apiKey: ApiKeyRecord;
  onUpdated: () => void;
}

export function ApiCard({ apiKey, onUpdated }: ApiCardProps) {
  const { user } = useAuth();
  const { success, error } = useToast();
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const isUnrestricted =
    isUnrestrictedAdminUser(apiKey.userId) ||
    isUnrestrictedAdminUser(user?.email) ||
    isUnrestrictedAdminUser(user?.uid) ||
    apiKey.requestLimit > 100000;

  const isUsable = apiKey.status === "active";
  const maskedKey = maskApiKey(apiKey.keyPrefix, apiKey.keyLastFour);
  const remainingReqs = Math.max(0, apiKey.requestLimit - apiKey.requestCount);
  const remainingTime = getRemainingTimeText(apiKey.expiresAt);

  const handleRevoke = async () => {
    if (!user) return;
    setRevoking(true);
    try {
      await ApiKeyService.revokeKey(apiKey.id, user.uid);
      success(`API Key '${apiKey.name}' has been permanently deleted.`);
      setRevokeOpen(false);
      onUpdated();
    } catch (err: any) {
      error(err.message || "Failed to delete API key.");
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
              <Link
                href={`/dashboard/apis/${apiKey.id}`}
                className="font-semibold text-foreground text-base hover:text-primary hover:underline transition-colors flex items-center gap-1.5"
              >
                <span>{apiKey.name}</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground hover:text-primary" />
              </Link>
              <StatusIndicator status={apiKey.status} />
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                {apiKey.type}
              </Badge>
              {isUnrestricted && (
                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px]">
                  Unrestricted
                </Badge>
              )}
            </div>
            {apiKey.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{apiKey.description}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link href={`/dashboard/apis/${apiKey.id}`}>
              <Button variant="default" size="sm" className="text-xs shadow-xs">
                <ExternalLink className="h-3.5 w-3.5 mr-1" />
                View Details & Test
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRevokeOpen(true)}
              className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              Delete Key
            </Button>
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
              Request Usage:{" "}
              <strong className="text-foreground">
                {isUnrestricted ? `${apiKey.requestCount} / Unlimited` : `${apiKey.requestCount} / ${apiKey.requestLimit}`}
              </strong>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Expires:{" "}
              <strong className={isUnrestricted ? "text-emerald-500" : "text-foreground"}>
                {isUnrestricted ? "Never (Super Admin)" : isUsable ? remainingTime : "Expired"}
              </strong>
            </span>
          </div>

          <Progress
            value={isUnrestricted ? Math.min(100, apiKey.requestCount) : apiKey.requestCount}
            max={isUnrestricted ? 100 : apiKey.requestLimit}
            className="h-2 bg-secondary/80"
            indicatorClassName={
              isUnrestricted
                ? "bg-emerald-500"
                : apiKey.requestCount >= apiKey.requestLimit || !isUsable
                ? "bg-zinc-500"
                : apiKey.requestCount > 80
                ? "bg-amber-500"
                : "bg-emerald-500"
            }
          />

          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
            <span>Created {formatShortDate(apiKey.createdAt)}</span>
            <span>
              {isUnrestricted
                ? "Unlimited requests remaining"
                : isUsable
                ? `${remainingReqs} requests remaining`
                : "No requests remaining"}
            </span>
          </div>
        </div>
      </div>

      {/* Deletion Confirmation Dialog */}
      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
        <DialogHeader>
          <DialogTitle className="text-destructive flex items-center gap-2">
            <Trash2 className="h-5 w-5" />
            Delete API Key
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong className="text-foreground">{apiKey.name}</strong>?
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-xs text-destructive-foreground">
          This key will be permanently removed from your database. Any client application using this key will be blocked, and 1 API slot will be freed immediately.
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setRevokeOpen(false)} disabled={revoking}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleRevoke} loading={revoking}>
            Confirm Deletion
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
