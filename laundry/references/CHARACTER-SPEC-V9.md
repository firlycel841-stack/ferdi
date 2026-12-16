# CHARACTER-SPEC-V9 — boneka vektor 2D (`kit/engine/puppet2d.js`)

Sumber kebenaran bentuk karakter V9. Gambar: `character-sheet-v9.jpg` (dirender langsung oleh `puppet2d.js`). Angka diukur dari tiga video acuan (lihat `VIDEO-STYLE-ANALYSIS.md` §B). Satuan **d = diameter kepala**. Menggantikan `CHARACTER-SPEC-V6.md` (dihapus).

## 1. Konstanta (jangan diubah per cerita)

| Konstanta | Nilai | Catatan |
|---|---|---|
| `INK` | `#1d1a1f` | warna tinta siluet dan garis |
| `OUT` | 0,042 d per sisi | tinta siluet; acuan terukur 0,043–0,060 d |
| `LINE` | 0,022 d | garis bagian dalam |
| `ARM_W` | 0,17 d | tebal tabung lengan |

## 2. Build (`BUILD`, dari puncak kepala)

| build | tinggi total | badan atas → bawah | lebar badan atas / bawah | lebar kaki |
|---|---:|---|---|---:|
| `man` | 2,30 d | 0,90 → 1,80 | 0,80 / 0,84 | 0,21 |
| `woman` | 2,26 d | 0,90 → 1,72 | 0,76 / 0,84 | 0,19 |
| `child` | 2,06 d | 0,88 → 1,58 | 0,70 / 0,74 | 0,18 |
| `elder` | 2,22 d | 0,90 → 1,72 | 0,76 / 0,84 | 0,19 |

`scale` pada spec mengecilkan/membesarkan seluruh tokoh (mis. anak kecil 0,85).

## 3. Kepala dan wajah

- Kepala lingkaran d; telinga di kiri/kanan (tertutup bila `hijab`).
- Mata: oval hitam ±0,11 × 0,135 d, pusat ±0,14 d dari garis tengah, satu kilau putih kiri atas.
- Alis: batang membulat ±0,21 × 0,06 d; bentuk dan sudutnya mengikuti `expr`.
- Hidung: “c” kecil cokelat. Pipi: blush merah muda (bisa diperkuat `blush`).
- Bayangan cel: sabit lembut di kanan bawah kepala (cahaya kiri atas).
- `mustache`: kumis tebal; `grayHair`: rambut abu muda `#c4c4ca`.

Catatan kecil yang diketahui: kumis (y ±0,31 d) bisa sedikit menimpa mulut cemberut (y ±0,33 d) pada ekspresi tertentu.

## 4. Badan, lengan, kaki

- Badan persegi membulat dengan belahan bayangan vertikal di kanan.
- Lengan tabung tebal (`ARM_W`) berwarna baju/kulit sesuai `sleeves`, tangan mitten warna kulit dengan garis jari.
- Kaki pendek tebal, celana/sarung sesuai `bottom`; sepatu/sandal gelap membulat.
- Bayangan kontak elips lembut (di set 3D dibuat oleh `puppet.js`).

## 5. Opsi bebas per cerita

| Kunci spec | Pilihan |
|---|---|
| `build` | `man`, `woman`, `child`, `elder` |
| `skin` | warna kulit bebas |
| `hair` | `short`, `bun`, `ponytail`, `long`, `bald` (+ `hairColor`, `grayHair`) |
| `headwear` | objek `{ type, color, ... }`; `type`: `hijab` (opsi `long`, `brooch`), `peci`, `caping`, `cap` |
| `top` / `bottom` | objek `{ kind, color, pattern, patternColor }`; `pattern`: `plaid`, `checker`, `batik`, `stripes`, `vstripes`, `dots`, `flowers` |
| `sleeves` | mis. `short` / `long` (lihat `CAST_EXAMPLES`) |
| `mustache` | true/false |

