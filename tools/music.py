#!/usr/bin/env python3
"""Generates instrumental music with the local ACE-Step 1.5 Turbo model.

Needs the Omarchy server running:  omarchy models use ace-step-1.5-turbo-acestep
Usage:  tools/music.py <output.wav> <seconds> <bpm> <key> <description in English> [seed]
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

BASE = os.environ.get("ACESTEP_URL", "http://127.0.0.1:11435")
API_KEY = open(os.path.expanduser("~/.config/omarchy/agent-local/key")).read().strip()


def call(path, body=None):
    request = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {API_KEY}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=600) as response:
            return response.headers.get("Content-Type", ""), response.read()
    except urllib.error.HTTPError as error:
        sys.exit(f"{path}: {error.code} {error.read().decode(errors='replace')}")


def job(path, body):
    """Submits a job, waits for it to finish and returns its result."""
    job_id = json.loads(call(path, body)[1])["id"]
    while True:
        status = json.loads(call(f"/job?id={job_id}")[1])["status"]
        if status == "done":
            return call(f"/job?id={job_id}&result=1")
        if status != "running":
            sys.exit(f"{path}: the job ended as {status}")
        time.sleep(1)


def main():
    if len(sys.argv) < 6:
        sys.exit(__doc__)
    output, seconds, bpm, key, description = sys.argv[1:6]
    seed = int(sys.argv[6]) if len(sys.argv) > 6 else -1
    request = {
        "caption": description,
        "lyrics": "[Instrumental]",
        "duration": float(seconds),
        "bpm": int(bpm),
        "keyscale": key,
        "timesignature": "4",
        "seed": seed,
        "lm_seed": seed,
        "use_cot_caption": False,
    }
    start = time.time()
    _, data = job("/lm", request)
    with_codes = json.loads(data)[0]
    with_codes["output_format"] = "wav16"
    content_type, data = job("/synth", with_codes)
    boundary = re.search(r'boundary="?([^";]+)"?', content_type).group(1).encode()
    for part in data.split(b"--" + boundary):
        if b"\r\n\r\n" not in part:
            continue
        headers, body = part.split(b"\r\n\r\n", 1)
        if b"audio/" in headers.lower():
            with open(output, "wb") as file:
                file.write(body[:-2] if body.endswith(b"\r\n") else body)
            print(f"{output}: {len(body) // 1024} KiB in {time.time() - start:.0f} s (seed {with_codes.get('seed')})")
            return
    sys.exit("The response contained no audio")


if __name__ == "__main__":
    main()
