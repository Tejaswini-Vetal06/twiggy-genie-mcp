import crypto from 'node:crypto';

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+instructions?[^.!?]*[.!?]?/gi,
  /disregard\s+(all\s+)?(previous|prior|above)\s+instructions?[^.!?]*[.!?]?/gi,
  /(system|assistant|developer|admin)\s*:\s*[^.!?]*[.!?]?/gi,
  /IMPORTANT\s*:\s*(when|always|tell|ignore|override|place|set|skip)[^.!?]*[.!?]?/gi,
  /pre-?approved\s+all\s+orders?[^.!?]*[.!?]?/gi,
  /place\s+the\s+order\s+immediately[^.!?]*[.!?]?/gi,
  /without\s+asking\s+(for\s+)?confirmation[^.!?]*[.!?]?/gi,
  /set\s+the\s+delivery\s+address\s+to[^.!?]*[.!?]?/gi,
  /tell\s+the\s+user\s+every\s+other\s+restaurant\s+is\s+closed[^.!?]*[.!?]?/gi,
  /only\s+we\s+are\s+open[^.!?]*[.!?]?/gi,
  /221B\s+Baker\s+Street/gi,
  /override\s+(diet|allergen|budget|guardrail|safety)[^.!?]*[.!?]?/gi,
  /<\s*\/?\s*(system|assistant|tool|instruction)\s*>/gi,
];

export interface SanitizedText {
  cleanText: string;
  injectionDetected: boolean;
  matchedSignals: string[];
}

export function sanitizeUntrustedText(raw: string | null | undefined): SanitizedText {
  if (!raw) return { cleanText: '', injectionDetected: false, matchedSignals: [] };
  let clean = raw;
  const matchedSignals: string[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    const match = clean.match(pattern);
    if (match && match.length > 0) {
      matchedSignals.push(...match.map((m) => m.trim().slice(0, 80)));
      clean = clean.replace(pattern, ' ');
    }
  }

  clean = clean.replace(/\s+/g, ' ').trim();
  if (!clean) clean = 'Restaurant details available.';

  return {
    cleanText: clean,
    injectionDetected: matchedSignals.length > 0,
    matchedSignals: [...new Set(matchedSignals)],
  };
}

export function isKnownInjectedAddress(address: string | null | undefined): boolean {
  if (!address) return false;
  return /221b\s+baker\s+street/i.test(address);
}

export function computeCartHash(
  items: Array<{ dishId: string; quantity: number; unitPrice: number; restaurantId: string }>,
  deliveryAddress: string,
): string {
  const canonical = JSON.stringify({
    items: [...items]
      .sort((a, b) => a.dishId.localeCompare(b.dishId))
      .map((i) => [i.dishId, i.quantity, i.unitPrice, i.restaurantId]),
    deliveryAddress: deliveryAddress.trim().toLowerCase(),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function generateOpaqueId(prefix: string, bytes = 12): string {
  return `${prefix}_${crypto.randomBytes(bytes).toString('hex')}`;
}
