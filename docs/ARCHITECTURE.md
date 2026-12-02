# Arsitektur Calculus Lab

## Gambaran besar

```
┌──────────────── Electron main process (electron/) ────────────────┐
│  main.js        jendela, keamanan, dialog, IPC                   │
│  storage/       file proyek di disk (simpan atomik, .bak, trash) │
└───────────────▲───────────────────────────────────────────────────┘
                │  hanya lewat preload.cjs (window.calculusLab)
┌───────────────┴──────── Renderer / UI (sandbox) ──────────────────┐
│  src/ui/        tampilan sementara → nanti desain Figma          │
│      │ memanggil                                                  │
│  src/app/       pengendali workspace, state, sampling grafik     │
│      │ memanggil                                                  │
│  src/core/      LOGIKA DASAR: matematika murni                   │
│  src/storage/   skema format proyek (dipakai UI & main)          │
└───────────────────────────────────────────────────────────────────┘
```

Panah hanya boleh mengarah ke bawah. `core` tidak tahu ada `app`, `app` tidak tahu ada `ui`.

## Lapisan dan aturannya

| Folder | Isi | Boleh | Tidak boleh |
|---|---|---|---|
| `src/core/` | Semua matematika: rumus, kalkulus, aljabar, matriks, segitiga, vektor | mathjs, nerdamer, file lain di `core` | DOM, Electron, file, jaringan |
| `src/storage/` | Skema & validasi format proyek | `core/version.js` | DOM, Electron, file |
| `src/app/` | Mengubah state proyek menjadi hasil siap tampil; grafik → polyline; geometri segitiga (`triangle-diagram.js`); posisi menu melayang (`floating.js`); geometri grafik 3D (`surface.js`); susunan rumus (`math-layout.js`); teks dua bahasa (`app/i18n`) | `core`, `storage` | DOM, Electron |
| `src/ui/` | Tampilan, dipecah per tanggung jawab (lihat di bawah) | `app`, `storage`, `window.calculusLab` | `innerHTML`, akses file langsung |
| `electron/` | Jendela, menu, dialog, baca/tulis file; tampilan jendela (`window-look.js`: Acrylic di Windows 11 22H2+, latar cat sendiri di versi lain; bilah judul bawaan Windows disembunyikan dan diganti tiga tombol bulat di toolbar) | Node, Electron, `storage`, `core/version.js` | menghitung matematika |
| `src/friday/` | Dicadangkan, belum aktif | — | — |

`tests/architecture.test.mjs` memeriksa aturan-aturan ini secara otomatis. Kalau ada yang melanggar, `npm test` gagal.

## Susunan `src/ui`
| File | Tugas |
|---|---|
| `main.js` | Titik mulai: menyalakan aplikasi, tab, catatan, bahasa, tema, Ctrl+S, penutupan |
| `context.js` | Alat bersama: `$`, `el`, `fill`, `svgEl`, preferensi, `t()`, status, dan objek `app` (state, info, hasil terakhir) |
| `save.js` | Autosave: jeda 1 detik, satu simpan dalam satu waktu, tidak kehilangan ketikan |
| `project.js` | Aksi proyek dari menu melayang dan pemilihan proyek saat mulai |
| `workspaces.js` | Keempat tampilan di balik satu antarmuka |
| `views/functions.js`, `algebra.js`, `matrix.js`, `trig.js` | Satu file per tab. Masing-masing mengekspor `fillInputs, calculate, rerender, check, relabel, wire, show` |
| `file-menu.js` | Menu melayang ala AssistiveTouch, termasuk pilihan latar (Desktop / Calculus Lab) |
| `look.js` | Tema Siang/Malam, latar jendela, dan tombol kaca ☀/☾ di toolbar |
| `parts.js` | Komponen bersama sesuai Figma: kartu hasil, kartu langkah, tombol segmen, papan rumus (di Aljabar langsung, di tab lain lewat tombol √α) |
| `surface-view.js` | Grafik 3D di tab Fungsi: menggambar permukaan z = f(x, y) di canvas, putar dengan seret, zoom dengan roda. Geometrinya di `src/app/surface.js` (murni, dites) |
| `math-view.js` | Menggambar rumus bertumpuk (pecahan, pangkat, akar) dari `src/app/math-layout.js`; dipakai untuk pratinjau saat mengetik dan hasil Aljabar |
| `fonts/` | Inter (SIL OFL 1.1), dibundel agar tampilan sama di semua komputer |

