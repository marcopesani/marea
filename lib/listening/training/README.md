# The hit model

`../weights.json` is a small neural network (23,299 values) that finds kicks, snares and hats in mouth drums. It runs in the browser, in plain TypeScript (`../model.ts`).

## Data

It was trained on the [Amateur Vocal Percussion dataset](https://doi.org/10.5281/zenodo.5036529) by Alejandro Delgado, SKoT McDonald, Ning Xu and Mark Sandler: 28 people who are not beatboxers, with the time and name of every sound. Its licence is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

`../fixtures/beat.wav` is the start of one recording from the same dataset (`P4_Improvisation_Fixed.wav`), converted to 48 kHz with 0.1 seconds of silence added at the start.

## Train it again

```bash
pip install numpy scipy torch
python train.py path/to/AVP_Dataset           # writes ../weights.json
python train.py path/to/AVP_Dataset --fold 0  # tests on people left out of the training
```
