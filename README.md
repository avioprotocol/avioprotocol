<p align="center">
  <a href="https://www.avioprotocol.xyz"><img src="docs/images/banner.jpg" alt="Avio Protocol — one endpoint between AI and every chain" width="100%"></a>
</p>

<p align="center">
  <a href="https://www.avioprotocol.xyz"><img alt="Website" src="https://img.shields.io/badge/website-avioprotocol.xyz-7c3aed?style=flat-square"></a>
  <a href="https://x.com/avioprotocol"><img alt="X" src="https://img.shields.io/badge/X-@avioprotocol-000000?style=flat-square&logo=x"></a>
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Streamable%20HTTP-a78bfa?style=flat-square">
  <img alt="Tools" src="https://img.shields.io/badge/tools-14%20read--only-8b5cf6?style=flat-square">
  <img alt="Networks" src="https://img.shields.io/badge/networks-5-c4b5fd?style=flat-square">
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A520-5b21b6?style=flat-square&logo=node.js&logoColor=white">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-ddd6fe?style=flat-square"></a>
</p>

<p align="center">
  <b><a href="https://www.avioprotocol.xyz">Website</a></b> ·
  <b><a href="docs/getting-started.md">Get started</a></b> ·
  <b><a href="docs/tools.md">Tools</a></b> ·
  <b><a href="docs/README.md">Docs</a></b> ·
  <b><a href="https://x.com/avioprotocol">X / Twitter</a></b>
</p>

---

**Avio Protocol** gives any AI client a single endpoint to five blockchains — **Robinhood Chain, Base, BNB Chain, Ink and Solana**.
Ask in plain words; your AI queries live chain state, dry-runs transactions before you sign, and checks what a token's
owner can do. Avio holds **no keys**: every signature stays in your own wallet.

```
https://www.avioprotocol.xyz/mcp
```

No account. No API key. Nothing to install.

## Highlights

- **Read the chain** — balances, tokens, blocks, transactions, event logs, storage and contract calls, live from a node.
- **Simulate before you sign** — success or the exact revert reason, gas and fee, on current state.
- **Know a token before you buy** — mint, pause, blacklist, fee, limit and upgrade powers, following proxies to the real code.
- **Works with your AI** — Claude, Claude Code, ChatGPT, Cursor, VS Code, Zed: anything that speaks MCP.
- **Zero custody** — no wallet on the server, no tool can send, nothing is stored.
- **Search page** — paste any contract, wallet or tx hash at [avioprotocol.xyz/search](https://www.avioprotocol.xyz/search) for a live report with holders and a rule-based Avio Score.

## Quick start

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

> *What is the latest block on Robinhood Chain?*
> *Can the owner of this token on Base mint more or freeze my balance?*
> *Would sending 50 USDC from my wallet go through right now, and what would it cost?*

## See it work

<p align="center"><img src="docs/images/demo-audit.png" alt="audit_admin_powers on USDC (Base), real output" width="820"></p>

<sub>A real call to <code>audit_admin_powers</code> on USDC (Base): Avio follows the proxy to the implementation and finds the mint, pause, blacklist and upgrade functions.</sub>

## Tools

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

## Networks

| Network | id | Chain ID | Gas |
|---|---|---|---|
| Robinhood Chain | `robinhood` | 4663 | ETH |
| Base | `base` | 8453 | ETH |
| BNB Chain | `bnb` | 56 | BNB |
| Ink | `ink` | 57073 | ETH |
| Solana | `solana` | — | SOL |

## $AVIO

The official $AVIO token, on **Robinhood Chain** and **Base**:

| Network | Contract address | Explorer |
|---|---|---|
| Robinhood Chain (4663) | `0x7EABA7B21691b590153501C838f73eD5cCa675aa` | [Blockscout](https://robinhoodchain.blockscout.com/token/0x7EABA7B21691b590153501C838f73eD5cCa675aa) |
| Base (8453) | `0x33d681Af5C464A0327837BDe718035444dA5cCCc` | [Basescan](https://basescan.org/token/0x33d681Af5C464A0327837BDe718035444dA5cCCc) |

Only trust these addresses, the website and posts from [@avioprotocol](https://x.com/avioprotocol). You can check the contract with Avio itself:

> *Use Avio to run audit_admin_powers on 0x7EABA7B21691b590153501C838f73eD5cCa675aa on Robinhood Chain.*

## Claude skill

[`skills/avio-protocol/SKILL.md`](skills/avio-protocol/SKILL.md) teaches Claude to use Avio well: answer from the chain,
simulate before suggesting a signature, check a token before recommending it, and link to the explorer.

## The website

<table>
  <tr>
    <td><img src="docs/images/site-hero.jpg" alt="Home"></td>
    <td><img src="docs/images/site-live.jpg" alt="Live chapter"></td>
  </tr>
  <tr>
    <td><img src="docs/images/site-connect.jpg" alt="Connect chapter"></td>
    <td><img src="docs/images/site-tools.jpg" alt="Tools page"></td>
  </tr>
</table>

<p align="center"><img src="docs/images/site-mobile.jpg" alt="Mobile" width="260"></p>

A dependency-free site in [`public/`](public): a scroll-driven particle scene that forms the Avio logo, and setup guides
for every major AI client. Live at **[www.avioprotocol.xyz](https://www.avioprotocol.xyz)**.

## How it works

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

Avio never holds keys and cannot send transactions. Simulations are snapshots; always verify in your wallet.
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

## License

[MIT](LICENSE) © 2026 Avio Protocol
