# TechyBoy API Gateway (`/api/v1/*`) Architecture

## 1. Overview
The TechyBoy API Gateway is the high-performance, secure entry point for all external applications consuming platform capabilities.

```
External Consumer ──► [ X-API-Key Header ] ──► Gateway Middleware ──► Target Service
```

---

## 2. Authentication & Verification Flow

1. **Header Extraction**: Extracts `X-API-Key` (rejects requests with missing or multiple keys).
2. **Format Validation**: Ensures key starts with `TB_live_` and satisfies length requirements.
3. **Cryptographic Lookup**: Derives `SHA-256(rawKey)` and performs direct index lookup on `apiKeys` collection where `keyHash == computedHash`.
4. **Account & Key Status Check**:
   - Owner user status must be `active`.
   - Key status must be `active`.
   - Server timestamp must be `< expiresAt`.
   - `requestCount` must be `< requestLimit` (100).
5. **Short-Window Rate Limiting**: Token Bucket / Sliding Window algorithm limits traffic to **10 requests/minute per key**.
6. **Atomic Quota Increment**: Quota is atomically incremented by 1 inside a database transaction.
7. **Permission Check**: Verifies that the key's permissions include the required scope (e.g. `generic.read`, `website.read`).
8. **Service Dispatch**: Dispatches to the target endpoint (e.g. `/api/v1/test/auth`).
9. **Safe Telemetry & Headers**: Attaches `X-Request-ID`, `X-RateLimit-*`, and `X-API-Quota-*` headers to the sanitized JSON response.

---

## 3. Standardized Error Response Contract

```json
{
  "success": false,
  "error": {
    "code": "API_QUOTA_EXCEEDED",
    "message": "This API key has reached its 100-request lifetime limit."
  },
  "requestId": "req_01HX..."
}
```

### Error Code Matrix
| HTTP Status | Error Code | Description |
|---|---|---|
| `401 Unauthorized` | `INVALID_API_KEY` | Missing, malformed, or invalid API key |
| `401 Unauthorized` | `API_REVOKED` | Key has been revoked by owner |
| `401 Unauthorized` | `API_EXPIRED` | 3-day lifetime ended or request limit reached |
| `403 Forbidden` | `ACCOUNT_SUSPENDED` | Account owner is currently suspended |
| `403 Forbidden` | `INSUFFICIENT_PERMISSIONS` | Missing required scope for the endpoint |
| `429 Too Many Requests` | `RATE_LIMITED` | Exceeded 10 req/min short-window limit |
| `429 Too Many Requests` | `API_QUOTA_EXCEEDED` | Exceeded 100 requests lifetime limit |

---

## 4. Verification Endpoint Example

```bash
curl -X GET "http://localhost:3000/api/v1/test/auth" \
  -H "X-API-Key: TB_live_YOUR_ACTUAL_KEY"
```
