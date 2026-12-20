# Avio Protocol

Satu endpoint MCP antara AI (Claude, ChatGPT, Cursor, VS Code, Zed) dan lima blockchain:
**Base, BNB Chain, Robinhood Chain, Ink, Solana**.
Server ini hanya membaca (read-only): tidak menyimpan private key, dan tidak bisa menandatangani atau mengirim transaksi.

Proyek ini menyajikan dua hal:
- `/mcp`: endpoint MCP (Streamable HTTP, stateless, JSON-RPC lewat POST)
- `/`: situs web dari folder `public/`

Di Vercel, `public/` disajikan sebagai file statis dan `/mcp` dijalankan oleh serverless function `api/mcp.js`.
Untuk lokal, `npm start` menjalankan keduanya dalam satu server Express.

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
| `solana` | Solana | — | api.mainnet-beta.solana.com |

Setiap RPC bisa diganti lewat variabel lingkungan (`RPC_BASE`, `RPC_BNB`, dst., lihat `.env.example`).
Untuk produksi, pakai RPC dari provider (Alchemy, QuickNode, Ankr) karena node publik membatasi jumlah request.
Node publik resmi Base dan BNB menolak `eth_getLogs`, jadi `get_logs` di kedua jaringan itu otomatis memakai node PublicNode
(`base-rpc.publicnode.com`, `bsc-rpc.publicnode.com`). Kalau `RPC_BASE`/`RPC_BNB` diisi, semua query memakai RPC itu.

## Tool (13)

`list_networks`, `get_balance`, `get_token_balance`, `get_token_info`, `get_block`, `get_transaction`,
`inspect_address`, `get_logs`, `read_storage`, `call_contract`, `simulate_transaction`, `get_gas_price`,
`audit_admin_powers`. Daftar lengkap dan contoh prompt ada di `public/product.html`.

## Deploy ke Vercel

1. Push repo ini ke GitHub (sudah).
2. Di Vercel: **Add New → Project**, pilih repo `avioprotocol`.
3. Framework Preset: **Other**. Biarkan Build Command kosong; Output Directory sudah diatur `public` lewat `vercel.json`.
4. (Opsional, disarankan) **Settings → Environment Variables**: isi `RPC_BASE`, `RPC_BNB`, dst. dengan URL RPC provider.
5. Deploy.

### Menghubungkan domain avioprotocol.xyz

1. Di project Vercel: **Settings → Domains → Add**, masukkan `avioprotocol.xyz`.
   Saat ditanya, tambahkan juga `www.avioprotocol.xyz` sebagai redirect ke `avioprotocol.xyz`.
2. Vercel menampilkan record DNS yang harus dibuat. Masukkan persis seperti yang ditampilkan di panel DNS tempat Anda membeli domain.
   Biasanya: record **A** untuk `@` (domain utama) dan record **CNAME** untuk `www`.
   Cara lain: ganti nameserver domain ke nameserver Vercel, lalu Vercel mengatur DNS-nya sendiri.
3. Tunggu sampai status domain di Vercel menjadi **Valid Configuration**. SSL (https) dibuat otomatis.

Setelah itu endpoint MCP-nya adalah `https://avioprotocol.xyz/mcp`, sama dengan yang sudah tertulis di `public/js/config.js`.
URL kanonik, `sitemap.xml`, dan `robots.txt` juga sudah memakai domain ini.

Catatan Vercel:
- Batas waktu function diatur 30 detik (`api/mcp.js`). Di paket Hobby, batas maksimal mengikuti ketentuan Vercel.
- Rate limit bawaan (`RATE_LIMIT_PER_MIN`) dihitung per instance function, jadi hanya perlindungan kasar. Untuk perlindungan sungguhan, aktifkan Firewall / rate limiting di dashboard Vercel.

Alternatif di luar Vercel (Docker, Railway, Render, VPS):

```bash
docker build -t avio .
docker run -p 3000:3000 --env-file .env avio
```

## Struktur

| Path | Isi |
|---|---|
| `api/mcp.js` | Serverless function Vercel untuk `/mcp` |
| `vercel.json` | Konfigurasi Vercel: folder `public`, rewrite `/mcp` |
| `src/mcp.js` | Handler MCP bersama: CORS, rate limit, transport stateless |
| `src/server.js` | Server Express untuk lokal/Docker: `/mcp` + file statis |
| `src/tools.js` | Definisi ke-13 tool MCP |
| `src/networks.js` | Konfigurasi lima jaringan |
| `src/evm.js` | Fungsi baca untuk jaringan EVM (viem) |
| `src/solana.js` | Fungsi baca untuk Solana (JSON-RPC langsung) |
| `public/` | Situs web (lihat `public/js/config.js` untuk endpoint, akun X, contract address token) |
