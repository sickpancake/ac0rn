"""Soundtrack for the Ac0rn promo film: a 120 BPM bed (a beat is 0.5 s, a chord is two bars) plus sound effects placed from out/cues.json.

Everything is synthesised here with numpy and scipy, so there are no samples to license.
    python3 scripts/sound.py        ->  out/audio.wav   (run `node scripts/render.mjs --cues` first)
"""

import json
import wave
from pathlib import Path

import numpy as np
from scipy import signal

SR = 48_000
ROOT = Path(__file__).resolve().parent.parent
CUES = json.loads((ROOT / "out" / "cues.json").read_text())
DUR = float(CUES["duration"])
N = int(DUR * SR)
rng = np.random.default_rng(71624)  # seeded: the same film always gets the same sound

LEVEL_DB = -0.4  # master trim; lands the mix near -15 LUFS with peaks under -1 dBFS
mix = {name: np.zeros((N + SR * 4, 2)) for name in ("pad", "bass", "arp", "drums", "sfx", "wet")}


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def place(bus, sig, t, gain=1.0, pan=0.0, send=0.0):
    """Add a mono or stereo signal at time t, with constant-power pan and an optional reverb send."""
    i = int(round(t * SR))
    if i < 0:
        sig, i = sig[-i:], 0
    if sig.ndim == 1:
        a = (pan + 1) * np.pi / 4
        sig = np.stack([sig * np.cos(a), sig * np.sin(a)], axis=1)
    n = min(len(sig), len(mix[bus]) - i)
    if n <= 0:
        return
    mix[bus][i : i + n] += sig[:n] * gain
    if send:
        mix["wet"][i : i + n] += sig[:n] * gain * send


def env(n, attack, release, curve=1.0):
    """Attack/release envelope over n samples (seconds for attack and release)."""
    e = np.ones(n)
    a, r = min(n, int(attack * SR)), min(n, int(release * SR))
    if a:
        e[:a] = np.linspace(0, 1, a) ** curve
    if r:
        e[n - r :] *= np.linspace(1, 0, r) ** curve
    return e


def lp(x, hz, order=2):
    return signal.sosfilt(signal.butter(order, hz, "lp", fs=SR, output="sos"), x, axis=0)


def hp(x, hz, order=2):
    return signal.sosfilt(signal.butter(order, hz, "hp", fs=SR, output="sos"), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], "bp", fs=SR, output="sos"), x, axis=0)


def noise(n):
    return rng.standard_normal(n)


def saw(freq, n, harmonics=22, phase=0.0):
    """Band-limited saw by adding harmonics, so nothing aliases."""
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, harmonics + 1):
        if freq * k > 9000:
            break
        out += np.sin(2 * np.pi * freq * k * t + phase * k) / k
    return out * 0.6


# ---------------------------------------------------------------- music

F = dict(pad=[53, 57, 60, 64, 67], bass=41, arp=[65, 69, 72, 76, 79, 84])
Am = dict(pad=[57, 60, 64, 67, 71], bass=45, arp=[69, 72, 76, 79, 81, 84])
C = dict(pad=[52, 55, 60, 62, 67], bass=36, arp=[72, 74, 76, 79, 84, 86])
G = dict(pad=[55, 59, 62, 64, 69], bass=43, arp=[67, 71, 74, 76, 79, 83])
Cend = dict(pad=[48, 55, 60, 64, 67, 74], bass=36, arp=[72, 76, 79, 84, 86, 88])
BLOCK = 4.0  # two bars per chord
CHORDS = [F, Am, C, G, F, Am, C, G, F, G, Cend, Cend]

# where the film is quiet (the number lands) and where it is at full tilt
GROOVE = [(4.0, 22.0), (29.5, 40.0)]
FULL = (29.5, 40.0)
DROP = (33.0, 33.5)  # half a bar of air before "$1,216" lands


