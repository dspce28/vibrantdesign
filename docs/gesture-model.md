# How the touch-free copy reads a hand

The gesture copy (`/gesture/`, built with `NEXT_PUBLIC_GESTURES=1`) is driven like a phone held at arm's length:

| Gesture | What happens |
| --- | --- |
| Flick the fingers up | The page moves on by 0.8 of a screen and glides to a stop. Flicks add up |
| Flick the fingers down | The same, back up the page |
| Tap the air with a finger | A click on the control the pointer has lit up |
| Hold the pointer still on a small button | A ring fills (1.6 s in all), then a click. The fallback for a tap that is not seen |
| Quickly spread thumb and index finger | The page is magnified to 200% around the pointer |
| The same again, on a magnified page | Back to 100% |

A quick move counts and the slow return does not. That is what makes a flick repeatable: flick, bring the fingers back at ease, flick again.

## The parts

```
camera frame
  -> MediaPipe Hand Landmarker, in a worker        src/gesture/worker/, session.ts
  -> 21 points of one hand, at whatever rate the device manages
  -> a steady 30 frames a second                    src/gesture/air/features.ts  GridResampler
  -> 46 numbers a frame                             src/gesture/air/features.ts  FeatureExtractor
  -> "what is the hand doing now", 13 classes       src/gesture/air/model.ts
  -> things that happen once: flick, tap, zoom      src/gesture/air/decoder.ts
  -> scroll, click, zoom on the framed site         src/components/gesture/GestureShell.tsx
```

Beside this runs the pointer (`src/gesture/air/pointer.ts`), which turns the hand's position into a place on the screen. Camera frames never leave the browser; the tracker and the model are served by the site itself.

## The 46 numbers

