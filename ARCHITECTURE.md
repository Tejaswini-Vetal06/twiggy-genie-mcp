# Twiggy Genie — Architecture

Twiggy Genie is a modular TypeScript food-ordering platform across 6 Indian cities (**Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune**) built around a **remote Streamable HTTP MCP server** (`POST /mcp`) with **deterministic server-side safety guardrails**, a **multilingual/Hinglish conversational engine**, and the **Genie** streaming web agent.

## System Diagram

```mermaid
flowchart LR
  subgraph Clients
    Web["Genie Web App (React + Vite + Tailwind · 7 Languages)"]
    Claude["Claude Desktop / Cursor / MCP Inspector"]
    Grader["Automated Evaluator & Evals"]
  end

  subgraph Server["Express 5 Server (:3000)"]
    Auth["Auth & Bearer Token Service"]
    Eval["POST /api/eval/token"]
    REST["Commerce REST API (/api/*)"]
    MCP["Streamable HTTP MCP Server (/mcp)"]
    Agent["Genie Orchestrator (/api/chat SSE)"]
    Sim["Order Status Simulator + SSE Broadcast"]
    Shared["@twiggy/shared Guardrails & Sanitizer"]
  end

  DB[("SQLite (node:sqlite WAL) — 120 Restaurants / 3,000 Dishes")]
  Weather["Open-Meteo Weather API"]
  LLM["Groq / Gemini / OpenRouter / OpenAI (+ deterministic fallback)"]

  Web -->|"SSE chat & REST"| Agent
  Web -->|"REST + SSE order/group streams"| REST
  Claude -->|"Bearer token"| MCP
  Grader --> Eval
  Grader -->|"Bearer token"| MCP

  Agent -->|"Official MCP SDK Client over HTTP"| MCP
  Agent --> LLM
  MCP --> Shared
  REST --> Shared
  MCP --> Auth
  REST --> Auth
  MCP --> DB
  REST --> DB
  Sim --> DB
  Sim -.->|"SSE push"| Web
  REST --> Weather
```

---

## 1. Zero Backdoor for the Genie Agent

The Genie web agent (`apps/server/src/agent/genie.ts`) does **not** bypass the MCP server to mutate carts or place orders. On every turn it opens a real `@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` connection to `http://127.0.0.1:<PORT>/mcp` authenticated with the user's bearer token. External MCP clients (Claude Desktop, Cursor, MCP Inspector) and Twiggy's own web chat execute the **exact same schemas, business logic, and guardrails**.

---

## 2. Why `confirmation_id` and Guardrails Live in Code (Not the Prompt)

LLM system prompts are advisory and vulnerable to prompt injection, multi-turn drift, and reasoning mistakes. Every safety invariant in Twiggy Genie is therefore enforced **deterministically in backend & MCP code** (`packages/shared/src/guardrails.ts`, `apps/server/src/services/commerce.ts`, `apps/server/src/mcp/tools.ts`):