def in_groove(t):
    return any(a <= t < b for a, b in GROOVE) and not DROP[0] <= t < DROP[1]


def chord_at(t):
    return CHORDS[min(len(CHORDS) - 1, int(t // BLOCK))]


def pad():
    for b, ch in enumerate(CHORDS):
        t0 = b * BLOCK
        n = int((BLOCK + 0.9) * SR)
        e = env(n, 0.7 if b else 1.8, 0.9, 1.5)
        # brightness follows the energy of the film
        cutoff = 700 if t0 < 4 else 2100 if FULL[0] - 2 <= t0 < FULL[1] else 1400 if t0 < 40 else 1700
        gain = 0.026 if t0 < 4 else 0.036 if t0 >= 40 else 0.027
        for j, m in enumerate(ch["pad"]):
            f = midi(m)
            left = saw(f * 2 ** (-5 / 1200), n, phase=j * 0.7) + saw(f * 2 ** (7 / 1200), n, phase=j * 1.9)
            right = saw(f * 2 ** (5 / 1200), n, phase=j * 1.3) + saw(f * 2 ** (-8 / 1200), n, phase=j * 2.6)
            st = lp(np.stack([left, right], axis=1), cutoff) * e[:, None]
            place("pad", st, t0, gain, send=0.5)


def bass():
    t = 0.0
    while t < 40.0:
        ch = chord_at(t)
        step = int(round(t / 0.25))
        if in_groove(t):
            # eighth notes, with the octave on the "and" of two and four once the film is at full tilt
            octave = 12 if FULL[0] <= t < FULL[1] and step % 8 in (3, 7) else 0
            f = midi(ch["bass"] + octave)
            n = int(0.21 * SR)
            x = np.arange(n) / SR
            s = np.sin(2 * np.pi * f * x) + 0.45 * np.sin(4 * np.pi * f * x) + 0.12 * np.sin(6 * np.pi * f * x)
            place("bass", np.tanh(s * 1.2) * env(n, 0.006, 0.07), t, 0.2)
        t += 0.25
    # sustained root under the quiet middle and the end card
    for a, b, g in [(0.0, 4.0, 0.1), (22.0, 29.5, 0.13), (40.0, 47.5, 0.16)]:
        t = a
        while t < b:
            seg = min(b, (int(t // BLOCK) + 1) * BLOCK) - t
            f = midi(chord_at(t)["bass"])
            n = int((seg + 0.3) * SR)
            x = np.arange(n) / SR
            s = np.sin(2 * np.pi * f * x) + 0.4 * np.sin(4 * np.pi * f * x)
            place("bass", s * env(n, 0.5, 0.45), t, g)
            t += seg


def pluck(m, length=0.55, bright=1.0):
    f = midi(m)
    n = int(length * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, 7):
        out += np.sin(2 * np.pi * f * k * t) * np.exp(-t * (5 + 4.5 * k / bright)) / k**1.4
    return out * env(n, 0.003, 0.05)


ARP_MASK = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1]
ARP_ORDER = [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 5, 2, 3, 1, 2, 4]


def arp():
    step = 0
    t = 0.0
    while t < 45.9:
        ch = chord_at(t)
        s16 = step % 16
        quiet = not in_groove(t)
        if t < 4.0:  # the opening: one note a beat, far away
            play, gain, bright = s16 % 4 == 0, 0.07, 0.6
        elif t >= 40.0:  # end card: thinning out
            play, gain, bright = s16 % 2 == 0 and t < 45.0, 0.085 * max(0.0, 1 - (t - 40) / 6.5), 0.8
        elif quiet:  # the number: eighth notes, softer
            play, gain, bright = s16 % 2 == 0, 0.06, 0.7
        else:
            play, gain, bright = bool(ARP_MASK[s16]), 0.125, 1.25
        if play:
            note = ch["arp"][ARP_ORDER[s16] % len(ch["arp"])]
            if FULL[0] <= t < FULL[1] and s16 % 4 == 2:
                note += 12
            accent = 1.25 if s16 % 4 == 0 else 1.0
            p = pluck(note, bright=bright) * gain * accent
            pan = 0.55 if step % 2 else -0.55
            place("arp", p, t, 1.0, pan * 0.6, send=0.45)
            # ping-pong echoes a dotted eighth apart
            for k, d in enumerate((0.375, 0.75, 1.125)):
                place("arp", lp(p, 3200 - 700 * k), t + d, 0.42 * 0.55**k, -pan if k % 2 == 0 else pan, send=0.5)
        step += 1
        t += 0.125


def kick():
    n = int(0.36 * SR)
    t = np.arange(n) / SR
    f = 46 + 115 * np.exp(-t * 36)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9.5)
    click = hp(noise(n), 2500) * np.exp(-t * 480) * 0.22
    return (body + click) * env(n, 0.001, 0.05)


def clap():
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    e = np.exp(-t * 26)
    for d in (0.0, 0.011, 0.023):
        e += np.where(t >= d, np.exp(-(t - d) * 190), 0) * 0.8
    return bp(noise(n), 900, 3800) * e * 0.5


def hat(open_=False):
    n = int((0.16 if open_ else 0.05) * SR)
    t = np.arange(n) / SR
    return hp(noise(n), 7500, 4) * np.exp(-t * (26 if open_ else 95))


def drums():
    K, CL, H, HO = kick(), clap(), hat(), hat(True)
    side = np.ones(N + SR * 4)  # sidechain: the kick ducks pad and bass
    duck = np.concatenate([np.linspace(0.42, 1, int(0.22 * SR)) ** 1.6])
    t = 4.0
    while t < 40.0:
        step = int(round(t / 0.125))
        if in_groove(t):
            beat = step % 4 == 0
            if beat:
                place("drums", K, t, 0.5)
                i = int(t * SR)
                side[i : i + len(duck)] = np.minimum(side[i : i + len(duck)], duck)
            if t >= 10.0 and step % 8 == 4:
                place("drums", CL, t, 0.26, send=0.35)
            if step % 4 == 2:
                full = FULL[0] <= t < FULL[1]
                place("drums", HO if full else H, t, 0.15 if full else 0.13, 0.25)
            elif t >= 10.0 and step % 2 == 0 and not beat:
                place("drums", H, t, 0.08, 0.25)
            elif FULL[0] <= t < FULL[1] and step % 2 == 1:
                place("drums", H, t, 0.055 + 0.018 * (step % 4 == 3), -0.2)
        t += 0.125
    # roll into the end card
    for k in range(8):
        place("drums", CL, 39.0 + k * 0.125, 0.07 + 0.022 * k, send=0.4)
    return side


# ---------------------------------------------------------------- sound effects


def sweep_noise(dur, lo, hi, peak=0.85, width=0.3, bands=7):
    """Noise whose brightness travels from lo to hi: bands of noise, each swelling a little later than the last."""
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    out = np.zeros(n)
    edges = np.geomspace(lo, hi, bands + 1)
    for k in range(bands):
        centre = peak * (0.35 + 0.65 * k / (bands - 1))
        out += bp(noise(n), edges[k], edges[k + 1]) * np.exp(-(((t - centre) / width) ** 2)) * (1.0 + 0.2 * k)
    return out * env(n, 0.01, 0.03)


def fx_whoosh(c):
    d = c.get("dur", 0.4)
    soft = c.get("soft")
    lead = sweep_noise(d + 0.25, 250, 7000 if not soft else 3500, peak=d / (d + 0.25))
    n = len(lead)
    pan = np.linspace(-0.7, 0.7, n)
    a = (pan + 1) * np.pi / 4
    st = np.stack([lead * np.cos(a), lead * np.sin(a)], axis=1)
    place("sfx", st, c["t"], 0.07 if soft else 0.16, send=0.25)


def fx_rise(c):
    n = int(0.42 * SR)
    t = np.linspace(0, 1, n)
    s = hp(noise(n), 3000) * np.exp(-(((t - 0.3) / 0.22) ** 2))
    place("sfx", s, c["t"], 0.035, rng.uniform(-0.3, 0.3), send=0.4)


def fx_tick(c):
    n = int(0.035 * SR)
    t = np.arange(n) / SR
    f = 1900 * 2 ** rng.uniform(-0.08, 0.08)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 170) + hp(noise(n), 4000) * np.exp(-t * 900) * 0.6
    place("sfx", s, c["t"], 0.13, 0.15, send=0.12)


def fx_click(c):
    n = int(0.07 * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 3100 * t) * np.exp(-t * 520) * 0.6 + np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 95)
    s += hp(noise(n), 5000) * np.exp(-t * 1400) * 0.5
    place("sfx", s, c["t"], 0.2, 0.1, send=0.15)


def fx_pop(c):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    base = 330 * 2 ** (c.get("n", 0) * 2 / 12)
    f = base * (1 + 0.9 * (1 - np.exp(-t * 45)))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 34) * env(n, 0.002, 0.02)
    place("sfx", s, c["t"], 0.17, (c.get("n", 0) - 1) * 0.3, send=0.3)


PENTA = [84, 86, 88, 91, 93, 96, 98, 100]


def bell(m, length=0.5, decay=11.0):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = midi(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t * 8) + 0.12 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 16)
    return s * np.exp(-t * decay) * env(n, 0.003, 0.03)


