"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import {
  ArrowLeft,
  User,
  Key,
  Shield,
  Clock,
  Activity,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  UserX,
  ShieldAlert,
  LogOut,
  Sliders,
  CheckCircle2,
  Copy,
  Cpu,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function UserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.userId as string;
  const { firebaseUser } = useAuth();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [govSaving, setGovSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [governance, setGovernance] = useState({
    dailyCloneLimit: 10,
    canUseCloneForge: true,
    canUseDeepCrawler: true,
    canUseApiKeys: true,
    maxApiKeySlots: 5,
  });

  const fetchUserDetail = React.useCallback(async () => {
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/users/${userId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        setData(resData.data);
        if (resData.data.profile?.governance) {
          setGovernance({
            dailyCloneLimit: resData.data.profile.governance.dailyCloneLimit ?? 10,
            canUseCloneForge: resData.data.profile.governance.canUseCloneForge ?? true,
            canUseDeepCrawler: resData.data.profile.governance.canUseDeepCrawler ?? true,
            canUseApiKeys: resData.data.profile.governance.canUseApiKeys ?? true,
            maxApiKeySlots: resData.data.profile.governance.maxApiKeySlots ?? 5,
          });
        }
      } else {
        setError(resData.error?.message || "Failed to load user details.");
      }
    } catch (err: any) {
      setError(err.message || "Network error fetching user details.");
    } finally {
      setLoading(false);
    }
  }, [userId, firebaseUser]);

  useEffect(() => {
    if (userId) fetchUserDetail();
  }, [userId, fetchUserDetail]);

  const handleUpdate = async (updates: { status?: string; role?: string }) => {
    setUpdating(true);
    setActionSuccess(null);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
        body: JSON.stringify(updates),
      });

      if (res.ok) {
        setActionSuccess("User role and status updated.");
        await fetchUserDetail();
      }
    } catch (e) {
      console.error("Failed to update user:", e);
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveGovernance = async () => {
    setGovSaving(true);
    setActionSuccess(null);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
        body: JSON.stringify({ governance }),
      });

      if (res.ok) {
        setActionSuccess("User governance and feature quotas updated successfully.");
        await fetchUserDetail();
      }
    } catch (e) {
      console.error("Failed to save governance:", e);
    } finally {
      setGovSaving(false);
    }
  };

  const handleRevokeSessions = async () => {
    if (!window.confirm("Are you sure you want to invalidate all active login sessions for this user? They will be signed out everywhere immediately.")) {
      return;
    }
    setRevoking(true);
    setActionSuccess(null);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
        body: JSON.stringify({ action: "REVOKE_SESSIONS" }),
      });

      if (res.ok) {
        setActionSuccess("All user sessions have been terminated. Active refresh tokens revoked.");
        await fetchUserDetail();
      }
    } catch (e) {
      console.error("Failed to revoke sessions:", e);
    } finally {
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center">
        <TerminalLoader
          message="Loading developer telemetry..."
          title="User Management"
          size="sm"
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link href="/admin/users">
          <Button variant="ghost" size="sm" className="text-xs">
            <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Users
          </Button>
        </Link>
        <div className="p-6 bg-destructive/10 border border-destructive/30 rounded-xl text-destructive text-xs">
          {error || "User not found."}
        </div>
      </div>
    );
  }

  const { profile, keys, recentLogs, stats } = data;

  return (
    <div className="space-y-6">
      {/* Header & Back */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/admin/users">
            <Button variant="outline" size="sm" className="h-8 px-2 text-xs">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              {profile.displayName}
              <Badge variant={profile.role === "admin" ? "destructive" : "secondary"} className="text-[10px] font-mono">
                {profile.role}
              </Badge>
              <Badge
                variant="outline"
                className={`text-[10px] font-mono ${
                  profile.status === "active"
                    ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                    : "border-destructive/30 text-destructive bg-destructive/10"
                }`}
              >
                {profile.status}
              </Badge>
            </h1>
            <p className="text-xs font-mono text-muted-foreground">{profile.email} • UID: {profile.uid}</p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {profile.status === "active" ? (
            <Button
              size="sm"
              variant="outline"
              disabled={updating}
              onClick={() => handleUpdate({ status: "suspended" })}
              className="text-xs text-destructive hover:bg-destructive/10"
            >
              <UserX className="h-3.5 w-3.5 mr-1.5" /> Suspend User
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={updating}
              onClick={() => handleUpdate({ status: "active" })}
              className="text-xs text-emerald-500 hover:bg-emerald-500/10"
            >
              <UserCheck className="h-3.5 w-3.5 mr-1.5" /> Activate User
            </Button>
          )}

          {profile.role === "user" ? (
            <Button
              size="sm"
              variant="outline"
              disabled={updating}
              onClick={() => handleUpdate({ role: "admin" })}
              className="text-xs text-primary"
            >
              <Shield className="h-3.5 w-3.5 mr-1.5" /> Promote to Admin
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={updating}
              onClick={() => handleUpdate({ role: "user" })}
              className="text-xs text-muted-foreground"
            >
              <ShieldAlert className="h-3.5 w-3.5 mr-1.5" /> Demote to User
            </Button>
          )}
        </div>
      </div>

      {actionSuccess && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-500 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* User Governance & Emergency Session Revocation Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quota & Feature Governance Card */}
        <Card className="lg:col-span-2 border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              Feature Governance & Daily Resource Quotas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Define operational access permissions and rate-caps for this account. Changes apply in real time across the platform.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>Daily CloneForge Limit</span>
                  <span className="text-[10px] text-muted-foreground font-mono">(-1 = unlimited)</span>
                </label>
                <input
                  type="number"
                  min={-1}
                  max={1000}
                  value={governance.dailyCloneLimit}
                  onChange={(e) => setGovernance({ ...governance, dailyCloneLimit: Math.min(1000, Math.max(-1, parseInt(e.target.value) || 0)) })}
                  className="w-full px-3 py-1.5 text-xs bg-background border border-border rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>Max API Key Slots</span>
                  <span className="text-[10px] text-muted-foreground font-mono">(default 5)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={governance.maxApiKeySlots}
                  onChange={(e) => setGovernance({ ...governance, maxApiKeySlots: Math.min(100, Math.max(1, parseInt(e.target.value) || 5)) })}
                  className="w-full px-3 py-1.5 text-xs bg-background border border-border rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 border border-border/50">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Copy className="h-3.5 w-3.5 text-primary" />
                    CloneForge AI Studio Access
                  </div>
                  <div className="text-[11px] text-muted-foreground">Allows single-page deep reverse-engineering and Next.js synthesis.</div>
                </div>
                <input
                  type="checkbox"
                  checked={governance.canUseCloneForge}
                  onChange={(e) => setGovernance({ ...governance, canUseCloneForge: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 border border-border/50">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-primary" />
                    Deep Intelligence Crawler Access
                  </div>
                  <div className="text-[11px] text-muted-foreground">Allows multi-page crawling, sitemap discovery, and content intelligence.</div>
                </div>
                <input
                  type="checkbox"
                  checked={governance.canUseDeepCrawler}
                  onChange={(e) => setGovernance({ ...governance, canUseDeepCrawler: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 border border-border/50">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Key className="h-3.5 w-3.5 text-primary" />
                    API Key Generation Access
                  </div>
                  <div className="text-[11px] text-muted-foreground">Allows creating and provisioning external API gateway bearer tokens.</div>
                </div>
                <input
                  type="checkbox"
                  checked={governance.canUseApiKeys}
                  onChange={(e) => setGovernance({ ...governance, canUseApiKeys: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                size="sm"
                disabled={govSaving}
                onClick={handleSaveGovernance}
                className="text-xs font-mono"
              >
                {govSaving ? <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sliders className="h-3.5 w-3.5 mr-1.5" />}
                Save Governance Policies
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Emergency Session & Threat Security Card */}
        <Card className="border-border bg-card flex flex-col justify-between">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-destructive">
              <Shield className="h-4 w-4" />
              Session & Threat Control
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Instantly terminate all active web and API sessions for this account by invalidating their Firebase refresh tokens.
            </p>

            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 space-y-2">
              <div className="text-[11px] font-mono text-destructive flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Active Revocation Shield
              </div>
              <p className="text-[11px] text-muted-foreground">
                {profile.governance?.sessionsRevokedAt
                  ? `Sessions last invalidated: ${new Date(profile.governance.sessionsRevokedAt).toLocaleString()}`
                  : "No prior emergency session revocation recorded."}
              </p>
            </div>

            <div className="pt-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={revoking}
                onClick={handleRevokeSessions}
                className="w-full text-xs font-mono"
              >
                {revoking ? <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5 mr-1.5" />}
                Force Logout Everywhere
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User Stats Quick Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Total API Keys</span>
            <div className="text-xl font-bold font-mono text-foreground mt-1">
              {stats.totalKeys}
            </div>
            <span className="text-[11px] text-emerald-500 font-mono">Active: {stats.activeKeys}</span>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Total Requests</span>
            <div className="text-xl font-bold font-mono text-foreground mt-1">
              {stats.totalRequests.toLocaleString()}
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">All-time usage</span>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Failed Requests</span>
            <div className="text-xl font-bold font-mono text-destructive mt-1">
              {stats.failedRequests}
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">4xx/5xx status codes</span>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <span className="text-[10px] font-mono uppercase text-muted-foreground">Rate Limit Hits</span>
            <div className="text-xl font-bold font-mono text-amber-500 mt-1">
              {stats.rateLimitEvents}
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">429 HTTP responses</span>
          </CardContent>
        </Card>
      </div>

      {/* User's API Keys Table */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Key className="h-4 w-4 text-primary" />
            Provisioned API Keys ({keys.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground font-mono text-[11px]">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Masked Secret</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Usage</th>
                  <th className="py-2.5 px-3">Created</th>
                  <th className="py-2.5 px-3">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {keys.length > 0 ? (
                  keys.map((k: any) => (
                    <tr key={k.id} className="hover:bg-secondary/30">
                      <td className="py-3 px-3 font-semibold text-foreground font-sans">{k.name}</td>
                      <td className="py-3 px-3 text-muted-foreground font-mono">{k.maskedKey}</td>
                      <td className="py-3 px-3">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono ${
                            k.status === "active"
                              ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                              : "border-destructive/30 text-destructive bg-destructive/10"
                          }`}
                        >
                          {k.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-foreground font-bold">
                        {k.requestCount} / {k.requestLimit}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground text-[11px]">
                        {new Date(k.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground text-[11px]">
                        {new Date(k.expiresAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-muted-foreground font-mono">
                      No API keys created by this user.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
