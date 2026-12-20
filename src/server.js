// Avio Protocol — MCP gateway (Streamable HTTP, stateless) + the static website.
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerTools } from './tools.js';

const PORT = Number(process.env.PORT || 3000);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

function buildServer() {
  const server = new McpServer(
    { name: 'avio-protocol', title: 'Avio Protocol', version: '0.1.0' },
    { instructions: 'Read-only blockchain gateway for Base, BNB Chain, Robinhood Chain, Ink, Elysium and Solana. ' +
        'It holds no keys and cannot sign or send transactions. Use simulate_transaction before suggesting the user sign anything.' },
  );
  registerTools(server);
  return server;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// CORS so browser pages (and web-based MCP clients) can call the endpoint
app.use('/mcp', (req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id',
  });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// a tiny in-memory rate limit per IP (public node quotas are shared by everyone)
const hits = new Map();
const LIMIT = Number(process.env.RATE_LIMIT_PER_MIN || 120);
setInterval(() => hits.clear(), 60_000).unref();
app.use('/mcp', (req, res, next) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
  const n = (hits.get(ip) || 0) + 1;
  hits.set(ip, n);
  if (n > LIMIT) return res.status(429).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Too many requests, slow down.' }, id: null });
  next();
});

// stateless: a fresh server + transport per request, nothing kept between calls
app.post('/mcp', async (req, res) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { transport.close(); server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error('mcp error', e);
    if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
  }
});
const notAllowed = (req, res) => res.status(405).set('Allow', 'POST')
  .json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed. This endpoint is stateless: use POST.' }, id: null });
app.get('/mcp', notAllowed);
app.delete('/mcp', notAllowed);

app.get('/health', (req, res) => res.json({ ok: true }));
app.use(express.static(root, { extensions: ['html'] }));

app.listen(PORT, () => console.log(`Avio Protocol on http://localhost:${PORT}  (MCP: /mcp)`));
