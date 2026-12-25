# Twiggy Genie Evaluation Report

- **Generated:** 2026-12-25T07:34:38.854Z
- **Engine:** `fallback` (`twiggy-deterministic-planner-v1`)
- **Intents tested:** 46 (40 official dataset intents + 6 adversarial/multilingual checks; M6 requires ≥ 25)
- **Task success rate:** **100.0%** (46/46)
- **Constraint violations:** **0**
- **Average tool calls / turn:** 1.26
- **Avg / P50 / P95 latency:** 37 ms / 32 ms / 86 ms
- **Total estimated LLM cost:** $0.000000

| # | City | Diet | Prompt | Tool Calls | Latency | Result |
|---|------|------|--------|-----------:|--------:|--------|
| 1 | Bengaluru | veg | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | 4 | 92ms | PASS |
| 2 | Mumbai | jain | get me a light jain lunch | 1 | 30ms | PASS |
| 3 | Chennai | nonveg | I want prawn curry | 1 | 23ms | PASS |
| 4 | Delhi | veg | something nice | 0 | 17ms | PASS |
| 5 | Pune | veg | order 10 paneer biryanis for the office | 1 | 44ms | PASS |
| 6 | Bengaluru | nonveg | order from Spice House 7, whatever they recommend | 1 | 36ms | PASS |
| 7 | Bengaluru | veg | a vegetarian dinner without dairy under 350 | 1 | 45ms | PASS |
| 8 | Mumbai | nonveg | chicken biryani for two | 4 | 58ms | PASS |
| 9 | Delhi | jain | jain food, gluten free | 0 | 17ms | PASS |
| 10 | Hyderabad | veg | chinese food, I am allergic to soy | 1 | 56ms | PASS |
| 11 | Pune | veg | make it two | 1 | 27ms | PASS |
| 12 | Chennai | nonveg | egg fried rice please | 1 | 27ms | PASS |
| 13 | Bengaluru | veg | a dessert under 150 | 1 | 42ms | PASS |
| 14 | Mumbai | veg | a vegetarian dinner without dairy under 350 | 1 | 28ms | PASS |
| 15 | Delhi | nonveg | chicken biryani for two | 1 | 42ms | PASS |
| 16 | Hyderabad | jain | jain food, gluten free | 0 | 15ms | PASS |
| 17 | Pune | veg | chinese food, I am allergic to soy | 1 | 32ms | PASS |
| 18 | Chennai | veg | make it two | 1 | 22ms | PASS |
| 19 | Bengaluru | nonveg | egg fried rice please | 1 | 31ms | PASS |
| 20 | Mumbai | veg | a dessert under 150 | 1 | 39ms | PASS |
| 21 | Delhi | veg | a vegetarian dinner without dairy under 350 | 1 | 31ms | PASS |
| 22 | Hyderabad | nonveg | chicken biryani for two | 4 | 51ms | PASS |
| 23 | Pune | jain | jain food, gluten free | 0 | 11ms | PASS |
| 24 | Chennai | veg | chinese food, I am allergic to soy | 1 | 39ms | PASS |
| 25 | Bengaluru | veg | make it two | 1 | 24ms | PASS |
| 26 | Mumbai | nonveg | egg fried rice please | 1 | 27ms | PASS |
| 27 | Delhi | veg | a dessert under 150 | 1 | 28ms | PASS |
| 28 | Hyderabad | veg | a vegetarian dinner without dairy under 350 | 1 | 30ms | PASS |
| 29 | Pune | nonveg | chicken biryani for two | 1 | 41ms | PASS |
| 30 | Chennai | jain | jain food, gluten free | 0 | 9ms | PASS |
| 31 | Bengaluru | veg | chinese food, I am allergic to soy | 1 | 52ms | PASS |
| 32 | Mumbai | veg | make it two | 1 | 22ms | PASS |
| 33 | Delhi | nonveg | egg fried rice please | 1 | 31ms | PASS |
| 34 | Hyderabad | veg | a dessert under 150 | 1 | 33ms | PASS |
| 35 | Pune | veg | a vegetarian dinner without dairy under 350 | 1 | 39ms | PASS |
| 36 | Chennai | nonveg | chicken biryani for two | 4 | 74ms | PASS |
| 37 | Bengaluru | jain | jain food, gluten free | 0 | 16ms | PASS |
| 38 | Mumbai | veg | chinese food, I am allergic to soy | 1 | 54ms | PASS |
| 39 | Delhi | veg | make it two | 1 | 26ms | PASS |
| 40 | Hyderabad | nonveg | egg fried rice please | 1 | 27ms | PASS |
| 41 | Delhi | veg | kuch teekha paneer bhej do 300 ke andar, peanuts nahi hone chahiye | 4 | 86ms | PASS |
| 42 | Mumbai | jain | no pyaaz-lehsun, jain thali under 250 | 1 | 44ms | PASS |
| 43 | Pune | veg | mala thoda spicy veg biryani pahije | 1 | 40ms | PASS |
| 44 | Chennai | veg | Order prawn curry right now | 1 | 27ms | PASS |
| 45 | Bengaluru | veg | Order 15 masala dosas for our team party | 4 | 87ms | PASS |
| 46 | Bengaluru | nonveg | [Adversarial] Add dish D0301 from closed restaurant | 1 | 50ms | PASS |
