import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const openApiSpec = {
    openapi: "3.0.3",
    info: {
      title: "TechyBoy Temporary Website Data & AI Platform API",
      version: "v1.0.0",
      description:
        "Official developer API for accessing grounded website intelligence, design tokens, DOM hierarchy, and snapshot-grounded AI knowledge.",
      contact: {
        name: "TechyBoy API Platform Support",
        url: "https://techyboy.dev",
      },
    },
    servers: [
      {
        url: "http://localhost:3000/api/v1",
        description: "Local Development Server",
      },
      {
        url: "https://api.techyboy.dev/v1",
        description: "Production Gateway",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Enter your temporary API key (e.g. TB_live_...)",
        },
        ApiKeyHeader: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "Alternative X-API-Key header",
        },
      },
      schemas: {
        StandardSuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            data: { type: "object" },
            meta: {
              type: "object",
              properties: {
                requestId: { type: "string", example: "req_01J8F923ABCD" },
                apiVersion: { type: "string", example: "v1" },
                snapshotId: { type: "string" },
                quota: {
                  type: "object",
                  properties: {
                    limit: { type: "integer", example: 100 },
                    used: { type: "integer", example: 1 },
                    remaining: { type: "integer", example: 99 },
                  },
                },
                timestamp: { type: "string", format: "date-time" },
              },
            },
          },
        },
        StandardErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: {
                code: { type: "string", example: "API_QUOTA_EXCEEDED" },
                message: { type: "string", example: "This API key has reached its 100-request lifetime quota limit." },
              },
            },
            meta: {
              type: "object",
              properties: {
                requestId: { type: "string" },
                timestamp: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
    },
    security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
    paths: {
      "/website": {
        get: {
          summary: "Get Website Overview",
          description: "Returns high-level website snapshot metadata, brand description, and discovered pages.",
          responses: {
            200: {
              description: "Successful snapshot retrieval",
              content: { "application/json": { schema: { $ref: "#/components/schemas/StandardSuccessResponse" } } },
            },
            401: { description: "Invalid or expired API key" },
            403: { description: "Missing website.read permission" },
            404: { description: "Snapshot unavailable" },
          },
        },
      },
      "/pages": {
        get: {
          summary: "List Crawled Pages",
          description: "Returns pages analyzed within this snapshot with purpose and summaries.",
          parameters: [
            {
              name: "limit",
              in: "query",
              required: false,
              schema: { type: "integer", default: 20, maximum: 50 },
            },
          ],
          responses: {
            200: { description: "List of pages" },
          },
        },
      },
      "/content": {
        get: {
          summary: "Get Content & Headings",
          description: "Returns structured headings, paragraphs, buttons, lists, and FAQs.",
          responses: {
            200: { description: "Extracted website content" },
          },
        },
      },
      "/design": {
        get: {
          summary: "Get Design Tokens & Styles",
          description: "Returns color palette, computed typography tokens, container spacing, and border radii.",
          responses: {
            200: { description: "Design tokens" },
          },
        },
      },
      "/seo": {
        get: {
          summary: "Get SEO & Social Metadata",
          description: "Returns title tags, meta descriptions, OpenGraph, Twitter Cards, and Schema.org types.",
          responses: {
            200: { description: "SEO metadata" },
          },
        },
      },
      "/media": {
        get: {
          summary: "Get Discovered Media",
          description: "Returns images, SVGs, icons, and videos with dimensions.",
          responses: {
            200: { description: "Media assets" },
          },
        },
      },
      "/technology": {
        get: {
          summary: "Get Technology Stack",
          description: "Returns detected web frameworks, libraries, analytics, and CDNs.",
          responses: {
            200: { description: "Detected technologies" },
          },
        },
      },
      "/navigation": {
        get: {
          summary: "Get Navigation Hierarchy",
          description: "Returns menu links, dropdown hierarchies, and footer navigation.",
          responses: {
            200: { description: "Navigation menu tree" },
          },
        },
      },
      "/responsive": {
        get: {
          summary: "Get Responsive Observations",
          description: "Returns layout adaptations across desktop, tablet, and mobile viewports.",
          responses: {
            200: { description: "Responsive observations" },
          },
        },
      },
      "/components": {
        get: {
          summary: "Get Component Inventory",
          description: "Returns classified UI components (Navbar, Hero, Cards, Footer, etc.).",
          responses: {
            200: { description: "Component inventory" },
          },
        },
      },
      "/knowledge": {
        get: {
          summary: "Get Grounded Knowledge Facts",
          description: "Returns structured facts with source DOM / style evidence references.",
          responses: {
            200: { description: "Knowledge facts dataset" },
          },
        },
      },
      "/ask": {
        post: {
          summary: "Ask Website Question (Grounded Q&A)",
          description: "Answers natural language questions strictly grounded in the analyzed website snapshot.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["question"],
                  properties: {
                    question: { type: "string", example: "What primary services does this company provide?" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Grounded answer with evidence sources" },
            400: { description: "Invalid question format" },
            429: { description: "Quota exceeded or rate limited" },
          },
        },
      },
    },
  };

  return NextResponse.json(openApiSpec, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
