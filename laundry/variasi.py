#!/usr/bin/env python3
"""V9.6 Mesin Variasi ("Ternyata...") - anti-berulang. Draws idea FRAMES (random combinations of story dimensions) that avoid
what the history ledger already used, so the 10 ideas / scripts do not fall back into the same favourite patterns.

  python3 variasi.py [--n 10] [--history notes/hook-history.md] [--seed N] [--experiment] [--json]
  python3 variasi.py --check-card "<one ledger row or card>" --history notes/hook-history.md   # is a finished script too close to history?

What it does
  * reads the ledger table (templates/hook-history.md format; older 4-column tables still work);
  * draws N frames: answer type, trigger, setting, characters, feeling, point of view, narrative form, opening, closing,
    language register and two mandatory concrete details. Values used in the last 5 videos are excluded, values used often in
    the last 15 are rare; inside one batch no answer type / trigger / setting / form / opening repeats and one feeling is
    capped (n=10 -> max 3);
  * every 5th video (or --experiment) one frame is an EXPERIMENT frame (a form-breaking twist);
  * prints the habit phrases to avoid (default clichés + the "Frasa khas" already used in the ledger).
The frames only constrain HOW the idea is built. The niche limits of SKILL.md 1.1 (realistic answer, fair clue planted before the reveal,
safe for Shorts, local) always win. The banks below are a starting set: add entries freely, the script needs no other file.
No history / no code environment: the same rules are applied by hand (SKILL.md 2.3.1).
"""
import argparse, json, os, random, re, sys

