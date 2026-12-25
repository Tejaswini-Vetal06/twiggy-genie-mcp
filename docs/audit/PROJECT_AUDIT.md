# Twiggy Genie — Project Audit Report

**Audit Date:** 2026-12-24  
**Repository:** `D:\twiggy-genie-mcp`  
**Git Branch:** `round2-improvements` (original baseline `v1-original` preserved on `main`)  

---

## 1. Executive Summary & Architectural Reality Check

This repository implements **Twiggy Genie** using the **Node.js + TypeScript + Express + Official MCP TypeScript SDK + React/Vite** stack explicitly permitted by the Twiggy Genie problem statement (*"Any. Suggested: Next.js or React; Node (Express or NestJS) or Python (FastAPI); Postgres (Neon, Supabase) or MongoDB; the official MCP TypeScript or Python SDK; Vercel AI SDK, LangGraph, OpenAI Agents SDK or Mastra for the agent; any LLM with tool calling"*).

**Critical Finding:** The audit checklist includes specific Python/Next.js/Postgres ecosystem names (FastAPI, Uvicorn, SQLAlchemy 2, Pydantic, Alembic, Pytest, Official Python MCP SDK, LangGraph, PostgreSQL, Next.js). In this codebase:
- Those Python/Next.js/Postgres packages are **NOT IMPLEMENTED** in repo source code because the project is built as a working **TypeScript / Node.js npm-workspaces monorepo** (`packages/shared`, `apps/server`, `apps/web`).
- **No existing modules were rewritten or deleted**, preserving 100% of working Commerce APIs, `/mcp` Streamable HTTP tools, Genie AI agent, React UI, tests, and dataset intact.

---

## 2. Repository Structure Inspection

| Path | Role | Status |
|---|---|---|
| `packages/shared/src/` | Shared types, diet/allergen/ETA guardrails, prompt-injection sanitizer, cart hash | `INSTALLED & VERIFIED` |
| `apps/server/src/` | Express 5 Commerce API, SQLite schema + dataset seeder, auth (`scrypt` + HMAC tokens), Streamable HTTP `/mcp` server, Genie AI agent | `INSTALLED & VERIFIED` |
| `apps/web/src/` | React 19 + Vite 6 + Tailwind v4 modular 15-page UI (auth, AI chat, live cart, restaurants, checkout, tracking, favourites, profile, settings) | `INSTALLED & VERIFIED` |
| `data/raw/twiggy_genie_v1/` | Official dataset: 120 restaurants, 3,000 dishes, 40 sample intents | `ALREADY PRESENT` |
| `tests/` | `node:test` unit & integration suites (`guardrails.test.ts`, `integration.test.ts`) | `INSTALLED & VERIFIED` (20/20 pass) |
| `evals/` | End-to-end 40-intent evaluator (`run_eval.ts`) + generated `latest-report.md` | `INSTALLED & VERIFIED` (40/40 pass) |
| `Dockerfile` | Multi-stage `node:22-alpine` container build & runner | `ALREADY PRESENT` (`docker` CLI absent on host) |
| `docker-compose.yml` | Container compose orchestration | `NOT IMPLEMENTED` (`docker` CLI not installed) |
| `.env` | Local runtime secrets/config (gitignored, not overwritten) | `CONFIGURATION REQUIRED` |
| `.env.example` | Environment template (`DATASET_DIR` added during audit) | `INSTALLED & VERIFIED` |

---

## 3. Technology Stack Audit

### A. Backend — Commerce API
| Requirement | Repo Package / Implementation | Version | Purpose | Status |
|---|---|---|---|---|
| Python 3.11+ | Host runtime only (not used by server) | Python `3.14.6` | Global host Python (Anaconda); Node `v24.20.0` runs server | `ALREADY PRESENT` (unused in Node repo) |
| FastAPI | Express 5 equivalent (`express`) | `express@5.3.0` | HTTP REST & SSE API server (FastAPI itself is `NOT IMPLEMENTED`) | `NOT IMPLEMENTED` (Express 5 used instead) |
| Uvicorn | Node built-in `node:http` + Express | Node `v24.20.0` | ASGI server not needed in Node runtime | `NOT IMPLEMENTED` (Node `http.createServer` used) |
| PostgreSQL | Built-in `node:sqlite` (`data/twiggy.db`, WAL + FK) | Node `v24.20.0` | Persistent relational storage (`psql` CLI `NOT FOUND`) | `NOT IMPLEMENTED` (SQLite used instead) |
| SQLAlchemy 2 | Direct prepared SQL statements (`DatabaseSync`) | Node `v24.20.0` | Schema, transactions, parameterized queries | `NOT IMPLEMENTED` (SQLite `DatabaseSync` used) |
| Pydantic | Zod (`zod`) schema validation | `zod@3.25.76` | Typed REST & MCP input/output validation | `NOT IMPLEMENTED` (`zod` used instead) |
| Alembic | Idempotent schema + `ALTER TABLE` migration | `apps/server/src/db/index.ts` | Schema creation & column migration on boot | `NOT IMPLEMENTED` (idempotent SQL init used) |
| Pytest | Node built-in test runner (`node:test` + `tsx`) | `tsx@4.23.16` | Unit + integration test execution | `NOT IMPLEMENTED` (`node:test` used; 20/20 pass) |
| Auth & token security | Built-in `node:crypto` (`scryptSync` + HMAC-SHA256) | Node `v24.20.0` | Per-user salted password hash & revocable bearer tokens | `INSTALLED & VERIFIED` |

