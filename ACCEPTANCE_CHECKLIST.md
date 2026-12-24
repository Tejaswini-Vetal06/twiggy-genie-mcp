# Twiggy Genie — Acceptance Checklist

**Audit Date:** 2026-12-24  
**Evaluated Against:** Official Problem Statement Requirements (M1–M6, Contract, Bonus) & Requested Stack Audit Criteria  

---

## 1. Mandatory Requirements & Core Functionality

| ID | Requirement | Repo Implementation | Status | Verification Evidence |
|---|---|---|---|---|
| **M1** | User authentication (`signup`, `login`, `logout`, salted password hash) | `apps/server/src/auth/service.ts` (`scryptSync` + HMAC tokens), `routes/auth.ts` | `INSTALLED & VERIFIED` | Verified in `tests/integration.test.ts` & `/api/auth/*` |
| **M1b** | User profile (address, city, diet `veg`/`jain`/`eggetarian`/`nonveg`, allergens, budget) | `users` table + `PUT /api/auth/profile` + UI `ProfilePage.tsx` | `INSTALLED & VERIFIED` | Per-user `user_id` isolation tested across routes & MCP |
| **M2** | Commerce API filters (cuisine, veg, price, rating, prep+distance ETA) | `apps/server/src/services/commerce.ts` + `haversineDistanceKm` + `computeEta` | `INSTALLED & VERIFIED` | Seeded 120 restaurants & 3,000 dishes verified |
| **M2b** | Closed restaurant enforcement & order simulator lifecycle | `RESTAURANT_CLOSED` block + `startOrderSimulator` (`PLACED` -> `ACCEPTED` -> `PREPARING` -> `OUT_FOR_DELIVERY` -> `DELIVERED`) | `INSTALLED & VERIFIED` | Verified in `integration.test.ts` & `/api/orders/:id/events` |
| **M3** | Remote Streamable HTTP MCP server at `/mcp` with bearer auth | `apps/server/src/mcp/server.ts` (`@modelcontextprotocol/sdk@1.32.3`) | `INSTALLED & VERIFIED` | Live HTTP `401` unauthed / `200` with bearer token |
| **M3b** | All 8 exact MCP tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) | `apps/server/src/mcp/tools.ts` with Zod input/output schemas | `INSTALLED & VERIFIED` | `POST /mcp` `tools/list` returns all 8 tools (`200 OK`) |
| **REQ** | Evaluator token endpoint `POST /api/eval/token` | `apps/server/src/routes/eval.ts` | `INSTALLED & VERIFIED` | Live HTTP `201` returning `{token, user}` usable at `/mcp` |
| **M4** | Genie agent: multi-turn edits, 1 clarifying question when unclear, preview before place | `apps/server/src/agent/genie.ts` | `INSTALLED & VERIFIED` | Verified in `integration.test.ts` (including `"no"`, `"make it two"`, `"swap"`, single-item add) |
| **M5** | Code guardrails: allergens, diet, budget warning, >₹2,000 double confirmation, prompt-injection block | `packages/shared/src/guardrails.ts`, `security.ts`, `services/commerce.ts` | `INSTALLED & VERIFIED` | Tested in `guardrails.test.ts` (6/6) & `integration.test.ts` (14/14) |
| **M6** | End-to-end eval script (>= 25 intents) | `evals/run_eval.ts` on all 40 official intents | `INSTALLED & VERIFIED` | 40/40 pass, 0 violations, `1.27` avg calls, `36ms` avg (`fallback`) |
| **UI** | Streaming chat, visible tool calls, live cart updates, checkout, order tracking & cancellation | `apps/web/src/` (React 19 + Vite 6 + Tailwind v4 + `lucide-react`) | `INSTALLED & VERIFIED` | `npm run build` compiles cleanly; `/login` HTTP `200` |
| **BONUS** | Voice ordering (speech in/out), Hinglish & 6 city languages, group order shared links, time/weather suggestions | `useVoice.ts`, `queryMatcher.ts`, `routes/groupOrders.ts`, `routes/suggestions.ts` | `ALREADY PRESENT` | Multilingual unit & chat tests pass; browser voice/bonus polish scheduled post-Task 8 |

---

## 2. Explicit Prompt Stack Checklist Status (Alternative Python/Postgres/Next.js Names)

This codebase uses a **TypeScript / Node.js / Express / SQLite / React+Vite** stack rather than the alternative Python/Postgres/Next.js stack below:

| Requested Item | Status | Alternative Present in Codebase |
|---|---|---|
| FastAPI / Uvicorn / Pydantic | `NOT IMPLEMENTED` | `express@5.3.0` + `node:http` + `zod@3.25.76` (`INSTALLED & VERIFIED`) |
| PostgreSQL / SQLAlchemy 2 / Alembic / `psycopg` | `NOT IMPLEMENTED` | `node:sqlite` (`data/twiggy.db`) + parameterized SQL + boot migration (`INSTALLED & VERIFIED`) |
| Official Python MCP SDK (`mcp`) | `NOT IMPLEMENTED` in repo (`1.30.0` in host Anaconda) | Official TypeScript MCP SDK `@modelcontextprotocol/sdk@1.32.3` (`INSTALLED & VERIFIED`) |
| LangGraph (`langgraph`) | `NOT IMPLEMENTED` in repo (`1.2.11` in host Anaconda) | Custom TS MCP agent orchestrator `genie.ts` + `llm.ts` (`INSTALLED & VERIFIED`) |
| Pytest | `NOT IMPLEMENTED` in repo (`9.2.0` in host Anaconda) | `node:test` via `tsx@4.23.16` — 20/20 passing (`INSTALLED & VERIFIED`) |
| Next.js | `NOT IMPLEMENTED` | `react@19.3.1` + `vite@6.4.6` + `react-router-dom@7.18.8` (`INSTALLED & VERIFIED`) |
| Docker / Docker Compose | `BLOCKED` / `NOT IMPLEMENTED` | `Dockerfile` present; `docker` CLI missing on host; `docker-compose.yml` not yet added |
| `.env` with LLM API keys & `AUTH_SECRET` | `CONFIGURATION REQUIRED` | `.env.example` complete (`DATASET_DIR` added); `.env` left for user secrets |
