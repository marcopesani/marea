"""Trains the hit model and writes ../weights.json. See README.md in this folder.

python train.py path/to/AVP_Dataset          trains on everybody and writes the weights
python train.py path/to/AVP_Dataset --fold 0 leaves out every 4th person (0 to 3) and tests on them
"""

import argparse
import base64
import csv
import json
import re
from pathlib import Path

import numpy as np
import torch
from scipy.io import wavfile
from scipy.signal import fftconvolve, lfilter, resample_poly
from torch import nn

# These values must match spectrum.ts and model.ts.
RATE, HOP, SIZE, BANDS = 48000, 256, 1024, 40
DILATIONS = (1, 2, 4, 8)
KINDS = {"kd": 0, "sd": 1, "hhc": 2, "hho": 2}

CHANNELS, STEPS, BATCH, FRAMES = 32, 1500, 24, 400
LEAD = 0.1  # silence before the clip: many recordings start on their first hit
CERTAINTY, MIN_GAP = 0.6, 10  # as in hits.ts


def mel_bands():
    mel = lambda hz: 2595 * np.log10(1 + hz / 700)
    edges = 700 * (10 ** (np.linspace(mel(40), mel(16000), BANDS + 2) / 2595) - 1)
    hz = np.arange(SIZE // 2 + 1) * RATE / SIZE
    bands = np.zeros((BANDS, len(hz)))
    for band, (low, middle, high) in enumerate(zip(edges, edges[1:], edges[2:])):
        bands[band] = np.maximum(0, np.minimum((hz - low) / (middle - low), (high - hz) / (high - middle)))
        if not bands[band].any():
            bands[band][round(middle * SIZE / RATE)] = 1
    return bands / bands.sum(1, keepdims=True)


MEL = mel_bands()
HANN = 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(SIZE) / SIZE)


