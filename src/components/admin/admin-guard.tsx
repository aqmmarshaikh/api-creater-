"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { ShieldAlert, ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface AdminGuardProps {
  children: React.ReactNode;
}

export function AdminGuard({ children }: AdminGuardProps) {
  const { user, firebaseUser, loading } = useAuth();
  const router = useRouter();
  const [isVerifying, setIsVerifying] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    async function verify() {
      if (loading) return;

      if (!firebaseUser) {
        setIsAuthorized(false);
        setIsVerifying(false);
        router.push("/admin/login");
        return;
      }

      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch("/api/admin/auth/verify", {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-user-uid": firebaseUser.uid,
            "x-user-email": firebaseUser.email || "",
          },
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setIsAuthorized(true);
        } else {
          setIsAuthorized(false);
        }
      } catch (e) {
        setIsAuthorized(false);
      } finally {
        setIsVerifying(false);
      }
    }

    verify();
  }, [firebaseUser, loading, router]);

  if (loading || isVerifying) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground font-mono">Verifying administrator authorization...</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-destructive/30 bg-card p-8 shadow-xl text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive border border-destructive/20">
            <ShieldAlert className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight text-foreground">Access Denied</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              You are not authorized to access the TechyBoy Admin Panel. This control center is strictly restricted to designated platform administrators.
            </p>
          </div>

          {firebaseUser && (
            <div className="rounded-lg bg-secondary/50 p-3 border border-border text-xs font-mono text-muted-foreground">
              Logged in as: <strong className="text-foreground">{firebaseUser.email}</strong>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-2">
            <Link href="/admin/login">
              <Button className="w-full" variant="default">
                <LogIn className="h-4 w-4 mr-2" />
                Sign In with Admin Account
              </Button>
            </Link>

            <Link href="/dashboard">
              <Button variant="outline" className="w-full text-xs">
                Back to User Dashboard
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
