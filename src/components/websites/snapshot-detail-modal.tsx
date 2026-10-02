"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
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
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { formatRelativeTime } from "@/lib/utils/time";
import { Sparkles } from "lucide-react";
import { AiCrawlInsights } from "./ai-crawl-insights";

interface SnapshotDetailModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: WebsiteSnapshotRecord | null;
}

export function SnapshotDetailModal({ open, onClose, snapshot }: SnapshotDetailModalProps) {
  const { success } = useToast();
  const [activeTab, setActiveTab] = useState<"overview" | "ai_insights" | "pages" | "content" | "seo" | "design" | "tech" | "media">("overview");
  const [pages, setPages] = useState<PageSnapshotRecord[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [expandedPageId, setExpandedPageId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !snapshot) {
      setPages([]);
      return;
    }

    setLoadingPages(true);
    fetch(`/api/websites?snapshotId=${encodeURIComponent(snapshot.id)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.pages) {
          setPages(data.data.pages);
          if (data.data.pages.length > 0) {
            setExpandedPageId(data.data.pages[0].pageId);
          }
        }
      })
      .catch((err) => {
        console.warn("[SnapshotDetailModal] Failed to load pages:", err);
      })
      .finally(() => {
        setLoadingPages(false);
      });
  }, [open, snapshot]);

  if (!snapshot) return null;

  const quality = snapshot.qualityReport;
  const design = snapshot.designTokens;
  const primaryPage = pages[0];

  const copyToClipboard = (text: string, label = "Text") => {
    navigator.clipboard.writeText(text);
    success(`${label} copied to clipboard!`);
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

          {/* TAB 7: MEDIA & LINKS */}
          {activeTab === "media" && (
            <div className="space-y-4">
              {/* Images */}
              <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-3">
                <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  Discovered Images ({primaryPage?.media?.images?.length || 0})
                </h3>
                {primaryPage?.media?.images && primaryPage.media.images.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {primaryPage.media.images.map((img, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 rounded bg-secondary/20 border border-border/40 text-[11px]">
                        <span className="font-mono text-[9px] text-primary shrink-0 uppercase">[{img.format}]</span>
                        <div className="truncate flex-1">
                          <div className="text-foreground truncate">{img.alt || "No alt text"}</div>
                          <div className="text-muted-foreground font-mono text-[9px] truncate">{img.url}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No images found on the primary page.</p>
                )}
              </div>

              {/* Public Documents */}
              {primaryPage?.content?.publicDocuments && primaryPage.content.publicDocuments.length > 0 && (
                <div className="p-4 rounded-lg border border-border/70 bg-card/40 space-y-2">
                  <h4 className="font-semibold text-foreground">Linked Public Documents</h4>
                  <div className="space-y-1">
                    {primaryPage.content.publicDocuments.map((doc, i) => (
                      <div key={i} className="flex items-center justify-between text-xs p-2 rounded bg-secondary/20">
                        <span className="font-mono uppercase text-primary font-bold">[{doc.type}]</span>
                        <span className="truncate flex-1 px-2 text-foreground">{doc.title || doc.url}</span>
                        <a href={doc.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
