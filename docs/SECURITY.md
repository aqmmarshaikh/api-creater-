# Platform Security & Threat Mitigation Architecture

## 1. Core Security Tenets
- **Least Privilege**: Users only access their own profile (`users/{uid}`) and keys (`apiKeys/{keyId}`).
- **Secret Isolation**: Raw API secrets are generated in ephemeral server memory and shown once. They are never written to disk, database, client caches, or logs.
- **Fail Closed**: In case of database or rate-limiter unavailability, the API Gateway rejects the request with a safe server error rather than letting unauthorized requests pass.
- **No Client Trust**: Never trust `userId`, `role`, `status`, `requestCount`, or `expiresAt` provided by client payloads.

---

## 2. Server-Side Request Forgery (SSRF) Defense (Future Crawler)
When the crawler engine is initialized (Part 5), it strictly blocks:
- Private IP ranges: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `169.254.0.0/16`.
- Cloud metadata endpoints: `http://169.254.169.254/` (AWS/GCP metadata).
- Localhost/Loopback: `localhost`, `0.0.0.0`, `::1`.
- Dynamic DNS rebinding via post-resolution IP checking.

---

## 3. Rate Limiting & Anti-Abuse
- **Token Bucket Algorithm**: 10 requests / minute per API key.
- **Lifetime Limit**: 100 requests per key lifetime.
- **Request ID Tracing**: Unique `req_` UUID attached to all requests and responses for observability without exposing sensitive payload details.
