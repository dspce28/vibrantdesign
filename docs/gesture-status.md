# Touch-free copy: where the work stands

A note for whoever picks this up next. Last updated 21 Dec 2026. Delete it once the open items are closed.

## The request

A copy of the Vibrant Designs site on Vercel that is driven by hand gestures in front of a webcam: scroll, click and zoom. The original site and its Vercel project must stay as they are.

The latest feedback from the owner, which is the target now:

> scroll is hard to move. click is still not working. for scroll the movement of finger should be smooth and clear. i want to achieve that user simply moves his finger as he does for instagram reels [...] just a gesture to scroll reels, tapping gesture and it clicks the button.

So: flick the fingers to scroll, with a glide, again and again; tap the air to click. Like a phone, without touching it.

## What is where

| Thing | Where |
| --- | --- |
| Branch with all the work | `claude/busy-dijkstra-ms0h2j` (no pull request has been opened; none was asked for) |
| Live gesture copy | https://vibrantdesign-gesture.vercel.app/gesture/ |
| Vercel project of the copy | `vibrantdesign-gesture`, team `dspce`, with `NEXT_PUBLIC_GESTURES=1` set |
| Vercel project of the original | `vibrantdesign`. Not to be touched |
| Shell that drives the framed site | `src/components/gesture/GestureShell.tsx` |
| Camera, tracker, worker | `src/gesture/session.ts`, `src/gesture/worker/` |
| Gesture reader (resampler, features, model, decoder, pointer) | `src/gesture/air/` |
| Model weights | `public/models/air-gestures.json` |
| How the reader and the model work, measured accuracy | `docs/gesture-model.md` |
| Training code, accuracy checks, browser test with recorded hands | `tools/gesture-model/` (start with its README) |

## History, so the same things are not tried again

Four versions. The first three were hand-written rules, and each failed when the owner tried it with a real hand.

1. **Pinch and drag to scroll, two hands to zoom.** Scrolling needed the hand to travel until it left the camera's view. Clicks did not register.
2. **Pinch, lean the hand and hold to scroll.** "Not accurate."
3. **Finger tilt held to scroll, double pinch to click, held pinch to zoom.** "Not working as expected, not smooth, scroll is hard to move, click still not working."
4. **Air touch (current code).** A small model trained on recordings of real people (the IPN Hand dataset) reads flicks, taps and zooms. This is what `aabc860` and later commits hold.

Within version 4, zoom changed once. At first a spread zoomed in a step and a pinch zoomed out a step; on the recordings that did the right thing about 6 times in 10, because hands asked to do either mostly do both (spread and close again, or open and then pinch). Now a zoom gesture has no direction: it magnifies a page that is not magnified and puts a magnified one back. Do not go back to reading a direction without new data; the numbers are under "Zoom has no direction" in `docs/gesture-model.md`.

Lesson from 1 to 3: thresholds tuned on made-up hand movements do not survive a real hand. Version 4 is measured on recordings of people the model never trained on, and the browser test feeds it recorded hands.

## Status of version 4

Done and checked:

- Type check and lint of the gesture code pass (`npx tsc --noEmit`, `npx eslint src/gesture src/components/gesture`). Lint of the whole site reports errors in files this work did not touch.
- Accuracy on 52 recordings of people the model never saw (numbers in `docs/gesture-model.md`, raw output in `tools/gesture-model/results/`).
- Browser test with recorded hands passed in full on a build of the final code (`tools/gesture-model/results/browser-test.txt`): single and repeated flicks both ways, zoom (in, back out, the page switching only once when both a zoom-in and a zoom-out event fire, the panel's buttons), tap on a large card and on a small link, hold-to-click, no press when the pointer is merely left near a button, camera start, no page errors.
- **Deployed.** Production of `vibrantdesign-gesture` was built from commit `502eaa4` on 21 Dec 2026. On the live address `/gesture/` shows the new instructions and `/models/air-gestures.json` is the same file as in the repository. Commits after `502eaa4` only touch the docs.

Open:

1. **A live hand.** Nobody has tried version 4 with a real hand at a real webcam. Every earlier version passed its own tests and still failed there, so the owner's trial is the test that counts. The browser test could not be run against the live address from the session that built this (the address was not reachable from it); it ran against a local build of the same code.

Known weak spots, in order:

- **Zoom** is seen in about 8 recorded zooms in 10; the rest do nothing (1 in 60 switched and switched straight back). It only switches between 100% and 200%. The panel's − and + buttons give the other sizes and always work.
- **Taps** need a clear, full tap of the finger; about 1 in 5 is missed, mostly small finger wiggles. Holding the pointer still on a small button until the ring fills is the fallback. While the hand is pointing, a tap that was not meant fires about once in 3 minutes.
- Gestures cannot click inside the embedded YouTube films and 360° tours: those are other sites' frames.

If the owner's trial shows a gesture failing, the useful next step is a recording of their own hand doing it (the page's test hook `window.__vdGestures` and the panel's confidence meters show what the model sees), not another round of threshold changes.

## How to deploy

The project is connected to the GitHub repository: every push to any branch builds a preview there, and production changes only when a production deployment is made. With the Vercel tools: create a production deployment of project `vibrantdesign-gesture` from GitHub repository `dspce28/vibrantdesign`, branch `claude/busy-dijkstra-ms0h2j`, at the head commit; wait for it to be ready; then open `/gesture/` on the live address. With the CLI, from a checkout of the branch linked to that project: `vercel --prod`.

Locally:

```bash
npm install
NEXT_PUBLIC_GESTURES=1 npm run build
NEXT_PUBLIC_GESTURES=1 npx next start -p 3210
```

Then open http://localhost:3210/gesture/ and press "Start camera".
