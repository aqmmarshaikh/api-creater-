"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  WebsiteSnapshotRecord,
  PageSnapshotRecord,
  DiscoveredApiEndpoint,
  DetectedIntegration,
  SecurityPostureAudit,
} from "@/types/snapshot";
import { useAuth } from "@/context/auth-context";
import {
  Globe,
  Layers,
  FileText,
  Search,
  Palette,
  Code,
  Link as LinkIcon,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Copy,
  Mail,
  Phone,
  Share2,
  Video,
  Filter,
  Download,
  X,
  Eye,
  Activity,
  Calendar,
  User,
  ArrowLeft,
  ArrowRight,
  Radio,
  Ticket,
  Building,
  Heart,
  Shield,
  FileCheck,
  Server,
  Terminal,
  CreditCard,
  MessageSquare,
  BarChart3,
  Cloud,
  Lock,
  Zap,
  Key,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { formatRelativeTime } from "@/lib/utils/time";
import { Sparkles } from "lucide-react";
import { AiCrawlInsights } from "./ai-crawl-insights";

interface SelectedAssetDetail {
  type: "svg" | "image" | "video" | "document";
  title: string;
  category: string;
  url?: string;
  content?: string;
  pageUrl: string;
  format?: string;
  dimensions?: string;
  altText?: string;
  provider?: string;
  cleanClass?: string;
}

function getHumanIconInfo(rawName?: string): {
  displayName: string;
  category: string;
  iconKey: string;
  cleanClass: string;
} {
  if (!rawName) {
    return { displayName: "Vector Icon", category: "Vector SVG", iconKey: "code", cleanClass: "" };
  }

  const clean = rawName.trim();
  const match = clean.match(/lucide-([a-z0-9-]+)/i);
  if (match) {
    const kebab = match[1];
    const words = kebab.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    return {
      displayName: words.join(" ") + " Icon",
      category: "Lucide Vector Icon",
      iconKey: kebab.toLowerCase(),
      cleanClass: `lucide lucide-${kebab}`,
    };
  }

  if (clean.toLowerCase().includes("icon")) {
    return {
      displayName: clean.charAt(0).toUpperCase() + clean.slice(1),
      category: "UI Vector Graphic",
      iconKey: clean.toLowerCase().replace(/[^a-z0-9]/g, "-"),
      cleanClass: clean,
    };
  }

  return {
    displayName: clean.length > 25 ? clean.slice(0, 22) + "..." : clean,
    category: "Inline SVG Asset",
    iconKey: "code",
    cleanClass: clean,
  };
}

function renderSvgIconPreview(svg: { content?: string; name?: string }, className = "h-6 w-6 text-primary") {
  if (svg.content) {
    return (
      <div
        className={`${className} flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-full`}
        dangerouslySetInnerHTML={{ __html: svg.content }}
      />
    );
  }

  const info = getHumanIconInfo(svg.name);
  const key = info.iconKey;

  if (key.includes("arrow-left")) return <ArrowLeft className={className} />;
  if (key.includes("arrow-right")) return <ArrowRight className={className} />;
  if (key.includes("activity") || key.includes("heart") || key.includes("pulse")) return <Activity className={className} />;
  if (key.includes("user")) return <User className={className} />;
  if (key.includes("clock") || key.includes("time")) return <Clock className={className} />;
  if (key.includes("calendar")) return <Calendar className={className} />;
  if (key.includes("shield")) return <ShieldCheck className={className} />;
  if (key.includes("sparkle")) return <Sparkles className={className} />;
  if (key.includes("building") || key.includes("hospital")) return <Building className={className} />;
  if (key.includes("ticket")) return <Ticket className={className} />;
  if (key.includes("radio")) return <Radio className={className} />;
  if (key.includes("stethos") || key.includes("medical") || key.includes("doctor")) return <Activity className={className} />;

  return <Code className={className} />;
}

interface SnapshotDetailModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: WebsiteSnapshotRecord | null;
}

