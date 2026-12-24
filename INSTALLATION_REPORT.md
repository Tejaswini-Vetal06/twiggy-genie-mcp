# Twiggy Genie — Installation & Verification Report

**Audit Date:** 2026-12-24  
**Repository:** `D:\twiggy-genie-mcp`  

---

## 1. Actions Taken During Audit & Safe Configuration

Per the audit rules (*"do not immediately reinstall everything"*, *"install only genuinely missing mandatory dependencies"*, *"never overwrite `.env`"*, *"preserve all existing project work"*):

1. **NPM Workspace Audit:** Verified all declared workspace packages (`root`, `packages/shared`, `apps/server`, `apps/web`) are already installed in `node_modules` with zero missing or broken dependencies (`npm ls --depth=0 --all` exited `0`). No redundant reinstall was necessary.
2. **Python / FastAPI / PostgreSQL / Next.js Checklist Check:** Confirmed the repository intentionally uses the permitted Node.js + Express 5 + SQLite + `@modelcontextprotocol/sdk` + React/Vite stack rather than Python/FastAPI/Next.js. Therefore, creating conflicting Python virtual environments or overwriting the working Node server/React UI was intentionally avoided.
3. **Environment Template Fix (`.env.example`):** Added `DATASET_DIR=./data/raw/twiggy_genie_v1` (referenced in `apps/server/src/config.ts` and previously omitted from `.env.example`). `.env` was preserved untouched (not present on disk; server uses safe generated dev secret and `fallback` planner when no external LLM key is provided).

---

## 2. Verification Command Results

| Check | Command | Exit Code | Observed Result | Status |
|---|---|---|---|---|
| Dependency Tree | `npm ls --depth=0 --all` | `0` | All workspace deps resolved cleanly (`@modelcontextprotocol/sdk@1.32.3`, `express@5.3.0`, `react@19.3.1`, `vite@6.4.6`, `zod@3.25.76`, `lucide-react@0.511.0`, `tailwindcss@4.3.5`). | `INSTALLED & VERIFIED` |
| TypeScript Check | `npm run typecheck` | `0` | Zero errors across `packages/shared`, `apps/server`, and `apps/web`. | `INSTALLED & VERIFIED` |
| Full Build | `npm run build` | `0` | `@twiggy/shared`, `@twiggy/web` (Vite 1696 modules), and `@twiggy/server` compiled cleanly. | `INSTALLED & VERIFIED` |
| Automated Test Suite | `npm test` | `0` | **20 / 20 passed**, 0 failed, 0 skipped (`guardrails.test.ts` + `integration.test.ts`). | `INSTALLED & VERIFIED` |
| 40-Intent Eval Suite | `npm run eval` | `0` | **40 / 40 passed (100.0%)**, **0** constraint violations, `1.27` avg tool calls, `36ms` avg / `64ms` p95 latency, `$0.000000` cost (`fallback` engine). | `INSTALLED & VERIFIED` |
| Live Health Endpoint | `GET http://127.0.0.1:3000/api/health` | `200` | `restaurants: 120`, `dishes: 3000`, 6 cities (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`), `mcpEndpoint: /mcp`. | `INSTALLED & VERIFIED` |
| Live Login Page | `GET http://127.0.0.1:3000/login` | `200` | Served built SPA HTML cleanly. | `INSTALLED & VERIFIED` |
| Live Eval Token API | `POST http://127.0.0.1:3000/api/eval/token` | `201` | Created isolated eval user & returned `twg_...` bearer token. | `INSTALLED & VERIFIED` |
| Live MCP Protocol | `POST http://127.0.0.1:3000/mcp` (`initialize` + `tools/list`) | `200` | Returned MCP JSON-RPC `initialize` & all 8 tool definitions (`25328` bytes). | `INSTALLED & VERIFIED` |
| Docker / Postgres CLI | `docker --version`, `psql --version` | `1` (Not Found) | Neither `docker` nor `psql` is installed on the Windows host. | `CONFIGURATION REQUIRED` |

---

## 3. Items Requiring Manual Host / Account Configuration

1. **Create `.env` for production/LLM use:** Copy `.env.example` to `.env`, set a strong persistent `AUTH_SECRET`, set `PUBLIC_BASE_URL`, and optionally configure `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` / `OPENAI_API_KEY` if you want live cloud LLM responses instead of the local deterministic MCP planner (`fallback`).
2. **Container / Cloud Deployment (if testing locally with Docker):** Install Docker Desktop for Windows if you wish to build `Dockerfile` locally, or deploy directly via Render / Railway / Fly.io (upcoming Task 7).
