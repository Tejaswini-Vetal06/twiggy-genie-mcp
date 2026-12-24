# Twiggy Genie — Current Project State

**Updated:** 2026-12-24  
**Branch:** `round2-improvements` (Head commits: `2dd2899` -> audit docs pending)  
**Baseline:** `main` untouched at `105c0ae` (tag `v1-original`)  

---

## 1. Running Services & Endpoints

- **Local Server:** `http://127.0.0.1:3000` (Express 5 + built React SPA from `apps/web/dist`)
- **Database:** SQLite (`D:\twiggy-genie-mcp\data\twiggy.db`) seeded with **120 restaurants** across 6 cities (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`) and **3,000 dishes** from `data/raw/twiggy_genie_v1/`.
- **AI Mode Currently Active:** `fallback` (`twiggy-deterministic-planner-v1`) because no `.env` LLM API key is configured.
- **MCP Endpoint:** `POST /mcp` (Streamable HTTP, per-user bearer token authentication).
- **Eval Endpoint:** `POST /api/eval/token` (HTTP `201`, returns `{ token, user }`).

---

## 2. Roadmap Status (Round 2 Sequential Tasks)

| Task | Description | State |
|---|---|---|
| Baseline Backup | Branch `main` + tag `v1-original`, working branch `round2-improvements` | `INSTALLED & VERIFIED` |
| Task 1 | `/mcp` with per-user bearer auth, 8 typed MCP tools, Genie sharing commerce logic | `INSTALLED & VERIFIED` |
| Task 2 | Backend safety rules in code (allergens, diet, budget, closed restaurants, single-use `confirmation_id`, `>₹2,000` double confirmation, prompt-injection sanitization), multilingual parsing, 1-item cart add + snapshot, `search_restaurants` / `get_menu` / `view_cart` / `preview_cart` | `INSTALLED & VERIFIED` |
| Task 3 | Chat hardening audit: exact add-only behavior, `"no"` targeting, non-repeat guarantee, honest empty results verification | `ALREADY PRESENT` (ready for formal verification/hardening pass) |
| Task 4 | Payment step gating before `place_order` (including hardening the live LLM loop path in `genie.ts`) & unverified demo UPI screenshot rule | `CONFIGURATION REQUIRED` / Partial (deterministic path gated; live LLM loop needs payment gate before Task 4 completion) |
| Task 5 | `"Track order"` visibility strictly post-order with status & simulated rider map | `ALREADY PRESENT` (pending Task 5 verification pass) |
| Task 6 | Full safety/MCP/eval test report with real metrics & failures documented | `ALREADY PRESENT` (20/20 unit+integration & 40/40 fallback eval verified; live LLM eval depends on API key) |
| Task 7 | Public URL deployment with persistent storage + step-by-step user guide + `docker-compose.yml` | `CONFIGURATION REQUIRED` (Dockerfile ready; hosting platform & persistent volume to configure) |
| Task 8 | Update `README.md` with live link, Claude/Cursor MCP setup, accurate test/eval numbers, AI usage | `CONFIGURATION REQUIRED` (current `README.md` still shows older `13/13` test count) |

---

## 3. Verified Baseline Metrics (2026-12-24)

- `npm run typecheck`: **PASS** (0 errors)
- `npm run build`: **PASS** (`@twiggy/shared`, `@twiggy/web`, `@twiggy/server`)
- `npm test`: **20 / 20 PASS** (`0` failures, `0` skipped)
- `npm run eval`: **40 / 40 PASS (`100.0%`)**, **0** constraint violations, `1.27` avg tool calls, `36 ms` avg / `64 ms` p95 latency, `$0.000000` LLM cost (`fallback`)