def fx_blip(c):
    place("sfx", bell(PENTA[c.get("n", 0) % len(PENTA)], 0.4, 15), c["t"], 0.075, rng.uniform(-0.4, 0.4), send=0.45)


def fx_count(c):
    d, big = c["dur"], c.get("big")
    steps = 30 if big else 22
    for k in range(1, steps + 1):
        u = 1 - (1 - k / (steps + 1)) ** 0.25  # ticks follow the count's ease-out: fast, then settling
        n = int(0.03 * SR)
        t = np.arange(n) / SR
        f = 1500 * 2 ** (k / steps * 0.75)
        s = np.sin(2 * np.pi * f * t) * np.exp(-t * 210)
        place("sfx", s, c["t"] + u * d, 0.07 if big else 0.05, 0.25 * np.sin(k), send=0.2)
    if big:
        # a tone climbing under the count, and a chord of bells where it lands
        n = int(d * SR)
        t = np.arange(n) / SR
        f = 196 * 2 ** (t / d * 1.0)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / d) ** 2 * env(n, 0.05, 0.04)
        place("sfx", s, c["t"], 0.07, send=0.3)
        for m, g in ((72, 1.0), (79, 0.7), (84, 0.6), (88, 0.4)):
            place("sfx", bell(m, 2.2, 2.6), c["t"] + d, 0.085 * g, rng.uniform(-0.5, 0.5), send=0.6)


