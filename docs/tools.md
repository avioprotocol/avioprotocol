# Tool reference

Avio Protocol exposes **14 tools** over MCP. Every tool is read-only: none of them can sign or send a transaction.
Your AI client picks the right tool by itself; you only ask in plain words.

Networks: `robinhood`, `base`, `bnb`, `ink`, `solana` (aliases like `bsc`, `sol`, `robinhood chain` also work).

The example outputs below are **real responses** from mainnet, captured on 2026-12-21 when these docs were generated.

| Tool | Networks | What it does |
|---|---|---|
| [`list_networks`](#list_networks) | all | Lists the blockchains Avio Protocol can query, with chain IDs, native currency and explorer. |
| [`get_balance`](#get_balance) | all | Native coin balance of an address (ETH on Robinhood Chain, Base and Ink; BNB on BNB Chain; SOL on Solana). |
| [`get_token_balance`](#get_token_balance) | all | Balance of an ERC-20 token (EVM) or SPL token (Solana) held by an address, with symbol and decimals. |
| [`get_token_info`](#get_token_info) | all | Name, symbol, decimals, total supply, burned amount and owner of an ERC-20 token; or supply, decimals and mint/freeze authorities of an SPL token. |
| [`get_token_holders`](#get_token_holders) | all | Holder count and the largest holders of a token, with each share of the supply, burn addresses and contracts flagged, and concentration figures. |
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
    "id": "robinhood",
    "name": "Robinhood Chain",
    "type": "evm",
    "chainId": 4663,
    "currency": "ETH",
    "explorer": "https://robinhoodchain.blockscout.com"
  },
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

Native coin balance of an address (ETH on Robinhood Chain, Base and Ink; BNB on BNB Chain; SOL on Solana).

**Try asking:** “How much ETH is in this wallet on Base?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
  "totalSupply": "4186659078.294154",
  "burned": "26282.838137",
  "owner": "0x3ABd6f64A422225E61E435baE41db12096106df7",
  "ownerRenounced": false,
  "explorer": "https://basescan.org/token/0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
}
```

---

## `get_token_holders`

Holder count and the largest holders of a token, with each share of the supply, burn addresses and contracts flagged, and concentration figures. EVM: counted from the chain itself (or the explorer API on Ink); tokens with very long histories may be refused. Solana: the largest token accounts.

**Try asking:** “Who are the top holders of $AVIO?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
| `token` | string | yes | Token contract or mint address. |
| `limit` | integer | no | How many top holders to return (default 10). |

**Example call**

```json
{
  "network": "robinhood",
  "token": "0x7EABA7B21691b590153501C838f73eD5cCa675aa",
  "limit": 5
}
```

**Example result**

```json
{
  "network": "robinhood",
  "token": "0x7EABA7B21691b590153501C838f73eD5cCa675aa",
  "symbol": "AVIO",
  "decimals": 18,
  "totalSupply": "1000000000",
  "holderCount": 56,
  "complete": true,
  "top10Percent": 83.2372,
  "largestWalletPercent": 3.267,
  "top10WalletsPercent": 19.2247,
  "burnedPercent": 1.4583,
  "topHolders": [
    {
      "rank": 1,
      "address": "0x8366a39CC670B4001A1121B8F6A443A643e40951",
      "balance": "630906358.563927084122902439",
      "percent": 63.0906,
      "isBurn": false,
      "isContract": true
    },
    {
      "rank": 2,
      "address": "0x197b3Ab8C95Fd61e4BDfA254ac4Dd0CC2B67fED3",
      "balance": "32670142.118094633911963725",
      "percent": 3.267,
      "isBurn": false,
      "isContract": false
    },
    {
      "rank": 3,
      "address": "0x2A716B891D0D550ccd3f417aCFf7A018eb8E82EC",
      "balance": "31382894.468500372012129463",
      "percent": 3.1382,
      "isBurn": false,
      "isContract": false
    },
    {
      "rank": 4,
      "address": "0x4D356f15A97A2BC6978780f7A105D7806B413BE6",
      "balance": "29586187.755141519884262764",
      "percent": 2.9586,
      "isBurn": false,
      "isContract": true
    },
    {
      "rank": 5,
      "address": "0x054bA7aea30797D9Adf02c0d84b9e12a2C87d891",
      "balance": "29582247.64817321264047407",
      "percent": 2.9582,
      "isBurn": false,
      "isContract": false
    }
  ],
  "source": "Transfer events replayed from the Robinhood Chain node (557 events)",
  "note": null
}
```

---

## `get_block`

A block (or Solana slot): number, hash, time, age and transaction count. Omit number for the latest.

**Try asking:** “What is the latest block on Robinhood Chain?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
  "number": "143611502",
  "hash": "0x423a1b584962645dd1057252a6984f436f6ce7abac1900fcb033e49075ad5a20",
  "time": "2026-12-21T21:03:45.000Z",
  "ageSeconds": 1,
  "transactions": 4,
  "gasUsed": "182757",
  "gasLimit": "1125899906842624",
  "baseFeeGwei": "0.020188",
  "explorer": "https://robinhoodchain.blockscout.com/block/143611502"
}
```

---

## `get_transaction`

A transaction with its status, fee and token transfers. EVM: 0x hash. Solana: base58 signature.

**Try asking:** “Did this transaction succeed and what did it cost?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
| `hash` | string | yes | Transaction hash or Solana signature. |

**Example call**

```json
{
  "network": "base",
  "hash": "0xd2a3f210c72847961581851b6b0033857c4228175f1a8b3b1b64147fc7aca3d3"
}
```

**Example result**

```json
{
  "network": "base",
  "hash": "0xd2a3f210c72847961581851b6b0033857c4228175f1a8b3b1b64147fc7aca3d3",
  "from": "0x3269d9779f48b48e217b9762e837951758125161",
  "to": "0xbe5a54de1fde720e36b986136f14ee4e31aac6e3",
  "contractCreated": null,
  "value": "0 ETH",
  "status": "success",
  "block": "73483240",
  "method": "0xf5240000",
  "explorer": "https://basescan.org/tx/0xd2a3f210c72847961581851b6b0033857c4228175f1a8b3b1b64147fc7aca3d3",
  "gasUsed": "27380",
  "fee": "0.00000013994651784 ETH",
  "logCount": 0,
  "tokenTransfers": []
}
```

---

## `inspect_address`

Whether an address is a wallet or a contract/program. EVM: bytecode size and EIP-1967 proxy implementation. Solana: owner program and account type.

**Try asking:** “Is this address a wallet or a contract?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
| `network` | string | yes | EVM network id: robinhood, base, bnb, ink. |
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
  "fromBlock": "64387612",
  "toBlock": "64388612",
  "count": 2133,
  "truncated": true,
  "logs": [
    {
      "block": "64388607",
      "tx": "0x4ef0ddf207bf3a90cd600eab038501adbcf208dce775fc7f4a6c6a38d0601c95",
      "event": "Transfer",
      "args": {
        "from": "0x360E68faCcca8cA495c1B759Fd9EEe466db9FB32",
        "to": "0xa32B99005c135546033944e407c53B290b5e3582",
        "value": "329089616770026728"
      }
    },
    {
      "block": "64388607",
      "tx": "0x4ef0ddf207bf3a90cd600eab038501adbcf208dce775fc7f4a6c6a38d0601c95",
      "event": "Transfer",
      "args": {
        "from": "0xa32B99005c135546033944e407c53B290b5e3582",
        "to": "0x63469B9532E95C3a269D3070A31cf9f5c23204e7",
        "value": "329089616770026728"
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
| `network` | string | yes | EVM network id: robinhood, base, bnb, ink. |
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
| `network` | string | yes | EVM network id: robinhood, base, bnb, ink. |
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
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
  "gasPriceGwei": "0.006063418",
  "estimatedFee": "0.000000275515650502 ETH",
  "note": "Snapshot of current state. Nothing was signed or sent; check details again in your wallet."
}
```

---

## `get_gas_price`

Current gas price (EVM, in gwei) or recent priority fees (Solana).

**Try asking:** “How expensive is gas on BNB Chain right now?”

| Parameter | Type | Required | Description |
|---|---|---|---|
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |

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
| `network` | string | yes | Network id: robinhood, base, bnb, ink, solana. |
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