Format lengkap: lihat `CAST_EXAMPLES` di `puppet2d.js` (`ibuKerudung`, `ibuMuda`, `bapakPeci`, `ibuKos`, `pemuda`, `anakKos`, `gadis`, `nenek`).

## 6. Pose per frame (`setPose` / `drawPuppet`)

- `view`: `front` | `q` (tiga perempat; `dir: -1` dicerminkan) | `back`. Di set 3D dipilih otomatis dari `yaw` tokoh vs kamera: |selisih| < 0,3 rad → front, < 2,2 → q, selain itu back.
- `expr`: `neutral`, `smile`, `happy`, `laugh`, `sad`, `worried`, `surprised`, `shock`, `angry`, `suspicious`, `smug`, `shout`, `sleepy`, `talk`.
- `armL` / `armR`: `down`, `hip`, `clasp`, `hold`, `point`, `wave`, `up`, `open`, `chin`, `mouth`, `eyes`, `scratch`, `cross`, `phone`, `ear`.
- `prop`: `phone`, `cup`, `bucket`, `paper`, `bag`, atau fungsi `(g, x, y, k) => {}`; `propHand`.
- `walk`: fase langkah (angka naik terus); `sweat`, `tears`: true/false.

> V9.8: dokumen ini mengatur **cara menggambar dan proporsi** (gaya). Tokoh sebuah video selalu spec `CAST` baru dari peran di naskahnya; entri `CAST_EXAMPLES` hanya contoh format dan tidak dipakai sebagai tokoh video (`freshcheck.py`).

## 7. Framing di 1080×1920 (kanvas render = format output)

> V9.7: pada video panjang (1920×1080, 16:9) tabel di bawah berlaku apa adanya, karena semua angka adalah rasio terhadap **tinggi** frame (H). `S.frameShot` membaca aspek 16:9 dari `?fmt=long` secara otomatis; hanya batas lebar dua-shot (80% lebar) yang menjadi lebih longgar.

V9.2: angka lama ("close-up kepala ±45–65% lebar frame") **salah** — itu ukuran extreme close-up, dan dipakai terlalu
sering di hasil V9.0 (kepala > 0,42 H di 9–22% sampel; acuan 0–7%). Angka baru diukur pada enam acuan (A–F) dan
dipasang di `SHOT` (`kit/engine/scene3d.js`); kamera dihitung otomatis oleh `S.frameShot(aktor, ukuran)`.
Satuan: diameter lingkaran kepala / tinggi frame (H); garis mata = jarak mata dari atas frame / H.

| Ukuran | Kepala / H | Garis mata / H | Yang terlihat | Acuan |
|---|---|---|---|---|
| `wide` | 0,10 | 0,47 | seluruh tokoh + banyak set | A, E 0:12 |
| `full` | 0,14 | 0,46 | kepala sampai kaki | E 0:28, F 0:05 |
| `medium` | 0,19 | 0,45 | lutut/pinggang ke atas | D 0:09, F 0:24 |
| `close` | 0,25 (≈ 44% lebar) | 0,44 | dada ke atas, bahu terlihat | D 0:16, F 0:37 |
| `ecu` | 0,36 | 0,44 | wajah memenuhi frame; **maks. 2 per video** | D 1:00, E 0:39 |

Terukur (close-up = kepala ≥ 0,20 H): garis mata median A 0,415, B 0,413, C 0,418, D 0,483, E 0,494, F 0,455.
Subtitle (pusat 0,70 H) dengan garis mata 0,44 dan kepala 0,25 H jatuh di dada (dagu ±0,55 H).
Pratinjau satu tokoh: `puppet-preview.html?cam=close`.

## 8. Keterbatasan yang diketahui

- Tampak `q` hanya menggeser fitur wajah dan sedikit memutar badan; tidak ada profil 90°.
- Pada kerudung lonceng lebar, pose lengan tinggi (`up`, `eyes`, `ear`) menumpuk di atas kerudung; periksa di pratinjau.
- Proporsi diukur manual dari frame acuan (bukan otomatis); bandingkan dengan `compare.py` pada render pertama.
