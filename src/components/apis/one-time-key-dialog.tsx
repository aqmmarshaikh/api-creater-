"use client";

import React, { useState } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { AlertTriangle, Key, ShieldAlert } from "lucide-react";
import { ApiKeyRecord } from "@/types/api-key";

interface OneTimeKeyDialogProps {
  apiKey: ApiKeyRecord | null;
  rawSecret: string | null;
  open: boolean;
  onClose: () => void;
}

export function OneTimeKeyDialog({ apiKey, rawSecret, open, onClose }: OneTimeKeyDialogProps) {
  const [copied, setCopied] = useState(false);

  if (!apiKey || !rawSecret) return null;

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogHeader>
        <div className="flex items-center gap-2 text-emerald-400 mb-1">
          <Key className="h-5 w-5" />
          <DialogTitle>API Key Created Successfully</DialogTitle>
        </div>
        <DialogDescription>
          Your new API key <span className="font-semibold text-foreground">{apiKey.name}</span> is ready for use.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 my-2">
        {/* Security Warning Alert */}
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-950/40 p-3.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <div>
            <span className="font-bold">Important Security Notice: </span>
            This complete raw secret is displayed <span className="underline font-semibold">only once</span>. It cannot be retrieved or recovered later from the database.
          </div>
        </div>

        {/* Secret Key Display Box */}
        <div className="rounded-lg border border-border/80 bg-zinc-950 p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span>Authentication Header Token</span>
            <span className="font-mono text-[11px] text-emerald-400">SHA-256 Hashed Server-Side</span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md bg-zinc-900 border border-zinc-800 p-3 font-mono text-sm break-all text-zinc-100 select-all">
            <span>{rawSecret}</span>
            <CopyButton
              value={rawSecret}
              successMessage="API Key copied to clipboard"
              onClick={() => setCopied(true)}
              className="shrink-0 h-9 w-9 bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
            />
          </div>
        </div>

        {/* Quick Test Command Code Block */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Quick Test Command (cURL)</span>
            <span className="text-[11px]">Copy & run in terminal</span>
          </div>
          <div className="rounded-lg border border-border/80 bg-zinc-950 p-3 font-mono text-xs text-zinc-200 flex items-center justify-between gap-2 overflow-x-auto">
            <code className="whitespace-pre">
              {`curl -X GET "${typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"}/api/v1/test/auth" \\\n  -H "X-API-Key: ${rawSecret}"`}
            </code>
            <CopyButton
              value={`curl -X GET "${typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"}/api/v1/test/auth" -H "X-API-Key: ${rawSecret}"`}
              successMessage="Test command copied to clipboard"
              className="shrink-0 h-8 w-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
            />
          </div>
        </div>

        {/* Lifetime Rules Reminder */}
        <div className="rounded-lg border border-border/60 bg-secondary/20 p-3 text-xs text-muted-foreground space-y-1">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <ShieldAlert className="h-3.5 w-3.5 text-primary" />
            <span>Usage Rules & Expiration Policy</span>
          </div>
          <p>• Max quota: <strong>100 requests</strong> total during lifetime.</p>
          <p>• Lifetime: Automatically expires in <strong>3 days (72 hours)</strong>.</p>
          <p>• Pass as header: <code className="text-foreground font-mono">X-API-Key: {rawSecret.slice(0, 15)}...</code></p>
        </div>
      </div>

      <DialogFooter>
        <Button onClick={onClose} className="w-full sm:w-auto">
          {copied ? "I've saved my key, continue" : "Done"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