def spectrum(samples):
    samples = samples / (np.sort(np.abs(samples))[int(len(samples) * 0.999)] + 1e-6)
    padded = np.pad(samples, (SIZE // 2, SIZE))
    frames = np.lib.stride_tricks.sliding_window_view(padded, SIZE)[::HOP][: len(samples) // HOP + 1]
    power = np.abs(np.fft.rfft(frames * HANN, axis=1)) ** 2 / (HANN**2).sum()
    return np.log10(power @ MEL.T + 1e-5).astype("f4")


def read_clips(folder):
    for path in sorted(Path(folder).glob("*/*/*.csv")):
        with open(path, errors="ignore") as file:
            rows = [(float(row[0]), KINDS[row[1].strip()]) for row in csv.reader(file) if row[1].strip() in KINDS]
        rate, samples = wavfile.read(path.with_suffix(".wav"))
        samples = resample_poly(samples / 32768, RATE // 300, rate // 300)
        yield {
            "person": int(re.match(r"P(\d+)", path.name)[1]),
            "is_beat": "Improvisation" in path.name,
            "samples": np.pad(samples, (int(LEAD * RATE), 0)),
            "hits": [(time + LEAD, kind) for time, kind in rows],
        }


def versions(samples, rng):
    """The clip as it is, and three times with another microphone, room, noise and voice height."""
    yield samples, 1.0
    for i in range(3):
        speed = 1.0 if i == 0 else rng.uniform(0.82, 1.2)
        other = np.interp(np.arange(0, len(samples) - 1, speed), np.arange(len(samples)), samples)
        other = lfilter([1, -rng.uniform(-0.6, 0.6)], [1], other)
        if rng.random() < 0.7:
            length = int(RATE * rng.uniform(0.05, 0.3))
            room = rng.normal(size=length) * np.exp(-5 * np.arange(length) / length) * rng.uniform(0.01, 0.06)
            room[0] = 1
            other = fftconvolve(other, room)[: len(other)]
        noise = np.abs(samples).max() * 10 ** rng.uniform(-4, -2.2)
        yield other + rng.normal(size=len(other)) * noise, speed


def target(hits, speed, frames):
    y = np.zeros((frames, 3), "f4")
    for time, kind in hits:
        at = round(time / speed * RATE / HOP)
        for frame, value in ((at - 2, 0.25), (at - 1, 0.6), (at, 1), (at + 1, 0.6), (at + 2, 0.25)):
            if 0 <= frame < frames:
                y[frame, kind] = max(y[frame, kind], value)
    return y


class Model(nn.Module):
    def __init__(self):
        super().__init__()
        self.input = nn.Conv1d(BANDS * 2, CHANNELS, 1)
        self.hidden = nn.ModuleList(
            nn.Conv1d(CHANNELS, CHANNELS, 5, padding=2 * dilation, dilation=dilation) for dilation in DILATIONS
        )
        self.output = nn.Conv1d(CHANNELS, 3, 1)
        self.drop = nn.Dropout(0.15)

    def forward(self, x):
        x = (x + 2.5) / 1.5
        change = torch.zeros_like(x)
        change[:, :, 2:] = (x[:, :, 2:] - x[:, :, :-2]) * 2
        h = torch.relu(self.input(torch.cat([x, change], 1)))
        for layer in self.hidden:
            h = h + torch.relu(layer(self.drop(h)))
        return self.output(h)


def train(clips, rng):
    examples = [
        (spectrum(samples), clip["hits"], speed, (4 if clip["is_beat"] else 1) * len(clip["hits"]))
        for clip in clips
        for samples, speed in versions(clip["samples"], rng)
    ]
    inputs = [x for x, *_ in examples]
    targets = [target(hits, speed, len(x)) for x, hits, speed, _ in examples]
    chance = np.array([weight for *_, weight in examples], float)
    chance /= chance.sum()

    model = Model()
    optimizer = torch.optim.AdamW(model.parameters(), weight_decay=0.01)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimizer, 4e-3, total_steps=STEPS)
    for _ in range(STEPS):
        xs, ys = [], []
        for i in rng.choice(len(inputs), BATCH, p=chance):
            start = rng.integers(0, max(1, len(inputs[i]) - FRAMES))
            x = inputs[i][start : start + FRAMES] + rng.uniform(-0.5, 0.3)
            missing = ((0, FRAMES - len(x)), (0, 0))
            xs.append(np.pad(np.maximum(x, -5), missing, constant_values=-5))
            ys.append(np.pad(targets[i][start : start + FRAMES], missing))
        x = torch.tensor(np.stack(xs), dtype=torch.float32).transpose(1, 2)
        y = torch.tensor(np.stack(ys)).transpose(1, 2)
        loss = nn.functional.binary_cross_entropy_with_logits(model(x), y, pos_weight=torch.tensor(3.0))
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        schedule.step()
    return model.eval()


def find_hits(model, samples):
    with torch.no_grad():
        p = torch.sigmoid(model(torch.tensor(spectrum(samples)).T[None]))[0].T.numpy()
    some = 1 - np.prod(1 - p, 1)
    hits = []
    for t, value in enumerate(some):
        is_peak = value >= CERTAINTY and value == some[max(0, t - 4) : t + 5].max()
        if is_peak and (not hits or t - hits[-1][0] >= MIN_GAP):
            hits.append((t, p[max(0, t - 1) : t + 2].sum(0).argmax()))
    return [(t * HOP / RATE, kind) for t, kind in hits]


def test(model, clips):
    real = found = right = named = 0
    for clip in clips:
        hits = find_hits(model, clip["samples"])
        real += len(clip["hits"])
        found += len(hits)
        for time, kind in clip["hits"]:
            near = [hit for hit in hits if abs(hit[0] - time) <= 0.05]
            if near:
                hit = min(near, key=lambda hit: abs(hit[0] - time))
                hits.remove(hit)
                right += 1
                named += hit[1] == kind
    print(f"{real} real hits, {found} found, {right} right, {named} of them with the right name")


def pack(values):
    values = values.detach().numpy()
    scale = float(np.abs(values).max() / 127)
    data = np.round(values / scale).astype("i1").tobytes()
    return {"scale": scale, "data": base64.b64encode(data).decode()}


def save(model, path):
    layer = lambda conv: {"weight": pack(conv.weight), "bias": pack(conv.bias)}
    weights = {
        "input": layer(model.input),
        "hidden": [layer(conv) for conv in model.hidden],
        "output": layer(model.output),
    }
    path.write_text(json.dumps(weights) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset")
    parser.add_argument("--fold", type=int, choices=range(4))
    args = parser.parse_args()
    torch.manual_seed(0)
    rng = np.random.default_rng(0)
    clips = list(read_clips(args.dataset))
    if args.fold is None:
        save(train(clips, rng), Path(__file__).parent.parent / "weights.json")
    else:
        left_out = lambda clip: clip["person"] % 4 == args.fold
        model = train([clip for clip in clips if not left_out(clip)], rng)
        test(model, [clip for clip in clips if left_out(clip) and clip["is_beat"]])
