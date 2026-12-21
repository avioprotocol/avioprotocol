# Security model

> **Avio Protocol reads the chain and previews transactions. It never holds keys, and nothing moves unless you sign it in your own wallet.**

## Zero custody

| Guarantee | How it is enforced |
|---|---|
| No wallet on the server | There is no private key, seed phrase or signing code anywhere in this repository. |
| Tools cannot send | All 14 tools are read-only RPC calls (`eth_call`, `eth_getLogs`, `getAccountInfo`, `simulateTransaction`…). None calls `eth_sendRawTransaction` or `sendTransaction`. Every tool is marked `readOnlyHint: true`. |
| You sign in your wallet | The only path that moves funds is your own wallet signing and broadcasting. It never passes through Avio. |

## Simulation

`simulate_transaction` runs a transaction against the chain **as it is right now**, without a signature.

- **Will it go through?** Success, or the exact revert reason the contract gives. Real example from Base:
  `execution reverted: ERC20: transfer amount exceeds balance`.
- **What will it cost?** A gas estimate and the fee at the current gas price.
- **A snapshot, not a promise.** Prices, balances and gas move between the dry-run and your signature.
  Always check the details again in your wallet.

## Admin-power check

`audit_admin_powers` looks inside a token contract — following EIP-1967, beacon, ZeppelinOS and EIP-1167 proxies to the
code that actually runs — for functions that can affect holders: **mint, pause, blacklist, fees, trading limits, upgrades
and ownership**. On Solana it reports the mint and freeze authority.

It is a heuristic based on known function selectors. It can miss renamed or obfuscated functions. **It is not an audit.**

## Your data

| | |
|---|---|
| Accounts | None. No sign-up, no login, no API key. |
| Sessions | None. The server is stateless: a fresh MCP server answers each request and is discarded. |
| Storage | No database. Requests are not stored. |
| Logs | The app itself logs only server errors. The hosting platform (e.g. Vercel) keeps its standard request logs. |
| Where requests go | Your question becomes a standard JSON-RPC call to a public node for the network you named ([Networks](networks.md)). Holder lookups on Ink use the public Blockscout API. |

## Known limits

- **AI can be wrong.** Models can misread data or call the wrong tool. Confirm amounts and addresses in your wallet.
- **Public nodes** can rate-limit, lag or fail.
- **Not financial advice.** Avio reports what is on-chain; decisions are yours.

## Reporting a vulnerability

Please do not open a public issue. See [SECURITY.md](../SECURITY.md).
