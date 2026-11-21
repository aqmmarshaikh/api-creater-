"use client";

import React, { useState, useEffect, useRef } from "react";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  MessageSquareText,
  Send,
  Sparkles,
  Globe,
  Bot,
  User,
  Clock,
  RotateCcw,
  Check,
  Copy,
  ShieldAlert,
  HelpCircle,
  Layers,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { useAuth } from "@/context/auth-context";
import { SnapshotDataService } from "@/services/snapshot-data.service";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  model?: string;
  latencyMs?: number;
}

export default function AiQaPage() {
  const { user } = useAuth();
  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(true);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>("");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load available website snapshots using user authentication
  useEffect(() => {
    if (!user) {
      setLoadingSnapshots(false);
      return;
    }

    setLoadingSnapshots(true);
    let isMounted = true;

    const querySnapId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("snapshotId") : null;

    // 1. Immediate fetch from API route with userId
    fetch(`/api/websites?userId=${encodeURIComponent(user.uid)}`)
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && Array.isArray(data.data)) {
          setSnapshots(data.data);
          if (data.data.length > 0) {
            const match = querySnapId && data.data.find((s: any) => s.id === querySnapId);
            setSelectedSnapshotId((prev) => prev || (match ? match.id : data.data[0].id));
          }
          setLoadingSnapshots(false);
        }
      })
      .catch((err) => {
        console.warn("[AiQaPage] Snapshot fetch notice:", err);
      });

    // 2. Real-time Firestore subscription
    const unsubscribe = SnapshotDataService.subscribeUserSnapshots(
      user.uid,
      (liveSnapshots) => {
        if (isMounted) {
          setSnapshots(liveSnapshots);
          if (liveSnapshots.length > 0) {
            const match = querySnapId && liveSnapshots.find((s: any) => s.id === querySnapId);
            setSelectedSnapshotId((prev) => prev || (match ? match.id : liveSnapshots[0].id));
          } else {
            setSelectedSnapshotId("");
          }
          setLoadingSnapshots(false);
        }
      },
      (err) => {
        console.warn("[AiQaPage] Real-time notice:", err);
        if (isMounted) setLoadingSnapshots(false);
      }
    );

    return () => {
      isMounted = false;
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [user]);

  const selectedSnapshot = snapshots.find((s) => s.id === selectedSnapshotId);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleAsk = async (questionText?: string) => {
    const q = (questionText || question).trim();
    if (!q || !selectedSnapshotId || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setLoading(true);

    try {
      const historyPayload = messages.slice(-4).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/ai/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          snapshotId: selectedSnapshotId,
          question: q,
          conversationHistory: historyPayload,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(
          data.error?.message || `AI query failed with status ${res.status}`
        );
      }

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        timestamp: Date.now(),
        model: data.model || "free/gpt-6-luna",
        latencyMs: data.latencyMs,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err.message || "Failed to get answer from AI.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearChat = () => {
    setMessages([]);
    setError(null);
  };

  const quickQuestions = [
    "What products or services are offered on this website?",
    "What are their contact details (emails, phone numbers, addresses)?",
    "Summarize what this company or organization does.",
    "List all discovered pages and their key topics.",
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <PageHeader
        title="AI Question Answers"
        description="Ask questions grounded strictly on your crawled website data using GPT-6 Luna."
        action={
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="font-mono text-xs text-primary border-primary/40 bg-primary/5 py-1 px-2.5"
            >
              model: free/gpt-6-luna
            </Badge>
            <Badge
              variant="secondary"
              className="font-mono text-xs text-muted-foreground py-1 px-2"
            >
              Zero DB Storage
            </Badge>
          </div>
        }
      />

      {/* Website Selector Card */}
      <Card className="bg-card/70 border-border/80">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1 w-full md:w-auto flex-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-primary" />
                Select Crawled Website to Query:
              </label>

              {loadingSnapshots ? (
                <div className="h-9 w-64 bg-secondary/30 rounded animate-pulse" />
              ) : snapshots.length === 0 ? (
                <div className="text-xs text-muted-foreground">
                  No crawled websites found. Crawl a website in the{" "}
                  <a
                    href="/dashboard/websites"
                    className="text-primary underline"
                  >
                    Websites
                  </a>{" "}
                  tab first!
                </div>
              ) : (
                <select
                  value={selectedSnapshotId}
                  onChange={(e) => {
                    setSelectedSnapshotId(e.target.value);
                    setMessages([]);
                  }}
                  className="w-full md:max-w-md h-9 px-3 rounded-md bg-secondary/30 border border-border/80 text-foreground text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id} className="bg-card">
                      {s.domain} — {s.title || s.url} ({s.pageCount || 1} pages)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedSnapshot && (
              <div className="flex flex-wrap items-center gap-2 self-start md:self-auto text-xs bg-secondary/20 p-2.5 rounded-lg border border-border/60">
                <span className="font-semibold text-foreground">
                  {selectedSnapshot.domain}
                </span>
                <span className="text-muted-foreground">•</span>
                <span className="text-muted-foreground">
                  {selectedSnapshot.pageCount || 1} Pages
                </span>
                {selectedSnapshot.technologies &&
                  selectedSnapshot.technologies.length > 0 && (
                    <>
                      <span className="text-muted-foreground">•</span>
                      <span className="text-primary font-mono text-[10px]">
                        {selectedSnapshot.technologies
                          .slice(0, 2)
                          .map((t) => t.name)
                          .join(", ")}
                      </span>
                    </>
                  )}
                <a
                  href={selectedSnapshot.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Suggested Starter Questions */}
      <div className="space-y-2">
        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-primary" />
          Suggested Questions for {selectedSnapshot?.domain || "this website"}:
        </span>
        <div className="flex flex-wrap gap-2">
          {quickQuestions.map((qText, idx) => (
            <button
              key={idx}
              onClick={() => handleAsk(qText)}
              disabled={loading || !selectedSnapshotId}
              className="text-xs px-3 py-1.5 rounded-md bg-secondary/40 hover:bg-secondary border border-border/70 text-foreground/90 hover:text-foreground transition-colors disabled:opacity-50 text-left flex items-center gap-1.5"
            >
              <Sparkles className="h-3 w-3 text-primary shrink-0" />
              <span>{qText}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Conversation Box */}
      <Card className="bg-card/70 border-border/80 min-h-[420px] flex flex-col justify-between shadow-sm">
        <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center">
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                <span>Website Grounded Assistant</span>
                {selectedSnapshot && (
                  <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
                    {selectedSnapshot.domain}
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="text-[11px]">
                Answers are grounded strictly on crawl data. Speculation is prohibited.
              </CardDescription>
            </div>
          </div>

          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearChat}
              className="h-7 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear Chat</span>
            </Button>
          )}
        </CardHeader>

        {/* Message Thread */}
        <CardContent className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[520px]">
          {messages.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-muted-foreground space-y-3">
              <div className="h-12 w-12 rounded-full bg-secondary/40 border border-border/80 flex items-center justify-center">
                <MessageSquareText className="h-6 w-6 text-muted-foreground" />
              </div>
              <div className="space-y-1 max-w-sm">
                <p className="font-semibold text-foreground text-sm">
                  Ready to answer questions about {selectedSnapshot?.domain || "the website"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Pick a suggested question above or type your own question below to query the crawled data.
                </p>
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={m.id}
                  className={`flex gap-3 text-xs leading-relaxed ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser && (
                    <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="h-3.5 w-3.5 text-primary" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-lg p-3.5 space-y-1.5 ${
                      isUser
                        ? "bg-primary text-primary-foreground font-medium"
                        : "bg-secondary/40 border border-border/80 text-foreground"
                    }`}
                  >
                    {!isUser && (
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground border-b border-border/40 pb-1 mb-1">
                        <span className="font-mono text-primary font-semibold">
                          {m.model || "free/gpt-6-luna"}
                        </span>
                        {m.latencyMs && (
                          <span className="font-mono">{m.latencyMs}ms</span>
                        )}
                      </div>
                    )}

                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {!isUser && (
                      <div className="flex justify-end pt-1">
                        <button
                          onClick={() => handleCopy(m.id, m.content)}
                          className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1"
                        >
                          {copiedId === m.id ? (
                            <>
                              <Check className="h-2.5 w-2.5 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-2.5 w-2.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="h-7 w-7 rounded-lg bg-secondary/80 border border-border/80 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex gap-3 text-xs leading-relaxed justify-start">
              <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                <Clock className="h-3.5 w-3.5 text-primary animate-spin" />
              </div>
              <div className="bg-secondary/40 border border-border/80 rounded-lg p-3.5 text-muted-foreground flex items-center gap-2">
                <span>GPT-6 Luna is searching crawl data and formulating answer...</span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </CardContent>

        {/* Input Bar */}
        <div className="p-3 sm:p-4 border-t border-border/50 bg-secondary/15">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                selectedSnapshot
                  ? `Ask anything about ${selectedSnapshot.domain}'s crawled content...`
                  : "Select a website to ask questions..."
              }
              disabled={loading || !selectedSnapshotId}
              maxLength={1000}
              className="text-xs h-9 bg-background/80"
            />
            <Button
              type="submit"
              size="sm"
              disabled={loading || !question.trim() || !selectedSnapshotId}
              className="h-9 px-4 text-xs flex items-center gap-1.5 shrink-0 shadow-sm"
            >
              <span>Ask AI</span>
              <Send className="h-3 w-3" />
            </Button>
          </form>
          <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-2 px-1">
            <span>
              Grounded exclusively on {selectedSnapshot?.domain || "selected"} crawl data. Zero data saved to DB.
            </span>
            <span className="font-mono">OpenAI-Compatible Chat Completions</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
