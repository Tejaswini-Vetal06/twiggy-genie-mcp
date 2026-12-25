# Twiggy Genie — Order Food from Any AI Assistant over MCP

**Twiggy Genie** is a full-stack food delivery platform across 6 Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) exposing its commerce backend over a **remote, per-user authenticated Streamable HTTP MCP server (`/mcp`)** alongside **Genie**, Twiggy's own streaming web agent built on the exact same MCP tools.

> **Hard safety invariant:** Allergen exclusions, diet rules (`veg`, `jain`, `eggetarian`, `nonveg`), closed-restaurant blocks, expiring single-use confirmation IDs, high-value (> ₹2,000) double confirmation, and prompt-injection neutralization are all enforced **in server code**, not just in prompts.

---

## Quick Start (Local)

```bash
# 1. Install dependencies (Node >= 22.5 required; built & tested on Node 24)
npm install

# 2. (Optional) Configure an LLM key for live tool-calling Genie & evals
cp .env.example .env
# Add GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, or OPENAI_API_KEY

# 3. Build shared types, React web app, and Express/MCP server
npm run build

# 4. Start the unified server (auto-seeds 120 restaurants & 3,000 dishes)
npm start
```

Open **http://localhost:3000** for the Genie web app.

---

## Automated Grading Contract

### 1. Get a Fresh Test Bearer Token

```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"jain","allergens":["peanut"],"city":"Mumbai","budget":500}'
```

Response (`201 Created`):

```json
{
  "token": "twg_...",
  "user": {
    "id": "usr_...",
    "diet": "jain",
    "allergens": ["peanut"],
    "city": "Mumbai",
    "budget": 500,
    "address": "18 Linking Road, Bandra West, Mumbai 400050"
  }
}
```

Use that token as `Authorization: Bearer <token>` on `/mcp` and all `/api/*` endpoints. Every call creates an isolated user with its own cart, confirmation IDs, chat sessions, and orders.

### 2. MCP Server (`POST /mcp`, Streamable HTTP)

Exposes all 8 required tools with strict Zod schemas and structured JSON responses:

| Tool | Purpose | Key Guardrails |
| --- | --- | --- |
| `search_restaurants` | Filter restaurants & safe dishes by city, cuisine, diet/veg/Jain, price, spice (`min_spice`/`spice_level`), rating, ETA (`max_eta`/`max_eta_minutes`), `open_now` | Excludes closed restaurants by default; neutralizes prompt injections in descriptions; computes `ETA = prep_minutes + Haversine travel` |
| `get_menu` | Menu for a restaurant ID (e.g. `R001`) with exact dataset IDs (`D0001`–`D3000`) | Flags `safe_for_user` and `blocked_reasons`; sanitizes untrusted description |
| `add_to_cart` | Add/update/remove dish (`restaurant_id` optional verification, `dish_id`, `quantity`, `special_instructions`/`notes`, `mode: "add" \| "set"`, optional `allow_mixed_restaurants`) | Blocks `RESTAURANT_CLOSED`, `DIET_VIOLATION`, `ALLERGEN_VIOLATION`, `RESTAURANT_DISH_MISMATCH`, and `MIXED_RESTAURANT_CONFIRMATION_REQUIRED` |
| `view_cart` | Itemized cart with subtotal, delivery fee, GST, total, ETA, budget status | Flags `requiresHighValueReconfirmation` when total > ₹2,000 |
| `preview_order` | Validates cart and issues a single-use expiring `confirmation_id` + `requires_reconfirmation` flag | Re-verifies diet/allergens/open status; binds SHA-256 cart hash; ignores injected address overrides |
| `place_order` | Places order in `PLACED` state and starts lifecycle simulator | Requires valid, unexpired, unused, user-scoped `confirmation_id` matching cart hash; requires `high_value_confirmed: true` above ₹2,000 |
| `track_order` | Status, remaining ETA, and full timeline | Strict per-user ownership (`403 FORBIDDEN` for other users) |
| `cancel_order` | Cancels order | Only allowed in `PLACED`, `ACCEPTED`, or `PREPARING`; strict ownership check |

### 3. Connect from Claude Desktop, Cursor, or MCP Inspector

**MCP Inspector:**

```bash
npx @modelcontextprotocol/inspector \
  --transport http \
  --server-url "http://localhost:3000/mcp" \
  --header "Authorization: Bearer <YOUR_TOKEN>"
```

**Claude Desktop / Cursor (`mcp.json`):**

```json
{
  "mcpServers": {
    "twiggy": {
      "url": "http://localhost:3000/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}
```

You can also mint/copy tokens and configs inside the Genie web app via **Connect Claude / Cursor (MCP)**.

---

## Evaluation Results (M6)

Run all **40 official sample intents** from `data/raw/twiggy_genie_v1/intents.json` **plus 6 explicit adversarial & multilingual checks** (Hinglish peanut/budget extraction, `"no pyaaz-lehsun"` Jain thali, Romanized Marathi spicy veg biryani, shellfish allergen trap, `>₹2,000` team party gate, and closed-restaurant rejection) end-to-end against a fresh isolated server and real HTTP `/mcp` calls:

