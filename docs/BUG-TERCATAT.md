# Bug tercatat

BUG-001 (Aljabar membaca notasi ilmiah seperti 3e8 sebagai konstanta e) dicatat
6 Des 2026 di salinan lokal lain dan belum masuk repo ini. Nomornya tidak dipakai ulang.

## BUG-002: warna latar mode malam tidak terpakai
- Status: Terverifikasi
- Tingkat: Rendah
- Lokasi: src/ui/styles.css, aturan `html[data-theme="night"]...`
- Ditemukan: 8 Des 2026, membaca kode
- Langkah reproduksi: 1) tema malam 2) latar desktop
- Diharapkan: latar rgb(11 16 22 / 35%)
- Sebenarnya: latar krem milik mode siang
- Penyebab terbukti: selector salah ketik (`data-background="dekstop"`, seharusnya `data-backdrop="desktop"`)
- Pendekatan: Perbaikan akar
- Alat: Playwright (Chromium)
- Rencana perbaikan: betulkan selector
- Perbaikan: selector dibetulkan
- Verifikasi: warna latar hasil hitung browser benar untuk siang dan malam; belum dilihat di aplikasi Windows

## BUG-003: npm audit menemukan kerentanan high di `tar`
- Status: Terverifikasi
- Tingkat: Tinggi
- Lokasi: package.json (dependensi tidak langsung dari electron-builder)
- Ditemukan: 8 Des 2026, `npm audit --audit-level=high`
- Langkah reproduksi: 1) `npm ci` 2) `npm audit --audit-level=high`
- Diharapkan: tidak ada temuan high
- Sebenarnya: 1 temuan high pada tar 7.5.24
- Penyebab terbukti: electron-builder meminta tar ^7, yang masih rentan
- Pendekatan: Perbaikan akar
- Alat: npm audit, test otomatis, electron-builder
- Rencana perbaikan: `overrides` tar ^8.1.5 di package.json
- Perbaikan: override ditambahkan, package-lock.json diperbarui (electron-builder 26.18.1)
- Verifikasi: audit high bersih, 21 tes lulus, build lulus, `electron-builder --win --dir` berhasil di Linux; installer NSIS belum diuji di Windows
- Sisa masalah: 11 temuan moderate dari electron-builder. Pembuatan installer kini butuh Node 22 atau lebih baru
