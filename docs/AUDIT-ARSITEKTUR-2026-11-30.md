# Audit Arsitektur Kode — Calculus Lab
Tanggal: 30 November 2026 (WITA) • Pemeriksa: EV • Repositori: `calculus-lab`, dari commit `69657e2` sampai `1e13b9f`

## Ringkasan
Fondasinya sehat. Pemisahan lapisan `core` → `app` → `ui`, penyimpanan yang aman, dan dua bahasa sudah berjalan sesuai rancangan. Audit menemukan **10 kekurangan**: satu berisiko kehilangan data, tiga soal pengetatan keamanan, dan sisanya soal ergonomi dan perawatan. **Semuanya sudah diperbaiki** di commit `1e13b9f`. Ada **6 saran** lanjutan yang sengaja belum dikerjakan (bagian D).

Bukti: setelah perbaikan, GitHub Actions di **Windows** menjalankan semua tes dengan library asli: **17/17 file lulus**, `npm audit` **0 celah**, dan build UI berhasil (`renderer.js` 2.579 KB). Ini juga pertama kalinya tes pengendali workspace (`tests/app/workspaces.test.mjs`) dijalankan dengan mathjs dan nerdamer, dan hasilnya lulus.

| Aspek | Sebelum | Sesudah | Catatan |
|---|---|---|---|
| Susunan | Baik di `core`/`app`, lemah di `ui` | Baik | `src/ui/main.js` 800 baris dipecah menjadi 8 file |
| Alur | Baik, dengan satu celah | Baik | Ketikan terakhir bisa hilang saat aplikasi ditutup; sekarang tidak |
| Keamanan | Baik | Sangat baik | Empat pengetatan Electron ditambahkan |
| Perawatan | Cukup | Baik | CI, aturan AI, dokumen keamanan, tes penjaga arsitektur |
| Efisiensi | Cukup | Cukup–baik | Library besar dibuat saat dipakai; ukuran bundle perlu diukur (D3) |

## A. Susunan dan ergonomi kode

### A1. `src/ui/main.js` tumbuh jadi satu file besar (diperbaiki)
Masalahnya sama dengan `app.js` di prototipe: 800 baris yang mencampur autosave, menu proyek, empat tab, grafik, segitiga, bahasa, dan tema. Setiap perubahan kecil berisiko merusak bagian lain.

Perbaikannya, UI dipecah per tanggung jawab:
```
src/ui/
  main.js        titik mulai (± 110 baris)
  context.js     alat bersama + objek app
  save.js        autosave
  project.js     aksi proyek & proyek awal
  workspaces.js  4 tampilan di balik 1 antarmuka
  views/functions.js · algebra.js · matrix.js · trig.js
  file-menu.js   menu melayang
```
Setiap file di `views/` mengekspor fungsi yang sama: `fillInputs, calculate, rerender, check, relabel, wire, show`. Jadi menambah tab baru cukup dengan membuat satu file, lalu mendaftarkannya di satu tempat. Ini juga cetakan untuk UI Figma nanti.

Penjaganya: `tests/architecture.test.mjs` sekarang gagal kalau ada file di `src/ui`, `src/app`, atau `electron` yang melebihi **400 baris**, atau kalau ada view yang tidak punya antarmuka lengkap.

### A2. Kursor melompat saat berpindah fungsi f1…f6 (diperbaiki)
Mengklik kolom f2 membangun ulang seluruh daftar fungsi, sehingga posisi kursor hilang. Sekarang hanya penanda fungsi aktif yang diganti (`setActive()` di `views/functions.js`).

### A3. Yang sudah baik (dipertahankan)
- Arah ketergantungan antar lapisan bersih dan dicek otomatis.
- `src/app` sepenuhnya murni (tanpa DOM), sehingga logika tampilan seperti posisi menu, geometri segitiga, sampling grafik, dan terjemahan bisa dites tanpa membuka jendela.
- Teks dua bahasa terpusat di satu kamus, dan pesan dari engine diterjemahkan lewat aturan yang dites.

## B. Alur

### B1. Ketikan terakhir bisa hilang saat aplikasi ditutup (diperbaiki, risiko data)
Autosave berjalan 1 detik setelah berhenti mengetik. Kalau jendela ditutup di dalam jeda itu, simpanan terakhir tidak sempat selesai, karena `beforeunload` tidak menunggu proses async.

Perbaikannya berupa jabat tangan saat menutup:
1. `electron/main.js` menahan penutupan dan mengirim `app:flush` ke UI.
2. UI menjalankan `flushSave()`, lalu menjawab `app:flushed`.
3. Main baru menutup jendela. Kalau UI tidak menjawab dalam 3 detik, jendela tetap ditutup supaya aplikasi tidak pernah macet.

