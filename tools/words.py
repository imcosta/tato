#!/usr/bin/env python3
"""Regenerate the spoken words of the game (D-38) with the project's chosen synthetic voice.

Languages: --lang es (default, neutral Latin American Spanish), es-AR, es-ES or en. The words live in
tools/words.json (es), tools/words.es-AR.json, tools/words.es-ES.json and tools/words.en.json, all {key: word};
a test (tests/words.test.ts) keeps them equal to the lists in src/content/words.ts. Each word becomes
public/sound/words/<lang>/<key>.mp3: mono, 44.1 kHz, silence trimmed to ~60 ms, loudness normalised to about
-18 LUFS. A family replaces a word by overwriting its file (README.md); this script never touches a file listed
with --keep. Adding a language: a words.<lang>.json, an entry in LANGS below, and `ref` to design its reference clip.

Voice: Qwen3-TTS (Apache-2.0), model
`Qwen/Qwen3-TTS-12Hz-0.6B-Base` cloning a reference clip that the VoiceDesign model invented from a
description (no real person); only the seed changes between takes, so the timbre stays the same.
The three Spanish variants share ONE reference, designed as Castilian Spanish (D-59): it is the only
accent the voice design gives natively. es and es-AR are fed the text without the Castilian "z" (`seseo`).
The references are <tts-dir>/qwen3-ref-es/ref.wav and <tts-dir>/qwen3-ref-en/ref.wav; `ref` designs one
from LANGS[lang]["design"] and reuses it if present (delete it to design a new one).

What it needs (none of this is in the repository; everything runs on CPU, offline once cached):
  * the TTS tooling folder of the main checkout, `<main>/.tts` (git-ignored), with
      qwen3-venv/      python venv with `qwen-tts`, torch, numpy
      whisper-venv/    python venv with `faster-whisper`
      qwen3-ref/ref.wav (+ qwen3-ref-<lang>/ref.wav) + the model caches hf-qwen3/ (Base and VoiceDesign) and hf-whisper/
    Pass it with --tts-dir (default: ./.tts).
  * ffmpeg on the PATH.

Steps (run from the repository root, with any python3; the script re-runs itself in the right venv):

  python3 tools/words.py ref    --lang en                             # (once per language) design <tts-dir>/qwen3-ref-en/ref.wav
  python3 tools/words.py gen    [--lang es] [--only rojo,azul|keys] [--takes 3]   # raw takes -> <work>/raw/<key>-<n>.wav
  python3 tools/words.py gen --carrier "Es {word}." --only azul --takes 4   # a word the voice fails alone
  python3 tools/words.py cut    --only azul                           # cuts it out as extra takes (<key>-101...)
  python3 tools/words.py check  [--only keys]                         # whisper transcription -> <work>/check.json
  python3 tools/words.py build  [--only keys] [--pick key=n ...]      # best take -> public/sound/words/<lang>/<key>.mp3
  python3 tools/words.py report                                       # table: key, word, seconds, heard

Every command takes --lang (default es). The carrier phrase is Spanish by default ("{word}." for the bare
word); for English use e.g. --carrier "This is a {word}." (or "It is {word}.").
`build` makes an MP3 of each candidate take and keeps the first one whose FINAL MP3 whisper transcribes as the
word and whose speech lasts 0.3 to 1.5 s. A sentence (more than two words, like the voice-<game> ones, D-57) is
spoken as written (record it with `gen --only voice-maze,...`, never with a carrier phrase), lasts 1 to 5 s, is
refused if whisper writes it with a "?" (it must sound like a cheerful statement), and the takes that keep a pause of
100 ms or more at the comma are tried first. The comparison ignores case and punctuation; for Spanish it also
ignores accents and the b/v, s/z/c, ll/y, h spelling that whisper chooses by ear (fold_es), for English it is
strict (letters only, so "toy car" = "toycar" but nothing else is forgiven).
`--pick key=n` forces take n. Words with no acceptable take are left WITHOUT a file (the game then simply does
not say them): run `gen --takes 8 --only <key>` for more takes and build again.
<work> is `--work` (default: <tts-dir>/words-<lang>).
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
import wave
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
TOOLS = Path(__file__).resolve().parent
DESIGN = ("A warm, gentle young woman with a soft, sweet voice, speaking slowly and clearly in {accent}, "
          "like a kind kindergarten teacher talking to a young child.")
# Per language: the words file, the optional respelling file (absent by default; fed to the voice instead of
# the word, for words it mispronounces: key -> text), the Qwen3-TTS / whisper language names, the reference
# clip folder under <tts-dir> and the line it says (it must match ref.wav; es is the game phrases' reference).
ES_REF = dict(qwen="Spanish", whisper="es", ref="qwen3-ref-es",
              ref_text="Hola, ¿qué tal estás? Hoy vamos a jugar juntos un ratito. ¡Mira qué gatito tan bonito!",
              design=DESIGN.format(accent="Castilian Spanish from Spain"))
# The three Spanish variants share ONE reference voice (D-59): the voice design only gives a native accent
# when asked for Castilian, so the Latin American variants are that same voice fed a respelled text without
# the Castilian "z" (`seseo`: "manzana" is sent as "mansana"); what changes between them is the vocabulary.
LANGS = {
    "es": dict(ES_REF, words="words.json", spoken="words-spoken.json", seseo=True),
    "es-AR": dict(ES_REF, words="words.es-AR.json", spoken="words-spoken.es-AR.json", seseo=True),
    "es-ES": dict(ES_REF, words="words.es-ES.json", spoken="words-spoken.es-ES.json", seseo=False),
    "en": dict(words="words.en.json", spoken="words-spoken.en.json", qwen="English", whisper="en", ref="qwen3-ref-en",
               ref_text="Hello, how are you? Let's play together for a little while.", seseo=False,
               design=DESIGN.format(accent="neutral American English")),
}
# Semitones every final clip is raised: one filter for all the languages (D-59).
PITCH = 0.0
SEEDS = [11, 22, 33, 44, 55, 66, 77, 88, 99]   # same seed list as the game phrases
MIN_S, MAX_S = 0.3, 1.5
# Sentences (a text with spaces, like the voice-<game> ones of D-57) are longer than a word, are spoken as they
# are written (no "." added after the "!") and must be cheerful statements, never heard as a question.
SENTENCE_MIN_S, SENTENCE_MAX_S = 1.0, 5.0


def is_sentence(text):
    return len(text.split()) > 2


def seseo(text):
    """The text as the Latin American variants feed it to the voice: no Castilian "z" ("voz" -> "vos")."""
    text = re.sub(r"[zZ]", lambda m: "s" if m.group() == "z" else "S", text)
    return re.sub(r"c(?=[eiéí])", "s", re.sub(r"C(?=[eiéí])", "S", text))


def span_limits(word):
    return (SENTENCE_MIN_S, SENTENCE_MAX_S) if is_sentence(word) else (MIN_S, MAX_S)


def heard_ok(heard, word, lang):
    """The comparison of check and build: the same letters, and a sentence is not written as a question."""
    if is_sentence(word) and "?" in heard:
        return False
    return fold(heard, lang) == fold(word, lang)


def lang_cfg(a):
    return LANGS[a.lang]


def words(a):
    return json.loads((TOOLS / lang_cfg(a)["words"]).read_text(encoding="utf8"))


def out_dir(a):
    return REPO / "public" / "sound" / "words" / a.lang


def pick_keys(a):
    only = a.only
    allw = words(a)
    if not only:
        return allw
    wanted = [k.strip() for k in only.split(",") if k.strip()]
    by_word = {v: k for k, v in allw.items()}
    out = {}
    for w in wanted:
        k = w if w in allw else by_word.get(w)
        if k is None:
            sys.exit(f"unknown word or key: {w}")
        out[k] = allw[k]
    return out


def tts_dir(arg):
    for c in ([Path(arg)] if arg else [REPO / ".tts"]):
        if (c / "qwen3-venv").is_dir():
            return c
    sys.exit("TTS tooling not found: pass --tts-dir <main checkout>/.tts")


def qwen_model(tts, repo):
    """Path of the cached snapshot of a Qwen3-TTS model in <tts-dir>/hf-qwen3 (so nothing goes to the network:
    transformers asks the hub about a repo id even when it is cached, but not about a local folder)."""
    snaps = sorted((tts / "hf-qwen3" / "hub" / ("models--" + repo.replace("/", "--")) / "snapshots").glob("*"))
    return str(snaps[-1]) if snaps else repo


def reexec(venv, tts):
    """Run this same command again with the interpreter of a venv (once)."""
    if os.environ.get("WORDS_PY_VENV") == venv:
        return
    py = tts / venv / "bin" / "python"
    env = dict(os.environ, WORDS_PY_VENV=venv)
    if venv == "qwen3-venv":
        env.update(HF_HOME=str(tts / "hf-qwen3"))
    sys.exit(subprocess.call([str(py), *sys.argv], env=env))


def fold(s, lang="es"):
    """Letters only, no accents or case. Spanish also: b=v, c/z=s, ll=y, rr=r, no h (whisper spells by ear)."""
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if c.isalnum() and not unicodedata.combining(c))
    if not lang.startswith("es"):
        return s
    for a, b in (("ll", "y"), ("rr", "r"), ("v", "b"), ("z", "s"), ("ce", "se"), ("ci", "si"), ("h", ""), ("w", "gu")):
        s = s.replace(a, b)
    return s


# ------------------------------------------------------------------------------ audio helpers
def read_wav(path):
    import numpy as np
    with wave.open(str(path), "rb") as w:
        rate, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768
    return (x.reshape(-1, ch).mean(axis=1) if ch > 1 else x), rate


def write_wav(path, x, rate):
    import numpy as np
    pcm = (np.clip(np.asarray(x, np.float32), -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(pcm.tobytes())


def ffmpeg(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr[-800:])
    return r.stderr


def speech_span(x, rate, thresh_db=-42.0, pad_ms=60):
    """(start, end) sample of the speech, with pad_ms of margin; leading/trailing silence dropped."""
    import numpy as np
    peak = float(np.max(np.abs(x))) or 1.0
    win = int(rate * 0.010)
    n = len(x) // win
    env = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    idx = np.where(env > peak * 10 ** (thresh_db / 20))[0]
    if not len(idx):
        return 0, len(x)
    pad = int(rate * pad_ms / 1000)
    return max(0, idx[0] * win - pad), min(len(x), (idx[-1] + 1) * win + pad)


def speech_seconds(wav):
    x, rate = read_wav(wav)
    a, b = speech_span(x, rate, pad_ms=0)
    return (b - a) / rate


def inner_pause_ms(wav, thresh_db=-30.0):
    """The longest quiet stretch inside the speech, in ms: the pause at the comma of a sentence."""
    import numpy as np
    x, rate = read_wav(wav)
    win = int(rate * 0.010)
    n = len(x) // win
    env = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    loud = np.where(env > env.max() * 10 ** (thresh_db / 20))[0]
    if not len(loud):
        return 0
    best = run = 0
    for quiet in env[loud[0]: loud[-1] + 1] <= env.max() * 10 ** (thresh_db / 20):
        run = run + 1 if quiet else 0
        best = max(best, run)
    return best * 10


MIN_PAUSE_MS = 100


def postprocess(wav, mp3, pad_ms=60, pitch=0.0):
    """WAV -> mono 44.1 kHz, trimmed, raised `pitch` semitones (the same for every language, so the voices
    match), soft compressor, two-pass loudnorm to -18 LUFS, MP3."""
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        ffmpeg("-i", str(wav), "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le", str(td / "a.wav"))
        x, rate = read_wav(td / "a.wav")
        a, b = speech_span(x, rate, pad_ms=pad_ms)
        write_wav(td / "t.wav", x[a:b], rate)
        up = f"rubberband=pitch={2 ** (pitch / 12):.4f}," if pitch else ""
        pre = up + "acompressor=threshold=-26dB:ratio=3:attack=5:release=80:makeup=2,"
        # loudnorm measures in 400 ms blocks: a very short word is padded with silence for the measurement only
        err = ffmpeg("-i", str(td / "t.wav"), "-af", "apad=pad_dur=0.8," + pre + "loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-")
        j = json.loads(err[err.rindex("{"): err.rindex("}") + 1])
        flt = (pre + f"loudnorm=I=-18:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}"
               f":measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}"
               f":offset={j['target_offset']}:linear=true")
        ffmpeg("-i", str(td / "t.wav"), "-af", flt, "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "2", str(mp3))


# ------------------------------------------------------------------------------ gen
def cmd_gen(a, tts, work):
    """Raw takes of the bare word. With --carrier "Es {word}." the takes say a short sentence instead
    (<work>/carrier/); `cut` then extracts the word from them as extra takes. Use it for the few words the
    voice cannot say on their own (isolated words are where TTS fails most)."""
    if a.carrier:
        a.template = a.carrier
    reexec("qwen3-venv", tts)
    import numpy as np
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(a.threads)
    base = Qwen3TTSModel.from_pretrained(qwen_model(tts, "Qwen/Qwen3-TTS-12Hz-0.6B-Base"), device_map="cpu", dtype=torch.float32)
    cfg = lang_cfg(a)
    ref_wav = tts / cfg["ref"] / "ref.wav"
    if not ref_wav.exists():
        sys.exit(f"no reference clip {ref_wav}: run `words.py ref --lang {a.lang}` first")
    prompt = base.create_voice_clone_prompt(ref_audio=str(ref_wav), ref_text=cfg["ref_text"])
    spoken_file = TOOLS / cfg["spoken"]
    spoken = json.loads(spoken_file.read_text(encoding="utf8")) if spoken_file.exists() else {}
    for key, word in pick_keys(a).items():
        for n in range(1, a.takes + 1):
            sub = "carrier" if a.carrier else "raw"
            (work / sub).mkdir(parents=True, exist_ok=True)
            out = work / sub / f"{key}-{n}.wav"
            if out.exists() and not a.force:
                continue
            torch.manual_seed(SEEDS[(n - 1) % len(SEEDS)] + 1000 * ((n - 1) // len(SEEDS)))
            said = spoken.get(key, seseo(word) if cfg["seseo"] else word)
            text = said if is_sentence(said) and a.template == "{word}." else a.template.format(word=said)
            wavs, sr = base.generate_voice_clone(text=text, language=cfg["qwen"], voice_clone_prompt=prompt, max_new_tokens=100)
            x = np.asarray(wavs[0]).reshape(-1)
            write_wav(out, x, sr)
            print(f"{out.name}: {len(x)/sr:.2f}s raw, {speech_seconds(out):.2f}s speech  {word}", flush=True)


# ------------------------------------------------------------------------------ check
def cmd_check(a, tts, work):
    reexec("whisper-venv", tts)
    import numpy as np
    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(tts / "hf-whisper"))
    path = work / "check.json"
    done = json.loads(path.read_text(encoding="utf8")) if path.exists() else {}
    for key, word in pick_keys(a).items():
        for wav in sorted((work / "raw").glob(f"{key}-*.wav")):
            if wav.stem in done and not a.force:
                continue
            raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(wav), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                                 capture_output=True).stdout
            segs, _ = model.transcribe(np.frombuffer(raw, dtype=np.float32), language=lang_cfg(a)["whisper"], beam_size=5)
            text = " ".join(s.text.strip() for s in segs)
            done[wav.stem] = {"key": key, "word": word, "heard": text, "ok": heard_ok(text, word, a.lang)}
            print(f"{wav.stem}\t{word}\t->\t{text}\t{'OK' if done[wav.stem]['ok'] else '--'}", flush=True)
            path.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf8")


# ------------------------------------------------------------------------------ build
def cmd_cut(a, tts, work):
    """Cuts the word out of the carrier takes (whisper word timestamps) into <work>/raw/<key>-<100+n>.wav."""
    reexec("whisper-venv", tts)
    import numpy as np
    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(tts / "hf-whisper"))
    (work / "raw").mkdir(parents=True, exist_ok=True)
    for key, word in pick_keys(a).items():
        for wav in sorted((work / "carrier").glob(f"{key}-*.wav")):
            n = int(wav.stem.rsplit("-", 1)[1])
            x, rate = read_wav(wav)
            audio = np.interp(np.arange(0, len(x), rate / 16000), np.arange(len(x)), x).astype(np.float32)
            segs, _ = model.transcribe(audio, language=lang_cfg(a)["whisper"], beam_size=5, word_timestamps=True)
            heard = [w for s in segs for w in s.words]
            # the word may be several whisper words ("toy car"): look for that run of words, the last one wins
            span = len(word.split())
            hit = [heard[i:i + span] for i in range(len(heard) - span + 1)
                   if fold("".join(w.word for w in heard[i:i + span]), a.lang) == fold(word, a.lang)]
            if not hit:
                print(f"{wav.stem}: word not found")
                continue
            w = hit[-1]
            w0, w1 = w[0].start, w[-1].end
            a0, b0 = max(0, int((w0 - 0.02) * rate)), min(len(x), int((w1 + 0.08) * rate))
            out = work / "raw" / f"{key}-{100 + n}.wav"
            write_wav(out, x[a0:b0], rate)
            print(f"{out.name}: {w0:.2f}-{w1:.2f}s of {len(x)/rate:.2f}s  {' '.join(t.word.strip() for t in w)!r}", flush=True)


def takes_of(work, key):
    return sorted((int(p.stem.rsplit("-", 1)[1]), p) for p in (work / "raw").glob(f"{key}-*.wav"))


def transcribe(model, path, lang):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True).stdout
    segs, _ = model.transcribe(np.frombuffer(raw, dtype=np.float32), language=LANGS[lang]["whisper"], beam_size=5)
    return " ".join(s.text.strip() for s in segs)


def cmd_build(a, tts, work):
    """For each word, make an MP3 of each candidate take (the ones whisper heard right in the raw
    WAV first) and keep the first whose FINAL MP3 is transcribed as the word."""
    reexec("whisper-venv", tts)
    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(tts / "hf-whisper"))
    path = work / "check.json"
    check = json.loads(path.read_text(encoding="utf8")) if path.exists() else {}
    forced = dict(p.split("=") for p in a.pick or [])
    keep = set((a.keep or "").split(","))
    OUT = out_dir(a)
    OUT.mkdir(parents=True, exist_ok=True)
    missing = []
    for key, word in pick_keys(a).items():
        if key in keep:
            continue
        takes = [(n, wav, speech_seconds(wav)) for n, wav in takes_of(work, key)]
        lo, hi = span_limits(word)
        takes = [t for t in takes if lo <= t[2] <= hi]
        # A sentence keeps the pause at its comma: takes that run it together come last.
        pause = (lambda wav: inner_pause_ms(wav) < MIN_PAUSE_MS) if is_sentence(word) else (lambda wav: False)
        takes.sort(key=lambda t: (not check.get(t[1].stem, {}).get("ok"), pause(t[1]), t[0]))
        chosen = None
        for n, wav, sec in takes:
            if key in forced and str(n) != forced[key]:
                continue
            with tempfile.TemporaryDirectory() as td:
                mp3 = Path(td) / f"{key}.mp3"
                postprocess(wav, mp3, pitch=a.pitch)
                heard = transcribe(model, mp3, a.lang)
                # whisper falls back to random sampling when unsure: a take must be heard right on every pass
                again = [transcribe(model, mp3, a.lang) for _ in range(a.votes - 1)]
                if key in forced or all(heard_ok(h, word, a.lang) for h in [heard, *again]):
                    (OUT / f"{key}.mp3").write_bytes(mp3.read_bytes())
                    chosen = (n, sec, heard)
                    break
        if chosen is None:
            missing.append(key)
            print(f"NO FILE {key} ({word}): no take gives an MP3 that is heard as the word")
            continue
        print(f"{key}.mp3  <- take {chosen[0]}  {chosen[1]:.2f}s  {word}  heard: {chosen[2]}", flush=True)
    if missing:
        print("without a file:", ", ".join(missing))


def cmd_report(a, tts, work):
    """Table of the files in public/sound/words/<lang>/: key, word, seconds, what whisper hears in the final MP3."""
    reexec("whisper-venv", tts)
    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(tts / "hf-whisper"))
    print("key\tword\tseconds\theard")
    for key, word in words(a).items():
        f = out_dir(a) / f"{key}.mp3"
        if not f.exists():
            print(f"{key}\t{word}\tNO FILE\t")
            continue
        sec = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)],
                                   capture_output=True, text=True).stdout)
        print(f"{key}\t{word}\t{sec:.2f}\t{transcribe(model, f, a.lang)}", flush=True)


def cmd_ref(a, tts, work):
    """Designs the reference clip of a language: VoiceDesign invents the voice from LANGS[lang]["design"]
    and says the reference line; the clip is saved in <tts-dir>/<ref folder>/ref.wav (never overwritten)."""
    reexec("qwen3-venv", tts)
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel
    cfg = lang_cfg(a)
    ref_wav = tts / cfg["ref"] / "ref.wav"
    if ref_wav.exists() and not a.force:
        sys.exit(f"{ref_wav} exists (use --force to design it again)")
    torch.set_num_threads(a.threads)
    torch.manual_seed(a.seed)
    m = Qwen3TTSModel.from_pretrained(qwen_model(tts, "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"), device_map="cpu", dtype=torch.float32)
    wavs, sr = m.generate_voice_design(text=cfg["ref_text"], language=cfg["qwen"], instruct=cfg["design"])
    ref_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(ref_wav), wavs[0], sr)
    print(f"{ref_wav}: {len(wavs[0]) / sr:.2f}s  {cfg['ref_text']}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["ref", "gen", "cut", "check", "build", "report"])
    p.add_argument("--lang", choices=sorted(LANGS), default="es", help="language of the words (default es)")
    p.add_argument("--seed", type=int, default=1234, help="for ref: seed of the voice design")
    p.add_argument("--tts-dir")
    p.add_argument("--work", help="working folder for raw takes (default <tts-dir>/words-<lang>)")
    p.add_argument("--only", help="comma-separated keys or words")
    p.add_argument("--takes", type=int, default=3)
    p.add_argument("--threads", type=int, default=os.cpu_count() or 4)
    p.add_argument("--template", default="{word}.", help="text sent to the model; {word} is the word")
    p.add_argument("--carrier", help='for gen: say this sentence instead ("Es {word}." / "This is a {word}."); then run cut')
    p.add_argument("--votes", type=int, default=3, help="for build: how many times the MP3 must be heard right")
    p.add_argument("--pitch", type=float, default=PITCH, help=f"for build: semitones the voice is raised (default {PITCH})")
    p.add_argument("--force", action="store_true")
    p.add_argument("--pick", nargs="*", metavar="key=n", help="force take n for a key")
    p.add_argument("--keep", help="comma-separated keys whose file must not be touched (family recordings)")
    a = p.parse_args()
    tts = tts_dir(a.tts_dir)
    work = Path(a.work) if a.work else tts / f"words-{a.lang}"
    {"ref": cmd_ref, "gen": cmd_gen, "cut": cmd_cut, "check": cmd_check, "build": cmd_build, "report": cmd_report}[a.command](a, tts, work)


if __name__ == "__main__":
    main()