# ---------------------------------------------------------------- banks: "key — hint" (the ledger stores only the key)
JAWABAN = [
 "kebaikan diam-diam — seseorang menolong tanpa mau diketahui", "akal hemat — trik murah yang ternyata efektif",
 "aturan lama beralasan teknis — larangan aneh yang punya sebab mekanis", "adat yang berfungsi — tradisi dengan guna nyata",
 "salah paham lucu — berawal dari hal sepele", "kebiasaan bekas profesi — refleks pekerjaan lama", "persiapan kejutan — ulang tahun, lamaran, pelunasan",
 "pencegah bahaya — tanda atau kebiasaan yang melindungi", "kode informal — isyarat antarpedagang/warga yang tak tertulis",
 "salah catat — nama, angka, atau alamat keliru yang memicu kekacauan", "perilaku hewan — hewan menjelaskan kejadian",
 "kondisi kesehatan ringan — rabun senja, pikun ringan, alergi, telinga", "janji lama yang dijaga — komitmen kecil bertahun-tahun",
 "siasat keuangan — arisan, cicilan, tabungan dengan cara unik", "rencana rahasia anak — untuk orang tua", "hobi atau bakat tersembunyi",
 "logika orang lain — benda 'salah tempat' menurut kita, benar menurut dia", "fisika sederhana — cuaca, angin, air, panas, bunyi",
 "teknologi sederhana — jam, listrik, sinyal, meteran, pompa", "tugas atau lomba — sekolah, RT, kampung", "persaingan usaha jujur — dua penjual saling menjaga",
 "tampak jahat ternyata melindungi — larangan atau kebohongan demi orang lain", "usaha besar demi hal remeh — ironi", "sistem kode warga — ronda, kentongan, lampu teras",
 "kebetulan berantai — kejadian kecil yang saling menyambung", "ujian diam-diam — seseorang menguji kejujuran/kesabaran", "warisan kebiasaan — turun dari orang yang sudah tiada",
 "perawatan benda — merawat sesuatu dengan cara aneh karena alasan praktis", "rasa malu yang disembunyikan — menutupi kekurangan dengan cara lucu",
]
PEMICU = [
 "benda bertambah", "benda berkurang", "benda pindah tempat", "kebiasaan tepat jam", "larangan aneh", "orang asing yang selalu muncul", "suara berulang",
 "bau yang tak lazim", "cahaya menyala di jam janggal", "tanda di pintu/pagar/dinding", "paket/pesan salah alamat", "angka atau tanggal janggal",
 "permintaan yang terdengar aneh", "hewan bertingkah", "benda aneh di depan rumah", "masak terlalu banyak", "lampu menyala siang hari",
 "posisi jemuran/sandal/payung tertentu", "kursi/ember/ban dipasang di tempat umum", "tulisan tangan misterius", "foto atau cermin dibalik", "orang menolak sesuatu yang wajar",
 "orang bersikeras hal remeh", "antrean atau urutan yang tak masuk akal", "kunci/gembok/rantai berlebihan", "uang/kembalian tak sesuai", "kebiasaan menghitung sesuatu",
 "pakaian tak sesuai cuaca", "jalan memutar tiap hari", "diam tiba-tiba di waktu tertentu",
]
LATAR = [
 "pasar tradisional", "warung makan", "gang sempit", "kos-kosan", "sekolah", "kantor kelurahan", "puskesmas", "terminal/angkot", "stasiun kecil", "bengkel tambal ban",
 "masjid/mushola", "pos ronda", "kebun/sawah", "pelabuhan kecil", "toko kelontong", "salon/tukang cukur", "laundry", "percetakan/fotokopi", "apotek", "konter pulsa",
 "kantor pos/bank daerah", "rumah nenek di kampung", "rumah susun", "lapangan RT", "ruang guru", "pabrik kecil/konveksi", "tempat parkir", "jembatan/sungai kecil", "warung kopi", "toko bangunan",
]
TOKOH = [
 "nenek dan cucu", "kakek dan tetangga", "ibu kos dan anak kos", "tukang ojek dan penumpang", "satpam dan penghuni", "guru dan murid", "dua kakak-beradik", "mertua dan menantu",
 "tetangga baru dan tetangga lama", "penjual dan pelanggan tetap", "ketua RT dan warga", "kurir dan penerima", "rekan kerja", "pasangan lansia", "anak tunggal", "sopir angkot dan kondektur",
 "teman sekelas", "tukang servis dan pelanggan", "ayah dan anak remaja", "dua penjual bersaing", "petugas dan warga", "bapak/ibu sendirian", "ibu-ibu arisan", "adik kecil dan kakak",
]
RASA = ["haru", "lucu", "tegang", "hangat", "ironis", "pahit", "lega", "konyol", "bangga", "getir"]
RASA_BERAT = {"haru": 0.6}   # haru is the usual default: draw it less
SUDUT = ["orang ketiga", "orang pertama pelaku", "orang pertama saksi", "tokoh bicara ke kamera", "narator yang ternyata bagian misteri", "menyapa penonton", "lewat surat/pesan", "dua sudut bergantian"]
BENTUK = [
 "maju lurus", "mulai dari akhir lalu mundur", "dua sudut bergantian", "reveal berlapis — jawaban pertama keliru", "hitung mundur jam/hari", "tanya-jawab",
 "daftar aturan/SOP", "laporan saksi", "catatan harian", "surat", "gosip tetangga", "dialog dua orang", "tiga petunjuk berurutan", "dulu vs sekarang", "kuis tebak ke penonton", "kronologi hari demi hari",
]
PEMBUKA = [
 "angka spesifik", "kutipan dialog", "larangan/aturan", "benda atau aksi tanpa pengantar", "pertanyaan ke penonton", "akibat dulu sebabnya nanti", "bunyi/suara", "tebakan",
 "pengakuan", "perbandingan", "tuduhan ke penonton", "waktu persis", "kontradiksi", "pernyataan absurd yang dinyatakan datar",
]
PENUTUP = [
 "jawaban lalu hening", "reaksi tokoh", "pertanyaan ke penonton", "callback ke pembuka", "akhir terbuka yang tersirat", "kalimat yang membalik makna", "detail kecil terakhir",
 "humor penutup", "ajakan menonton ulang mencari petunjuk", "fakta/angka penutup",
]
REGISTER = [
 "santai gaul", "kocak datar", "tegang berbisik", "puitis ringkas", "sinis halus", "hangat bercerita", "formal-lucu seperti laporan", "sisipan logat Jawa", "sisipan logat Betawi",
 "sisipan logat Sunda", "sisipan logat Minang/Medan", "gaya pedagang pasar",
]
DETAIL = [
 "harga atau uang yang tidak bulat", "nama barang yang sangat spesifik", "nama gang/jalan fiktif", "jam persis (mis. 04.15)", "bunyi tiruan (onomatope)", "bau tertentu",
 "jumlah ganjil yang diulang", "kebiasaan kecil tokoh (cara memegang, menghitung)", "ucapan khas yang diulang", "warna atau kondisi benda yang janggal",
]
EKSPERIMEN = [
 "dua 'ternyata' bertingkat (kecil lalu besar)", "narator keliru lalu mengoreksi diri", "tanpa dialog, hanya aksi dan benda", "komedi murni tanpa nuansa haru",
 "satu lokasi, satu ruangan, real-time", "tiga hari dalam satu cerita (Senin/Selasa/Rabu)", "urutan terbalik dari jawaban ke pemicu", "penonton diajak menebak lalu salah",
 "dua keluarga/tokoh yang tak saling kenal, jawabannya menghubungkan", "akhir sengaja tidak dijelaskan, petunjuk cukup untuk menyimpulkan",
]
KLISE = [
 "Awalnya aku kira", "tanpa disadari", "yang tidak ia tahu", "di balik semua itu", "ternyata di balik", "demi anaknya", "air mata menetes", "diam-diam bekerja ekstra demi anak",
 "ibu selalu", "setiap malam tepat", "dan semua terjawab", "tak ada yang menyangka", "ternyata selama ini",
]
DIMS = [  # (ledger header names, key, bank, unique-in-batch)
 ("jawaban", "jawaban", JAWABAN, True), ("pemicu", "pemicu", PEMICU, True), ("latar", "latar", LATAR, True), ("tokoh", "tokoh", TOKOH, False),
 ("rasa", "rasa", RASA, False), ("sudut pandang", "sudut", SUDUT, False), ("bentuk", "bentuk", BENTUK, True), ("pembuka", "pembuka", PEMBUKA, True),
 ("penutup", "penutup", PENUTUP, False), ("register", "register", REGISTER, False),
]
STRICT_RECENT = 5      # not allowed again within the last 5 videos
SOFT_WINDOW = 15       # rarer when used a lot within the last 15
key = lambda s: s.split(" — ")[0].strip().lower()


