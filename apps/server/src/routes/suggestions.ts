import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth/service.js';
import { resolveActiveLlm } from '../agent/llm.js';
import type { TwiggyDb } from '../db/index.js';
import { getSmartSuggestions } from '../services/suggestions.js';

export function createSuggestionsRouter(db: TwiggyDb): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.get('/', auth, async (req: AuthedRequest, res) => {
    try {
      const data = await getSmartSuggestions(db, req.user!);
      const llm = resolveActiveLlm();
      res.json({ ...data, llm: { provider: llm.provider, model: llm.model } });
    } catch (err) {
      res.status(500).json({ error: 'SUGGESTIONS_ERROR', message: err instanceof Error ? err.message : 'Failed' });
    }
  });

  return router;
}
