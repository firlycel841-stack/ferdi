# Analisis Gaya Visual Video Acuan — dasar style bible V9.0 (tiga acuan) dan V9.2 (enam acuan, §I)

Sejak V9.0 skill ini memakai **tiga video acuan** milik pengguna. Video acuan tunggal sebelumnya (“Anak minta sepuluh ribu…”, V6.3–V8.2.2) **tidak berlaku lagi**, begitu pula semua aturan yang berasal darinya: model 3D toon untuk tokoh, headline dua baris, subtitle satu kata huruf kapital, flashback grayscale dengan ikon ◁◁, serta larangan vignette dan tekstur dinding.

| Kode | Judul | Durasi | Shot | Rata-rata shot |
|---|---|---:|---:|---:|
| A | Ibu yang Anaknya Pulang Lewat Atap | 83,76 dtk | 41 | 2,04 dtk |
| B | Ibu Kos yang Tahu Jam Pulang Semua Anak Kosnya | 85,16 dtk | 34 | 2,50 dtk |
| C | Empat Puluh Tahun Berbuah, Pohon Pisang Itu Tak Pernah Mati | 85,60 dtk | 33 | 2,59 dtk |

Ketiganya 720×1280, 30 fps (**ini format acuan, bukan format produksi**: sejak V9.3 skill menghasilkan 1080×1920 pada 60 fps; semua ukuran di dokumen ini adalah rasio terhadap frame/kepala dan angka piksel mentah dikalikan 1,5, sehingga tetap berlaku). Gambar: `video-style-ref-01.jpg` (A), `-02.jpg` (B), `-03.jpg` (C), `-04.jpg` (subtitle frame demi frame).

**Metode.** (1) Deteksi cut otomatis FFmpeg (`select='gt(scene,0.22)'`), lalu daftar cut diperiksa dengan contact sheet. (2) Statistik warna per detik dengan `kit/tools/stylecheck.py` (1 frame/detik, pita subtitle diabaikan, frame flashback dilewati). (3) Bentuk tokoh dengan `kit/tools/charshape.py` (deteksi kepala otomatis). (4) Transisi, flashback, efek, dan subtitle diperiksa frame demi frame pada 30 fps. Angka yang hanya diperkirakan ditandai **(perkiraan)**.

---

## A. Titik cut (detik)

- **A:** 4.50 6.13 7.63 9.77 11.67 13.40 15.67 17.47 19.80 22.30 24.33 25.63 27.23 29.30 31.37 33.00 34.60 38.17 39.40 41.87 44.50 46.10 47.80 49.60 52.17 53.50 55.73 57.30 59.87 62.47 64.50 66.57 68.27 70.13 72.93 74.43 76.73 78.53 80.10 81.57
- **B:** 2.17 4.53 9.43 11.37 13.33 15.57 18.80 20.43 22.60 27.10 28.80 30.87 35.80 37.37 38.63 40.07 42.23 43.57 45.13 51.67 53.27 55.03 56.90 60.60 64.97 66.57 69.40 71.63 73.30 74.97 77.33 80.63 82.23
- **C:** 2.23 4.13 6.03 7.57 9.57 10.77 13.70 15.70 18.20 19.97 23.47 26.23 29.13 33.93 35.50 37.97 40.40 43.27 45.53 50.23 53.00 58.43 60.33 62.43 65.40 67.93 70.97 72.13 75.77 78.00 81.17 83.20

Catatan: deteksi cut otomatis bisa melewatkan cut di antara dua shot yang sangat mirip dan bisa menghitung wipe asap sebagai cut. Angka shot ±1–2.

## B. Karakter — boneka vektor 2D di set 3D

Tokoh di ketiga video **bukan model 3D**: semuanya gambar vektor 2D datar (tampak depan, tiga perempat, belakang) yang berdiri di dalam set 3D. Bentuknya tidak ikut shading set; cahaya “dilukis” di gambarnya sendiri.

