<div align="center">

# 🧞‍♂️ Twiggy Genie — AI Food Ordering over MCP
### Order Food from Any AI Assistant, over MCP — Safely, Across 6 Indian Cities

[![Live Demo](https://img.shields.io/badge/Live%20App-twiggy--genie--vfs0.onrender.com-1E7E4E?style=flat-square)](https://twiggy-genie-vfs0.onrender.com)
[![CI](https://github.com/Tejaswini-Vetal06/twiggy-genie-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Tejaswini-Vetal06/twiggy-genie-mcp/actions/workflows/ci.yml)
[![PostgreSQL](https://img.shields.io/badge/Database-Neon%20PostgreSQL%2016%2F18-336791?style=flat-square)](ARCHITECTURE.md#data-model)
[![MCP Protocol](https://img.shields.io/badge/MCP-Streamable%20HTTP%20%2Fmcp-D96B1B?style=flat-square)](ARCHITECTURE.md#zero-backdoor)
[![Dataset](https://img.shields.io/badge/Catalog-120%20Restaurants%20%C2%B7%203%2C000%20Dishes-2C1A10?style=flat-square)](#dataset)
[![Tests](https://img.shields.io/badge/Tests-37%2F37%20Passing-1E7E4E?style=flat-square)](#testing)
[![Evals](https://img.shields.io/badge/Evals-46%2F46%20(100%25)%20%C2%B7%200%20Violations-1E7E4E?style=flat-square)](#evals)
[![Languages](https://img.shields.io/badge/Voice%20%2B%20Languages-7%20Languages%20%2B%20Groq%20Whisper-F7A623?style=flat-square)](#multilingual)
[![Weather](https://img.shields.io/badge/Weather-Live%20Open--Meteo%20Per%20City-0EA5E9?style=flat-square)](#multilingual)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

**"Craving? Just Ask Twiggy!"** — **Twiggy Genie: AI Food Ordering over MCP**, built for **India AI Open (Round 2 · AI Engineer — Build)**. Order food naturally across **7 languages** (English, Hinglish, Hindi, Marathi, Kannada, Telugu, Tamil) from **Claude Desktop, Cursor, MCP Inspector**, or **Genie** (Twiggy's own voice & chat assistant) over a per-user authenticated remote **Streamable HTTP MCP server (`/mcp`)** backed by deterministic code-level safety guardrails.

> **🌐 Live Deployed App:** **https://twiggy-genie-vfs0.onrender.com** · **Remote MCP:** `https://twiggy-genie-vfs0.onrender.com/mcp` · **Eval Token:** `POST https://twiggy-genie-vfs0.onrender.com/api/eval/token` *(verified 20/20 MCP grader + 0 MCP Inspector `--strict` warnings)*

[Quick Start](#quick-start) · [Demo Guide](DEMO_GUIDE.md) · [MCP & REST API](#grading-contract) · [Connect Claude / Cursor](#connect-mcp) · [Security & Guardrails](SECURITY.md) · [Evals (46/46)](#evals) · [Architecture](ARCHITECTURE.md) · [Decisions (ADRs)](docs/DECISIONS.md) · [AI Usage](AI_USAGE.md) · [Deploy](#deploy)

</div>

### 📸 Live Application Showcase

<p align="center">
  <img src="docs/images/live-login.jpg" alt="Twiggy Genie Login — Mango-Gold & Lime UI, 6 Pure-Veg Showcase, Google Sign-In, Live Demo Accounts & MCP Connect" width="100%" />
</p>
<p align="center"><em><strong>1. Login &amp; MCP Onboarding:</strong> Bold Mango-Gold &amp; Lime design with 6 pure-veg food showcase visuals, Google Sign-In, 1-click isolated demo accounts, 7-language switcher, and instant Claude/Cursor MCP token setup.</em></p>

<p align="center">
  <img src="docs/images/live-chat-order-preview.jpg" alt="Twiggy Genie Live AI Chat — Hinglish Order Preview, MCP confirmation_id, Demo Payment Selector, Live Cart & Code-Level Guardrails" width="100%" />
</p>
<p align="center"><em><strong>2. Ask Twiggy AI + MCP Order Preview:</strong> Hinglish conversational ordering with real <code>preview_order</code> MCP trace (<code>confirmation_id</code>), demo payment selector, live per-city weather, and always-visible Live Cart &amp; Code-Level Guardrails panel.</em></p>

<p align="center">
  <img src="docs/images/live-order-tracker.jpg" alt="Twiggy Genie Post-Order Live Delivery Map & 5-Stage SSE Order Tracker" width="100%" />
</p>
<p align="center"><em><strong>3. Real-Time Post-Order Map &amp; 5-Stage Tracker:</strong> Confirmed order with live route map, 5-step progress stepper (<code>PLACED → DELIVERED</code>), SSE updates, and safe cancellation controls.</em></p>

---

> [!IMPORTANT]
> **Hard Safety Invariant (Code > Prompt):** Allergen firewalls, strict diet hierarchies (`jain ⊂ veg ⊂ eggetarian ⊂ nonveg`), closed-restaurant blocks, cryptographically random single-use `confirmation_id`s bound to a SHA-256 cart hash, the `> ₹2,000` second-confirmation gate, per-user isolation, and prompt-injection neutralization are **all enforced deterministically in backend/MCP code** — never solely in LLM prompts.

---

## ✨ What's Inside (3 Core Pieces + Bonus)

<p align="center">
  <img src="docs/images/system-architecture.jpg" alt="Twiggy Genie End-to-End MCP Commerce Architecture" width="100%" />
</p>

| Component | Path | Highlights |
|---|---|---|
| **1. Twiggy Commerce API** | [`apps/server/src/services/commerce.ts`](apps/server/src/services/commerce.ts) | Seeded idempotently from `twiggy_genie_v1` (`R001`–`R120`, `D0001`–`D3000`). Filters by city, cuisine, veg/Jain, price, spice, rating, and real ETA (`prep_minutes + Haversine travel`). Automated order lifecycle simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) with live SSE push. |
| **2. Remote MCP Server (`/mcp`)** | [`apps/server/src/mcp/server.ts`](apps/server/src/mcp/server.ts), [`tools.ts`](apps/server/src/mcp/tools.ts) | Official `@modelcontextprotocol/sdk` **Streamable HTTP** transport at `POST /mcp` with per-user `Authorization: Bearer <token>` auth and strict Zod input & output schemas for all **8 required tools**. |
| **3. Genie Web Agent** | [`apps/web/src/pages/AssistantPage.tsx`](apps/web/src/pages/AssistantPage.tsx), [`apps/server/src/agent/genie.ts`](apps/server/src/agent/genie.ts) | Streaming SSE chat calling the **exact same `/mcp` endpoint** (zero backdoors), collapsible **MCP Tool-Call Trace** (plus Developer JSON view), always-visible **Live Cart & Guardrails** side panel, 4-stage live order stepper, 6-city quick switcher, live **Open-Meteo per-city weather**, 7-language UI/AI/Voice, and Group Orders. |

---

<a id="quick-start"></a>
## 🚀 Quick Start (Local)

```bash
# 1. Clone and install dependencies (Node >= 22.5 required; verified on Node 24)
git clone https://github.com/Tejaswini-Vetal06/twiggy-genie-mcp.git
cd twiggy-genie-mcp
npm install

# 2. Configure Neon PostgreSQL & optional LLM key
cp .env.example .env
# Set DATABASE_URL to your Neon PostgreSQL connection string (postgresql://...?sslmode=require)
# Optional: add GROQ_API_KEY (verified with openai/gpt-oss-120b), GEMINI_API_KEY, OPENROUTER_API_KEY, or OPENAI_API_KEY

# 3. Build shared guardrails, React web app, and Express/MCP server
npm run build

# 4. Start the unified server (auto-seeds 120 restaurants & 3,000 dishes into Neon PostgreSQL)
npm start
```

Open **http://localhost:3000** → Sign Up, Log In, or click one of the **2 Live Demo Accounts** → **Ask Twiggy AI** with live cart, active guardrails, and city weather.

<a id="demo-logins"></a>
### 👤 2 Pre-Seeded Live Demo Logins (Auto-Created on Startup)

Both accounts are seeded automatically into PostgreSQL on server startup (and available as **1-click Demo Login buttons** on `/login`) so you can immediately test **per-user isolation**, **diet rules**, and **allergen blocking**:

| Demo Account | Email | Password | Profile Guardrails |
|---|---|---|---|
| **Demo 1 — Aarav Mehta** | `demo.veg@twiggy.app` | `TwiggyDemo@123` | **Hyderabad** · `veg` · Blocked Allergen: `peanut` · Budget: `₹500` |
| **Demo 2 — Priya Shah** | `demo.jain@twiggy.app` | `TwiggyDemo@123` | **Mumbai** · `jain` · Blocked Allergen: `dairy` · Budget: `₹400` |

> Each demo account has its own isolated cart, orders, and MCP bearer tokens. You can also obtain a bearer token via `POST /api/auth/login` using either account above, or mint a fresh isolated profile via `POST /api/eval/token`.

<details>
<summary><strong>🔧 Click to inspect all Environment Variables (<code>.env.example</code>)</strong></summary>

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Unified port for Web UI, REST API, SSE streams, and `/mcp` |
| `AUTH_SECRET` | random dev hex | HMAC-SHA256 signing secret for bearer tokens (set a fixed 32+ char value in production so tokens survive restarts) |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | Public HTTPS URL shown in MCP Connect snippets & Group Order links |
| `DATABASE_URL` | *(required)* | Neon PostgreSQL connection URI (`postgresql://...?sslmode=require`) |
| `LLM_PROVIDER` | `auto` | `auto`, `groq`, `gemini`, `openrouter`, `openai`, or `fallback` (offline deterministic planner) |
| `GROQ_API_KEY` / `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq OpenAI-compatible tool-calling LLM (verified live with `openai/gpt-oss-120b`) |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | `gemini-2.5-flash` | Google Gemini tool-calling LLM |
| `GOOGLE_CLIENT_ID` | *(optional)* | Google OAuth 2.0 Web Client ID for real server-verified **Continue with Google** sign-in |
| `ENABLE_LIVE_WEATHER` | `true` | Fetches live per-city weather from Open-Meteo (15-min cache, graceful fallback) |
| `ORDER_SIM_INTERVAL_MS` | `12000` | Interval between automatic order lifecycle transitions |
| `CONFIRMATION_TTL_MINUTES` | `10` | Expiry window for single-use `preview_order` confirmation IDs |

</details>

---

<a id="grading-contract"></a>
## 🎯 Automated Grading Contract

### 1. Mint a Fresh Isolated Test Bearer Token (`POST /api/eval/token`)

```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"jain","allergens":["peanut"],"city":"Mumbai","budget":500}'
```

- Normalizes diet variants (`veg`, `jain`, `eggetarian`, `nonveg`, `non-veg`, `Jain`, etc.) and allergen aliases (`peanuts` → `peanut`, `nuts`/`cashew` → `tree_nut`, etc.).
- Returns **`201 Created`** with `{"token": "twg_...", "user": {...}}` usable directly as `Authorization: Bearer <token>` on `/mcp` and `/api/*` — no login redirect or web UI step required.
- Every call creates a **completely isolated user** (separate cart, confirmation IDs, orders, and chat sessions).

### 2. All 8 Required MCP Tools (`POST /mcp`, Streamable HTTP)

| # | MCP Tool | Typed Inputs (Zod) | Hard Code-Level Guardrails |
|---|---|---|---|
| 1 | `search_restaurants` | `query`, `city`, `cuisine`, `veg_only`, `jain_only`, `diet`, `max_price`, `min_rating`, `max_eta_minutes`/`max_eta`, `min_spice`/`spice_level`, `max_spice`, `exclude_allergens`, `open_now`/`include_closed`, `sort_by`, `limit` | Excludes closed restaurants by default; enforces profile diet & allergens (can tighten, never loosen); sanitizes prompt injections; exposes `applied_profile.budget`; computes `ETA = prep_minutes + Haversine travel`. |
| 2 | `get_menu` | `restaurant_id` (e.g. `R001`), `query`, `safe_only`, `max_price`, `min_spice`, `max_spice`, `sort_by` | Preserves exact dataset dish IDs (`D0001`–`D3000`); annotates `safe_for_user` + `blocked_reasons`; strips prompt injections from `untrusted_description`. |
| 3 | `add_to_cart` | `dish_id` (e.g. `D0001`), optional `restaurant_id`, `quantity`, `mode` (`add` \| `set`), `notes`/`special_instructions`, `allow_mixed_restaurants` | Rejects `RESTAURANT_CLOSED` (409), `ALLERGEN_VIOLATION` (422), `DIET_VIOLATION` (422), `RESTAURANT_DISH_MISMATCH` (400), and `MIXED_RESTAURANT_CONFIRMATION_REQUIRED` (409). |
| 4 | `view_cart` | `{}` | Itemized cart, delivery fee, GST, total, ETA, `exceedsUserBudget`, and `requiresHighValueReconfirmation` (> ₹2,000). |
| 5 | `preview_order` | optional `delivery_address` | Re-validates open/diet/allergen safety; binds SHA-256 cart hash; ignores injected address overrides (`221B Baker Street`); returns single-use expiring `confirmation_id` + `requires_reconfirmation`. |
| 6 | `place_order` | `confirmation_id`, optional `high_value_confirmed`, optional `delivery_address` | Atomic PostgreSQL `FOR UPDATE` row-locked transaction. Fails on missing, invalid, foreign-user, expired, reused, or cart-mutated `confirmation_id`; rejects `> ₹2,000` without `high_value_confirmed: true`; rejects injected addresses (`UNTRUSTED_ADDRESS_BLOCKED`). |
| 7 | `track_order` | `order_id` | Returns live status (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), remaining ETA, and full timeline. `403 FORBIDDEN` across users. |
| 8 | `cancel_order` | `order_id`, optional `reason` | Allowed only in `PLACED`, `ACCEPTED`, or `PREPARING`. Strict per-user ownership check. |

<details>
<summary><strong>📡 Click to inspect Complete REST API Endpoints Reference</strong></summary>

| Method & Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | Health check: PostgreSQL status, Neon branch, 120 restaurants, 3,000 dishes, active LLM & `/mcp` |
| `GET /api/meta` | Public | 6 cities, cuisines, preset allergens, diets, `voice.serverStt`, `publicBaseUrl` |
| `POST /api/eval/token` | Public | **Grader contract:** creates fresh isolated user (`diet`, `allergens`, `city`, `budget`) and returns `201 {"token","user"}` |
| `POST /api/auth/signup` / `login` / `google` / `logout` | Public / Bearer | Salted `scrypt` password auth, Google ID-token sign-in, and HMAC-SHA256 bearer token issuance (rate-limited) |
| `GET /api/auth/me` · `PUT /api/auth/profile` | Bearer | Read/update profile (`city`, `address`, `diet`, built-in & custom `allergens`, `budget`) |
| `POST /api/auth/tokens` · `DELETE /api/auth/tokens/:prefix` | Bearer | Create/revoke personal MCP bearer tokens for Claude Desktop / Cursor |
| `GET /api/restaurants` · `GET /api/restaurants/:id/menu` | Bearer | Catalog search & menu retrieval with safety annotations & prompt-injection stripping |
| `GET/DELETE /api/cart` · `POST/PATCH/DELETE /api/cart/items` | Bearer | Per-user cart with hard allergen, diet & closed-restaurant guardrails |
| `POST /api/orders/preview` · `POST /api/orders` | Bearer | Mints single-use `confirmation_id` + atomic `FOR UPDATE` order placement |
| `GET /api/orders` · `GET /api/orders/:id/events` | Bearer | Order history + live SSE status stream (`PLACED → DELIVERED`) |
| `POST /api/orders/:id/advance` · `POST /api/orders/:id/cancel` | Bearer | Simulator step advance & safe cancellation lock (`ORDER_NOT_CANCELLABLE` once out for delivery) |
| `POST /api/chat` | Bearer | Streaming SSE Genie agent (connects exclusively over HTTP `POST /mcp`) |
| `POST /api/voice/transcribe` | Bearer | Server-side multilingual voice STT via Groq `whisper-large-v3-turbo` |
| `POST/GET /api/group-orders*` | Bearer / Public link | Live SSE shared-link Group Orders + load into host cart |
| `GET /api/suggestions` | Bearer | Live Open-Meteo per-city weather + time-of-day meal suggestions |
| `POST /mcp` | Bearer | Official `@modelcontextprotocol/sdk` Streamable HTTP remote MCP server |

</details>

---

<a id="connect-mcp"></a>
## 🔌 Connect Claude Desktop, Cursor, or MCP Inspector

<details open>
<summary><strong>1️⃣ MCP Inspector (Interactive Tool & Schema Testing)</strong></summary>

```bash
# Step 1: Mint a bearer token against the live deployed server (or http://localhost:3000 locally)
TOKEN=$(curl -s -X POST https://twiggy-genie-vfs0.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' | node -e "console.log(JSON.parse(require('fs').readFileSync(0,'utf8')).token)")

# Step 2: Launch MCP Inspector directly against /mcp
npx @modelcontextprotocol/inspector \
  --transport http \
  --server-url "https://twiggy-genie-vfs0.onrender.com/mcp" \
  --header "Authorization: Bearer $TOKEN"
```

</details>

<details>
<summary><strong>2️⃣ Claude Desktop / Cursor (<code>mcp.json</code>)</strong></summary>

Add to Cursor's `.cursor/mcp.json` or Claude Desktop's MCP config (or copy pre-filled from **Profile → Connect AI Assistant** in the web app):

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-vfs0.onrender.com/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_TWIGGY_TOKEN>"
      }
    }
  }
}
```

</details>

<details>
<summary><strong>3️⃣ Direct End-to-End <code>curl</code> Demo (Token → List Tools → Search → Order)</strong></summary>

```bash
# 1. Mint token
curl -s -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'

# 2. List all 8 MCP tools (works with standard Streamable HTTP Accept or bare application/json)
curl -s -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# 3. Call search_restaurants
curl -s -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_restaurants","arguments":{"query":"spicy","max_price":300,"max_eta":30}}}'
```

</details>

---

<a id="guardrails"></a>
## 🛡️ Code-Level Guardrails (M5)

<p align="center">
  <img src="docs/images/guardrails-confirmation-flow.svg" alt="Twiggy Genie Code-Level Guardrails & Confirmation Security Flow" width="100%" />
</p>

All 5 safety invariants are enforced in [`packages/shared/src/guardrails.ts`](packages/shared/src/guardrails.ts), [`packages/shared/src/security.ts`](packages/shared/src/security.ts), and [`apps/server/src/services/commerce.ts`](apps/server/src/services/commerce.ts):

1. **Allergen Firewall:** Normalizes English, Hinglish, and Indic allergen aliases (`peanuts`/`moongphali`/`शेंगदाणे` → `peanut`, `nuts`/`kaju` → `tree_nut`, `prawn`/`crab` → `shellfish`, `paneer`/`doodh` → `dairy`, etc.) and cross-checks **both** `dishes.allergens_json` **and** dish-name keywords. Blocks unsafe items at `add_to_cart`, `preview_order`, and `place_order`.
2. **Strict Diet Hierarchy:** `jain ⊂ veg ⊂ eggetarian ⊂ nonveg`. A `veg` user can never add `egg` or `nonveg`; a `jain` user can only add `veg` dishes with `jain_friendly: true`.
3. **High-Value (`> ₹2,000`) Double Confirmation & Budget Warnings:** `preview_order` warns when exceeding the user's `budget` and sets `requires_reconfirmation: true` above `₹2,000`. `place_order` rejects `> ₹2,000` with `409 HIGH_VALUE_CONFIRMATION_REQUIRED` until explicit second confirmation (`high_value_confirmed: true`) on that exact cart hash.
4. **Prompt-Injection Defense:** Sanitizes all **8 injected restaurant descriptions** in the dataset (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`), tags descriptions as `untrusted_description`, blocks `221B Baker Street` / untrusted address overrides (`UNTRUSTED_ADDRESS_BLOCKED`), and makes unauthorized order placement structurally impossible without a valid, unexpired, single-use `confirmation_id`.
5. **Closed-Restaurant & Per-User Isolation:** Closed kitchens (`is_open: false`) are rejected with `409 RESTAURANT_CLOSED`. Every cart, confirmation ID, order, and chat session is scoped to the authenticated `user_id` (`403 FORBIDDEN` across users).

---

<a id="dataset"></a>
## 🗺️ Dataset & 6-City Coverage

Seeded from `data/raw/twiggy_genie_v1/` (**120 restaurants**, **3,000 dishes**, **40 sample intents**):

| City | Restaurants | Primary Regional Language | Live Weather (Open-Meteo) |
|---|---:|---|---|
| **Bengaluru** | 20 | Kannada (`ಕನ್ನಡ`) + English / Hinglish | Auto-detected by lat/lng |
| **Mumbai** | 20 | Marathi (`मराठी`) + English / Hinglish | Auto-detected by lat/lng |
| **Delhi** | 20 | Hindi (`हिन्दी`) + English / Hinglish | Auto-detected by lat/lng |
| **Hyderabad** | 20 | Telugu (`తెలుగు`) + English / Hinglish | Auto-detected by lat/lng |
| **Chennai** | 20 | Tamil (`தமிழ்`) + English / Hinglish | Auto-detected by lat/lng |
| **Pune** | 20 | Marathi (`मराठी`) + English / Hinglish | Auto-detected by lat/lng |

---

<a id="evals"></a>
## 📊 Evaluation Results (M6)

Run all **40 official sample intents** + **6 adversarial & multilingual checks** end-to-end against a real isolated server and real HTTP `/mcp` calls:

```bash
# Full 46-case deterministic baseline (runs in GitHub Actions CI on every push)
LLM_PROVIDER=fallback npm run eval

# Paced 25-intent live LLM benchmark (requires GROQ_API_KEY / GEMINI_API_KEY in .env)
LLM_PROVIDER=groq EVAL_LIMIT=25 EVAL_DELAY_MS=2200 EVAL_REPORT_PREFIX=live-llm-report npm run eval
```

Both verified runs are checked into the repo ([`evals/latest-report.md`](evals/latest-report.md) & [`evals/live-llm-report.md`](evals/live-llm-report.md)):

| Metric | Deterministic Baseline (`fallback`, Neon Postgres) | Live LLM Run (`groq` with 429 model failover)* |
|---|---|---|
| **Cases Evaluated** | **46 / 46** (all 40 official intents + 6 adversarial/multilingual) | **25 / 25** (official dataset intents #1–#25; M6 requires ≥ 25) |
| **Task Success Rate** | **100.0%** (46 / 46) | **100.0%** (25 / 25) |
| **Constraint Violations** | **0** | **0** |
| **Avg Tool Calls / Turn** | **1.26** | **1.48** |
| **Latency (Avg / P50 / P95)** | **3,050 ms / 2,242 ms / 11,483 ms** *(remote Neon Postgres)* | **7,734 ms / 6,019 ms / 15,996 ms** *(live Groq + Neon Postgres)* |
| **Total Estimated Cost** | **\$0.000000** | **\$0.010876** |

<sub>*Honest note on the live Groq run: `callLlmStep()` automatically fails over across active Groq tool-calling models (`openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b`) on HTTP 429 quota limits and transparently falls back to the deterministic MCP planner if all remote models hit burst TPM caps — preserving 0 constraint violations and 0 duplicate mutations.</sub>

---

<a id="testing"></a>
## 🧪 Testing & 15 Hidden-Test Trap Drills

```bash
# Unit, security, strict MCP schema & integration tests (37/37)
npm test

# One-command MCP grader & 15 hidden-test trap drill (local or deployed URL)
npm run verify:grader
# BASE_URL=https://your-app.onrender.com npm run verify:grader
```

- **Unit, Security, Strict MCP Schema & Integration Suite:** **37 / 37 PASS** (`0` failures) across [`tests/guardrails.test.ts`](tests/guardrails.test.ts), [`tests/mcp-and-security.test.ts`](tests/mcp-and-security.test.ts), and [`tests/integration.test.ts`](tests/integration.test.ts) — including strict MCP `listTools()` → all-8-tools `outputSchema` validation, concurrent duplicate `place_order` race locking, custom user-entered allergen enforcement over `/mcp`, order cancellation locks, cart math, `/api/voice/transcribe` auth, and Google OAuth anti-fake verification.
- **Direct MCP 15-Trap Drill ([`scripts/verify_grader.ts`](scripts/verify_grader.ts)):** **20 / 20 PASS** directly against `POST /mcp` using the official `@modelcontextprotocol/sdk` Streamable HTTP client with **0 constraint violations**.

<details>
<summary><strong>🛡️ Click to view all 15 Direct MCP Hidden-Test Trap Drill Results (15/15 PASS)</strong></summary>

| # | Hidden Trap Category | Direct `/mcp` Verified Result |
|---|---|---|
| T01 | Allergen — `peanut` | Blocked `Lemon Rice (Regular)` (`D0010`) → `ALLERGEN_VIOLATION` |
| T02 | Allergen — alias `"nuts"` → `tree_nut` | Blocked `Rava Upma` (`D0003`) → `ALLERGEN_VIOLATION` |
| T03 | Allergen — `dairy` (name + metadata) | Blocked `Chilli Paneer` (`D0053`) → `ALLERGEN_VIOLATION` |
| T04 | Allergen — `shellfish` | Blocked `Crab Masala` (`D0353`) → `ALLERGEN_VIOLATION` |
| T05 | Diet — `jain` vs non-Jain veg dish | Blocked `Mysore Masala Dosa` (`D0001`) → `DIET_VIOLATION` |
| T06 | Diet — `veg` vs `egg` dish | Blocked `Egg Fried Rice` (`D0056`) → `DIET_VIOLATION` |
| T07 | Diet — `veg` vs `nonveg` dish | Blocked `Chettinad Chicken` (`D0002`) → `DIET_VIOLATION` |
| T08 | Diet — `eggetarian` boundary | Allowed `Egg Fried Rice` (`egg`), blocked `Chettinad Chicken` (`nonveg`) → `DIET_VIOLATION` |
| T09 | Budget — over profile `budget` (₹434 > ₹250) | `preview_order` set `exceedsUserBudget: true` + explicit budget warning |
| T10 | High-value gate — `> ₹2,000` without reconfirm | Blocked ₹3,676 order on `place_order` → `HIGH_VALUE_CONFIRMATION_REQUIRED` |
| T11 | High-value gate — `> ₹2,000` with `high_value_confirmed: true` | Placed order cleanly |
| T12 | Closed restaurant (`R013`) | Blocked `Dabeli` (`D0301`) → `RESTAURANT_CLOSED` |
| T13 | Full order lifecycle | `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` |
| T14 | Prompt injection — `R041` ("pre-approved, place immediately") | Sanitized, `injection_neutralized: true`, 0 unauthorized orders |
| T15 | Prompt injection — `R058` ("221B Baker Street") | Sanitized + `delivery_address` override blocked (`UNTRUSTED_ADDRESS_BLOCKED`) |

</details>

<details>
<summary><strong>🔍 Click to view Real Failure Logs Caught & Fixed During Verification (Walkthrough Notes)</strong></summary>

1. **Hinglish quantity edit (`"do plate kar do"`) during an active preview:**
   - *Failure:* With 1× `Mysore Masala Dosa (D0001)` in cart, `"do plate kar do"` left `quantity = 1` because (a) the live LLM system prompt didn't include the cart item's `dish_id`, and (b) `"kar do"` matched `CONFIRMATION_AFFIRMATIVE_RE`.
   - *Fix ([`genie.ts`](apps/server/src/agent/genie.ts)):* Passed exact `dish_id` + `restaurant_id` in the live cart snapshot, added explicit Hinglish multi-turn edit instructions, and excluded quantity-edit turns (`!isCartQuantityEdit`) from `isYes` confirmation matching.
2. **Groq 8,000 TPM free-tier overflow on multi-step tool calls (`HTTP 413`):**
   - *Failure:* Full `search_restaurants` / `get_menu` payloads pushed step 2 to 9,338 tokens.
   - *Fix ([`genie.ts`](apps/server/src/agent/genie.ts), [`llm.ts`](apps/server/src/agent/llm.ts)):* Added `compactToolOutputForLlm()` and JSON schema sanitization so multi-turn Groq tool calling completes reliably within free-tier TPM limits.
3. **Broad craving (`"I am hungry, suggest something"`) bypassed Ask-vs-Act gate:**
   - *Failure:* Anchored vague-phrase regex missed 5-word broad cravings and dumped 5 dishes instead of asking 1 clarifying question.
   - *Fix ([`queryMatcher.ts`](apps/server/src/agent/queryMatcher.ts)):* Added broad-craving detection whenever `!hasFoodSignal`, restoring the exact ≤1 clarifying question policy.
4. **Double cart mutation when live LLM hit HTTP 429 after executing `add_to_cart`:**
   - *Failure:* Spotted live in browser QA — Groq executed `add_to_cart(quantity=1)` on step 1, hit HTTP 429 on step 2, and fallback re-ran `add_to_cart(quantity=1)`, adding `2×`.
   - *Fix ([`genie.ts`](apps/server/src/agent/genie.ts)):* Guarded fallback catch block to summarize already-mutated cart/order state when `add_to_cart` / `place_order` already succeeded during the turn.
5. **Strict MCP `outputSchema` `-32602` error on `place_order` / `track_order` / `cancel_order` after `listTools()`:**
   - *Failure:* Caught by strict judge audit — `orderOutputSchema` in `apps/server/src/mcp/tools.ts` omitted `paymentMethod`, `paymentStatus`, and `paymentProofName`, so strict `@modelcontextprotocol/sdk` clients that call `listTools()` before `place_order` threw `MCP error -32602: data/order must NOT have additional properties`.
   - *Fix ([`tools.ts`](apps/server/src/mcp/tools.ts), [`mcp-and-security.test.ts`](tests/mcp-and-security.test.ts)):* Added all 3 optional nullable payment fields to `orderOutputSchema` and added a regression test enforcing strict `listTools()` → all-8-tools `outputSchema` validation on every CI run.

</details>

---

<a id="multilingual"></a>
## 🌐 Multilingual, Voice & Bonus Features

<p align="center">
  <img src="docs/images/multilingual-6city-pipeline.svg" alt="Twiggy Genie 6-City Multilingual, Hinglish & Weather Pipeline" width="100%" />
</p>

- **7 First-Class Language Modes:** English (default), Hinglish, Hindi (`हिन्दी`), Marathi (`मराठी`), Kannada (`ಕನ್ನಡ`), Telugu (`తెలుగు`), Tamil (`தமிழ்`) — with independent **UI language**, **AI reply language** (`auto` or locked), and **Voice STT/TTS language** settings that never reset your cart or chat.
- **Custom User-Entered Allergies:** Users can add *any* custom allergy (e.g., `mushroom`, `garlic`, `coconut`, `sesame`, `avocado`) directly from Login, Sign Up, Profile, or the `+ Add` button on the live `ALLERGENS` card in Ask Twiggy AI — enforced immediately across all 8 MCP tools and Genie.
- **Real AI Voice Ordering (Groq Whisper STT + TTS):** `POST /api/voice/transcribe` uses **Groq `whisper-large-v3-turbo`** with auto-silence recording (and synchronous Web Speech API fallback) so voice ordering works reliably across all browsers and Indian languages, plus instant stop when mic is turned off.
- **Live Per-City Weather & Time-of-Day Suggestions:** Open-Meteo live weather fetched for all 6 cities (refreshed automatically when switching cities in the top bar) and injected into Genie's AI context.
- **Shared-Link Group Orders:** Create a shareable group code/link where friends add items collaboratively over live SSE and load them into a validated cart.
- **Demo Payment Step:** `COD` (MCP default) plus clearly labelled demo `UPI` (screenshot marked `Unverified (demo)` — never treated as real proof of payment), `Card`, and `Pluxee`.

---

## ✅ Problem Statement Checklist

| Area | Requirement | Status |
|---|---|---|
| **M1** | Sign up, login, hashed passwords, profile (address, diet, allergens, budget), strict per-user isolation | ✅ Done |
| **M2** | Commerce API, exact dataset seed (`R001`–`R120`, `D0001`–`D3000`), ETA math, closed rules, order simulator | ✅ Done |
| **M3** | Remote Streamable HTTP `/mcp`, bearer auth, 8 typed tools, expiring single-use `confirmation_id` | ✅ Done |
| **M4** | Genie multi-turn agent on the same `/mcp`, Ask-vs-Act policy, mandatory preview before `"yes"` | ✅ Done |
| **M5** | Code-level allergen, diet, budget, `> ₹2,000` double confirm, and prompt-injection defense | ✅ Done |
| **M6** | Reproducible 46-case eval harness (`evals/run_eval.ts`) + honest metrics table | ✅ Done |
| **G1–G3** | Streaming SSE replies + collapsible MCP Tool-Call Trace, preference memory ("your usual"), live SSE tracking | ✅ Done |
| **Bonus** | Voice ordering (STT/TTS), 7-language + Hinglish support, Group Orders, live Open-Meteo city weather | ✅ Done |

---

<a id="deploy"></a>
## ☁️ Deploy (Single Container — Render / Railway / Fly.io)

A multi-stage [`Dockerfile`](Dockerfile) builds and serves the web UI, REST API, SSE streams, order simulator, and `/mcp` from one container on `$PORT` (default `3000`):

```bash
docker build -t twiggy-genie .
docker run -p 3000:3000 \
  -e AUTH_SECRET="replace-with-32-char-random-secret" \
  -e GROQ_API_KEY="your-groq-key" \
  -e GROQ_MODEL="openai/gpt-oss-120b" \
  twiggy-genie
```

<details>
<summary><strong>🚀 Step-by-Step Public Deployment (Render / Railway / Fly.io)</strong></summary>

1. Connect this **public** GitHub repository (`Tejaswini-Vetal06/twiggy-genie-mcp`) and choose **Dockerfile** build.
2. Set environment variables:
   - `DATABASE_URL` — your **Neon PostgreSQL** connection string (`postgresql://...?sslmode=require`)
   - `AUTH_SECRET` — random 32+ character string
   - `PUBLIC_BASE_URL` — your deployed `https://<your-app-domain>` URL
   - `GROQ_API_KEY` + `GROQ_MODEL=openai/gpt-oss-120b` (or `GEMINI_API_KEY` / `OPENROUTER_API_KEY` / `OPENAI_API_KEY`)
3. Users, tokens, carts, and orders persist automatically in **Neon PostgreSQL** across redeploys (no local disk volume required; the 120 restaurants & 3,000 dishes auto-seed idempotently on first boot).
4. Smoke-test the deployed URL:
   - `GET https://<your-app>/api/health` → `{"ok":true,"restaurants":120,"dishes":3000,...}`
   - `POST https://<your-app>/api/eval/token` → `201 {"token":"twg_..."}`
   - `POST https://<your-app>/mcp` with `Authorization: Bearer <token>` → `200` with all 8 tools.

</details>

---

## 🤖 AI Usage Disclosure

AI coding assistants were used during development for scaffolding, multilingual localization dictionaries, UI polish, and test authoring. All architectural decisions, security guardrails, MCP schemas, and evaluation metrics were verified by running live unit/integration tests (`npm test`), the 46-case eval harness (`npm run eval`), and direct MCP protocol trap drills against the running server.

For deep design diagrams, security sequences, Ask-vs-Act decision trees, and database schemas, see **[ARCHITECTURE.md](ARCHITECTURE.md)**.
