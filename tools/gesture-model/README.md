# Gesture model: training, checks and the browser test

Nothing in this folder is part of the site. It is what made `public/models/air-gestures.json` and what was used to check the touch-free copy. How the model works and what the numbers were: `docs/gesture-model.md`.

| Folder | What it is |
| --- | --- |
| `train/` | Python: dataset to model file |
| `eval/` | TypeScript: runs the site's own gesture code (`src/gesture/air/`) over the recordings and scores what would happen on screen |
| `browser-test/` | Playwright test of the real page, fed with 17 short clips of recorded hands (`clips/`) |
| `results/` | Output of the checks for the model that is shipped, and the two training logs |
| `explore/` | One-off scripts written while looking at the data and chasing bugs. Kept as they were; not maintained |

Needs Python 3 with `numpy`, `jax` and `optax` (used: Python 3.13, numpy 2.5, jax 0.12, optax 0.2.9) and Node 22. Run the Python with `-I` as shown: it reads downloaded files.

## 1. Get the data

The dataset is IPN Hand with the IPN HandS landmarks, by G. Benitez-Garcia, J. Olivares-Mercado, G. Sanchez-Perez, K. Yanai and H. Takahashi, licensed CC BY 4.0 (full references in `docs/gesture-model.md`). The clips in `browser-test/clips/` are short excerpts of its landmark data, cut and resampled, under the same licence. The download links are in `README_HandS.md` of https://github.com/GibranBenitez/IPN-hand. Two files are needed:

- `IPN_HandS_annotations.zip` (under 1 MB)
- `IPN_HandS_landmarks_MPHands.zip` (375 MB): the MediaPipe Hands predictions, not the hand-corrected ones. The site sees hands through the same tracker, mistakes included, so that is what the model should learn from.

Unpack them into a work folder so that it looks like this. The default work folder is `tools/gesture-model/work` (ignored by Git); set `GESTURE_WORK` to use another.

```
work/lm/landmarks_mp_hands/<video>.json
work/ann/splits/train_list.txt, test_list.txt
work/ann/temporal_annotations/<video>.txt
```

## 2. Train

From `tools/gesture-model/train`:

```bash
python3 -I convert.py ../work/lm/landmarks_mp_hands ../work/ann ../work/bin   # JSON to float32 arrays, one hand per frame
python3 -I prep.py     # fill short gaps, per-frame labels
python3 -I prep2.py    # find the stroke inside each flick and zoom, label only that moment
FULL=1 EPOCHS=80 SEED=1 TAG=n2 python3 -I train2.py   # about 22 minutes on 4 CPU cores
FULL=1 EPOCHS=80 SEED=2 TAG=n3 python3 -I train2.py
python3 -I export.py n2,n3 ../../../public/models/air-gestures.json
```

That is exactly how the shipped file was made; the last step reproduces it byte for byte from the two trained models. Without `FULL=1`, every seventh training person is held back for validation, which is the setting to use while trying ideas. Each training run ends by scoring itself on the 52 test recordings (people it never saw).

`train2.py` reads the features from `feat2.py`. **`feat2.py` and `src/gesture/air/features.ts` must compute the same numbers.** Change one, change the other, and run the parity check below.

## 3. Check

The checks run the same TypeScript the browser runs. From `tools/gesture-model/eval` (the first run installs esbuild):

```bash
M=$(cd ../../.. && pwd)/public/models/air-gestures.json

./run.sh outcome model=$M              # each recorded gesture: did the page move once, the right way? and strays per minute
./run.sh outcome model=$M fps=15       # the same with a slow, uneven tracker
./run.sh outcome model=$M blink=8      # the same with the tracker losing the hand for 8 frames every 3 s while no gesture is made
./run.sh pointer-eval model=$M         # where taps land, wobble, how often the pointer is held (settle=0: the pointer as it was before it waited for the hand after a flick)
./run.sh taptypes model=$M             # the recorded clicks sorted by what the finger does, and how many of each kind are seen
./run.sh flickrest model=$M            # after a flick: how far the hand was thrown, when it stops, whether it comes back
(cd ../train && python3 -I make_series.py)   # once: recordings with a flick or zoom repeated four times
./run.sh air-eval model=$M series=1    # do all four repeats fire, and nothing else?
```

Parity between training code and browser code, on one recording (pick any name from `work/bin/manifest.json`):

```bash
(cd ../train && python3 -I dump_probs2.py n2,n3 '1CM1_1_R_#220' /tmp/ref.f32)
./run.sh parity $M '1CM1_1_R_#220' /tmp/ref.f32     # worst difference should be around 1e-6
```

Zoom is scored on its own, because the site does not read a direction from it (see "Zoom has no direction" in `docs/gesture-model.md`); the zoom rows of `outcome` show what the reader fires, not what the page does:

```bash
./run.sh zoomany model=$M on=none      # each recorded zoom: did the page's magnification switch once? and stray switches
./run.sh zoomseq model=$M              # which zoom events fire for each recorded zoom, and in what order
./run.sh zoompolicy model=$M w=45      # other ways of turning those events into zoom steps, side by side
```

Other scripts: `zoomstroke.ts` (can stroke speed, the model's confidence or the hand's end pose tell which of a zoom-in/zoom-out pair was meant? no), `tapmiss.ts` (what missed taps look like), `zoompairs.ts` (zoom in followed by zoom out), `probe2.ts` (tracker noise on a resting hand; a clip replayed after a pause), `pick.ts` (cuts the clips for the browser test and keeps only those that behave; `pairs=1` cuts the two clips in which both zoom events fire), `demos.ts` (cuts the three gestures the panel shows as moving pictures and writes `src/gesture/air/demos.ts`; it refuses a cut the reader does not recognise). Arguments are in the first lines of each file. Several models can be averaged without exporting: `model=a.json,b.json`.

`results/` holds the output of these for the shipped model.

## 4. Browser test

Build and start the gesture copy, then run the test against it:

```bash
# in the repository's top folder
NEXT_PUBLIC_GESTURES=1 npm run build
NEXT_PUBLIC_GESTURES=1 npx next start -p 3210

# in another terminal
node tools/gesture-model/browser-test/e2e.js http://localhost:3210
node tools/gesture-model/browser-test/phone.js http://localhost:3210     # the same mode at phone sizes
```

It needs Playwright with Chromium (`npm i -D playwright && npx playwright install chromium` if it is not there). The page exposes a small test hook, `window.__vdGestures`, through which the test feeds recorded hand frames in real time, as the camera would deliver them. It checks the panel's moving pictures, single and repeated flicks both ways, zoom (in, back out, the page switching once when the clip holds both a zoom-in and a zoom-out event, the panel's buttons), a tap on a large card and on a small link, hold-to-click on a small link and on a large card, that nothing is pressed when the pointer is only left on a button, that the pointer ends where it was when a hand flicks and comes back, the report, and that the camera starts and its pictures reach the hand tracker (with Chromium's fake camera, which has no hand in it). Screenshots go to `browser-test/shots/`.

The clips are real hands from the test recordings, so the test cannot pass on movements nobody makes. One part is made up, and says so in the code: the hand's way back after a flick, which the recordings do not hold. It still is not a person at a webcam.
