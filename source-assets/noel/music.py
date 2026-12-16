"""A music-box arrangement of "We Wish You a Merry Christmas" (traditional English carol, public domain),
synthesised from scratch: a music box and celesta over soft strings and bass, sleigh bells, and a room's
reverb. Three verses, about 48 seconds, ending on a ringing chord so the loop restarts gently."""
import os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
BPM = 104
BEAT = 60 / BPM

def hz(n):
    names = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
    name, octv = n[:-1], int(n[-1])
    return 440.0 * 2 ** ((names[name] + 12 * (octv + 1) - 69) / 12)

# melody in G major, 3/4: (note, beats)
q, e, dh = 1.0, 0.5, 3.0
MEL = [('D4', q),
       ('G4', q), ('G4', e), ('A4', e), ('G4', e), ('F#4', e),
       ('E4', q), ('C4', q), ('E4', q),
       ('A4', q), ('A4', e), ('B4', e), ('A4', e), ('G4', e),
       ('F#4', q), ('D4', q), ('F#4', q),
       ('B4', q), ('B4', e), ('C5', e), ('B4', e), ('A4', e),
       ('G4', q), ('E4', q), ('D4', e), ('D4', e),
       ('E4', q), ('A4', q), ('F#4', q),
       ('G4', dh)]
# one chord per bar after the pickup (bar 7 and 8 split in two)
CHORDS = [
    [('G2', 'G3', 'B3', 'D4'), 3], [('C3', 'C4', 'E4', 'G4'), 3], [('A2', 'A3', 'C#4', 'E4', 'G4'), 3], [('D3', 'D4', 'F#4', 'A4'), 3],
    [('B2', 'B3', 'D#4', 'F#4', 'A4'), 3], [('E3', 'E4', 'G4', 'B4'), 3], [('C3', 'C4', 'E4', 'G4'), 1.5], [('D3', 'D4', 'F#4', 'A4'), 1.5],
    [('C3', 'C4', 'E4', 'A4'), 1.5], [('D3', 'D4', 'F#4', 'C5'), 1.5], [('G2', 'G3', 'B3', 'D4'), 3],
]

def env(n, a, tau):
    t = np.arange(n) / SR
    out = np.exp(-t / tau)
    na = max(1, int(a * SR))
    out[:na] *= np.linspace(0, 1, na)
    return out

def music_box(f, dur, vel=1.0, bright=1.0):
    n = int((dur + 2.5) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k, (m, a, tau) in enumerate(((1, 1.0, 1.6), (2.0, 0.38, 0.8), (3.0, 0.16, 0.5), (5.93, 0.1 * bright, 0.25), (8.71, 0.05 * bright, 0.14))):
        out += a * np.sin(2 * np.pi * f * m * t + k) * env(n, 0.0015, tau)
    # the comb's tick
    out[:200] += np.random.default_rng(int(f)).normal(0, 0.15, 200) * np.linspace(1, 0, 200)
    return out * vel

def celesta(f, dur, vel=1.0):
    n = int((dur + 2.0) * SR)
    t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) * env(n, 0.003, 1.1) + 0.3 * np.sin(2 * np.pi * f * 4 * t) * env(n, 0.002, 0.25)
    return out * vel

