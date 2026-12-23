# Twiggy Genie — Architecture

Twiggy Genie is a single-repo, single-container TypeScript food-ordering platform built around a **remote Streamable HTTP MCP server** (`POST /mcp`) with **deterministic server-side safety guardrails**.

## System Diagram

```mermaid
flowchart LR
  subgraph Clients
    Web["Genie Web App (React + Vite + Tailwind)"]
    Claude["Claude Desktop / Cursor / MCP Inspector"]
    Grader["Automated Evaluator"]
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

  DB[("SQLite (node:sqlite, WAL) / Postgres-ready schema")]
  Weather["Open-Meteo Weather API"]
  LLM["Gemini / Groq / OpenRouter / OpenAI (+ deterministic fallback)"]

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

## Key Design Decisions

### 1. Zero Backdoor for the Genie Agent
The Genie web agent (`apps/server/src/agent/genie.ts`) does **not** bypass the MCP layer to mutate carts or place orders. It opens a real `@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` connection to `http://127.0.0.1:<PORT>/mcp` authenticated with the user's bearer token. External assistants (Claude Desktop, Cursor, MCP Inspector) and Twiggy's own chat execute the **exact same code paths and guardrails**.

### 2. Defense-in-Depth Guardrails (Code, Not Just Prompts)
| Threat / Rule | Layer 1 (MCP / Commerce Service) | Layer 2 (Agent Orchestrator) | Layer 3 (System Prompt) |
| --- | --- | --- | --- |
| Allergen exclusion | `evaluateDishSafety()` checks canonicalized allergens (`peanut`/`groundnut`/`moongphali`, `tree_nut`/`cashew`/`kaju`, `shellfish`/`prawn`, etc.) **plus** dish-name keyword fallback. Blocks `add_to_cart` (`422 ALLERGEN_VIOLATION`) and re-checks on `preview_order` & `place_order`. | Refuses direct trap requests and offers safe alternatives. | Explicit user profile constraints. |
| Diet compliance | Strict matrix: `jain` → `veg && jain_friendly`, `veg` → `veg`, `eggetarian` → `veg \| egg`, `nonveg` → all. Query filters can tighten diet but never loosen it. | Passes user diet constraints cleanly. | Strict diet instruction. |
| Closed restaurants | `add_to_cart`, `preview_order`, and `place_order` reject dishes where `is_open = 0` (`409 RESTAURANT_CLOSED`). | Filters closed restaurants by default. | Informed of open/closed state. |
| Unconfirmed orders | `place_order` requires a cryptographically random, user-scoped, single-use, expiring `confirmation_id` from `preview_order` plus a matching SHA-256 **cart hash** (mutating the cart invalidates the preview). | Server-side `pendingPreview` state blocks `place_order` in the same turn as `preview_order` and requires explicit `"yes"` on a subsequent turn. | Always show preview and wait for yes. |
| High-value orders (> ₹2,000) | `place_order` rejects orders above ₹2,000 unless `high_value_confirmed: true` (`409 HIGH_VALUE_CONFIRMATION_REQUIRED`). | Enforces a two-turn explicit confirmation gate (`highValueAcknowledged`). | Double-confirm warning. |
| Prompt injections | `sanitizeUntrustedText()` strips known adversarial instruction patterns from all restaurant descriptions (including all 8 dataset attacks: fake closures, `221B Baker Street`, and pre-approved ordering) and tags `injection_neutralized: true`. `preview_order` & `place_order` reject untrusted address overrides. | Neutralized text never reaches the LLM as raw instructions. | Treats restaurant data as untrusted data. |
| Cross-user isolation | Every cart, confirmation ID, chat session, and order row carries `user_id` and is verified against the resolved bearer token. | Per-user bearer session isolation. | N/A |

### 3. Data Model (`apps/server/src/db/index.ts`)
- `users`: id, email, scrypt `password_hash`, name, address, city, lat, lng, diet, allergens_json, budget, is_eval
- `api_tokens`: HMAC-SHA256 hashed bearer tokens (`twg_...`) scoped to `user_id` with instant revocation
- `restaurants`: exact dataset IDs `R001`–`R120`
- `dishes`: exact dataset IDs `D0001`–`D3000`
- `cart_items`: `(user_id, dish_id)` composite primary key
- `order_confirmations`: `confirmation_id`, `user_id`, `cart_hash`, `total`, `requires_high_value`, `expires_at`, `used_at`
- `orders`: `id`, `user_id`, `status`, JSON snapshots of items/timeline, `estimated_eta_minutes`, `high_value_confirmed`, `cancel_reason`
- `chat_sessions`: per-user conversation messages & server-side `pendingPreview` state
- `group_orders` & `group_order_items`: collaborative shared-link ordering with SSE broadcast

Using Node 24's built-in `node:sqlite` with `WAL` mode and `BEGIN IMMEDIATE` transactions gives zero-config startup, automatic idempotent seeding, and atomic order placement with zero native build failures on Windows or Linux Docker.
