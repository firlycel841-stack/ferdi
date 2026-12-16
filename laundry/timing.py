#!/usr/bin/env python3
"""Word timings for a voiceover -> words.json + phrases.json.

Usage:
  python3 tools/timing.py voice.mp3 [script.txt] [--out work/]

1. If faster-whisper or openai-whisper is importable, transcribe with word timestamps (best).
2. Otherwise needs the script text: detects speech segments by silence (ffmpeg silencedetect),
   splits the script into phrases at punctuation, and aligns phrases to segments with a DP that
   matches phrase length (syllables) to segment duration. Words inside a phrase are spread by syllables.
Always eyeball phrases.json against the audio waveform; hand-fix if a phrase landed in the wrong gap.
"""
import json, re, subprocess, sys, os

def syll(w):
    raw = w.lower().strip()
    if re.fullmatch(r"\d+", raw): return 2  # rough spoken-number estimate
    letters = re.sub(r"[^a-z]", "", raw)
    if not letters: return 1
    # Indonesian-friendly heuristic: count vowel groups; timing remains an estimate.
    return max(1, len(re.findall(r"[aiueo]+", letters)))

def duration(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout)

def speech_segments(path, db=-35, mind=0.12):
    err = subprocess.run(["ffmpeg", "-i", path, "-af", f"silencedetect=n={db}dB:d={mind}", "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    D = duration(path); segs = []; cur = 0.0
    for s, e in zip(starts, ends + [D] * (len(starts) - len(ends))):
        if s - cur > 0.08: segs.append([cur, s])
        cur = e
    if D - cur > 0.08: segs.append([cur, D])
    # trim leading silence of first segment if file starts with silence
    return segs, D

def whisper_words(path):
    # Use the multilingual model by default; base.en is English-only and unsuitable for this Indonesian channel.
    model_name = os.environ.get("WHISPER_MODEL", "base")
    language = os.environ.get("WHISPER_LANGUAGE", "id")
    try:
        from faster_whisper import WhisperModel
        m = WhisperModel(model_name, compute_type="int8")
        segs, _ = m.transcribe(path, language=language, word_timestamps=True)
        return [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
    except Exception:
        pass
    try:
        import whisper
        r = whisper.load_model(model_name).transcribe(path, language=language, task="transcribe", word_timestamps=True)
        return [{"w": w["word"].strip(), "s": round(w["start"], 3), "e": round(w["end"], 3)} for s in r["segments"] for w in s["words"]]
    except Exception:
        return None

def align(script, segs):
    # Split the script into natural punctuation-based phrases.
    raw = re.findall(r"[^,.;:!?]+[,.;:!?\"”']*", script.replace("\n", " "))
    phrases = [p.strip() for p in raw if p.strip()]
    if not phrases or not segs:
        raise ValueError("Cannot align an empty script or an audio file without speech segments.")
    P, S = len(phrases), len(segs)
    syl = [sum(syll(w) for w in p.split()) for p in phrases]
    tot_syl = sum(syl)
    tot_dur = sum(max(0.0, e - s) for s, e in segs)
    if tot_dur <= 0 or tot_syl <= 0:
        raise ValueError("Audio speech duration or script timing weight is zero.")
    rate = tot_syl / tot_dur
    import functools
    INF = 1e9
    # Dynamic alignment groups nearby phrases with detected speech regions when enough regions exist.
    @functools.lru_cache(None)
    def best(i, j):
        if i == P and j == S: return (0.0, ())
        if i == P or j == S: return (INF, ())
        out = (INF, ())
        for k in range(i + 1, min(P, i + 4) + 1):
            for l in range(j + 1, min(S, j + 3) + 1):
                if k - i > 1 and l - j > 1: continue
                d = segs[l - 1][1] - segs[j][0]
                expected = sum(syl[i:k]) / rate
                cost = (d - expected) ** 2 / max(d, 0.3)
                cost += sum(0.35 for m in range(i, k - 1) if re.search(r"[.!?][\"”']?$", phrases[m]))
                cost += sum(1.5 * (segs[m + 1][0] - segs[m][1]) for m in range(j, l - 1))
                sub = best(k, l)
                if sub[0] + cost < out[0]: out = (sub[0] + cost, ((i, k, j, l),) + sub[1])
        return out

    cost, plan = best(0, 0)
    words, phr = [], []
    if plan and cost < INF:
        for i, k, j, l in plan:
            a, b = segs[j][0], segs[l - 1][1]
            text = " ".join(phrases[i:k]); ws = text.split(); weights = [syll(w) for w in ws]
            total = max(1, sum(weights)); t = a
            phr.append({"text": text, "s": round(a, 3), "e": round(b, 3)})
            for w, weight in zip(ws, weights):
                d = (b - a) * weight / total
                words.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)}); t += d
        return words, phr, cost, "silence-align"

    # Robust fallback: distribute every phrase across the total detected voiced time.
    # This handles long uninterrupted narration with only one detected speech region.
    voiced = sum(e - s for s, e in segs)
    def time_at_voiced_position(pos):
        remaining = max(0.0, min(voiced, pos))
        for a, b in segs:
            span = b - a
            if remaining < span:
                return a + remaining
            remaining -= span
        return segs[-1][1]

    cursor = 0.0
    for text, weight in zip(phrases, syl):
        start_pos = cursor
        end_pos = cursor + voiced * weight / tot_syl
        a, b = time_at_voiced_position(start_pos), time_at_voiced_position(end_pos)
        phr.append({"text": text, "s": round(a, 3), "e": round(b, 3)})
        ws = text.split(); word_weights = [syll(w) for w in ws]; word_total = max(1, sum(word_weights))
        word_cursor = start_pos
        for w, word_weight in zip(ws, word_weights):
            word_end = word_cursor + (end_pos - start_pos) * word_weight / word_total
            words.append({"w": w, "s": round(time_at_voiced_position(word_cursor), 3), "e": round(time_at_voiced_position(word_end), 3)})
            word_cursor = word_end
        cursor = end_pos
    return words, phr, cost, "silence-align-fallback"

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "."
    os.makedirs(out, exist_ok=True)
    audio = args[0]; script = open(args[1], encoding="utf-8").read() if len(args) > 1 and os.path.exists(args[1]) else (args[1] if len(args) > 1 else None)
    fps = int(os.environ.get("FPS", "60"))
    if fps <= 0:
        print("ERROR: FPS must be a positive integer."); sys.exit(2)
    words = whisper_words(audio)
    segs, D = speech_segments(audio)
    if not words and not segs:
        print("NO_SPEECH: no speech segments detected and no ASR words were returned. Check the VO file or provide a clean recording."); sys.exit(2)
    if words:
        phr = []; cur = []
        for w in words:
            cur.append(w)
            if re.search(r"[,.;:!?]$", w["w"]): phr.append({"text": " ".join(x["w"] for x in cur), "s": cur[0]["s"], "e": cur[-1]["e"]}); cur = []
        if cur: phr.append({"text": " ".join(x["w"] for x in cur), "s": cur[0]["s"], "e": cur[-1]["e"]})
        src = "whisper"
    elif script:
        words, phr, cost, align_method = align(script, segs); src = f"{align_method} (cost {cost:.2f})"
    else:
        print("NO_ASR: no whisper available and no script given. Ask the user for the script text (or install faster-whisper)."); sys.exit(2)
    json.dump(words, open(os.path.join(out, "words.json"), "w"), indent=1)
    json.dump({"duration": D, "fps": fps, "frames": int(round(D * fps)), "source": src, "segments": segs, "phrases": phr}, open(os.path.join(out, "phrases.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"source={src} duration={D:.2f}s fps={fps} frames={int(round(D*fps))}")
    for p in phr: print(f"{p['s']:6.2f}-{p['e']:6.2f}  f{int(p['s']*fps):4d}-{int(p['e']*fps):4d}  {p['text']}")
