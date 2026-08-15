"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CodeBlock } from "@/components/ui/code-block";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/context/auth-context";
import { ApiKeyService } from "@/services/api-key.service";
import { ApiKeyRecord } from "@/types/api-key";
import { formatTimeRemaining, formatDateTime } from "@/lib/utils/time";
import { Activity, Clock, Shield, Play, Trash2, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function ApiDetailPage() {
  const params = useParams();
  const router = useRouter();
  const apiId = params?.apiId as string;
  const { user } = useAuth();
  const { success, error } = useToast();

  const [keyRecord, setKeyRecord] = useState<ApiKeyRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);

  // Playground state
  const [selectedEndpoint, setSelectedEndpoint] = useState("/api/v1/website");
  const [testMethod, setTestMethod] = useState<"GET" | "POST">("GET");
  const [questionInput, setQuestionInput] = useState("What primary services does this website provide?");
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [testStatus, setTestStatus] = useState<number | null>(null);
  const [testLatency, setTestLatency] = useState<number | null>(null);

  useEffect(() => {
    if (!apiId || !user) return;
    loadKey();
  }, [apiId, user]);

  const loadKey = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const k = await ApiKeyService.getKeyById(apiId, user.uid);
      setKeyRecord(k);
    } catch {
      error("Failed to load API details.");
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!keyRecord || !user) return;
    setRevoking(true);
    try {
      await ApiKeyService.revokeKey(keyRecord.id, user.uid);
      success("API key revoked successfully.");
      setRevokeOpen(false);
      loadKey();
    } catch (err: any) {
      error(err.message || "Failed to revoke API key.");
    } finally {
      setRevoking(false);
    }
  };

  const runPlaygroundTest = async () => {
    setTestLoading(true);
    setTestResult(null);
    setTestStatus(null);
    const start = performance.now();

    try {
      const options: RequestInit = {
        method: testMethod,
        headers: {
          "Content-Type": "application/json",
        },
      };

      if (testMethod === "POST") {
        options.body = JSON.stringify({ question: questionInput });
      }

      const res = await fetch(selectedEndpoint, options);
      const data = await res.json();
      const end = performance.now();

      setTestStatus(res.status);
      setTestLatency(Math.round(end - start));
      setTestResult(data);
    } catch (err: any) {
      setTestStatus(500);
      setTestResult({ error: err.message || "Network error" });
    } finally {
      setTestLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="API Details" description="Loading temporary API credential..." />
        <div className="h-40 rounded-xl bg-secondary/30 animate-pulse" />
      </div>
    );
  }

  if (!keyRecord) {
    return (
      <div className="space-y-4">
        <PageHeader title="API Not Found" description="The requested API key does not exist or has been deleted." />
        <Link href="/dashboard/apis">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to APIs
          </Button>
        </Link>
      </div>
    );
  }

  const remaining = Math.max(0, keyRecord.requestLimit - keyRecord.requestCount);
  const quotaPercent = Math.min(100, Math.round((keyRecord.requestCount / keyRecord.requestLimit) * 100));

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <Link href="/dashboard/apis" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All APIs</span>
        </Link>

        {keyRecord.status === "active" && (
          <Button variant="destructive" size="sm" onClick={() => setRevokeOpen(true)}>
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Revoke Key
          </Button>
        )}
      </div>

      <PageHeader
        title={keyRecord.name}
        description={`Identifier: ${keyRecord.keyPrefix}••••${keyRecord.keyLastFour}`}
      />

      {/* Quota & Expiration Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase flex items-center justify-between">
              <span>Lifetime Quota</span>
              <Activity className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-bold font-mono">
              {keyRecord.requestCount} / {keyRecord.requestLimit}
            </div>
            <Progress value={quotaPercent} />
            <p className="text-xs text-muted-foreground">{remaining} requests remaining</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase flex items-center justify-between">
              <span>Expiration Countdown</span>
              <Clock className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-foreground">
              {formatTimeRemaining(keyRecord.expiresAt)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Expires on {formatDateTime(keyRecord.expiresAt)}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase flex items-center justify-between">
              <span>Status & Permissions</span>
              <Shield className="h-4 w-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Badge
              variant={keyRecord.status === "active" ? "success" : "destructive"}
              className="text-xs uppercase font-mono"
            >
              {keyRecord.status}
            </Badge>
            <p className="text-xs text-muted-foreground">
              {keyRecord.permissions.length} granular scopes enabled
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Interactive API Playground */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Play className="h-4 w-4 text-primary" />
            Live API Playground
          </CardTitle>
          <CardDescription>Test gateway requests and inspect real-time JSON responses.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">Target Endpoint</label>
              <select
                value={selectedEndpoint}
                onChange={(e) => {
                  setSelectedEndpoint(e.target.value);
                  setTestMethod(e.target.value === "/api/v1/ask" ? "POST" : "GET");
                }}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs font-mono"
              >
                <option value="/api/v1/website">GET /api/v1/website</option>
                <option value="/api/v1/pages">GET /api/v1/pages</option>
                <option value="/api/v1/content">GET /api/v1/content</option>
                <option value="/api/v1/design">GET /api/v1/design</option>
                <option value="/api/v1/seo">GET /api/v1/seo</option>
                <option value="/api/v1/media">GET /api/v1/media</option>
                <option value="/api/v1/technology">GET /api/v1/technology</option>
                <option value="/api/v1/navigation">GET /api/v1/navigation</option>
                <option value="/api/v1/responsive">GET /api/v1/responsive</option>
                <option value="/api/v1/components">GET /api/v1/components</option>
                <option value="/api/v1/knowledge">GET /api/v1/knowledge</option>
                <option value="/api/v1/ask">POST /api/v1/ask (Q&A)</option>
              </select>
            </div>

            {selectedEndpoint === "/api/v1/ask" && (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-foreground mb-1 block">Question</label>
                <input
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                />
              </div>
            )}
          </div>

          <Button onClick={runPlaygroundTest} loading={testLoading} className="w-full sm:w-auto">
            <Play className="h-3.5 w-3.5 mr-1.5" />
            Send Test Request
          </Button>

          {/* Test Response Output */}
          {testResult && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">HTTP Status:</span>
                  <Badge variant={testStatus === 200 ? "success" : "destructive"}>
                    {testStatus}
                  </Badge>
                </div>
                {testLatency !== null && (
                  <span className="text-muted-foreground">{testLatency}ms</span>
                )}
              </div>
              <CodeBlock code={JSON.stringify(testResult, null, 2)} language="json" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Revocation Dialog */}
      <Dialog open={revokeOpen} onOpenChange={(open) => setRevokeOpen(open)}>
        <DialogHeader>
          <DialogTitle>Revoke API Key</DialogTitle>
          <DialogDescription>
            Are you sure you want to revoke this API key? This action is permanent and will immediately invalidate all external client requests.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRevokeOpen(false)} disabled={revoking}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleRevoke} loading={revoking}>
            Confirm Revocation
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
