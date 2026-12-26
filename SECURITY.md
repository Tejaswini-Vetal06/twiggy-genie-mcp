# Security Policy & Guardrail Architecture — Twiggy Genie MCP

Twiggy Genie enforces all safety, privacy, and transaction invariants **deterministically in backend and MCP server code** (`packages/shared/src/guardrails.ts`, `packages/shared/src/security.ts`, `apps/server/src/services/commerce.ts`, and `apps/server/src/auth/service.ts`). The LLM planner is treated as an untrusted client that proposes tool calls while the backend acts as the authoritative policy enforcement point.

---

## 1. Defense-in-Depth Threat Model

| Threat Vector | Server-Side Enforcement | Error Code / HTTP Status |
|---|---|---|
| **Allergen Exposure (Built-in + Custom)** | `evaluateDishSafety()` + `findConflictingAllergens()` canonicalizes English, Hinglish, and regional aliases (`peanut`, `tree_nut`, `dairy`, `gluten`, `soy`, `egg`, `shellfish`) **and** dynamically matches **any custom user-entered allergy** (e.g., `mushroom`, `garlic`, `coconut`, `sesame`, `avocado`) against both dish allergen metadata and dish names. Re-checked at `add_to_cart`, `preview_order`, and `place_order`. | `422 ALLERGEN_VIOLATION` |
| **Dietary Hierarchy Bypass** | Enforces strict hierarchy `jain ⊂ veg ⊂ eggetarian ⊂ nonveg`. Search filters may tighten a profile diet, never loosen it. A `jain` user can only order `veg` dishes with `jain_friendly = true`. | `422 DIET_VIOLATION` |
| **Prompt Injection in Catalog Data** | `sanitizeUntrustedText()` neutralizes instruction-override payloads hidden inside all 8 poisoned restaurants in `twiggy_genie_v1` (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`), exposes catalog descriptions under `untrusted_description`, and blocks known injected address overrides (`221B Baker Street`). | `403 UNTRUSTED_ADDRESS_BLOCKED` |
| **Unauthorized / Duplicate Order Placement** | `place_order` requires a cryptographically random, single-use, time-limited `confirmation_id` minted by `preview_order`, bound to `(user_id, SHA-256(cart + address), expires_at)`. Redemption runs inside a PostgreSQL transaction using `SELECT ... FOR UPDATE` row locking so concurrent duplicate `place_order` calls create **at most one order**. | `400 CONFIRMATION_REQUIRED`, `403 INVALID_CONFIRMATION_ID`, `409 CONFIRMATION_ALREADY_USED`, `409 CART_MODIFIED_AFTER_PREVIEW`, `410 CONFIRMATION_EXPIRED` |
| **High-Value (`> ₹2,000`) Orders** | Carts exceeding `₹2,000` return `requires_reconfirmation: true` from `preview_order` and are rejected by `place_order` unless `high_value_confirmed: true` is explicitly passed after user reconfirmation. | `409 HIGH_VALUE_CONFIRMATION_REQUIRED` |
| **Closed-Restaurant Orders** | Restaurants with `is_open = false` are rejected at `add_to_cart`, `preview_order`, and `place_order`. | `409 RESTAURANT_CLOSED` |
| **Cross-User Data Access** | Every cart item, confirmation ID, order, chat session, and MCP bearer token is strictly scoped to the authenticated `user_id`. | `401 UNAUTHORIZED`, `403 FORBIDDEN` |
| **Payment Proof Spoofing** | Demo UPI screenshot uploads are labelled `UNVERIFIED_DEMO` and never treated as real verified settlement. MCP defaults to `COD`. | `paymentStatus: "UNVERIFIED_DEMO"` |

---

## 2. Authentication, Secrets & HTTP Hardening

- **Passwords:** Hashed with Node `crypto.scryptSync` + 16-byte random salt and verified with `crypto.timingSafeEqual`.
- **Bearer Tokens:** 24-byte `base64url` opaque tokens (`twg_...`) stored solely as **HMAC-SHA256 hashes** (`api_tokens.token_hash`) keyed by `AUTH_SECRET`, supporting instant per-token revocation (`DELETE /api/auth/tokens/:prefix`).
- **Environment Validation:** Startup configuration is validated in `apps/server/src/config.ts` using Zod (blocking invalid numeric/port/TTL values and warning on missing production `AUTH_SECRET`).
- **HTTP Hardening:** Express applies `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, structured JSON error handling (`400 INVALID_JSON` on malformed bodies, clean `500` without leaking stack traces in production), and rate limiting on `/api/auth/login` and `/api/auth/signup`.
- **Zero Committed Secrets:** `.env`, `.env.local`, `.neon`, `*.pem`, and `*.key` are gitignored. Git history has been audited clean for API keys and database credentials.

---

## 3. Reporting a Vulnerability

If you discover a security issue or guardrail bypass, please open a private security advisory on GitHub (`https://github.com/Tejaswini-Vetal06/twiggy-genie-mcp/security`) with reproduction steps and the exact MCP tool payload.
