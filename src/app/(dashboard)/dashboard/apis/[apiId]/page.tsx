"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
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
import { RequestLogService } from "@/services/request-log.service";
import { RequestLogRecord } from "@/types/request-log";
import { Activity, Clock, Shield, Play, Trash2, ArrowLeft, CheckCircle2, ShieldAlert, FileText, Zap, BarChart2 } from "lucide-react";
import Link from "next/link";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";

export default function ApiDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const apiId = params?.apiId as string;
  const { user } = useAuth();
  const { success, error } = useToast();

  const [keyRecord, setKeyRecord] = useState<ApiKeyRecord | null>(null);
  const [keyLogs, setKeyLogs] = useState<RequestLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);

  // Playground state
  const [selectedEndpoint, setSelectedEndpoint] = useState("/api/v1/test/auth");
  const [testMethod, setTestMethod] = useState<"GET" | "POST">("GET");
  const [questionInput, setQuestionInput] = useState("What primary services does this website provide?");
  const [userApiKey, setUserApiKey] = useState(() => searchParams.get("key") || "");
  const [snippetLang, setSnippetLang] = useState<"curl" | "js" | "node" | "python">("curl");
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [testStatus, setTestStatus] = useState<number | null>(null);
  const [testLatency, setTestLatency] = useState<number | null>(null);
  const [testQuotaRemaining, setTestQuotaRemaining] = useState<string | null>(null);

  useEffect(() => {
    const keyParam = searchParams.get("key");
    if (keyParam && !userApiKey) {
      setUserApiKey(keyParam);
    }
  }, [searchParams, userApiKey]);

  // Helper to generate code snippets in real-time
  const generateCodeSnippet = (
    endpoint: string,
    method: "GET" | "POST",
    key: string,
    question: string,
    lang: "curl" | "js" | "node" | "python"
  ) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const fullUrl = `${origin}${endpoint}`;
    const cleanKey = key || "TB_live_YOUR_ACTUAL_KEY";

    if (lang === "curl") {
      if (method === "POST") {
        return `curl -X POST "${fullUrl}" \\\n  -H "X-API-Key: ${cleanKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"question": "${question}"}'`;
      }
      return `curl -X GET "${fullUrl}" \\\n  -H "X-API-Key: ${cleanKey}"`;
    }

    if (lang === "js") {
      if (method === "POST") {
        return `const response = await fetch("${fullUrl}", {\n  method: "POST",\n  headers: {\n    "X-API-Key": "${cleanKey}",\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify({ question: "${question}" }),\n});\n\nconst data = await response.json();\nconsole.log(data);`;
      }
      return `const response = await fetch("${fullUrl}", {\n  headers: {\n    "X-API-Key": "${cleanKey}",\n  },\n});\n\nconst data = await response.json();\nconsole.log(data);`;
    }

    if (lang === "node") {
      return `// Standard Node 18+ native fetch\nconst response = await fetch("${fullUrl}", {\n  method: "${method}",\n  headers: {\n    "X-API-Key": process.env.TB_API_KEY || "${cleanKey}",\n    "Content-Type": "application/json",\n  },\n  ${method === "POST" ? `body: JSON.stringify({ question: "${question}" }),\n` : ""}});\n\nconst data = await response.json();\nconsole.log(data);`;
    }

    if (lang === "python") {
      return `import requests\n\nurl = "${fullUrl}"\nheaders = {\n    "X-API-Key": "${cleanKey}",\n    "Content-Type": "application/json"\n}\n\n${
        method === "POST"
          ? `payload = {"question": "${question}"}\nresponse = requests.post(url, headers=headers, json=payload)`
          : `response = requests.get(url, headers=headers)`
      }\n\nprint(response.status_code)\nprint(response.json())`;
    }

    return "";
  };

  // Real-time Firestore onSnapshot subscription for this API Key
  useEffect(() => {
    if (!apiId || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    const unsubscribe = ApiKeyService.subscribeKeyById(
      apiId,
      (liveKey) => {
        clearTimeout(safetyTimer);
        setKeyRecord(liveKey);
        setLoading(false);
      },
      (err) => {
        clearTimeout(safetyTimer);
        console.warn("[ApiDetailPage] Realtime key subscription notice:", err);
        setLoading(false);
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [apiId, user]);

  // Real-time Request Logs subscription filtered for this specific API Key
  useEffect(() => {
    if (!user || !keyRecord) return;

    const unsubscribe = RequestLogService.subscribeUserLogs(
      user.uid,
      (allLogs) => {
        const filtered = allLogs.filter(
          (l) => l.apiKeyId === keyRecord.id || l.apiKeyLastFour === keyRecord.keyLastFour
        );
        setKeyLogs(filtered);
      },
      (err) => {
        console.warn("[ApiDetailPage] Logs subscription notice:", err);
      },
      100
    );

    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [user, keyRecord]);

  const handleRevoke = async () => {
    if (!keyRecord || !user) return;
    setRevoking(true);
    try {
      await ApiKeyService.revokeKey(keyRecord.id, user.uid);
      success("API key deleted successfully.");
      setRevokeOpen(false);
      router.push("/dashboard/apis");
    } catch (err: any) {
      error(err.message || "Failed to delete API key.");
    } finally {
      setRevoking(false);
    }
  };

  const runPlaygroundTest = async () => {
    setTestLoading(true);
    setTestResult(null);
    setTestStatus(null);
    setTestQuotaRemaining(null);
    const start = performance.now();

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (userApiKey.trim()) {
        headers["X-API-Key"] = userApiKey.trim();
      }

      const options: RequestInit = {
        method: testMethod,
        headers,
      };

      if (testMethod === "POST") {
        options.body = JSON.stringify({ question: questionInput });
      }

      const res = await fetch(selectedEndpoint, options);
      const data = await res.json();
      const end = performance.now();

      const quotaRem = res.headers.get("X-API-Quota-Remaining");
      setTestQuotaRemaining(quotaRem);
      setTestStatus(res.status);
      setTestLatency(Math.round(end - start));
      setTestResult(data);
    } catch (err: any) {
      setTestStatus(500);
      setTestResult({ error: err.message || "Network request failed" });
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

  const isUnrestricted =
    Boolean(
      keyRecord &&
      (isUnrestrictedAdminUser(keyRecord.userId) ||
        isUnrestrictedAdminUser(user?.email) ||
        isUnrestrictedAdminUser(user?.uid) ||
        keyRecord.requestLimit > 100000)
    );

  const remaining = Math.max(0, keyRecord.requestLimit - keyRecord.requestCount);
  const quotaPercent = Math.min(100, Math.round((keyRecord.requestCount / keyRecord.requestLimit) * 100));

  // Compute High-Precision Key Statistics
  const successCount = keyLogs.filter((l) => l.statusCode >= 200 && l.statusCode < 300).length;
  const errorCount = keyLogs.filter((l) => l.statusCode >= 400).length;
  const rateLimitCount = keyLogs.filter((l) => l.statusCode === 429).length;
  const successRatePct =
    keyLogs.length > 0
      ? ((successCount / keyLogs.length) * 100).toFixed(1)
      : keyRecord.requestCount > 0
      ? "100.0"
      : "0.0";
  const avgKeyLatency =
    keyLogs.length > 0
      ? Math.round(keyLogs.reduce((acc, l) => acc + (l.latencyMs || 0), 0) / keyLogs.length)
      : 0;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <Link href="/dashboard/apis" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All APIs</span>
        </Link>

        <Button variant="destructive" size="sm" onClick={() => setRevokeOpen(true)}>
          <Trash2 className="h-3.5 w-3.5 mr-1.5" />
          Delete Key
        </Button>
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
              {isUnrestricted ? `${keyRecord.requestCount} / Unlimited` : `${keyRecord.requestCount} / ${keyRecord.requestLimit}`}
            </div>
            <Progress value={isUnrestricted ? Math.min(100, keyRecord.requestCount) : quotaPercent} />
            <p className="text-xs text-muted-foreground">
              {isUnrestricted ? "Unlimited requests remaining (Super Admin)" : `${remaining} requests remaining`}
            </p>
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
              {isUnrestricted ? "Never Expires" : formatTimeRemaining(keyRecord.expiresAt)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {isUnrestricted ? "Permanent Super Admin API Key" : `Expires on ${formatDateTime(keyRecord.expiresAt)}`}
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
            <div className="flex items-center gap-2">
              <Badge
                variant={keyRecord.status === "active" ? "success" : "destructive"}
                className="text-xs uppercase font-mono"
              >
                {keyRecord.status}
              </Badge>
              {isUnrestricted && (
                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-xs">
                  Unrestricted
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {keyRecord.permissions.length} granular scopes enabled
            </p>
          </CardContent>
        </Card>
      </div>

      {/* High-Precision API Key Performance Statistics Portion */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <BarChart2 className="h-3.5 w-3.5 text-primary" />
            Key Performance Statistics & Real-Time Metrics
          </h3>
          <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Calculated Live
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="bg-card/60 border-border/80 shadow-xs">
            <CardContent className="p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
                <span>Success Rate</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold font-mono text-emerald-400">{successRatePct}%</div>
              <p className="text-[11px] text-muted-foreground">{successCount} OK / {errorCount} errors</p>
            </CardContent>
          </Card>

          <Card className="bg-card/60 border-border/80 shadow-xs">
            <CardContent className="p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
                <span>Avg Latency</span>
                <Zap className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div className="text-2xl font-bold font-mono text-amber-400">{avgKeyLatency}ms</div>
              <p className="text-[11px] text-muted-foreground">Boundary response speed</p>
            </CardContent>
          </Card>

          <Card className="bg-card/60 border-border/80 shadow-xs">
            <CardContent className="p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
                <span>Total Processed</span>
                <Activity className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="text-2xl font-bold font-mono text-foreground">{keyRecord.requestCount}</div>
              <p className="text-[11px] text-muted-foreground">Used of 100 max quota</p>
            </CardContent>
          </Card>

          <Card className="bg-card/60 border-border/80 shadow-xs">
            <CardContent className="p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
                <span>Rate Limits (429)</span>
                <ShieldAlert className="h-3.5 w-3.5 text-sky-400" />
              </div>
              <div className="text-2xl font-bold font-mono text-sky-400">{rateLimitCount}</div>
              <p className="text-[11px] text-muted-foreground">Short-window limit hits</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Interactive API Playground & Code Generator */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Play className="h-4 w-4 text-primary" />
            Live API Tester & Code Generator
          </CardTitle>
          <CardDescription>
            Test gateway requests directly from your browser and generate copyable code snippets for your app.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* API Key Input & Endpoint Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                API Key (<code className="font-mono text-primary">X-API-Key</code>)
              </label>
              <input
                type="text"
                value={userApiKey}
                onChange={(e) => setUserApiKey(e.target.value)}
                placeholder="Paste your TB_live_... key here"
                maxLength={128}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs font-mono"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Enter your full live key (72 characters) to test live authorization & quota tracking.
              </p>
              {userApiKey.trim() && userApiKey.trim().length < 60 && (
                <p className="text-[11px] text-amber-500 font-medium mt-1">
                  ⚠️ Notice: The pasted key appears incomplete ({userApiKey.trim().length} chars). Full keys are 72 characters long.
                </p>
              )}
            </div>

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
                <option value="/api/v1/test/auth">GET /api/v1/test/auth (Auth & Quota Test)</option>
                <option value="/api/v1/website">GET /api/v1/website (Bound Website Summary)</option>
                <option value="/api/v1/pages">GET /api/v1/pages (Crawled Pages List)</option>
                <option value="/api/v1/content">GET /api/v1/content (Content & Headings)</option>
                <option value="/api/v1/design">GET /api/v1/design (Design Tokens)</option>
                <option value="/api/v1/seo">GET /api/v1/seo (SEO Meta)</option>
                <option value="/api/v1/technology">GET /api/v1/technology (Tech Stack)</option>
                <option value="/api/v1/media">GET /api/v1/media (Media & Assets)</option>
                <option value="/api/v1/navigation">GET /api/v1/navigation (Navigation & Menus)</option>
                <option value="/api/v1/responsive">GET /api/v1/responsive (Responsive Breakpoints)</option>
                <option value="/api/v1/components">GET /api/v1/components (Component Inventory)</option>
                <option value="/api/v1/knowledge">GET /api/v1/knowledge (Knowledge & Facts)</option>
                <option value="/api/v1/ask">POST /api/v1/ask (AI Grounded Q&A Query)</option>
              </select>
            </div>
          </div>

          {selectedEndpoint === "/api/v1/ask" && (
            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">AI Question Payload</label>
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask anything about the website..."
                maxLength={500}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          )}

          {/* Language Code Snippets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">Generated Code Snippet</label>
              <div className="flex items-center gap-1">
                {(["curl", "js", "node", "python"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSnippetLang(lang)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                      snippetLang === lang
                        ? "bg-primary/20 text-primary font-bold border border-primary/40"
                        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <CodeBlock
              code={generateCodeSnippet(
                selectedEndpoint,
                testMethod,
                userApiKey || "TB_live_YOUR_API_KEY",
                questionInput,
                snippetLang
              )}
              language={snippetLang === "python" ? "python" : snippetLang === "curl" ? "bash" : "javascript"}
            />
          </div>

          {/* Test Execution Button */}
          <Button onClick={runPlaygroundTest} loading={testLoading} className="w-full sm:w-auto">
            <Play className="h-3.5 w-3.5 mr-1.5" />
            Send Test Request
          </Button>

          {/* Test Response Output */}
          {testResult && (
            <div className="space-y-2 pt-2 border-t border-border/80">
              <div className="flex flex-wrap items-center justify-between text-xs font-mono gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">HTTP Status:</span>
                  <Badge variant={testStatus === 200 ? "success" : "destructive"}>
                    {testStatus}
                  </Badge>
                </div>
                {testLatency !== null && (
                  <span className="text-muted-foreground">Latency: {testLatency}ms</span>
                )}
                {testQuotaRemaining !== null && (
                  <span className="text-emerald-400 font-semibold">
                    Quota Remaining: {testQuotaRemaining}
                  </span>
                )}
              </div>
              <CodeBlock code={JSON.stringify(testResult, null, 2)} language="json" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-API Key Activity & Request Logs */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              API Key Activity & Request Logs
            </CardTitle>
            <Badge variant="outline" className="font-mono text-xs text-emerald-400 border-emerald-500/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse mr-1.5" />
              Live Stream ({keyLogs.length} events)
            </Badge>
          </div>
          <CardDescription>
            Real-time stream of HTTP request status codes, latencies, and sanitized telemetry for key <code className="font-mono text-foreground">{keyRecord.keyPrefix}••••{keyRecord.keyLastFour}</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {keyLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border/80 rounded-xl flex flex-col items-center justify-center gap-2">
              <FileText className="h-6 w-6 text-muted-foreground/60" />
              <span>No requests logged yet for this API key. Send a request using the playground above or cURL to view live telemetry logs here.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="border-b border-border/60 text-muted-foreground uppercase text-[10px] tracking-wider font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Method & Endpoint</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Latency</th>
                    <th className="py-2.5 px-3">Request ID</th>
                    <th className="py-2.5 px-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {keyLogs.map((log) => (
                    <tr key={log.requestId} className="hover:bg-muted/20">
                      <td className="py-2.5 px-3 font-sans">
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              log.method === "POST"
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                            }`}
                          >
                            {log.method}
                          </span>
                          <span className="text-foreground font-semibold">{log.endpoint}</span>
                        </div>
                        {log.errorCode && (
                          <span className="text-[10px] text-red-400 font-mono block mt-0.5">
                            Error: {log.errorCode}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={log.statusCode >= 200 && log.statusCode < 300 ? "success" : "destructive"}
                          className="text-[10px]"
                        >
                          {log.statusCode} {log.statusCode >= 200 && log.statusCode < 300 ? "OK" : "ERROR"}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">{log.latencyMs}ms</td>
                      <td className="py-2.5 px-3 text-muted-foreground text-[11px]">{log.requestId}</td>
                      <td className="py-2.5 px-3 text-right text-muted-foreground font-sans text-[11px]">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Deletion Dialog */}
      <Dialog open={revokeOpen} onOpenChange={(open) => setRevokeOpen(open)}>
        <DialogHeader>
          <DialogTitle>Delete API Key</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete this API key? This action is permanent and will completely remove the key record from your database.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRevokeOpen(false)} disabled={revoking}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleRevoke} loading={revoking}>
            Confirm Deletion
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
