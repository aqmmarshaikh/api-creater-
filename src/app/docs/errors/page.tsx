import React from "react";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ShieldAlert } from "lucide-react";

interface ErrorDoc {
  status: number;
  code: string;
  description: string;
  remediation: string;
}

const ERROR_CATALOG: ErrorDoc[] = [
  {
    status: 401,
    code: "MISSING_API_KEY",
    description: "No API key was supplied in the Authorization or X-API-Key headers.",
    remediation: "Include 'Authorization: Bearer TB_live_...' header in your request.",
  },
  {
    status: 401,
    code: "INVALID_API_KEY",
    description: "The provided API key does not exist or its hash verification failed.",
    remediation: "Verify that you copied the raw secret correctly during key creation.",
  },
  {
    status: 401,
    code: "API_EXPIRED",
    description: "The API key reached its maximum 3-day (72h) lifetime.",
    remediation: "Create a fresh temporary API key from your dashboard.",
  },
  {
    status: 401,
    code: "API_REVOKED",
    description: "The API key was explicitly revoked by the account owner.",
    remediation: "Create a new API key to resume requests.",
  },
  {
    status: 403,
    code: "PERMISSION_DENIED",
    description: "The key lacks the specific permission scope required for this endpoint.",
    remediation: "Create a key with the required permission enabled (e.g. design.read, qna.use).",
  },
  {
    status: 403,
    code: "ACCOUNT_SUSPENDED",
    description: "The user account owning this API key has been restricted.",
    remediation: "Contact support or check account status in developer settings.",
  },
  {
    status: 404,
    code: "SNAPSHOT_UNAVAILABLE",
    description: "The website snapshot bound to this API key was not found or was purged.",
    remediation: "Re-analyze the target website to generate a new snapshot.",
  },
  {
    status: 429,
    code: "API_QUOTA_EXCEEDED",
    description: "The API key consumed all 100 requests of its lifetime quota.",
    remediation: "Generate a replacement API key to obtain a fresh 100-request quota.",
  },
  {
    status: 429,
    code: "API_RATE_LIMITED",
    description: "Short-window burst limiter triggered (>10 requests/min).",
    remediation: "Throttle client requests and respect the 'Retry-After' response header.",
  },
];

export default function DocsErrorsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Errors & Status Codes</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Structured error responses and remediation guidance for TechyBoy API Platform.
        </p>
      </div>

      <div className="rounded-xl border border-border/80 overflow-hidden bg-card/50">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border/80 bg-secondary/30">
              <th className="p-3 font-mono font-semibold text-muted-foreground">HTTP</th>
              <th className="p-3 font-mono font-semibold text-muted-foreground">Error Code</th>
              <th className="p-3 font-semibold text-muted-foreground">Description</th>
              <th className="p-3 font-semibold text-muted-foreground">Remediation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {ERROR_CATALOG.map((err) => (
              <tr key={err.code} className="hover:bg-secondary/20 transition-colors">
                <td className="p-3 font-mono font-bold">
                  <Badge variant={err.status >= 500 ? "destructive" : "outline"} className="text-[11px]">
                    {err.status}
                  </Badge>
                </td>
                <td className="p-3 font-mono font-bold text-foreground">{err.code}</td>
                <td className="p-3 text-muted-foreground">{err.description}</td>
                <td className="p-3 text-foreground">{err.remediation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
