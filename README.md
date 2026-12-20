# Avio Protocol

Satu endpoint MCP antara AI (Claude, ChatGPT, Cursor, VS Code, Zed) dan enam blockchain:
**Base, BNB Chain, Robinhood Chain, Ink, Elysium, Solana**.
Server ini hanya membaca (read-only): tidak menyimpan private key, dan tidak bisa menandatangani atau mengirim transaksi.

Satu server Node.js menyajikan dua hal:
- `/mcp`: endpoint MCP (Streamable HTTP, stateless, JSON-RPC lewat POST)
- `/`: situs web dari folder `public/`

## Menjalankan

```bash
npm install
npm start
```

Buka http://localhost:3000. Endpoint lokalnya adalah http://localhost:3000/mcp.

Uji cepat dengan curl:

```bash
curl -s http://localhost:3000/mcp -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_block","arguments":{"network":"robinhood"}}}'
```

## Jaringan

| id | Jaringan | Chain ID | RPC default |
|---|---|---|---|
| `base` | Base | 8453 | mainnet.base.org |
| `bnb` | BNB Chain | 56 | bsc-dataseed.bnbchain.org |
| `robinhood` | Robinhood Chain | 4663 | rpc.mainnet.chain.robinhood.com |
| `ink` | Ink | 57073 | rpc-gel.inkonchain.com |
| `elysium` | Elysium | 1339 | rpc.elysiumchain.tech |
| `solana` | Solana | — | api.mainnet-beta.solana.com |

Setiap RPC bisa diganti lewat variabel lingkungan (`RPC_BASE`, `RPC_BNB`, dst., lihat `.env.example`).
Untuk produksi, pakai RPC dari provider (Alchemy, QuickNode, Ankr) karena node publik membatasi jumlah request.
Node publik Base dan BNB juga menolak `eth_getLogs`, jadi `get_logs` di kedua jaringan itu perlu RPC provider.

## Tool (13)

`list_networks`, `get_balance`, `get_token_balance`, `get_token_info`, `get_block`, `get_transaction`,
`inspect_address`, `get_logs`, `read_storage`, `call_contract`, `simulate_transaction`, `get_gas_price`,
`audit_admin_powers`. Daftar lengkap dan contoh prompt ada di `public/product.html`.

## Deploy

Bisa di platform apa pun yang menjalankan Node 20+ atau Docker (Railway, Render, Fly.io, VPS):

```bash
docker build -t avio .
docker run -p 3000:3000 --env-file .env avio
```

Setelah online di domain Anda, ubah `endpoint` di `public/js/config.js` (misalnya `https://avioprotocol.xyz/mcp`).

## Struktur

| Path | Isi |
|---|---|
| `src/server.js` | Server Express: `/mcp`, CORS, rate limit, file statis |
| `src/tools.js` | Definisi ke-13 tool MCP |
| `src/networks.js` | Konfigurasi enam jaringan |
| `src/evm.js` | Fungsi baca untuk jaringan EVM (viem) |
| `src/solana.js` | Fungsi baca untuk Solana (JSON-RPC langsung) |
| `public/` | Situs web (lihat `public/js/config.js` untuk endpoint, akun X, contract address token) |
