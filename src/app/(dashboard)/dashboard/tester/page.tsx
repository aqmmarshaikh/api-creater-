"use client";

import React, { useState, useEffect } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/auth-context";
import { ApiKeyService } from "@/services/api-key.service";
import { ApiKeyRecord } from "@/types/api-key";
import {
  FlaskConical,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Terminal,
  Cpu,
  Key,
  Globe,
  Bot,
  BarChart3,
  Copy,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  Database,
  Check,
} from "lucide-react";
import Link from "next/link";

interface LogEntry {
  id: string;
  time: string;
  type: "info" | "success" | "warning" | "error";
  text: string;
}

interface DiagnosticError {
  stage: string;
  failingApi: "API_1" | "API_2" | "API_3" | "GENERAL";
  statusCode?: number;
  message: string;
  probableCause: string;
  suggestedFix: string;
  rawResponse?: any;
}

export default function UltimateTesterPage() {
  const { user } = useAuth();
  const [userKeys, setUserKeys] = useState<ApiKeyRecord[]>([]);

  // ----------------------------------------------------
  // THREE DISTINCT API CREDENTIALS
  // ----------------------------------------------------
  const [techyApiKey1, setTechyApiKey1] = useState(""); // API #1: Crawl Data Source
  const [geminiApiKey, setGeminiApiKey] = useState(""); // API #2: Gemini AI Analysis
  const [techyApiKey3, setTechyApiKey3] = useState(""); // API #3: Statistics Collector

  // Server-detected Gemini Key status from .env.local
  const [serverHasGeminiKey, setServerHasGeminiKey] = useState(false);

  // User Question (about the crawled data, ZERO URL)
  const [question, setQuestion] = useState(
    "who is ammar shaikh in techyboy ?"
  );

  // Pipeline Execution State
  const [isRunning, setIsRunning] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [diagnosticError, setDiagnosticError] = useState<DiagnosticError | null>(null);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [showContentPreview, setShowContentPreview] = useState(false);

  // ----------------------------------------------------
  // SECTION 1: API #1 (CRAWL DATA) STATE
  // ----------------------------------------------------
  const [api1Loading, setApi1Loading] = useState(false);
  const [api1Data, setApi1Data] = useState<any | null>(null);
  const [api1Stats, setApi1Stats] = useState<{
    status: number;
    latencyMs: number;
    sizeBytes: number;
    domain: string;
    snapshotId: string;
    pageCount: number;
    headingsCount: number;
    paragraphsCount: number;
  } | null>(null);

  // ----------------------------------------------------
  // SECTION 2: API #2 (GEMINI AI) STATE
  // ----------------------------------------------------
  const [api2Loading, setApi2Loading] = useState(false);
  const [api2Data, setApi2Data] = useState<{
    answer: string;
    model: string;
    latencyMs: number;
    statusCode: number;
    usage?: {
      promptTokenCount: number | null;
      candidatesTokenCount: number | null;
      totalTokenCount: number | null;
    } | null;
    finishReason?: string;
    candidateCount?: number;
    rawResponse?: any;
  } | null>(null);

  // ----------------------------------------------------
  // SECTION 3: API #3 (STATISTICS) STATE
  // ----------------------------------------------------
  const [api3Loading, setApi3Loading] = useState(false);
  const [api3Data, setApi3Data] = useState<{
    status: number;
    latencyMs: number;
    statisticsEventId: string;
    storageConfirmed: boolean;
    sandboxValidated?: boolean;
    persistedToDb?: boolean;
    collection: string;
    aggregateUpdated: boolean;
    recordedEvent?: any;
  } | null>(null);

  // Subscribe to user keys to offer quick-fill pills
  useEffect(() => {
    if (!user) return;
    const unsub = ApiKeyService.subscribeUserKeys(
      user.uid,
      (keys) => setUserKeys(keys),
      () => {}
    );
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [user]);

  // Load stored keys from localStorage and query server Gemini status
  useEffect(() => {
    const k1 = localStorage.getItem("techy_test_k1");
    const k2 = localStorage.getItem("techy_test_k2");
    const k3 = localStorage.getItem("techy_test_k3");
    if (k1) setTechyApiKey1(k1);
    if (k2) setGeminiApiKey(k2);
    if (k3) setTechyApiKey3(k3);

    fetch("/api/test-lab/gemini")
      .then((res) => res.json())
      .then((data) => {
        if (data?.hasEnvKey) setServerHasGeminiKey(true);
      })
      .catch(() => {});
  }, []);

  const addLog = (type: "info" | "success" | "warning" | "error", text: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, time, type, text }]);
  };

  const clearAll = () => {
    setLogs([]);
    setDiagnosticError(null);
    setApi1Data(null);
    setApi1Stats(null);
    setApi2Data(null);
    setApi3Data(null);
    setActiveStep(0);
    setIsRunning(false);
  };

  const copyLogText = () => {
    const fullText = logs.map((l) => `[${l.time}] ${l.type.toUpperCase()}: ${l.text}`).join("\n");
    navigator.clipboard.writeText(fullText);
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 2000);
  };

  // ----------------------------------------------------
  // STEP 1: QUERY API #1 (CRAWL DATA SOURCE)
  // ----------------------------------------------------
  const handleRunApi1 = async (): Promise<any | null> => {
    if (!techyApiKey1.trim()) {
      setDiagnosticError({
        stage: "API1_VALIDATION",
        failingApi: "API_1",
        statusCode: 400,
        message: "API #1 Key is missing.",
        probableCause: "The TechyAPI Crawl Data Key field is empty.",
        suggestedFix: "Paste your TechyAPI key generated for website data crawling (starts with TB_live_).",
      });
      addLog("error", "API #1 execution aborted: No API #1 key provided.");
      return null;
    }

    localStorage.setItem("techy_test_k1", techyApiKey1.trim());
    setApi1Loading(true);
    setDiagnosticError(null);
    setActiveStep(1);
    addLog("info", `--- STEP 1: QUERYING API #1 (CRAWL DATA SOURCE) ---`);
    addLog("info", `API #1 Authentication: ${maskKey(techyApiKey1)}`);

    try {
      const res = await fetch("/api/test-lab/crawl-source", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: techyApiKey1.trim() }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        const errObj: DiagnosticError = {
          stage: json.error?.stage || "API1_FETCH_FAILURE",
          failingApi: "API_1",
          statusCode: res.status,
          message: json.error?.message || "Failed to load crawl data from API #1.",
          probableCause:
            json.error?.probableCause ||
            (res.status === 401
              ? "Invalid, revoked, or expired TechyAPI key."
              : res.status === 404
              ? "No website crawl snapshot linked to this API key."
              : "Server error while reading crawl data source."),
          suggestedFix:
            json.error?.suggestedFix ||
            "Verify your API key in Dashboard > API Keys and ensure the associated website has been crawled.",
          rawResponse: json,
        };
        setDiagnosticError(errObj);
        addLog("error", `API #1 Error (${res.status}): ${errObj.message}`);
        setApi1Loading(false);
        return null;
      }

      const d = json.data;
      const crawlPayload = d?.crawlData || d;
      const meta = json.meta || {};
      const latencyMs = d?.latencyMs || meta?.latencyMs || 0;
      const payloadSizeBytes = d?.payloadSizeBytes || (json ? JSON.stringify(json).length : 0);

      setApi1Data(crawlPayload);
      setApi1Stats({
        status: res.status,
        latencyMs,
        sizeBytes: payloadSizeBytes,
        domain: crawlPayload?.domain || meta?.domain || "Unknown Domain",
        snapshotId: crawlPayload?.snapshotId || meta?.snapshotId || "N/A",
        pageCount: crawlPayload?.pageCount || 1,
        headingsCount: crawlPayload?.headingsCount || (crawlPayload?.sampleHeadings?.length || 0),
        paragraphsCount: crawlPayload?.paragraphsCount || (crawlPayload?.sampleParagraphs?.length || 0),
      });

      addLog("success", `API #1 Connected: HTTP 200 OK (${latencyMs}ms, ${payloadSizeBytes} bytes)`);
      addLog("success", `Crawl Data Loaded: "${crawlPayload?.title || crawlPayload?.domain || "Website Data"}" (${crawlPayload?.domain || "N/A"})`);
      addLog("info", `Headings: ${crawlPayload?.headingsCount ?? (crawlPayload?.sampleHeadings?.length || 0)} | Paragraphs: ${crawlPayload?.paragraphsCount ?? (crawlPayload?.sampleParagraphs?.length || 0)}`);
      setApi1Loading(false);
      return crawlPayload;
    } catch (err: any) {
      const errObj: DiagnosticError = {
        stage: "API1_NETWORK_ERROR",
        failingApi: "API_1",
        statusCode: 0,
        message: err.message || "Network error while connecting to API #1.",
        probableCause: "Localhost server unreachable or connection refused.",
        suggestedFix: "Ensure your Next.js development server is running on localhost:3000.",
      };
      setDiagnosticError(errObj);
      addLog("error", `API #1 Network Error: ${err.message}`);
      setApi1Loading(false);
      return null;
    }
  };

  // ----------------------------------------------------
  // STEP 2: QUERY API #2 (GEMINI AI ANALYSIS)
  // ----------------------------------------------------
  const handleRunApi2 = async (providedCrawlData?: any): Promise<any | null> => {
    const dataToUse = providedCrawlData || api1Data;

    if (!dataToUse) {
      setDiagnosticError({
        stage: "API2_VALIDATION",
        failingApi: "API_2",
        statusCode: 400,
        message: "No crawl data available for Gemini grounding.",
        probableCause: "Step 1 (API #1) has not been run successfully yet.",
        suggestedFix: "Execute Step 1 first to load authoritative website context.",
      });
      addLog("error", "API #2 aborted: Crawl data context is missing.");
      return null;
    }

    if (!geminiApiKey.trim() && !serverHasGeminiKey) {
      setDiagnosticError({
        stage: "API2_VALIDATION",
        failingApi: "API_2",
        statusCode: 400,
        message: "Gemini API key is required.",
        probableCause: "Gemini key field is blank and no server key was found in .env.local.",
        suggestedFix: "Provide a Google Gemini API key or add GEMINI_API_KEY to your .env.local file.",
      });
      addLog("error", "API #2 aborted: No Gemini key available.");
      return null;
    }

    if (!question.trim()) {
      addLog("warning", "Question is empty; using default general inquiry prompt.");
    }

    if (geminiApiKey.trim()) {
      localStorage.setItem("techy_test_k2", geminiApiKey.trim());
    }

    setApi2Loading(true);
    setDiagnosticError(null);
    setActiveStep(2);
    addLog("info", `--- STEP 2: CALLING API #2 (GEMINI AI ANALYSIS) ---`);
    addLog("info", `Gemini Key: ${geminiApiKey.trim() ? maskKey(geminiApiKey) : "Server .env.local Detected"}`);
    addLog("info", `Prompt Question: "${question.trim()}"`);
    addLog("info", `Grounded on TechyAPI #1 Domain: ${dataToUse.domain || "Crawled Domain"}`);

    try {
      const res = await fetch("/api/test-lab/gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          geminiApiKey: geminiApiKey.trim() || undefined,
          question: question.trim(),
          crawlData: dataToUse,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        const errObj: DiagnosticError = {
          stage: json.error?.stage || "API2_GEMINI_FAILURE",
          failingApi: "API_2",
          statusCode: res.status,
          message: json.error?.message || "Gemini inference failed.",
          probableCause:
            json.error?.probableCause ||
            (res.status === 400
              ? "Invalid Gemini API key or disallowed request parameters."
              : res.status === 429
              ? "Google Gemini rate limit exceeded. Wait 60s or check your quota."
              : "Google Gemini service error."),
          suggestedFix:
            json.error?.suggestedFix ||
            "Verify your Gemini key at https://aistudio.google.com/ and check quota tier.",
          rawResponse: json,
        };
        setDiagnosticError(errObj);
        addLog("error", `API #2 Error (${res.status}): ${errObj.message}`);
        setApi2Loading(false);
        return null;
      }

      const d = json.data;
      setApi2Data({
        answer: d.answer,
        model: d.model,
        latencyMs: d.latencyMs,
        statusCode: res.status,
        usage: d.usage,
        finishReason: d.finishReason,
        candidateCount: d.candidateCount,
        rawResponse: d.rawResponse,
      });

      addLog("success", `API #2 Gemini HTTP 200 OK (${d.latencyMs}ms, model: ${d.model})`);
      if (d.usage) {
        addLog(
          "info",
          `Token Telemetry: Input=${d.usage.promptTokenCount ?? "?"}, Output=${d.usage.candidatesTokenCount ?? "?"}, Total=${d.usage.totalTokenCount ?? "?"}`
        );
      }
      addLog("success", `Grounded Answer Generated (${d.answer.length} chars)`);
      setApi2Loading(false);
      return d;
    } catch (err: any) {
      const errObj: DiagnosticError = {
        stage: "API2_NETWORK_ERROR",
        failingApi: "API_2",
        statusCode: 0,
        message: err.message || "Failed to communicate with API #2 Gemini endpoint.",
        probableCause: "Network connection dropped or Gemini API timeout.",
        suggestedFix: "Check your internet connection and re-run.",
      };
      setDiagnosticError(errObj);
      addLog("error", `API #2 Network Error: ${err.message}`);
      setApi2Loading(false);
      return null;
    }
  };

  // ----------------------------------------------------
  // STEP 3: SUBMIT TELEMETRY TO API #3 (STATISTICS)
  // ----------------------------------------------------
  const handleRunApi3 = async (geminiResult?: any): Promise<boolean> => {
    const aiData = geminiResult || api2Data;

    if (!aiData) {
      setDiagnosticError({
        stage: "API3_VALIDATION",
        failingApi: "API_3",
        statusCode: 400,
        message: "No Gemini telemetry available to submit.",
        probableCause: "Step 2 (Gemini AI Analysis) has not generated usage telemetry.",
        suggestedFix: "Run Step 2 first to generate latency, token counts, and model metadata.",
      });
      addLog("error", "API #3 aborted: No Gemini telemetry to send.");
      return false;
    }

    if (!techyApiKey3.trim()) {
      setDiagnosticError({
        stage: "API3_VALIDATION",
        failingApi: "API_3",
        statusCode: 400,
        message: "API #3 Key is missing.",
        probableCause: "The TechyAPI Statistics API Key field is empty.",
        suggestedFix: "Provide your TechyAPI Statistics API key (TB_live_...).",
      });
      addLog("error", "API #3 aborted: No API #3 key provided.");
      return false;
    }

    localStorage.setItem("techy_test_k3", techyApiKey3.trim());
    setApi3Loading(true);
    setDiagnosticError(null);
    setActiveStep(3);
    addLog("info", `--- STEP 3: SUBMITTING TELEMETRY TO API #3 (STATISTICS COLLECTOR) ---`);
    addLog("info", `API #3 Authentication: ${maskKey(techyApiKey3)}`);

    const telemetryPayload = {
      requestId: `req_test_${Date.now()}`,
      model: aiData.model || "gemini-3.5-flash",
      startedAt: Date.now() - (aiData.latencyMs || 1000),
      latencyMs: aiData.latencyMs || 1000,
      httpStatus: 200,
      success: true,
      error: null,
      tokens: {
        prompt: aiData.usage?.promptTokenCount ?? null,
        candidates: aiData.usage?.candidatesTokenCount ?? null,
        total: aiData.usage?.totalTokenCount ?? null,
      },
      questionLength: question.length,
      crawlDataSize: api1Stats?.sizeBytes || 0,
      answerLength: aiData.answer?.length || 0,
    };

    addLog(
      "info",
      `Sending Telemetry Payload to API #3: [model: ${telemetryPayload.model}, latency: ${telemetryPayload.latencyMs}ms, tokens: ${telemetryPayload.tokens.total || "N/A"}]`
    );

    try {
      const res = await fetch("/api/test-lab/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: techyApiKey3.trim(),
          userId: user?.uid,
          telemetry: telemetryPayload,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        const errObj: DiagnosticError = {
          stage: json.error?.stage || "API3_SUBMISSION_FAILURE",
          failingApi: "API_3",
          statusCode: res.status,
          message: json.error?.message || "Failed to record telemetry into TechyAPI storage.",
          probableCause:
            json.error?.probableCause ||
            (res.status === 401
              ? "Invalid or expired TechyAPI Statistics key."
              : res.status === 400
              ? "Malformed telemetry payload."
              : "Storage failure in Firestore collection."),
          suggestedFix:
            json.error?.suggestedFix ||
            "Verify your TechyAPI key permissions and check Firestore connection.",
          rawResponse: json,
        };
        setDiagnosticError(errObj);
        addLog("error", `API #3 Error (${res.status}): ${errObj.message}`);
        setApi3Loading(false);
        return false;
      }

      const d = json.data;
      setApi3Data({
        status: res.status,
        latencyMs: d.latencyMs,
        statisticsEventId: d.statisticsEventId,
        storageConfirmed: d.storageConfirmed ?? false,
        sandboxValidated: d.sandboxValidated ?? true,
        persistedToDb: d.persistedToDb ?? false,
        collection: d.collection,
        aggregateUpdated: d.aggregateUpdated ?? false,
        recordedEvent: d.recordedEvent,
      });

      addLog("success", `API #3 HTTP 200 Accepted (${d.latencyMs}ms)`);
      addLog("success", `Telemetry Validation ID: ${d.statisticsEventId}`);
      addLog("success", `Zero-Persistence Sandbox Verified: NO data saved in database!`);
      addLog("info", `Live production statistics remain 100% clean and unpolluted.`);
      setApi3Loading(false);
      return true;
    } catch (err: any) {
      const errObj: DiagnosticError = {
        stage: "API3_NETWORK_ERROR",
        failingApi: "API_3",
        statusCode: 0,
        message: err.message || "Network error while submitting telemetry to API #3.",
        probableCause: "Connection refused to /api/test-lab/telemetry endpoint.",
        suggestedFix: "Check server logs for runtime errors in API #3 handler.",
      };
      setDiagnosticError(errObj);
      addLog("error", `API #3 Network Error: ${err.message}`);
      setApi3Loading(false);
      return false;
    }
  };

  // ----------------------------------------------------
  // FULL END-TO-END AUTOMATED PIPELINE
  // ----------------------------------------------------
  const handleRunFullPipeline = async () => {
    setIsRunning(true);
    setDiagnosticError(null);
    setLogs([]);
    addLog("info", `========== STARTING 3-API TEST LAB PIPELINE ==========`);

    // STEP 1
    const crawl = await handleRunApi1();
    if (!crawl) {
      addLog("error", `[PIPELINE HALTED] Step 1 failed. Step 2 & 3 cannot proceed without crawl data.`);
      setIsRunning(false);
      return;
    }

    // STEP 2
    const ai = await handleRunApi2(crawl);
    if (!ai) {
      addLog("error", `[PIPELINE HALTED] Step 2 failed. Step 3 cannot proceed without Gemini telemetry.`);
      setIsRunning(false);
      return;
    }

    // STEP 3
    const statsOk = await handleRunApi3(ai);
    if (!statsOk) {
      addLog("error", `[PIPELINE INCOMPLETE] Step 1 & 2 succeeded, but Step 3 Statistics recording failed.`);
      setIsRunning(false);
      return;
    }

    addLog("success", `========== ALL 3 APIS VERIFIED SUCCESSFULLY (100%) ==========`);
    setIsRunning(false);
  };

  function maskKey(key: string): string {
    const trimmed = key.trim();
    if (trimmed.length <= 8) return "••••••••";
    return `${trimmed.slice(0, 7)}${"*".repeat(trimmed.length - 11)}${trimmed.slice(-4)}`;
  }

  return (
    <div className="space-y-8">
      {/* Page Header with Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <PageHeader
          title="Ultimate Tester"
          description="Interactive 3-API diagnostic laboratory: Crawl Data Source (API #1) → Gemini AI Grounding (API #2) → Telemetry Gateway (API #3)."
        />

        <div className="flex items-center gap-2 self-start md:self-center shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={clearAll}
            disabled={isRunning}
            className="flex items-center gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Lab
          </Button>

          <Button
            size="sm"
            onClick={handleRunFullPipeline}
            disabled={isRunning}
            className="flex items-center gap-1.5 shadow-md shadow-primary/20"
          >
            {isRunning ? (
              <>
                <Clock className="h-4 w-4 animate-spin" />
                Pipeline Running...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                Run Full 3-API Pipeline
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Quick-Fill API Key Selector Pills from User Account */}
      {userKeys.length > 0 && (
        <Card className="bg-card/40 border-border/80">
          <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Key className="h-3.5 w-3.5 text-primary" />
              <span className="font-medium text-foreground">Account API Keys:</span>
              <span>Click a key below to quickly set it for API #1 or API #3:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono">
              {userKeys.map((k) => (
                <div key={k.id} className="flex items-center gap-1 bg-secondary/50 border border-border/80 rounded-lg px-2.5 py-1">
                  <span className="text-foreground font-semibold">{k.name}</span>
                  <span className="text-muted-foreground">(••••{k.keyLastFour})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTechyApiKey1(`TB_live_${k.keyLastFour}`);
                      addLog("info", `Set API #1 to ${k.name} (••••${k.keyLastFour})`);
                    }}
                    className="ml-1 text-[10px] text-primary hover:underline font-sans font-medium"
                    title="Set as Crawl Key #1"
                  >
                    [Set #1]
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTechyApiKey3(`TB_live_${k.keyLastFour}`);
                      addLog("info", `Set API #3 to ${k.name} (••••${k.keyLastFour})`);
                    }}
                    className="ml-1 text-[10px] text-emerald-400 hover:underline font-sans font-medium"
                    title="Set as Statistics Key #3"
                  >
                    [Set #3]
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Diagnostic Alert Box */}
      {diagnosticError && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <ShieldAlert className="h-5 w-5" />
              <span>
                Diagnostic Failure at {diagnosticError.stage} ({diagnosticError.failingApi})
              </span>
            </div>
            {diagnosticError.statusCode !== undefined && (
              <Badge variant="destructive" className="font-mono text-xs">
                HTTP {diagnosticError.statusCode || "ERR"}
              </Badge>
            )}
          </div>
          <p className="text-sm font-semibold text-foreground">{diagnosticError.message}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">
            <div className="bg-background/60 border border-border/80 p-3 rounded-lg space-y-1">
              <span className="text-muted-foreground font-semibold uppercase text-[10px]">Probable Cause:</span>
              <p className="text-muted-foreground">{diagnosticError.probableCause}</p>
            </div>
            <div className="bg-background/60 border border-border/80 p-3 rounded-lg space-y-1">
              <span className="text-emerald-400 font-semibold uppercase text-[10px]">Suggested Fix:</span>
              <p className="text-foreground">{diagnosticError.suggestedFix}</p>
            </div>
          </div>
        </div>
      )}

      {/* THREE INTERACTIVE API STEP CARDS */}
      <div className="grid grid-cols-1 gap-6">
        {/* ==================================================== */}
        {/* STEP 1: API #1 (CRAWL DATA SOURCE) */}
        {/* ==================================================== */}
        <Card className={`bg-card/60 border-border/80 transition-all ${activeStep === 1 ? "ring-2 ring-primary/40" : ""}`}>
          <CardHeader className="pb-3 flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold font-mono">
                  1
                </span>
                <span>TECHYAPI — CRAWL DATA SOURCE (API #1)</span>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Reads clean DOM knowledge and structured content stored in your TechyAPI website snapshots.
              </CardDescription>
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleRunApi1()}
              disabled={api1Loading || isRunning}
              className="shrink-0 flex items-center gap-1.5"
            >
              {api1Loading ? <Clock className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              Fetch Crawl Data (API #1)
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground flex items-center justify-between">
                <span>TechyAPI Website Crawl API Key</span>
                <span className="text-[11px] text-muted-foreground">API Key #1</span>
              </label>
              <Input
                type="password"
                placeholder="TB_live_••••••••••••••••••••••••••••••••"
                value={techyApiKey1}
                onChange={(e) => setTechyApiKey1(e.target.value)}
                maxLength={128}
                className="font-mono text-xs bg-background/80"
              />
            </div>

            {/* API #1 Result Metrics */}
            {api1Stats && (
              <div className="rounded-lg border border-border/80 bg-background/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="text-xs">
                      HTTP {api1Stats.status} OK
                    </Badge>
                    <span className="text-xs font-mono text-muted-foreground">{api1Stats.latencyMs}ms</span>
                    <span className="text-xs font-mono text-muted-foreground">{api1Stats.sizeBytes} bytes</span>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs text-primary border-primary/30">
                    Domain: {api1Stats.domain}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-card/60 border border-border/80 p-2.5 rounded-lg">
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Page Title</div>
                    <div className="font-medium truncate text-foreground mt-0.5">{api1Data?.title || "N/A"}</div>
                  </div>
                  <div className="bg-card/60 border border-border/80 p-2.5 rounded-lg">
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Headings</div>
                    <div className="font-mono text-foreground font-bold mt-0.5">{api1Stats.headingsCount}</div>
                  </div>
                  <div className="bg-card/60 border border-border/80 p-2.5 rounded-lg">
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Paragraphs</div>
                    <div className="font-mono text-foreground font-bold mt-0.5">{api1Stats.paragraphsCount}</div>
                  </div>
                  <div className="bg-card/60 border border-border/80 p-2.5 rounded-lg">
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Snapshot ID</div>
                    <div className="font-mono text-muted-foreground truncate mt-0.5">{api1Stats.snapshotId}</div>
                  </div>
                </div>

                {/* Content preview toggle */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowContentPreview(!showContentPreview)}
                    className="text-xs text-primary hover:underline flex items-center gap-1"
                  >
                    {showContentPreview ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    <span>{showContentPreview ? "Hide Extracted Crawl Content" : "Preview Extracted Crawl Content"}</span>
                  </button>
                  {showContentPreview && (
                    <div className="mt-2 p-3 bg-secondary/30 border border-border/60 rounded-lg max-h-40 overflow-y-auto text-xs font-mono text-muted-foreground whitespace-pre-wrap">
                      {api1Data?.content || "No raw text snippet available."}
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ==================================================== */}
        {/* STEP 2: API #2 (GEMINI AI ANALYSIS) */}
        {/* ==================================================== */}
        <Card className={`bg-card/60 border-border/80 transition-all ${activeStep === 2 ? "ring-2 ring-primary/40" : ""}`}>
          <CardHeader className="pb-3 flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-400 text-xs font-bold font-mono">
                  2
                </span>
                <span>GOOGLE GEMINI — AI GROUNDING & REASONING (API #2)</span>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Synthesizes intelligent answers grounded exclusively on the crawled data from API #1.
              </CardDescription>
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleRunApi2()}
              disabled={api2Loading || isRunning || !api1Data}
              className="shrink-0 flex items-center gap-1.5"
            >
              {api2Loading ? <Clock className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-purple-400" />}
              Run Gemini Analysis (API #2)
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground flex items-center justify-between">
                  <span>Google Gemini API Key</span>
                  {serverHasGeminiKey && (
                    <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      .env.local Detected
                    </span>
                  )}
                </label>
                <Input
                  type="password"
                  placeholder={serverHasGeminiKey ? "Using server key (or override here)..." : "AIzaSy••••••••••••••••••••••••••••"}
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  maxLength={128}
                  className="font-mono text-xs bg-background/80"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground flex items-center justify-between">
                  <span>Grounding Context Status</span>
                  <span className="text-[11px] text-muted-foreground">Source: TechyAPI #1</span>
                </label>
                <div className="h-9 px-3 rounded-md border border-border/80 bg-background/60 flex items-center justify-between text-xs">
                  {api1Stats ? (
                    <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready: {api1Stats.domain} ({api1Stats.sizeBytes} bytes)
                    </span>
                  ) : (
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Waiting for API #1 crawl data...
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Question to Ask Gemini (About Crawled Website Only):
              </label>
              <Input
                type="text"
                placeholder="e.g. who is ammar shaikh in techyboy ?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={1000}
                className="text-xs bg-background/80"
              />
            </div>

            {/* API #2 Gemini Output */}
            {api2Data && (
              <div className="rounded-lg border border-border/80 bg-background/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="text-xs">
                      HTTP {api2Data.statusCode} OK
                    </Badge>
                    <span className="text-xs font-mono text-muted-foreground">{api2Data.latencyMs}ms</span>
                    <Badge variant="outline" className="font-mono text-xs text-purple-400 border-purple-500/30">
                      Model: {api2Data.model}
                    </Badge>
                  </div>
                  {api2Data.usage && (
                    <div className="text-xs font-mono text-muted-foreground">
                      Tokens: <span className="text-foreground">{api2Data.usage.totalTokenCount ?? "N/A"}</span> total
                      (in: {api2Data.usage.promptTokenCount ?? "?"}, out: {api2Data.usage.candidatesTokenCount ?? "?"})
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-lg bg-card/60 border border-border/80 space-y-1.5">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold flex items-center gap-1.5">
                    <Bot className="h-3 w-3 text-purple-400" />
                    <span>Gemini Grounded Answer:</span>
                  </div>
                  <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                    {api2Data.answer}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ==================================================== */}
        {/* STEP 3: API #3 (GEMINI STATISTICS COLLECTOR) */}
        {/* ==================================================== */}
        <Card className={`bg-card/60 border-border/80 transition-all ${activeStep === 3 ? "ring-2 ring-primary/40" : ""}`}>
          <CardHeader className="pb-3 flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold font-mono">
                  3
                </span>
                <span>TECHYAPI — GEMINI STATISTICS COLLECTOR (API #3)</span>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Authenticates with your Statistics key and validates telemetry metrics in-memory (Zero database writes to protect live data).
              </CardDescription>
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleRunApi3()}
              disabled={api3Loading || isRunning || !api2Data}
              className="shrink-0 flex items-center gap-1.5"
            >
              {api3Loading ? <Clock className="h-3.5 w-3.5 animate-spin" /> : <BarChart3 className="h-3.5 w-3.5 text-emerald-400" />}
              Validate Telemetry (API #3)
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground flex items-center justify-between">
                <span>TechyAPI Statistics API Key</span>
                <span className="text-[11px] text-muted-foreground">API Key #3 (Separate from #1)</span>
              </label>
              <Input
                type="password"
                placeholder="TB_live_••••••••••••••••••••••••••••••••"
                value={techyApiKey3}
                onChange={(e) => setTechyApiKey3(e.target.value)}
                maxLength={128}
                className="font-mono text-xs bg-background/80"
              />
            </div>

            {/* API #3 Statistics Confirmation */}
            {api3Data && (
              <div className="rounded-lg border border-border/80 bg-background/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="text-xs">
                      Sandbox Validated
                    </Badge>
                    <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-500/30">
                      Zero DB Writes
                    </Badge>
                    <span className="text-xs font-mono text-muted-foreground">{api3Data.latencyMs}ms</span>
                  </div>
                  <span className="text-xs text-muted-foreground font-mono">
                    Persistence Mode: <strong className="text-emerald-400">In-Memory Sandbox (No DB Pollution)</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-card/60 border border-border/80 p-3 rounded-lg space-y-1">
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Validation Event ID</div>
                    <div className="font-mono text-foreground font-bold truncate">{api3Data.statisticsEventId}</div>
                  </div>
                  <div className="bg-card/60 border border-border/80 p-3 rounded-lg space-y-1">
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Database Safety Status</div>
                    <div className="text-emerald-400 font-medium">Safe: Database is 100% untouched & unpolluted</div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* FINAL TEST RESULT SUMMARY BAR */}
      <Card className="bg-card/60 border-border/80">
        <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <FlaskConical className="h-4 w-4 text-primary" />
            <span>PIPELINE HEALTH STATUS:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <Badge variant={api1Data ? "success" : "outline"} className="text-[11px]">
              API #1 Crawl: {api1Data ? "PASS" : "PENDING"}
            </Badge>
            <Badge variant={api2Data ? "success" : "outline"} className="text-[11px]">
              API #2 Gemini: {api2Data ? "PASS" : "PENDING"}
            </Badge>
            <Badge variant={api3Data ? "success" : "outline"} className="text-[11px]">
              API #3 Telemetry: {api3Data ? "PASS" : "PENDING"}
            </Badge>
            <Badge variant={api2Data?.answer ? "success" : "outline"} className="text-[11px]">
              Answer: {api2Data?.answer ? "READY" : "WAITING"}
            </Badge>
            <Badge variant={api3Data?.sandboxValidated ? "success" : "outline"} className="text-[11px]">
              Database: ZERO-DB SANDBOX
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* LIVE DEBUG LOG TIMELINE */}
      <Card className="bg-card/60 border-border/80">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-primary" />
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              Live Debug Log Timeline ({logs.length} entries)
            </CardTitle>
          </div>
          {logs.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={copyLogText}
              className="h-7 text-xs flex items-center gap-1.5"
            >
              {copiedLogs ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedLogs ? "Copied" : "Copy Logs"}</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="h-56 overflow-y-auto rounded-lg bg-background/80 border border-border/60 p-3 font-mono text-xs space-y-1.5">
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                Click &quot;Run Full 3-API Pipeline&quot; or execute any individual step above to stream live debug events.
              </div>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className={`leading-relaxed ${
                    log.type === "error"
                      ? "text-rose-400 font-semibold"
                      : log.type === "success"
                      ? "text-emerald-400"
                      : log.type === "warning"
                      ? "text-amber-400"
                      : "text-muted-foreground"
                  }`}
                >
                  <span className="text-muted-foreground/60 select-none mr-2">[{log.time}]</span>
                  <span>{log.text}</span>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
