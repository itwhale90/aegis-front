"""Steel Frontier. Original synthetic instruments, no recordings. See furnace/source.md."""
from pathlib import Path
import json
import numpy as np
import soundfile as sf
from synthdive.engine import synth
from synthdive.audio import RATE as SR

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "art/audio/furnace"
MASTER = ROOT / "test-output/furnace"
MASTER.mkdir(parents=True, exist_ok=True)
# Root and three upper voices. Fourth phrase answers in the relative major.
CHORDS = dict(d=(38,53,57,64), b=(34,50,57,65), f=(41,48,57,60),
              c=(36,52,55,62), g=(31,50,58,65), a=(33,49,55,64),
              s=(33,50,55,64), e=(40,52,58,67))
SCORES = {
    'A': (112, '백익의 행군', 'dbgc dbsa fbcd gbsa bcfg dbca dbfc gbsa'),
    'B': (124, '압연선', 'ddbd dgsa ddbb egsa gbdd cbsa dgbd ebaa'),
    'C': (104, '재 아래의 신호', 'dbfc gbds bcfg fdsa dbfc gbsd fcbg dbsa'),
    'D': (120, '강철의 경계', 'ddbc dbsa dbfc gbsa bcfg dbca dbfc gbsa')
}
# Four-bar melodic cells, timed in quarter notes.
CALL = [(0,69,1.35),(1.5,72,.5),(2,65,2.4),(5,62,.75),(6,65,1.6),
        (8,69,2.7),(11,67,.48),(11.5,65,.4),(12,64,2.7)]
REPLY = [(.5,62,.5),(1,65,1.7),(3,69,.8),(4,70,2.3),(6.5,69,.7),
         (7.5,65,1.45),(9,64,1),(10.5,62,1.2),(12,61,2.8)]
MARCH = [(0,57,.66),(.75,58,.22),(1,53,1.15),(3,50,.55),(4,57,1.7),
         (6,58,.55),(7,53,.65),(8,55,1.8),(10,50,.9),(12,52,2),(15,49,.7)]


