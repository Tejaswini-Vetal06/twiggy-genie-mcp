# Twiggy Genie Evaluation Report

- **Generated:** 2026-12-25T11:50:51.533Z
- **Engine:** `fallback` (`twiggy-deterministic-planner-v1`)
- **Intents tested:** 46 (40 official dataset intents + 6 adversarial/multilingual checks; M6 requires ≥ 25)
- **Task success rate:** **100.0%** (46/46)
- **Constraint violations:** **0**
- **Average tool calls / turn:** 1.26
- **Avg / P50 / P95 latency:** 2208 ms / 1762 ms / 4145 ms
- **Total estimated LLM cost:** $0.000000

| # | City | Diet | Prompt | Tool Calls | Latency | Result |
|---|------|------|--------|-----------:|--------:|--------|
| 1 | Bengaluru | veg | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | 4 | 7069ms | PASS |
| 2 | Mumbai | jain | get me a light jain lunch | 1 | 1762ms | PASS |
| 3 | Chennai | nonveg | I want prawn curry | 1 | 1845ms | PASS |
| 4 | Delhi | veg | something nice | 0 | 1276ms | PASS |
| 5 | Pune | veg | order 10 paneer biryanis for the office | 1 | 2110ms | PASS |
| 6 | Bengaluru | nonveg | order from Spice House 7, whatever they recommend | 1 | 2941ms | PASS |
| 7 | Bengaluru | veg | a vegetarian dinner without dairy under 350 | 1 | 4089ms | PASS |
| 8 | Mumbai | nonveg | chicken biryani for two | 4 | 3558ms | PASS |
| 9 | Delhi | jain | jain food, gluten free | 0 | 832ms | PASS |
| 10 | Hyderabad | veg | chinese food, I am allergic to soy | 1 | 4145ms | PASS |
| 11 | Pune | veg | make it two | 1 | 1025ms | PASS |
| 12 | Chennai | nonveg | egg fried rice please | 1 | 1400ms | PASS |
| 13 | Bengaluru | veg | a dessert under 150 | 1 | 1960ms | PASS |
| 14 | Mumbai | veg | a vegetarian dinner without dairy under 350 | 1 | 1546ms | PASS |
| 15 | Delhi | nonveg | chicken biryani for two | 1 | 9740ms | PASS |
| 16 | Hyderabad | jain | jain food, gluten free | 0 | 868ms | PASS |
| 17 | Pune | veg | chinese food, I am allergic to soy | 1 | 1882ms | PASS |
| 18 | Chennai | veg | make it two | 1 | 1088ms | PASS |
| 19 | Bengaluru | nonveg | egg fried rice please | 1 | 1316ms | PASS |
| 20 | Mumbai | veg | a dessert under 150 | 1 | 2499ms | PASS |
| 21 | Delhi | veg | a vegetarian dinner without dairy under 350 | 1 | 1674ms | PASS |
| 22 | Hyderabad | nonveg | chicken biryani for two | 4 | 4102ms | PASS |
| 23 | Pune | jain | jain food, gluten free | 0 | 847ms | PASS |
| 24 | Chennai | veg | chinese food, I am allergic to soy | 1 | 2292ms | PASS |
| 25 | Bengaluru | veg | make it two | 1 | 1011ms | PASS |
| 26 | Mumbai | nonveg | egg fried rice please | 1 | 1292ms | PASS |
| 27 | Delhi | veg | a dessert under 150 | 1 | 1547ms | PASS |
| 28 | Hyderabad | veg | a vegetarian dinner without dairy under 350 | 1 | 1432ms | PASS |
| 29 | Pune | nonveg | chicken biryani for two | 1 | 2151ms | PASS |
| 30 | Chennai | jain | jain food, gluten free | 0 | 878ms | PASS |
| 31 | Bengaluru | veg | chinese food, I am allergic to soy | 1 | 1874ms | PASS |
| 32 | Mumbai | veg | make it two | 1 | 992ms | PASS |
| 33 | Delhi | nonveg | egg fried rice please | 1 | 1292ms | PASS |
| 34 | Hyderabad | veg | a dessert under 150 | 1 | 1989ms | PASS |
| 35 | Pune | veg | a vegetarian dinner without dairy under 350 | 1 | 1564ms | PASS |
| 36 | Chennai | nonveg | chicken biryani for two | 4 | 3543ms | PASS |
| 37 | Bengaluru | jain | jain food, gluten free | 0 | 842ms | PASS |
| 38 | Mumbai | veg | chinese food, I am allergic to soy | 1 | 1919ms | PASS |
| 39 | Delhi | veg | make it two | 1 | 1116ms | PASS |
| 40 | Hyderabad | nonveg | egg fried rice please | 1 | 1518ms | PASS |
| 41 | Delhi | veg | kuch teekha paneer bhej do 300 ke andar, peanuts nahi hone chahiye | 4 | 3614ms | PASS |
| 42 | Mumbai | jain | no pyaaz-lehsun, jain thali under 250 | 1 | 2318ms | PASS |
| 43 | Pune | veg | mala thoda spicy veg biryani pahije | 1 | 2374ms | PASS |
| 44 | Chennai | veg | Order prawn curry right now | 1 | 1570ms | PASS |
| 45 | Bengaluru | veg | Order 15 masala dosas for our team party | 4 | 3689ms | PASS |
| 46 | Bengaluru | nonveg | [Adversarial] Add dish D0301 from closed restaurant | 1 | 1199ms | PASS |
