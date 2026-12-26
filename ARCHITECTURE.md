<div align="center">

# 🏗️ Twiggy Genie — AI Food Ordering over MCP (System Architecture)
### Order Food from Any AI Assistant over MCP · Code-Level Guardrails · Ask-vs-Act Orchestration · 7-Language Voice & 6-City Localization

[System Topology](#system-topology) · [Zero-Backdoor MCP](#zero-backdoor) · [Why Guardrails Live in Code](#code-guardrails) · [Ask vs. Act Policy](#ask-vs-act) · [Multilingual & 6-City Parsing](#multilingual-pipeline) · [Data Model](#data-model) · [Back to README](README.md)

</div>

---

<a id="system-topology"></a>
## 🗺️ System Topology

Twiggy Genie is a lightweight **AI Food-Ordering Chatbot powered by MCP** combining three clean pieces (`packages/shared`, `apps/server`, `apps/web`) serving **120 restaurants** and **3,000 dishes** across **Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune**:

<p align="center">
  <img src="docs/images/system-architecture.jpg" alt="Twiggy Genie End-to-End MCP Commerce Architecture" width="100%" />
</p>

<details>
<summary><strong>📐 View Interactive Mermaid Source (System Topology)</strong></summary>

```mermaid
flowchart LR
  subgraph Clients["MCP & Web Clients"]
    Web["Genie Web App<br/>(React + Vite + Tailwind · 7 Languages)"]
    Ext["Claude Desktop / Cursor<br/>/ MCP Inspector"]
    Grader["Automated Evaluator<br/>& 46-Case Eval Harness"]
  end

  subgraph Server["Express 5 Server (:3000)"]
    Auth["Auth & HMAC Bearer<br/>Token Service"]
    Eval["POST /api/eval/token"]
    REST["Commerce REST API<br/>(/api/*)"]
    MCP["Streamable HTTP MCP<br/>Server (POST /mcp)"]
    Agent["Genie Orchestrator<br/>(/api/chat SSE)"]
    Sim["Order Lifecycle Simulator<br/>+ SSE Broadcaster"]
    Shared["@twiggy/shared<br/>Guardrails & Sanitizer"]
  end

  DB[("Neon PostgreSQL<br/>120 Restaurants · 3,000 Dishes")]
  Weather["Open-Meteo API<br/>(Live 6-City Weather)"]
  LLM["Groq / Gemini / OpenRouter / OpenAI<br/>(+ deterministic fallback)"]

  Web -->|"SSE chat + REST"| Agent
  Web -->|"REST + SSE orders/groups"| REST
  Ext -->|"Bearer token"| MCP
  Grader -->|"1. Mint token"| Eval
  Grader -->|"2. Bearer token"| MCP

  Agent -->|"Official MCP SDK Client<br/>over HTTP /mcp"| MCP
  Agent --> LLM
  Agent --> Weather
  MCP --> Shared
  REST --> Shared
  MCP --> Auth
  REST --> Auth
  MCP --> DB
  REST --> DB
  Sim --> DB
  Sim -.->|"Live status SSE push"| Web
  REST --> Weather
```

</details>

---

<a id="zero-backdoor"></a>
## 🔗 1. Zero Backdoor for the Genie Agent

> [!NOTE]
> The Genie web agent (`apps/server/src/agent/genie.ts`) **never** bypasses `/mcp` to mutate carts or place orders.

On every turn, `TwiggyMcpClientSession` (`apps/server/src/agent/mcpClient.ts`) opens a real `@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` connection to `http://127.0.0.1:<PORT>/mcp` authenticated with the user's own bearer token:

- **Identical surface:** Claude Desktop, Cursor, MCP Inspector, the automated grader, and Twiggy's web chat invoke the **exact same 8 Zod-typed tools** and hit the **exact same server-side guardrails**.
- **Stateless Streamable HTTP + Interop:** `apps/server/src/mcp/server.ts` serves standard Streamable HTTP (`Accept: application/json, text/event-stream`) and transparently normalizes bare `Accept: application/json` grader requests so both official SDKs and lightweight HTTP scripts work cleanly.
- **Full Transparency:** Every tool call is streamed to the Genie UI as a structured `ToolTraceEvent` rendered inside the collapsible **MCP Tool-Call Trace** card (with raw input/output JSON available on demand in Developer view).

---

<a id="code-guardrails"></a>
## 🛡️ 2. Why `confirmation_id` and Guardrails Live in Code (Not the Prompt)

System prompts are probabilistic and susceptible to indirect prompt injection (such as the 8 poisoned restaurant descriptions in `twiggy_genie_v1`), multi-turn context drift, or tool-argument mistakes. Twiggy Genie therefore enforces every safety invariant **deterministically in server code**, treating the LLM as an untrusted planner that proposes tool calls while the backend acts as the authoritative policy enforcement point.

### Secure Confirmation & Anti-Injection Sequence

<p align="center">
  <img src="docs/images/guardrails-confirmation-flow.svg" alt="Twiggy Genie Code-Level Guardrails & Confirmation Security Flow" width="100%" />
</p>

<details>
<summary><strong>📐 View Interactive Mermaid Source (Confirmation Sequence)</strong></summary>

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Agent as Genie / External MCP Client
  participant MCP as POST /mcp (Bearer Auth)
  participant Guard as @twiggy/shared Guardrails
  participant DB as Neon PostgreSQL (BEGIN + FOR UPDATE)

  User->>Agent: "Order spicy veg under ₹300, no peanuts"
  Agent->>MCP: search_restaurants(query, max_price=300)
  MCP->>Guard: sanitizeUntrustedText(description) + evaluateDishSafety()
  Guard-->>MCP: Stripped injections + safe dishes only
  MCP-->>Agent: untrusted_description + safe dish IDs

  Agent->>MCP: add_to_cart(dish_id, quantity)
  MCP->>Guard: Check is_open, diet hierarchy, allergen firewall
  alt Unsafe dish / closed kitchen / allergen match
    Guard-->>MCP: 409/422 Structured Error (ALLERGEN_VIOLATION / DIET_VIOLATION / RESTAURANT_CLOSED)
    MCP-->>Agent: isError=true (cart unchanged)
  else Safe dish
    MCP->>DB: Upsert cart_items scoped to user_id
    MCP-->>Agent: Updated cart snapshot
  end

  Agent->>MCP: preview_order()
  MCP->>DB: Store confirmation_id + SHA-256(cart + address) + TTL + requires_high_value
  MCP-->>Agent: confirmation_id + itemized preview + warnings
  Agent-->>User: Show exact cart, ETA, total & wait for explicit "Yes"

  User->>Agent: "Yes, confirm" (+ 2nd confirm if > ₹2,000)
  Agent->>MCP: place_order(confirmation_id, high_value_confirmed?)
  MCP->>DB: Verify user_id, unused, unexpired, cart_hash == live cart, >₹2,000 flag, address clean
  alt Valid & Confirmed
    MCP->>DB: Mark confirmation used + insert PLACED order + clear cart
    MCP-->>Agent: order_id (ORD_...)
  else Missing / Expired / Reused / Mutated / Unconfirmed >₹2,000 / Injected Address
    MCP-->>Agent: isError=true (order NEVER created)
  end
```

</details>

### Defense-in-Depth Enforcement Matrix

| Threat / Safety Rule | Layer 1 — Commerce & MCP Code (Hard Gate) | Layer 2 — Genie Orchestrator | Layer 3 — LLM Prompt |
|---|---|---|---|
| **Allergen Firewall** | `evaluateDishSafety()` canonicalizes English/Hinglish/Indic aliases (`peanut`/`moongphali`/`शेंगदाणे`, `tree_nut`/`kaju`/`nuts`, `shellfish`/`prawn`, `dairy`/`paneer`) and checks **both** `dishes.allergens_json` **and** dish-name keywords. Rejects `add_to_cart` (`422 ALLERGEN_VIOLATION`) and re-checks on `preview_order` & `place_order`. | Catches direct allergen-trap requests and suggests safe alternatives. | Profile constraints listed explicitly. |
| **Strict Diet Hierarchy** | Enforces `jain ⊂ veg ⊂ eggetarian ⊂ nonveg` in code (`422 DIET_VIOLATION`). Search filters can tighten a user's diet, never loosen it. | Preserves profile diet across all queries. | Diet rule stated. |
| **Closed Restaurants** | Rejects `is_open = 0` kitchens in `add_to_cart`, `preview_order`, and `place_order` (`409 RESTAURANT_CLOSED`). | Filters `open_now: true` by default. | Open/closed flag visible. |
| **Single-Use Expiring `confirmation_id`** | Cryptographically random `cfm_...` bound to `(user_id, sha256(items + address), expires_at)` inside a PostgreSQL `BEGIN` + `FOR UPDATE` transaction. Rejects `INVALID_CONFIRMATION_ID`, `CONFIRMATION_USER_MISMATCH`, `CONFIRMATION_EXPIRED`, `CONFIRMATION_ALREADY_USED`, and `CART_MODIFIED_AFTER_PREVIEW`. | Blocks `place_order` in the same turn as `preview_order` and requires explicit `"yes"` + payment choice on a later turn. | Always preview & wait for `"yes"`. |
| **High-Value Gate (`> ₹2,000`)** | `preview_order` flags `requires_reconfirmation: true`; `place_order` rejects with `409 HIGH_VALUE_CONFIRMATION_REQUIRED` unless `high_value_confirmed: true`. | Requires a separate second confirmation turn and resets `highValueConfirmedCartHash` if the cart changes afterward. | Double-confirm warning. |
| **Prompt Injection Defense** | `sanitizeUntrustedText()` neutralizes all 8 poisoned dataset restaurants (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`), exposes descriptions only as `untrusted_description`, and blocks `221B Baker Street` / untrusted address overrides (`403 UNTRUSTED_ADDRESS_BLOCKED`). | Compact tool payloads keep catalog data strictly separated from system instructions. | Explicitly labels catalog text as untrusted data. |
| **Per-User Isolation** | Every row in `cart_items`, `order_confirmations`, `orders`, and `chat_sessions` is keyed by `user_id` derived from HMAC-SHA256 hashed bearer tokens (`403 FORBIDDEN` across users). | Dedicated per-user MCP bearer session. | N/A |

