"""Original looping cues for Alpha 2. Same SynthDive environment as render_prologue.py."""
from pathlib import Path
import numpy as np
from synthdive.engine import synth
from synthdive.audio import export, RATE
from synthdive.instruments import add_room

OUT = Path(__file__).resolve().parents[2] / "art/audio/prologue"


def score(name, bpm, harmony, phrase):
    imperial = name == "empire"
    rng = np.random.default_rng(614 if imperial else 615)
    beat = round(RATE * 60 / bpm)
    frames = beat * 32
    mix = np.zeros((frames, 2))

    def play(start, length, voice, pitch, gain, pan=0., attack=.028, bend=1.):
        freq = 440 * 2**((pitch - 69) / 12)
        n = round(length * beat)
        signal = synth(voice, n, freq, freq*bend, attack, rng)
        signal *= np.minimum(1., np.arange(n, 0, -1)/(n*.23))
        idx = (round(beat * start) + np.arange(n)) % frames
        mix[idx] += gain * signal[:, None] * np.sqrt([1-pan, 1+pan])

    for bar, chord in enumerate(harmony):
        pos = bar * 4
        for j, key in enumerate(chord):
            play(pos-.42+j*.044, 5.12, "pad", key, .115, (-1)**j*.45, .24)
        if imperial:
            for at, weight in [(0, .21), (1.5, .09), (2, .16), (3.75, .053)]:
                play(pos+at, .77, "bass", chord[0], weight, attack=.058)
            play(pos, .96, "noise", 50, .12)
            play(pos+2, .55, "noise", 62, .07, -.26)
            if bar in (3, 7):
                play(pos+2.6, 1.76, "noise", 85, .115, .18, .69)
        else:
            for j, degree in enumerate([0, 2, 1, 3, 2]):
                play(pos+[0, .75, 1.5, 2.5, 3.5][j], 1.92, "pluck",
                     chord[degree]+12, .053 if j else .084, (j-2)*.23, .017)

    for at, key, length in phrase:
        play(at, length, "triangle" if imperial else "sine", key,
             .17, -.09, .17 if imperial else .055)
        play(at+.016, length*1.08, "pad" if imperial else "bell",
             key + (0 if imperial else 12), .065, .25, .04, 1.002)
    add_room(mix, .25 if imperial else .36, True, decay=1.65)
    stats = export(mix, OUT/(name+".wav"), -3)
    assert stats["boundary_delta"] < .01, stats
    print(name, stats)


if __name__ == "__main__":
    score("empire", 96, [
        (38,45,50,53),(38,46,50,55),(34,41,50,53),(33,40,49,55),
        (38,45,50,52),(36,43,48,51),(34,41,48,53),(33,40,49,52)],
        [(1,57,1.5),(2.5,58,.7),(3.25,53,2.7),(7,55,.9),(8,50,2.8),
         (11.5,52,1.4),(13,49,2.4),(16,57,1),(17,62,2.5),(20,60,1.45),
         (21.5,55,1.35),(23,51,1),(24,53,2.5),(27,48,.95),(28,52,2.8)])
    score("roen", 80, [
        (38,45,53,64),(34,41,50,57),(41,48,57,60),(36,43,52,62),
        (43,50,58,65),(41,48,57,62),(34,45,53,60),(33,40,55,62)],
        [(1.5,69,1),(2.5,72,1.5),(4,65,2.1),(6.5,62,.85),(7.5,64,.48),
         (8,65,2.5),(11,69,.95),(12,67,2.75),(16,70,.94),(17,74,1.5),
         (18.5,69,1.3),(20,65,2.7),(23.5,64,.45),(24,60,2),(26,62,1.4),
         (28,64,1.95),(30.5,61,.8)])
