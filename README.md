<p align="center">
  <a href="https://www.avioprotocol.xyz"><img src="docs/images/banner.jpg" alt="Avio Protocol — launch on Ink, liquidity locked for good" width="100%"></a>
</p>

<p align="center">
  <a href="https://www.avioprotocol.xyz/launch"><img alt="Launchpad: live on Ink" src="https://img.shields.io/badge/launchpad-live%20on%20Ink-22c55e?style=flat-square"></a>
  <a href="https://www.avioprotocol.xyz/token.html?t=0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242"><img alt="$AVIO on Ink" src="https://img.shields.io/badge/%24AVIO-Ink-7c3aed?style=flat-square"></a>
  <a href="https://github.com/avioprotocol/avioprotocol/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/avioprotocol/avioprotocol/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://www.avioprotocol.xyz"><img alt="Website" src="https://img.shields.io/badge/website-avioprotocol.xyz-7132f5?style=flat-square"></a>
  <img alt="Uniswap V4" src="https://img.shields.io/badge/Uniswap-V4-ff007a?style=flat-square">
  <a href="https://x.com/avioprotocol"><img alt="X" src="https://img.shields.io/badge/X-@avioprotocol-000000?style=flat-square&logo=x"></a>
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Streamable%20HTTP-a78bfa?style=flat-square">
  <img alt="Tools" src="https://img.shields.io/badge/tools-14%20read--only-8b5cf6?style=flat-square">
  <img alt="Networks" src="https://img.shields.io/badge/networks-5-c4b5fd?style=flat-square">
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A520-5b21b6?style=flat-square&logo=node.js&logoColor=white">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-ddd6fe?style=flat-square"></a>
</p>

<p align="center">
  <b><a href="https://www.avioprotocol.xyz/launch">Launch a token</a></b> ·
  <b><a href="https://www.avioprotocol.xyz/explore">Explore</a></b> ·
  <b><a href="https://www.avioprotocol.xyz/token.html?t=0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242">$AVIO</a></b> ·
  <b><a href="docs/launchpad.md">Launchpad docs</a></b> ·
  <b><a href="docs/getting-started.md">Avio MCP</a></b> ·
  <b><a href="docs/tools.md">Tools</a></b> ·
  <b><a href="docs/README.md">Docs</a></b> ·
  <b><a href="https://x.com/avioprotocol">X / Twitter</a></b>
</p>

---

**Avio Protocol** is a token launchpad on **Ink**, checked by Avio. Create a token with a logo and open its Uniswap V4
pool in **one transaction**: the whole supply goes into the pool, the liquidity is locked forever, and the token
has **no owner**. Creators pick a **1–10% trading fee** and earn it in **ETH** on every buy and sell.

Every launch comes with a live **Avio report** — supply, holders, admin powers and an Avio Score — powered by the
same read-only tools your AI can use through the **Avio MCP** endpoint on five chains.

