# Changelog

## Unreleased

### Added
- $AVIO on Base: `0x33d681Af5C464A0327837BDe718035444dA5cCCc`, shown on the website next to the Robinhood Chain contract and in Search examples; wallet lookups show the $AVIO balance on both chains.
- `get_token_holders` tool: holder count and top holders, counted from the chain itself (explorer API on Ink).
- Search page: paste a contract, wallet or tx hash for a live report with an Avio Score and holders.
- Official $AVIO contract address on Robinhood Chain.

## 0.1.0 — 2026-12-20

First public release.

### Added
- MCP endpoint (Streamable HTTP, stateless) with 13 read-only tools.
- Networks: Robinhood Chain, Base, BNB Chain, Ink, Solana.
- Transaction simulation with revert reasons and fee estimates (EVM and Solana).
- Admin-power check with proxy detection: EIP-1967, beacon, ZeppelinOS, EIP-1167.
- Log queries on Base and BNB through PublicNode, with automatic range narrowing for busy contracts.
- Website with a scroll-driven particle scene, setup guides for every major AI client.
- Vercel deployment, Dockerfile, documentation, Claude skill and offline test suite.
- MIT license.
