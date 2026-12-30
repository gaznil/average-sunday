"""Generate Kannur Malayalam voice MP3s via Gemini 2.5 TTS and write public/assets/voice/gemini.json.

Usage:
  python tools/voices/gemini_speak.py --dry-run tools/voices/kannur-v2.json
  python tools/voices/gemini_speak.py tools/voices/kannur-v2.json --limit 20
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

VALID_VOICES = {
    "puck",
    "charon",
    "fenrir",
    "orus",
    "enceladus",
    "kore",
    "aoede",
    "leda",
    "zephyr",
    "sulafat",
}

DEFAULT_MODEL = "gemini-2.5-flash-preview-tts"
SAMPLE_RATE = 24000
ESTIMATED_BYTES_PER_LINE = 18000  # ~3s at 48 kbps


def heard(line: str) -> str:
    return line.split(" | ")[0].split(" · ")[0].split("|")[0].strip()


def recording_for(voice: str, line: str) -> str:
    """Exact FNV-1a base36 hash matching src/people/spoken.ts:recordingFor."""
    h = 0x811C9DC5
    for b in (voice + heard(line)).encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    chars = "0123456789abcdefghijklmnopqrstuvwxyz"
    if h == 0:
        return "0"
    out = []
    while h:
        out.append(chars[h % 36])
        h //= 36
    return "".join(reversed(out))


def find_ffmpeg() -> str:
    env_ff = os.environ.get("FFMPEG")
    if env_ff:
        return env_ff
    which_ff = shutil.which("ffmpeg")
    if which_ff:
        return which_ff
    winget = Path(os.environ.get("LOCALAPPDATA", ""), "Microsoft/WinGet/Packages")
    if winget.exists():
        found = next((str(p) for p in winget.glob("Gyan.FFmpeg*/*/bin/ffmpeg.exe")), None)
        if found:
            return found
    return "ffmpeg"


def load_entries(json_path: Path) -> list[dict]:
    data = json.loads(json_path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"{json_path} must contain a JSON array")
    entries: list[dict] = []
    seen_hashes: set[str] = set()
    for idx, item in enumerate(data):
        if not isinstance(item, dict):
            raise ValueError(f"Entry {idx} is not an object")
        voice = item.get("voice")
        ml = item.get("ml") or item.get("text")
        if voice not in VALID_VOICES:
            raise ValueError(f"Entry {idx} ({item.get('id')}) has invalid voice {voice!r}")
        if not isinstance(ml, str) or not ml.strip():
            raise ValueError(f"Entry {idx} ({item.get('id')}) is missing Malayalam text")
        rec_hash = recording_for(voice, ml)
        if rec_hash in seen_hashes:
            continue
        seen_hashes.add(rec_hash)
        entries.append(
            {
                "slug": item.get("id", f"line_{idx}"),
                "hash": rec_hash,
                "voice": voice,
                "scene": item.get("scene", "general"),
                "ml": heard(ml),
                "style": item.get("style", "Natural North Kerala Kannur Malayalam"),
            }
        )
    return entries


def extract_pcm(response) -> bytes:
    for cand in getattr(response, "candidates", []) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                return bytes(inline.data)
    raise RuntimeError("No audio inline_data returned by Gemini TTS")


def pcm_to_mp3(pcm_bytes: bytes, out_file: Path, ffmpeg_bin: str) -> None:
    """Normalize 24 kHz 16-bit mono PCM and encode to 48 kbps MP3 via ffmpeg."""
    af = (
        "highpass=f=85,"
        "loudnorm=I=-16:TP=-1.5:LRA=11,"
        "afade=t=in:st=0:d=0.015,"
        "areverse,afade=t=in:st=0:d=0.02,areverse"
    )
    subprocess.run(
        [
            ffmpeg_bin,
            "-v",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-i",
            "-",
            "-af",
            af,
            "-c:a",
            "libmp3lame",
            "-b:a",
            "48k",
            str(out_file),
        ],
        input=pcm_bytes,
        check=True,
    )


def synthesize_with_backoff(client, model: str, voice: str, text: str, style: str) -> bytes:
    from google.genai import types  # type: ignore

    prompt = (
        f"Speak ONLY the following line in authentic North Kerala Kannur Malayalam. "
        f"Delivery direction: {style}.\n\n{text}"
    )
    config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(
                    voice_name=voice.capitalize()
                )
            )
        ),
    )
    delay = 2.0
    for attempt in range(6):
        try:
            resp = client.models.generate_content(model=model, contents=prompt, config=config)
            return extract_pcm(resp)
        except Exception as exc:
            msg = str(exc)
            if "429" in msg or "RESOURCE_EXHAUSTED" in msg or "rate" in msg.lower():
                if attempt == 5:
                    raise
                print(f"  rate-limited (429), retrying in {delay:.1f}s...", file=sys.stderr, flush=True)
                time.sleep(delay)
                delay = min(delay * 2.0, 60.0)
            else:
                raise
    raise RuntimeError("Exceeded retry attempts")


def write_manifest(out_dir: Path, generated_hashes: list[str]) -> Path:
    manifest_path = out_dir / "gemini.json"
    existing: set[str] = set()
    if manifest_path.exists():
        try:
            prev = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(prev, list):
                existing.update(x for x in prev if isinstance(x, str))
        except Exception:
            pass
    merged = sorted(existing | set(generated_hashes))
    manifest_path.write_text(json.dumps(merged, indent=2) + "\n", encoding="utf-8")
    return manifest_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate Kannur Malayalam TTS clips with Gemini.")
    parser.add_argument("input_json", type=Path, help="Path to kannur-v2.json or list.mjs --v2 output")
    parser.add_argument("--out", type=Path, default=Path("public/assets/voice"), help="Output directory")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"Gemini TTS model (default: {DEFAULT_MODEL})")
    parser.add_argument("--limit", type=int, default=0, help="Max new lines to synthesize (0 = all)")
    parser.add_argument("--dry-run", action="store_true", help="Validate JSON, voice mappings, and paths only")
    args = parser.parse_args()

    entries = load_entries(args.input_json)
    out_dir: Path = args.out
    todo = entries[: args.limit] if args.limit > 0 else entries
    existing_count = sum(1 for e in todo if (out_dir / f"{e['hash']}.mp3").exists())
    to_generate = [e for e in todo if not (out_dir / f"{e['hash']}.mp3").exists()]

    if args.dry_run:
        est_kb = round(len(todo) * ESTIMATED_BYTES_PER_LINE / 1024, 1)
        voices_used = sorted({e["voice"] for e in todo})
        print(
            f"[dry-run] Validated {len(entries)} unique lines "
            f"(selected {len(todo)}, {existing_count} existing, {len(to_generate)} to generate)"
        )
        print(f"[dry-run] Model: {args.model} | Voices ({len(voices_used)}): {', '.join(voices_used)}")
        print(f"[dry-run] Output dir: {out_dir} | Manifest: {out_dir / 'gemini.json'}")
        print(f"[dry-run] Estimated total size: ~{est_kb} KB")
        return 0

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        print("Error: GEMINI_API_KEY environment variable is not set.", file=sys.stderr)
        return 1

    from google import genai  # type: ignore

    client = genai.Client(api_key=api_key)
    ffmpeg_bin = find_ffmpeg()
    out_dir.mkdir(parents=True, exist_ok=True)

    done_hashes: list[str] = [e["hash"] for e in todo if (out_dir / f"{e['hash']}.mp3").exists()]
    for idx, entry in enumerate(to_generate, 1):
        out_file = out_dir / f"{entry['hash']}.mp3"
        print(f"[{idx}/{len(to_generate)}] {entry['slug']} ({entry['voice']}) -> {out_file.name}", flush=True)
        pcm = synthesize_with_backoff(client, args.model, entry["voice"], entry["ml"], entry["style"])
        pcm_to_mp3(pcm, out_file, ffmpeg_bin)
        done_hashes.append(entry["hash"])

    manifest_path = write_manifest(out_dir, done_hashes)
    src_manifest = Path(__file__).resolve().parents[2] / "src" / "audio" / "gemini-manifest.json"
    src_manifest.write_text(manifest_path.read_text(encoding="utf-8"), encoding="utf-8")
    print(f"Done. Manifest written to {manifest_path} and {src_manifest} ({len(done_hashes)} active IDs).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
