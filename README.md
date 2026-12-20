# Avio Protocol — website

Landing site statis untuk **Avio Protocol**: satu endpoint MCP antara AI (Claude, ChatGPT, Cursor, VS Code, Zed) dan blockchain.
Tanpa framework dan tanpa build step: cukup HTML, CSS, dan JavaScript biasa.

## Jalankan secara lokal

```bash
python3 -m http.server 8000
```

Lalu buka http://localhost:8000.

## Struktur

| File | Isi |
|---|---|
| `index.html` | Beranda: 6 bab yang berganti saat di-scroll (Intro, Read, Connect, Control, Build, Live) |
| `product.html` | Cara kerja, daftar tool, dan jaringan |
| `clients.html` | Panduan setup untuk Claude, Cursor, VS Code, ChatGPT |
| `security.html` | Tanpa kunci (zero custody), simulasi, data, batasan |
| `build.html` | Status, roadmap, dan contoh API untuk developer |
| `js/config.js` | **Ubah di sini**: URL endpoint, akun X, email, contract address token |
| `js/scene.js` | Animasi partikel di canvas yang berubah bentuk per bab |
| `js/main.js` | Header/footer bersama, tombol copy, scroll per bab |
| `css/style.css` | Semua styling (warna ada di `:root`) |

## Yang masih perlu dibuat

Situs ini baru tampilan depannya saja. Agar teksnya benar-benar berlaku, server MCP di `/mcp` harus dibuat
dengan tool yang tercantum di `product.html` (read, simulate, compile, prepare_deploy).
Sesuaikan daftar tool dan jaringan di halaman-halaman ini dengan yang benar-benar sudah jalan.