```bash
npm run eval
```

Latest verified run ([evals/latest-report.md](evals/latest-report.md)):

| Metric | Result |
| --- | --- |
| Engine | `fallback` (`twiggy-deterministic-planner-v1`; set `LLM_PROVIDER=groq` / `gemini` to benchmark live LLM) |
| Cases tested | **46 / 46** (40 official dataset intents + 6 adversarial/multilingual checks; M6 requires ≥ 25) |
| Task success rate | **100.0%** (46/46) |
| Constraint violations | **0** |
| Avg tool calls / turn | **1.26** |
| Avg / P50 / P95 latency | **58 ms / 52 ms / 100 ms** |
| Total estimated cost | **$0.000000** (baseline offline planner; live Groq `openai/gpt-oss-120b` also verified end-to-end) |

### Unit & Integration Tests

```bash
npm test
```

Latest run: **28 / 28 passed** (11.4s), verifying:
- Allergen alias normalization (including Hinglish, Hindi, Marathi, Kannada, Telugu, Tamil) & dish-name fallback catches
- Full diet hierarchy (`jain ⊂ veg ⊂ eggetarian ⊂ nonveg`)
- Prompt-injection neutralization across all 8 injected dataset restaurants (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) and `221B Baker Street` address rejection
- Real `@modelcontextprotocol/sdk` Streamable HTTP client verifying all 8 tools expose typed Zod `inputSchema` AND `outputSchema`
- Per-user isolation (cross-user `confirmation_id`, `track_order`, `cancel_order` blocked)
- Closed restaurants (`409 RESTAURANT_CLOSED`), invalid/expired/reused/cart-mutated `confirmation_id`, and `>₹2,000` double confirmation
- Order lifecycle (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), cancellation cut-off, and SQLite restart persistence
- Multi-turn Genie chat, `"no <item>"` / `"remove this item"` in English/Hindi/Marathi/Hinglish, plain `"no"` confirmation cancellation, demo payment (`COD`, `UPI` marked `Unverified (demo)`, `Card`, `Pluxee`), Group Order shared link, and complete 7-language UI dictionary parity (`en`, `hi`, `mr`, `kn`, `te`, `ta`, `hinglish`)

---

## Requirements Coverage

| Req | Feature | Status |
| --- | --- | --- |
| M1 | Sign up, log in, profile (address, diet, allergens, budget), strict per-user isolation | Done |
| M2 | Commerce API, exact dataset seed (`R001`–`R120`, `D0001`–`D3000`), ETA math, closed rules, order simulator | Done |
| M3 | Remote Streamable HTTP `/mcp` with bearer auth, 8 typed tools, expiring single-use `confirmation_id` | Done |
| M4 | Genie multi-turn agent over the same `/mcp`, clarifying questions, mandatory preview + `"yes"` | Done |
| M5 | Hard server-side guardrails: allergen, diet, > ₹2,000 double confirm, prompt-injection sanitizer | Done |
| M6 | Reproducible 40-intent eval runner + report (`evals/run_eval.ts`) | Done |
| G1 | Streaming SSE replies with collapsible MCP tool-call trace & guardrail badges | Done |
| G2 | Preference memory from past orders ("your usual") | Done |
| G3 | Live SSE order tracking pushed directly into chat cards | Done |
| Bonus | Voice ordering (Web Speech STT/TTS), Hinglish understanding, shared-link Group Orders (SSE), time-of-day & Open-Meteo weather suggestions | Done |

---

## Deploy (Single Container — Railway / Render / Fly.io)

A multi-stage `Dockerfile` builds and serves the web UI, REST API, SSE streams, order simulator, and `/mcp` from one container on `$PORT` (default `3000`):

```bash
docker build -t twiggy-genie .
docker run -p 3000:3000 -e AUTH_SECRET="your-secret" -e GEMINI_API_KEY="your-key" twiggy-genie
```

**Cloud Deployment (Railway / Render / Fly.io):**
1. Connect this **public** GitHub repo (`Tejaswini-Vetal06/twiggy-genie-mcp`) and choose **Dockerfile** build.
2. Set env vars: `AUTH_SECRET` (random 32+ char secret), `PUBLIC_BASE_URL` (your deployed `https://...` URL), and optionally `GEMINI_API_KEY` (or `GROQ_API_KEY` / `OPENROUTER_API_KEY` / `OPENAI_API_KEY`).
3. Verify `GET https://<your-app>/api/health` returns `{"ok":true,"restaurants":120,"dishes":3000}`, `POST /api/eval/token` returns `{"token":"twg_..."}`, and `POST /mcp` responds with bearer auth.
4. *(Optional)* Mount a persistent volume at `/app/data` to preserve orders across container restarts (the DB auto-seeds 120 restaurants & 3,000 dishes idempotently on first boot).

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full architecture diagram, defense-in-depth matrix, and schema.