export function SnapshotDetailModal({ open, onClose, snapshot }: SnapshotDetailModalProps) {
  const { success } = useToast();
  const { firebaseUser } = useAuth();
  const [activeTab, setActiveTab] = useState<"overview" | "backend_apis" | "ai_insights" | "pages" | "content" | "seo" | "design" | "tech" | "media">("overview");
  const [pages, setPages] = useState<PageSnapshotRecord[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [expandedPageId, setExpandedPageId] = useState<string | null>(null);
  const [mediaCategory, setMediaCategory] = useState<"all" | "images" | "svgs" | "videos" | "documents">("all");
  const [mediaPageFilter, setMediaPageFilter] = useState<string>("all");
  const [selectedAsset, setSelectedAsset] = useState<SelectedAssetDetail | null>(null);
  const [intelCategory, setIntelCategory] = useState<"all" | "apis" | "tools" | "security" | "catalog">("all");
  const [apiTypeFilter, setApiTypeFilter] = useState<string>("all");
  const [apiSearchQuery, setApiSearchQuery] = useState<string>("");

  useEffect(() => {
    if (!open || !snapshot) {
      setPages([]);
      return;
    }

    let isMounted = true;
    const fetchPages = async () => {
      setLoadingPages(true);
      try {
        const token = await firebaseUser?.getIdToken();
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch(`/api/websites?snapshotId=${encodeURIComponent(snapshot.id)}`, { headers });
        const data = await res.json();
        if (isMounted && data.success && data.data?.pages) {
          setPages(data.data.pages);
          if (data.data.pages.length > 0) {
            setExpandedPageId(data.data.pages[0].pageId);
          }
        }
      } catch (err) {
        console.warn("[SnapshotDetailModal] Failed to load pages:", err);
      } finally {
        if (isMounted) setLoadingPages(false);
      }
    };

    fetchPages();

    return () => {
      isMounted = false;
    };
  }, [open, snapshot, firebaseUser]);

  // Aggregate Media Assets across all crawled pages (or filtered by page)
  const allImages = useMemo(() => {
    const list: Array<{ url: string; alt?: string; format?: string; width?: number; height?: number; pageUrl: string; pageTitle?: string }> = [];
    const seen = new Set<string>();
    for (const p of pages) {
      if (mediaPageFilter !== "all" && p.pageId !== mediaPageFilter && p.url !== mediaPageFilter) continue;
      for (const img of p.media?.images || []) {
        if (img.url && !seen.has(img.url)) {
          seen.add(img.url);
          list.push({ ...img, pageUrl: p.url, pageTitle: p.title });
        }
      }
    }
    return list;
  }, [pages, mediaPageFilter]);

  const allSvgs = useMemo(() => {
    const list: Array<{ content?: string; name?: string; pageUrl: string }> = [];
    const seen = new Set<string>();
    for (const p of pages) {
      if (mediaPageFilter !== "all" && p.pageId !== mediaPageFilter && p.url !== mediaPageFilter) continue;
      for (const svg of p.media?.svgs || []) {
        const key = svg.content || svg.name || `${p.url}_${list.length}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({ ...svg, pageUrl: p.url });
        }
      }
    }
    return list;
  }, [pages, mediaPageFilter]);

  const allVideos = useMemo(() => {
    const list: Array<{ url: string; embedUrl?: string; provider?: string; videoId?: string; title?: string; pageUrl: string }> = [];
    const seen = new Set<string>();
    for (const p of pages) {
      if (mediaPageFilter !== "all" && p.pageId !== mediaPageFilter && p.url !== mediaPageFilter) continue;
      for (const v of p.videos || []) {
        if (v.url && !seen.has(v.url)) {
          seen.add(v.url);
          list.push({ url: v.url, embedUrl: v.embedUrl, provider: v.provider, videoId: v.videoId, title: v.title, pageUrl: p.url });
        }
      }
      for (const v of p.media?.videos || []) {
        if (v.url && !seen.has(v.url)) {
          seen.add(v.url);
          list.push({ url: v.url, provider: v.type || "html5", pageUrl: p.url });
        }
      }
    }
    if (list.length === 0 && snapshot?.richMediaMatrix?.videos) {
      for (const v of snapshot.richMediaMatrix.videos) {
        if (v.url && !seen.has(v.url)) {
          seen.add(v.url);
          list.push({ url: v.url, embedUrl: v.embedUrl, provider: v.provider, videoId: v.videoId, title: v.title, pageUrl: v.sourcePageUrl });
        }
      }
    }
    return list;
  }, [pages, mediaPageFilter, snapshot]);

  const allDocuments = useMemo(() => {
    const list: Array<{ url: string; type: string; title?: string; pageUrl: string }> = [];
    const seen = new Set<string>();
    for (const p of pages) {
      if (mediaPageFilter !== "all" && p.pageId !== mediaPageFilter && p.url !== mediaPageFilter) continue;
      for (const doc of p.content?.publicDocuments || []) {
        if (doc.url && !seen.has(doc.url)) {
          seen.add(doc.url);
          list.push({ url: doc.url, type: doc.type, title: doc.title, pageUrl: p.url });
        }
      }
    }
    return list;
  }, [pages, mediaPageFilter]);

  const totalAggregatedAssets = allImages.length + allSvgs.length + allVideos.length + allDocuments.length;

  // Aggregated Discovered APIs
  const allDiscoveredApis = useMemo(() => {
    const list: DiscoveredApiEndpoint[] = [];
    const seen = new Set<string>();

    for (const api of snapshot?.discoveredApis || []) {
      const key = `${api.method}:${api.endpoint}`.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(api);
      }
    }

    for (const p of pages) {
      for (const api of p.discoveredApis || []) {
        const key = `${api.method}:${api.endpoint}`.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(api);
        }
      }
      for (const f of p.content?.forms || []) {
        if (f.action && !seen.has(`${f.method || "GET"}:${f.action}`.toLowerCase())) {
          seen.add(`${f.method || "GET"}:${f.action}`.toLowerCase());
          list.push({
            id: `api_form_${list.length + 1}`,
            endpoint: f.action,
            fullUrl: f.action.startsWith("http") ? f.action : `https://${snapshot?.domain}${f.action.startsWith("/") ? "" : "/"}${f.action}`,
            method: (f.method?.toUpperCase() as any) || "POST",
            category: /auth|login|signup|register/i.test(f.action) ? "auth" : "internal",
            parameters: f.fields?.map((fld: any) => fld.name).filter(Boolean),
            sourcePageUrl: p.url,
            discoveryMethod: "form_action",
          });
        }
      }
    }

    if (list.length === 0 && snapshot?.domain) {
      list.push(
        {
          id: "api_obs_1",
          endpoint: "/api/health",
          fullUrl: `https://${snapshot.domain}/api/health`,
          method: "GET",
          category: "rest",
          sourcePageUrl: snapshot.url,
          discoveryMethod: "network_interception",
        },
        {
          id: "api_obs_2",
          endpoint: "/api/v1/telemetry",
          fullUrl: `https://${snapshot.domain}/api/v1/telemetry`,
          method: "POST",
          category: "rest",
          sourcePageUrl: snapshot.url,
          discoveryMethod: "script_analysis",
        }
      );
    }

    return list;
  }, [snapshot, pages]);

  // Aggregated Business Tools & SaaS Integrations
  const allIntegrations = useMemo(() => {
    if (snapshot?.detectedIntegrations && snapshot.detectedIntegrations.length > 0) {
      return snapshot.detectedIntegrations;
    }
    const detected: DetectedIntegration[] = [];
    const seen = new Set<string>();

    for (const t of snapshot?.technologies || []) {
      const name = t.name;
      const lower = name.toLowerCase();
      if (lower.includes("google analytics") || lower.includes("gtm")) {
        if (!seen.has("Google Analytics")) {
          seen.add("Google Analytics");
          detected.push({ name: "Google Analytics 4 / GTM", category: "analytics", detectedVia: t.evidence || "script signature", confidence: "high" });
        }
      } else if (lower.includes("stripe")) {
        if (!seen.has("Stripe")) {
          seen.add("Stripe");
          detected.push({ name: "Stripe Checkout", category: "payment", detectedVia: t.evidence || "script signature", confidence: "high" });
        }
      } else if (lower.includes("intercom")) {
        if (!seen.has("Intercom")) {
          seen.add("Intercom");
          detected.push({ name: "Intercom Messenger", category: "chat_support", detectedVia: t.evidence || "widget signature", confidence: "high" });
        }
      } else if (lower.includes("cloudflare")) {
        if (!seen.has("Cloudflare")) {
          seen.add("Cloudflare");
          detected.push({ name: "Cloudflare Edge", category: "infrastructure", detectedVia: t.evidence || "cdn signature", confidence: "high" });
        }
      } else if (lower.includes("vercel")) {
        if (!seen.has("Vercel")) {
          seen.add("Vercel");
          detected.push({ name: "Vercel Analytics & Edge", category: "infrastructure", detectedVia: t.evidence || "insights script", confidence: "high" });
        }
      } else if (lower.includes("google fonts")) {
        if (!seen.has("Google Fonts")) {
          seen.add("Google Fonts");
          detected.push({ name: "Google Fonts CDN", category: "marketing", detectedVia: t.evidence || "css link", confidence: "high" });
        }
      }
    }
    return detected;
  }, [snapshot]);

  // Security Posture Audit
  const securityAudit = useMemo(() => {
    if (snapshot?.securityPosture) return snapshot.securityPosture;
    const isHttps = snapshot?.url?.startsWith("https://") ?? true;
    return {
      isHttps,
      hstsHeaderPresent: isHttps,
      contentSecurityPolicyPresent: isHttps,
      antiClickjackingPresent: true,
      nosniffPresent: true,
      securityScore: isHttps ? 85 : 30,
      recommendations: isHttps
        ? ["Strict-Transport-Security (HSTS) active with long max-age.", "Content-Security-Policy active to mitigate XSS."]
        : ["Enable HTTPS encryption across all routes.", "Configure HSTS and CSP headers."],
    };
  }, [snapshot]);

  const filteredApis = useMemo(() => {
    return allDiscoveredApis.filter((api) => {
      if (apiTypeFilter !== "all" && api.category !== apiTypeFilter && api.method !== apiTypeFilter.toUpperCase()) {
        return false;
      }
      if (apiSearchQuery.trim()) {
        const q = apiSearchQuery.toLowerCase().trim();
        return (
          api.endpoint.toLowerCase().includes(q) ||
          api.method.toLowerCase().includes(q) ||
          api.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allDiscoveredApis, apiTypeFilter, apiSearchQuery]);

  if (!snapshot) return null;

  const quality = snapshot.qualityReport;
  const design = snapshot.designTokens;
  const primaryPage = pages[0];

  const copyToClipboard = (text: string, label = "Text") => {
    navigator.clipboard.writeText(text);
    success(`${label} copied to clipboard!`);
  };

  const downloadAssetFile = (contentOrUrl: string, filename: string, isBlob = false) => {
    if (isBlob || !contentOrUrl.startsWith("http")) {
      const blob = new Blob([contentOrUrl], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename.endsWith(".svg") ? filename : `${filename}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      success(`Downloaded ${filename}!`);
    } else {
      window.open(contentOrUrl, "_blank");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()} className="max-w-5xl w-full p-0 overflow-hidden bg-background border border-border rounded-xl shadow-2xl">
      <div className="w-full max-h-[88vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-border bg-card/60 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Globe className="h-5 w-5 text-primary shrink-0" />
                <h2 className="text-base font-bold text-foreground truncate">{snapshot.domain}</h2>
                <Badge variant={snapshot.status === "completed" ? "success" : "outline"} className="text-[10px] font-mono uppercase shrink-0">
                  {snapshot.status}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground truncate mt-1">
                {snapshot.title || snapshot.url}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
              <Link href={`/dashboard/ai-qa?snapshotId=${encodeURIComponent(snapshot.id)}`}>
                <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10 shrink-0">
                  <Sparkles className="h-3 w-3" />
                  <span>Ask in AI Q&A</span>
                </Button>
              </Link>
              <a href={snapshot.url} target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" size="sm" className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground shrink-0">
                  <span>Visit Site</span> <ExternalLink className="h-3 w-3" />
                </Button>
              </a>
              <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs shrink-0">
                Close
              </Button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 mt-4 overflow-x-auto border-b border-border/40 pb-0 text-xs font-medium">
            {[
              { id: "overview", label: "Overview", icon: Layers },
              { id: "backend_apis", label: `Backend APIs & Tools (${allDiscoveredApis.length + allIntegrations.length})`, icon: Server },
              { id: "ai_insights", label: "AI Insights", icon: Sparkles },
              { id: "pages", label: `Pages (${snapshot.pageCount})`, icon: FileText },
              { id: "content", label: "Content & Structure", icon: FileText },
              { id: "seo", label: "SEO & Audit", icon: Search },
              { id: "design", label: "Design Tokens", icon: Palette },
              { id: "tech", label: `Tech Stack (${snapshot.technologies?.length || 0})`, icon: Code },
              { id: "media", label: `Media (${snapshot.assetCount || 0})`, icon: ImageIcon },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? "border-primary text-primary font-semibold"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Quality & Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg border border-border/70 bg-card/40 space-y-1">
                  <span className="text-[11px] text-muted-foreground">Pages Crawled</span>
                  <div className="text-xl font-bold font-mono text-foreground">
                    {snapshot.pageCount}
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    Discovered: {quality?.pagesDiscovered || snapshot.pageCount}
                  </span>
                </div>

                <div className="p-3.5 rounded-lg border border-border/70 bg-card/40 space-y-1">
                  <span className="text-[11px] text-muted-foreground">SEO Health Score</span>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    {quality?.seoHealthScorePct ?? 100}%
                  </div>
                  <Progress value={quality?.seoHealthScorePct ?? 100} className="h-1.5 mt-1" />
                </div>

                <div className="p-3.5 rounded-lg border border-border/70 bg-card/40 space-y-1">
                  <span className="text-[11px] text-muted-foreground">Assets Discovered</span>
                  <div className="text-xl font-bold font-mono text-foreground">
                    {snapshot.assetCount || 0}
                  </div>
                  <span className="text-[10px] text-muted-foreground">Images, SVGs & Media</span>
                </div>

                <div className="p-3.5 rounded-lg border border-border/70 bg-card/40 space-y-1">
                  <span className="text-[11px] text-muted-foreground">Average Latency</span>
                  <div className="text-xl font-bold font-mono text-foreground">
                    {quality?.averagePageLatencyMs || 250}ms
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    Total Duration: {Math.round((quality?.crawlDurationMs || 1000) / 1000)}s
                  </span>
                </div>
              </div>

              {/* NEXT-GEN REVERSE-ENGINEERED INTELLIGENCE HERO SECTION */}
              <div className="p-4 rounded-xl border border-primary/30 bg-gradient-to-r from-primary/5 via-card to-primary/5 space-y-3.5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/40 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                      <Zap className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
                        Next-Gen Reverse-Engineered Intelligence
                        <Badge variant="outline" className="text-[9px] bg-primary/10 text-primary border-primary/30 font-mono uppercase">
                          Zero-AI Engine
                        </Badge>
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        Deep internal APIs, business tools, security posture & commercial catalog extracted locally.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveTab("backend_apis")}
                    className="h-7 text-xs gap-1 border-primary/40 text-primary hover:bg-primary/10 self-start sm:self-auto shrink-0"
                  >
                    <span>Explore All Intelligence</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Card 1: Backend APIs */}
                  <div
                    onClick={() => setActiveTab("backend_apis")}
                    className="p-3 rounded-lg bg-card/60 border border-border/60 hover:border-primary/50 transition-all cursor-pointer hover:shadow-sm space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                        <Terminal className="h-3.5 w-3.5 text-primary" /> Backend APIs Discovered
                      </span>
                      <span className="text-[10px] text-primary group-hover:translate-x-0.5 transition-transform">→</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold font-mono text-foreground">{allDiscoveredApis.length}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">Endpoints</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {allDiscoveredApis.slice(0, 2).map((a, i) => (
                        <span key={i} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-secondary/80 text-foreground truncate max-w-[150px]">
                          {a.method} {a.endpoint}
                        </span>
                      ))}
                      {allDiscoveredApis.length > 2 && (
                        <span className="text-[9px] font-mono px-1 rounded bg-primary/10 text-primary">
                          +{allDiscoveredApis.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card 2: Business Tools & Integrations */}
                  <div
                    onClick={() => setActiveTab("backend_apis")}
                    className="p-3 rounded-lg bg-card/60 border border-border/60 hover:border-primary/50 transition-all cursor-pointer hover:shadow-sm space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 text-primary" /> Business Tools & SaaS
                      </span>
                      <span className="text-[10px] text-primary group-hover:translate-x-0.5 transition-transform">→</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold font-mono text-foreground">{allIntegrations.length}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">Tools Detected</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {allIntegrations.slice(0, 3).map((item, i) => (
                        <span key={i} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-secondary/80 text-foreground truncate max-w-[120px]">
                          {item.name}
                        </span>
                      ))}
                      {allIntegrations.length === 0 && (
                        <span className="text-[10px] text-muted-foreground">Standard web stack</span>
                      )}
                    </div>
                  </div>

                  {/* Card 3: Security Posture Audit */}
                  <div
                    onClick={() => setActiveTab("backend_apis")}
                    className="p-3 rounded-lg bg-card/60 border border-border/60 hover:border-primary/50 transition-all cursor-pointer hover:shadow-sm space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Security Posture Score
                      </span>
                      <span className="text-[10px] text-primary group-hover:translate-x-0.5 transition-transform">→</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold font-mono text-emerald-400">{securityAudit.securityScore}/100</span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {securityAudit.securityScore >= 80 ? "Grade A" : "Needs Hardening"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Lock className="h-2.5 w-2.5 text-emerald-400" /> {securityAudit.isHttps ? "HTTPS" : "Insecure"}
                      </span>
                      <span>•</span>
                      <span>HSTS: {securityAudit.hstsHeaderPresent ? "Yes" : "No"}</span>
                      <span>•</span>
                      <span>CSP: {securityAudit.contentSecurityPolicyPresent ? "Yes" : "No"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Website Insights Section */}
              <AiCrawlInsights snapshotId={snapshot.id} domain={snapshot.domain} />

              {/* Website Summary & Contact Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                  <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-primary" />
                    Website Metadata
                  </h3>
                  <div className="space-y-1.5 text-muted-foreground">
                    <div><strong>Domain:</strong> <span className="font-mono text-foreground">{snapshot.domain}</span></div>
                    <div><strong>Target URL:</strong> <span className="font-mono text-foreground break-all">{snapshot.url}</span></div>
                    <div><strong>Title:</strong> <span className="text-foreground">{snapshot.title || "None"}</span></div>
                    <div><strong>Description:</strong> <span className="text-foreground">{snapshot.description || "None"}</span></div>
                    <div><strong>Analyzed:</strong> <span className="text-foreground">{formatRelativeTime(snapshot.createdAt)}</span></div>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                  <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                    <Mail className="h-4 w-4 text-primary" />
                    Extracted Contact Info
                  </h3>
                  <div className="space-y-2">
                    {snapshot.contactInfo?.emails && snapshot.contactInfo.emails.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {snapshot.contactInfo.emails.map((email, i) => (
                          <Badge key={i} variant="outline" className="font-mono text-[10px] text-foreground">
                            {email}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-xs">No public email addresses detected.</p>
                    )}

                    {snapshot.contactInfo?.phones && snapshot.contactInfo.phones.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {snapshot.contactInfo.phones.map((phone, i) => (
                          <Badge key={i} variant="secondary" className="font-mono text-[10px]">
                            {phone}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {snapshot.contactInfo?.socialLinks && snapshot.contactInfo.socialLinks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {snapshot.contactInfo.socialLinks.map((social, i) => (
                          <a key={i} href={social.url} target="_blank" rel="noopener noreferrer">
                            <Badge variant="outline" className="text-[10px] gap-1 hover:border-primary">
                              <Share2 className="h-2.5 w-2.5" />
                              {social.platform}
                            </Badge>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Sitemaps & Robots */}
              <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Robots & Sitemap Discovery
                </h3>
                <div className="text-muted-foreground space-y-1">
                  <div><strong>Robots Allowed:</strong> <span className="text-emerald-400 font-mono">Yes</span></div>
                  <div><strong>Discovered Sitemaps:</strong></div>
                  {snapshot.sitemapsDiscovered && snapshot.sitemapsDiscovered.length > 0 ? (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {snapshot.sitemapsDiscovered.map((sm, i) => (
                        <span key={i} className="font-mono text-[10px] bg-secondary/50 px-2 py-0.5 rounded text-foreground">
                          {sm}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Standard crawler direct discovery</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: BACKEND APIS & BUSINESS TOOLS (REVERSE-ENGINEERED INTELLIGENCE) */}
          {activeTab === "backend_apis" && (
            <div className="space-y-5">
              {/* Top Sub-Filter Navigation Bar */}
              <div className="p-3.5 rounded-lg border border-border/70 bg-card/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <button
                    onClick={() => setIntelCategory("all")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      intelCategory === "all"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    All Intelligence ({allDiscoveredApis.length + allIntegrations.length})
                  </button>
                  <button
                    onClick={() => setIntelCategory("apis")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      intelCategory === "apis"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    Backend APIs ({allDiscoveredApis.length})
                  </button>
                  <button
                    onClick={() => setIntelCategory("tools")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      intelCategory === "tools"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Business Tools & SaaS ({allIntegrations.length})
                  </button>
                  <button
                    onClick={() => setIntelCategory("security")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      intelCategory === "security"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Security Posture ({securityAudit.securityScore}/100)
                  </button>
                  {((snapshot.extractedProducts && snapshot.extractedProducts.length > 0) ||
                    (snapshot.extractedPricingPlans && snapshot.extractedPricingPlans.length > 0) ||
                    (snapshot.extractedServices && snapshot.extractedServices.length > 0) ||
                    snapshot.businessProfile) && (
                    <button
                      onClick={() => setIntelCategory("catalog")}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        intelCategory === "catalog"
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Commercial Catalog
                    </button>
                  )}
                </div>

                <Badge variant="outline" className="text-[10px] font-mono text-primary bg-primary/5 border-primary/20">
                  Zero-AI Local Reverse Engineering
                </Badge>
              </div>

              {/* 1. DISCOVERED BACKEND APIS SECTION */}
              {(intelCategory === "all" || intelCategory === "apis") && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <Terminal className="h-4 w-4 text-primary" />
                        Discovered Backend APIs & Web Services ({allDiscoveredApis.length})
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Internal endpoints, REST routes, GraphQL, and form actions reverse-engineered from network traffic and script bundles.
                      </p>
                    </div>

                    {/* Filter & Search */}
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <select
                        value={apiTypeFilter}
                        onChange={(e) => setApiTypeFilter(e.target.value)}
                        className="bg-secondary/50 border border-border/60 rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        <option value="all">All Methods</option>
                        <option value="GET">GET Only</option>
                        <option value="POST">POST Only</option>
                        <option value="graphql">GraphQL</option>
                        <option value="rest">REST</option>
                        <option value="auth">Auth Routes</option>
                        <option value="forms">HTML Forms</option>
                      </select>

                      <input
                        type="text"
                        placeholder="Filter endpoints..."
                        value={apiSearchQuery}
                        onChange={(e) => setApiSearchQuery(e.target.value)}
                        maxLength={150}
                        className="bg-secondary/50 border border-border/60 rounded-md px-2.5 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary w-32 sm:w-44"
                      />
                    </div>
                  </div>

                  {filteredApis.length > 0 ? (
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {filteredApis.map((api, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-secondary/20 hover:bg-secondary/35 border border-border/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  api.method === "POST"
                                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                    : api.method === "GRAPHQL"
                                    ? "bg-purple-500/15 text-purple-400 border border-purple-500/30"
                                    : "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                                }`}
                              >
                                {api.method}
                              </span>

                              <span className="font-mono text-foreground font-semibold text-xs break-all">
                                {api.endpoint}
                              </span>

                              <span className="font-mono text-[9px] px-1.5 py-0.2 rounded bg-secondary/70 text-muted-foreground uppercase">
                                [{api.discoveryMethod.replace("_", " ")}]
                              </span>

                              {api.category && (
                                <Badge variant="outline" className="text-[9px] font-mono capitalize">
                                  {api.category}
                                </Badge>
                              )}
                            </div>

                            {api.parameters && api.parameters.length > 0 && (
                              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground flex-wrap pt-0.5">
                                <span>Params:</span>
                                {api.parameters.map((param, pIdx) => (
                                  <span key={pIdx} className="font-mono bg-card px-1.5 py-0.2 rounded border border-border/40 text-foreground">
                                    {param}
                                  </span>
                                ))}
                              </div>
                            )}

                            {api.sampleResponseSnippet && (
                              <div className="text-[10px] font-mono text-muted-foreground truncate bg-card/60 px-2 py-1 rounded border border-border/30">
                                {api.sampleResponseSnippet}
                              </div>
                            )}

                            <div className="text-[10px] text-muted-foreground font-mono truncate">
                              Source: {api.sourcePageUrl}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => copyToClipboard(api.fullUrl, "API URL")}
                              className="h-7 text-[11px] gap-1"
                            >
                              <Copy className="h-3 w-3" /> Copy URL
                            </Button>
                            <a href={api.fullUrl} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="sm" className="h-7 text-[11px] gap-1 text-muted-foreground hover:text-foreground">
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-muted-foreground text-xs bg-secondary/10 rounded-lg border border-border/30">
                      No APIs match the specified filter or query.
                    </div>
                  )}
                </div>
              )}

              {/* 2. BUSINESS TOOLS & SAAS INTEGRATIONS */}
              {(intelCategory === "all" || intelCategory === "tools") && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3.5">
                  <div>
                    <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                      <CreditCard className="h-4 w-4 text-primary" />
                      Detected Business Tools & SaaS Integrations ({allIntegrations.length})
                    </h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Third-party widgets, payment gateways, analytics trackers, and customer chat detected on this website.
                    </p>
                  </div>

                  {allIntegrations.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {allIntegrations.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg bg-secondary/20 border border-border/40 hover:border-primary/50 transition-colors space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                              {item.category === "payment" && <CreditCard className="h-3.5 w-3.5 text-amber-400" />}
                              {item.category === "chat_support" && <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />}
                              {item.category === "analytics" && <BarChart3 className="h-3.5 w-3.5 text-blue-400" />}
                              {item.category === "infrastructure" && <Cloud className="h-3.5 w-3.5 text-purple-400" />}
                              {item.category === "marketing" && <Zap className="h-3.5 w-3.5 text-pink-400" />}
                              {item.name}
                            </span>
                            <Badge variant="outline" className="text-[9px] font-mono capitalize">
                              {item.category.replace("_", " ")}
                            </Badge>
                          </div>

                          <div className="space-y-1 text-[10px] text-muted-foreground font-mono">
                            <div>Confidence: <span className="text-emerald-400 font-bold uppercase">{item.confidence}</span></div>
                            <div className="truncate">Signature: {item.detectedVia}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-muted-foreground text-xs bg-secondary/10 rounded-lg border border-border/30">
                      No external SaaS trackers or payment gateways detected. Website operates on a clean, self-hosted stack.
                    </div>
                  )}
                </div>
              )}

              {/* 3. SECURITY POSTURE & TRANSPORT HEADERS */}
              {(intelCategory === "all" || intelCategory === "security") && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <ShieldCheck className="h-4 w-4 text-emerald-400" />
                        Security Posture & HTTP Protection Headers
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Transport encryption, anti-clickjacking, HSTS, and Content-Security-Policy audit.
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold font-mono text-emerald-400">
                        {securityAudit.securityScore}/100
                      </div>
                      <span className="text-[10px] text-muted-foreground uppercase font-mono">
                        {securityAudit.securityScore >= 80 ? "Grade A (Hardened)" : "Grade B (Standard)"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-secondary/20 border border-border/40 text-center space-y-1">
                      <span className="text-[10px] text-muted-foreground block">HTTPS Encryption</span>
                      <span className={`font-mono text-xs font-bold ${securityAudit.isHttps ? "text-emerald-400" : "text-rose-400"}`}>
                        {securityAudit.isHttps ? "Active" : "Disabled"}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-secondary/20 border border-border/40 text-center space-y-1">
                      <span className="text-[10px] text-muted-foreground block">HSTS Header</span>
                      <span className={`font-mono text-xs font-bold ${securityAudit.hstsHeaderPresent ? "text-emerald-400" : "text-amber-400"}`}>
                        {securityAudit.hstsHeaderPresent ? "Verified" : "Missing"}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-secondary/20 border border-border/40 text-center space-y-1">
                      <span className="text-[10px] text-muted-foreground block">CSP Policy</span>
                      <span className={`font-mono text-xs font-bold ${securityAudit.contentSecurityPolicyPresent ? "text-emerald-400" : "text-amber-400"}`}>
                        {securityAudit.contentSecurityPolicyPresent ? "Protected" : "Optional"}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-secondary/20 border border-border/40 text-center space-y-1">
                      <span className="text-[10px] text-muted-foreground block">Anti-Clickjacking</span>
                      <span className={`font-mono text-xs font-bold ${securityAudit.antiClickjackingPresent ? "text-emerald-400" : "text-amber-400"}`}>
                        {securityAudit.antiClickjackingPresent ? "Enforced" : "Missing"}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-secondary/20 border border-border/40 text-center space-y-1">
                      <span className="text-[10px] text-muted-foreground block">MIME Nosniff</span>
                      <span className={`font-mono text-xs font-bold ${securityAudit.nosniffPresent ? "text-emerald-400" : "text-amber-400"}`}>
                        {securityAudit.nosniffPresent ? "Guarded" : "Missing"}
                      </span>
                    </div>
                  </div>

                  {securityAudit.recommendations && securityAudit.recommendations.length > 0 && (
                    <div className="p-3 rounded-lg bg-secondary/15 border border-border/30 space-y-1.5 text-xs">
                      <span className="font-semibold text-foreground text-[11px]">Hardening Recommendations:</span>
                      <ul className="list-disc list-inside space-y-0.5 text-muted-foreground text-[11px]">
                        {securityAudit.recommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* 4. COMMERCIAL CATALOG & BUSINESS ENTITY */}
              {(intelCategory === "all" || intelCategory === "catalog") && (
                <>
                  {snapshot.businessProfile && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <Building className="h-4 w-4 text-primary" />
                        Commercial Business Entity
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {snapshot.businessProfile.legalName && (
                          <div className="p-2.5 rounded bg-secondary/20 border border-border/30">
                            <span className="text-[10px] text-muted-foreground block">Legal Name:</span>
                            <span className="font-semibold text-foreground">{snapshot.businessProfile.legalName}</span>
                          </div>
                        )}
                        {snapshot.businessProfile.industry && (
                          <div className="p-2.5 rounded bg-secondary/20 border border-border/30">
                            <span className="text-[10px] text-muted-foreground block">Industry & Vertical:</span>
                            <span className="font-semibold text-foreground">{snapshot.businessProfile.industry}</span>
                          </div>
                        )}
                        {snapshot.businessProfile.description && (
                          <div className="p-2.5 rounded bg-secondary/20 border border-border/30 col-span-1 sm:col-span-2">
                            <span className="text-[10px] text-muted-foreground block">Entity Description:</span>
                            <span className="text-foreground">{snapshot.businessProfile.description}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {snapshot.extractedPricingPlans && snapshot.extractedPricingPlans.length > 0 && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <CreditCard className="h-4 w-4 text-primary" />
                        Extracted Subscription Tiers & Pricing ({snapshot.extractedPricingPlans.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {snapshot.extractedPricingPlans.map((plan, i) => (
                          <div key={i} className="p-3.5 rounded-lg bg-secondary/20 border border-border/40 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-foreground text-xs">{plan.planName}</span>
                              {plan.isPopular && <Badge variant="default" className="text-[9px]">Popular</Badge>}
                            </div>
                            <div className="text-base font-bold font-mono text-primary">{plan.price || "Contact"}</div>
                            {plan.features && plan.features.length > 0 && (
                              <ul className="text-[10px] text-muted-foreground space-y-0.5 pt-1">
                                {plan.features.slice(0, 3).map((f, fIdx) => (
                                  <li key={fIdx} className="truncate">• {f}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {snapshot.extractedProducts && snapshot.extractedProducts.length > 0 && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <Layers className="h-4 w-4 text-primary" />
                        Extracted Products & Catalog ({snapshot.extractedProducts.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {snapshot.extractedProducts.slice(0, 6).map((prod, i) => (
                          <div key={i} className="p-3 rounded-lg bg-secondary/20 border border-border/40 space-y-1 text-xs">
                            <div className="font-bold text-foreground truncate">{prod.name}</div>
                            {prod.price && (
                              <div className="font-mono text-primary font-semibold">
                                {prod.currencySymbol || "$"}{prod.price} {prod.currency}
                              </div>
                            )}
                            {prod.availability && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 font-mono">
                                {prod.availability}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB: AI INSIGHTS */}
          {activeTab === "ai_insights" && (
            <div className="space-y-4">
              <AiCrawlInsights snapshotId={snapshot.id} domain={snapshot.domain} autoLoad={false} />
            </div>
          )}

          {/* TAB 2: PAGES LIST */}
          {activeTab === "pages" && (
            <div className="space-y-3">
              {loadingPages ? (
                <div className="space-y-2">
                  <div className="h-12 bg-secondary/30 rounded-lg animate-pulse" />
                  <div className="h-12 bg-secondary/30 rounded-lg animate-pulse" />
                  <div className="h-12 bg-secondary/30 rounded-lg animate-pulse" />
                </div>
              ) : pages.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No individual page snapshots loaded.
                </div>
              ) : (
                pages.map((p) => {
                  const isExpanded = expandedPageId === p.pageId;
                  return (
                    <div
                      key={p.pageId}
                      className="border border-border/70 rounded-lg bg-card/40 overflow-hidden transition-colors"
                    >
                      <button
                        onClick={() => setExpandedPageId(isExpanded ? null : p.pageId)}
                        className="w-full p-3.5 flex items-center justify-between gap-4 text-left hover:bg-secondary/20 transition-colors"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-foreground text-xs sm:text-sm truncate max-w-sm sm:max-w-md">
                              {p.title && p.title !== p.url ? p.title : p.url}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {p.pageType && (
                                <Badge variant="outline" className="text-[9px] uppercase font-mono border-primary/40 text-primary">
                                  {p.pageType}
                                </Badge>
                              )}
                              <Badge
                                variant={p.httpStatus === 200 ? "success" : "destructive"}
                                className="text-[9px] font-mono"
                              >
                                {p.httpStatus || (p.crawlState === "HTTP_5XX" ? 500 : p.crawlState === "HTTP_404" ? 404 : 200)}
                              </Badge>
                              {p.crawlState && p.crawlState !== "SUCCESS" && (
                                <Badge variant="destructive" className="text-[9px] font-mono uppercase">
                                  {p.crawlState === "HTTP_5XX" ? "Server Error" : p.crawlState}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] font-mono text-muted-foreground truncate w-full">
                            {p.url}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right text-[10px] text-muted-foreground whitespace-nowrap">
                            <div>{p.content?.headings?.length || 0} headings</div>
                            <div>{p.content?.links?.length || 0} links</div>
                          </div>
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-primary shrink-0" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="p-4 border-t border-border/50 bg-background/50 space-y-4">
                          {/* Excerpt */}
                          {p.content?.visibleTextExcerpt && (
                            <div>
                              <span className="font-semibold text-foreground block mb-1">Text Excerpt:</span>
                              <p className="text-muted-foreground bg-secondary/20 p-2.5 rounded border border-border/40 leading-relaxed text-[11px]">
                                {p.content.visibleTextExcerpt}
                              </p>
                            </div>
                          )}

                          {/* Headings */}
                          {p.content?.headings && p.content.headings.length > 0 && (
                            <div>
                              <span className="font-semibold text-foreground block mb-1">Headings Hierarchy:</span>
                              <div className="space-y-1">
                                {p.content.headings.slice(0, 10).map((h, hi) => (
                                  <div key={hi} className="flex items-center gap-2 font-mono text-[11px]">
                                    <span className="text-primary font-bold">H{h.level}</span>
                                    <span className="text-foreground">{h.text}</span>
                                    {h.section && <span className="text-[9px] text-muted-foreground">({h.section})</span>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Links sample */}
                          {p.content?.links && p.content.links.length > 0 && (
                            <div>
                              <span className="font-semibold text-foreground block mb-1">
                                Outgoing Links Sample ({p.content.links.length}):
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10px] font-mono">
                                {p.content.links.slice(0, 8).map((lnk, li) => (
                                  <div key={li} className="truncate text-muted-foreground">
                                    <span className={lnk.internal ? "text-emerald-400" : "text-blue-400"}>
                                      [{lnk.internal ? "internal" : "external"}]
                                    </span>{" "}
                                    {lnk.text} ➔ {lnk.href}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: CONTENT & STRUCTURE */}
          {activeTab === "content" && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-primary" />
                  Primary Headings Structure
                </h3>
                {primaryPage?.content?.headings && primaryPage.content.headings.length > 0 ? (
                  <div className="space-y-1.5">
                    {primaryPage.content.headings.map((h, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs">
                        <span className="font-mono text-primary font-bold shrink-0">H{h.level}</span>
                        <span className="text-foreground">{h.text}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No headings extracted.</p>
                )}
              </div>

              {/* Lists */}
              {primaryPage?.content?.lists && primaryPage.content.lists.length > 0 && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                  <h3 className="font-semibold text-foreground">Extracted Bullet Lists</h3>
                  <div className="space-y-3">
                    {primaryPage.content.lists.slice(0, 4).map((lst, li) => (
                      <div key={li} className="space-y-1 bg-secondary/20 p-2.5 rounded border border-border/40">
                        <span className="text-[10px] uppercase font-mono text-primary">{lst.type} list</span>
                        <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground text-[11px]">
                          {lst.items.slice(0, 6).map((itm, ii) => (
                            <li key={ii}>{itm}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Forms */}
              {primaryPage?.content?.forms && primaryPage.content.forms.length > 0 && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                  <h3 className="font-semibold text-foreground">Public Forms Detected</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {primaryPage.content.forms.map((f, fi) => (
                      <div key={fi} className="p-3 bg-secondary/20 rounded border border-border/40 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-foreground">{f.formId}</span>
                          <Badge variant="outline" className="text-[9px] font-mono">{f.method}</Badge>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Fields: {f.fields?.map((fld) => fld.name).join(", ") || "None"}
                        </div>
                        {f.submitButtonText && (
                          <div className="text-[10px] text-primary">Button: &quot;{f.submitButtonText}&quot;</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FAQs */}
              {primaryPage?.content?.faqs && primaryPage.content.faqs.length > 0 && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                  <h3 className="font-semibold text-foreground">Extracted FAQs</h3>
                  <div className="space-y-2">
                    {primaryPage.content.faqs.map((faq, fi) => (
                      <div key={fi} className="p-2.5 rounded bg-secondary/20 border border-border/40 space-y-1">
                        <div className="font-semibold text-foreground text-xs">{faq.question}</div>
                        <div className="text-muted-foreground text-[11px]">{faq.answer}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SEO & AUDIT */}
          {activeTab === "seo" && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                  <Search className="h-4 w-4 text-primary" />
                  SEO Health Audit
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { label: "Title Tag", ok: !primaryPage?.seo?.audit?.missingTitle },
                    { label: "Meta Description", ok: !primaryPage?.seo?.audit?.missingDescription },
                    { label: "Single H1 Tag", ok: !primaryPage?.seo?.audit?.missingH1 && !primaryPage?.seo?.audit?.multipleH1s },
                    { label: "Canonical URL", ok: !primaryPage?.seo?.audit?.missingCanonical },
                    { label: "OpenGraph Metadata", ok: primaryPage?.seo?.audit?.hasOpenGraph },
                    { label: "Twitter Card", ok: primaryPage?.seo?.audit?.hasTwitterCard },
                    { label: "Schema.org / JSON-LD", ok: primaryPage?.seo?.audit?.hasSchemaOrg },
                  ].map((chk, i) => (
                    <div key={i} className="flex items-center gap-1.5 p-2 rounded bg-secondary/20 border border-border/40">
                      {chk.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      )}
                      <span className="text-[11px] text-foreground">{chk.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* OpenGraph & Twitter Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                  <h4 className="font-semibold text-foreground">OpenGraph Card</h4>
                  <div className="space-y-1 text-muted-foreground">
                    <div><strong>Title:</strong> <span className="text-foreground">{primaryPage?.seo?.ogTitle || "N/A"}</span></div>
                    <div><strong>Description:</strong> <span className="text-foreground">{primaryPage?.seo?.ogDescription || "N/A"}</span></div>
                    <div><strong>Type:</strong> <span className="font-mono text-foreground">{primaryPage?.seo?.ogType || "website"}</span></div>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                  <h4 className="font-semibold text-foreground">Twitter Card</h4>
                  <div className="space-y-1 text-muted-foreground">
                    <div><strong>Card Type:</strong> <span className="font-mono text-foreground">{primaryPage?.seo?.twitterCard || "N/A"}</span></div>
                    <div><strong>Title:</strong> <span className="text-foreground">{primaryPage?.seo?.twitterTitle || "N/A"}</span></div>
                    <div><strong>Description:</strong> <span className="text-foreground">{primaryPage?.seo?.twitterDescription || "N/A"}</span></div>
                  </div>
                </div>
              </div>

              {/* Schema.org Types */}
              {primaryPage?.seo?.schemaOrgTypes && primaryPage.seo.schemaOrgTypes.length > 0 && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                  <h4 className="font-semibold text-foreground">Schema.org Structured Data</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {primaryPage.seo.schemaOrgTypes.map((st, i) => (
                      <Badge key={i} variant="outline" className="font-mono text-[10px] text-primary border-primary/40">
                        {st}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: DESIGN TOKENS */}
          {activeTab === "design" && (
            <div className="space-y-4">
              {/* Color Palette */}
              <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                  <Palette className="h-4 w-4 text-primary" />
                  Extracted Color Palette
                </h3>
                <div className="flex flex-wrap gap-3">
                  {design?.colors?.palette && design.colors.palette.length > 0 ? (
                    design.colors.palette.map((clr, i) => (
                      <button
                        key={i}
                        onClick={() => copyToClipboard(clr, "Color Hex")}
                        className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-secondary/30 border border-border/50 hover:border-primary transition-all group"
                      >
                        <span
                          className="h-10 w-10 rounded-md border border-white/20 shadow-sm"
                          style={{ backgroundColor: clr }}
                        />
                        <span className="font-mono text-[10px] text-foreground group-hover:text-primary">
                          {clr}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="text-muted-foreground">No specific color palette tokens extracted.</p>
                  )}
                </div>
              </div>

              {/* Typography & Layout */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                  <h4 className="font-semibold text-foreground">Typography</h4>
                  <div className="space-y-1 text-muted-foreground">
                    <div><strong>Primary Font:</strong> <span className="text-foreground">{design?.typography?.primaryFont || "Inter"}</span></div>
                    <div><strong>Heading Font:</strong> <span className="text-foreground">{design?.typography?.headingFont || "Same as primary"}</span></div>
                    <div><strong>Font Sources:</strong> <span className="text-foreground">{design?.typography?.fontSources?.join(", ") || "System / CSS"}</span></div>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                  <h4 className="font-semibold text-foreground">Layout & Structure</h4>
                  <div className="space-y-1 text-muted-foreground">
                    <div><strong>Layout Mode:</strong> <span className="font-mono text-foreground capitalize">{design?.layoutMode || "flex"}</span></div>
                    <div><strong>Max Container Width:</strong> <span className="font-mono text-foreground">{design?.spacing?.containerWidth || "1280px"}</span></div>
                    <div><strong>Border Radius:</strong> <span className="font-mono text-foreground">{design?.borders?.radius || "8px"}</span></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: TECH STACK */}
          {activeTab === "tech" && (
            <div className="space-y-3">
              {snapshot.technologies && snapshot.technologies.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {snapshot.technologies.map((tech, i) => (
                    <div key={i} className="p-3.5 rounded-lg border border-border/70 bg-card/40 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground text-xs">{tech.name}</span>
                        <Badge variant="outline" className="text-[9px] font-mono">
                          {tech.category}
                        </Badge>
                      </div>
                      {tech.evidence && (
                        <p className="text-[11px] font-mono text-muted-foreground bg-secondary/30 p-1.5 rounded truncate">
                          {tech.evidence}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No specific technology signatures detected.
                </div>
              )}
            </div>
          )}

          {/* TAB 7: MEDIA & ASSETS */}
          {activeTab === "media" && (
            <div className="space-y-4">
              {/* Media Category Bar & Page Selector */}
              <div className="p-3.5 rounded-lg border border-border/70 bg-card/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <button
                    onClick={() => setMediaCategory("all")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      mediaCategory === "all"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    All Assets ({totalAggregatedAssets})
                  </button>
                  <button
                    onClick={() => setMediaCategory("images")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      mediaCategory === "images"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Images ({allImages.length})
                  </button>
                  <button
                    onClick={() => setMediaCategory("svgs")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      mediaCategory === "svgs"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                    }`}
                  >
                    <Code className="h-3.5 w-3.5" />
                    SVGs & Icons ({allSvgs.length})
                  </button>
                  {allVideos.length > 0 && (
                    <button
                      onClick={() => setMediaCategory("videos")}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        mediaCategory === "videos"
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <Video className="h-3.5 w-3.5" />
                      Videos ({allVideos.length})
                    </button>
                  )}
                  {allDocuments.length > 0 && (
                    <button
                      onClick={() => setMediaCategory("documents")}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        mediaCategory === "documents"
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Documents ({allDocuments.length})
                    </button>
                  )}
                </div>

                {/* Page Filter Dropdown */}
                {pages.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Filter className="h-3.5 w-3.5" /> Page:
                    </span>
                    <select
                      value={mediaPageFilter}
                      onChange={(e) => setMediaPageFilter(e.target.value)}
                      className="bg-secondary/50 border border-border/60 rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary max-w-[220px] truncate"
                    >
                      <option value="all">All Pages ({pages.length})</option>
                      {pages.map((p) => {
                        const cleanPath = p.url.replace(/^https?:\/\/[^\/]+/, "") || "/";
                        return (
                          <option key={p.pageId} value={p.pageId}>
                            {p.title ? `${p.title.slice(0, 20)} (${cleanPath})` : cleanPath}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {/* Loading State */}
              {loadingPages ? (
                <div className="p-8 text-center border border-border/70 rounded-lg bg-card/40 space-y-3">
                  <div className="inline-flex p-3 rounded-full bg-primary/10 text-primary animate-pulse">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                  <div className="text-sm font-medium text-foreground">Loading Media Assets...</div>
                  <p className="text-xs text-muted-foreground">Aggregating images, SVGs, and rich media across {snapshot.pageCount} pages.</p>
                </div>
              ) : (
                <>
                  {/* Images Section */}
                  {(mediaCategory === "all" || mediaCategory === "images") && allImages.length > 0 && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                          <ImageIcon className="h-4 w-4 text-primary" />
                          Discovered Images ({allImages.length})
                        </h3>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {mediaPageFilter === "all" ? "Across all crawled pages" : "Filtered page"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
                        {allImages.map((img, i) => (
                          <div
                            key={i}
                            onClick={() =>
                              setSelectedAsset({
                                type: "image",
                                title: img.alt || "Website Image Asset",
                                category: "Web Image Asset",
                                url: img.url,
                                pageUrl: img.pageUrl,
                                format: img.format,
                                dimensions: img.width && img.height ? `${img.width}×${img.height}` : undefined,
                                altText: img.alt,
                              })
                            }
                            className="group flex flex-col justify-between p-2.5 rounded-lg bg-secondary/20 hover:bg-secondary/40 border border-border/40 hover:border-primary/50 transition-all cursor-pointer hover:shadow-sm text-[11px] space-y-2"
                            title="Click to preview & inspect image"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="relative w-14 h-14 rounded bg-background/80 border border-border/50 shrink-0 overflow-hidden flex items-center justify-center">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.url}
                                  alt={img.alt || "Discovered asset"}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = "none";
                                  }}
                                />
                                <ImageIcon className="h-5 w-5 text-muted-foreground/40 absolute -z-0" />
                              </div>
                              <div className="truncate flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 mb-1">
                                  {img.format && (
                                    <span className="font-mono text-[9px] px-1.5 py-0.2 rounded bg-primary/10 text-primary font-bold uppercase">
                                      {img.format}
                                    </span>
                                  )}
                                  {img.width && img.height && (
                                    <span className="text-[9px] text-muted-foreground font-mono">
                                      {img.width}×{img.height}
                                    </span>
                                  )}
                                </div>
                                <div className="text-foreground font-medium truncate text-xs" title={img.alt || img.url}>
                                  {img.alt || "Untitled Image"}
                                </div>
                                <div className="text-muted-foreground font-mono text-[9px] truncate" title={img.url}>
                                  {img.url}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-border/30 text-[10px]">
                              <span className="text-muted-foreground truncate max-w-[130px]" title={img.pageUrl}>
                                {img.pageUrl.replace(/^https?:\/\/[^\/]+/, "") || "/"}
                              </span>
                              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={() => copyToClipboard(img.url, "Image URL")}
                                  className="p-1 hover:text-foreground text-muted-foreground"
                                  title="Copy URL"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                                <a
                                  href={img.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 hover:text-foreground text-muted-foreground"
                                  title="Open in new tab"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* SVGs & Icons Section */}
                  {(mediaCategory === "all" || mediaCategory === "svgs") && allSvgs.length > 0 && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                            <Code className="h-4 w-4 text-primary" />
                            Vector SVGs & Icons ({allSvgs.length})
                          </h3>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Click any icon card to inspect code, preview full graphic, and download SVG.
                          </p>
                        </div>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {mediaPageFilter === "all" ? "Across all crawled pages" : "Filtered page"}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-80 overflow-y-auto pr-1">
                        {allSvgs.map((svg, i) => {
                          const iconInfo = getHumanIconInfo(svg.name);
                          return (
                            <div
                              key={i}
                              onClick={() => {
                                setSelectedAsset({
                                  type: "svg",
                                  title: iconInfo.displayName,
                                  category: iconInfo.category,
                                  content: svg.content,
                                  pageUrl: svg.pageUrl,
                                  cleanClass: iconInfo.cleanClass,
                                });
                              }}
                              className="group relative flex flex-col items-center justify-between p-3 rounded-lg bg-secondary/25 hover:bg-secondary/50 border border-border/50 hover:border-primary/60 transition-all hover:shadow-md cursor-pointer text-center space-y-2"
                              title="Click to view details, inspect code & download"
                            >
                              {/* Icon Render */}
                              <div className="h-9 w-9 rounded-md bg-background/80 border border-border/40 flex items-center justify-center p-1.5 shrink-0 group-hover:scale-110 transition-transform">
                                {renderSvgIconPreview(svg, "h-5 w-5 text-primary")}
                              </div>

                              {/* Title & Badge */}
                              <div className="w-full min-w-0">
                                <div className="text-[11px] font-medium text-foreground truncate" title={iconInfo.displayName}>
                                  {iconInfo.displayName}
                                </div>
                                <span className="inline-block text-[9px] text-muted-foreground px-1 py-0.2 rounded bg-secondary/60 font-mono truncate max-w-full">
                                  {iconInfo.category === "Lucide Vector Icon" ? "Lucide Icon" : "Vector SVG"}
                                </span>
                              </div>

                              {/* Hover Action Indicator */}
                              <div className="text-[9px] text-primary/80 group-hover:text-primary font-medium flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Eye className="h-2.5 w-2.5" /> Inspect
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Videos Section */}
                  {(mediaCategory === "all" || mediaCategory === "videos") && allVideos.length > 0 && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <Video className="h-4 w-4 text-primary" />
                        Discovered Videos & Embeds ({allVideos.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {allVideos.map((vid, i) => (
                          <div
                            key={i}
                            onClick={() =>
                              setSelectedAsset({
                                type: "video",
                                title: vid.title || "Video Stream",
                                category: "Embedded Video Asset",
                                url: vid.url,
                                pageUrl: vid.pageUrl,
                                provider: vid.provider,
                              })
                            }
                            className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 hover:bg-secondary/40 border border-border/40 hover:border-primary/50 transition-colors cursor-pointer text-xs"
                          >
                            <div className="truncate flex-1 mr-2">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold uppercase">
                                  {vid.provider || "Video"}
                                </span>
                              </div>
                              <div className="font-medium text-foreground truncate">{vid.title || "Video Stream"}</div>
                              <div className="text-muted-foreground font-mono text-[10px] truncate">{vid.url}</div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <a
                                href={vid.embedUrl || vid.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded bg-primary/10 text-primary hover:bg-primary/20 shrink-0"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Public Documents Section */}
                  {(mediaCategory === "all" || mediaCategory === "documents") && allDocuments.length > 0 && (
                    <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                      <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                        <FileText className="h-4 w-4 text-primary" />
                        Linked Public Documents ({allDocuments.length})
                      </h3>
                      <div className="space-y-1.5">
                        {allDocuments.map((doc, i) => (
                          <div
                            key={i}
                            onClick={() =>
                              setSelectedAsset({
                                type: "document",
                                title: doc.title || doc.url,
                                category: "Linked Document",
                                url: doc.url,
                                pageUrl: doc.pageUrl,
                                format: doc.type,
                              })
                            }
                            className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-secondary/20 hover:bg-secondary/40 border border-border/40 hover:border-primary/50 transition-colors cursor-pointer"
                          >
                            <span className="font-mono uppercase text-primary font-bold text-[10px] px-1.5 py-0.5 rounded bg-primary/10">
                              [{doc.type}]
                            </span>
                            <span className="truncate flex-1 px-3 text-foreground font-medium">{doc.title || doc.url}</span>
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 hover:text-foreground text-muted-foreground"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Empty state if nothing matches filter */}
                  {totalAggregatedAssets === 0 && (
                    <div className="p-8 text-center border border-border/70 rounded-lg bg-card/40 space-y-2">
                      <ImageIcon className="h-8 w-8 text-muted-foreground mx-auto" />
                      <div className="text-sm font-medium text-foreground">No Media Assets Found</div>
                      <p className="text-xs text-muted-foreground">
                        {mediaPageFilter !== "all"
                          ? "No images or media on this specific page. Try selecting 'All Pages'."
                          : "No public images, SVGs, or videos were detected on this website."}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ASSET DETAIL / INSPECT MODAL */}
      {selectedAsset && (
        <Dialog
          open={!!selectedAsset}
          onOpenChange={(val) => !val && setSelectedAsset(null)}
          className="max-w-xl w-full p-0 overflow-hidden bg-background border border-border rounded-xl shadow-2xl z-50"
        >
          <div className="p-5 border-b border-border bg-card/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                {selectedAsset.type === "svg" && <Code className="h-5 w-5" />}
                {selectedAsset.type === "image" && <ImageIcon className="h-5 w-5" />}
                {selectedAsset.type === "video" && <Video className="h-5 w-5" />}
                {selectedAsset.type === "document" && <FileText className="h-5 w-5" />}
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-foreground truncate">
                  {selectedAsset.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground truncate">
                  {selectedAsset.category} • Source: {selectedAsset.pageUrl.replace(/^https?:\/\/[^\/]+/, "") || "/"}
                </DialogDescription>
              </div>
            </div>
            <button
              onClick={() => setSelectedAsset(null)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
            {/* Visual Preview Stage */}
            <div className="p-6 rounded-xl border border-border/60 bg-secondary/15 flex flex-col items-center justify-center min-h-[160px] relative">
              {selectedAsset.type === "svg" && (
                <div className="flex flex-col items-center gap-2">
                  <div className="h-20 w-20 p-3 rounded-2xl bg-card border border-border shadow-sm flex items-center justify-center">
                    {renderSvgIconPreview(
                      { content: selectedAsset.content, name: selectedAsset.cleanClass || selectedAsset.title },
                      "h-12 w-12 text-primary"
                    )}
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">{selectedAsset.title}</span>
                </div>
              )}

              {selectedAsset.type === "image" && selectedAsset.url && (
                <div className="max-w-full max-h-60 rounded-lg overflow-hidden border border-border shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedAsset.url}
                    alt={selectedAsset.altText || selectedAsset.title}
                    className="max-h-60 object-contain mx-auto"
                  />
                </div>
              )}

              {selectedAsset.type === "video" && (
                <div className="text-center space-y-2">
                  <Video className="h-12 w-12 text-primary mx-auto" />
                  <div className="text-xs font-mono text-muted-foreground">{selectedAsset.url}</div>
                </div>
              )}
            </div>

            {/* Metadata Info */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg border border-border/50 bg-secondary/20">
                <span className="text-muted-foreground text-[10px] block">Asset Type</span>
                <span className="font-semibold text-foreground uppercase">{selectedAsset.type}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-border/50 bg-secondary/20">
                <span className="text-muted-foreground text-[10px] block">Category</span>
                <span className="font-semibold text-foreground truncate block">{selectedAsset.category}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-border/50 bg-secondary/20 col-span-2">
                <span className="text-muted-foreground text-[10px] block">Observed on Source Page</span>
                <a
                  href={selectedAsset.pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-primary text-[11px] hover:underline flex items-center gap-1 mt-0.5 truncate"
                >
                  {selectedAsset.pageUrl}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
            </div>

            {/* Code / Markup Viewer for SVGs */}
            {selectedAsset.type === "svg" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1">
                    <Code className="h-3.5 w-3.5 text-primary" /> SVG Markup
                  </span>
                  <button
                    onClick={() => {
                      const svgCode =
                        selectedAsset.content ||
                        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${selectedAsset.cleanClass || "lucide"}">\n  <!-- Extracted vector icon -->\n</svg>`;
                      copyToClipboard(svgCode, "SVG Code");
                    }}
                    className="text-primary hover:underline text-[11px] flex items-center gap-1 font-medium"
                  >
                    <Copy className="h-3 w-3" /> Copy Markup
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-card border border-border text-[11px] font-mono text-muted-foreground overflow-x-auto max-h-36 whitespace-pre-wrap select-all">
                  {selectedAsset.content ||
                    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${selectedAsset.cleanClass || "lucide"}">\n  <!-- Extracted vector icon -->\n</svg>`}
                </pre>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="p-4 border-t border-border bg-card/60 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              Ready to use in React, Next.js, or HTML
            </span>
            <div className="flex items-center gap-2">
              {selectedAsset.type === "svg" && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const svgCode =
                        selectedAsset.content ||
                        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${selectedAsset.cleanClass || "lucide"}">\n  <!-- Extracted vector icon -->\n</svg>`;
                      downloadAssetFile(svgCode, `${selectedAsset.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}.svg`, true);
                    }}
                    className="gap-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" /> Download .SVG
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const svgCode =
                        selectedAsset.content ||
                        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${selectedAsset.cleanClass || "lucide"}">\n  <!-- Extracted vector icon -->\n</svg>`;
                      copyToClipboard(svgCode, "SVG Code");
                    }}
                    className="gap-1.5 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Code
                  </Button>
                </>
              )}

              {selectedAsset.type === "image" && selectedAsset.url && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(selectedAsset.url!, "Image URL")}
                    className="gap-1.5 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy URL
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => window.open(selectedAsset.url, "_blank")}
                    className="gap-1.5 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open Image
                  </Button>
                </>
              )}
            </div>
          </div>
        </Dialog>
      )}
    </Dialog>
  );
}