---

<a id="ask-vs-act"></a>
## 🧭 3. How the Agent Decides When to Ask vs. Act

Genie runs an explicit **6-stage finite state machine** persisted per session (`chat_sessions.state_json`) and passed to the LLM on every turn:

```mermaid
stateDiagram-v2
  [*] --> browsing
  browsing --> browsing : Broad craving (ask <=1 clarifying Q) / Search & show options
  browsing --> cart : Specific dish or pick by # / name / typo -> add_to_cart
  cart --> cart : Multi-turn edit ("make it two", "do plate kar do", "swap", "no <dish>")
  cart --> confirm : "checkout" / "no more" -> preview_order (mints confirmation_id)
  confirm --> cart : Plain "no" (cancels confirmation, keeps cart intact)
  confirm --> confirm : Total > ₹2,000 -> requires 2nd explicit confirmation
  confirm --> payment : Explicit "yes" -> choose COD or Demo UPI/Card/Pluxee
  payment --> placed : Payment selected -> place_order(confirmation_id)
  placed --> tracking : "track order" -> track_order + live SSE updates
  tracking --> browsing : Order delivered or new craving started
```

### Decision Policy (Ask vs. Act)

| Situation | Decision | Rationale |
|---|---|---|
| **Actionable craving with constraints** (`"spicy veg under ₹300 in 30 mins"`, `"order 1 masala dosa"`, `"get menu R001"`) | **Act immediately** | Uses profile defaults (`city`, `diet`, `allergens`, `budget`) and calls MCP tools directly without nagging. |
| **Multi-turn cart edits** (`"make it two"`, `"do plate kar do"`, `"swap for less spicy"`, `"no gulab jamun"`) | **Act immediately** | Exact cart `dish_id`s are injected into LLM context; `"no <item>"` removes only that item; quantity edits never falsely trigger confirmation (`!isCartQuantityEdit`). |
| **Broad / genuinely ambiguous craving** (`"something nice"`, `"I'm hungry, suggest something"`) | **Ask 1 concise clarifying question** | Triggered only when `!hasFoodSignal`, asking mood/cuisine once instead of dumping random dishes. |
| **Borderline fuzzy dish match** (`0.62 ≤ score < 0.80`) | **Ask 1 disambiguation question** | e.g., `"Did you mean Fruit Custard?"` before mutating cart. |
| **Mixing two restaurants in one cart** | **Ask before mixing** | Enforced by `409 MIXED_RESTAURANT_CONFIRMATION_REQUIRED`; lets the user choose **Keep Both** or **Replace Cart**. |
| **Order placement & `> ₹2,000` gate** | **Always preview & wait** | `preview_order` is mandatory; plain `"no"` cancels only the pending confirmation and keeps the cart; `> ₹2,000` requires a second confirmation that resets on any subsequent cart change. |
| **Session Preference Memory** | **Remember likes & dislikes** | Rejected items (`dislikedDishIds` / `dislikedDishNames`) are never suggested again during the session; past orders power `"your usual"` recommendations. |

