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
| `src/app/` | Mengubah state proyek menjadi hasil siap tampil; grafik → polyline | `core`, `storage` | DOM, Electron |
| `src/ui/` | Tampilan: membaca input, menggambar hasil | `app`, `storage`, `window.calculusLab` | `innerHTML`, akses file langsung |
| `electron/` | Jendela, menu, dialog, baca/tulis file | Node, Electron, `storage`, `core/version.js` | menghitung matematika |
| `src/friday/` | Dicadangkan, belum aktif | — | — |

`tests/architecture.test.mjs` memeriksa aturan-aturan ini secara otomatis. Kalau ada yang melanggar, `npm test` gagal.

## Kenapa disusun begini
- **Redesign tidak menyentuh matematika.** Saat UI Figma masuk, cukup `src/ui/` yang diganti. `core` dan `app` tetap.
- **Matematika bisa dites tanpa membuka aplikasi.** Semua yang ada di `core` dan `app` bisa dites dengan `node`.
- **Keamanan berlapis.** UI berjalan di sandbox tanpa Node. Satu-satunya pintu ke disk adalah 7 fungsi di `preload.cjs`, dan setiap argumen diperiksa ulang di `main.js`. Ini sama seperti pintu gedung yang punya satu meja resepsionis.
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
5. Terakhir, baru UI-nya.