| Ciri | Terukur / teramati |
|---|---|
| Siluet | tinta gelap sangat tebal di tepi luar; garis dalam lebih tipis |
| Outline kepala / d (charshape, median) | A 0,048 · B 0,060 · C 0,043 |
| Shading | satu bayangan cel lembut, cahaya dari kiri atas → sabit gelap di kanan bawah kepala, belahan vertikal di badan |
| Kilap | pita kilap pada rambut, peci, dan kerudung |
| Kepala | bulat besar; tinggi tokoh ±2,3 d **(perkiraan dari frame)** |
| Mata | oval hitam ±0,11 × 0,135 d, jarak ±0,14 d dari tengah, satu kilau putih |
| Alis | batang tebal membulat ±0,21 × 0,06 d |
| Hidung / pipi / telinga | hidung kecil “c” cokelat, blush merah muda, telinga terlihat |
| Badan | persegi membulat ±0,8 d (body/d terukur: A 0,80, C 0,75; B n=1) |
| Lengan / tangan | tabung tebal ±0,17 d; tangan mitten warna kulit bergaris jari |
| Kaki | pendek tebal (±0,5 d) dengan sepatu/sandal gelap membulat |
| Bayangan kontak | elips lembut di lantai |
| Kerudung | bentuk lonceng berkilau, cincin wajah, bros emas |
| Motif | kotak (plaid), batik, sarung kotak-kotak, garis |

Catatan jujur tentang metrik kaki: `charshape.py` mengembalikan 0,04–0,07 d untuk kaki yang jelas ±0,15 d tebal. Metrik itu dibuat untuk kaki garis hitam tipis gaya lama dan mengukur fitur yang salah, sehingga di V9 tidak lagi dilaporkan oleh `stylecheck.py`.

## C. Set dan mode grade

- **Geometri:** low-poly flat-shaded (daun pisang berfaset, kambing balok, pohon berfaset), **hampir tanpa garis tepi**. *(V9.2: acuan terbaru D/E/F memberi outline gelap tipis pada properti; lihat §I. Aturan “hampir tanpa garis tepi” hanya berlaku untuk A/B/C.)*
- **Tekstur yang terlihat:** plester kusam bernoda (B), kerikil/tanah (C), genteng terakota (A), keramik bernat, paving.
- **Malam (B):** ambient biru-abu, bohlam hangat dengan halo.
- **Vignette (rasio luma sudut/tengah):** A 1,16 (tanpa vignette), C 0,87 (ringan), B 0,73 (kuat, malam).

Statistik warna `stylecheck.py` V9 (1 frame/dtk, flashback dilewati):

| | luma | saturasi | dominan | aksen dingin | flashback dilewati |
|---|---:|---:|---:|---:|---:|
| A | 0,538 | 0,281 | 0,385 | 0,402 | 6 |
| B | 0,394 | 0,321 | 0,418 | 0,526 | 4 |
| C | 0,482 | 0,411 | 0,542 | 0,320 | 7 |
| **Target V9** | 0,38–0,58 | 0,24–0,44 | ≤ 0,62 | ≥ 0,22 | |
| **Target V9.2** (enam acuan, §I.4) | 0,37–0,58 | 0,24–0,58 | ≤ 0,78 | ≥ 0,15 | |

Ketiga acuan **PASS** stylecheck V9 (warna + outline). Sebagai perbandingan, stylecheck **V8.2.2 lama menggagalkan ketiganya**: target lama bertentangan dengan acuan baru.

Detektor flashback bersifat heuristik: selain flashback asli (A 67–69 dtk, C 11–15 dtk) dan wipe asap putih (B 7 dtk, 62 dtk), ia juga melewati beberapa frame hangat yang bukan flashback (A 80–83 dtk saat menuju akhir, B 42–43 dtk dinding bernoda, C 46–47 dtk kenangan pucat). Dampaknya kecil pada rata-rata.

Mode di `scene3d.js` dipetakan ke pengamatan ini: `siang` (A atap), `pagi` (A gang, C pasar), `interior`, `malam` (B koridor).

## D. Transisi, flashback, akhir

- **Cut keras** untuk hampir semua pergantian shot.
- **Wipe asap/kabut putih** (±0,7 dtk) hanya untuk lompatan waktu: B 6,9–7,6 dtk (“dan paginya”) dan B 61,7–62,5 dtk (“Menjelang subuh”). Asap naik dari bawah, menutup penuh, lalu terbuka di shot baru.
- **Flashback sepia hangat:** A 66,9–69,9 dtk, C 11,7–15,6 dtk. Rata-rata RGB ±[172,159,133] dan [158,145,121], saturasi ±0,24, hue ±38–40°. Tanpa ikon; masuk/keluar dengan cut. Subtitle tetap berwarna normal di atas sepia (sepia diterapkan sebelum subtitle).
- **Varian kenangan pucat** (C ±46 dtk): hampir abu (saturasi ±0,11) dengan bingkai foto terang. Tidak diotomatisasi oleh tool.
- **Akhir:** fade ke hitam (C ±85 dtk); A menggelap menuju akhir.

## E. Efek dan insert

