import React from "react";
import { cn } from "@/lib/utils/cn";

export interface AuthCardProps {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function AuthCard({ title, description, children, footer, className }: AuthCardProps) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-background">
      <div className={cn("w-full max-w-md space-y-6 rounded-2xl border border-border/80 bg-card p-8 shadow-2xl animate-fade-in", className)}>
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground font-black text-sm shadow-md mb-2">
            TB
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>

        {/* Body Content */}
        <div>{children}</div>

        {/* Footer */}
        {footer && <div className="pt-4 border-t border-border/60 text-center text-xs text-muted-foreground">{footer}</div>}
      </div>
    </div>
  );
}
