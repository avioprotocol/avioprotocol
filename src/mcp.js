// Shared MCP request handler, used by the local Express server and the Vercel function.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerTools } from './tools.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

function buildServer() {
  const server = new McpServer(
    { name: 'avio-protocol', title: 'Avio Protocol', version: '0.1.0' },
    { instructions: 'Read-only blockchain gateway for Robinhood Chain (the default network), Base, BNB Chain, Ink and Solana. ' +
        'It holds no keys and cannot sign or send transactions. Use simulate_transaction before suggesting the user sign anything.' },
  );
  registerTools(server);
  return server;
}

function sendJson(res, status, obj, extra = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...extra });
  res.end(JSON.stringify(obj));
}

// a small per-instance rate limit per IP (public node quotas are shared by everyone)
const hits = new Map();
let windowStart = Date.now();
const LIMIT = Number(process.env.RATE_LIMIT_PER_MIN || 120);
function limited(req) {
  if (Date.now() - windowStart > 60_000) { hits.clear(); windowStart = Date.now(); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '?';
  const n = (hits.get(ip) || 0) + 1;
  hits.set(ip, n);
  return n > LIMIT;
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || 'null') : req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : undefined;
}

// stateless: a fresh server + transport per request, nothing kept between calls
export async function handleMcp(req, res) {
  for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed. This endpoint is stateless: use POST.' }, id: null }, { Allow: 'POST' });
  }
  if (limited(req)) return sendJson(res, 429, { jsonrpc: '2.0', error: { code: -32000, message: 'Too many requests, slow down.' }, id: null });

  let body;
  try { body = await readBody(req); } catch {
    return sendJson(res, 400, { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null });
  }
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { transport.close(); server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (e) {
    console.error('mcp error', e);
    if (!res.headersSent) sendJson(res, 500, { jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
  }
}
