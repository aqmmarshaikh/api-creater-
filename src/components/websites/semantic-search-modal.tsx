"use client";

import React, { useState } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { SemanticSearchResponse, SemanticSearchMatch } from "@/types/embeddings";
import {
  Sparkles,
  Search,
  ExternalLink,
  Layers,
  Zap,
  Cpu,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

interface SemanticSearchModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: WebsiteSnapshotRecord | null;
}

export function SemanticSearchModal({
  open,
  onClose,
  snapshot,
}: SemanticSearchModalProps) {
  const { success, error } = useToast();
  const [queryText, setQueryText] = useState("");
  const [searching, setSearching] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [result, setResult] = useState<SemanticSearchResponse | null>(null);

  const handleSearch = async (e?: React.FormEvent, customQuery?: string) => {
    if (e) e.preventDefault();
    const queryToUse = (customQuery || queryText).trim();
    if (!queryToUse || !snapshot) return;

    if (customQuery) {
      setQueryText(customQuery);
    }

    setSearching(true);
    try {
      const res = await fetch(
        `/api/v1/snapshots/${snapshot.id}/search?query=${encodeURIComponent(queryToUse)}&top=5`
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Semantic search failed.");
      }
      setResult(data.data);
    } catch (err: any) {
      error(err.message || "Failed to search.");
    } finally {
      setSearching(false);
    }
  };

  const handleRebuildIndex = async () => {
    if (!snapshot) return;
    setIndexing(true);
    try {
      const res = await fetch(`/api/v1/snapshots/${snapshot.id}/embeddings`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Index build failed.");
      }
      success(`Vector embeddings index created! (${data.data.totalChunks} chunks embedded)`);
      if (queryText.trim()) {
        handleSearch();
      }
    } catch (err: any) {
      error(err.message || "Failed to generate embeddings.");
    } finally {
      setIndexing(false);
    }
  };

  if (!snapshot) return null;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()} className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-border bg-gradient-to-r from-background via-secondary/20 to-background">
        <DialogHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  AI Vector Embeddings & Semantic Search
                  <Badge variant="outline" className="text-[10px] border-indigo-500/30 text-indigo-400 font-mono">
                    text-embedding-004
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Natural language semantic retrieval powered by Gemini 768-D vectors on <strong>{snapshot.domain}</strong>
                </DialogDescription>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleRebuildIndex}
              disabled={indexing || searching}
              className="h-7 text-xs border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10"
            >
              <RefreshCw className={`h-3 w-3 mr-1 ${indexing ? "animate-spin" : ""}`} />
              {indexing ? "Embedding..." : "Rebuild Vectors"}
            </Button>
          </div>
        </DialogHeader>

        {/* Search Input Bar */}
        <form onSubmit={handleSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Ask anything (e.g. return policy, pricing plans, team background, API keys)..."
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              maxLength={500}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <Button type="submit" size="sm" loading={searching} className="h-9 px-4 text-xs">
            Search
          </Button>
        </form>

        {/* Quick Suggestion Pills */}
        <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px] text-muted-foreground">
          <span>Try:</span>
          {[
            "Pricing & Subscription plans",
            "Refund & cancellation terms",
            "Core features and tech stack",
            "Customer support contact",
          ].map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => handleSearch(undefined, pill)}
              className="px-2 py-0.5 rounded-md bg-secondary/50 hover:bg-secondary border border-border/50 text-foreground transition-colors"
            >
              {pill}
            </button>
          ))}
        </div>
      </div>

      {/* Content Results */}
      <div className="flex-1 overflow-y-auto p-6 space-y-3 text-xs">
        {searching ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-2 text-center">
            <Sparkles className="h-8 w-8 text-indigo-400 animate-pulse" />
            <p className="font-medium text-foreground">Computing Vector Dot Products...</p>
            <p className="text-[11px] text-muted-foreground">
              Generating query embedding with Gemini and calculating cosine similarities...
            </p>
          </div>
        ) : result ? (
          <div className="space-y-3">
            {/* Stats summary banner */}
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 bg-secondary/20 text-[11px] text-muted-foreground">
              <span>
                Found <strong>{result.matches.length}</strong> semantic matches across{" "}
                <strong>{result.totalChunksSearched}</strong> chunks
              </span>
              <span className="font-mono text-foreground flex items-center gap-1">
                <Zap className="h-3 w-3 text-amber-400" />
                {result.latencyMs}ms in-memory math
              </span>
            </div>

            {result.matches.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No matching content found above similarity threshold for &quot;{result.query}&quot;.
              </div>
            ) : (
              result.matches.map((match, idx) => (
                <div
                  key={match.chunkId || idx}
                  className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-2 hover:border-border transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-foreground text-sm flex items-center gap-2">
                        {match.pageTitle}
                        {match.sectionHeading && (
                          <span className="text-[10px] text-muted-foreground font-normal font-mono">
                            • {match.sectionHeading}
                          </span>
                        )}
                      </div>
                      <a
                        href={match.pageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-primary flex items-center hover:underline truncate max-w-md font-mono"
                      >
                        {match.pageUrl} <ExternalLink className="h-2.5 w-2.5 ml-1 inline" />
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant={match.relevance === "HIGH" ? "success" : "secondary"}
                        className="text-[10px] font-mono"
                      >
                        {match.percentage}% Match
                      </Badge>
                    </div>
                  </div>

                  <p className="text-muted-foreground leading-relaxed whitespace-pre-line bg-secondary/15 p-2.5 rounded-lg border border-border/40 font-mono text-[11px]">
                    {match.text}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="py-12 text-center text-muted-foreground space-y-2">
            <Cpu className="h-10 w-10 text-muted-foreground/60 mx-auto" />
            <h4 className="font-semibold text-foreground text-sm">Natural Language Semantic Retrieval</h4>
            <p className="text-xs max-w-sm mx-auto">
              Type any query above to test high-accuracy vector embeddings. Perfect for RAG bots, search engines, and automated Q&amp;A.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <DialogFooter className="p-4 border-t border-border/60 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          ₹0 Vector DB Cost • Direct In-Memory Cosine Dot Products.
        </span>
        <Button variant="outline" size="sm" onClick={onClose} className="h-7 text-xs">
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