def fx_impact(c):
    soft, final = c.get("soft"), c.get("final")
    length = 2.6 if final else 1.5
    n = int(length * SR)
    t = np.arange(n) / SR
    f = 36 + 70 * np.exp(-t * 16)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (2.2 if final else 4.2))
    thud = lp(noise(n), 500) * np.exp(-t * 26) * 0.7
    air = bp(noise(n), 1500, 7000) * np.exp(-t * 15) * 0.16
    g = 0.2 if soft else 0.42 if final else 0.36
    place("sfx", (sub + thud) * env(n, 0.002, 0.2), c["t"], g)
    place("sfx", air, c["t"], g, send=0.9)
    if final:
        for m, gg in ((60, 1.0), (67, 0.8), (72, 0.8), (76, 0.6), (79, 0.5), (86, 0.3)):
            place("sfx", bell(m, 4.0, 1.3), c["t"], 0.07 * gg, rng.uniform(-0.6, 0.6), send=0.7)


def fx_boom(c):
    n = int(2.4 * SR)
    t = np.arange(n) / SR
    f = 34 + 44 * np.exp(-t * 5)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.7) * env(n, 0.03, 0.4)
    place("sfx", s, c["t"], 0.36)
    place("sfx", lp(noise(n), 300) * np.exp(-t * 7) * 0.5, c["t"], 0.2, send=0.5)