def render(name):
    layer = name in ('offense','danger')
    sting = not layer and name not in SCORES
    bpm,title,progression = SCORES.get(name,SCORES['D'])
    beat = SR*60/bpm
    frames = round(beat*(10 if sting else 128))
    rng = np.random.default_rng(810+sum(map(ord,name)))
    mix = np.zeros((frames,2))

    def play(at, key, duration, amp, tone, pan=0, attack=.006):
        n = round(beat*duration)
        freq = 440*2**((key-69)/12)
        t = np.arange(n)/SR
        if tone in ('horn','bow'):
            # Detuned pairs with a breathing harmonic envelope and delayed vibrato.
            horn = tone == 'horn'
            phase = 2*np.pi*freq*t + .19*np.sin(31*t)*np.minimum(1,t*3)
            wave = synth('triangle',n,freq,freq,.028,rng)*.35
            for j in range(1,10):
                weight = (.85**j if horn else .89**j)/j**.65
                wave += weight*(np.sin(j*phase)+.55*np.sin(j*phase*1.004))*(
                    1-np.exp(-t*(36 if horn else 21)/j**.47))
        else:
            wave = synth('bass' if tone=='drive' else tone,n,freq,freq,attack,rng)
            if tone=='drive':
                wave = np.tanh(wave*2.35+.14*np.sin(6*np.pi*freq*t))*np.exp(-t*2)
        wave *= np.minimum(1,np.arange(n,0,-1)/min(.16*SR,n*.27))
        sig = amp*wave[:,None]*np.sqrt([1-pan,1+pan])
        i = round(at*beat)%frames
        used = min(frames-i,n)
        mix[i:i+used] += sig[:used]
        if used<n and not sting:
            mix[:n-used] += sig[used:]

    if sting:
        notes = {'sortie':[50,57,60,62], 'victory':[57,60,65,69,74],
                 'defeat':[57,58,53,49,50]}[name]
        for j,key in enumerate(notes):
            play(j*.64,key,.74 if j<len(notes)-1 else 4,.32,'horn',-.14)
            play(j*.64,key+12,2,.15,'bell',.35)
        play(0,41,1,.34,'kick')
        for k in {'sortie':[38,45,53],'victory':[38,54,57],'defeat':[38,41,52]}[name]:
            play(.64*(len(notes)-1),k,6,.38,'pad')
    else:
        for bar,ch in enumerate(progression.replace(' ','')):
            p = 4*bar
            section,j = divmod(bar,4)
            root,*high = CHORDS[ch]
            dense = section in (2,3,6)
            rest = section==4 or bar==31
            if layer:
                if name=='danger':
                    for k in range(4):
                        play(p+k,root+12,.57,.20 if k%2 else .32,'drive')
                    play(p,high[1],4.25,.19,'bow',.35)
                    if j==3:
                        play(p+2,81,2,.14,'noise')
                else:
                    for k in (0,1.5,2.5,3):
                        play(p+k,high[int(k)%3],.48,.26,'horn',-.28)
                    play(p+2,55,.68,.31,'snare',.12,.002)
                    play(p,38,.94,.42,'kick')
                continue
            for i,key in enumerate(high):
                play(p+i*.025,key,4.42,.16 if name!='B' else .09,'pad',(-1)**i*.58,.11)
            hits = {'A':[0,2,3.5], 'B':[0,.75,1.5,2.5,3,3.75],
                    'C':[0,1.5,3], 'D':[0,.75,1.5,2,3.5]}[name]
            for k in ([0,2.5] if rest else hits):
                play(p+k,root+(12 if k==3.5 else 0),.74 if k else 1.12,
                     .28 if k else .42,'drive' if name=='B' else 'bass')
            if not rest:
                for k in ([0,1.5,2.75] if dense else [0,2]):
                    play(p+k,38,.91,.58 if name!='C' else .37,'kick',0,.002)
                for k in ([1,3] if name in 'AB' else [2]):
                    play(p+k,58,.66,.24 if name!='C' else .13,'snare',-.1,.002)
                    play(p+k,44,.51,.24,'noise',.12)
                for k in range(8):
                    play(p+k/2,70,.31,.09 if k%2 else .045,'hat',.42,.001)
                if j==3:
                    for k in range(3):
                        play(p+3.25+k*.25,54,.38,.09+.05*k,'snare',-.3,.002)
            if name in 'AD' and dense:
                # A second string desk moves against the brass, leaving the downbeat open.
                for k,index in enumerate([2,1,0,1]):
                    play(p+.36+k,high[index]+12,1.16,.07,'bow',.57)
            if name in 'AD' and not rest:
                for k,index in enumerate([0,1,0,2,1,0,1,2]):
                    play(p+k*.5,high[index]-(12 if k%2==0 else 0),.39,
                         .15 if k in (0,3,6) else .085,'bow',-.46)
            if name in 'CD' or rest:
                for k,index in enumerate([1,2,0,1,2]):
                    play(p+[0,.75,1.5,2.5,3.5][k],high[index]+12,1.34,
                         .22 if name=='C' else .098,'pluck',(k-2)*.32)
            if name=='B':
                for k in [0,1.5,3]:
                    play(p+k,root+24,.72,.21,'bell',.45)
                    play(p+k,81,.38,.13,'noise',-.4)
            if j==0:
                cell = {'A':[CALL,REPLY,None,REPLY,None,MARCH,CALL,REPLY],
                        'B':[MARCH,None,MARCH,None,None,REPLY,MARCH,None],
                        'C':[None,None,CALL,REPLY,None,None,CALL,None],
                        'D':[MARCH,None,CALL,REPLY,None,MARCH,CALL,REPLY]}[name][section]
                for at,key,length in cell or []:
                    play(p+at,key,length,.29,'horn' if name!='C' else 'pad',-.1)
                    play(p+at+.03,key+(12 if name=='C' else -12),length*1.08,.14,
                         'bell' if name=='C' else 'bow',.31)
                if section in (1,5,7):
                    play(p+14,84,2,.12,'noise',.25,.75)
    for delay,gain in [(.047,.14),(.093,.092),(60/bpm*.75,.11),(.64,.052)]:
        offset = round(SR*delay)
        echo = np.roll(mix[:,::-1],offset,axis=0)
        if sting:
            echo[:offset]=0
        mix += echo*gain
    if sting:
        mix[-SR:] *= np.linspace(1,0,SR)[:,None]
    target = -24 if layer else -18 if sting else -19
    mix = .79*np.tanh(mix*10**(target/20)/(.79*np.sqrt(np.mean(mix**2))))
    sf.write(MASTER/(name+'.wav'),mix,SR,subtype='PCM_24')
    path = OUT/(name+'.ogg')
    sf.write(path,mix,SR,subtype='VORBIS',compression_level=.5)
    x,sr = sf.read(path)
    delta = abs(x[0]-x[-1]).max()
    assert sr==48000 and x.shape==(frames,2) and abs(x).max()<.97 and delta<.025
    stats = dict(id=name,seconds=frames/SR,bytes=path.stat().st_size,
                 peak=round(float(abs(x).max()),4),boundary_delta=round(float(delta),5),
                 rms_db=round(float(10*np.log10(np.mean(x*x))),2))
    if name in SCORES:
        stats.update(title=title,bpm=bpm,bars=32)
    print(stats,flush=True)
    return stats


def main():
    data = dict(tracks=[render(k) for k in SCORES],
                extras=[render(k) for k in ('danger','offense','sortie','victory','defeat')])
    (OUT/'catalog.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


if __name__ == '__main__':
    # libvorbis may exceed the Windows main thread's default stack.
    import threading
    from concurrent.futures import ThreadPoolExecutor
    threading.stack_size(16*1024*1024)
    with ThreadPoolExecutor(max_workers=1) as worker:
        worker.submit(main).result()
