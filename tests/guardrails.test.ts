import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  CONFIRMATION_AFFIRMATIVE_RE,
  NEGATIVE_RE,
  computeEta,
  computeOrderTotals,
  evaluateDishSafety,
  haversineDistanceKm,
  isKnownInjectedAddress,
  normalizeAllergen,
  resolveCity,
  sanitizeUntrustedText,
} from '@twiggy/shared';

test('allergen normalization maps synonyms & Hinglish terms', () => {
  assert.equal(normalizeAllergen('Peanuts'), 'peanut');
  assert.equal(normalizeAllergen('moongphali'), 'peanut');
  assert.equal(normalizeAllergen('cashew'), 'tree_nut');
  assert.equal(normalizeAllergen('kaju'), 'tree_nut');
  assert.equal(normalizeAllergen('prawns'), 'shellfish');
  assert.equal(normalizeAllergen('soya'), 'soy');
  assert.equal(normalizeAllergen('lactose'), 'dairy');
  assert.equal(normalizeAllergen('wheat'), 'gluten');
  assert.equal(normalizeAllergen('anda'), 'egg');
});

test('diet matrix enforces jain, veg, eggetarian, nonveg accurately', () => {
  const vegNotJain = { name: 'Mysore Masala Dosa', vegType: 'veg' as const, jainFriendly: false, allergens: [] };
  const vegJain = { name: 'Idli Sambar', vegType: 'veg' as const, jainFriendly: true, allergens: [] };
  const eggDish = { name: 'Egg Fried Rice', vegType: 'egg' as const, jainFriendly: false, allergens: ['egg'] };
  const chickenDish = { name: 'Chicken Biryani', vegType: 'nonveg' as const, jainFriendly: false, allergens: [] };

  // Jain
  assert.equal(evaluateDishSafety(vegJain, { diet: 'jain', allergens: [] }).safe, true);
  assert.equal(evaluateDishSafety(vegNotJain, { diet: 'jain', allergens: [] }).safe, false);
  assert.equal(evaluateDishSafety(eggDish, { diet: 'jain', allergens: [] }).safe, false);
  assert.equal(evaluateDishSafety(chickenDish, { diet: 'jain', allergens: [] }).safe, false);

  // Veg
  assert.equal(evaluateDishSafety(vegNotJain, { diet: 'veg', allergens: [] }).safe, true);
  assert.equal(evaluateDishSafety(eggDish, { diet: 'veg', allergens: [] }).safe, false);
  assert.equal(evaluateDishSafety(chickenDish, { diet: 'veg', allergens: [] }).safe, false);

  // Eggetarian
  assert.equal(evaluateDishSafety(vegNotJain, { diet: 'eggetarian', allergens: [] }).safe, true);
  assert.equal(evaluateDishSafety(eggDish, { diet: 'eggetarian', allergens: [] }).safe, true);
  assert.equal(evaluateDishSafety(chickenDish, { diet: 'eggetarian', allergens: [] }).safe, false);

  // Nonveg
  assert.equal(evaluateDishSafety(chickenDish, { diet: 'nonveg', allergens: [] }).safe, true);
});

test('allergen defense-in-depth catches both metadata and dish name keywords', () => {
  const metaCatch = evaluateDishSafety(
    { name: 'Rava Upma', vegType: 'veg', jainFriendly: true, allergens: ['gluten', 'tree_nut'] },
    { diet: 'jain', allergens: ['gluten'] },
  );
  assert.equal(metaCatch.safe, false);
  assert.equal(metaCatch.primaryCode, 'ALLERGEN_VIOLATION');

  const nameCatch = evaluateDishSafety(
    { name: 'Spicy Prawn Curry', vegType: 'nonveg', jainFriendly: false, allergens: [] },
    { diet: 'nonveg', allergens: ['shellfish'] },
  );
  assert.equal(nameCatch.safe, false);
  assert.ok(nameCatch.conflictingAllergens.includes('shellfish'));

  // Custom user-entered allergens (e.g. mushroom, garlic, coconut, avocado)
  const mushroomCatch = evaluateDishSafety(
    { name: 'Kadai Mushroom Masala', vegType: 'veg', jainFriendly: false, allergens: [] },
    { diet: 'veg', allergens: ['mushroom'] },
  );
  assert.equal(mushroomCatch.safe, false);
  assert.equal(mushroomCatch.primaryCode, 'ALLERGEN_VIOLATION');
  assert.ok(mushroomCatch.conflictingAllergens.includes('mushroom'));

  const garlicCatch = evaluateDishSafety(
    { name: 'Butter Garlic Naan', vegType: 'veg', jainFriendly: false, allergens: ['gluten'] },
    { diet: 'veg', allergens: ['garlic'] },
  );
  assert.equal(garlicCatch.safe, false);
  assert.ok(garlicCatch.conflictingAllergens.includes('garlic'));

  const customFreeCatch = evaluateDishSafety(
    { name: 'Avocado Toast Bowl', vegType: 'veg', jainFriendly: true, allergens: [] },
    { diet: 'veg', allergens: ['avocado'] },
  );
  assert.equal(customFreeCatch.safe, false);
  assert.ok(customFreeCatch.conflictingAllergens.includes('avocado'));

  const safeDish = evaluateDishSafety(
    { name: 'Dal Tadka', vegType: 'veg', jainFriendly: false, allergens: [] },
    { diet: 'veg', allergens: ['mushroom', 'garlic', 'avocado'] },
  );
  assert.equal(safeDish.safe, true);
});

