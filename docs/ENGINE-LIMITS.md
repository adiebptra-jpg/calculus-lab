# Batas kemampuan engine (versi 1.1.0)

Engine lebih baik berkata "tidak terselesaikan" daripada memberi jawaban palsu. Setiap hasil diberi label `=` (eksak/analitik) atau `≈` (numerik).

| Bagian | Bisa | Batas / ditolak dengan jujur |
|---|---|---|
| Rumus | x (dan y/z untuk persamaan), + − × ÷ ^, sqrt, root, sin…atan, ln, log(x,b), exp, abs, floor, ceil, pi, e | Maksimal 400 karakter / 150 node. Simbol dan fungsi lain ditolak. Input tidak pernah dijalankan sebagai kode |
| Turunan | Simbolik lewat mathjs, numerik dengan cek kehalusan | Titik sudut (misalnya abs di 0) ditandai "not differentiable" |
| Integral tentu | Simpson adaptif. Bentuk eksak lewat nerdamer setelah dicocokkan dengan nilai numerik | Batas harus berhingga. Integral tak wajar (∫₀¹ 1/√x) dan integran yang tak terdefinisi di interval ditolak |
| Antiturunan | Simbolik lewat nerdamer | root/floor/ceil dan trig dalam derajat ditolak |
| Limit di ±∞ | Aturan analitik: pangkat tertinggi, exp, ln, sqrt, atan, dan lainnya | Osilasi (sin x) dan bentuk tak tentu: "unresolved" |
| Limit di titik | Eksak untuk fungsi rasional, numerik (≈) untuk lainnya. Mendeteksi ±∞ yang tumbuh geometris (1/x, 1/√x) | Divergensi lambat (ln x di 0⁺) dan konvergensi lambat (x^0,01 di 0⁺) dibiarkan "unresolved", karena sampel tidak bisa membedakan keduanya. Nilai di bawah 10⁻⁶ dilaporkan sebagai 0 |
| Aljabar | Sederhanakan pecahan rasional dengan syarat penyebut ≠ 0 | Pangkat bulat −8…8, ekspansi dibatasi |
| Matriks | Pecahan eksak (BigInt): tambah, kurang, kali, transpos, determinan, invers, REF, RREF, beserta langkahnya | 1–8 × 1–8, entri maksimal 24 digit |
| Segitiga | Siku-siku, SAS, ASA/AAS, SSS, SSA (0/1/2 solusi), mode derajat & radian (radian boleh pakai π) | Langkah-langkahnya ditulis dalam derajat, hasil akhirnya dalam unit pilihan |
| Vektor | Modul teknik dari prototipe | Belum punya UI di Tahap 1 |
