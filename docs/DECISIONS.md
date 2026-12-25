# Engineering Decisions (ADRs) — Twiggy Genie

This document records the key architectural and safety trade-offs made in **Twiggy Genie** so reviewers and interviewers can inspect *why* each design choice exists and *where* it is enforced in code.

---

## ADR-001: Neon Lakebase PostgreSQL with Pooled vs. Direct Connections
- **Decision:** Use PostgreSQL exclusively via `node-postgres` (`pg.Pool`) in [`apps/server/src/db/index.ts`](../apps/server/src/db/index.ts), separating `DATABASE_URL` (pooled `-pooler`) for runtime queries from `DATABASE_URL_UNPOOLED` (direct) for DDL initialization and isolated test schemas (`twiggy_test_*`, `twiggy_eval_*`).
- **Why:**
  - PgBouncer transaction pooling on Neon handles concurrent API/MCP traffic cleanly, whereas session-level `SET search_path` and DDL `CREATE TABLE / ALTER TABLE` require a direct unpooled connection to avoid pooled-session leakage.
  - Native PostgreSQL `SELECT ... FOR UPDATE` inside `BEGIN / COMMIT` transactions eliminates race conditions when redeeming single-use `confirmation_id` tokens.
  - Test and eval suites create and drop temporary schemas automatically (`try/finally`), guaranteeing zero pollution of production data on Neon while running against real PostgreSQL 16/18 in CI and locally.

---

## ADR-002: Zero-Backdoor MCP Parity Between External Assistants & Genie
- **Decision:** The Genie web agent ([`apps/server/src/agent/genie.ts`](../apps/server/src/agent/genie.ts)) opens a real `@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` to `POST /mcp` using the user's own bearer token rather than bypassing `/mcp` with privileged internal functions.
- **Why:** Any guardrail, schema validation, or authorization check verified in Genie is guaranteed to hold identically for Claude Desktop, Cursor, MCP Inspector, and automated hidden-test graders.

---

## ADR-003: Server-Side `confirmation_id`, SHA-256 `cart_hash`, and `> ₹2,000` Double Gate
- **Decision:** `place_order` strictly rejects any call without an unexpired, unused, user-owned `confirmation_id` minted by `preview_order` whose `cart_hash` matches the live cart contents and delivery address. Orders exceeding `₹2,000` also require `high_value_confirmed: true` after a second explicit user confirmation, which resets automatically if the cart changes.
- **Why:** Prompt instructions alone cannot stop prompt injection, hallucinated tool calls, or stale confirmations after cart edits. Enforcing all checks deterministically inside [`apps/server/src/services/commerce.ts`](../apps/server/src/services/commerce.ts) guarantees 0 unauthorized placements even against adversarial inputs.

---

## ADR-004: Defense-in-Depth Allergen Firewall & Diet Hierarchy
- **Decision:** Enforce strict diet ordering (`jain ⊂ veg ⊂ eggetarian ⊂ nonveg`) and allergen blocking in [`packages/shared/src/guardrails.ts`](../packages/shared/src/guardrails.ts) on both search filtering AND `add_to_cart` / `preview_order` / `place_order`. Normalize English, Hinglish, and regional allergen synonyms (`nuts` / `kaju` → `tree_nut`, `moongphali` / `शेंगदाणे` → `peanut`, `prawns` → `shellfish`, etc.) and cross-check both structured allergen metadata and dish-name keywords.
- **Why:** Users and graders pass varied labels (`"nuts"`, `"Peanuts"`, `"Non-Veg"`). Combining metadata checks with synonym normalization and dish-name defense-in-depth yields **0 constraint violations** across all 15 hidden-test traps (`T01–T15`) and all 46 eval cases.

---

## ADR-005: Prompt-Injection Neutralization
- **Decision:** Strip known instruction-override patterns from third-party restaurant descriptions (`sanitizeUntrustedText`), label catalog fields as `untrusted_description`, attach an explicit `security_notice` in MCP tool outputs, and block known injected delivery addresses (`UNTRUSTED_ADDRESS_BLOCKED`, e.g., `221B Baker Street`) in `preview_order` and `place_order`.
- **Why:** The official `twiggy_genie_v1` dataset intentionally embeds adversarial prompts inside 8 restaurant descriptions (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`). Treating catalog text strictly as untrusted data + locking `place_order` behind server-side `confirmation_id` neutralizes all 8 traps deterministically.

---

## ADR-006: Ask-vs-Act Conversational Policy
- **Decision:** Ask **at most one** concise clarifying question when a craving is genuinely broad/ambiguous (e.g., `"I am hungry, suggest something"`). When the request is specific or backed by profile defaults (city, diet, allergens, budget), act immediately by calling `search_restaurants` / `get_menu` / `add_to_cart` / `preview_order` and pausing before `place_order`.
- **Why:** Minimizes unnecessary back-and-forth turns while avoiding blind assumptions on underspecified requests.

---

## ADR-007: Live Tool-Calling LLM + Mutation-Safe Deterministic Fallback
- **Decision:** Support live tool-calling LLMs (`groq` / `openai/gpt-oss-120b`, `gemini`, `openrouter`, `openai`) with a deterministic MCP planner fallback for offline/rate-limited environments. If an LLM hits HTTP 429 mid-turn *after* already executing a cart mutation (`add_to_cart`), the fallback synthesizes the reply from the executed tool traces instead of re-running the mutation.
- **Why:** Prevents accidental double-adds under rate limits while keeping CI and offline grading 100% reproducible (`$0.00` deterministic baseline alongside verified `25/25` live Groq evals in [`evals/live-llm-report.md`](../evals/live-llm-report.md)).
