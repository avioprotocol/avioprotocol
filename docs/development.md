# Development

## Run locally

```bash
npm install
npm start          # http://localhost:3000 and http://localhost:3000/mcp
npm run dev        # same, restarts on file changes
```

On `localhost` the website automatically points its copy buttons at the local endpoint.

## Tests

```bash
npm test
```

The test suite runs offline: it checks the network registry, address validation, exact number formatting and the
MCP surface (14 tools, all read-only, clear errors on bad input) through an in-memory MCP client.

## Project layout

See [Architecture → Project layout](architecture.md#project-layout).

## Editing the website

- `public/index.html` — home page (scroll story).
- `public/js/scene.js` — the particle scene; `IS_LOGO` marks which chapters form the logo.
- `public/css/style.css` — theme colours live in `:root`.
- The product, connect, security and build pages are generated: edit `scripts/build-pages.py`, then run
  `npm run build:pages`.

## Adding a tool

1. Implement the read in `src/evm.js` and/or `src/solana.js`. It must not sign or send anything.
2. Register it in `src/tools.js` with a zod input schema and a clear description (the AI reads it).
3. Add it to `TOOLS` in `scripts/build-pages.py` and regenerate the pages.
4. Update the tool count in `test/unit.test.js` and in the docs.

## Adding a network

1. Add an entry to `NETWORKS` in `src/networks.js` (`kind: 'evm'` with `chainId`, or a new kind).
2. Verify its RPC answers `eth_chainId` with the expected value and allows `eth_getLogs`; if not, set `logsRpc`.
3. Add it to the network lists in `scripts/build-pages.py`, `public/index.html`, the docs and the tests.
