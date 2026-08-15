# AI Provider Gateway & BYOK (Bring Your Own Key) Architecture

## 1. Provider Abstraction Concept
```typescript
export interface AIProvider {
  id: string; // 'gemini' | 'openai' | 'anthropic' | 'deepseek'
  name: string;
  validateCredentials(credential: string): Promise<boolean>;
  generate(prompt: string, options?: AIGenerationOptions): Promise<AIResponse>;
  chat(messages: AIMessage[], options?: AIGenerationOptions): Promise<AIResponse>;
  analyze(dataset: Record<string, unknown>, options?: AIGenerationOptions): Promise<AIResponse>;
}
```

---

## 2. Security of User Credentials
- Users provide their own AI provider API keys (e.g. Google Gemini API keys).
- Raw provider keys are encrypted server-side using AES-256-GCM before saving to Firestore (`aiCredentials/{id}`).
- Provider keys are NEVER exposed to client-side React code, API responses, or error logs.
- The TechyBoy Gateway acts as an authenticated proxy: `Client ──► TechyBoy Gateway ──► Decrypt user credential ──► Call Provider API ──► Sanitize & Return Response`.
