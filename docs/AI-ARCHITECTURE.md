# Gemini AI Website Understanding Engine Architecture

## 1. Overview & Core Principles

The **TechyBoy Website Understanding Engine** bridges raw website crawl facts with Gemini multimodal reasoning to produce a verified, grounded knowledge dataset.

```mermaid
graph TD
    Snapshot[Website Snapshot] --> Preparation[AI Input Preparation]
    Preparation --> Chunker[Semantic Chunker]
    Chunker --> Provider[Gemini Provider BYOK]
    Provider --> Validator[Structured Output & Schema Validator]
    Validator --> Aggregator[Conflict Resolver & Aggregator]
    Aggregator --> Knowledge[Website Knowledge Dataset]
    Knowledge --> Gateway[Temporary Website Data API]
```

### Authoritative Grounding Rule
- **The crawler is the source of observed facts.**
- **Gemini is an interpretation and reasoning layer.**
- **Crawler observed facts (computed font families, color hexes, DOM headings) unconditionally override any AI hallucination or conflicting inference.**

---

## 2. Pipeline Stages

1. `preparing_data` (0-10%): Snapshot validation, immutability check, partial crawl awareness.
2. `analyzing_structure` (10-30%): Website overview and brand purpose extraction.
3. `understanding_content` (30-60%): Semantic page categorization, section summaries, key facts.
4. `understanding_design` (60-80%): Computed style grounding, color palette interpretation, typography hierarchies.
5. `analyzing_components` (80-90%): UI component inventory classification (Navbar, Hero, Cards, Footer).
6. `building_knowledge` (90-95%): Fact synthesis and source traceability linking.
7. `finalizing` (95-100%): Validation against Zod schemas, artifact persistence in Firestore.

---

## 3. Grounded Q&A Architecture (`/api/v1/ask`)

The Q&A engine operates under strict grounding:
- System prompt separates instructions from `<<<VERIFIED_WEBSITE_KNOWLEDGE>>>`.
- Untrusted website content cannot override system constraints or leak API keys.
- Answers missing from the snapshot knowledge dataset return `Information not found in public website snapshot.`
