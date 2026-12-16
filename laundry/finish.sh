#!/usr/bin/env bash
# Encode rendered frames + VO/SFX mix to MP4. Defaults: 60 FPS; FORMAT=short -> 1080x1920 (9:16, Shorts, V9.3),
# FORMAT=long -> 1920x1080 (16:9, 9-10 minute video, V9.7). The engine canvas already has the output size, so no downscale.
# The reference videos are 720x1280 @ 30 fps; style numbers are ratios, so they carry over unchanged.
# Input: ./frames/f%04d.jpg (single pass) OR, for long videos, ./work/seg/seg*.mp4 + work/seg/frames.txt made by
# renderlong.sh (SEGMENTS=1 is chosen automatically when work/seg/frames.txt exists and frames/f0000.jpg does not).
# Example: FPS=60 SUBS=work/subs.ass FLASHBACK="31.2-38.5" bash finish.sh "Short Title"
#          FORMAT=long SUBS=work/subs.ass FLASHBACK="120-150,400-420" bash finish.sh "Long Title"
set -euo pipefail
T="${1:-short}"
FORMAT="${FORMAT:-short}"
FPS="${FPS:-60}"
case "$FORMAT" in
  short) OUT_W="${OUT_W:-1080}"; OUT_H="${OUT_H:-1920}" ;;
  long)  OUT_W="${OUT_W:-1920}"; OUT_H="${OUT_H:-1080}" ;;
  *) echo "ERROR: FORMAT must be short or long (received $FORMAT)." >&2; exit 2 ;;
esac

for value in "$FPS" "$OUT_W" "$OUT_H"; do
  if ! [[ "$value" =~ ^[1-9][0-9]*$ ]]; then
    echo "ERROR: FPS, OUT_W, and OUT_H must be positive integers." >&2; exit 2
  fi
done
if [[ "$FORMAT" == "short" ]] && (( OUT_W * 16 != OUT_H * 9 )); then
  echo "ERROR: FORMAT=short must preserve 9:16 (received ${OUT_W}x${OUT_H})." >&2; exit 2
fi
if [[ "$FORMAT" == "long" ]] && (( OUT_W * 9 != OUT_H * 16 )); then
  echo "ERROR: FORMAT=long must preserve 16:9 (received ${OUT_W}x${OUT_H})." >&2; exit 2
fi
if (( OUT_W % 2 != 0 || OUT_H % 2 != 0 )); then
  echo "ERROR: H.264 yuv420p output dimensions must be even numbers." >&2; exit 2
fi
if [[ ! -f mix_raw.wav ]]; then echo "ERROR: mix_raw.wav not found. Build the VO + SFX mix first." >&2; exit 2; fi
SEGMENTS=0
if [[ ! -f frames/f0000.jpg ]]; then
  if [[ -f work/seg/frames.txt ]] && ls work/seg/seg*.mp4 >/dev/null 2>&1; then SEGMENTS=1
  else echo "ERROR: frames/f0000.jpg not found (and no work/seg segments). Render frames into ./frames (or run renderlong.sh for a long video) first." >&2; exit 2; fi
