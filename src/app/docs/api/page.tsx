"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { Terminal, Shield, Sparkles } from "lucide-react";

interface EndpointDoc {
  method: "GET" | "POST";
  path: string;
  scope: string;
  title: string;
  description: string;
  body?: string;
  response: string;
}

const ENDPOINTS: EndpointDoc[] = [
  {
    method: "GET",
    path: "/website",
    scope: "website.read",
    title: "Get Website Overview",
    description: "Returns general website snapshot metadata, detected technologies, and brand summary.",
    response: `{
  "success": true,
  "data": {
    "website": {
      "id": "web_88f921",
      "url": "https://example.com",
      "domain": "example.com",
      "title": "Example Domain",
      "pageCount": 5
    },
    "summary": {
      "websiteName": "Example Domain",
      "websitePurpose": "Public documentation and demonstration domain.",
      "brandDescription": "Domain used for illustrative examples in documents."
    }
  },
  "meta": {
    "requestId": "req_01J8F923ABCD",
    "apiVersion": "v1",
    "quota": { "limit": 100, "used": 1, "remaining": 99 }
  }
}`,
  },
  {
    method: "GET",
    path: "/pages",
    scope: "pages.read",
    title: "List Crawled Pages",
    description: "Returns all discovered and analyzed pages within this website snapshot.",
    response: `{
  "success": true,
  "data": {
    "pages": [
      {
        "pageId": "pg_home",
        "url": "https://example.com/",
        "title": "Home",
        "pageType": "homepage",
        "purpose": "Introduce platform and features"
      }
    ],
    "pagination": { "total": 1, "limit": 20 }
  }
}`,
  },
  {
    method: "GET",
    path: "/content",
    scope: "content.read",
    title: "Get Content & Headings",
    description: "Returns structured headings (H1-H6), paragraphs, buttons, forms, and FAQs.",
    response: `{
  "success": true,
  "data": {
    "headings": [{ "level": 1, "text": "Example Domain", "pageId": "pg_home" }],
    "paragraphs": [{ "text": "This domain is established to be used for illustrative examples...", "pageId": "pg_home" }],
    "buttons": [{ "text": "More Information", "href": "https://www.iana.org/domains/example" }],
    "stats": { "totalHeadings": 1, "totalParagraphs": 1, "totalButtons": 1 }
  }
}`,
  },
  {
    method: "GET",
    path: "/design",
    scope: "design.read",
    title: "Get Design Tokens & Styles",
    description: "Returns computed color palettes, primary font families, spacing tokens, and border radii.",
    response: `{
  "success": true,
  "data": {
    "design": {
      "colorSystem": {
        "primary": { "value": "#2563eb", "confidence": "verified" },
        "palette": [{ "hex": "#2563eb" }, { "hex": "#0f172a" }]
      },
      "typography": {
        "primaryFontFamily": { "name": "Inter", "confidence": "verified", "source": "crawler" },
        "scaleObserved": ["14px", "16px", "24px", "32px"]
      },
      "spacing": { "containerWidth": "1200px" },
      "componentStyles": { "borderRadius": "8px" }
    }
  }
}`,
  },
  {
    method: "GET",
    path: "/seo",
    scope: "seo.read",
    title: "Get SEO & Social Meta",
    description: "Returns title tags, meta descriptions, canonical URLs, robots directives, and OpenGraph tags.",
    response: `{
  "success": true,
  "data": {
    "seo": [
      {
        "pageId": "pg_home",
        "url": "https://example.com/",
        "canonical": "https://example.com/",
        "openGraph": { "title": "Example Domain", "type": "website" },
        "twitter": { "card": "summary_large_image" }
      }
    ]
  }
}`,
  },
  {
    method: "GET",
    path: "/technology",
    scope: "technology.read",
    title: "Get Technology Stack",
    description: "Returns detected web frameworks, libraries, hosting CDNs, and font providers.",
    response: `{
  "success": true,
  "data": {
    "technologies": [
      { "name": "Next.js", "category": "framework", "confidence": "high" },
      { "name": "Tailwind CSS", "category": "css_framework", "confidence": "high" }
    ]
  }
}`,
  },
  {
    method: "POST",
    path: "/ask",
    scope: "qna.use",
    title: "Ask Website Question (Grounded Q&A)",
    description: "Answers natural language questions strictly grounded in the analyzed snapshot knowledge.",
    body: `{
  "question": "What is the primary font and purpose of this website?"
}`,
    response: `{
  "success": true,
  "data": {
    "question": "What is the primary font and purpose of this website?",
    "answer": "The primary typography observed is 'Inter' (source: computed DOM styles), and the website purpose is providing illustrative example domain documentation.",
    "sources": [
      { "statement": "font-family: Inter" },
      { "statement": "This domain is established to be used for illustrative examples..." }
    ],
    "confidence": "verified"
  }
}`,
  },
  {
    method: "POST",
    path: "/ai/gemini",
    scope: "generic.read",
    title: "Secure Gemini API Gateway Proxy",
    description: "Routes requests securely through TechyBoy Gateway with server-enforced quota, rate limits, and real-time telemetry.",
    body: `{
  "model": "gemini-1.5-flash",
  "contents": [
    {
      "role": "user",
      "parts": [{ "text": "Explain quantum computing in one simple sentence." }]
    }
  ]
}`,
    response: `{
  "success": true,
  "data": {
    "provider": "gemini",
    "model": "gemini-1.5-flash",
    "text": "Quantum computing uses quantum mechanics to process complex information exponentially faster than classical computers.",
    "usage": {
      "inputTokens": 12,
      "outputTokens": 18,
      "totalTokens": 30
    }
  },
  "meta": {
    "requestId": "req_01J8F923GEMINI",
    "apiVersion": "v1",
    "quota": { "limit": 100, "used": 2, "remaining": 98 },
    "latencyMs": 840,
    "timestamp": "2026-08-20T00:00:00.000Z"
  }
}`,
  },
];

