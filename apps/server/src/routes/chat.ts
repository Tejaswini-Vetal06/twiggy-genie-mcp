import { Router } from 'express';
import { getChatHistory, runGenieTurn } from '../agent/genie.js';
import { requireAuth, type AuthedRequest } from '../auth/service.js';
import type { TwiggyDb } from '../db/index.js';

export function createChatRouter(db: TwiggyDb, getLocalMcpUrl: () => string): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.get('/history/:sessionId', auth, async (req: AuthedRequest, res) => {
    const messages = await getChatHistory(db, req.user!.id, String(req.params.sessionId));
    res.json({ messages });
  });

  router.post('/', auth, async (req: AuthedRequest, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined;
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 12) : 'en';
    const aiLanguage = typeof req.body?.aiLanguage === 'string' ? req.body.aiLanguage.slice(0, 12) : 'auto';
    const wantsStream = req.body?.stream !== false && req.headers.accept?.includes('text/event-stream');

    if (!message) {
      res.status(400).json({ error: 'EMPTY_MESSAGE', message: 'Please provide a message.' });
      return;
    }

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const writeEvent = (type: string, data: unknown) => {
        res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      try {
        await runGenieTurn(db, {
          user: req.user!,
          bearerToken: req.authToken!,
          mcpUrl: getLocalMcpUrl(),
          message,
          sessionId,
          language,
          aiLanguage,
          emit: (ev) => writeEvent(ev.type, ev.data),
        });
      } catch (err) {
        writeEvent('error', { message: err instanceof Error ? err.message : 'Agent error' });
      } finally {
        res.end();
      }
      return;
    }

    try {
      const result = await runGenieTurn(db, {
        user: req.user!,
        bearerToken: req.authToken!,
        mcpUrl: getLocalMcpUrl(),
        message,
        sessionId,
        language,
        aiLanguage,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'AGENT_ERROR', message: err instanceof Error ? err.message : 'Agent error' });
    }
  });

  return router;
}
