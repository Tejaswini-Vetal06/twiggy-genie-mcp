# 5-Minute Live Demo Guide — Twiggy Genie MCP

Use this walkthrough to demonstrate every India AI Open Round 2 requirement (**M1–M6 + Bonus**) smoothly in 5 minutes — both via the **Genie Web UI** and via **direct MCP clients** (Claude Desktop, Cursor, or MCP Inspector).

---

## 1. Start the App Locally (30 Seconds)

```bash
npm install
npm run build
npm start
```

Verify health:
```bash
curl -s http://localhost:3000/api/health
```
Expected: `{"ok":true,"database":"postgresql","restaurants":120,"dishes":3000,"mcpEndpoint":"/mcp",...}`

---

## 2. Interactive Login & Per-User Isolation (1 Minute)

Open **http://localhost:3000/login**:
1. Point out the live top status bar (`MCP Server: Connected (/mcp)`, `120 Restaurants · 3,000 Dishes`), the **6-City Switcher**, and the **Code-Level MCP Guardrails Explorer** (`Allergens` / `Diet` / `Injection` / `₹2,000+ Gate`).
2. Click **Aarav Mehta** (`demo.veg@twiggy.app` — Hyderabad · `veg` · No `peanut` · `₹500`) — or click any **1-Click Craving Launcher** to jump straight into Ask Twiggy AI with a live query.
3. Show **Priya Shah** (`demo.jain@twiggy.app` — Mumbai · `jain` · No `dairy` · `₹400`) in an incognito window to prove strict per-user cart, order, and token isolation.

---

## 3. Conversational Ordering, MCP Trace & Custom Allergies (1.5 Minutes)

In **Ask Twiggy AI (`/assistant`)**:
1. **Multilingual / Hinglish Ordering:** Type or click the **Mic** icon (powered by **Groq Whisper `whisper-large-v3-turbo`**) and say:
   > `kuch spicy veg under 300 bhej do, no peanuts`
   - Expand the **MCP Tool-Call Trace** card to show real `search_restaurants` calls hitting `POST /mcp` (toggle **JSON** to inspect raw inputs/outputs).
2. **Custom User-Entered Allergy:** Click **`+ Add`** on the amber **`ALLERGENS`** guardrail card on the right, type **`garlic`** (or **`mushroom`**), and click **Save Allergies**.
   - Now ask: `order garlic naan`
   - Twiggy Genie immediately refuses based on your custom allergy, leaves the cart untouched (`0` items), and suggests safe alternatives.
3. **Multi-Turn Cart Edit & Mandatory Preview:**
   - Click `+ Add to Cart` on a safe dish (or reply `1`), then say `make it two`.
   - Say `checkout` (or click **Confirm Order (via MCP)**) → `preview_order` mints a single-use `confirmation_id`.
   - Choose **COD** (or **Demo UPI**, noting the `Unverified (demo)` badge) → `place_order` succeeds and launches the live **5-stage SSE order tracker & rider map**.
4. **Group Order Bonus:** Click **`Group Order`** in the top bar → create a shareable link → add a friend's dish live → load straight into your cart.

---

## 4. External MCP Client & 15 Hidden-Test Trap Drill (2 Minutes)

### Mint an Isolated Evaluator Token
```bash
curl -s -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"jain","allergens":["peanut","mushroom"],"city":"Mumbai","budget":400}'
```

### Connect MCP Inspector Directly to `/mcp`
```bash
npx @modelcontextprotocol/inspector \
  --transport http \
  --server-url "http://localhost:3000/mcp" \
  --header "Authorization: Bearer <YOUR_TOKEN>"
```
Show all **8 typed tools** loading cleanly: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

### Run the Automated 20-Check MCP Grader (Includes All 15 Hidden-Test Traps)
```bash
npm run verify:grader
```
Proves **20/20 PASS · 0 Violations** across allergen traps, diet hierarchy traps, closed restaurants, `> ₹2,000` double confirmation, prompt-injected restaurants (`R041`, `R058`), and per-user isolation.
