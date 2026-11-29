import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Key, ShieldCheck, Zap, Globe, ArrowRight, Terminal } from "lucide-react";
import { CodeBlock } from "@/components/ui/code-block";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function HomePage() {
  const curlExample = `curl -X GET "https://api-creater-887ef.firebaseapp.com/api/v1/test/auth" \\
  -H "X-API-Key: TB_live_8f3b19c2e04d7a81fa392817d84b2c1e7a6f9034dc8e12b4a567c89f0123abcd"`;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary/20">
      {/* Navigation */}
      <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b border-border/80 bg-background/80 px-6 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-black text-xs shadow-md">
            TB
          </div>
          <span className="font-bold text-base tracking-tight">TechyBoy API Platform</span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link href="/login">
            <Button variant="ghost" size="sm">
              Sign In
            </Button>
          </Link>
          <Link href="/signup">
            <Button size="sm">
              Get Started <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto px-6 py-16 sm:py-24 space-y-16">
        <div className="text-center space-y-6 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-secondary/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Production-Grade 5-Slot API Lifecycle Infrastructure</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-foreground leading-[1.1]">
            Developer Platform Built for Security & Precision
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Manage cryptographically secure API keys, enforce atomic 100-request quotas, track 3-day lifetime lifecycles, and route external requests through our high-performance API Gateway.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto h-11 px-8 text-sm font-semibold">
                Create Account <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto h-11 px-8 text-sm">
                Developer Console
              </Button>
            </Link>
          </div>
        </div>

        {/* Live Code Preview */}
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground pb-2 border-b border-border/60">
            <Terminal className="h-4 w-4 text-primary" />
            <span>Authenticate via Header: X-API-Key</span>
          </div>
          <CodeBlock code={curlExample} language="bash" />
        </div>

        {/* Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div className="rounded-xl border border-border/80 bg-card/60 p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary font-bold">
              <Key className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-foreground text-base">5-Slot System</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every authenticated developer receives up to 5 concurrent active API slots. Expired or revoked keys immediately free up slot capacity.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card/60 p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary font-bold">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-foreground text-base">100 Reqs / 3-Day Rule</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Strict server-authoritative lifetime quotas. Keys automatically expire upon processing 100 requests or 72 hours of existence.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card/60 p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary font-bold">
              <Globe className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-foreground text-base">API Gateway (`/api/v1/*`)</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Direct O(1) SHA-256 hash lookup, Token Bucket rate limiting, request tracing (X-Request-ID), and zero raw secret exposure.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/60 py-8 text-center text-xs text-muted-foreground">
        <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 TechyBoy Platform. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground transition-colors underline-offset-4 hover:underline">
              Privacy Policy &amp; Rules
            </Link>
            <span className="font-mono text-[11px]">Firebase: api-creater-887ef</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
