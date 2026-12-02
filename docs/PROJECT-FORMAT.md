# Format proyek Calculus Lab, versi 3

Satu proyek = satu file JSON (UTF-8, maksimal 2 MB). Format ini dirancang supaya **Arc Lab bisa mengimpornya nanti** (PRD DATA-04). Validatornya ada di `src/storage/schema.js`.

```json
{
  "format": "calculus-lab.project",
  "formatVersion": 3,
  "id": "3f2c…-uuid",
  "name": "Latihan limit",
  "createdAt": "2026-11-30T05:00:00.000Z",
  "savedAt": "2026-11-30T05:10:00.000Z",
  "revision": 7,
  "engineVersion": "1.0.0",
  "activeWorkspace": "functions",
  "workspaces": {
    "functions": {
      "curves": [
        {"expression": "x^2", "min": "", "max": ""},
        {"expression": "2x", "min": "1", "max": ""}
      ],
      "active": 0,
      "operation": "limit",
      "angle": "rad",
      "inputs": {"x": "1", "a": "0", "b": "2", "point": "2", "direction": "both"},
      "view": {"cx": 0, "cy": 0, "span": 10},
      "intersections": {"show": true, "from": "-5", "to": "5"},
      "mode": "2d",
      "surface": {"expression": "sin(x)*cos(y)", "range": "3"},
      "camera": {"yaw": -0.65, "pitch": 0.55, "zoom": 1}
    },
    "algebra": {"expression": "(x^2 - 4)/(x - 2)"},
    "matrix": {"operation": "determinant", "a": [["1","2"],["3","4"]], "b": [["1","0"],["0","1"]]},
    "trig": {"caseId": "sas", "angleUnit": "deg", "raw": {"b": "7", "c": "10", "A": "50"}}
  },
  "notes": ""
}
```

## Aturan
| Field | Aturan |
|---|---|
| `id` | 8–64 karakter `a-z 0-9 -`, sekaligus jadi nama file |
| `name` | 1–120 karakter |
| `revision` | Naik 1 setiap kali disimpan. Simpan ditolak kalau revisi di disk sudah berbeda (ada jendela lain yang menyimpan lebih dulu) |
| `engineVersion` | Versi engine terakhir yang menyimpan proyek, dalam format `MAJOR.MINOR.PATCH` |
| ekspresi | maksimal 600 karakter |
| `functions.curves` | 1–6 fungsi (f1…f6). `min`/`max` adalah domain opsional; kosong berarti tak terbatas |
| `functions.active` | Nomor fungsi yang dipakai untuk operasi (0 = f1) |
| `functions.mode` | `2d` (kurva) atau `3d` (permukaan) |
| `functions.surface` | Grafik 3D: `expression` adalah z = f(x, y); `range` adalah batas x dan y (−r sampai r) |
| `functions.camera` | Sudut pandang 3D: `yaw` bebas (radian), `pitch` −1,6 sampai 1,6, `zoom` 0,2 sampai 5 |
| input pendek | maksimal 120 karakter |
| matriks | 1–8 × 1–8, sel maksimal 60 karakter |
| `notes` | maksimal 20.000 karakter |
| field tak dikenal | ditolak |
| `__proto__`, `constructor`, `prototype` | ditolak |

**Hasil hitungan tidak disimpan.** Yang disimpan hanya input. Hasil selalu dihitung ulang dengan engine yang sedang berjalan, sehingga tidak ada hasil basi yang tersimpan. `engineVersion` memberi tahu engine mana yang terakhir dipakai.

## File di disk
```
%APPDATA%\calculus-lab\projects\
  <id>.json        versi sekarang
  <id>.json.bak    versi valid sebelumnya (pemulihan otomatis kalau file utama rusak)
  trash\<id>-<waktu>.json   proyek yang dihapus
```
Penulisan bersifat atomik: data ditulis ke file sementara dulu, lalu di-*rename*. Kalau listrik mati di tengah penyimpanan, file lama tetap utuh.

## Impor & ekspor
- Ekspor menghasilkan salinan file proyek yang sama persis.
- Impor **selalu** membuat proyek baru: id baru, `revision` 0, dan nama diberi akhiran "(imported)". Impor tidak pernah menimpa proyek yang sudah ada.

## Riwayat versi
| Versi | Perubahan | Migrasi |
|---|---|---|
| 1 | Format awal: Functions punya satu `expression` | — |
| 2 | Functions punya `curves` (hingga 6), `active`, dan `intersections` | `expression` menjadi `curves[0]` (f1); `active` = 0; titik potong mati, rentang −5 sampai 5 |
| 3 | Functions punya grafik 3D: `mode`, `surface`, `camera` | `mode` = `2d` (tampilan lama tetap); permukaan contoh sin(x)·cos(y) dengan rentang 3; kamera bawaan |

File versi lama dibuka otomatis dan disimpan kembali sebagai versi terbaru.

## Mengubah format
Naikkan `FORMAT_VERSION`, lalu tambahkan langkah migrasi `n → n+1` di `migrate()` (dipanggil `parseProject`). Jangan hapus kemampuan membaca versi lama.
