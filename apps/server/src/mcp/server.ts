import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { extractBearerToken, resolveUserFromToken } from '../auth/service.js';
import { createTwiggyMcpServer } from './tools.js';

export function registerMcpEndpoint(app: Express, db: DatabaseSync): void {
  const handleMcp = async (req: Request, res: Response): Promise<void> => {
    const token = extractBearerToken(req);
    const user = resolveUserFromToken(db, token);

    if (!user) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="twiggy-mcp"');
      res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Unauthorized: provide Authorization: Bearer <token> from POST /api/eval/token or /api/auth/login.',
        },
        id: null,
      });
      return;
    }

    if (req.method === 'GET') {
      res.status(405).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed on stateless MCP endpoint. Use POST /mcp.' },
        id: null,
      });
      return;
    }

    if (req.method === 'DELETE') {
      res.status(200).json({ ok: true });
      return;
    }

    const server = createTwiggyMcpServer(db, user);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : 'Internal MCP error',
          },
          id: null,
        });
      }
    }
  };

  app.post('/mcp', handleMcp);
  app.get('/mcp', handleMcp);
  app.delete('/mcp', handleMcp);
}
