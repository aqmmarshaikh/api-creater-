# TechyBoy API Platform - Database Architecture & Schema Specifications

This document outlines both the **Cloud Firestore (NoSQL)** architecture and the comprehensive **Relational SQL (PostgreSQL / MySQL / Spanner)** schema required when connecting SQL storage.

---

## 1. Cloud Firestore Architecture

### Collection: `users`
**Path**: `users/{userId}` (where `userId` == Firebase Auth `uid`)
```json
{
  "uid": "string (Firebase Auth UID)",
  "email": "string",
  "displayName": "string",
  "photoURL": "string | null",
  "role": "user | admin",
  "status": "active | suspended | disabled",
  "apiSlotLimit": 5,
  "activeApiCount": 0,
  "createdAt": "Timestamp (ServerTimestamp)",
  "updatedAt": "Timestamp (ServerTimestamp)",
  "lastLoginAt": "Timestamp (ServerTimestamp)"
}
```

### Collection: `apiKeys`
**Path**: `apiKeys/{apiId}`
```json
{
  "id": "string (UUID / Firestore auto-ID)",
  "userId": "string (Owner UID)",
  "name": "string (Max 64 chars)",
  "description": "string (Max 256 chars)",
  "type": "generic | website | ai",
  "keyPrefix": "TB_live_",
  "keyLastFour": "string (Last 4 chars of secret)",
  "keyHash": "string (SHA-256 hash of raw key)",
  "status": "active | expired | revoked | disabled",
  "permissions": ["string (e.g. generic.read, website.read)"],
  "requestCount": 0,
  "requestLimit": 100,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp",
  "expiresAt": "Timestamp (createdAt + 3 days)",
  "lastUsedAt": "Timestamp | null",
  "revokedAt": "Timestamp | null",
  "disabledAt": "Timestamp | null",
  "metadata": {}
}
```

### Collection: `apiRequests`
**Path**: `apiRequests/{requestId}`
```json
{
  "id": "string (e.g. req_01HX...)",
  "apiId": "string",
  "userId": "string",
  "route": "string (/api/v1/test/auth)",
  "method": "GET | POST",
  "statusCode": 200,
  "latencyMs": 42,
  "ipHash": "string (Anonymized SHA-256)",
  "userAgent": "string",
  "createdAt": "Timestamp"
}
```

---

## 2. Complete Relational SQL Schema (PostgreSQL / MySQL DDL)

If you connect PostgreSQL, Cloud SQL, or Supabase later, execute the following production schema:

```sql
-- Enums
CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE user_status AS ENUM ('active', 'suspended', 'disabled');
CREATE TYPE api_key_status AS ENUM ('active', 'expired', 'revoked', 'disabled');
CREATE TYPE api_key_type AS ENUM ('generic', 'website', 'ai');
CREATE TYPE snapshot_status AS ENUM ('queued', 'crawling', 'processing', 'analyzing', 'ready', 'failed', 'expired');
CREATE TYPE crawl_job_status AS ENUM ('queued', 'running', 'completed', 'partial', 'failed', 'cancelled');

-- 1. Users Table
CREATE TABLE users (
    id VARCHAR(64) PRIMARY KEY, -- Firebase UID
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(100),
    photo_url VARCHAR(512),
    role user_role DEFAULT 'user' NOT NULL,
    status user_status DEFAULT 'active' NOT NULL,
    api_slot_limit INT DEFAULT 5 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_login_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 2. API Keys Table (5 slots per user enforced via trigger/transactions)
CREATE TABLE api_keys (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(64) NOT NULL,
    description VARCHAR(256),
    type api_key_type DEFAULT 'generic' NOT NULL,
    key_prefix VARCHAR(16) DEFAULT 'TB_live_' NOT NULL,
    key_last_four VARCHAR(8) NOT NULL,
    key_hash VARCHAR(128) NOT NULL UNIQUE, -- Indexed for fast O(1) gateway lookup
    status api_key_status DEFAULT 'active' NOT NULL,
    permissions JSONB DEFAULT '["generic.read"]'::jsonb NOT NULL,
    request_count INT DEFAULT 0 NOT NULL,
    request_limit INT DEFAULT 100 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL, -- Created_at + INTERVAL '3 days'
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    disabled_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX idx_api_keys_hash ON api_keys(key_hash);
CREATE INDEX idx_api_keys_status ON api_keys(status);

-- 3. API Requests (Telemetry & Logs)
CREATE TABLE api_requests (
    id VARCHAR(64) PRIMARY KEY, -- req_...
    api_id VARCHAR(64) NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    route VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INT NOT NULL,
    latency_ms INT NOT NULL,
    ip_hash VARCHAR(128),
    error_code VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX idx_api_requests_api_id ON api_requests(api_id);
CREATE INDEX idx_api_requests_created_at ON api_requests(created_at);

-- 4. Website Snapshots
CREATE TABLE website_snapshots (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_url TEXT NOT NULL,
    normalized_url TEXT NOT NULL,
    status snapshot_status DEFAULT 'queued' NOT NULL,
    page_count INT DEFAULT 0,
    asset_count INT DEFAULT 0,
    api_id VARCHAR(64) REFERENCES api_keys(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- 5. Website Pages (Extracted from Crawler)
CREATE TABLE website_pages (
    id VARCHAR(64) PRIMARY KEY,
    snapshot_id VARCHAR(64) NOT NULL REFERENCES website_snapshots(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    path VARCHAR(512) NOT NULL,
    title TEXT,
    status_code INT,
    content_type VARCHAR(100),
    rendered_html_path TEXT,
    screenshot_desktop_path TEXT,
    screenshot_mobile_path TEXT,
    seo_metadata JSONB DEFAULT '{}'::jsonb,
    design_tokens JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 6. Crawl Jobs
CREATE TABLE crawl_jobs (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    snapshot_id VARCHAR(64) NOT NULL REFERENCES website_snapshots(id) ON DELETE CASCADE,
    source_url TEXT NOT NULL,
    status crawl_job_status DEFAULT 'queued' NOT NULL,
    progress INT DEFAULT 0,
    current_stage VARCHAR(64),
    pages_discovered INT DEFAULT 0,
    pages_crawled INT DEFAULT 0,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    error_code VARCHAR(64),
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 7. AI Provider Credentials (User-owned BYOK keys encrypted with AES-GCM)
CREATE TABLE ai_credentials (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL, -- 'gemini', 'openai', 'anthropic'
    label VARCHAR(64) NOT NULL,
    encrypted_key TEXT NOT NULL,
    key_last_four VARCHAR(8) NOT NULL,
    status VARCHAR(16) DEFAULT 'active' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_used_at TIMESTAMPTZ
);

-- 8. Admin Audit Logs
CREATE TABLE admin_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(64) NOT NULL,
    target_type VARCHAR(64),
    target_id VARCHAR(64),
    metadata JSONB DEFAULT '{}'::jsonb,
    request_id VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```
