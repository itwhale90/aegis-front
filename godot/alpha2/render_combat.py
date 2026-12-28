"""SynthDive combat one-shots. Build details in art/audio/combat/source.md."""
import hashlib
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
from synthdive.engine import synth
from synthdive.audio import RATE

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'art/audio/combat'
SRC = ROOT / 'art/vfx/eteru-audio'
assert RATE == 48000

# Duration in milliseconds. Eteru layers: source, speed, gain, delay in ms.
CUES = {
    'rifle': (120, ('impact_lightning_2', 1.3, 1, 0), ('block_3', 1.52, .58, 22)),
    'support': (98, ('impact_frost_2', 1.55, 1, 0), ('select_1', 1.4, .5, 14)),
    'shield': (375, ('barrier_ground_1', 1.17, .8, 0), ('block_1', .95, 1, 85)),
    'bash': (285, ('block_2', .79, .8, 0), ('impact_seismic_2', 1.16, .95, 18)),
    'blades': (275, ('wind_slash_2', 1.18, 1, 0), ('incant_break_1', 1.38, .55, 53)),
    'beam': (485, ('sonic_boom_1', 1.06, 1, 0), ('lightning_arc_1', .86, .66, 20)),
    'charged': (350, ('enhance_buff_1', 1.16, 1, 0), ('blink_teleport_2', 1.05, .81, 76)),
    'cannon': (545, ('impact_seismic_1', .82, 1, 0), ('sonic_boom_1', .94, .8, 15)),
    'missile': (180, ('fire_2', 1.17, 1, 0), ('wind_slash_3', 1.62, .74, 20)),
    'sniper': (440, ('impact_lightning_1', 1.23, 1, 0), ('thunder_strike_1', 1.31, .62, 30)),
    'hit': (151, ('block_3', 1.12, 1, 0), ('impact_staff_2', 1.4, .53, 7)),
    'pierce': (237, ('impact_frost_1', 1.2, 1, 0), ('incant_break_2', 1.25, .69, 34)),
    'block': (293, ('block_1', .8, 1, 0), ('barrier_ground_1', 1.34, .59, 16)),
    'blast': (810, ('crater_1', .87, 1, 0), ('impact_fire_2', .82, .85, 118)),
    'boost': (400, ('wind_slash_1', .9, 1, 0), ('fire_1', 1.1, .65, 33)),
    'brake': (315, ('impact_staff_3', .84, .63, 0), ('frost_1', .86, .84, 14)),
    'detonate': (365, ('impact_fire_1', 1.17, 1, 0), ('impact_seismic_2', 1.31, .67, 19)),
}

# Decode offline, no network or system browser. One Playwright Chromium per batch.
DECODER = """
const fs=require('node:fs');
(async()=>{
 const b=await require('playwright').chromium.launch();
 try {
  const p=await b.newPage();
  for (const name of process.argv.slice(1)){
   const encoded=await p.evaluate(async src=>{
    const ctx=new OfflineAudioContext(1,1,48000);
    const clip=await ctx.decodeAudioData(Uint8Array.from(atob(src),c=>c.charCodeAt(0)).buffer);
    const mono=new Float32Array(clip.length);
    for(let i=0;i<clip.numberOfChannels;i++){
     const ch=clip.getChannelData(i);
     for(let j=0;j<ch.length;j++)mono[j]+=ch[j]/clip.numberOfChannels;
    }
    let str='',bytes=new Uint8Array(mono.buffer);
    for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(str);
   }, fs.readFileSync(name).toString('base64'));
   const bytes=Buffer.from(encoded,'base64'),n=Buffer.alloc(4);
   n.writeUInt32LE(bytes.length);
   process.stdout.write(n);process.stdout.write(bytes);
  }
 }finally{await b.close()}
})()
"""