### B. MCP Server
| Requirement | Implementation | Version | Purpose | Status |
|---|---|---|---|---|
| Official MCP SDK (TypeScript used) | `@modelcontextprotocol/sdk` (Python `mcp` `1.30.0` is only in host Anaconda) | `@modelcontextprotocol/sdk@1.32.3` | Streamable HTTP MCP server (`NOT IMPLEMENTED` in Python) | `INSTALLED & VERIFIED` (TS SDK) |
| Streamable HTTP transport | `StreamableHTTPServerTransport` | `@modelcontextprotocol/sdk@1.32.3` | Stateless/JSON-RPC MCP transport on `/mcp` | `INSTALLED & VERIFIED` |
| Bearer token auth | `requireAuth` / `resolveUserFromToken` | Node `v24.20.0` | Per-user token validation returning HTTP 401 on missing/bad token | `INSTALLED & VERIFIED` |
| Endpoint `/mcp` | Registered in `apps/server/src/mcp/server.ts` | `1.0.0` | Verified live `POST /mcp` initialize & `tools/list` (`200 OK`) | `INSTALLED & VERIFIED` |
| All 8 MCP tools | `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order` | `1.0.0` | Registered with Zod input & output schemas + hard backend guardrails | `INSTALLED & VERIFIED` |
| Evaluator endpoint | `POST /api/eval/token` | `1.0.0` | Creates isolated eval user from `{diet, allergens, city, budget}` -> HTTP 201 `{token, user}` | `INSTALLED & VERIFIED` |

### C. AI Agent
| Requirement | Implementation | Version | Purpose | Status |
|---|---|---|---|---|
| LangGraph | Custom state machine + deterministic/LLM loop (`apps/server/src/agent/genie.ts`) | Custom TS (`langgraph@1.2.11` in host Python only) | Multi-stage conversational workflow (`browsing` -> `cart` -> `confirm` -> `payment` -> `placed` -> `tracking`) | `NOT IMPLEMENTED` (Custom TS orchestrator used) |
| Compatible LLM SDK / Integration | Built-in `fetch` adapters (`gemini`, `groq`, `openrouter`, `openai`) + deterministic fallback | Native Node `fetch` | Tool calling + JSON schema sanitization; falls back cleanly without API key | `INSTALLED & VERIFIED` |
| MCP client integration | `TwiggyMcpClientSession` using `Client` + `StreamableHTTPClientTransport` | `@modelcontextprotocol/sdk@1.32.3` | Agent connects to `/mcp` with user's bearer token for every tool call | `INSTALLED & VERIFIED` |
| Environment-based model config | `LLM_PROVIDER`, `GEMINI_*`, `GROQ_*`, `OPENROUTER_*`, `OPENAI_*` | `dotenv@16.6.1` | Runtime provider selection in `apps/server/src/config.ts` | `CONFIGURATION REQUIRED` (runs in `fallback` until `.env` LLM key is set) |

### D. Frontend
| Requirement | Package | Version | Purpose | Status |
|---|---|---|---|---|
| Next.js | React Router v7 + Vite 6 SPA used instead | `react-router-dom@7.18.8`, `vite@6.4.6` | Client routing & bundled static build (`Next.js` is `NOT IMPLEMENTED`) | `NOT IMPLEMENTED` (React+Vite SPA used) |
| React | `react` & `react-dom` | `19.3.1` | Modular 15-page UI & shared UI components | `INSTALLED & VERIFIED` |
| TypeScript | `typescript` | `5.9.3` | Strict type-checking across `shared`, `server`, `web` | `INSTALLED & VERIFIED` |
| Tailwind CSS | `tailwindcss` + `@tailwindcss/vite` | `4.3.5` | Design system tokens & responsive styling | `INSTALLED & VERIFIED` |
| Lucide icons | `lucide-react` | `0.511.0` | UI icons | `INSTALLED & VERIFIED` |
| Streaming chat & Live cart | `CartContext.tsx`, `ChatContext.tsx`, `AssistantPage.tsx` | `1.0.0` | SSE chat stream + visible tool traces + live synced cart | `INSTALLED & VERIFIED` |
| Responsive UI | Desktop sidebar + mobile bottom navigation | `1.0.0` | Responsive grids & mobile layout | `INSTALLED & VERIFIED` |

### E. Infrastructure & Testing
| Requirement | Status | Details |
|---|---|---|
| Docker (`Dockerfile`) | `ALREADY PRESENT` | Multi-stage `node:22-alpine` Dockerfile exists, but `docker` CLI is not installed on host (`BLOCKED` from local build verification). |
| Docker Compose | `NOT IMPLEMENTED` | No `docker-compose.yml` exists yet (deployment hardening is scheduled in Task 7). |
| Environment configuration | `CONFIGURATION REQUIRED` | `.env.example` updated with `DATASET_DIR`; user must copy `.env.example` to `.env` and set `AUTH_SECRET` / optional LLM key for production. |
| Automated unit/integration tests | `INSTALLED & VERIFIED` | 20 / 20 tests passing via `npm test` (`tests/guardrails.test.ts` + `tests/integration.test.ts`). |
| Automated 40-intent evaluation | `INSTALLED & VERIFIED` | 40 / 40 passing (`100.0%`, 0 violations, avg `1.27` tool calls, `36ms` avg latency) via `npm run eval`. |