- Kilau bintang pada benda kunci (A ±65 dtk).
- Garis dengkur/suara (B ±54,5 dtk).
- Garis lintasan putus-putus (A ±72,5 dtk).
- Tangan 2D masuk dari tepi frame untuk insert: menyalakan obat nyamuk (B 3 dtk), menulis/menunjuk (A 1 dtk).
- Insert dengan latar blur (DOF).
- Teks di dunia cerita: tulisan di anak tangga (A), poster di dinding (B), papan “BLOK A” (C).

Tidak terlihat sama sekali: headline, kotak judul, logo.

## F. Subtitle (frame demi frame, `video-style-ref-04.jpg`)

| Ciri | Terukur |
|---|---|
| Kata per kartu | 1–2 (“Seekor”, “merpati”, “di belakang”, “pasar itu”, “Bu Tini”) |
| Huruf | **sentence case** seperti diucapkan (“ada di”, “Paginya”, “Ada juga”) |
| Font | sans geometris membulat extra-bold (paling mirip Poppins ExtraBold) **(perkiraan)** |
| Warna | putih; kata kunci kuning ±#FAD24D (250,210,77) |
| Outline / bayangan | outline gelap tipis + bayangan jatuh lembut |
| Posisi | tengah horizontal, pusat 0,68–0,73 H (±0,70) |
| Ukuran | tinggi huruf tanpa ekor ±3,4% H; “menebang” dengan ekor ±5,5%; kartu dua kata 0,47–0,57 W |
| Pergantian | kartu lama memudar 1–2 frame → kartu baru muncul **tanpa frame kosong**, ±70–75% ukuran → 100% dalam 1–2 frame |
| Headline | **tidak ada** |

Koreksi jujur: analisis awal V9 sempat menulis “satu frame kosong di antara kartu, keluar tanpa animasi, overshoot 108%”. Pemeriksaan frame demi frame membuktikan itu **salah**: tidak ada frame kosong, kartu memudar keluar, dan overshoot tidak terukur pada 30 fps. `subtitles.py` memakai hasil yang sudah dikoreksi.

## G. Tabel perubahan V8.2.2 → V9.0

| Aspek | V8.2.2 (acuan lama) | V9.0 (tiga acuan baru) |
|---|---|---|
| Tokoh | model 3D toon `toon3d.js`, lengan/kaki garis hitam tipis, tanpa hidung/blush | boneka vektor 2D `puppet2d.js` sebagai billboard, lengan tabung + tangan mitten, hidung “c”, blush |
| Outline | 0,027–0,045 d | 0,038–0,065 d |
| Set | 3D toon halus membulat + garis tepi | low-poly flat-shaded, hampir tanpa garis tepi, tekstur boleh |
| Mode | interiorCerah / goldenHour / senja | siang / pagi / interior / malam |
| Vignette | ≤ 0,15 di semua mode | tergantung mode (malam kuat) |
| Transisi | cut keras saja | cut keras + wipe asap (lompatan waktu) + fade akhir |
| Flashback | grayscale + ikon ◁◁ | sepia hangat, tanpa ikon |
| Subtitle | 1 kata, KAPITAL, #F0BE4C, Montserrat, pusat 72,5% H, tanpa animasi | 1–2 kata, sentence case, #FAD24D, Poppins, pusat 70% H, pop-in + fade |
| Headline | dua baris, diulang lebih besar di akhir | tidak ada |
| Shot rata-rata | ±2,6 dtk | 2,0–2,6 dtk |
| Warna (stylecheck) | luma 0,48–0,60, sat 0,22–0,40, dominan ≤0,50, dingin ≥0,20 | luma 0,38–0,58, sat 0,24–0,44, dominan ≤0,62, dingin ≥0,22 |

## H. Yang belum pasti (jujur)

- Font asli tidak diketahui; Poppins ExtraBold adalah padanan terdekat yang bebas lisensi. **Dikalibrasi pada render uji V9.0:** kata yang sama ("kapur", "konyol", "satu tanggal") dirender libass + Poppins ExtraBold cocok dengan isi kuning acuan pada lebar dan tinggi sekaligus (selisih proporsi ±2,5%) pada `Fontsize` = 0,082 H; tinggi kata k..p ±4,5% H. Draf awal V9 (0,064 H, dari metrik font) ternyata ±22% terlalu kecil. Tepi: garis tinta tipis + halo gelap lembut (`\blur`), bukan bayangan keras.
- Besar push-in kamera tidak diukur terpisah.
- Proporsi tokoh (tinggi ±2,3 d, kaki ±0,5 d) diukur manual dari beberapa frame, bukan otomatis.
- Tampak tiga perempat di `puppet2d.js` lebih sederhana daripada di acuan (tanpa profil penuh).
- Render 3D penuh (Three.js + Playwright) belum dijalankan di lingkungan tempat V9 dibuat karena `three.module.js` dan paket Playwright tidak tersedia. Pelukis 2D diuji di browser; kode 3D baru lolos cek sintaks. *(Sudah dijalankan sejak uji render V9.0; lihat AUDIT-REPORT.)*

