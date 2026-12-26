# AI Usage & Verification Disclosure — Twiggy Genie MCP

In accordance with the **India AI Open Round 2** guidelines, this document transparently discloses how AI tools and LLMs were used during development and inside the running application.

---

## 1. Runtime AI Models Inside Twiggy Genie

| Component | Model / Provider | Purpose | Fallback Behavior |
|---|---|---|---|
| **Genie Conversational Agent** (`apps/server/src/agent/llm.ts`) | Configurable via `.env`: **Groq (`openai/gpt-oss-120b` / `llama-3.3-70b-versatile`)**, **Google Gemini (`gemini-2.5-flash`)**, **OpenRouter**, or **OpenAI (`gpt-4o-mini`)** | Multi-turn natural-language intent understanding, multilingual/Hinglish responses, and MCP tool-calling orchestration | Transparently falls back to a deterministic MCP planner (`fallback`) if no API key is configured or if an upstream provider hits rate limits — preserving 0 constraint violations. |
| **Voice Speech-to-Text** (`apps/server/src/routes/voice.ts`) | **Groq Whisper (`whisper-large-v3-turbo`)** or **OpenAI (`whisper-1`)** | Multilingual microphone transcription (English, Hinglish, Hindi, Marathi, Kannada, Telugu, Tamil) across all browsers | Automatically falls back to browser Web Speech API (`SpeechRecognition`) if no server STT key is configured. |
| **Voice Text-to-Speech** (`apps/web/src/hooks/useVoice.ts`) | Browser Web Speech Synthesis (`window.speechSynthesis`) | Spoken replies in the user's selected language (local-first OS voice matching) | Gracefully disabled if browser lacks speech synthesis. |

**Important Safety Boundary:** Neither the runtime LLM nor any prompt is trusted as the sole enforcement layer for allergens, diets, closed kitchens, budgets, `> ₹2,000` confirmations, or prompt-injection defense. Every safety invariant is enforced deterministically in TypeScript backend & MCP server code.

---

## 2. AI Coding Assistance During Development

AI coding assistants were used as engineering accelerators for:
- Scaffolding TypeScript monorepo boilerplate (`packages/shared`, `apps/server`, `apps/web`), React UI components, and Tailwind CSS theme tokens.
- Drafting multilingual localization dictionaries (`apps/web/src/i18n/translations.ts`) across 7 Indian language modes and regional food/allergen synonym tables.
- Generating SVG architecture diagrams (`docs/images/`) and expanding unit, integration, and security test cases.

### Human Engineering & Verification Discipline
Every generated module, security rule, database migration, and test was verified directly against live execution:
- **Zero fabricated metrics:** All reported numbers come from actual local and GitHub Actions CI runs (`npm run typecheck`, `npm run build`, `npm test`, `npm run eval`, and `npm run verify:grader`).
- **Real bugs caught & fixed via testing:** Documented transparently in `README.md` (Hinglish `"do plate kar do"` edit collision, Groq 8,000 TPM payload compaction, broad-craving Ask-vs-Act boundary, double-mutation guard on HTTP 429, Neon serverless scale-to-zero `ECONNRESET` recovery, and Whisper silence-hallucination filtering).