> **Live on Ink.** The launchpad is open to everyone at [avioprotocol.xyz/launch](https://www.avioprotocol.xyz/launch), and the
> official **$AVIO** was launched from it. The contracts are open source and tested (22 tests on an Ink mainnet fork with the live
> Uniswap V4) but **not audited yet** — use small amounts.

<table>
  <tr>
    <td><img src="docs/images/site-hero.jpg" alt="Home: Launch on Ink. Locked for good."></td>
    <td><img src="docs/images/site-launch.jpg" alt="Launch page: name, symbol, logo, description, fee"></td>
  </tr>
  <tr>
    <td><img src="docs/images/site-token.jpg" alt="Token page: market cap, candles, trades and Buy/Sell"></td>
    <td><img src="docs/images/site-explore.jpg" alt="Explore: every launch, live from the chain"></td>
  </tr>
</table>

## Contracts on Ink

| | Address |
|---|---|
| **Avio Launchpad** | [`0xB19Ef1a7Da2892452dC769FE27742e5814B46000`](https://explorer.inkonchain.com/address/0xB19Ef1a7Da2892452dC769FE27742e5814B46000) |
| **$AVIO** (official) | [`0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242`](https://explorer.inkonchain.com/token/0x05fFb35C32D69a69fC27F5b6D70F70f3cc5F9242) |
| Uniswap V4 PoolManager | [`0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32`](https://explorer.inkonchain.com/address/0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32) |
| Uniswap Universal Router (trades) | [`0x112908dac86e20e7241b0927479ea3bf935d1fa0`](https://explorer.inkonchain.com/address/0x112908dac86e20e7241b0927479ea3bf935d1fa0) |

Only trust the $AVIO address above, as posted by [@avioprotocol](https://x.com/avioprotocol) and on the website.

## Launchpad

| | |
|---|---|
| **Launch** | Name, symbol, logo, description and links, trading fee and an optional first buy — one signature, no ETH to deposit; launch fee 0.00025 ETH |
| **Liquidity** | Uniswap V4 pool on Ink; every token starts at a **2 ETH market cap**; the whole supply as single-sided liquidity, held by the launchpad, which cannot withdraw it |
| **Token** | Plain ERC-20, 1,000,000,000 supply, no owner: no mint, pause, blacklist, tax or upgrade |
| **Creator fee** | The pool's fee, 1%–10% on buys and sells, fixed forever; 0.4% to the platform, the rest to the creator, paid in ETH |
| **Logo & info** | Logo, description and Website / X / Telegram links stored on-chain with the launch |
| **Token page** | Market cap, candle chart, every trade and a Buy/Sell panel through Uniswap's Universal Router |
| **Pages** | [Launch](https://www.avioprotocol.xyz/launch) · [Explore](https://www.avioprotocol.xyz/explore) · [Portfolio](https://www.avioprotocol.xyz/portfolio) (holdings, creator fees, Collect to ETH) |
| **Wallets** | Browser wallets, WalletConnect for phones and email sign-in, through [Privy](https://www.privy.io) |

Guide: [docs/launchpad.md](docs/launchpad.md) · Contracts, tests and deploy script: [launchpad/](launchpad/)

## Avio MCP

One endpoint gives any AI client live access to **Ink, Robinhood Chain, Base, BNB Chain and Solana**: read chain state,
dry-run transactions before you sign, and check what a token's owner can do. It holds **no keys**.

```
https://www.avioprotocol.xyz/mcp
```

No account. No API key. Nothing to install. Or paste any contract into [Search](https://www.avioprotocol.xyz/search)
for the same report in your browser.

### Quick start

**Claude Code**

```bash
claude mcp add --transport http avio https://www.avioprotocol.xyz/mcp
```

**Cursor** — `.cursor/mcp.json`

```json
{ "mcpServers": { "avio": { "url": "https://www.avioprotocol.xyz/mcp" } } }
```

**VS Code** — `.vscode/mcp.json`

```json
{ "servers": { "avio": { "type": "http", "url": "https://www.avioprotocol.xyz/mcp" } } }
```

Claude apps, ChatGPT and others: [docs/connect-clients.md](docs/connect-clients.md).

Then ask:

> *What is the latest block on Ink?*
> *Can the owner of this token on Base mint more or freeze my balance?*
> *Would sending 50 USDC from my wallet go through right now, and what would it cost?*

### See it work

<p align="center"><img src="docs/images/demo-audit.png" alt="audit_admin_powers on USDC (Base), real output" width="820"></p>

<sub>A real call to <code>audit_admin_powers</code> on USDC (Base): Avio follows the proxy to the implementation and finds the mint, pause, blacklist and upgrade functions.</sub>

### Tools

| Tool | What it does |
|---|---|
| `list_networks` | The five networks, with chain IDs, native currency and explorer |
| `get_balance` | Native balance: ETH, BNB or SOL |
| `get_token_balance` | ERC-20 or SPL token balance of a holder |
| `get_token_info` | Name, symbol, supply, burned amount, owner — or Solana mint/freeze authority |
| `get_block` | Latest or given block / slot: hash, time, age, transactions |
| `get_transaction` | Status, fee and token transfers of a transaction |
| `inspect_address` | Wallet or contract? Proxy and implementation |
| `get_logs` | Decoded event logs over up to 2,000 blocks (EVM) |
| `read_storage` | Raw storage slot (EVM) |
| `call_contract` | Read-only contract call, decoded (EVM) |
| `simulate_transaction` | Dry-run: success or revert reason, gas, fee |
| `get_gas_price` | Gas price, or Solana priority fees |
| `audit_admin_powers` | Mint, pause, blacklist, fee, limit and upgrade powers |
| `get_token_holders` | Holder count and top holders, with burn and contract addresses flagged |

Full reference with parameters and **real mainnet output**: [docs/tools.md](docs/tools.md).

### Networks

| Network | id | Chain ID | Gas |
|---|---|---|---|
| Ink | `ink` | 57073 | ETH |
| Robinhood Chain | `robinhood` | 4663 | ETH |
| Base | `base` | 8453 | ETH |
| BNB Chain | `bnb` | 56 | BNB |
| Solana | `solana` | — | SOL |

## Claude skill

[`skills/avio-protocol/SKILL.md`](skills/avio-protocol/SKILL.md) teaches Claude to use Avio well: answer from the chain,
simulate before suggesting a signature, check a token before recommending it, and link to the explorer.

## The website

<table>
  <tr>
    <td><img src="docs/images/site-earn.jpg" alt="Earn chapter"></td>
    <td><img src="docs/images/site-lock.jpg" alt="Lock chapter"></td>
  </tr>
</table>

<p align="center"><img src="docs/images/site-mobile.jpg" alt="Mobile" width="260"></p>

A dependency-free site in [`public/`](public): a scroll-driven particle scene that forms the Avio logo, the
launchpad pages (sources in [`web/`](web/), bundled with `npm run build:web`) and Avio Search. Live at
**[www.avioprotocol.xyz](https://www.avioprotocol.xyz)**.

## How Avio MCP works

<p align="center"><img src="docs/images/architecture.png" alt="Architecture" width="900"></p>

A stateless MCP server (official TypeScript SDK) runs as a Vercel function at `/mcp`. Each request gets a fresh server;
EVM reads go through [viem](https://viem.sh), Solana through plain JSON-RPC. More in [docs/architecture.md](docs/architecture.md).

## Run your own

```bash
git clone https://github.com/avioprotocol/avioprotocol.git
cd avioprotocol
npm install
npm start        # site on :3000, MCP on :3000/mcp
npm test         # offline test suite
```

Deploy to Vercel in one click-through, or use the Dockerfile: [docs/deploy.md](docs/deploy.md).

## Documentation

[Launchpad](docs/launchpad.md) ·
[Getting started](docs/getting-started.md) ·
[Connect clients](docs/connect-clients.md) ·
[Tools](docs/tools.md) ·
[Networks](docs/networks.md) ·
[Security](docs/security.md) ·
[Architecture](docs/architecture.md) ·
[Deploy](docs/deploy.md) ·
[Development](docs/development.md) ·
[FAQ](docs/faq.md) ·
[Roadmap](docs/roadmap.md)

## Security

The launchpad is live but **not audited yet**: use small amounts, and check any token's page and Avio report before you buy. Avio never holds keys and the MCP tools
cannot send transactions; you sign everything in your own wallet.
Report vulnerabilities privately — see [SECURITY.md](SECURITY.md).

## Contributing

Issues and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).

## Contributors

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/avioprotocol">
        <img src="https://github.com/avioprotocol.png?size=120" width="80" alt="@avioprotocol"><br>
        <sub><b>@avioprotocol</b></sub>
      </a><br>
      <sub>Creator & maintainer</sub>
    </td>
  </tr>
</table>

## Community

- Website: [www.avioprotocol.xyz](https://www.avioprotocol.xyz)
- X / Twitter: [@avioprotocol](https://x.com/avioprotocol)
- Email: [hello@avioprotocol.xyz](mailto:hello@avioprotocol.xyz)

## Third-party

Charts use [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache-2.0).
Email and social sign-in use [Privy](https://www.privy.io) (`privyAppId` in `public/js/config.js`).
Trading goes through Uniswap's Universal Router; the launchpad vendors only MIT-licensed Uniswap V4 sources.

## License

[MIT](LICENSE) © 2026 Avio Protocol
