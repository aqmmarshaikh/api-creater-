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
        await fetchUserDetail();
      }
    } catch (e) {
      console.error("Failed to update user:", e);
    } finally {
      setUpdating(false);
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
