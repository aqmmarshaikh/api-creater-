# TechyBoy API Platform - Design System & UI Specification

## 1. Aesthetic Direction
- **Developer Console Aesthetic**: Minimalist, sleek, high-information-density, dark mode first with crisp high-contrast surfaces.
- **Surface Elevation**: Deep blacks (`#000000`), dark graphite backgrounds (`#0a0a0a`), elevated card surfaces (`#121212`), subtle hairline borders (`#262626` / `hsl(var(--border))`).
- **Accent & Semantics**:
  - Primary: Pure White / Silver highlights
  - Success: Emerald Green (`#10b981`) for active keys and health indicators
  - Warning: Amber (`#f59e0b`) for approaching quota (e.g. >80 requests)
  - Destructive: Crimson (`#ef4444`) for revoked keys and errors
  - Information/Brand: Electric Cyan / Indigo

---

## 2. Typography Hierarchy
- **Primary Font**: `Geist Sans`, `Inter`, or modern system sans-serif
- **Monospace Font**: `Geist Mono`, `JetBrains Mono`, or `monospace` for all API keys, endpoints, request IDs, timestamps, and JSON payloads.
- **Rules**:
  - No bloated giant hero text in developer views.
  - Consistent compact line heights and tight label spacing.