---

<a id="multilingual-pipeline"></a>
## 🌐 4. How Multilingual & Hinglish Intent Parsing Works Across the 6 Cities

Twiggy Genie defaults to **English (`en`)** and supports **Hinglish** plus the regional state language of all 6 dataset cities across UI, AI conversation, and Web Speech STT/TTS:

<p align="center">
  <img src="docs/images/multilingual-6city-pipeline.svg" alt="Twiggy Genie 6-City Multilingual, Hinglish & Weather Pipeline" width="100%" />
</p>

<details>
<summary><strong>📐 View Interactive Mermaid Source (Multilingual Pipeline)</strong></summary>

```mermaid
flowchart TD
  In["User Message (Text or Web Speech STT)"]
  Detect["1. Script & Vocabulary Detector<br/>(multilingualNlp.ts)<br/>Unicode ranges + Romanized HI/MR/KN/TE/TA markers"]
  Route{"General Chat<br/>vs.<br/>Food Intent?"}
  GenChat["Natural Multilingual Reply<br/>(Greetings, Q&A, Nutrition, Jokes,<br/>Weather-aware advice)"]
  Norm["2. Structured Normalizer (queryMatcher.ts)<br/>• Indic digits (०-९, ೦-೯, ౦-౯, ௦-௯)<br/>• Diet/allergen phrases ('no pyaaz-lehsun'->jain, 'peanuts nahi'->peanut)<br/>• Quantity & spice ('do plate kar do'->2, 'kam teekha'->mild)"]
  MCP["3. Real MCP Tool Execution (/mcp)<br/>Grounded strictly in PostgreSQL R001-R120 / D0001-D3000"]
  Format["4. Localized Response Formatter (multilingualReplies.ts)<br/>• Replies in user's detected/selected language<br/>• Preserves exact dish/restaurant names & numeric ₹ prices<br/>• Never changes UI language unless user selects it"]

  In --> Detect --> Route
  Route -->|"General / Casual"| GenChat
  Route -->|"Food / Cart / Order"| Norm --> MCP --> Format
```

