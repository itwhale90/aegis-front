"""Run with SynthDive 646085d287668636a51b1bff9b4af6686e0644ad on PYTHONPATH.
https://github.com/zaffre001/synthdive — NumPy 2.3.5. No sampled instruments.
Run node prepare.mjs in godot/alpha2 after regenerating the WAVs.
"""
from pathlib import Path
import numpy as np
from synthdive.engine import synth
from synthdive.audio import RATE, export
from synthdive.instruments import add_room

OUT = Path(__file__).resolve().parents[2] / "art/audio/prologue"


def render(name, duration, room, seed):
    rng = np.random.default_rng(seed)
    mix = np.zeros((round(duration * RATE), 2))

    def layer(t, length, voice, hz, end, gain, pan=0, attack=.002):
        i = round(t * RATE)
        n = min(round(length * RATE), len(mix) - i)
        signal = synth(voice, n, hz, end, attack, rng)
        mix[i:i+n] += signal[:, None] * gain * np.sqrt([1-pan, 1+pan])

    if name in ("boots", "salute"):
        # Several ranks arrive slightly apart, with a common low heel strike.
        for j in range(5 if name == "boots" else 1):
            t = j * .54
            amp = .48 + .13*j if name == "boots" else 1
            for _ in range(12 if name == "boots" else 36):
                at = t + rng.uniform(0, .086)
                side = rng.uniform(-.9, .9)
                layer(at, .26, "noise", rng.uniform(240, 630), 180, amp*.22, side)
                layer(at+.024, .094, "noise", 3700, 2100, amp*.09, side)
            layer(t+.121, .13, "noise", 1250, 820, amp*.13, (-1)**j*.35, .03)
            layer(t+.023, .22, "bass", 118, 53, amp*.58)
            if name == "salute":
                layer(.13, .48, "noise", 525, 380, .52, .35)
                layer(.042, .88, "kick", 60, 40, 1.1)
                layer(.06, .74, "noise", 190, 90, .82)
    elif name == "column":
        for j in range(5):
            t = j*.94
            side = .24 if j%2 else -.24
            layer(t, .72, "kick", 65, 42, .86)
            layer(t, .62, "noise", 180, 70, .82, side)
            layer(t+.03, .15, "noise", 3400, 800, .31, side)
            layer(t+.07, .21, "bell", 386, 251, .16, side)
            layer(t+.11, .51, "bass", 93, 48, .42)
            # Two more distant walkers, deliberately out of step.
            for delta in (.21, .56):
                if t+delta < duration-.08:
                    layer(t+delta, .34, "noise", 230, 140, .36, -side*2)
                    layer(t+delta, .27, "bass", 84, 47, .23, -side)
            if j < 4:
                layer(t+.32, .61, "noise", 1420, 820, .23, -side, .26)
                layer(t+.35, .53, "triangle", 173, 340, .087, -side, .23)
                layer(t+.48, .37, "noise", 260, 90, .43, -side)
    elif name == "cinders":
        for j in range(9):
            layer(j*.44, 1.5, "noise", 175, 90, .34, (-1)**j*.54, .29)
        for _ in range(31):
            layer(rng.uniform(.05, 3.9), rng.uniform(.03,.1), "noise",
                  5200, 2200, rng.uniform(.008,.051), rng.uniform(-.95,.95))
    elif name == "tune":
        layer(0, .57, "noise", 10500, 1400, .52)
        layer(.055, .34, "sine", 1240, 430, .061, attack=.038)
        layer(.21, .24, "noise", 3900, 820, .42)
    elif name == "switch":
        for t, hz in [(0, 1520), (.044, 710)]:
            layer(t, .06, "noise", 6800, 3500, .38)
            layer(t, .064, "bell", hz, hz*.68, .42)
            layer(t, .105, "bass", 290, 123, .28)
    else:
        raise ValueError(name)

    add_room(mix, room, False, decay=.28 if name=="switch" else 1.07)
    mix[-1440:] *= np.linspace(1, 0, 1440)[:, None]
    stats = export(mix, OUT / (name+".wav"), -2.5)
    assert stats["boundary_delta"] < .001
    print(name, stats["seconds"], stats["peak_dbfs"], stats["rms_dbfs"])


if __name__ == "__main__":
    for args in [("boots", 2.7, .32, 71), ("salute", 1.5, .56, 72),
                 ("column", 4.2, .24, 73), ("cinders", 4.2, .22, 74),
                 ("tune", .64, .03, 75), ("switch", .23, .075, 76)]:
        render(*args)
