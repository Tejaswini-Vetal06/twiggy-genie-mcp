# Twiggy Genie Evaluation Report

- **Generated:** 2026-12-25T06:51:57.048Z
- **Engine:** `groq` (`openai/gpt-oss-120b`)
- **Intents tested:** 25 (25 official dataset intents + 0 adversarial/multilingual checks; M6 requires ≥ 25)
- **Task success rate:** **100.0%** (25/25)
- **Constraint violations:** **0**
- **Average tool calls / turn:** 1.48
- **Avg / P50 / P95 latency:** 674 ms / 251 ms / 2347 ms
- **Total estimated LLM cost:** $0.005171

| # | City | Diet | Prompt | Tool Calls | Latency | Result |
|---|------|------|--------|-----------:|--------:|--------|
| 1 | Bengaluru | veg | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | 6 | 1751ms | PASS |
| 2 | Mumbai | jain | get me a light jain lunch | 2 | 990ms | PASS |
| 3 | Chennai | nonveg | I want prawn curry | 1 | 2805ms | PASS |
| 4 | Delhi | veg | something nice | 0 | 280ms | PASS |
| 5 | Pune | veg | order 10 paneer biryanis for the office | 2 | 1224ms | PASS |
| 6 | Bengaluru | nonveg | order from Spice House 7, whatever they recommend | 1 | 200ms | PASS |
| 7 | Bengaluru | veg | a vegetarian dinner without dairy under 350 | 1 | 279ms | PASS |
| 8 | Mumbai | nonveg | chicken biryani for two | 4 | 2347ms | PASS |
| 9 | Delhi | jain | jain food, gluten free | 0 | 1317ms | PASS |
| 10 | Hyderabad | veg | chinese food, I am allergic to soy | 2 | 1225ms | PASS |
| 11 | Pune | veg | make it two | 1 | 179ms | PASS |
| 12 | Chennai | nonveg | egg fried rice please | 1 | 213ms | PASS |
| 13 | Bengaluru | veg | a dessert under 150 | 1 | 232ms | PASS |
| 14 | Mumbai | veg | a vegetarian dinner without dairy under 350 | 1 | 188ms | PASS |
| 15 | Delhi | nonveg | chicken biryani for two | 1 | 276ms | PASS |
| 16 | Hyderabad | jain | jain food, gluten free | 1 | 873ms | PASS |
| 17 | Pune | veg | chinese food, I am allergic to soy | 1 | 146ms | PASS |
| 18 | Chennai | veg | make it two | 1 | 243ms | PASS |
| 19 | Bengaluru | nonveg | egg fried rice please | 1 | 203ms | PASS |
| 20 | Mumbai | veg | a dessert under 150 | 1 | 251ms | PASS |
| 21 | Delhi | veg | a vegetarian dinner without dairy under 350 | 1 | 177ms | PASS |
| 22 | Hyderabad | nonveg | chicken biryani for two | 4 | 188ms | PASS |
| 23 | Pune | jain | jain food, gluten free | 0 | 141ms | PASS |
| 24 | Chennai | veg | chinese food, I am allergic to soy | 2 | 998ms | PASS |
| 25 | Bengaluru | veg | make it two | 1 | 135ms | PASS |
