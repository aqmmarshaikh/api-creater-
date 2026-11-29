import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Wand2,
  Globe,
  Key,
  Clock,
  MessageSquareText,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Lock,
  ExternalLink,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export const metadata = {
  title: "Privacy Policy & Usage Rules — TechyBoy AI Platform",
  description:
    "Clear, straightforward privacy policy and simple rules on how to use TechyBoy AI Platform features responsibly.",
};

export default function PrivacyPolicyPage() {
  const lastUpdated = "November 29, 2026";

  const features = [
    {
      title: "1. CloneForge AI (Single-Page Site Replicator)",
      icon: Wand2,
      accent: "text-purple-400",
      howToUse:
        "Use this tool for educational research, study modern Next.js 14 component structure, inspect responsive design patterns, and prototype personal projects.",
      whatNotToDo:
        "Do not use this tool to steal private personal data, clone copyrighted content for deceptive phishing attacks, or scam unsuspecting users.",
    },
    {
      title: "2. Websites Intelligence & Deep Crawler",
      icon: Globe,
      accent: "text-sky-400",
      howToUse:
        "Scan publicly accessible web pages to understand design tokens, color palettes, typography, and discovered technology stacks.",
      whatNotToDo:
        "Do not target private restricted dashboards, unauthorized internal networks, or spam endpoints with aggressive high-frequency traffic.",
    },
    {
      title: "3. API Gateway & Keys (5-Slot System)",
      icon: Key,
      accent: "text-emerald-400",
      howToUse:
        "Integrate your applications with atomic 100-request quotas and 3-day life cycles for development and automated testing.",
      whatNotToDo:
        "Do not publish private API keys in public repositories, sell unauthorized key access, or attempt brute-force quota bypassing.",
    },
    {
      title: "4. Auto-Crawl Schedules & Cron Jobs",
      icon: Clock,
      accent: "text-amber-400",
      howToUse:
        "Schedule periodic health checks and site audits for your own web properties and permitted public URLs.",
      whatNotToDo:
        "Do not schedule malicious loop requests designed to exhaust third-party server bandwidth or bypass rate limits.",
    },
    {
      title: "5. AI Question Answers & Assistant",
      icon: MessageSquareText,
      accent: "text-indigo-400",
      howToUse:
        "Ask technical questions, get code explanations, troubleshoot reverse-engineering blueprints, and learn modern web technologies.",
      whatNotToDo:
        "Do not paste sensitive credentials, private passwords, payment information, or submit prompts designed for illegal activities.",
    },
    {
      title: "6. Desktop Studio & Mobile Apps (Windows, Android, iOS)",
      icon: Smartphone,
      accent: "text-teal-400",
      howToUse:
        "Run offline crawls, export full codebases directly to your local VS Code workspace, and access tools on any phone without layout breakage.",
      whatNotToDo:
        "Do not repackage, modify with malware, or distribute unofficial copies of TechyBoy APK or EXE files pretending to be official releases.",
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary/20">
      {/* Header */}
      <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-border/80 bg-background/80 px-4 sm:px-8 backdrop-blur-md">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-foreground hover:opacity-90 transition-opacity"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-black text-xs shadow-md">
            TB
          </div>
          <span className="font-bold text-sm sm:text-base tracking-tight">
            TechyBoy AI Platform
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-secondary hover:bg-secondary/80 px-3 py-1.5 text-xs font-semibold text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {/* Title & Overview */}
        <div className="space-y-3 border-b border-border/80 pb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Plain English • Transparent & Developer-Friendly</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Privacy Policy & Feature Usage Rules
          </h1>
          <p className="text-sm text-muted-foreground">
            Last Updated: <strong>{lastUpdated}</strong> • Effective for all PC, Web, Android, and iOS users worldwide.
          </p>
        </div>

        {/* Short & Clear Introduction */}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            <span>Our Privacy Commitment</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            TechyBoy AI Platform is built for modern developers, students, and engineers. We keep our policy short, honest, and easy to understand:
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs text-foreground font-medium">
            <li className="flex items-center gap-2 rounded-lg bg-secondary/40 p-2.5 border border-border/60">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>We never sell or rent your personal information.</span>
            </li>
            <li className="flex items-center gap-2 rounded-lg bg-secondary/40 p-2.5 border border-border/60">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>No hidden third-party tracking scripts or spam cookies.</span>
            </li>
            <li className="flex items-center gap-2 rounded-lg bg-secondary/40 p-2.5 border border-border/60">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Account auth is secured by Google Firebase infrastructure.</span>
            </li>
            <li className="flex items-center gap-2 rounded-lg bg-secondary/40 p-2.5 border border-border/60">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Offline Desktop and Mobile workspaces stay on your device.</span>
            </li>
          </ul>
        </section>

        {/* User Freedom & Responsibility Disclaimer */}
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 sm:p-6 space-y-2.5">
          <h2 className="text-base font-bold text-amber-500 dark:text-amber-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Developer Tooling & User Responsibility Disclaimer</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            TechyBoy AI Platform provides open, high-performance research and web-crawling capabilities. We do not restrict or artificially limit what our tools can synthesize.
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <strong>Your Responsibility:</strong> You are free to explore, clone, reverse-engineer, and synthesize websites for education and development. However, how you choose to use, publish, or deploy the generated code is entirely your own responsibility. TechyBoy and its developers assume no liability for third-party actions or unauthorized usage.
          </p>
        </section>

        {/* Feature-by-Feature Rules */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Feature-by-Feature Rules: How to Use &amp; What NOT to Do
            </h2>
            <p className="text-xs text-muted-foreground">
              Simple, one-rule guidelines for every major tool on our platform.
            </p>
          </div>

          <div className="space-y-4">
            {features.map((feat, index) => {
              const Icon = feat.icon;
              return (
                <div
                  key={index}
                  className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-3 hover:border-border/80 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary border border-border/80 shadow-xs">
                      <Icon className={`h-4 w-4 ${feat.accent}`} />
                    </div>
                    <h3 className="font-bold text-sm sm:text-base text-foreground">
                      {feat.title}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                    {/* How to use */}
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 space-y-1">
                      <span className="font-bold text-emerald-500 dark:text-emerald-400 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        How to Use (Allowed)
                      </span>
                      <p className="text-muted-foreground leading-relaxed">
                        {feat.howToUse}
                      </p>
                    </div>

                    {/* What NOT to do */}
                    <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 space-y-1">
                      <span className="font-bold text-destructive flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        What NOT to Do (Prohibited)
                      </span>
                      <p className="text-muted-foreground leading-relaxed">
                        {feat.whatNotToDo}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Data Storage & Security */}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-bold text-foreground">Data Storage &amp; Encryption</h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            • <strong>API Keys:</strong> Stored strictly as irreversible cryptographic SHA-256 hashes. Your raw API key is displayed once upon creation and never readable in plain text by anyone.
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            • <strong>Account Credentials:</strong> Handled securely by Google Firebase Authentication using industry-standard TLS encryption.
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            • <strong>Local Downloads:</strong> Code downloaded via ZIP or exported to folders stays on your local hard drive under your control.
          </p>
        </section>

        {/* Contact & Uptodown Verification */}
        <section className="rounded-2xl border border-border/80 bg-secondary/30 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground">Need Support or Have Questions?</h3>
            <p className="text-xs text-muted-foreground">
              Official developer repository and contact channels for TechyBoy AI Platform.
            </p>
          </div>
          <a
            href="https://github.com/aqmmarshaikh"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-opacity"
          >
            <span>Developer Contact (GitHub)</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 TechyBoy AI Platform. All rights reserved.</span>
          <div className="flex items-center gap-4 text-[11px]">
            <Link href="/" className="hover:text-foreground transition-colors">
              Home
            </Link>
            <Link href="/dashboard" className="hover:text-foreground transition-colors">
              Dashboard
            </Link>
            <Link href="/privacy" className="text-primary font-semibold">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
