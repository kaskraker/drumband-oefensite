"""Bouwt audio/drums.wav (+ audio/drums.json) uit CC0-opnames van de
Versilian Community Sample Library (VCSL, github.com/sgossner/VCSL).
Gebruik: python3 tools/samples.py /pad/naar/VCSL
"""
import json, subprocess, sys, numpy as np
SR = 32000
ROOT = sys.argv[1].rstrip('/') + '/'
BASE = ROOT + 'Membranophones/Struck Membranophones/'
IDIO = '../../Idiophones/Struck Idiophones/'   # relatief t.o.v. BASE
SN = 'Legacy Snares/drum3_marching/snare3_'
S1 = 'Snare Drum, Modern 1/Snare2_HitSN_'                     # moderne snaredrum mét snaren: voller, langere naklank
RO = 'Snare Drum, Rope Tension/Low/RopeSnare_low_ns_Main_'      # zonder snaren: tenor/veldtrommel
BD = 'Bass Drum 1/BDrumNew_hit_'
# naam: (bestand, lengte in s, instrument). Per instrument een gezamenlijke versterking,
# zodat zachte lagen hun natuurlijke niveau houden en hun ruis niet opgeblazen wordt.
LIST = {
    'snare2a': (S1 + 'v6_rr1_Mid.wav', .6, 'snare'),
    'snare3a': (S1 + 'v7_rr1_Mid.wav', .65, 'snare'), 'snare3b': (S1 + 'v7_rr2_Mid.wav', .65, 'snare'),
    'rim':     (SN + 'click_rr1.wav', .22, 'rim'),
    'tenor1a': (RO + 'vl2_rr1.wav', .8, 'tenor'),
    'tenor2a': (RO + 'vl3_rr1.wav', .85, 'tenor'), 'tenor2b': (RO + 'vl3_rr2.wav', .85, 'tenor'),
    # bas: enkel de donkere mf-opnames (v3/v5); de f-opname (v7) heeft te veel galm.
    # Forte = dezelfde slag, luider afgespeeld.
    'bass1a':  (BD + 'v3_rr1_Sum.wav', .75, 'bass'), 'bass2a': (BD + 'v5_rr1_Sum.wav', .75, 'bass'),
    'bass3a':  (BD + 'v5_rr2_Sum.wav', .75, 'bass'),
    # extra slagwerk (Jungle Express)
    'doffe1':  ('Legacy Snares/drum1/snare1_nosnare_mf_rr1.wav', .45, 'doffe'),
    'doffe2':  ('Legacy Snares/drum1/snare1_nosnare_f_rr2.wav', .5, 'doffe'),
    'bongoH1': ('Bongos/BongoH_Hit1_v2_rr1_Mid.wav', .35, 'bongo'), 'bongoH2': ('Bongos/BongoH_Hit1_v3_rr1_Mid.wav', .35, 'bongo'),
    'bongoL1': ('Bongos/BongoL_Hit1_v2_rr1_Mid.wav', .4, 'bongo'), 'bongoL2': ('Bongos/BongoL_Hit1_v3_rr1_Mid.wav', .4, 'bongo'),
    'timH':    ('Legacy Toms/tenor_higher/tenorH_f_rr1.wav', .55, 'tim'),
    'timM':    ('Legacy Toms/tenor_lower/tenor_f_rr1.wav', .6, 'tim'),
    'timL':    ('Tom 2/Stick/TomL_HitS_v3_rr1_Mid.wav', .65, 'tim'),
    'tamb1':   (IDIO + 'Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav', .45, 'tamb'), 'tamb2': (IDIO + 'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav', .5, 'tamb'),
    'bekken1': (IDIO + 'Clash Cymbals 1/cymbal_crash1_short1.wav', .7, 'bekken'),
    'bekken2': (IDIO + 'Clash Cymbals 1/cymbal_crash1_mf1.wav', 1.4, 'bekken'),
}

# bas: dieper (+6 dB rond 100 Hz) en minder hol (-5 dB rond 500 Hz)
# snare: wat meer body (~200 Hz) en meer snarenglans (~5 kHz)
EQ = {'snare': 'highpass=f=80,equalizer=f=200:t=q:w=1:g=3,equalizer=f=5000:t=q:w=1:g=2',
      'bass': 'highpass=f=30,bass=g=6:f=100:w=0.8,equalizer=f=500:t=q:w=1:g=-5'}

def load(path, group=''):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR),
                          '-af', EQ.get(group, 'highpass=f=35'), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def shape(x, length, floor=-46):
    on = int(np.argmax(np.abs(x) > np.abs(x).max() * .05))      # begin van de aanslag
    x = x[max(0, on - int(SR * .002)):][:int(SR * length)].copy()
    # ruispoort: zodra de omhullende onder -46 dB t.o.v. de piek zakt, zacht uitdoven
    env = np.convolve(np.abs(x), np.ones(int(SR * .01)) / int(SR * .01), 'same')
    below = np.where(env < np.abs(x).max() * 10 ** (floor / 20))[0]
    below = below[below > int(SR * .03)]
    if len(below): x = x[:below[0]]
    n = len(x); fade = max(int(n * .35), int(SR * .02))
    x[-fade:] *= np.linspace(1, 0, fade) ** 2
    return x

def bass(x):
    # naklank dempen (strakker, minder galm) en een korte lage stoot eronder (krachtiger)
    t = np.arange(len(x)) / SR
    x = x * np.where(t < .06, 1, np.exp(-(t - .06) / .22))
    f = 48 + 22 * np.exp(-t / .04)                               # 70 -> 48 Hz
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .18) * np.minimum(1, t / .003)
    return (x / np.abs(x).max() + .55 * sub).astype(np.float32)

raw = {}
for k, (f, L, g) in LIST.items():
    x = load(BASE + f, g)
    if g == 'bass':
        on = int(np.argmax(np.abs(x) > np.abs(x).max() * .05)); lvl = np.abs(x).max()
        x = bass(x[max(0, on - int(SR * .002)):][:int(SR * L)].copy()) * lvl
    raw[k] = shape(x, L, -60 if g == 'snare' else -46)   # snare: de snarenruis laten uitrinkelen
peak = {}
for k, (f, L, g) in LIST.items(): peak[g] = max(peak.get(g, 0), np.abs(raw[k]).max())
out, meta, pos = [], {}, 0
gap = np.zeros(int(SR * .05), np.float32)
for k, (f, L, g) in LIST.items():
    x = raw[k] * (.89 / peak[g])
    meta[k] = [round(pos / SR, 5), round(len(x) / SR, 5)]
    print(k, 'piek %.1f dB' % (20 * np.log10(np.abs(x).max())))
    out += [x, gap]; pos += len(x) + len(gap)
pcm = (np.concatenate(out) * 32767).astype('<i2')
import wave
with wave.open('audio/drums.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
json.dump(meta, open('audio/drums.json', 'w'), separators=(',', ':'))
print(len(pcm) / SR, 's', meta)
