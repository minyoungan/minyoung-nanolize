import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly, butter, lfilter
from script import SCENES
SR, FPS, TAU = 48000, 30, 2*np.pi
k = Kokoro('models/kokoro-v1.0.onnx', 'models/voices-v1.0.bin')
SAY = {'S.E.A.': 'S E A', 'Seta su': 'Setta sue', 'Evrima': 'Ev-reema'}
def speak(s):
    for a, b in SAY.items(): s = s.replace(a, b)
    x, r = k.create(s, voice='af_heart', speed=1.0, lang='en-us'); return resample_poly(x, SR, r)
voice = [speak(s[3]) for s in SCENES]
durs = [np.ceil((len(v)/SR + (2.2 if i in (0, len(SCENES)-1) else 1.4))*FPS)/FPS for i, v in enumerate(voice)]
starts = np.cumsum([0]+durs)
json.dump({'start': list(starts), 'speech': [len(v)/SR for v in voice]}, open('build/timing.json', 'w'))
N = int(round(starts[-1]*SR)); t = np.arange(N)/SR; rng = np.random.default_rng(7)
vo = np.zeros(N)
for v, s in zip(voice, starts):
    i = int((s+.6)*SR); vo[i:i+len(v)] += v
music = np.zeros(N)
CHORDS = [(50, 57, 61, 66), (47, 54, 59, 62), (43, 55, 59, 66), (45, 52, 57, 64)]
for n in range(int(N/SR//8)+1):
    i = n*8*SR; m = min(N-i, 10*SR)
    if m <= 0: break
    u = np.arange(m)/SR; env = np.minimum(1, u/2.5)*np.clip((10-u)/2.5, 0, 1)
    for note in CHORDS[n % 4]:
        f = 440*2**((note-69)/12)
        music[i:i+m] += env*(np.sin(TAU*f*u)+.35*np.sin(TAU*f*1.003*u)+.12*np.sin(TAU*2*f*u))
sea = lfilter(*butter(2, 700/(SR/2)), rng.standard_normal(N))*(.55+.45*np.sin(TAU*t/7.3))
duck = 1-.55*np.clip(np.convolve(np.abs(vo) > .01, np.ones(SR//2)/(SR//2*.3), 'same'), 0, 1)
bed = (music*.016 + sea*.05)*duck*np.clip(t/2, 0, 1)*np.clip((t[-1]-t)/3, 0, 1)
mix = vo/np.abs(vo).max()*.8 + bed
assert np.isfinite(mix).all() and np.abs(mix).max() > .1
sf.write('build/audio.wav', mix/max(1, np.abs(mix).max()/.95), SR, subtype='PCM_16')
def stamp(s): return '%02d:%02d:%02d,%03d' % (s//3600, s//60 % 60, s % 60, s*1000 % 1000)
import re
with open('out/ritz-carlton-yacht-guide.srt', 'w') as f:
    n = 0
    for s, v, sc in zip(starts, voice, SCENES):
        parts = re.split(r'(?<=[.?!]) (?=[A-Z])', sc[3].replace('S.E.A.', 'S.E.A\x00'))
        a = s+.6; total = sum(map(len, parts))
        for p in parts:
            b = a+len(v)/SR*len(p)/total; n += 1
            f.write(f"{n}\n{stamp(a)} --> {stamp(b)}\n{p.replace(chr(0), '.')}\n\n"); a = b
print('duration', starts[-1])
