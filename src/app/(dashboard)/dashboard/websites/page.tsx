"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Globe, Plus, Sparkles, ExternalLink, Play, Layers, Palette, Type, Code, Key } from "lucide-react";
import { AnalyzeWebsiteModal } from "@/components/websites/analyze-website-modal";
import { CreateApiModal } from "@/components/apis/create-api-modal";
import { ApiKeyService } from "@/services/api-key.service";
import { SnapshotDataService } from "@/services/snapshot-data.service";
import { useAuth } from "@/context/auth-context";
import { WebsiteSnapshotRecord } from "@/types/snapshot";
import { formatRelativeTime } from "@/lib/utils/time";
import Link from "next/link";

export default function WebsitesPage() {
  const { user } = useAuth();
  const [snapshots, setSnapshots] = useState<WebsiteSnapshotRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [createApiOpen, setCreateApiOpen] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState<WebsiteSnapshotRecord | null>(null);

  const loadSnapshots = async () => {
    setLoading(true);
    try {
      const uid = user?.uid || "dev_local_user";
      const list = await SnapshotDataService.listUserSnapshots(uid);
      setSnapshots(list);
    } catch (e) {
      console.error("Failed to load snapshots:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSnapshots();
  }, [user]);

  const handleSnapshotCreated = (newSnapshot: WebsiteSnapshotRecord) => {
    setSnapshots((prev) => [newSnapshot, ...prev.filter((s) => s.id !== newSnapshot.id)]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Snapshots & Intelligence"
        description="Public website crawl snapshots, computed design tokens, semantic DOM extraction, and temporary APIs."
        action={
          <Button onClick={() => setAnalyzeOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Analyze Website
          </Button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-48 rounded-xl bg-secondary/30 animate-pulse" />
          <div className="h-48 rounded-xl bg-secondary/30 animate-pulse" />
        </div>
      ) : snapshots.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No Website Snapshots Created Yet"
          description="Enter any public website URL to crawl discoverable pages, extract computed design tokens, headings, SVGs, and automatically generate a temporary 100-request Website Intelligence API."
          action={
            <Button onClick={() => setAnalyzeOpen(true)}>
              <Sparkles className="h-4 w-4 mr-2" />
              Analyze Your First Website
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {snapshots.map((snap) => (
            <Card key={snap.id} className="bg-card/60 border-border/80 flex flex-col justify-between hover:border-border transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" />
                      {snap.domain}
                    </CardTitle>
                    <CardDescription className="text-xs line-clamp-1 mt-0.5">
                      {snap.title || snap.url}
                    </CardDescription>
                  </div>
                  <Badge variant={snap.status === "completed" ? "success" : "outline"} className="text-[10px] uppercase font-mono">
                    {snap.status}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pb-3 text-xs">
                {/* Stats row */}
                <div className="grid grid-cols-2 gap-2 bg-secondary/20 p-2.5 rounded-lg border border-border/50">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Layers className="h-3.5 w-3.5" />
                    <span>Pages: <strong className="text-foreground">{snap.pageCount}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Code className="h-3.5 w-3.5" />
                    <span>Assets: <strong className="text-foreground">{snap.assetCount || 0}</strong></span>
                  </div>
                </div>

                {/* Design Tokens & Font */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Palette className="h-3.5 w-3.5" />
                    <span>Primary Color:</span>
                    <span className="inline-flex items-center gap-1 font-mono text-foreground">
                      <span
                        className="h-3 w-3 rounded-full border border-border inline-block"
                        style={{ backgroundColor: snap.designTokens?.colors?.primary || "#000000" }}
                      />
                      {snap.designTokens?.colors?.primary || "#000000"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Type className="h-3.5 w-3.5" />
                    <span>Typography:</span>
                    <span className="text-foreground truncate max-w-[200px]">
                      {snap.designTokens?.typography?.primaryFont || "Inter"}
                    </span>
                  </div>
                </div>

                {/* Tech Badges */}
                {snap.technologies && snap.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {snap.technologies.slice(0, 4).map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 text-[10px] rounded-md bg-secondary/60 text-secondary-foreground border border-border/40 font-mono"
                      >
                        {tech.name}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>

              <CardFooter className="pt-2 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                <span>Created {formatRelativeTime(snap.createdAt)}</span>
                <div className="flex items-center gap-2">
                  <Link href="/dashboard/apis">
                    <Button variant="outline" size="sm" className="h-7 text-xs">
                      <Key className="h-3 w-3 mr-1" />
                      View APIs
                    </Button>
                  </Link>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Analyze Website Modal */}
      <AnalyzeWebsiteModal
        open={analyzeOpen}
        onClose={() => setAnalyzeOpen(false)}
        onSuccess={handleSnapshotCreated}
      />
    </div>
  );
}
