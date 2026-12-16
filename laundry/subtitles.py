#!/usr/bin/env python3
"""Build work/subs.ass in the V9 style, measured on the three reference videos
(references/VIDEO-STYLE-ANALYSIS.md; references are 720x1280 @ 30 fps, output is 1080x1920 @ 60 fps -
all sizes below are fractions of the frame and all timings are in ms, so they hold at any resolution/FPS):

  * Word cards only: 1-2 words per card in natural SENTENCE CASE (as spoken/transcribed: the first
    word of a sentence and proper nouns capitalised, the rest lower case). NOT all caps.
  * White fill; keywords yellow #FAD24D; thin dark outline + soft dark halo (\blur on outline/shadow).
  * Card centre at ~70% of frame height; ascender letters ~3.4% H, full word height (k..p) ~4.5% H
    (rounded geometric extra-bold sans, Poppins ExtraBold-like; Fontsize 0.082 H, calibrated on a render).
  * Animation (frame-by-frame, references/video-style-ref-04.jpg): the old card FADES OUT over the
    last 1-2 frames (~60 ms); the next card follows with NO blank frame and POPS IN from ~72% to 100%
    scale within ~50 ms (~2 frames at 30 fps, ~3 at 60 fps). No visible overshoot was measurable at 30 fps.
  * NO headline (start or end), NO outro text, NO flashback icon: the three references have none.
    The flashback look (warm sepia) is applied by finish.sh, not here.

Usage:
  python3 subtitles.py work/words.json --out work/subs.ass \
      [--keywords work/keywords.txt] [--max-words 2] [--no-words]

words.json  -> [{"w": "kata", "s": 0.00, "e": 0.32}, ...]  (seconds, from timing.py)
keywords.txt -> one word per line (case/punctuation ignored). A line "@12" marks the
               12th word (0-based index in words.json) as a keyword, for repeated words.
--no-words  -> user chose "Tanpa subtitle": an empty (valid) .ass is written.
Removed V8 flags --headline/--headline-time/--outro/--flashback are accepted but IGNORED with a warning
(they contradicted the V9 references).
Env: SUB_FONT (default "Poppins ExtraBold"), FORMAT=short|long (default short -> PLAY 1080x1920; long -> 1920x1080, V9.7),
PLAY_W/PLAY_H (override). Every size below is a fraction of the frame HEIGHT, so the cards look the same in both formats.
"""
import argparse, json, os, re, sys

YELLOW = "&H004DD2FA"   # #FAD24D in ASS BGR order
WHITE = "&H00FFFFFF"
INK = "&H001F1A1D"      # #1d1a1f, same ink as the puppets
SHADOW = "&H78000000"   # soft drop shadow (alpha 0x78)
MIN_WORD = 0.16          # s: a word shorter than this shares its card with the next word
SHORT_CHARS = 3          # words of <= 3 letters ("di", "ke", "itu") prefer to share a card
MAX_CHARS = 14           # a 2-word card longer than this is split (refs: 2-word cards span ~0.47-0.57 W)
HOLD_MAX = 0.5           # s a card may linger into a pause
GAP = 0.0                # s: no blank frame between cards (refs)
POP = (72, 100)          # % scale: start -> full
POP_MS = 50              # ms to reach full size
FADE_MS = 60             # ms fade-out at the end of every card


def ts(t):
    t = max(0.0, t); cs = int(round(t * 100)); h, cs = divmod(cs, 360000); m, cs = divmod(cs, 6000); s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def clean(w):
    return re.sub(r"[^0-9A-Za-zÀ-ÿ?\-']", "", w)


def norm(w):
    return re.sub(r"[^0-9a-zà-ÿ]", "", w.lower())


