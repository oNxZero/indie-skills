#!/usr/bin/env python3
"""What an agent can know about a sound without hearing it: length, how bright, how loud. Needs ffmpeg and numpy.

    python3 sound-check.py coin.mp3 key.wav ...
    python3 sound-check.py --sprite sprite.opus clips.json      # {"coin": [[start_s, length_s], ...], ...}

Rule of thumb for a sound that comes many times a minute: under 60 ms, middle below 1000 Hz, almost nothing above 3 kHz.
Low numbers don't prove it is pleasant. Send the owner a run of fourteen.
"""
import json, subprocess, sys
import numpy as np

SR = 48000


def load(path):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32).astype(float)


def report(name, x):
    if len(x) < 64 or not np.abs(x).max():
        print(f'{name:24} silent or too short'); return
    power = np.abs(np.fft.rfft(x)) ** 2; hz = np.fft.rfftfreq(len(x), 1 / SR); total = power.sum()
    env = np.convolve(x * x, np.ones(240) / 240, 'same'); loud = np.where(env > env.max() * .01)[0]
    first = x[loud[0]:loud[0] + SR // 10]
    print(f'{name:24} {(loud[-1] - loud[0]) / SR * 1000:5.0f} ms   middle {(power * hz).sum() / total:5.0f} Hz   '
          f'>1.5k {100 * power[hz > 1500].sum() / total:4.0f} %   >3k {100 * power[hz > 3000].sum() / total:4.0f} %   '
          f'first 0.1 s {20 * np.log10(np.sqrt((first ** 2).mean()) + 1e-9):6.1f} dB   peak {20 * np.log10(np.abs(x).max()):5.1f} dB')


a = sys.argv[1:]
if len(a) == 3 and a[0] == '--sprite':
    pcm = load(a[1])
    for clip, takes in json.load(open(a[2])).items():
        for i, (at, length) in enumerate(takes):
            report(f'{clip} {i}', pcm[int(at * SR):int((at + length) * SR)])
elif a and not a[0].startswith('-'):
    for f in a: report(f.split('/')[-1], load(f))
else:
    sys.exit(__doc__)
