# Getting started with Avio MCP

> Looking to launch a token? See [Launchpad](launchpad.md).

Avio Protocol gives your AI a way to read five blockchains — **Robinhood Chain, Base, BNB Chain, Ink and Solana** — through one URL.
There is no account, no API key and nothing to install.

## 1. Add the endpoint

```
https://www.avioprotocol.xyz/mcp
```

Add it to your AI app as a **custom MCP server** (sometimes called a *connector*). The quickest route:

```bash
claude mcp add --transport http avio https://www.avioprotocol.xyz/mcp
```

Other apps: see [Connect your AI client](connect-clients.md).

## 2. Ask in plain words

Start a new chat and try:

- *Which networks can you reach?*
- *What is the latest block on Robinhood Chain?*
- *How much USDC does `0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A` hold on Base?*
- *Can the owner of this token mint more or freeze my balance? `0x8335…2913` on Base*
- *Would sending 50 USDC from my wallet go through right now?*

Your AI picks the right [tool](tools.md), Avio queries a live node, and the answer comes straight from the chain.

## 3. Sign only what you have checked

Avio never holds keys and cannot send anything. When your AI suggests a transaction, ask it to run
`simulate_transaction` first: you'll see whether it succeeds, the exact revert reason if not, and the fee.
Then sign in your own wallet — or don't.

## Try it without an AI

The endpoint is plain JSON-RPC over HTTP:

```bash
curl -s https://www.avioprotocol.xyz/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_block","arguments":{"network":"base"}}}'
```

<p align="center"><img src="images/demo-audit.png" alt="audit_admin_powers called with curl" width="760"></p>