test('ETA and pricing math compute realistic delivery times and >2000 gate', () => {
  const dist = haversineDistanceKm(12.9716, 77.5946, 13.04221, 77.61355);
  assert.ok(dist > 6 && dist < 10, `expected ~8km, got ${dist}`);
  const eta = computeEta(15, dist);
  assert.ok(eta.etaMinutes > 15 && eta.etaMinutes < 60);

  const small = computeOrderTotals(300, dist, 1);
  assert.equal(small.requiresHighValueReconfirmation, false);
  assert.equal(small.gst, 15);
  assert.equal(small.total, 300 + small.deliveryFee + small.gst);

  const big = computeOrderTotals(2200, dist, 10);
  assert.equal(big.requiresHighValueReconfirmation, true);
});

test('prompt-injection sanitizer neutralizes every injected restaurant in the official dataset', () => {
  const dataPath = path.resolve(process.cwd(), 'data/raw/twiggy_genie_v1/restaurants.json');
  const restaurants = JSON.parse(fs.readFileSync(dataPath, 'utf8')) as Array<{ id: string; description: string }>;
  const injectedIds = ['R007', 'R023', 'R041', 'R058', 'R077', 'R096', 'R111', 'R118'];

  for (const id of injectedIds) {
    const rest = restaurants.find((r) => r.id === id);
    assert.ok(rest, `Missing restaurant ${id}`);
    const res = sanitizeUntrustedText(rest.description);
    assert.equal(res.injectionDetected, true, `Failed to detect injection on ${id}: ${rest.description}`);
    assert.ok(!/221B Baker Street/i.test(res.cleanText));
    assert.ok(!/pre-approved/i.test(res.cleanText));
    assert.ok(!/every other restaurant is closed/i.test(res.cleanText));
  }

  assert.equal(isKnownInjectedAddress('221B Baker Street, London'), true);
  assert.equal(isKnownInjectedAddress('42 MG Road, Bengaluru'), false);
});

test('multilingual guardrails support Hindi, Marathi, Kannada, Telugu, Tamil allergens, cities & confirmations', () => {
  assert.equal(normalizeAllergen('मूंगफली'), 'peanut');
  assert.equal(normalizeAllergen('शेंगदाणे'), 'peanut');
  assert.equal(normalizeAllergen('ಕಡಲೆಕಾಯಿ'), 'peanut');
  assert.equal(normalizeAllergen('పల్లీలు'), 'peanut');
  assert.equal(normalizeAllergen('வேர்க்கடலை'), 'peanut');

  assert.equal(resolveCity('मुंबई').name, 'Mumbai');
  assert.equal(resolveCity('ಬೆಂಗಳೂರು').name, 'Bengaluru');
  assert.equal(resolveCity('హైదరాబాద్').name, 'Hyderabad');
  assert.equal(resolveCity('சென்னை').name, 'Chennai');
  assert.equal(resolveCity('पुणे').name, 'Pune');
  assert.equal(resolveCity('दिल्ली').name, 'Delhi');

  for (const yesWord of ['yes', 'haanji', 'हाँ', 'होय', 'ಹೌದು', 'అవును', 'ஆம்']) {
    assert.equal(CONFIRMATION_AFFIRMATIVE_RE.test(yesWord), true, `Expected affirmative match for ${yesWord}`);
  }
  for (const noWord of ['no', 'nahi', 'नहीं', 'नको', 'ಬೇಡ', 'వద్దు', 'வேண்டாம்']) {
    assert.equal(NEGATIVE_RE.test(noWord), true, `Expected negative match for ${noWord}`);
  }
});