def decode():
    files = json.loads((SRC / 'source.json').read_text(encoding='utf8'))['files']
    paths = [SRC / row['file'] for row in files]
    for path, row in zip(paths, files):
        assert hashlib.sha256(path.read_bytes()).hexdigest() == row['sha256'], path
    data = subprocess.check_output(['node', '-e', DECODER, *paths], cwd=ROOT)
    pos, bank = 0, {}
    for path in paths:
        size = int.from_bytes(data[pos:pos+4], 'little')
        pos += 4
        x = np.frombuffer(data, '<f4', size // 4, pos).astype(float)
        assert len(x) and np.max(abs(x)) > .001, path
        pos += size
        bank[path.stem] = x
    return bank


def rms(y):
    return np.sqrt(np.mean(y*y))


def steady(x):
    return x / np.percentile(abs(x), 99.7)


def sample_mix(name, bank):
    length, *layers = CUES[name]
    y = np.zeros(length*48)
    for key, speed, gain, delay in layers:
        x = bank[key]
        # Keep the leading edge of the first strong transient.
        window = np.max(abs(x[:len(x)//240*240].reshape(-1, 240)), axis=1)
        hot = np.flatnonzero(window >= .33*window.max())[0]
        x = x[max(0, hot*240-96):]
        target = y[delay*48:]
        clip = np.interp(np.arange(len(target))*speed, np.arange(len(x)), x, right=0)
        clip[:48] *= np.linspace(0, 1, 48)
        target += gain*steady(clip)
    if name == 'charged':
        y *= np.linspace(.02, 1, len(y))**1.5
    return y


def mechanism(name, seed):
    rng = np.random.default_rng(seed)
    y = np.zeros(CUES[name][0]*48)

    def layer(ms, dur, voice, start, end, gain, attack=.4):
        target = y[ms*48:(ms+dur)*48]
        target += synth(voice, len(target), start, end, attack/1000, rng)*gain

    def metal(at, hz, gain, length):
        layer(at, 34, 'noise', 8100, 3100, gain)
        for ratio, a in [(1, .37), (1.61, .23), (2.83, .13)]:
            layer(at, length, 'bell', hz*ratio, hz*ratio*.94, gain*a)

    if name in ('rifle', 'support', 'sniper', 'cannon'):
        hz = dict(rifle=353, support=491, sniper=728, cannon=206)[name]
        metal(0, hz*1.43, .54, 68)
        layer(1, 62, 'noise', 5600, 2200, 1)
        layer(2, 140, 'bass', hz, 91, .72)
        layer(3, 185, 'noise', 960, 210, .91)
        metal(46 if name != 'support' else 27, hz*2.1, .37, 84)
        if name == 'cannon':
            layer(6, 510, 'kick', 75, 35, 1)
            layer(16, 506, 'noise', 385, 180, 1.2)
            metal(128, 369, .34, 190)
        if name == 'sniper':
            layer(0, 110, 'triangle', 3650, 2200, .16)
            layer(34, 389, 'noise', 1340, 260, .63)
            metal(214, 1234, .28, 100)
    elif name in ('bash', 'hit', 'pierce', 'block', 'shield'):
        hz = dict(bash=264, hit=558, pierce=1626, block=392, shield=780)[name]
        metal(0, hz, .98, 176)
        layer(1, 140, 'bass', hz*.62, 82, .54)
        if name == 'shield':
            layer(10, 345, 'triangle', 337, 417, .07, 98)
            layer(8, 174, 'noise', 1700, 680, .78, 32)
            layer(89, 240, 'bass', 225, 94, .64)
            metal(153, 602, .63, 170)
            metal(89, 421, .94, 148)
        if name == 'block':
            layer(4, 228, 'sine', 1478, 1330, .12)
            layer(8, 178, 'noise', 2150, 430, .92)
            metal(28, 369, .53, 240)
        if name == 'bash':
            layer(0, 270, 'noise', 420, 210, 1)
            layer(4, 245, 'kick', 58, 32, .68)
        if name == 'pierce':
            layer(5, 208, 'noise', 6600, 2000, .45)
            for i in range(4):
                metal(44+i*32, 654+i*321, .48/(1+i*.4), 80)
    elif name in ('beam', 'charged', 'blades'):
        charge = name == 'charged'
        for k in [1, 1.027, 2.02]:
            layer(0, 490, 'triangle', (411 if charge else 895)*k,
                  (840 if charge else 136)*k, .16/k, 160 if charge else 1)
        layer(0, 440, 'noise', 4800, 240, .65, 140 if charge else 6)
        if name == 'blades':
            metal(51, 1768, .54, 193)
            layer(13, 168, 'noise', 1200, 320, .82, 28)
        if name == 'beam':
            layer(2, 450, 'bass', 264, 72, .82)
            layer(24, 320, 'noise', 880, 320, .94)
    elif name == 'detonate':
        layer(0, 85, 'noise', 4420, 1260, .82)
        layer(0, 256, 'kick', 112, 43, .81)
        layer(5, 338, 'noise', 522, 130, 1.44)
        metal(49, 636, .32, 160)
    elif name == 'blast':
        for t, gain in [(0, .78), (103, 1), (221, .32)]:
            layer(t, 560, 'kick', 62, 36, gain*.9)
            layer(t, 680, 'noise', 328, 100, 1.3*gain)
            layer(t, 258, 'noise', 3250, 1200, .9*gain)
        for t in (161, 243, 349, 408, 529):
            metal(t, rng.uniform(330, 1250), .42*(1-t/650), 175)
    else:
        brake = name == 'brake'
        layer(0, 400, 'noise', 2640 if brake else 730, 350, 1, 8)
        layer(0, 420, 'triangle', 1350 if brake else 118, 628 if brake else 423, .08, 30)
        if name == 'missile':
            metal(0, 1100, .27, 78)
            layer(9, 170, 'noise', 5520, 2200, .69, 33)
        elif brake:
            for t in range(8, 227, 21):
                metal(t, 934+t, .26*(1-t/287), 68)
        else:
            layer(28, 365, 'noise', 4250, 3110, .84, 105)
    return y

def master(x):
    # DC cut, lowpass before mobile decimation, short edge fades.
    x = x - x.mean()
    x = np.tanh(steady(x)*1.07)
    kernel = np.sinc(.44*np.arange(-45, 46))*np.hanning(91)
    x = np.convolve(x, kernel/kernel.sum(), mode='same')[::2]
    x[:18] *= np.linspace(0, 1, 18)
    x[-len(x)//4:] *= np.linspace(1, 0, len(x[-len(x)//4:]))**2
    x *= 10**(-3/20)/np.max(abs(x))
    assert np.isfinite(x).all() and .015 < rms(x) < .5
    return np.rint(x*32767).astype('<i2')


def main():
    bank = decode()
    for i, key in enumerate(CUES):
        a = steady(mechanism(key, 1728+i))
        b = steady(sample_mix(key, bank))
        for variant, raw in [('A', a), ('B', b), ('C', a+.73*b)]:
            x = master(raw)
            dest = OUT / variant / (key+'.wav')
            dest.parent.mkdir(exist_ok=True, parents=True)
            with wave.open(str(dest), 'wb') as f:
                f.setparams((1, 2, 24000, 0, 'NONE', 'NONE'))
                f.writeframes(x.tobytes())
            print(variant, key, len(x)//24, round(20*np.log10(rms(x.astype(float)/32768)), 1),
                  round(np.argmax(abs(x))/24, 1))


if __name__ == '__main__':
    main()
