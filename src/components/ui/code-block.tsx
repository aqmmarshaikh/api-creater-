import * as React from "react";
import { cn } from "@/lib/utils/cn";
import { CopyButton } from "./copy-button";

export function CodeBlock({
  code,
  language = "bash",
  className,
}: {
  code: string;
  language?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative rounded-lg border border-border/80 bg-zinc-950 p-4 font-mono text-sm", className)}>
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-2 pb-2 border-b border-zinc-800">
        <span>{language}</span>
        <CopyButton value={code} className="h-6 w-6" />
      </div>
      <pre className="overflow-x-auto text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}
