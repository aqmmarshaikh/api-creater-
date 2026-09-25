"use client";

import React from "react";
import { cn } from "@/lib/utils/cn";

export interface TerminalLoaderProps {
  /** Text displayed with typing effect (default: 'Loading...') */
  message?: string;
  /** Title displayed in the terminal window header (default: 'Status') */
  title?: string;
  /** Size variant of the loader box */
  size?: "sm" | "md" | "lg";
  /** If true, wraps the loader in an absolute overlay positioned over its parent container */
  overlay?: boolean;
  /** If true, renders as a fixed full-screen backdrop covering the entire viewport */
  fullScreen?: boolean;
  /** Additional custom class names for the container */
  className?: string;
  /** Optional custom accessibility label */
  ariaLabel?: string;
}

/**
 * TerminalLoader
 *
 * Universal developer-grade terminal loader component based on Uiverse.io by jeremyssocial.
 * Used across the TechyBoy platform for real loading states:
 * - API requests & telemetry
 * - Authentication & guards
 * - Dashboard & data tables
 * - Website crawler & AI analysis
 * - Route navigation transitions
 */
export function TerminalLoader({
  message = "Loading...",
  title = "Status",
  size = "md",
  overlay = false,
  fullScreen = false,
  className,
  ariaLabel,
}: TerminalLoaderProps) {
  const accessibleText = ariaLabel || `${title}: ${message}`;

  const loaderElement = (
    <div
      role="status"
      aria-live="polite"
      aria-label={accessibleText}
      className={cn(
        "terminal-loader",
        size === "sm" && "size-sm",
        size === "md" && "size-md",
        size === "lg" && "size-lg",
        className
      )}
    >
      <span className="sr-only">{accessibleText}</span>

      {/* Terminal Window Header with Controls */}
      <div className="terminal-header">
        <div className="terminal-title">{title}</div>
        <div className="terminal-controls" aria-hidden="true">
          <div className="control close" />
          <div className="control minimize" />
          <div className="control maximize" />
        </div>
      </div>

      {/* Terminal Animated Body */}
      <div className="terminal-loader-body">
        <div className="text terminal-text" aria-hidden="true">
          {message}
        </div>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-md transition-all duration-300 animate-in fade-in"
        role="presentation"
      >
        {loaderElement}
      </div>
    );
  }

  if (overlay) {
    return (
      <div
        className="absolute inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-[2px] transition-all duration-200 animate-in fade-in rounded-inherit"
        role="presentation"
      >
        {loaderElement}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center p-4">
      {loaderElement}
    </div>
  );
}
