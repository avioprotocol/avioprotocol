# Architecture

<p align="center"><img src="images/architecture.png" alt="Architecture diagram" width="900"></p>

## Request flow

1. Your AI client sends a JSON-RPC `tools/call` over HTTPS `POST` to `/mcp`.
2. On Vercel, `/mcp` is rewritten to the serverless function `api/mcp.js`.
3. `src/mcp.js` applies CORS and a per-instance rate limit, then creates a **fresh** `McpServer` and a stateless
   `StreamableHTTPServerTransport` for this one request.
4. `src/tools.js` validates the arguments (zod schemas) and resolves the network (`src/networks.js`).
5. EVM networks go through `src/evm.js` (viem); Solana goes through `src/solana.js` (plain JSON-RPC, no SDK).
6. The result is returned as JSON text content. Errors become tool errors (`isError: true`) with a readable message,
   never a crash.

## Why stateless

- Scales to zero and back on serverless platforms; any instance can answer any request.
- Nothing to leak: no sessions, no user data, no keys.
- `GET` and `DELETE` on `/mcp` return `405`, as the MCP spec allows for stateless servers.

## Project layout

```
avioprotocol/
├── api/mcp.js            Vercel serverless function for /mcp
├── src/
│   ├── mcp.js            shared handler: CORS, rate limit, stateless transport
│   ├── tools.js          the 13 MCP tools
│   ├── networks.js       network registry and RPC configuration
│   ├── evm.js            EVM reads, simulation, proxy detection, admin-power check
│   ├── solana.js         Solana reads and simulation over JSON-RPC
│   └── server.js         Express server for local development and Docker
├── public/               the website (static)
├── skills/avio-protocol/ Claude skill
├── docs/                 documentation
├── test/                 offline unit tests
├── scripts/              site page generator
├── vercel.json           Vercel config
└── Dockerfile            container image for self-hosting
```

## Key dependencies

| Package | Role |
|---|---|
| `@modelcontextprotocol/sdk` | Official MCP server and transport |
| `viem` | EVM client: calls, logs, simulation, ABI encoding |
| `zod` | Tool input validation |
| `express` | Local/Docker server only (not used on Vercel) |
