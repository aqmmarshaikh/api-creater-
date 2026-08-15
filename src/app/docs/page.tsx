import React from "react";
import Link from "next/link";
import { CodeBlock } from "@/components/ui/code-block";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Terminal, ArrowRight, ShieldCheck, Key, Clock, Activity } from "lucide-react";

export default function DocsOverviewPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">TechyBoy API Platform</h1>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          The developer API platform for website intelligence, computed design tokens, semantic DOM extraction, and grounded AI question answering.
        </p>
      </div>

      {/* Quick Specs Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase flex items-center justify-between">
              <span>Lifetime Quota</span>
              <Activity className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono">100 Requests</div>
            <p className="text-[11px] text-muted-foreground mt-1">Strict cap per generated API key</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase flex items-center justify-between">
              <span>Key Expiration</span>
              <Clock className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono">3 Days (72h)</div>
            <p className="text-[11px] text-muted-foreground mt-1">Automatic revocation after 72 hours</p>
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase flex items-center justify-between">
              <span>Active Slot Limit</span>
              <Key className="h-4 w-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono">5 Active APIs</div>
            <p className="text-[11px] text-muted-foreground mt-1">Slots recover upon key expiration</p>
          </CardContent>
        </Card>
      </div>

      {/* Canonical Base URL */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
          <Terminal className="h-4 w-4 text-primary" />
          API Base URL & Gateway
        </h2>
        <p className="text-xs text-muted-foreground">
          All public API requests must target the versioned <code className="text-foreground font-mono">/v1</code> gateway.
        </p>
        <div className="rounded-lg bg-secondary/50 p-3 font-mono text-xs border border-border/80 flex items-center justify-between">
          <span>http://localhost:3000/api/v1</span>
          <span className="text-[10px] text-muted-foreground uppercase">Version 1.0</span>
        </div>
      </div>

      {/* Authentication Quickstart */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Authentication
        </h2>
        <p className="text-xs text-muted-foreground">
          Authenticate requests by providing your temporary API key in the <code className="text-foreground font-mono">Authorization: Bearer</code> header or <code className="text-foreground font-mono">X-API-Key</code> header.
        </p>

        <CodeBlock
          code={`curl -X GET "http://localhost:3000/api/v1/website" \\
  -H "Authorization: Bearer TB_live_YOUR_SECRET_API_KEY" \\
  -H "Content-Type: application/json"`}
          language="bash"
        />
      </div>

      {/* Navigation Links */}
      <div className="pt-4 flex items-center gap-4">
        <Link href="/docs/api">
          <Button>
            Explore API Endpoints
            <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        </Link>
        <Link href="/dashboard/apis">
          <Button variant="outline">Manage My API Keys</Button>
        </Link>
      </div>
    </div>
  );
}
