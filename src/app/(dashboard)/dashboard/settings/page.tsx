"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { UserService } from "@/services/user.service";
import { sendPasswordResetEmail, updateProfile as updateFirebaseProfile } from "firebase/auth";
import { auth } from "@/lib/firebase/client";
import { formatDateTime } from "@/lib/utils/time";
import { User, Mail, Shield, Calendar, KeyRound, LogOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function SettingsPage() {
  const { user, refreshProfile, logout } = useAuth();
  const { success, error } = useToast();

  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmed = displayName.trim();
    if (!trimmed || trimmed.length < 2) {
      error("Display name must be at least 2 characters.");
      return;
    }

    setSavingProfile(true);
    try {
      if (auth.currentUser) {
        await updateFirebaseProfile(auth.currentUser, { displayName: trimmed });
      }
      await UserService.updateDisplayName(user.uid, trimmed);
      await refreshProfile();
      success("Profile updated successfully!");
    } catch (err: any) {
      error(err.message || "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setResetSent(true);
      success("Password reset link sent to your email!");
    } catch (err: any) {
      error(err.message || "Failed to send reset email.");
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Account Settings"
        description="Manage your profile information, credentials, and security preferences."
      />

      {/* Account Overview Card */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Account Overview
          </CardTitle>
          <CardDescription>Your registered identity and platform privilege levels.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="rounded-lg bg-secondary/40 p-3 border border-border/40">
            <span className="text-muted-foreground block mb-1">Account Role</span>
            <Badge variant="outline" className="font-mono text-xs uppercase">
              {user?.role || "USER"}
            </Badge>
          </div>

          <div className="rounded-lg bg-secondary/40 p-3 border border-border/40">
            <span className="text-muted-foreground block mb-1">Account Status</span>
            <Badge variant="success" className="text-xs uppercase">
              {user?.status || "ACTIVE"}
            </Badge>
          </div>

          <div className="rounded-lg bg-secondary/40 p-3 border border-border/40">
            <span className="text-muted-foreground block mb-1">API Slots Cap</span>
            <strong className="font-mono text-sm text-foreground">
              {(user?.apiSlotLimit || 5) > 5 ? "Unlimited (Super Admin)" : `${user?.apiSlotLimit || 5} Active Slots`}
            </strong>
          </div>

          <div className="rounded-lg bg-secondary/40 p-3 border border-border/40">
            <span className="text-muted-foreground block mb-1">Last Authentication</span>
            <span className="text-muted-foreground font-mono text-[11px]">
              {formatDateTime(user?.lastLoginAt)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Profile Form */}
      <Card className="bg-card/60 border-border/80">
        <form onSubmit={handleUpdateProfile}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              Public Profile
            </CardTitle>
            <CardDescription>Update your personal developer display name.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1.5 block">Full Name</label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ammar Khan"
                disabled={savingProfile}
                maxLength={64}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground mb-1.5 block">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input value={user?.email || ""} disabled className="pl-9 bg-secondary/20 cursor-not-allowed" />
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Email address is authoritative and managed through Firebase Authentication.
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end border-t border-border/40 pt-4">
            <Button type="submit" loading={savingProfile}>
              Save Profile
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Security & Password Reset */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            Security & Authentication
          </CardTitle>
          <CardDescription>Manage credentials and active sessions.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-lg border border-border/60 bg-secondary/30 p-4">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Password Reset</h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Send a secure Firebase password reset email to your registered address.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSendPasswordReset}
              disabled={sendingReset || resetSent}
              loading={sendingReset}
            >
              {resetSent ? "Reset Email Sent" : "Send Reset Email"}
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-lg border border-border/60 bg-secondary/30 p-4">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Sign Out</h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Terminate your current developer session and return to the login screen.
              </p>
            </div>
            <Button variant="destructive" size="sm" onClick={() => logout()}>
              <LogOut className="h-3.5 w-3.5 mr-1.5" />
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Policy & Platform Rules */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            Privacy Policy &amp; Usage Rules
          </CardTitle>
          <CardDescription>
            Review the rules, permitted uses, and educational guidelines for all TechyBoy features.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
            Learn how to use CloneForge, Website Intelligence, and API keys responsibly. Plain English, transparent guidelines, and zero complex legalese.
          </p>
          <Link href="/privacy">
            <Button variant="outline" size="sm" className="shrink-0">
              View Privacy Policy
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
