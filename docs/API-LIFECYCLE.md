# API Key & Resource Lifecycle Specifications

## 1. Lifecycle State Diagram

```
                 [ User Creates API Key ]
                            │
               (Slot available: Active < 5)
                            ▼
                     ┌──────────────┐
                     │    ACTIVE    │
                     └──────┬───────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
       Requests >= 100             Time >= 3 Days
              │                           │
              └─────────────┬─────────────┘
                            ▼
                     ┌──────────────┐
                     │   EXPIRED    │
                     └──────────────┘
                            │
                 (Slot immediately freed)
                            │
                            ▼
                [ User Creates New Key ]
```

---

## 2. Status Definitions
1. **`active`**: Key is valid for gateway routing. Consumes 1 of 5 user slots.
2. **`expired`**: Triggered when either `requestCount >= 100` OR `now >= expiresAt`. Does NOT consume an active slot. Cannot process any further requests.
3. **`revoked`**: Manually revoked by the user. Permanent state; cannot be un-revoked. Does NOT consume an active slot.
4. **`disabled`**: Administratively or system suspended. Does NOT consume an active slot.