def fx_riser(c):
    d = c["dur"]
    n = int(d * SR)
    t = np.linspace(0, 1, n)
    s = sweep_noise(d, 500, 9000, peak=1.0, width=0.45) * t**1.5
    tone = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (t * 2.0)) / SR) * t**3 * 0.25
    place("sfx", (s + tone) * env(n, 0.05, 0.015), c["t"], 0.1, send=0.3)


def fx_shimmer(c):
    d = c["dur"]
    for _ in range(46):
        u = rng.beta(2.0, 2.6)
        m = rng.choice(PENTA) + rng.choice([0, 12])
        place("sfx", bell(m, 0.3, 22), c["t"] + u * d, 0.022 * rng.uniform(0.5, 1), rng.uniform(-0.8, 0.8), send=0.7)


FX = dict(whoosh=fx_whoosh, rise=fx_rise, tick=fx_tick, click=fx_click, pop=fx_pop, blip=fx_blip, count=fx_count,
          impact=fx_impact, boom=fx_boom, riser=fx_riser, shimmer=fx_shimmer)


# ---------------------------------------------------------------- mix


def reverb(x):
    n = int(2.2 * SR)
    t = np.arange(n) / SR
    ir = np.stack([noise(n), noise(n)], axis=1) * np.exp(-t * 3.1)[:, None]
    ir[: int(0.012 * SR)] = 0  # pre-delay
    ir = lp(hp(ir, 250), 6500)
    ir /= np.sqrt((ir**2).sum(axis=0))
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], axis=1)


def main():
    pad()
    bass()
    arp()
    side = drums()
    for c in CUES["cues"]:
        FX[c["name"]](c)
    for name in ("pad", "bass"):
        mix[name] *= side[:, None]
    dry = sum(mix[k] for k in ("pad", "bass", "arp", "drums", "sfx"))
    out = dry + reverb(mix["wet"]) * 0.5
    out = hp(out, 28)[:N]
    # fade with the picture, then set the level: -1 dB peak after gentle saturation
    fade = np.ones(N)
    k = int(1.6 * SR)
    fade[-k:] = np.linspace(1, 0, k) ** 1.6
    # ride the music under the first two steps so the last third has somewhere to go
    ride = np.interp(np.arange(N) / SR, [0, 3.9, 4.0, 21.9, 22.0, 29.4, 29.5, 39.9, 40.0, DUR], [1, 1, 0.86, 0.86, 1, 1, 1.06, 1.06, 1, 1])
    out *= (fade * ride)[:, None]
    out = np.tanh(out * 1.15) / np.tanh(1.15)
    out *= 10 ** (LEVEL_DB / 20)
    assert np.abs(out).max() <= 0.89, f"peak {np.abs(out).max():.2f}: lower LEVEL_DB"
    pcm = (out * 32767).astype("<i2")
    path = ROOT / "out" / "audio.wav"
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    rms = 20 * np.log10(np.sqrt((out**2).mean()))
    print(f"wrote {path}  {DUR:.0f} s  peak {20 * np.log10(np.abs(out).max()):.1f} dBFS  rms {rms:.1f} dBFS")
    for name in ("pad", "bass", "arp", "drums", "sfx"):
        b = mix[name][:N]
        print(f"  {name:6s} peak {np.abs(b).max():.3f}  rms {np.sqrt((b**2).mean()):.4f}")


if __name__ == "__main__":
    main()
