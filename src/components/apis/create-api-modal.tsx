"use client";

import React, { useState } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PermissionSelector } from "./permission-group";
import { ApiKeyService } from "@/services/api-key.service";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { ApiKeyRecord } from "@/types/api-key";
import { ApiPermission } from "@/types/permissions";
import { TerminalLoader } from "@/components/ui/terminal-loader";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";

interface CreateApiModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (result: { apiKey: ApiKeyRecord; rawSecret: string }) => void;
}

export function CreateApiModal({ open, onClose, onSuccess }: CreateApiModalProps) {
  const { user } = useAuth();
  const { error } = useToast();

  const isUnrestricted = isUnrestrictedAdminUser(user?.email) || isUnrestrictedAdminUser(user?.uid);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<string[]>(["generic.read", "qna.use"]);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 3) {
      setValidationError("API Name must be at least 3 characters");
      return;
    }

    if (permissions.length === 0) {
      setValidationError("Please select at least one permission scope");
      return;
    }

    setValidationError("");
    setLoading(true);

    try {
      const res = await ApiKeyService.createKey(user.uid, {
        name: trimmedName,
        description: description.trim(),
        type: "generic",
        permissions: permissions as ApiPermission[],
      });

      // Reset form
      setName("");
      setDescription("");
      setPermissions(["generic.read", "qna.use"]);
      onClose();
      onSuccess(res);
    } catch (err: any) {
      error(err.message || "Failed to create API key.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogClose onClick={onClose} />
      <DialogHeader>
        <DialogTitle>Create New API Key</DialogTitle>
        <DialogDescription>
          {isUnrestricted
            ? "Generate an unrestricted super-admin API key with unlimited requests and permanent lifetime."
            : "Generate a secure API key with a 100-request quota and 3-day lifetime expiration."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 my-2 relative">
        {loading && (
          <TerminalLoader
            overlay
            message="Allocating slot & hashing SHA-256 secret..."
            title="Key Gen"
            size="sm"
          />
        )}
        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">
            API Name <span className="text-destructive">*</span>
          </label>
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setValidationError("");
            }}
            placeholder="e.g. Gemini Gateway Key, Platform Admin API"
            error={validationError}
            disabled={loading}
            maxLength={48}
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">
            Description <span className="text-muted-foreground font-normal">(Optional)</span>
          </label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description for internal organization"
            disabled={loading}
            maxLength={256}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-foreground block">
              Platform & AI Gateway Scopes
            </label>
            <span className="text-[10px] text-muted-foreground">
              Master Gateway Tier
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mb-2">
            Grants access to platform endpoints, health checks, and the Gemini AI telemetry gateway. 
            (To generate an API key tied to a specific website snapshot, use the <span className="text-foreground font-medium">Websites</span> section).
          </p>
          <PermissionSelector
            selectedPermissions={permissions}
            onChange={setPermissions}
            groupIds={["generic", "ai_qna"]}
            maxHeightClass="max-h-[220px]"
          />
        </div>

        <div className="rounded-lg bg-secondary/30 border border-border/60 p-3 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Platform Rules Enforced: </span>
          Maximum 100 requests lifetime quota, expires automatically in 3 days. Max 5 active slots.
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            Create API Key
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