## I. V9.2 — enam acuan dibanding tiga hasil V9.0 (framing dan tekstur)

Tiga acuan tambahan dari channel yang sama (unggahan 2026, lebih baru dari A/B/C), semuanya 720×1280, 30 fps:

| Kode | Judul | Durasi | Shot | Rata-rata | Median | Shot > 4 dtk |
|---|---|---:|---:|---:|---:|---|
| D | Wali Kelas yang Menyuruh Satu Kelas Menoleh ke Jendela | 81,5 dtk | 33 | 2,47 | 2,37 | 3 |
| E | Pasar yang Mewajibkan Caping Tiap Jam Lima Sore Walau Tak Hujan | 87,5 dtk | 35 | 2,50 | 2,24 | 5 (maks. 7,0) |
| F | Gang yang Melarang Warganya Membawa Kantong Kresek | 87,3 dtk | 22 | 3,97 | 3,05 | 6 (maks. 12,6: kamera bergerak tanpa cut) |

Hasil V9.0 yang dibandingkan: R1 “telur bertambah” (60 fps), R2 “Bayangan di Depan Warung”, R3 “Kenapa Kakek Melarang Jam Dibetulkan”. Ritme shot hasil (2,1–2,6 dtk) **sudah sesuai**; masalahnya ada di framing dan tekstur.

**Metode.** Framing: 2 frame/dtk, kepala terbesar per frame (`charshape.heads`), mata = pusat kepala + 0,08 d, close-up = kepala ≥ 0,20 H, “subtitle di wajah” = wajah menyentuh pita 0,64–0,76 H. Tekstur: 1 frame/dtk, 360×640, pita subtitle 0,58–0,82 H diabaikan.

### I.1 Framing

| | A | B | C | D | E | F | R1 | R2 | R3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Garis mata close-up (median / H) | 0,415 | 0,413 | 0,418 | 0,483 | 0,494 | 0,455 | **0,536** | **0,510** | 0,485 |
| Kepala > 0,42 H (terlalu sempit) | 0% | 5,9% | 7,1% | 2,0% | 6,9% | 0,7% | **22,2%** | **9,1%** | **19,1%** |
| Subtitle di wajah (close-up) | 0% | 2,7% | 8,9% | 10,5% | 16,7% | 1,3% | **36,7%** | 6,9% | 1,9% |
| Median pusat kepala (semua shot) | 0,409 | 0,381 | 0,427 | 0,477 | 0,492 | 0,441 | 0,500 | 0,478 | 0,475 |

Koreksi jujur atas analisis sebelumnya (hanya A/B/C): kesimpulan “semua shot hasil terlalu rendah” **tidak sepenuhnya benar**. Acuan terbaru D/E menaruh kepala serendah hasil (0,48–0,49). Masalah nyata yang terbukti: (1) **shot terlalu sempit** (kepala raksasa) di R1 dan R3, (2) **mata terlalu rendah pada close-up** di R1 dan R2, (3) **subtitle menutup wajah** di R1. Penyebab di skill: kamera ditulis tangan (`from/to`) tanpa aturan terukur, dan spesifikasi close-up “kepala 45–65% lebar frame” sebenarnya ukuran extreme close-up. Perbaikan: `S.frameShot` + tabel `SHOT` (CHARACTER-SPEC-V9 §7).

### I.2 Tekstur

| | A | B | C | D | E | F | R1 | R2 | R3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Blok datar sempurna (lebih kecil = lebih bertekstur) | 53,1% | 21,9% | 32,1% | 45,2% | 30,3% | 30,6% | **60,7%** | **57,8%** | **67,2%** |
| Detail halus | 0,82 | 1,42 | 1,52 | 0,96 | 1,15 | 1,08 | **0,51** | **0,61** | **0,53** |
| Piksel garis | 7,96% | 7,36% | 10,3% | 7,57% | 7,62% | 6,98% | **3,97%** | **4,29%** | **5,40%** |
| Jumlah warna | 1279 | 1315 | 2247 | 1611 | 2458 | 2446 | **733** | **1028** | **796** |

