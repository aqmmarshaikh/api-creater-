# API Key Management, Security & 5-Slot Lifecycle System

## 1. Core Principles & Constraints
1. **5-Slot Maximum Limit**: A user can have at most 5 active API keys simultaneously.
2. **100 Requests Quota**: Each key is provisioned with a maximum of 100 requests.
3. **3-Day Lifetime Expiration**: `expiresAt = createdAt + 3 days` (72 hours).
4. **Immediate Deactivation**: Keys transition to `expired` status immediately when either 100 requests are processed or 3 days have elapsed.
5. **No Secret Recovery**: The raw API key (`TB_live_...`) is shown to the user **ONLY ONCE** upon creation. Only a cryptographic SHA-256 hash (`keyHash`) and a masked identifier (`TB_live_••••91KD`) are stored in the database.

---

## 2. API Key Format & Entropy
```
TB_live_ + 32 cryptographically secure random bytes (hex encoded, 64 characters)
Total length: ~72 characters
Prefix: TB_live_
Example: TB_live_8f3b19c2e04d7a81fa392817d84b2c1e7a6f9034dc8e12b4a567c89f0123abcd
```

---

## 3. Cryptographic Storage & Hashing Architecture
```
Raw Key (Created in Server Memory)
   │
   ├─► [ Return to User ONCE via Modal Dialog ]
   │
   ├─► Compute SHA-256(Raw Key) ──► keyHash (Saved to Firestore)
   │
   ├─► Extract keyPrefix: "TB_live_" (Saved to Firestore)
   │
   └─► Extract keyLastFour: "abcd" (Saved to Firestore)
```

Raw secrets are never saved in Firestore, server logs, browser storage (`localStorage`/`sessionStorage`), URLs, or console outputs.

---

## 4. Slot Concurrency Protection
To prevent race conditions where concurrent requests attempt to bypass the 5-slot limit:
- Active slot calculation queries active keys for the user (`status == "active"` AND `now < expiresAt` AND `requestCount < requestLimit`).
- Creation is committed inside an atomic Firestore transaction.
- If active keys >= 5, creation is immediately rejected with `400 SLOT_LIMIT_REACHED`.
