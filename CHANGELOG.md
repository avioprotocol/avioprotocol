# Changelog

## Unreleased

### Removed
- Official token contract addresses, from the website, Search examples and README.

### Added
- Launch page (`/launch`): connect a wallet, launch a token on Ink, see the cost and starting price before signing, and browse recent launches with links to their Avio reports. Shows "Not deployed yet" until the launchpad address is set.
- `launchpad/`: Avio Launchpad contracts for Ink (token + Uniswap V2 pool in one transaction, LP burned), with 13 tests on an Ink mainnet fork. Not audited, not deployed.
- `get_token_holders` tool: holder count and top holders, counted from the chain itself (explorer API on Ink).
- Search page: paste a contract, wallet or tx hash for a live report with an Avio Score and holders.

## 0.1.0 — 2026-12-20

First public release.

### Removed
- Official token contract addresses, from the website, Search examples and README.

### Added
- MCP endpoint (Streamable HTTP, stateless) with 13 read-only tools.
- Networks: Robinhood Chain, Base, BNB Chain, Ink, Solana.
- Transaction simulation with revert reasons and fee estimates (EVM and Solana).
- Admin-power check with proxy detection: EIP-1967, beacon, ZeppelinOS, EIP-1167.
- Log queries on Base and BNB through PublicNode, with automatic range narrowing for busy contracts.
- Website with a scroll-driven particle scene, setup guides for every major AI client.
- Vercel deployment, Dockerfile, documentation, Claude skill and offline test suite.
- MIT license.
