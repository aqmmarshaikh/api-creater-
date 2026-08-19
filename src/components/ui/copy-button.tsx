"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useToast } from "./toast";

export interface CopyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  successMessage?: string;
}

export function CopyButton({
  value,
  successMessage = "Copied to clipboard",
  className,
  onClick: externalOnClick,
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const { success, error } = useToast();

  const onCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (externalOnClick) {
      externalOnClick(e);
    }
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      success(successMessage);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      error("Failed to copy. Please copy manually.");
    }
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border/80 bg-secondary/50 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className
      )}
      {...props}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      <span className="sr-only">Copy</span>
    </button>
  );
}
