# Gemini Integration & BYOK Security

## 1. Bring-Your-Own-Key (BYOK) Model

The TechyBoy platform does not assume a single shared Gemini key for all users. Users provide their own Gemini API key through secure account configuration.

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Server as TechyBoy Server
    participant Gemini as Google Generative AI

    User->>Frontend: Enter Gemini API Key
    Frontend->>Server: POST /api/settings/ai-key (HTTPS)
    Server->>Server: Encrypt at rest (AES-256-GCM)
    Server-->>Frontend: Status: Connected (Masked)
    Note over Frontend: Raw secret never returned to client

    Server->>Gemini: generateContent (Decrypted server-side only)
    Gemini-->>Server: Structured JSON
    Server-->>Frontend: Grounded Knowledge Dataset
```

## 2. Key Protections
- **No Client Readback**: Stored as ciphertext, never displayed again after initial entry.
- **Redaction from Logs**: Stripped from request logs and error traces.
- **Provider Abstraction**: Interfaced via `AIProvider` (`GeminiProvider`).
