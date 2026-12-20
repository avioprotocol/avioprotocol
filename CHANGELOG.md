# Changelog

## Unreleased

### Changed
- Robinhood Chain is now the home network: listed first everywhere and used by every tool when no network is given.
- The $AVIO contract address field on the website now reads "Robinhood Chain".

## 0.1.0 — 2026-12-20

First public release.

### Added
- MCP endpoint (Streamable HTTP, stateless) with 13 read-only tools.
- Networks: Base, BNB Chain, Robinhood Chain, Ink, Solana.
- Transaction simulation with revert reasons and fee estimates (EVM and Solana).
- Admin-power check with proxy detection: EIP-1967, beacon, ZeppelinOS, EIP-1167.
- Log queries on Base and BNB through PublicNode, with automatic range narrowing for busy contracts.
- Website with a scroll-driven particle scene, setup guides for every major AI client.
- Vercel deployment, Dockerfile, documentation, Claude skill and offline test suite.
- MIT license.