This is the contract between the browser (`features.ts`) and the training code (`tools/gesture-model/train/feat2.py`). The two must compute the same thing; `tools/gesture-model/eval/parity.ts` checks it (worst difference in the model's output on a whole recording: 5e-7).

Frames are laid on a 30 Hz grid. A hole of up to 3 grid frames is bridged by interpolation; a longer one is "no hand" (all zeros). For a frame with a hand, with `P_i = (x_i * aspect, y_i)` for the 21 landmarks:

- `K` = mean of landmarks 5, 9, 13, 17 (the knuckles)
- `raw` = max(|P0 - P9|, 1.3 * |P5 - P17|, 1e-4), the palm's size in this frame
- `S` = `raw` smoothed over time: `S += (raw - S) * (1 - exp(-33.3 / 450))`, starting afresh after any "no hand"
- 42 numbers: `(P_i - K) / S`, clipped to ±8. The hand's shape, wherever it is and however near
- 2 numbers: `(K - K_last) / S * 3`, clipped to ±12, where `K_last` is where the knuckles were last seen, up to 12 frames back. A fast flick often blurs the hand out of the tracker's sight, and where it comes back is the clue
- 1 number: `log(raw / S) * 4`, clipped to ±8. The palm seeming to shrink or grow, as when the hand tips
- 1 number: 1, hand present

## The model

A stack of causal, dilated 1-D convolutions: a linear layer from 46 inputs to 64 channels, five residual blocks (three taps each, dilations 1, 2, 4, 8, 16, so it sees about two seconds back), and a linear layer to 13 classes. 65,613 weights, about 0.14 ms a frame in JavaScript.

The classes are the dataset's: none, click with one finger (C1F) and with two (C2F), throw up, down, left, right (TUP, TDN, TLT, TRT), open twice (OP2), double click with one finger and with two (2C1, 2C2), zoom in (ZIN), zoom out (ZOT), grab (GRB). The site uses TUP and TDN as flicks, the four clicks as "tap", ZIN and ZOT as zoom. The rest are there so the model has a name for them other than a gesture the site acts on.

`public/models/air-gestures.json` holds two such models, trained the same way from different random starts; the browser averages what they say. The second sits in the first one's `also` list. The file format is described in `model.ts`.

## Training

Data: [IPN Hand](https://github.com/GibranBenitez/IPN-hand) with the IPN HandS landmarks. 200 webcam recordings (640×480, 30 frames a second) of 50 people making the gestures of a touch-free screen, with the hand already tracked by MediaPipe Hands, the same tracker the site runs. 148 recordings are for training and 52, of people who appear in none of the training ones, for testing.

What mattered, beyond the usual:

- **The stroke is labelled, not the whole gesture.** The dataset marks a "throw up" as a stretch of about a second: get ready, flick, come back. A model taught on that fires once for a whole series of flicks, and takes the hand's return for a flick the other way. `prep2.py` finds the fastest frame of each flick and zoom and labels only the 7 frames from there; getting ready and coming back are "none".
- **Series.** In 3 of 10 training samples one flick or zoom is repeated two to four times in a row, with the hand eased back between copies, as someone scrolling on and on would do.
- **The tracker as it is in a browser.** In 6 of 10 samples the recording is re-sampled as a tracker running at 11 to 30 frames a second with an uneven beat would deliver it, and then put through the same gap filling the browser does. Hands also go missing for a moment, landmarks are jittered, recordings are mirrored (left and right throws swap labels), turned by up to 15 degrees and played 0.8 to 1.25 times as fast.

Each of the two models: 80 epochs of 60 batches of 48 ten-second windows, AdamW with a cosine schedule, dropout 0.15, about 22 minutes on four CPU cores. The exact commands are in `tools/gesture-model/README.md`.

## From opinion to action

The model gives an opinion thirty times a second; the decoder turns that into single events. A gesture fires when its classes' summed probability has been at or above `on` for 2 frames, and can fire again only once it has dropped below 0.3.

| Gesture | `on` | Silent after firing | Holds back |
| --- | --- | --- | --- |
| Flick up, flick down | 0.5 | 8 frames | tap and zoom for 12 frames |
| Tap | 0.5 | 18 frames | flicks for 6, zoom for 12 |
| Zoom in, zoom out | 0.55 | 10 frames | tap for 15 |

Nothing fires in the first 4 frames after a hand comes into view: a hand being raised looks a lot like a flick up. A flick does not hold back the opposite flick, nor a zoom the opposite zoom; that was tried and only lost real gestures.

### Zoom has no direction

The decoder tells "zoom in" from "zoom out", but the site does not use the difference. A hand asked to zoom in spreads and, more often than not, closes again straight after; a hand asked to pinch opens first. So both events turn up for either request: of 60 recorded zoom-ins, 34 fired "in" alone and 10 "in, then out"; of 54 zoom-outs, 35 fired "out" alone and 8 "in, then out". Nothing in the movement says which of a pair was meant. The faster stroke names it in 6 of 18 pairs, the one the model is surer of in 13, the way the hand ends up in 11. Read as two directions, zoom did the right thing in about 6 recorded gestures in 10 and went the wrong way in a few.

So `GestureShell.tsx` treats any zoom event as "switch": a page at 100% is magnified to 200% around the pointer, a magnified page goes back to 100%. Zoom events in the 1.5 s after one that counted are the same movement finishing and are ignored. `tools/gesture-model/eval/zoompolicy.ts` compares this with the alternatives (first event wins, second wins, and so on) and `zoomany.ts` scores it as the site applies it. The panel's − and + buttons step through 100, 150, 200 and 300% for anyone who wants another size.

## Pointer and pressing

The pointer follows the knuckles, not a fingertip, inside an invisible box 2.8 palm sizes wide that maps onto the screen and is pushed along when the hand reaches past its edge. While a finger moves fast against the palm (a tap or a flick starting) the pointer is held, and when a gesture fires it is put back where the hand last rested, so the gesture does not drag it away.

A control within 56 px of the pointer lights up, and a tap presses it: in its middle if it is no larger than 460×240 px, otherwise where the pointer is. Holding still presses only small controls, and only when the pointer was brought there (at least 90 px of travel in the 1.5 s before); a pointer merely left near a button presses nothing.

## What was measured

On the 52 test recordings, through the same TypeScript the browser runs, with the tracker at a steady 30 frames a second. "Right" means the gesture fired once, the right way; for zoom, that the page's magnification switched once ("twice": it switched and switched back).

| Gesture | Recorded | Right | Twice | Nothing | Wrong way |
| --- | --- | --- | --- | --- | --- |
| Flick up | 52 | 100% | 0% | 0% | 0% |
| Flick down | 52 | 94% | 0% | 6% | 0% |
| Tap, all kinds | 210 | 80% | 3% | 16% | 0% |
| Zoom in | 60 | 82% | 2% | 17% | 0% |
| Zoom out | 54 | 80% | 0% | 20% | 0% |

- With a slow, uneven tracker at 15 frames a second: flick up 96%, flick down 88%, tap 75%, zoom in 82%, zoom out 76%.
- It holds down to 10 frames a second (flick up 96%, flick down 85%, tap 76%) and not below: at 8, flick up 81%, flick down 67% with another 13% firing twice, and twice as many stray taps.
- A gesture repeated four times in a row: 94% of flicks up and 88% of flicks down fire. A flick the wrong way turned up once in about 50 series.
- With no gesture being made (118 minutes, 68 of them pointing at things): a stray flick up every 17 minutes, a stray flick down every 100, a stray zoom every 24. Stray taps all came while the hand was pointing: 21 of them, one for every 3 minutes of pointing.
- On a 1440×900 screen a tap made from a resting hand lands a median 11 px from where the pointer rested (15 taps). Most recorded taps are made on the move, and there the pointer is a median 74 px from where the tap began by the time it is recognised; lighting up the nearest control is what covers that. The resting pointer wobbles by about 4 px.

In a real browser, fed with clips of recorded hands in real time (`tools/gesture-model/browser-test/`): one flick moved the page by the expected 720 px and four flicks by 2,880 (to within 2 px from run to run); a zoom gesture magnified the page to 200% and the next one put it back, also with clips in which both a zoom-in and a zoom-out event fire (the page switched once); the panel's buttons stepped 150, 200, 300% and back; taps opened a project card and a 32×24 px navigation link; holding still on that link pressed it after 1.6 s; nothing was pressed when the pointer was only left near a button.

The raw output is in `tools/gesture-model/results/`.

**Not measured: a live hand at a live webcam.** The recordings are of other people, other cameras, other rooms. The trial that counts is a person using the page.

## Limits

- About 1 zoom in 5 is not seen, and a zoom gesture cannot choose how far to magnify: it is 200% or back. The panel's − and + buttons always work and give the steps in between.
- A tap has to be a clear, full tap. Small finger wiggles are missed (the median missed tap moved the fingertip 0.54 palm sizes, the median caught one 1.29).
- One hand at a time, and a camera that sees it: gestures made at the edge of the picture are cut off.
- Gestures cannot click inside the embedded YouTube films and 360° tours; those are other sites' frames.

## Credits

The model was trained on the IPN Hand dataset and the IPN HandS landmarks, both licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The clips in `tools/gesture-model/browser-test/clips/` are short excerpts of the same landmark data, cut and resampled.

- G. Benitez-Garcia, J. Olivares-Mercado, G. Sanchez-Perez, K. Yanai. "IPN Hand: A Video Dataset and Benchmark for Real-Time Continuous Hand Gesture Recognition." 25th International Conference on Pattern Recognition (ICPR 2020), pp. 4340–4347. IEEE, 2021.
- G. Benitez-Garcia, J. Olivares-Mercado, G. Sanchez-Perez, H. Takahashi. "IPN HandS: Efficient Annotation Tool and Dataset for Skeleton-Based Hand Gesture Recognition." Applied Sciences 15(11):6321, 2025. https://doi.org/10.3390/app15116321

Hand tracking is [MediaPipe](https://github.com/google-ai-edge/mediapipe) Hand Landmarker (Apache 2.0), which also produced the dataset's landmarks.
