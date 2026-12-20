# Tool reference

Avio Protocol exposes **13 tools** over MCP. Every tool is read-only: none of them can sign or send a transaction.
Your AI client picks the right tool by itself; you only ask in plain words.

Networks: `base`, `bnb`, `robinhood`, `ink`, `solana` (aliases like `bsc`, `sol`, `robinhood chain` also work).

The example outputs below are **real responses** from mainnet, captured on 2026-12-20 when these docs were generated.

| Tool | Networks | What it does |
|---|---|---|
| [`list_networks`](#list_networks) | all | Lists the blockchains Avio Protocol can query, with chain IDs, native currency and explorer. |
| [`get_balance`](#get_balance) | all | Native coin balance of an address (ETH on Base, Robinhood Chain and Ink; BNB on BNB Chain; SOL on Solana). |
| [`get_token_balance`](#get_token_balance) | all | Balance of an ERC-20 token (EVM) or SPL token (Solana) held by an address, with symbol and decimals. |
| [`get_token_info`](#get_token_info) | all | Name, symbol, decimals, total supply, burned amount and owner of an ERC-20 token; or supply, decimals and mint/freeze authorities of an SPL token. |
| [`get_block`](#get_block) | all | A block (or Solana slot): number, hash, time, age and transaction count. |
| [`get_transaction`](#get_transaction) | all | A transaction with its status, fee and token transfers. |
| [`inspect_address`](#inspect_address) | all | Whether an address is a wallet or a contract/program. |
| [`get_logs`](#get_logs) | EVM | Event logs emitted by a contract over a block range (at most 2,000 blocks; default the last 1,000). |
| [`read_storage`](#read_storage) | EVM | Reads a raw 32-byte storage slot of a contract. |
| [`call_contract`](#call_contract) | EVM | Calls a view/pure function and decodes the result. |
| [`simulate_transaction`](#simulate_transaction) | all | Dry-runs a transaction on current state without signing or sending it. |
| [`get_gas_price`](#get_gas_price) | all | Current gas price (EVM, in gwei) or recent priority fees (Solana). |
| [`audit_admin_powers`](#audit_admin_powers) | all | Quick risk check of a token or contract: looks for mint, pause, blacklist, fee, trading-limit and upgrade functions and reports the owner. |

---

## `list_networks`

Lists the blockchains Avio Protocol can query, with chain IDs, native currency and explorer.

**Try asking:** “Which networks can you reach?”

_No parameters._

**Example call**

```json
{}
```

**Example result**

```json
[
  {
    "id": "base",
    "name": "Base",
    "type": "evm",
    "chainId": 8453,
    "currency": "ETH",
    "explorer": "https://basescan.org"
  },
  {
    "id": "bnb",
    "name": "BNB Chain",
    "type": "evm",
    "chainId": 56,
    "currency": "BNB",
    "explorer": "https://bscscan.com"
  },
  {
    "id": "robinhood",
    "name": "Robinhood Chain",
    "type": "evm",
    "chainId": 4663,
    "currency": "ETH",
    "explorer": "https://robinhoodchain.blockscout.com"
  },
  {
    "id": "ink",
    "name": "Ink",
    "type": "evm",
    "chainId": 57073,
    "currency": "ETH",
    "explorer": "https://explorer.inkonchain.com"
  },
  {
    "id": "solana",
    "name": "Solana",
    "type": "solana",
    "chainId": null,
    "currency": "SOL",
    "explorer": "https://solscan.io"
  }
]
```

---

## `get_balance`

Native coin balance of an address (ETH on Base, Robinhood Chain and Ink; BNB on BNB Chain; SOL on Solana).

**Try asking:** “How much ETH is in this wallet on Base?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `address` | string | yes | Wallet or contract address (0x… for EVM, base58 for Solana). |

**Example call**

```json
{
  "network": "base",
  "address": "0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A"
}
```

**Example result**

```json
{
  "network": "base",
  "address": "0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A",
  "balance": "2.999900574825265541",
  "symbol": "ETH",
  "raw": "2999900574825265541",
  "explorer": "https://basescan.org/address/0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A"
}
```

---

## `get_token_balance`

Balance of an ERC-20 token (EVM) or SPL token (Solana) held by an address, with symbol and decimals.

**Try asking:** “How much USDC does 0x9f…a21 hold on Base?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `token` | string | yes | Token contract address (EVM) or mint address (Solana). |
| `holder` | string | yes | Holder wallet address. |

**Example call**

```json
{
  "network": "base",
  "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "holder": "0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A"
}
```

**Example result**

```json
{
  "network": "base",
  "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "holder": "0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A",
  "symbol": "USDC",
  "decimals": 6,
  "balance": "79709.10502",
  "raw": "79709105020"
}
```

---

## `get_token_info`

Name, symbol, decimals, total supply, burned amount and owner of an ERC-20 token; or supply, decimals and mint/freeze authorities of an SPL token.

**Try asking:** “What is the total supply of this token?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `token` | string | yes | Token contract or mint address. |

**Example call**

```json
{
  "network": "base",
  "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
}
```

**Example result**

```json
{
  "network": "base",
  "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "name": "USD Coin",
  "symbol": "USDC",
  "decimals": 6,
  "totalSupply": "4161762343.197853",
  "burned": "26282.838137",
  "owner": "0x3ABd6f64A422225E61E435baE41db12096106df7",
  "ownerRenounced": false,
  "explorer": "https://basescan.org/token/0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
}
```

---

## `get_block`

A block (or Solana slot): number, hash, time, age and transaction count. Omit number for the latest.

**Try asking:** “What is the latest block on Robinhood Chain?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `number` | integer \| string | no | Block number or Solana slot. Omit for latest. |

**Example call**

```json
{
  "network": "robinhood"
}
```

**Example result**

```json
{
  "network": "robinhood",
  "number": "142406094",
  "hash": "0x2af6475abc73782f3c561144f1d17b78a4bdfa1c520b6bb2978f70db333bd91b",
  "time": "2026-12-20T05:31:36.000Z",
  "ageSeconds": 2,
  "transactions": 2,
  "gasUsed": "184624",
  "gasLimit": "1125899906842624",
  "baseFeeGwei": "0.020008",
  "explorer": "https://robinhoodchain.blockscout.com/block/142406094"
}
```

---

## `get_transaction`

A transaction with its status, fee and token transfers. EVM: 0x hash. Solana: base58 signature.

**Try asking:** “Did this transaction succeed and what did it cost?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `hash` | string | yes | Transaction hash or Solana signature. |

**Example call**

```json
{
  "network": "base",
  "hash": "0xac43a58c987a5e8a5940393533445758aecbb73bbeaa4773aeaa0d2b9f3a8c3a"
}
```

**Example result**

```json
{
  "network": "base",
  "hash": "0xac43a58c987a5e8a5940393533445758aecbb73bbeaa4773aeaa0d2b9f3a8c3a",
  "from": "0x170c025b622060ec23d2b8120f1a082aa8726858",
  "to": "0x563203867b12cf2405f415042db11f6fa9fb937b",
  "contractCreated": null,
  "value": "0 ETH",
  "status": "success",
  "block": "72771604",
  "method": "0x00bbeac2",
  "explorer": "https://basescan.org/tx/0xac43a58c987a5e8a5940393533445758aecbb73bbeaa4773aeaa0d2b9f3a8c3a",
  "gasUsed": "212890",
  "fee": "0.00000107966482252 ETH",
  "logCount": 6,
  "tokenTransfers": [
    {
      "token": "0x182fa643e5f29d5eca75e7b9cf9336a3fe4620b2",
      "symbol": "O",
      "from": "0x1E8A70d90Ef9763B2AacA3B5a2222d7749c35f7A",
      "to": "0x563203867b12Cf2405f415042db11f6fA9FB937b",
      "amount": "26.810950541933623089"
    },
    {
      "token": "0x182fa643e5f29d5eca75e7b9cf9336a3fe4620b2",
      "symbol": "O",
      "from": "0x563203867b12Cf2405f415042db11f6fA9FB937b",
      "to": "0x498581fF718922c3f8e6A244956aF099B2652b2b",
      "amount": "26.810950541933623089"
    }
  ],
  "…": "more transfers omitted in this example"
}
```

---

## `inspect_address`

Whether an address is a wallet or a contract/program. EVM: bytecode size and EIP-1967 proxy implementation. Solana: owner program and account type.

**Try asking:** “Is this address a wallet or a contract?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `address` | string | yes |  |

**Example call**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
}
```

**Example result**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "isContract": true,
  "bytecodeBytes": 1852,
  "proxy": {
    "standard": "ZeppelinOS (legacy)",
    "implementation": "0x2Ce6311ddAE708829bc0784C967b7d77D19FD779"
  },
  "explorer": "https://basescan.org/address/0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
}
```

---

## `get_logs`

Event logs emitted by a contract over a block range (at most 2,000 blocks; default the last 1,000). Pass an event signature to decode, e.g. "Transfer(address indexed from, address indexed to, uint256 value)". EVM only.

**Try asking:** “Show the last Transfer events of this token on Ink.”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | EVM network id: base, bnb, robinhood, ink. |
| `address` | string | yes | Contract address. |
| `fromBlock` | integer \| string | no |  |
| `toBlock` | integer \| string | no |  |
| `event` | string | no | Event signature to filter and decode. |

**Example call**

```json
{
  "network": "ink",
  "address": "0x4200000000000000000000000000000000000006",
  "event": "Transfer(address indexed from, address indexed to, uint256 value)"
}
```

**Example result**

```json
{
  "network": "ink",
  "address": "0x4200000000000000000000000000000000000006",
  "fromBlock": "64245284",
  "toBlock": "64246284",
  "count": 711,
  "truncated": true,
  "logs": [
    {
      "block": "64246281",
      "tx": "0x738d06d345b449f307f2a9973e09a3fee1f81b67f9255945fc82acea76daf60b",
      "event": "Transfer",
      "args": {
        "from": "0x939E398d2c31b0757d009222de99c6e461d3de15",
        "to": "0xaC7fC3e9b9d3377a90650fe62B858fF56bD841C9",
        "value": "1033501272528957"
      }
    },
    {
      "block": "64246281",
      "tx": "0xc28e059a11c6ffd6afd99d6c04054da64a2aadd2217bfe164b42da60f0d3acb3",
      "event": "Transfer",
      "args": {
        "from": "0xe401FF701957E62DF09b9a6fd555Dbd4Ef3d828a",
        "to": "0x63469B9532E95C3a269D3070A31cf9f5c23204e7",
        "value": "7362217510182194422"
      }
    }
  ],
  "…": "98 more logs omitted in this example"
}
```

---

## `read_storage`

Reads a raw 32-byte storage slot of a contract. EVM only.

**Try asking:** “What is in slot 0 of this contract?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | EVM network id: base, bnb, robinhood, ink. |
| `address` | string | yes |  |
| `slot` | string | yes | Slot as a number or 0x hex. |

**Example call**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "slot": "0"
}
```

**Example result**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "slot": "0x0",
  "value": "0x0000000000000000000000003abd6f64a422225e61e435bae41db12096106df7"
}
```

---

## `call_contract`

Calls a view/pure function and decodes the result. Signature example: "balanceOf(address) view returns (uint256)". EVM only.

**Try asking:** “What does balanceOf return for my address?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | EVM network id: base, bnb, robinhood, ink. |
| `address` | string | yes | Contract address. |
| `signature` | string | yes | Function signature with return types. |
| `args` | array | no | Arguments in order. Big numbers as strings. |
| `from` | string | no |  |
| `blockNumber` | integer \| string | no |  |

**Example call**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "signature": "balanceOf(address) view returns (uint256)",
  "args": [
    "0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A"
  ]
}
```

**Example result**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "function": "balanceOf",
  "result": "79709105020",
  "raw": "0x000000000000000000000000000000000000000000000000000000128f086b7c"
}
```

---

## `simulate_transaction`

Dry-runs a transaction on current state without signing or sending it. Returns success or the revert reason, plus gas and fee. EVM: give from, to, and either data or signature+args, and optional value in whole native units (e.g. "0.1"). Solana: give an unsigned transaction as base64 in "transaction".

**Try asking:** “Would sending 50 USDC from my wallet go through?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `from` | string | no |  |
| `to` | string | no |  |
| `value` | string | no | Native amount in whole units, e.g. "0.05". |
| `data` | string | no | Raw calldata (0x…). |
| `signature` | string | no | Function signature to encode instead of data, e.g. "transfer(address,uint256)". |
| `args` | array | no |  |
| `transaction` | string | no | Solana only: base64 serialized transaction. |

**Example call**

```json
{
  "network": "base",
  "from": "0x000000000000000000000000000000000000dEaD",
  "to": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "signature": "transfer(address,uint256)",
  "args": [
    "0x3304E22DDaa22bCdC5fCa2269b418046aE7b566A",
    "1000000"
  ]
}
```

**Example result**

```json
{
  "network": "base",
  "from": "0x000000000000000000000000000000000000dEaD",
  "to": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "value": "0",
  "success": true,
  "returnData": "0x0000000000000000000000000000000000000000000000000000000000000001",
  "gas": "45439",
  "gasPriceGwei": "0.006043942",
  "estimatedFee": "0.000000274630680538 ETH",
  "note": "Snapshot of current state. Nothing was signed or sent; check details again in your wallet."
}
```

---

## `get_gas_price`

Current gas price (EVM, in gwei) or recent priority fees (Solana).

**Try asking:** “How expensive is gas on BNB Chain right now?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |

**Example call**

```json
{
  "network": "bnb"
}
```

**Example result**

```json
{
  "network": "bnb",
  "gasPriceGwei": "0.05"
}
```

---

## `audit_admin_powers`

Quick risk check of a token or contract: looks for mint, pause, blacklist, fee, trading-limit and upgrade functions and reports the owner. On Solana, reports mint and freeze authority. A heuristic, not an audit.

**Try asking:** “Can the owner freeze or mint this token?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: base, bnb, robinhood, ink, solana. |
| `address` | string | yes | Contract or mint address. |

**Example call**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
}
```

**Example result**

```json
{
  "network": "base",
  "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "proxy": {
    "standard": "ZeppelinOS (legacy)",
    "implementation": "0x2Ce6311ddAE708829bc0784C967b7d77D19FD779"
  },
  "owner": "0x3ABd6f64A422225E61E435baE41db12096106df7",
  "ownerRenounced": false,
  "functionsFound": {
    "mint": [
      "mint(address,uint256)"
    ],
    "pause": [
      "pause()",
      "unpause()"
    ],
    "blacklist": [
      "blacklist(address)"
    ],
    "upgrade": [
      "upgradeTo(address)",
      "upgradeToAndCall(address,bytes)"
    ],
    "ownership": [
      "transferOwnership(address)"
    ]
  },
  "note": "Heuristic: looks for known function selectors in the bytecode. It can miss renamed functions and is not an audit."
}
```