Pada keempat metrik, **keenam acuan lebih bertekstur daripada ketiga hasil**, tanpa satu pun tumpang-tindih. Keluhan pengguna (tekstur kurang detail) terbukti.

Yang terlihat di acuan (pemeriksaan frame resolusi penuh): plester bernoda dan berbintik (D 0:09), meja kayu berserat (D), lantai keramik mengilap dengan nat (D), paving bata dengan warna per bata dan bayangan daun belang (F 0:05, E 0:13), dinding papan berserat (F 0:37), atap seng bergelombang (E), tajuk pohon bertekstur daun (E/F), banyak dressing set (bendera segitiga, papan tanda bertulisan, renteng jajanan, kabel listrik), bloom lembut di sekitar cahaya (D 0:26, F 0:37), latar blur pada close-up. **Outline gelap tipis pada properti** (meja, kusen, pagar, motor, lapak) terlihat jelas di D/E/F; di A/B/C hampir tidak ada → V9.2 mengikuti D/E/F.

### I.3 Yang tetap tidak bisa dijanjikan (jujur)

- Acuan kemungkinan dibuat di software 3D penuh (bayangan lembut ambient occlusion, pantulan lantai, DOF optik). Three.js di skill ini mendekati, **tidak identik**. QC V9.2 memastikan angka tekstur masuk rentang acuan, bukan kesamaan piksel.
- Dressing set (papan tanda, bendera, poster) tetap harus ditulis per cerita; engine hanya menyediakan bahannya.
- Kamera bergerak panjang tanpa cut (F 0:20–0:43) belum ada helper khusus; `shotCam` push-in dan `frameShot` per shot tetap bisa dipakai.

### I.4 Kalibrasi `stylecheck.py` V9.2 (`--fps 2`, semua video diukur dengan alat yang sama)

| Video | luma | sat | dominan | dingin | blok datar | detail halus | piksel garis | warna | mata close-up | kepala > 0,42 H | subtitle di wajah | Hasil |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| A | 0,538 | 0,288 | 0,402 | 0,397 | 51,3% | 0,84 | 8,0% | 1255 | 0,417 | 0% | 0% | LULUS |
| B | 0,395 | 0,318 | 0,424 | 0,528 | 22,3% | 1,41 | 7,3% | 1291 | 0,408 | 5,9% | 2,7% | LULUS |
| C | 0,484 | 0,409 | 0,543 | 0,323 | 32,9% | 1,39 | 10,1% | 2332 | 0,418 | 7,8% | 7,2% | LULUS |
| D | 0,525 | 0,410 | 0,745 | 0,168 | 44,7% | 0,86 | 7,3% | 1543 | 0,486 | 3,5% | 10,7% | LULUS |
| E | 0,408 | 0,550 | 0,411 | 0,202 | 30,7% | 1,14 | 7,5% | 2420 | 0,492 | 6,5% | 18,8% | LULUS |
| F | 0,417 | 0,521 | 0,441 | 0,282 | 30,6% | 1,03 | 6,9% | 2272 | 0,455 | 0,7% | 1,3% | LULUS |
| R1 telur (V9.0) | 0,464 | 0,314 | 0,542 | 0,261 | **64,6%** | **0,49** | **3,8%** | **712** | **0,539** | **21,7%** | **34,0%** | GAGAL |
| R2 Bayangan (V9.0) | 0,419 | 0,269 | 0,378 | 0,468 | **58,3%** | **0,60** | **4,5%** | **856** | **0,516** | **14,1%** | 8,3% | GAGAL |
| R3 Kakek (V9.0) | 0,489 | 0,253 | 0,374 | 0,335 | **68,2%** | **0,49** | **5,4%** | **738** | 0,484 | **20,2%** | 1,8% | GAGAL |
| **Batas V9.2** | 0,37–0,58 | 0,24–0,58 | ≤ 0,78 | ≥ 0,15 | ≤ 56% | ≥ 0,75 | ≥ 6,2% | ≥ 1150 | ≤ 0,50 | ≤ 8,5% | ≤ 22% | |

Koreksi jujur: batas warna V9.0 (dari A/B/C saja) membuat **D, E, F sendiri GAGAL** (D dominan 0,745 dan dingin 0,168; E sat 0,550; F sat 0,521). Batas lama itu terlalu sempit, bukan acuannya yang salah. Batas V9.2 = rentang keenam acuan + margin kecil. Dengan batas ini keenam acuan LULUS dan ketiga hasil V9.0 GAGAL; warna R1–R3 sebenarnya sudah dalam rentang, yang gagal adalah tekstur dan framing.