def sentence_case(words):
    """Keep the transcription's own casing for proper nouns; force a capital at sentence starts and
    lower-case everything first when most words are ALL CAPS (V8 transcripts were upper case)."""
    out, start = [], True
    multi = [clean(w["w"]) for w in words if len(clean(w["w"])) > 1]
    all_caps = bool(multi) and sum(c.isupper() for c in multi) / len(multi) > 0.5   # whole transcript in caps (V8 habit)
    for w in words:
        t = w["w"].strip()
        core = clean(t)
        if all_caps: core = core.lower()          # otherwise a lone ALL-CAPS word is kept (acronym: KTP, RT, TV)
        if start and core: core = core[:1].upper() + core[1:]
        out.append(core)
        if re.search(r"[.!?…]\s*$", t): start = True
        elif core: start = False
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("words")
    ap.add_argument("--out", default="work/subs.ass")
    ap.add_argument("--keywords", default="")
    ap.add_argument("--max-words", type=int, default=2, choices=(1, 2))
    ap.add_argument("--no-words", action="store_true")
    for old in ("--headline", "--headline-time", "--outro", "--flashback"):
        ap.add_argument(old, default=None, help=argparse.SUPPRESS)
    a = ap.parse_args()
    for old in ("headline", "headline_time", "outro", "flashback"):
        if getattr(a, old):
            print(f"WARNING: --{old.replace('_', '-')} is ignored in V9 (references have no headline/outro text/rewind icon).")

    dW, dH = (1920, 1080) if os.environ.get("FORMAT", "short") == "long" else (1080, 1920)
    W = int(os.environ.get("PLAY_W", dW)); H = int(os.environ.get("PLAY_H", dH))
    font = os.environ.get("SUB_FONT", "Poppins ExtraBold")
    # CALIBRATED on a real render (V9.0 test): the same words ("kapur", "konyol", "satu tanggal") rendered by
    # libass with Poppins ExtraBold match the references' yellow fill in width AND height (ratio 1.59-1.61 / 1.56)
    # at Fontsize = 0.082 H. Full word height k..p = ~4.5% H, ascender letters ~3.4% H (refs).
    # (The first V9 draft used 0.064 H from font metrics: ~22% too small.)
    size = round(H * 0.082)
    # refs: thin dark outline + SOFT dark halo (not a hard offset shadow). \blur softens outline+shadow only;
    # the fill stays sharp. Chosen by side-by-side zoom against reference A ("kapur") on a real render.
    outline = max(2, round(H * 0.0021)); shadow = max(1, round(H * 0.0016)); blur = max(1, round(H * 0.0016))
    y = round(H * 0.70); max_w = W * 0.80

    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Word,{font},{size},{WHITE},{WHITE},{INK},{SHADOW},-1,0,0,0,100,100,0,0,1,{outline},{shadow},5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    if not a.no_words:
        words = json.load(open(a.words, encoding="utf-8-sig"))
        kw_words, kw_index = set(), set()
        if a.keywords:
            for line in open(a.keywords, encoding="utf-8-sig"):
                line = line.strip()
                if not line or line.startswith("#"): continue
                if line.startswith("@") and line[1:].isdigit(): kw_index.add(int(line[1:]))
                else: kw_words.add(norm(line))
        txt = sentence_case(words)
        items = [{"t": t, "k": i in kw_index or norm(words[i]["w"]) in kw_words, "s": words[i]["s"], "e": words[i]["e"],
                  "end_sent": bool(re.search(r"[.!?…,]\s*$", words[i]["w"]))} for i, t in enumerate(txt) if t]

        cards, i = [], 0
        while i < len(items):
            c = {"w": [items[i]], "s": items[i]["s"], "e": items[i]["e"]}
            nxt = items[i + 1] if i + 1 < len(items) else None
            cur = items[i]
            if (a.max_words == 2 and nxt and not cur["end_sent"]
                    and (len(cur["t"]) <= SHORT_CHARS or cur["e"] - cur["s"] < MIN_WORD or len(nxt["t"]) <= SHORT_CHARS)
                    and len(cur["t"]) + 1 + len(nxt["t"]) <= MAX_CHARS):
                c["w"].append(nxt); c["e"] = nxt["e"]; i += 1
            cards.append(c); i += 1

        def fit(text):
            est = len(text) * size * 0.34     # measured: ~0.31x Fontsize per glyph incl. spaces (+ margin for m/w)
            return 1.0 if est <= max_w else max_w / est

        for j, c in enumerate(cards):
            end = c["e"] + HOLD_MAX
            if j + 1 < len(cards): end = min(end, cards[j + 1]["s"] - GAP)   # fade out, then the next card pops (no gap)
            end = max(end, c["s"] + 0.10)
            body = " ".join((f"{{\\c{YELLOW}}}{w['t']}{{\\c{WHITE}}}" if w["k"] else w["t"]) for w in c["w"])
            plain = " ".join(w["t"] for w in c["w"])
            k = fit(plain); s0, s1 = (round(p * k) for p in POP)
            anim = f"\\blur{blur}\\fad(0,{FADE_MS})\\fscx{s0}\\fscy{s0}\\t(0,{POP_MS},\\fscx{s1}\\fscy{s1})"
            ev.append(f"Dialogue: 1,{ts(c['s'])},{ts(end)},Word,,0,0,0,,{{\\an5\\pos({W // 2},{y}){anim}}}{body}")

        n_kw = sum(w["k"] for c in cards for w in c["w"])
        n_w = sum(len(c["w"]) for c in cards)
        two = sum(len(c["w"]) == 2 for c in cards)
        print(f"cards={len(cards)} (2-word cards: {two}) words={n_w} keywords={n_kw}" + ("" if n_kw else " (WARNING: no keywords)"))
        if n_kw and not 3.5 <= n_w / n_kw <= 8: print("WARNING: keyword density outside ~1 per 4-7 words (references).")

    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    open(a.out, "w", encoding="utf-8").write(head + "\n".join(ev) + "\n")
    print(a.out)


if __name__ == "__main__":
    main()
