"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import {
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Bell,
  Shield,
  Clock,
  Radio,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SystemAlert } from "@/services/admin-data.service";

export default function AdminAlertsPage() {
  const { firebaseUser } = useAuth();
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAlerts = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/admin/alerts", {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        setAlerts(resData.data);
        setError(null);
      } else {
        setError(resData.error?.message || "Failed to load alerts.");
      }
    } catch (err: any) {
      setError(err.message || "Network error fetching alerts.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Alerts Center</h1>
            <Badge variant="outline" className="text-xs font-mono">
              REAL DATA DRIVEN
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Platform condition monitors, storage thresholds, error rates, and security status.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchAlerts(true)}
          disabled={refreshing}
          className="text-xs font-mono"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
          Evaluate Alerts
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-4 text-xs text-destructive flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Security Threat Shield & Abuse Protection Card */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Security Threat Shield & SSRF Defense Status
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Multi-tier perimeter defense guarding crawler engines, CloneForge harvester, and API gateways against internal network probes.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-3 bg-secondary/30 rounded-lg border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase block">SSRF & Metadata Shield</span>
              <span className="font-bold text-emerald-500 block">ARMED & ACTIVE</span>
              <span className="text-[11px] text-muted-foreground block">
                Blocks 169.254.169.254, RFC1918 subnets & DNS-rebinding.
              </span>
            </div>
            <div className="p-3 bg-secondary/30 rounded-lg border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase block">Session Token Revocation</span>
              <span className="font-bold text-emerald-500 block">ENFORCED</span>
              <span className="text-[11px] text-muted-foreground block">
                Immediate invalidation via Firebase Admin checkRevoked.
              </span>
            </div>
            <div className="p-3 bg-secondary/30 rounded-lg border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase block">Active Threats Monitored</span>
              <span className="font-bold text-foreground block">
                {alerts.filter((a) => a.type.includes("THREAT") || a.type.includes("SSRF")).length} Detected
              </span>
              <span className="text-[11px] text-muted-foreground block">
                Real-time capture into security_threat_logs.
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Alerts Stream */}
      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="border-border bg-card">
              <CardContent className="p-4 space-y-2">
                <div className="h-4 bg-secondary animate-pulse rounded w-1/4" />
                <div className="h-3 bg-secondary animate-pulse rounded w-3/4" />
              </CardContent>
            </Card>
          ))
        ) : alerts.length > 0 ? (
          alerts.map((alert) => (
            <Card
              key={alert.id}
              className={`border transition-all ${
                alert.severity === "CRITICAL"
                  ? "border-destructive/40 bg-destructive/5"
                  : alert.severity === "WARNING"
                  ? "border-amber-500/40 bg-amber-500/5"
                  : "border-border bg-card"
              }`}
            >
              <CardContent className="p-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {alert.severity === "CRITICAL" && (
                      <XCircle className="h-5 w-5 text-destructive shrink-0" />
                    )}
                    {alert.severity === "WARNING" && (
                      <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
                    )}
                    {alert.severity === "INFO" && (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-mono ${
                          alert.severity === "CRITICAL"
                            ? "border-destructive text-destructive"
                            : alert.severity === "WARNING"
                            ? "border-amber-500 text-amber-500"
                            : "border-emerald-500 text-emerald-500"
                        }`}
                      >
                        {alert.severity}
                      </Badge>
                      <span className="font-semibold text-xs text-foreground font-mono">
                        {alert.source}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {alert.message}
                    </p>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-muted-foreground shrink-0 text-right">
                  <div className="flex items-center gap-1 justify-end">
                    <Clock className="h-3 w-3" />
                    <span>{new Date(alert.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <span className="text-[10px] block mt-0.5">
                    {alert.resolved ? "Status: Normal" : "Status: Active"}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card className="border-border bg-card text-center py-10">
            <CardContent className="space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
              <h3 className="font-semibold text-sm text-foreground">All Systems Operational</h3>
              <p className="text-xs text-muted-foreground">
                No active threshold warnings or elevated failure rates detected.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