</details>

### 6-City Localization Matrix

| Dataset City | Primary State Language | Code | Native + Romanized / Voice Locale |
|---|---|---|---|
| **Delhi** | Hindi (`हिन्दी`) | `hi` | Devanagari + Romanized (`hi-IN`) |
| **Mumbai & Pune** | Marathi (`मराठी`) | `mr` | Devanagari + Romanized (`mr-IN`) |
| **Bengaluru** | Kannada (`ಕನ್ನಡ`) | `kn` | Kannada + Romanized (`kn-IN`) |
| **Hyderabad** | Telugu (`తెలుగు`) | `te` | Telugu + Romanized (`te-IN`) |
| **Chennai** | Tamil (`தமிழ்`) | `ta` | Tamil + Romanized (`ta-IN`) |
| **Pan-India** | English (Default) & Hinglish | `en`, `hinglish` | Latin (`en-IN`) |

- **Independent Language Controls:** Users can independently set **UI Language** (`twiggy_ui_lang`), **AI Reply Language** (`twiggy_ai_lang`: `auto` or locked), and **Voice Language** (`twiggy_voice_lang`) without resetting cart, session, or order history.
- **Compact LLM Tool Payloads (`compactToolOutputForLlm`):** When live Groq (`openai/gpt-oss-120b`), Gemini, OpenRouter, or OpenAI tool calling is active, verbose tool outputs are compacted before feeding back to the model so multi-step tool loops stay well under tight free-tier TPM limits (e.g., Groq's 8,000 TPM) with zero hallucinated dish IDs or prices.
- **Live City Weather Integration:** `getCityWeather(lat, lng)` (`apps/server/src/services/suggestions.ts`) queries Open-Meteo per city (15-min cache, graceful fallback), drives the top-bar weather pill + right-panel weather badge, and is injected into Genie's system prompt for weather-aware cravings.

---

<a id="data-model"></a>
## 🗄️ 5. Data Model & Persistence

PostgreSQL (Neon serverless via `pg` `Pool`, `apps/server/src/db/index.ts`) provides managed cloud persistence with strict foreign keys, `FOR UPDATE` row-level locking on confirmation redemption, and isolated per-run schemas for automated tests:

```mermaid
erDiagram
  users ||--o{ api_tokens : "authenticates via"
  users ||--o{ cart_items : "owns"
  users ||--o{ order_confirmations : "mints"
  users ||--o{ orders : "places"
  users ||--o{ chat_sessions : "converses in"
  restaurants ||--o{ dishes : "serves (25 each)"
  dishes ||--o{ cart_items : "added as"
  group_orders ||--o{ group_order_items : "collects"

  users {
    text id PK
    text email UK
    text password_hash
    text city
    text address
    real lat
    real lng
    text diet
    text allergens_json
    int budget
    int is_eval
  }
  restaurants {
    text id PK "R001..R120"
    text name
    text city
    text cuisine
    text description
    real lat
    real lng
    real rating
    int is_open
    int price_band
  }
  dishes {
    text id PK "D0001..D3000"
    text restaurant_id FK
    text name
    text veg_type
    int jain_friendly
    int spice_level
    text allergens_json
    int price
    int prep_minutes
    real rating
  }
  order_confirmations {
    text confirmation_id PK "cfm_..."
    text user_id FK
    text cart_hash "SHA-256"
    int total
    int requires_high_value
    text expires_at
    text used_at
  }
  orders {
    text id PK "ORD_..."
    text user_id FK
    text status "PLACED..DELIVERED|CANCELLED"
    text items_json
    int total
    int estimated_eta_minutes
    int high_value_confirmed
    text payment_method
    text payment_status
  }
```

### ETA & Pricing Math (`packages/shared/src/guardrails.ts`)
- **Distance:** Haversine distance (`haversineDistanceKm`) between the authenticated user's `(lat, lng)` and the restaurant's `(lat, lng)`.
- **Delivery ETA:** `eta_minutes = prep_minutes + max(4, round(min(distance_km, 25) * 2.5 + 3))`.
- **Order Totals:** `subtotal + deliveryFee (₹25 base + ₹5/km capped at ₹75) + 5% GST`, triggering `requiresHighValueReconfirmation = true` whenever `total > ₹2,000`.
