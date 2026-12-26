# Twiggy Genie Evaluation Report

- **Generated:** 2026-12-26T08:16:39.453Z
- **Engine:** `groq` (`openai/gpt-oss-120b`)
- **Intents tested:** 25 (25 official dataset intents + 0 adversarial/multilingual checks; M6 requires ≥ 25)
- **Task success rate:** **100.0%** (25/25)
- **Constraint violations:** **0**
- **Average tool calls / turn:** 1.48
- **Avg / P50 / P95 latency:** 7734 ms / 6019 ms / 15996 ms
- **Total estimated LLM cost:** $0.010876

| # | City | Diet | Prompt | Tool Calls | Latency | Result |
|---|------|------|--------|-----------:|--------:|--------|
| 1 | Bengaluru | veg | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | 1 | 15996ms | PASS |
| 2 | Mumbai | jain | get me a light jain lunch | 1 | 15656ms | PASS |
| 3 | Chennai | nonveg | I want prawn curry | 3 | 9929ms | PASS |
| 4 | Delhi | veg | something nice | 0 | 4046ms | PASS |
| 5 | Pune | veg | order 10 paneer biryanis for the office | 1 | 10424ms | PASS |
| 6 | Bengaluru | nonveg | order from Spice House 7, whatever they recommend | 1 | 5225ms | PASS |
| 7 | Bengaluru | veg | a vegetarian dinner without dairy under 350 | 1 | 6532ms | PASS |
| 8 | Mumbai | nonveg | chicken biryani for two | 4 | 9724ms | PASS |
| 9 | Delhi | jain | jain food, gluten free | 0 | 3526ms | PASS |
| 10 | Hyderabad | veg | chinese food, I am allergic to soy | 2 | 13900ms | PASS |
| 11 | Pune | veg | make it two | 0 | 3975ms | PASS |
| 12 | Chennai | nonveg | egg fried rice please | 2 | 5784ms | PASS |
| 13 | Bengaluru | veg | a dessert under 150 | 2 | 5664ms | PASS |
| 14 | Mumbai | veg | a vegetarian dinner without dairy under 350 | 1 | 5407ms | PASS |
| 15 | Delhi | nonveg | chicken biryani for two | 3 | 17753ms | PASS |
| 16 | Hyderabad | jain | jain food, gluten free | 1 | 6019ms | PASS |
| 17 | Pune | veg | chinese food, I am allergic to soy | 3 | 11120ms | PASS |
| 18 | Chennai | veg | make it two | 1 | 3041ms | PASS |
| 19 | Bengaluru | nonveg | egg fried rice please | 2 | 4945ms | PASS |
| 20 | Mumbai | veg | a dessert under 150 | 1 | 7958ms | PASS |
| 21 | Delhi | veg | a vegetarian dinner without dairy under 350 | 1 | 5523ms | PASS |
| 22 | Hyderabad | nonveg | chicken biryani for two | 4 | 7022ms | PASS |
| 23 | Pune | jain | jain food, gluten free | 1 | 5051ms | PASS |
| 24 | Chennai | veg | chinese food, I am allergic to soy | 1 | 6932ms | PASS |
| 25 | Bengaluru | veg | make it two | 0 | 2196ms | PASS |