export default function ApiReferencePage() {
  const [selectedLang, setSelectedLang] = useState<"curl" | "js" | "node" | "python">("curl");

  const getCodeSnippet = (endpoint: EndpointDoc, lang: "curl" | "js" | "node" | "python", userKey?: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const url = `${origin}/api/v1${endpoint.path}`;
    const cleanKey = userKey || "TB_live_YOUR_KEY";

    if (lang === "curl") {
      if (endpoint.method === "POST") {
        return `curl -X POST "${url}" \\\n  -H "X-API-Key: ${cleanKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '${endpoint.body || "{}"}'`;
      }
      return `curl -X GET "${url}" \\\n  -H "X-API-Key: ${cleanKey}"`;
    }

    if (lang === "js") {
      if (endpoint.method === "POST") {
        return `const response = await fetch("${url}", {\n  method: "POST",\n  headers: {\n    "X-API-Key": "${cleanKey}",\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify(${endpoint.body || "{}"}),\n});\n\nconst data = await response.json();\nconsole.log(data);`;
      }
      return `const response = await fetch("${url}", {\n  headers: {\n    "X-API-Key": "${cleanKey}",\n  },\n});\n\nconst data = await response.json();\nconsole.log(data);`;
    }

    if (lang === "node") {
      return `// Standard Node 18+ native fetch\nconst response = await fetch("${url}", {\n  method: "${endpoint.method}",\n  headers: {\n    "X-API-Key": process.env.TB_API_KEY || "${cleanKey}",\n    "Content-Type": "application/json",\n  },\n  ${endpoint.body ? `body: JSON.stringify(${endpoint.body}),\n` : ""}});\n\nconst data = await response.json();\nconsole.log(data);`;
    }

    if (lang === "python") {
      return `import os\nimport requests\n\napi_key = os.environ.get("TB_API_KEY", "${cleanKey}")\nheaders = {\n    "X-API-Key": api_key,\n    "Content-Type": "application/json"\n}\n\n${
        endpoint.method === "POST"
          ? `payload = ${endpoint.body || "{}"}\nresponse = requests.post("${url}", headers=headers, json=payload)`
          : `response = requests.get("${url}", headers=headers)`
      }\n\nprint(response.status_code)\nprint(response.json())`;
    }

    return "";
  };

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">API Reference</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Comprehensive specifications, required scopes, and executable client examples.
        </p>
      </div>

      {/* Language Switcher */}
      <div className="flex items-center gap-2 border-b border-border/80 pb-3">
        <span className="text-xs text-muted-foreground font-mono mr-2">Language:</span>
        {(["curl", "js", "node", "python"] as const).map((lang) => (
          <button
            key={lang}
            onClick={() => setSelectedLang(lang)}
            className={`px-3 py-1 rounded-md text-xs font-mono transition-colors ${
              selectedLang === lang
                ? "bg-primary/20 text-primary font-bold border border-primary/40"
                : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
            }`}
          >
            {lang.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Endpoints List */}
      <div className="space-y-8">
        {ENDPOINTS.map((endpoint) => (
          <div key={endpoint.path} className="rounded-xl border border-border/80 bg-card/40 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Badge
                  variant={endpoint.method === "GET" ? "outline" : "default"}
                  className="font-mono font-bold text-xs"
                >
                  {endpoint.method}
                </Badge>
                <code className="text-sm font-bold font-mono text-foreground">{endpoint.path}</code>
              </div>

              <div className="flex items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                <Badge variant="outline" className="text-[11px] font-mono">
                  {endpoint.scope}
                </Badge>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-foreground">{endpoint.title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{endpoint.description}</p>
            </div>

            {/* Request Code Block */}
            <div>
              <span className="text-[11px] font-mono text-muted-foreground block mb-1.5 uppercase">
                Example Request ({selectedLang.toUpperCase()})
              </span>
              <CodeBlock
                code={getCodeSnippet(endpoint, selectedLang)}
                language={selectedLang === "python" ? "python" : selectedLang === "curl" ? "bash" : "javascript"}
              />
            </div>

            {/* Response Code Block */}
            <div>
              <span className="text-[11px] font-mono text-muted-foreground block mb-1.5 uppercase">
                Example Response (200 OK)
              </span>
              <CodeBlock code={endpoint.response} language="json" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
