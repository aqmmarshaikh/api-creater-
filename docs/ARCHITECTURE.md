# TechyBoy API Platform - System Architecture

## 1. Executive Summary & Core Engineering Philosophy
TechyBoy API Platform is a production-grade SaaS developer platform designed to enable authenticated developers to generate, monitor, rate-limit, and safely execute API keys under strict quotas and life-cycle policies.

### Core Non-Negotiable Product Rules:
1. **5-Slot Maximum Limit**: Each user can have a maximum of 5 active API slots at any given time.
2. **100 Requests Quota**: Each generated API key is valid for a maximum of 100 requests.
3. **3-Day Maximum Lifetime**: Each generated API key expires exactly 3 days (72 hours) after creation.
4. **Immediate Expiration on Condition**: Reaching 100 requests OR 3 days immediately marks the API key as `expired` and prevents further execution.
5. **Slot Recovery**: Expired or Revoked API keys do not consume active slots, allowing the user to create a new key within their 5-slot allowance.
6. **No Fake Data / No Placeholders**: Every metric, state, and key corresponds to authoritative server-side state.

---

## 2. Layered Architecture Overview

```
┌────────────────────────────────────────────────────────┐
│                   Client Layer (UI)                    │
│   Next.js App Router, Tailwind CSS, Vercel Design     │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│              Client State & React Context               │
│   AuthContext, Firebase Web SDK Auth & User Listeners  │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│             Server Actions & API Routes                │
│   /api/v1/* (Public Gateway), /api/auth/*              │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                    Domain Services                     │
│   ApiKeyService, GatewayService, UserService, Audit    │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│             Repositories & Data Access                 │
│   ApiKeyRepository, UserRepository, Firebase Admin     │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                   Storage Systems                      │
│   Cloud Firestore (NoSQL) & Relational SQL Storage     │
└────────────────────────────────────────────────────────┘
```

---

## 3. Request Pipeline & Gateway Sequence

```
External Client
       │ (Header: X-API-Key)
       ▼
[ Gateway Entry: /api/v1/* ]
       │
       ├─► 1. Request ID Generation (req_...)
       ├─► 2. API Key Extraction & Format Check (TB_live_...)
       ├─► 3. Key Hash Verification (SHA-256 direct index lookup)
       ├─► 4. Account Status Check (active vs suspended/disabled)
       ├─► 5. Key Status & Expiration Check (now < expiresAt)
       ├─► 6. Short-Window Rate Limiting (Token Bucket: 10 req/min)
       ├─► 7. Atomic Lifetime Quota Reservation (requestCount < 100)
       ├─► 8. Permission Verification (e.g., website.read, generic.read)
       ├─► 9. Service Dispatcher (Generic / Website / AI Router)
       ├─► 10. Execution & Latency Measurement
       └─► 11. Safe Response & Header Attachment (X-Request-ID, Quota Headers)
```

---

## 4. Module Decomposition & Implementation Roadmap

| Module | Purpose | Status |
|---|---|---|
| **AUTH & USERS** | Firebase Auth, Profile provisioning, Role verification | **IMPLEMENTED (Part 1-2)** |
| **API_KEYS** | 5-Slot engine, One-time key display, SHA-256 hash storage | **IMPLEMENTED (Part 3)** |
| **API_GATEWAY** | `X-API-Key` auth, Token Bucket rate limiting, Atomic quota | **IMPLEMENTED (Part 4)** |
| **WEBSITE_CRAWLER** | Playwright headless worker, sitemap parser, SSRF protection | PLANNED (Part 5-6) |
| **AI_PROVIDERS** | Gemini & Multi-provider gateway, user credential encryption | PLANNED (Part 7-9) |
| **LOGS & ANALYTICS** | Request telemetry, latency aggregation, admin audit | PLANNED (Part 10-11) |
| **SECURITY & SHIELD** | Advanced IP reputation, automated threat mitigation | PLANNED (Part 12) |
