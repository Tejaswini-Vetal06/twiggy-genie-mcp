# Twiggy Genie — Dependency Report

**Audit Date:** 2026-12-24  
**Workspace Package Manager:** `npm 11.19.0` on `Node.js v24.20.0`  

---

## 1. Active Project Dependencies (`node_modules` Verified via `npm ls`)

### Root Workspace (`package.json`)
| Package | Installed Version | Purpose | Status |
|---|---|---|---|
| `typescript` | `5.9.3` | Type-checking & build compilation across all workspaces | `INSTALLED & VERIFIED` |
| `tsx` | `4.23.16` | TypeScript execution for dev server, tests & 40-intent evals | `INSTALLED & VERIFIED` |
| `@types/node` | `22.20.8` | Node.js built-in types (`node:sqlite`, `node:crypto`, `node:test`) | `INSTALLED & VERIFIED` |

### Server Workspace (`apps/server/package.json` — `@twiggy/server`)
| Package | Installed Version | Purpose | Status |
|---|---|---|---|
| `@modelcontextprotocol/sdk` | `1.32.3` | Official MCP TypeScript SDK (`McpServer`, `StreamableHTTPServerTransport`, `Client`) | `INSTALLED & VERIFIED` |
| `express` | `5.3.0` | HTTP Commerce API, Auth API, Eval API, SSE chat & `/mcp` mount | `INSTALLED & VERIFIED` |
| `zod` | `3.25.76` | Schema validation for auth, eval token & all 8 MCP tools | `INSTALLED & VERIFIED` |
| `cors` | `2.8.6` | Cross-origin resource sharing middleware | `INSTALLED & VERIFIED` |
| `dotenv` | `16.6.1` | Environment variable loading from `.env` | `INSTALLED & VERIFIED` |
| `@twiggy/shared` | `1.0.0` (`packages/shared`) | Local workspace package for guardrails & types | `INSTALLED & VERIFIED` |
| `@types/cors` | `2.8.19` | TypeScript definitions for `cors` | `INSTALLED & VERIFIED` |
| `@types/express` | `5.0.6` | TypeScript definitions for `express` | `INSTALLED & VERIFIED` |

### Web Workspace (`apps/web/package.json` — `@twiggy/web`)
| Package | Installed Version | Purpose | Status |
|---|---|---|---|
| `react` | `19.3.1` | UI component runtime | `INSTALLED & VERIFIED` |
| `react-dom` | `19.3.1` | DOM renderer | `INSTALLED & VERIFIED` |
| `react-router-dom` | `7.18.8` | Multi-page SPA routing (`/login`, `/home`, `/assistant`, `/restaurants`, `/cart`, `/checkout`, `/orders`, etc.) | `INSTALLED & VERIFIED` |
| `lucide-react` | `0.511.0` | Vector icon library | `INSTALLED & VERIFIED` |
| `tailwindcss` | `4.3.5` | Utility CSS framework | `INSTALLED & VERIFIED` |
| `@tailwindcss/vite` | `4.3.5` | Vite Tailwind v4 integration | `INSTALLED & VERIFIED` |
| `vite` | `6.4.6` | Frontend bundler & dev proxy | `INSTALLED & VERIFIED` |
| `@vitejs/plugin-react` | `4.7.0` | React Fast Refresh & JSX compilation | `INSTALLED & VERIFIED` |
| `@types/react` | `19.3.4` | React TS types | `INSTALLED & VERIFIED` |
| `@types/react-dom` | `19.3.0` | ReactDOM TS types | `INSTALLED & VERIFIED` |

---

## 2. Host System Runtimes & Python Environment Audit

Checked directly on the Windows host (note: the Twiggy Genie application itself is **Node.js/TypeScript** and does **not** invoke Python):

| Binary / Runtime | Host Result | Status | Notes |
|---|---|---|---|
| `node` | `C:\Program Files\nodejs\node.exe` (`v24.20.0`) | `INSTALLED & VERIFIED` | Required engine `>=22.5.0` satisfied (`node:sqlite` supported). |
| `npm` | `C:\Program Files\nodejs\npm.ps1` (`11.19.0`) | `INSTALLED & VERIFIED` | Manages workspaces cleanly. |
| `python` / `pip` | `C:\Users\tejas\anaconda3\python.exe` (`Python 3.14.6`) | `ALREADY PRESENT` | Global Anaconda packages observed: `fastapi 0.168.4`, `uvicorn 0.58.0`, `SQLAlchemy 2.0.51`, `pydantic 2.14.4`, `alembic 1.20.0`, `pytest 9.2.0`, `mcp 1.30.0`, `langgraph 1.2.11`, `psycopg2-binary 2.9.13`. Not used by this Node.js codebase. |
| `docker` | Not found (`CommandNotFoundException`) | `BLOCKED` | System Docker Desktop is not installed on this Windows machine. |
| `psql` | Not found | `NOT IMPLEMENTED` | Postgres is not installed or configured; SQLite (`node:sqlite`) is used instead. |

---

## 3. Unnecessary / Duplicate Dependency Check

- **Unused npm dependencies:** None found; every dependency in `root`, `apps/server`, and `apps/web` is imported and verified in TypeScript compilation and Vite bundling.
- **Python dependency duplication:** Avoided installing duplicate `requirements.txt` / `pyproject.toml` into this TypeScript/Node repository per strict rule *"Do not rewrite working modules unnecessarily / avoid unnecessary packages"*.
