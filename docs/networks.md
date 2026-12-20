# Networks

**Robinhood Chain is the home network.** It is listed first, and every tool uses it when the request names no network.

| id | Network | Type | Chain ID | Gas token | Explorer |
|---|---|---|---|---|---|
| `robinhood` | **Robinhood Chain** (default) | EVM (Arbitrum Orbit) | 4663 | ETH | [robinhoodchain.blockscout.com](https://robinhoodchain.blockscout.com) |
| `base` | Base | EVM (OP Stack) | 8453 | ETH | [basescan.org](https://basescan.org) |
| `bnb` | BNB Chain | EVM | 56 | BNB | [bscscan.com](https://bscscan.com) |
| `ink` | Ink | EVM (OP Stack) | 57073 | ETH | [explorer.inkonchain.com](https://explorer.inkonchain.com) |
| `solana` | Solana | SVM | — | SOL | [solscan.io](https://solscan.io) |

Aliases are accepted: `bsc`, `binance`, `bnb chain`, `robinhood chain`, `rh`, `sol`.

## Default RPC nodes

| Network | Default RPC | Used for logs | Override |
|---|---|---|---|
| Robinhood Chain | `rpc.mainnet.chain.robinhood.com` | same | `RPC_ROBINHOOD` |
| Base | `mainnet.base.org` | `base-rpc.publicnode.com` | `RPC_BASE` |
| BNB Chain | `bsc-dataseed.bnbchain.org` | `bsc-rpc.publicnode.com` | `RPC_BNB` |
| Ink | `rpc-gel.inkonchain.com` | same | `RPC_INK` |
| Solana | `api.mainnet-beta.solana.com` | — | `RPC_SOLANA` |

The official public Base and BNB nodes refuse `eth_getLogs`, so log queries on those two networks go to PublicNode.
If you set `RPC_BASE` or `RPC_BNB`, every query on that network (logs included) uses your URL.

## Limits to know

- **Public nodes have quotas.** Heavy traffic should use a provider (Alchemy, QuickNode, Ankr…) via `RPC_*`.
- **Log queries** cover at most 2,000 blocks per call (default: the last 1,000). If a busy contract exceeds a node's
  result cap, Avio keeps the newest blocks and narrows the range automatically — the response says so in `narrowed`.
- **Solana history**: very old transactions may not be served by the public node.

## Adding a network

See [Development → Adding a network](development.md#adding-a-network).