def read_ledger(path):
    """-> list of dict(header-> text), oldest first. Accepts any markdown table; headers matched by name."""
    rows, head = [], None
    if not path or not os.path.exists(path): return rows
    for ln in open(path, encoding="utf-8-sig"):
        ln = ln.strip()
        if not ln.startswith("|"): continue
        cells = [c.strip() for c in ln.strip("|").split("|")]
        if all(re.fullmatch(r":?-{2,}:?", c) for c in cells if c): continue
        if head is None: head = [c.lower() for c in cells]; continue
        if len(cells) == len(head) and any(cells): rows.append(dict(zip(head, cells)))
    return rows


def pick_value(row, names):
    for n in names:
        for h, v in row.items():
            if h.startswith(n) and v: return v
    return ""


def weights(bank, ledger_vals, strict_vals, banned=()):
    w = []
    for item in bank:
        k = key(item)
        if k in strict_vals or k in banned: w.append(0.0); continue
        used = ledger_vals.count(k)
        w.append(1.0 / (1.0 + 3.0 * used))
    if not any(w): w = [1.0] * len(bank)     # bank exhausted: ignore history rather than fail
    return w


def draw(n, ledger, rng, experiment):
    cols = {d[1]: [key(pick_value(r, [d[0]])) for r in ledger if pick_value(r, [d[0]])] for d in DIMS}
    frames, used = [], {d[1]: [] for d in DIMS}
    rasa_cap = max(2, round(n * 0.3))
    exp_idx = rng.randrange(n) if experiment else -1
    for i in range(n):
        f = {}
        for _, name, bank, uniq in DIMS:
            hist = cols[name]; strict = set(hist[-STRICT_RECENT:]); soft = hist[-SOFT_WINDOW:]
            banned = set(used[name]) if uniq else set()
            if name == "rasa": banned |= {r for r in set(used[name]) if used[name].count(r) >= rasa_cap}
            w = weights(bank, soft, strict, banned)
            if name == "rasa": w = [x * RASA_BERAT.get(key(b), 1.0) for x, b in zip(w, bank)]
            choice = rng.choices(bank, weights=w, k=1)[0]; f[name] = choice; used[name].append(key(choice))
        f["detail"] = rng.sample(DETAIL, 2)
        if i == exp_idx: f["eksperimen"] = rng.choice(EKSPERIMEN)
        frames.append(f)
    return frames