fi
mkdir -p out
SLUG="$(printf '%s' "$T" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9_-]+/-/g; s/^-+//; s/-+$//')"
[[ -n "$SLUG" ]] || SLUG="video"
F="out/${SLUG}.mp4"
# V9 post-render look (measured on the reference videos, see references/VIDEO-STYLE-ANALYSIS.md):
#   FLASHBACK="12.5-18,40-44" -> those seconds become WARM SEPIA (refs: mean sat ~0.23, hue ~38-40 deg,
#                                slightly washed). No rewind icon, no grayscale.
#   SUBS=work/subs.ass        -> burns the 1-2 word pop-in cards (tools/subtitles.py). No headline.
#   FADE_OUT=0.5              -> seconds of fade to black at the very end (refs end on black); 0 = off.
#   Fonts are read from ./fonts (setup.sh downloads Poppins ExtraBold there).
FADE_OUT="${FADE_OUT:-0.5}"
if ! [[ "$FADE_OUT" =~ ^[0-9]+(\.[0-9]+)?$ ]]; then echo "ERROR: FADE_OUT must be seconds, e.g. 0.5" >&2; exit 2; fi
# Range: Playwright JPEG frames are FULL range (yuvj420p, pc). Without an explicit conversion the MP4 stays full
# range (tagged pc) and libass, which draws limited-range colours, burns every subtitle too dark (#FAD24D came out
# as #E7C450 in the V9.0 test render). Convert to limited range here; the encoder tags it tv/smpte170m like the refs.
# Segment mode: renderlong.sh already did this conversion (segments are limited-range tv), so only the pixel format is set here.
if (( SEGMENTS )); then VF="format=yuv420p"; else VF="scale=${OUT_W}:${OUT_H}:flags=lanczos:in_range=pc:out_range=tv,format=yuv420p"; fi
if [[ -n "${FLASHBACK:-}" ]]; then
  EN=""
  IFS=',' read -ra RANGES <<< "$FLASHBACK"
  for r in "${RANGES[@]}"; do
    if ! [[ "$r" =~ ^[0-9]+(\.[0-9]+)?-[0-9]+(\.[0-9]+)?$ ]]; then echo "ERROR: bad FLASHBACK range: $r" >&2; exit 2; fi
    a="${r%-*}"; b="${r#*-}"; EN="${EN:+$EN+}between(t\,$a\,$b)"
  done
  # grey first, then tint R:G:B = 1.06:0.98:0.82 (sat ~0.23, hue ~40 deg), lower contrast a touch
  VF="$VF,hue=s=0:enable='$EN',colorchannelmixer=rr=1.06:gg=0.98:bb=0.82:enable='$EN',eq=contrast=0.94:brightness=0.015:enable='$EN'"
fi
if [[ -n "${SUBS:-}" ]]; then
  if [[ ! -f "$SUBS" ]]; then echo "ERROR: SUBS file not found: $SUBS" >&2; exit 2; fi
  if [[ "$SUBS" =~ [\ \':,] ]]; then echo "ERROR: SUBS path must not contain spaces, quotes, colons or commas." >&2; exit 2; fi
  if [[ -d fonts ]]; then VF="$VF,ass=${SUBS}:fontsdir=fonts"; else echo "WARNING: ./fonts missing; libass will substitute a system font." >&2; VF="$VF,ass=${SUBS}"; fi
fi
if awk -v d="$FADE_OUT" 'BEGIN { exit !(d > 0) }'; then
  if (( SEGMENTS )); then NF_="$(tr -d ' \n' < work/seg/frames.txt)"; else NF_="$(ls frames/f*.jpg | wc -l | tr -d ' ')"; fi
  ST="$(awk -v n="$NF_" -v f="$FPS" -v d="$FADE_OUT" 'BEGIN { s = n / f - d; if (s < 0) s = 0; printf "%.3f", s }')"
  VF="$VF,fade=t=out:st=${ST}:d=${FADE_OUT}"
fi
VF="$VF,format=yuv420p"
ffmpeg -v error -y -i mix_raw.wav -af "loudnorm=I=-14:TP=-1.5:LRA=7" -ar 48000 -ac 2 mix.wav
if (( SEGMENTS )); then
  : > work/seg/concat.txt
  for s in $(ls work/seg/seg*.mp4 | sort); do echo "file '$(basename "$s")'" >> work/seg/concat.txt; done
  IN=(-f concat -safe 0 -i work/seg/concat.txt)
else
  IN=(-framerate "$FPS" -i frames/f%04d.jpg)
fi
ffmpeg -v error -y "${IN[@]}" -i mix.wav \
  -map 0:v:0 -map 1:a:0 -vf "$VF" \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -r "$FPS" \
  -color_range tv -colorspace smpte170m -color_primaries smpte170m -color_trc smpte170m \
  -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
AUDIO_DUR="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 mix.wav)"
VIDEO_DUR="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$F")"
if ! awk -v a="$AUDIO_DUR" -v v="$VIDEO_DUR" 'BEGIN { exit !(v + 0.05 >= a) }'; then
  echo "ERROR: video ended before the VO/audio mix (video=${VIDEO_DUR}s, audio=${AUDIO_DUR}s). Check the rendered frame range; the VO may have been cut." >&2
  exit 3
fi
ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate,avg_frame_rate -of compact "$F"
echo "--- QA (expected: at most one black span in the last FADE_OUT seconds = the end fade; anything else = problem)"
ffmpeg -i "$F" -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|black_start" || true
ffmpeg -i "$F" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 || true
ffmpeg -v error -y -i "$F" -vf "fps=2,scale=180:-1,tile=10x4" -frames:v 1 out/qa_sheet.jpg
echo "$F"