def strings(freqs, dur, vel=1.0):
    n = int((dur + 0.6) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
    for f in freqs:
        ph = 2 * np.pi * f * np.cumsum(vib) / SR
        for h in range(1, 7):
            out += np.sin(h * ph + h) / (h ** 1.4)
    a = np.minimum(1, t / 0.45)
    r = np.clip((dur + 0.6 - t) / 0.6, 0, 1)
    return out * a * r * vel / len(freqs)

def bass(f, dur, vel=1.0):
    n = int((dur + 0.4) * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * env(n, 0.01, 1.4) * np.clip((dur + 0.4 - t) / 0.4, 0, 1) * vel

def sleigh(n_len, seed):
    rng = np.random.default_rng(seed)
    x = rng.normal(0, 1, n_len)
    sos = butter(4, [5500, 12000], btype='band', fs=SR, output='sos')
    x = sosfilt(sos, x)
    return x * env(n_len, 0.002, 0.07)

def place(buf, sig, t0, gain=1.0):
    i = int(t0 * SR)
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[:j - i] * gain

def verse(L, R, t0, style):
    # melody
    t = t0
    for (n, b) in MEL:
        f = hz(n)
        if style == 0:
            s = music_box(f, b * BEAT, 0.9)
            place(L, s, t, 0.9); place(R, s, t, 0.75)
        elif style == 1:
            s = music_box(f, b * BEAT, 0.85)
            place(L, s, t, 0.85); place(R, s, t, 0.85)
            s2 = celesta(f * 2, b * BEAT, 0.25)
            place(L, s2, t + 0.004, 0.6); place(R, s2, t, 0.9)
        else:
            s = music_box(f * 2, b * BEAT, 0.75, bright=1.3)
            place(L, s, t, 0.7); place(R, s, t, 0.9)
            s2 = music_box(f, b * BEAT, 0.5)
            place(L, s2, t, 0.6); place(R, s2, t, 0.5)
        t += b * BEAT
    # harmony from the first full bar
    tc = t0 + MEL[0][1] * BEAT
    for (ch, b) in CHORDS:
        d = b * BEAT
        if style >= 1:
            s = strings([hz(x) for x in ch[1:]], d, 0.16 if style == 1 else 0.2)
            place(L, s, tc, 1.0); place(R, s, tc, 0.9)
            bs = bass(hz(ch[0]), d, 0.32)
            place(L, bs, tc, 0.8); place(R, bs, tc, 0.8)
        else:
            # music box arpeggio, soft, on the beats
            for k in range(int(round(b))):
                s = music_box(hz(ch[1 + (k % (len(ch) - 1))]), BEAT, 0.28)
                place(L, s, tc + k * BEAT, 0.5); place(R, s, tc + k * BEAT, 0.7)
        tc += d
    if style >= 1:
        # sleigh bells on the off-beats
        nb = int((t - t0) / (BEAT / 2))
        for k in range(nb):
            s = sleigh(int(0.25 * SR), k + style * 100)
            g = 0.034 if k % 2 else 0.018
            place(L, s, t0 + k * BEAT / 2, g * 1.2); place(R, s, t0 + k * BEAT / 2, g)
    return t

def reverb(x, seed, secs=2.4):
    rng = np.random.default_rng(seed)
    n = int(secs * SR)
    ir = rng.normal(0, 1, n) * np.exp(-np.arange(n) / SR / (secs / 6.5))
    sos = butter(2, 6000, fs=SR, output='sos')
    ir = sosfilt(sos, ir)
    ir /= np.sqrt(np.sum(ir ** 2))
    return fftconvolve(x, ir)[:len(x)]

def main(path):
    verse_len = sum(b for _, b in MEL) * BEAT
    total = 3 * verse_len + 3.5
    L = np.zeros(int(total * SR) + SR * 3)
    R = np.zeros_like(L)
    t = 0.4
    for style in (0, 1, 2):
        verse(L, R, t, style)
        t += verse_len
    # ringing final chord
    for f in ('G3', 'B3', 'D4', 'G4', 'B4', 'D5'):
        s = music_box(hz(f), 2.5, 0.35)
        place(L, s, t, 0.8); place(R, s, t + 0.012, 0.8)
    wetL, wetR = reverb(L, 1), reverb(R, 2)
    outL = L * 0.75 + wetL * 0.55
    outR = R * 0.75 + wetR * 0.55
    n_end = int((t + 3.2) * SR)
    out = np.stack([outL[:n_end], outR[:n_end]], 1)
    fade = int(1.2 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    out /= np.max(np.abs(out)) / 0.89
    pcm = (out * 32767).astype(np.int16)
    import wave
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('seconds', n_end / SR)

if __name__ == '__main__':
    main(os.path.join(os.path.dirname(__file__), 'out', 'carol.wav'))
