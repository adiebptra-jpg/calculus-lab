# Calculus Lab

Ruang kerja matematika desktop (Windows) oleh Lost +n Desa: fungsi & grafik, aljabar, limit, turunan, integral, matriks, dan segitiga. Berjalan sepenuhnya offline, dan proyek disimpan hanya di komputer pengguna.

Tampilan tersedia dalam **Bahasa Indonesia** (bawaan) dan **English**, dan bisa diganti lewat tombol di kanan atas.

Status: **Tahap 2, UI desain Figma** (bagian 5). Layout tiga panel, tema kaca, editor rumus, langkah penyelesaian dua bahasa, dan grafik 3D z = f(x, y) sudah ada. Format proyek kini v3 (proyek v1/v2 dibuka otomatis). FRIDAY (tutor AI) masih ditunda, lihat `src/friday/README.md`.

## Menjalankan

Butuh [Node.js](https://nodejs.org) 20 atau lebih baru.

```sh
npm install     # sekali saja: memasang Electron, mathjs, nerdamer, dan lainnya
npm test        # semua tes harus PASS
npm start       # build UI lalu membuka aplikasi
npm run check   # tes + pemeriksaan celah keamanan library
```

Di PowerShell Windows, ketik `npm.cmd` sebagai ganti `npm` (misalnya `npm.cmd test`), karena PowerShell memblokir `npm.ps1`.

Setiap push ke GitHub otomatis diuji di Windows (`.github/workflows/test.yml`). Hasilnya terlihat di tab **Actions**.

Proyek tersimpan di `%APPDATA%\calculus-lab\projects\` (path lengkapnya tampil di bagian bawah aplikasi).

## Dokumen
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): susunan kode dan aturannya. **Baca ini dulu.**
- [docs/PROJECT-FORMAT.md](docs/PROJECT-FORMAT.md): format file proyek (nanti dibaca Arc Lab).
- [docs/ENGINE-LIMITS.md](docs/ENGINE-LIMITS.md): apa yang bisa dan tidak bisa dihitung engine.
- [docs/SECURITY.md](docs/SECURITY.md): ancaman, penangkal, dan tesnya.
- [AGENTS.md](AGENTS.md): aturan singkat untuk asisten AI yang ikut mengubah kode.
- [docs/CHANGES-FROM-PROTOTYPE.md](docs/CHANGES-FROM-PROTOTYPE.md): apa yang diambil dari prototipe `the-arc-lab` dan apa yang diperbaiki.

Kebutuhan produk: PRD Calculus Lab v0.2 (folder Document).
