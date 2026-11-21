"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import {
  Users,
  Search,
  RefreshCw,
  AlertTriangle,
  Key,
  Shield,
  CheckCircle2,
  XCircle,
  Eye,
  MoreVertical,
  ShieldCheck,
  UserX,
  UserCheck,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { UserManagementItem } from "@/services/admin-data.service";

export default function UserManagementPage() {
  const { firebaseUser } = useAuth();
  const [users, setUsers] = useState<UserManagementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/admin/users", {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        setUsers(resData.data);
        setError(null);
      } else {
        setError(resData.error?.message || "Failed to load users.");
      }
    } catch (err: any) {
      setError(err.message || "Network error fetching users.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleUpdateStatus = async (uid: string, newStatus: string) => {
    setActionLoading(uid);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/users/${uid}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.uid === uid ? { ...u, status: newStatus as any } : u))
        );
      }
    } catch (e) {
      console.error("Failed to update status:", e);
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateRole = async (uid: string, newRole: string) => {
    setActionLoading(uid);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/users/${uid}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
        body: JSON.stringify({ role: newRole }),
      });

      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.uid === uid ? { ...u, role: newRole as any } : u))
        );
      }
    } catch (e) {
      console.error("Failed to update role:", e);
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">User Management</h1>
          <p className="text-xs text-muted-foreground">
            View, search, and manage registered platform users and their associated API credentials.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchUsers(true)}
          disabled={refreshing}
          className="text-xs font-mono"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Input Bar */}
      <Card className="border-border bg-card">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search users by email, display name, or Firebase UID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={150}
              className="pl-9 text-xs"
            />
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card className="border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Registered Accounts ({filteredUsers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground font-mono text-[11px]">
                  <th className="py-3 px-3">User / Email</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">API Keys</th>
                  <th className="py-3 px-3">Total Requests</th>
                  <th className="py-3 px-3">Registered</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground font-mono">
                      Loading users from database...
                    </td>
                  </tr>
                ) : filteredUsers.length > 0 ? (
                  filteredUsers.map((user) => (
                    <tr key={user.uid} className="hover:bg-secondary/30 transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground">{user.displayName}</span>
                          <span className="text-[11px] text-muted-foreground font-mono">{user.email}</span>
                          <span className="text-[10px] text-muted-foreground font-mono truncate max-w-[160px]">
                            {user.uid}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <Badge
                          variant={user.role === "admin" ? "destructive" : "secondary"}
                          className="text-[10px] uppercase font-mono px-2 py-0"
                        >
                          {user.role}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono px-2 py-0 ${
                            user.status === "active"
                              ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                              : "border-destructive/30 text-destructive bg-destructive/10"
                          }`}
                        >
                          {user.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <div className="flex items-center gap-1.5">
                          <Key className="h-3 w-3 text-muted-foreground" />
                          <span className="font-bold text-foreground">{user.activeKeys}</span>
                          <span className="text-muted-foreground">/ {user.totalKeys}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-foreground">
                        {user.totalRequests.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-[11px] font-mono text-muted-foreground">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/admin/users/${user.uid}`}>
                            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2">
                              <Eye className="h-3 w-3 mr-1" /> View Details
                            </Button>
                          </Link>

                          {user.status === "active" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={actionLoading === user.uid}
                              onClick={() => handleUpdateStatus(user.uid, "suspended")}
                              className="h-7 text-[11px] px-2 text-destructive hover:bg-destructive/10"
                              title="Suspend User"
                            >
                              <UserX className="h-3 w-3" />
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={actionLoading === user.uid}
                              onClick={() => handleUpdateStatus(user.uid, "active")}
                              className="h-7 text-[11px] px-2 text-emerald-500 hover:bg-emerald-500/10"
                              title="Activate User"
                            >
                              <UserCheck className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground font-mono">
                      No users matched your query.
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