### B2. Alur lain yang sudah benar
- Simpan berurutan, dan setiap simpan membawa revisi terbaru.
- Ketikan saat menyimpan tidak hilang.
- Penyimpanan bentrok ditolak.
- File rusak dipulihkan dari `.bak`.
- Proyek lama dimigrasi ke format baru.
- Ganti bahasa tidak menghitung ulang.

## C. Keamanan

| # | Temuan | Perbaikan |
|---|---|---|
| C1 | Pemeriksaan pemanggil IPC hanya mengecek awalan `file://`, jadi halaman lokal mana pun dianggap sah | Pemanggil harus jendela utama **dan** path halamannya sama persis dengan `dist/index.html` (`isOurPage()`) |
| C2 | Aplikasi bisa dibuka dua kali, sehingga dua salinan menulis file proyek yang sama | `requestSingleInstanceLock()`. Membuka aplikasi kedua kali hanya memfokuskan jendela yang sudah ada |
| C3 | Hanya *permintaan* izin perangkat yang ditolak, belum *pemeriksaan* izin | `setPermissionCheckHandler(() => false)` |
| C4 | File impor dibaca seluruhnya dulu, baru dicek ukurannya, sehingga file raksasa bisa menghabiskan memori | Ukuran dicek dengan `stat()` sebelum dibaca |
| — | Redirect belum ditolak | `will-redirect` sekarang ikut ditolak |

Semua pengetatan ini dijaga oleh tes arsitektur. Tes juga memastikan preload tetap membuka **tepat 10 fungsi**. Kalau ada yang menambah fungsi ke preload tanpa sengaja, tes gagal. Daftar ancaman lengkap dan penangkalnya ada di `docs/SECURITY.md`.

## D. Perawatan dan efisiensi

### Diperbaiki atau ditambahkan
| # | Kekurangan | Tambahan |
|---|---|---|
| D1 | Belum ada pengujian otomatis di GitHub | `.github/workflows/test.yml`: tes, `npm audit`, dan build di **Windows** pada setiap push. Hasilnya terlihat di tab **Actions** |
| D2 | Tidak ada panduan untuk asisten AI yang ikut mengubah kode | `AGENTS.md` (dibaca Codex dan lainnya) dan `CLAUDE.md` (merujuk ke AGENTS.md): aturan lapisan, kapan menaikkan versi engine/format, aturan teks dua bahasa, dan pengaturan keamanan yang tidak boleh dilemahkan |
| D3 | Library besar (`@cortex-js/compute-engine`) selalu dimuat walaupun UI sekarang tidak memakainya | Engine itu sekarang baru dibuat saat pertama dipakai, ditambah `"sideEffects": false` agar bundler bisa membuang modul yang tidak dipakai. Build sekarang mencetak ukuran `renderer.js` |
| D4 | Versi Node, format kode, dan perintah pemeriksaan belum tertulis | `engines` (Node ≥ 20), `.editorconfig`, `.prettierrc.json`, `npm run check`, `npm run format:check` |
| D5 | README belum menyebut `npm.cmd` untuk PowerShell | Ditambahkan |
| D6 | Belum ada dokumen keamanan | `docs/SECURITY.md` |

### Saran lanjutan (belum dikerjakan, dengan alasan)
1. **Merapikan format kode `src/core`.** 64 baris masih lebih dari 200 karakter, warisan gaya padat prototipe. Jalankan sekali `npm.cmd run format`, lalu `npm.cmd test`, lalu commit terpisah. Hasil hitung tidak berubah, dan tes membuktikannya. Belum kujalankan karena Prettier tidak bisa dipasang di lingkungan audit.
2. **Tes UI otomatis (end-to-end).** Logika sudah dites, tapi klik dan tampilan belum. Saran: Playwright untuk Electron, dikerjakan bersama UI Figma di Tahap 2, supaya tidak menulis tes untuk UI yang akan diganti.
3. **Ukur isi bundle 2.579 KB.** Aktifkan `metafile` di esbuild untuk melihat library mana yang paling besar. Untuk aplikasi desktop ukuran ini masih wajar, tapi angkanya berguna sebagai patokan.
4. **Kebijakan folder trash.** Proyek terhapus menumpuk tanpa batas. Usul: hapus otomatis isi trash yang lebih tua dari 30 hari, dengan pemberitahuan.
5. **Installer: code signing dan Electron fuses.** Masuk Tahap 4.
6. **Pecah `messages.js` per bahasa** (`id.js`, `en.js`) kalau sudah melewati sekitar 800 baris.

## E. Cara memeriksa sendiri
```
git pull
npm.cmd install
npm.cmd run check
npm.cmd start
```
Yang perlu dicoba manual:
- Ketik sesuatu, lalu langsung tutup jendela dalam satu detik. Saat dibuka lagi, ketikan itu harus masih ada.
- Buka aplikasi dua kali. Seharusnya tetap hanya satu jendela.
- Klik kolom f2 saat f1 aktif. Kursor tidak boleh melompat.
