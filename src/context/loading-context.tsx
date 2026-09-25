"use client";

import React, { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect } from "react";
import { TerminalLoader } from "@/components/ui/terminal-loader";

interface LoadingOperation {
  id: string;
  message: string;
  title: string;
  fullScreen: boolean;
}

interface LoadingContextType {
  /** Map of active loading operations keyed by unique operation ID */
  operations: LoadingOperation[];
  /** Whether any loading operation is currently active */
  isLoading: boolean;
  /** Whether any full-screen loading operation is currently active */
  isFullScreenLoading: boolean;
  /** Primary active message */
  activeMessage: string;
  /** Primary active title */
  activeTitle: string;
  /** Start a tracked loading operation */
  startLoading: (id: string, message?: string, options?: { fullScreen?: boolean; title?: string }) => void;
  /** Stop a tracked loading operation */
  stopLoading: (id: string) => void;
  /** Helper to wrap an async promise operation with automated start/stop in try/finally */
  withLoading: <T>(
    id: string,
    operation: () => Promise<T>,
    message?: string,
    options?: { fullScreen?: boolean; title?: string }
  ) => Promise<T>;
}

const LoadingContext = createContext<LoadingContextType | null>(null);

export function LoadingProvider({ children }: { children: React.ReactNode }) {
  const [operations, setOperations] = useState<LoadingOperation[]>([]);
  const operationsRef = useRef<LoadingOperation[]>([]);
  operationsRef.current = operations;

  const startLoading = useCallback(
    (id: string, message = "Loading...", options?: { fullScreen?: boolean; title?: string }) => {
      setOperations((prev) => {
        const existingIdx = prev.findIndex((op) => op.id === id);
        const newOp: LoadingOperation = {
          id,
          message,
          title: options?.title || "Status",
          fullScreen: options?.fullScreen ?? false,
        };
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = newOp;
          return next;
        }
        return [...prev, newOp];
      });
    },
    []
  );

  const stopLoading = useCallback((id: string) => {
    setOperations((prev) => prev.filter((op) => op.id !== id));
  }, []);

  const withLoading = useCallback(
    async <T,>(
      id: string,
      operation: () => Promise<T>,
      message?: string,
      options?: { fullScreen?: boolean; title?: string }
    ): Promise<T> => {
      startLoading(id, message, options);
      try {
        return await operation();
      } finally {
        stopLoading(id);
      }
    },
    [startLoading, stopLoading]
  );

  const isFullScreenLoading = useMemo(() => {
    return operations.some((op) => op.fullScreen);
  }, [operations]);

  const activeFullScreenOp = useMemo(() => {
    return operations.slice().reverse().find((op) => op.fullScreen);
  }, [operations]);

  const activeOp = operations[operations.length - 1];

  const value = useMemo(
    () => ({
      operations,
      isLoading: operations.length > 0,
      isFullScreenLoading,
      activeMessage: activeOp?.message || "Loading...",
      activeTitle: activeOp?.title || "Status",
      startLoading,
      stopLoading,
      withLoading,
    }),
    [operations, isFullScreenLoading, activeOp, startLoading, stopLoading, withLoading]
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
      {/* Global Full-Screen Overlay rendered when any critical full-screen loading state is active */}
      {isFullScreenLoading && activeFullScreenOp && (
        <TerminalLoader
          fullScreen
          size="lg"
          title={activeFullScreenOp.title}
          message={activeFullScreenOp.message}
        />
      )}
    </LoadingContext.Provider>
  );
}

export function useLoading(): LoadingContextType {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error("useLoading must be used within a LoadingProvider");
  }
  return context;
}
