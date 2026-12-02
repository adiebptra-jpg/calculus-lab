# Keamanan Calculus Lab

## Apa yang dilindungi
Calculus Lab menyimpan data belajar berisiko rendah: rumus, grafik, dan catatan. Data rahasia dan data klien **tidak** disimpan di sini; itu tugas Arc Lab (PRD v0.3). Yang paling penting dijaga:
1. **Keutuhan.** Hasil tidak boleh salah diam-diam, dan proyek tidak boleh rusak.
2. **Ketersediaan.** Pekerjaan tidak boleh hilang.
3. **Komputer pengguna.** Rumus atau file impor tidak boleh bisa menjalankan kode.

## Kemungkinan serangan dan penangkalnya
| Ancaman | Penangkal | Di mana | Dites oleh |
|---|---|---|---|
| Rumus berisi kode (`import(...)`, akses properti) | Hanya jenis node tertentu yang diterima; mathjs ≥ 15.2 | `core/expression/compile.js` | `tests/app/workspaces.test.mjs` |
| File impor yang dimanipulasi | Batas 2 MB (dicek sebelum dibaca); skema ketat; `__proto__` ditolak; impor selalu jadi proyek baru | `storage/schema.js`, `electron/main.js`, `electron/storage/file-store.js` | `tests/storage/*.test.mjs` |
| ID proyek dipakai untuk menembus folder (`../`) | ID hanya `a-z 0-9 -`, dicek di UI, IPC, dan file-store | `electron/main.js`, `file-store.js` | `file-store.test.mjs` |
| Script jahat di tampilan (XSS) | Tanpa `innerHTML`; CSP `script-src 'self'` tanpa inline/eval | `src/ui/*`, `src/ui/index.html` | `tests/architecture.test.mjs` |
| UI dipakai untuk menjangkau sistem | `contextIsolation`, `sandbox`, tanpa `nodeIntegration`; preload hanya membuka 12 fungsi (`setLook` hanya menerima tema dan latar yang dikenal; `windowControl` hanya tutup, kecilkan, dan perbesar); pemanggil IPC harus halaman kita sendiri | `electron/main.js`, `electron/preload.cjs` | `architecture.test.mjs` |
| Halaman lain atau jendela baru | Navigasi, redirect, webview, dan `window.open` ditolak | `electron/main.js` | `architecture.test.mjs` |
| Izin perangkat (kamera, mikrofon, lokasi) | Semua permintaan dan pemeriksaan izin ditolak | `electron/main.js` | `architecture.test.mjs` |
| Dua aplikasi menulis file yang sama | Kunci satu instance; penjaga revisi saat simpan | `electron/main.js`, `file-store.js` | `file-store.test.mjs` |
| Listrik mati saat menyimpan | Tulis ke file sementara lalu rename; cadangan `.bak` | `file-store.js` | `file-store.test.mjs` |
| Aplikasi ditutup sebelum autosave | Penutupan menunggu UI selesai menyimpan (maksimal 3 detik) | `electron/main.js`, `src/ui/main.js` | — (uji manual) |
| Library dengan celah yang diketahui | `npm audit` di CI pada setiap push | `.github/workflows/test.yml` | CI |

## Belum ditangani (sengaja)
- **Code signing installer.** Akan dibahas di Tahap 4 (installer). Tanpa ini Windows SmartScreen akan memperingatkan saat pemasangan.
- **Electron fuses** (misalnya mematikan `RunAsNode`). Diatur saat pemaketan installer.
- **FRIDAY.** Kontrol SAFE-05 dan SAFE-06 berlaku saat FRIDAY dibangun.

## Melaporkan masalah
Repositori ini privat. Catat temuan sebagai issue di GitHub dengan label `security`.