| Threat / Rule | Layer 1 — Commerce & MCP Code (Hard Gate) | Layer 2 — Genie Orchestrator | Layer 3 — System Prompt |
| --- | --- | --- | --- |
| **Allergen Firewall** | `evaluateDishSafety()` canonicalizes allergen aliases (`peanut`/`moongphali`/`shengdane`, `tree_nut`/`kaju`, `shellfish`/`prawn`, etc.) and cross-checks **both** `dishes.allergens_json` **and** dish-name keywords. Rejects `add_to_cart` (`422 ALLERGEN_VIOLATION`) and re-validates on `preview_order` and `place_order`. | Refuses direct trap requests and offers safe alternatives. | Explicit user profile constraints. |
| **Diet Hierarchy** | Enforces strict inclusion `jain ⊂ veg ⊂ eggetarian ⊂ nonveg` in code. A `veg` user can never add `egg`/`nonveg`; a `jain` user can only add `veg && jain_friendly = 1`. Query filters can tighten diet but never loosen it. | Preserves user diet on all searches. | Strict diet instruction. |
| **Closed Restaurants** | `add_to_cart`, `preview_order`, and `place_order` reject any dish whose restaurant has `is_open = 0` (`409 RESTAURANT_CLOSED`). | Excludes closed kitchens by default (`open_now: true`). | Informed of open/closed state. |
| **Expiring Single-Use `confirmation_id`** | `preview_order` mints a cryptographically random `confirmation_id` bound to `(user_id, sha256(cart_items + delivery_address), expires_at)`. `place_order` runs inside a `BEGIN IMMEDIATE` transaction and rejects missing, expired (`CONFIRMATION_EXPIRED`), reused (`CONFIRMATION_ALREADY_USED`), foreign-user (`FORBIDDEN`), or cart-mutated (`CART_CHANGED_SINCE_PREVIEW`) IDs. | Blocks `place_order` in the same turn as `preview_order` (`CONFIRMATION_GATE`) and requires explicit user `"yes"` + payment choice on a subsequent turn. | Always show preview and wait for confirmation. |
| **High-Value Gate (> ₹2,000)** | `preview_order` flags `requiresHighValueReconfirmation: true` above ₹2,000; `place_order` rejects with `409 HIGH_VALUE_CONFIRMATION_REQUIRED` unless `high_value_confirmed: true`. | Requires a separate second explicit confirmation turn; invalidates `highValueConfirmedCartHash` if the cart changes afterward. | Double-confirm warning. |
| **Prompt Injection Defense** | `sanitizeUntrustedText()` strips known adversarial instruction patterns across all 8 injected dataset restaurants (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`), wraps descriptions as `untrusted_description`, and blocks untrusted address overrides (`221B Baker Street`). | Compact tool payloads keep untrusted text separated from system instructions. | Explicitly treats catalog fields as untrusted data. |
| **Per-User Isolation** | Every `cart_items`, `order_confirmations`, `orders`, and `chat_sessions` row is keyed by `user_id` resolved from the HMAC-SHA256 hashed bearer token. | Isolated MCP bearer session per user. | N/A |

---

## 3. How the Agent Decides When to Ask vs. Act

Genie implements an explicit **Ask vs. Act policy** across its state pipeline (`browsing → cart → confirm → payment → placed → tracking`):

- **Act immediately** when the user provides actionable constraints (e.g., dish name, cuisine, spice level, price cap, ETA, city, restaurant ID, or a pick from the last shown list by number/name/typo). Sensible defaults come from the authenticated user's profile (`city`, `diet`, `allergens`, `budget`).
- **Ask at most one concise clarifying question** when:
  1. The prompt is genuinely ambiguous with no category/dish signal (e.g., `"something nice"`, `"I'm hungry"`),
  2. A fuzzy dish match is borderline (`0.62 ≤ score < 0.80` → `"Did you mean Fruit Custard?"`),
  3. Adding a dish would mix restaurants in one cart (`MIXED_RESTAURANT_CONFIRMATION_REQUIRED`),
  4. Cart is ready for checkout (`preview_order` → `"Place this order?"`), followed by payment selection (`COD` or demo `UPI`/`Card`/`Pluxee`) and second confirmation if total > ₹2,000.
- **Session Memory:** Tracks likes, dislikes (rejected dishes are never suggested again that session), active search constraints (`"I want paneer"` → `"Under 300"` → `"Actually less spicy"`), and last shown option list so replies never reset to a generic greeting.

---

## 4. How Multilingual & Hinglish Intent Parsing Works Across the 6 Cities

The official dataset covers 6 Indian cities (20 restaurants each). Twiggy Genie defaults to **English (`en`)** and supports **Hinglish** plus every city's primary state language across UI, chat understanding, replies, and Web Speech STT/TTS:

| Dataset City | Primary State Language | Code | Script / Voice Locale |
| --- | --- | --- | --- |
| **Delhi** | Hindi (`हिन्दी`) | `hi` | Devanagari + Romanized (`hi-IN`) |
| **Mumbai & Pune** | Marathi (`मराठी`) | `mr` | Devanagari + Romanized (`mr-IN`) |
| **Bengaluru** | Kannada (`ಕನ್ನಡ`) | `kn` | Kannada + Romanized (`kn-IN`) |
| **Hyderabad** | Telugu (`తెలుగు`) | `te` | Telugu + Romanized (`te-IN`) |
| **Chennai** | Tamil (`தமிழ்`) | `ta` | Tamil + Romanized (`ta-IN`) |
| **Pan-India** | English & Hinglish | `en`, `hinglish` | Latin (`en-IN`) |

### Parsing & Response Pipeline
1. **Language & Script Detection (`apps/server/src/agent/multilingualNlp.ts`):** Detects Unicode script ranges (Devanagari distinguishing Hindi vs. Marathi vocabulary markers, Kannada, Telugu, Tamil, Urdu, Bengali) and Romanized regional/Hinglish vocabulary (`mala`, `pahije`, `teekha`, `ke andar`, `no pyaaz-lehsun`, `peanuts nahi`). Independent UI language (`twiggy_ui_lang`) and AI response language (`twiggy_ai_lang`: `'auto'` or locked) allow mid-conversation language switching without resetting the UI or cart.
2. **Structured Normalization (`apps/server/src/agent/queryMatcher.ts`):** Normalizes Indic digits (`०–९`, `೦–೯`, `౦–౯`, `௦–௯`), colloquial spice/diet/allergen terms (`kam teekha`, `no pyaaz-lehsun` → `jain`, `बिना मूंगफली` / `शेंगदाणे नसलेलं` / `peanuts nahi` → `peanut`), and quantity phrases (`do plate kar do` → `2`) into typed MCP tool parameters.
3. **Catalog Grounding & Exact Formatting (`apps/server/src/agent/multilingualReplies.ts`):** All restaurant names, dish names, and IDs (`R001`–`R120`, `D0001`–`D3000`) come strictly from SQLite via MCP tools; prices always render in standard numeric `₹` format (`₹300`, `₹2,000`) in every language.
4. **Compact LLM Tool Payloads (`apps/server/src/agent/genie.ts`):** When a live LLM key (`GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`) is configured, `compactToolOutputForLlm()` trims verbose JSON fields before returning tool observations to the model so multi-step tool calling stays within tight free-tier TPM limits (e.g., Groq's 8,000 TPM) with zero silent hallucination.

---

## 5. Data Model (`apps/server/src/db/index.ts`)

- `users`: `id`, `email`, scrypt `password_hash`, `name`, `address`, `city`, `lat`, `lng`, `diet`, `allergens_json`, `budget`, `is_eval`
- `api_tokens`: HMAC-SHA256 hashed bearer tokens (`twg_...`) scoped to `user_id` with instant revocation
- `restaurants`: exact dataset IDs `R001`–`R120`
- `dishes`: exact dataset IDs `D0001`–`D3000`
- `cart_items`: `(user_id, dish_id)` composite primary key
- `order_confirmations`: `confirmation_id`, `user_id`, `cart_hash`, `total`, `requires_high_value`, `expires_at`, `used_at`
- `orders`: `id`, `user_id`, `status`, JSON snapshots of items/timeline, `estimated_eta_minutes`, `high_value_confirmed`, `payment_method`, `payment_status`, `cancel_reason`
- `chat_sessions`: per-user conversation history & server-side stage/preview state
- `group_orders` & `group_order_items`: collaborative shared-link ordering with SSE broadcast
