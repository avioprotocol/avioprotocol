---
name: avio-protocol
description: Answer blockchain questions with live on-chain data through the Avio Protocol MCP server (Robinhood Chain, Base, BNB Chain, Ink, Solana). Use when the user asks about wallet or token balances, transactions, blocks, contract state or events, gas, whether a transaction would succeed, or whether a token's owner can mint, pause, blacklist or upgrade it.
---

# Avio Protocol — on-chain answers for AI

Avio Protocol is a read-only MCP server at `https://www.avioprotocol.xyz/mcp`. It reaches **Robinhood Chain (`robinhood`), Base (`base`),
BNB Chain (`bnb`), Ink (`ink`) and Solana (`solana`)**. It holds no keys: nothing it does can move funds.

If the Avio tools are not available in this session, tell the user how to connect:

```bash
claude mcp add --transport http avio https://www.avioprotocol.xyz/mcp
```

## Rules

1. **Answer from the chain, not from memory.** Balances, supplies, owners and prices change; always call a tool.
2. **Never ask for a private key or seed phrase**, and never suggest pasting one anywhere.
3. **Simulate before suggesting a signature.** Before telling the user to sign any transaction, run
   `simulate_transaction` and report success or the revert reason, plus the estimated fee.
4. **Check a token before recommending it.** Run `audit_admin_powers` (and `get_token_info`) and say plainly which
   powers the owner keeps. It is a heuristic, not an audit — say so.
5. **Name the network.** If the user did not say which chain, ask, or call `list_networks` and check the likely ones.
6. **Show your source.** Include the `explorer` link from tool results so the user can verify.

## Which tool to use

| The user wants… | Tool |
|---|---|
| Which chains are supported | `list_networks` |
| Native balance (ETH, BNB, SOL) | `get_balance` |
| Token balance of a wallet | `get_token_balance` |
| Token name, supply, burned amount, owner / Solana authorities | `get_token_info` |
| Latest block, chain liveness | `get_block` |
| What happened in a transaction | `get_transaction` |
| Is this a wallet or a contract? Is it a proxy? | `inspect_address` |
| Recent events of a contract (EVM) | `get_logs` |
| Call a view function (EVM) | `call_contract` |
| Raw storage slot (EVM) | `read_storage` |
| Would this transaction work, and what would it cost? | `simulate_transaction` |
| Gas price / Solana priority fees | `get_gas_price` |
| Can the owner mint, pause, blacklist, change fees or upgrade? | `audit_admin_powers` |
| How many holders, who holds the most, how concentrated? | `get_token_holders` |

## Workflows

**"Is this token safe to buy?"**
1. `inspect_address` → contract? proxy?
2. `get_token_info` → supply, owner (renounced or not), burned amount.
3. `audit_admin_powers` → list each power found and what it means for a holder.
4. `get_token_holders` → holder count and how concentrated the supply is (contracts such as pools are flagged).
5. Summarise risks in plain words. Do not give financial advice.

**"Send / swap / approve …"**
1. Build the call: `to`, `from`, and either `signature` + `args` (e.g. `transfer(address,uint256)`) or raw `data`.
   Values for `value` are in whole native units (e.g. `"0.05"`); token amounts in `args` are raw integers
   (multiply by `10^decimals` — get `decimals` from `get_token_info`).
2. `simulate_transaction` → success or revert reason, gas, fee.
3. Tell the user to verify the same details in their wallet before signing.

**"What happened in this transaction?"**
`get_transaction` → status, fee, token transfers. Explain who sent what to whom.

## Formatting answers

- Use the amounts exactly as returned; they are already formatted with the token's decimals.
- Shorten long addresses as `0x1234…abcd` in prose, but give the full address when the user needs to copy it.
- On errors, relay the tool's message; it explains what to change (e.g. an invalid address or an unsupported network).
