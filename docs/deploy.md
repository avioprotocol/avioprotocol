# Deploy

## Vercel (recommended)

The repository is ready for Vercel with no build step:

- `public/` is served as static files (the website).
- `api/mcp.js` runs as a serverless function, and `vercel.json` rewrites `/mcp` to it.

Steps:

1. In Vercel: **Add New → Project** and import this repository.
2. Framework Preset: **Other**. Leave the Build Command empty.
3. **Settings → Git → Production Branch**: the branch you deploy from.
4. Optional but recommended: **Settings → Environment Variables** (see below).
5. Deploy.

### Custom domain

1. **Settings → Domains → Add** `www.avioprotocol.xyz` (and `avioprotocol.xyz`, set to redirect to `www`).
2. Create the DNS records Vercel shows at your domain registrar, or switch the domain's nameservers to Vercel.
3. Wait for **Valid Configuration**. HTTPS certificates are issued automatically.

The site's canonical URLs, sitemap and MCP endpoint all use `https://www.avioprotocol.xyz`.
If you use another domain, change `endpoint` in `public/js/config.js` and the URLs in `scripts/build-pages.py`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `RPC_ROBINHOOD` | `rpc.mainnet.chain.robinhood.com` | Your Robinhood Chain RPC URL (the default network — the first one to upgrade) |
| `RPC_BASE` | public nodes | Your Base RPC URL (also used for logs) |
| `RPC_BNB` | public nodes | Your BNB Chain RPC URL (also used for logs) |
| `RPC_INK` | `rpc-gel.inkonchain.com` | Your Ink RPC URL |
| `RPC_SOLANA` | `api.mainnet-beta.solana.com` | Your Solana RPC URL |
| `RATE_LIMIT_PER_MIN` | `120` | Requests per minute per IP, per function instance |
| `PORT` | `3000` | Local/Docker only |

On Vercel the built-in rate limit counts per function instance, so it is only a coarse guard.
For real protection, enable Vercel Firewall rate limiting on `/mcp`.

## Verify a deployment

```bash
curl -s https://www.avioprotocol.xyz/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_networks","arguments":{}}}'
```

You should get the five networks back.

## Docker / any Node host

```bash
docker build -t avio .
docker run -p 3000:3000 --env-file .env avio
```

Or without Docker (Node 20+):

```bash
npm ci --omit=dev
npm start
```
