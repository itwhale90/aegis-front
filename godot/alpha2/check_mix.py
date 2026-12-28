"""Offline Studio comparison at fixed cue offsets. Run after rendering."""
import json
import wave
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[2]
items = json.loads((root / "art/audio/catalog.json").read_text(encoding="utf8"))["items"]
rate = 48000


def load(item, source):
    with wave.open(str(root / item[source][1:]), "rb") as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (rate, 2, 2)
        data = np.frombuffer(f.readframes(f.getnframes()), "<i2").reshape(-1, 2) / 32768.
    assert .001 < abs(data).max() < 1
    if item["kind"] == "bgm":
        assert abs(data[0] - data[-1]).max() < .01
    return data * 10**((item["base"] + (item["db"] if source == "src" else 0))/20)


peaks = []
for song in (i for i in items if i["kind"] == "bgm"):
    loop = load(song, "src")
    for offset in [0, 8]:
        bed = loop[offset*rate:(offset+7)*rate]
        for cue in (i for i in items if i["kind"] == "sfx"):
            for version in ["original", "src"]:
                if not cue[version]:
                    continue
                sound = load(cue, version)
                start = int(1.5*rate)
                mix = bed.copy()
                mix[start:start+len(sound)] += sound
                peaks.append((float(20*np.log10(abs(mix).max())), song["id"], offset, cue["id"], version))
print(len(peaks), "combinations, max dBFS:", max(peaks))
assert max(peaks)[0] < 0, "Peak overload before limiting"
