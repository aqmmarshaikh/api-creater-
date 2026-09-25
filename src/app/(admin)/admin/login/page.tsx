"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";
import { Shield, ShieldAlert, LogIn, ArrowLeft, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function AdminLoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setStatusMsg("Authenticating with Google...");

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const token = await user.getIdToken();

      setStatusMsg("Verifying administrator credentials...");

      const res = await fetch("/api/admin/auth/verify", {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user-uid": user.uid,
          "x-user-email": user.email || "",
        },
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setStatusMsg("Access authorized. Loading dashboard...");
        router.push("/admin");
      } else {
        setError(data.error?.message || "Access denied. You are not authorized to access the Admin Panel.");
      }
    } catch (err: any) {
      console.error("Admin sign-in error:", err);
      setError(err.message || "Failed to complete Google authentication.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 transition-colors">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 shadow-2xl space-y-6 relative overflow-hidden">
        {loading && (
          <TerminalLoader
            overlay
            message={statusMsg || "Authenticating administrator..."}
            title="Admin Security"
            size="sm"
          />
        )}
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
            <Shield className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin Portal</h1>
          <p className="text-xs text-muted-foreground">
            Sign in with your authorized administrator Google account to access platform controls.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-3.5 flex items-start gap-3 text-destructive text-xs">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold block">Authorization Failed</span>
              <span>{error}</span>
            </div>
          </div>
        )}

        {/* Status Message */}
        {statusMsg && !error && (
          <div className="rounded-lg bg-primary/10 border border-primary/20 p-3 flex items-center gap-2.5 text-primary text-xs font-mono">
            <CheckCircle2 className="h-4 w-4 shrink-0 animate-pulse" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Action Button */}
        <div className="space-y-3 pt-2">
          <Button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full h-11 text-sm font-medium shadow-md"
            variant="default"
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                <span>Verifying Authorization...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <LogIn className="h-4 w-4" />
                <span>Sign In with Google</span>
              </div>
            )}
          </Button>

          <Link href="/dashboard" className="block">
            <Button variant="ghost" className="w-full text-xs text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              Return to Developer Dashboard
            </Button>
          </Link>
        </div>

        {/* Footer Security Notice */}
        <div className="border-t border-border pt-4 text-center">
          <p className="text-[11px] font-mono text-muted-foreground">
            🔒 Protected by Firebase IAM & Cloud Firestore Security Rules
          </p>
        </div>
      </div>
    </div>
  );
}
