"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/auth-context";
import {
  Search,
  Users,
  Key,
  Globe,
  FileText,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function AdminGlobalSearchPage() {
  const { firebaseUser } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = query.trim();
    if (!q) return;

    setLoading(true);
    setError(null);

    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch(`/api/admin/search?q=${encodeURIComponent(q)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        setResults(resData.data);
      } else {
        setError(resData.error?.message || "Search failed.");
      }
    } catch (err: any) {
      setError(err.message || "Network error executing search.");
    } finally {
      setLoading(false);
    }
  };

  const hasResults =
    results &&
    (results.users.length > 0 ||
      results.apiKeys.length > 0 ||
      results.requestLogs.length > 0 ||
      results.websites.length > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Global Search</h1>
        <p className="text-xs text-muted-foreground">
          Bounded multi-collection search across registered Users, API Keys, Request Logs, and Website Snapshots.
        </p>
      </div>

      {/* Search Bar Form */}
      <Card className="border-border bg-card">
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by user email, API ID, last 4 digits, request ID, or website URL..."
                maxLength={200}
                className="pl-9 text-xs"
              />
            </div>
            <Button type="submit" size="sm" disabled={loading || !query.trim()} className="text-xs font-mono px-4">
              {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : "Search"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading && (
        <div className="flex justify-center py-10">
          <TerminalLoader
            message="Searching platform telemetry..."
            title="Global Search"
            size="sm"
          />
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results Sections */}
      {results && (
        <div className="space-y-6">
          {!hasResults ? (
            <Card className="border-border bg-card text-center py-10">
              <CardContent>
                <p className="text-xs text-muted-foreground font-mono">
                  No matching platform entities found for query: &quot;{query}&quot;
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Users Results */}
              {results.users.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      Matching Users ({results.users.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {results.users.map((u: any) => (
                      <Link
                        key={u.uid}
                        href={`/admin/users/${u.uid}`}
                        className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors"
                      >
                        <div>
                          <span className="font-semibold text-xs text-foreground block">{u.displayName}</span>
                          <span className="text-[11px] font-mono text-muted-foreground">{u.email}</span>
                        </div>
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          {u.role}
                        </Badge>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* API Keys Results */}
              {results.apiKeys.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Key className="h-4 w-4 text-amber-500" />
                      Matching API Keys ({results.apiKeys.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {results.apiKeys.map((k: any) => (
                      <div
                        key={k.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20 font-mono text-xs"
                      >
                        <div>
                          <span className="font-semibold text-foreground block font-sans">{k.name}</span>
                          <span className="text-[11px] text-muted-foreground">{k.maskedKey}</span>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            k.status === "active" ? "text-emerald-500 border-emerald-500/30" : "text-muted-foreground"
                          }`}
                        >
                          {k.status}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Websites Results */}
              {results.websites.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Globe className="h-4 w-4 text-indigo-500" />
                      Matching Websites ({results.websites.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {results.websites.map((w: any) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20 text-xs"
                      >
                        <div className="space-y-0.5">
                          <span className="font-semibold text-foreground block font-mono">{w.domain}</span>
                          <span className="text-[11px] text-muted-foreground truncate block max-w-[200px]">{w.url}</span>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {w.status}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Request Logs Results */}
              {results.requestLogs.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <FileText className="h-4 w-4 text-sky-500" />
                      Matching Request Logs ({results.requestLogs.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {results.requestLogs.map((l: any) => (
                      <div
                        key={l.requestId}
                        className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20 font-mono text-xs"
                      >
                        <div>
                          <span className="font-semibold text-foreground block">{l.endpoint}</span>
                          <span className="text-[10px] text-muted-foreground">{l.requestId}</span>
                        </div>
                        <Badge variant={l.statusCode < 400 ? "outline" : "destructive"} className="text-[10px]">
                          {l.statusCode} ({l.latencyMs}ms)
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