Setiap tab memakai tiga panel kaca yang sama: input | tampilan utama | langkah penyelesaian. Hasil diperbarui langsung saat mengetik. Teks tampilan (x², −, langkah LaTeX menjadi rumus terbaca) dirapikan oleh `src/app/format.js`; susunan rumus bertumpuk dibuat oleh `src/app/math-layout.js` (murni, dites). Mesin tetap menerima teks yang diketik apa adanya. Warna mengikuti variabel Figma "Calculus Lab / Tema" (mode Siang dan Malam) dan semuanya ada sebagai token di bagian atas `styles.css`. Saat UI Figma masuk, cukup isi `views/` dan `index.html`/`styles.css` yang diganti. `save.js`, `project.js`, dan `context.js` tetap bisa dipakai.

## Kenapa disusun begini
- **Redesign tidak menyentuh matematika.** Saat UI Figma masuk, cukup `src/ui/` yang diganti. `core` dan `app` tetap.
- **Matematika bisa dites tanpa membuka aplikasi.** Semua yang ada di `core` dan `app` bisa dites dengan `node`.
- **Keamanan berlapis.** UI berjalan di sandbox tanpa Node. Satu-satunya pintu ke sistem adalah 12 fungsi di `preload.cjs`, dan setiap argumen diperiksa ulang di `main.js`. Ini sama seperti pintu gedung yang punya satu meja resepsionis.
- **Arc Lab nanti tinggal membaca format proyek** yang dijelaskan di `PROJECT-FORMAT.md`.

## Alur satu perhitungan (contoh: limit)
1. User mengetik di `#fnExpression`. `ui/main.js` memanggil `state.update('functions', …)`, lalu autosave terjadwal.
2. User menekan Calculate. `ui/main.js` memanggil `runFunctions(state.project.workspaces.functions)`.
3. `app/workspaces/functions.js` memanggil `computeLimit()` dari `core`.
4. `core/calculus/limit.js` mencoba urutan ini: limit di tak hingga secara analitik, lalu aljabar eksak, lalu sampel numerik.
5. Hasilnya `{kind: 'exact' | 'estimate' | …}`. UI menampilkan "=" atau "≈" sesuai `kind`.

## Versi engine
`src/core/version.js` menyimpan `ENGINE_VERSION`. **Naikkan versinya setiap kali perubahan di `core` bisa mengubah hasil.** Setiap kali proyek disimpan, versi ini ikut tercatat. Kalau proyek dibuka dengan engine yang berbeda, aplikasi menampilkan peringatan (DATA-03).

## Menambah fitur baru
1. Tulis logikanya di `src/core/<topik>/` dan ekspor lewat `src/core/index.js`.
2. Tulis tesnya di `tests/core/`.
3. Buat pengendali di `src/app/workspaces/`, yang mengembalikan `{ok, …}` atau `{ok:false, error}`.
4. Kalau fitur itu perlu disimpan: tambahkan field di `src/storage/schema.js` (`defaultWorkspaces` + validasi), naikkan `FORMAT_VERSION`, dan tulis migrasinya di `parseProject`.
5. Terakhir, buat UI-nya di `src/ui/views/`, lalu daftarkan di `src/ui/workspaces.js`.

## Penutupan aplikasi
Saat jendela ditutup, `electron/main.js` meminta UI menyelesaikan penyimpanan dulu (`app:flush`). UI menjalankan `flushSave()` lalu menjawab `app:flushed`. Kalau UI tidak menjawab dalam 3 detik, aplikasi tetap ditutup. Jadi ketikan terakhir tidak hilang.

## Dua bahasa (Indonesia & Inggris)
- Semua teks yang dibaca pengguna ada di `src/app/i18n/messages.js`, dengan kunci yang sama untuk `id` (bawaan) dan `en`.
- **Engine tetap berbahasa Inggris.** Pesan dari `core` (misalnya `Unknown function: sinn`) dikenali oleh `src/app/i18n/core-messages.js` lalu diterjemahkan. Pesan error mathjs juga dikenali, seperti "Unexpected end of expression (char 5)". Dengan begitu tes dan hasil engine tidak bergantung pada bahasa tampilan.
- Pengendali di `src/app` tidak pernah mengembalikan kalimat jadi. Yang dikembalikan adalah pesan berbentuk `{key, params}` atau `{core: teksAsli}`, dan UI menerjemahkannya dengan `t(...)`. Karena itu ganti bahasa tidak perlu menghitung ulang.
- Pesan yang tidak dikenali tetap ditampilkan apa adanya, tidak pernah disembunyikan.
- `tests/app/i18n.test.mjs` gagal kalau ada kunci yang hanya ada di satu bahasa, kunci yang dipakai tapi tidak didefinisikan, atau pesan engine baru yang belum diterjemahkan.
- Langkah penyelesaian (matriks, segitiga) masih berbahasa Inggris dan diberi catatan.

**Menambah pesan baru:** tambahkan kuncinya di `id` dan `en`. Kalau pesannya datang dari `core`, tambahkan juga aturannya di `core-messages.js`.