def phrases(ledger):
    out = []
    for r in ledger:
        for p in re.split(r"[;,]", pick_value(r, ["frasa"])):
            p = p.strip()
            if p and p.lower() not in [x.lower() for x in out]: out.append(p)
    return out


def check_card(card, ledger):
    """Report which dimensions of a finished script repeat recent history."""
    t = card.lower(); hits = []
    for _, name, bank, _u in DIMS:
        recent = [key(pick_value(r, [name if name != "sudut" else "sudut pandang"])) for r in ledger[-STRICT_RECENT:]]
        for k in set(recent):
            if k and k in t: hits.append((name, k))
    return hits


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=10); ap.add_argument("--history", default="notes/hook-history.md")
    ap.add_argument("--seed", type=int, default=None); ap.add_argument("--experiment", action="store_true"); ap.add_argument("--json", action="store_true")
    ap.add_argument("--check-card", default=None)
    a = ap.parse_args()
    if not 1 <= a.n <= 30: print("ERROR: --n must be 1..30"); sys.exit(2)
    ledger = read_ledger(a.history)
    if a.check_card is not None:
        hits = check_card(a.check_card, ledger)
        if hits:
            print("TOO CLOSE to the last %d videos on: %s" % (STRICT_RECENT, ", ".join(f"{n}={k}" for n, k in hits))); sys.exit(1)
        print("OK: no dimension repeats the last %d videos" % STRICT_RECENT); sys.exit(0)
    rng = random.Random(a.seed) if a.seed is not None else random.Random(int.from_bytes(os.urandom(8), "big"))
    experiment = a.experiment or (len(ledger) % 5 == 4)
    frames = draw(a.n, ledger, rng, experiment)
    avoid = list(dict.fromkeys(p for p in KLISE + phrases(ledger) if p))
    avoid = [p for i, p in enumerate(avoid) if p.lower() not in [q.lower() for q in avoid[:i]]]
    if a.json:
        print(json.dumps({"history_rows": len(ledger), "experiment": experiment, "frames": frames, "avoid_phrases": avoid}, ensure_ascii=False, indent=1)); return
    print(f"history rows read: {len(ledger)}" + ("  (no history: only the batch rules apply)" if not ledger else "") + f" | experiment frame: {'yes' if experiment else 'no'}")
    for i, f in enumerate(frames, 1):
        print(f"\n{i}. jawaban: {f['jawaban']}\n   pemicu: {f['pemicu']} | latar: {f['latar']} | tokoh: {f['tokoh']}\n"
              f"   rasa: {f['rasa']} | sudut pandang: {f['sudut']} | bentuk: {f['bentuk']}\n   pembuka: {f['pembuka']} | penutup: {f['penutup']} | register: {f['register']}\n"
              f"   detail wajib: {f['detail'][0]}; {f['detail'][1]}" + (f"\n   EKSPERIMEN: {f['eksperimen']}" if "eksperimen" in f else ""))
    print("\nHindari frasa kebiasaan: " + "; ".join(f'"{p}"' for p in avoid))


if __name__ == "__main__":
    main()
