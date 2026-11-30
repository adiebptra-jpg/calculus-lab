# Dari prototipe `the-arc-lab` ke Calculus Lab

Prototipe dipakai sebagai sumber **logika dasar**. Kode matematika yang sudah teruji disalin apa adanya (hanya jalur impornya yang diubah), lalu diperbaiki di tempat-tempat yang ditemukan audit (30 Nov 2026).

## Diambil (logika dasar)
| Prototipe | Sekarang |
|---|---|
| `src/engine.js` | dipecah: `core/expression/compile.js`, `core/calculus/numeric.js`, `core/calculus/symbolic.js`, `core/expression/math.js` |
| `infinity-limit.js` | `core/calculus/limit-infinity.js` |
| `algebra.js`, `algebra-limit.js`, `exact.js` | `core/algebra/simplify.js`, `limit.js`, `exact.js` |
| `domain.js`, `intersections.js`, `curve-analysis.js`, `inverse.js` | `core/analysis/` |
| `matrix-engine.js` | `core/matrix/matrix.js` |
| `trig-engine.js` | `core/trig/triangle.js` |
| `vector-engine.js` | `core/vector/vector.js` |
| `greek.js`, `algebra-symbols.js`, `notation.js` | `core/symbols/` |
| `math-format.js` | `core/format/latex.js` |
| 9 file tes regresi | `tests/core/*.test.mjs` (bagian UI/JSDOM dibuang) |

## Ditinggalkan
- Semua `src/arc/*` (shell Arc Lab, Statics, beam, penyimpanan Arc Lab) beserta tesnya. Ini menjawab audit A1.
- `app.js` (54 KB) beserta UI lama. Penggantinya: `src/app/` (pengendali murni) dan `src/ui/` (sementara).
- Server FRIDAY dan Worker ChatGPT Sites. FRIDAY ditunda (audit A2).
- Ekspor zip source code publik dan `source-viewer.js` (audit B2).
- MathLive dan Three.js. Keduanya kembali saat UI Figma dan grafik 3D dibangun.

## Diperbaiki
| Audit | Perbaikan | Tes |
|---|---|---|
| A3 | Proyek mencatat `engineVersion`, `revision`, `savedAt`. Peringatan tampil kalau engine berbeda | `tests/storage/file-store.test.mjs` |
| B1 | CSP ketat (`script-src 'self'`, tanpa inline/eval) + jendela Electron sandbox | `tests/architecture.test.mjs` |
| B3 | Impor maksimal 2 MB, setiap teks dibatasi panjangnya, field tak dikenal ditolak, tanpa `innerHTML` sama sekali | `file-store.test.mjs`, `architecture.test.mjs` |
| B4 | Langkah limit tidak lagi membesar bersama \|a\|. ±∞ geometris terdeteksi. ≈0 menggantikan −3,5e−7. Workspace Functions memakai jalur limit eksak (`computeLimit`). `different` tidak lagi menampilkan "Infinity" | `tests/core/audit-fixes.test.mjs`, `tests/app/workspaces.test.mjs` |
| B5 | Solver segitiga punya mode radian, dan input boleh memakai π | `audit-fixes.test.mjs` |
| C1 | Arsitektur berlapis dengan aturan yang dites otomatis | `architecture.test.mjs` |
| C2 | Kode mati di `antiderivative` dihapus | — |

## Perbaikan pengalaman pengguna (30 Nov 2026, setelah Tahap 1)
| # | Perbaikan | Di mana |
|---|---|---|
| 1 | Hasil semua workspace langsung dihitung saat proyek dibuka | `ui/main.js` → `calculateAll()` |
| 2 | Grafik menjelaskan kenapa kurva tidak muncul | `app/workspaces/functions.js` → `plotFunction()` |
| 3 | Kesalahan rumus terlihat saat mengetik (setelah jeda 0,5 detik) | `validateFunction()`, `validateAlgebra()` |
| 4 | Pesan error mudah dipahami, dalam dua bahasa (Indonesia bawaan, Inggris), dengan tombol ganti bahasa | `src/app/i18n/` |
| 5 | Kalau tidak ada proyek yang bisa dibuka, aplikasi membuat proyek baru, bukan berhenti. File rusak tidak disentuh | `ui/main.js` → `openFirstProject()` |

## Masukan uji coba pertama (30 Nov 2026)
| Masukan | Perubahan |
|---|---|
| Teks "null" muncul di hasil | Diperbaiki (`fill()` di `ui/main.js` melewati slot kosong) |
| "Nilai pendekatan ≈ 1" berulang setelah "= 1" | Hanya ditampilkan bila menambah informasi |
| Turunan tampil "e ^ x" | Ditampilkan "e^x" (`tidy()`) |
| Modul banyak fungsi + titik potong dari prototipe hilang | Kembali: hingga 6 fungsi, domain per fungsi, titik potong P1, P2… di grafik, pola garis berbeda per fungsi. Format proyek naik ke v2 dengan migrasi otomatis |
| Tombol proyek di header mengganggu | Diganti menu melayang ala AssistiveTouch: satu tombol bulat, bisa digeser, menempel ke tepi kiri/kanan, posisi diingat. Isinya: nama proyek (ganti proyek / ganti nama), Simpan, Ekspor, Hapus, File ▸ (Proyek baru, Impor) |
| Tampilan trigonometri tidak ada | Tab "Trigonometri": segitiga digambar berskala, label sisi dan sudut, tanda siku-siku, slider untuk setiap nilai, pilihan solusi SSA, update langsung saat mengetik |

## Belum dikerjakan (tahap berikutnya)
- Panduan untuk pengguna baru (dirancang bersama UI Figma).
- Terjemahan langkah-langkah penyelesaian matriks dan segitiga.
- UI dari desain Figma (Liquid Glass siang/malam), editor rumus MathLive, grafik 3D, workspace Vektor, perbandingan beberapa fungsi, analisis ekstrem/asimtot/invers di UI.
- FRIDAY setelah keputusan hosting.
- Pemaketan installer Windows (misalnya electron-builder).
- Merapikan format kode lama yang padat dengan `npm run format` (Prettier).
