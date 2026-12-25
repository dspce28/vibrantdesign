# Touch-free copy: where the work stands

A note for whoever picks this up next. Last updated 25 Dec 2026. Delete it once the open items are closed.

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

Three more things were added to version 4 after that, none of them to the model:

- **Clicks are taught, not just named.** The recorded clicks come in kinds, and the reader sees a poke (finger curled, out and back) 98 times in 100, a finger that bends and comes back 80, a click that hardly moves the finger 32 (table in `docs/gesture-model.md`). So the panel shows each gesture as a small moving picture of a recorded hand, and says "poke: index finger out and back" where it said "tap the air".
- **Holding still presses anything**, large cards included (after 2.4 s), not only small buttons. It counts only when the pointer was brought there after the hand had stopped once, so a hand coming into view or finishing a gesture presses nothing.
- **A flick no longer moves the pointer.** The hand's way out and back used to drag it along, 480 px in the test clip. Now the pointer waits for the hand to stop and the hand's way back is taken up (see "Pointer and pressing" in `docs/gesture-model.md`).

Lesson from 1 to 3: thresholds tuned on made-up hand movements do not survive a real hand. Version 4 is measured on recordings of people the model never trained on, and the browser test feeds it recorded hands.

## Status of version 4

Done and checked:

- Type check and lint of the gesture code pass (`npx tsc --noEmit`, `npx eslint src/gesture src/components/gesture`). Lint of the whole site reports errors in files this work did not touch.
- Accuracy on 52 recordings of people the model never saw (numbers in `docs/gesture-model.md`, raw output in `tools/gesture-model/results/`).
- Browser test with recorded hands passed in full on a build of the final code (`tools/gesture-model/results/browser-test.txt`): the panel's moving pictures, single and repeated flicks both ways, zoom (in, back out, the page switching only once when both a zoom-in and a zoom-out event fire, the panel's buttons), tap on a large card and on a small link, hold-to-click on a small link and on a large card, no press when the pointer is merely left on a button, the pointer staying put through a flick and the hand's way back (up and down), the report, the test camera's pictures reaching the hand tracker, no page errors.
- **Deployed.** See "Deployments" below for which commit is live.

Open:

1. **A live hand.** Nobody has tried version 4 with a real hand at a real webcam. Every earlier version passed its own tests and still failed there, so the owner's trial is the test that counts. The browser test could not be run against the live address from the session that built this (the address was not reachable from it); it ran against a local build of the same code.

Known weak spots, in order:

- **Zoom** is seen in about 8 recorded zooms in 10; the rest do nothing (1 in 60 switched and switched straight back). It only switches between 100% and 200%. The panel's − and + buttons give the other sizes and always work.
- **Clicks** depend on how a person clicks. A poke of the index finger is seen nearly always, a click that hardly moves the finger one time in three; over all recorded clicks about 1 in 5 is missed. Holding the pointer still until the ring fills is the fallback and works on anything. While the hand is pointing, a click that was not meant fires about once in 3 minutes.
- **Holding still on a card** opens it after 2.4 s if the pointer was moved there, meant or not. If the owner reports pages opening by themselves, this is the first suspect; it is two numbers (`bigWait`, `bigFill`) and one condition in `GestureShell.tsx`.
- **A tracker that keeps losing the hand** adds false gestures: about one for every 55 to 100 short gaps on the recordings (`tools/gesture-model/results/dropouts.txt`). How often the owner's camera does that is not known; the report counts it ("lost for a moment"). If the count is high, the thing to try is a quiet time for taps and zooms just after a gap: on the recordings only 2 of 183 real taps came that soon after one.
- **The pointer after a flick** was checked with recorded flicks and a made-up way back, because the recordings do not hold a hand that comes back. A real hand may come back differently.
- Gestures cannot click inside the embedded YouTube films and 360° tours: those are other sites' frames.

If the owner's trial shows a gesture failing, ask for the report first: the panel's "Copy a report" link puts a few lines on the clipboard (tracker speed, how much a hand was in view and how large, what was recognised and what the model only half saw), and they can paste it into the chat. That says whether the hand is seen at all, whether the device is too slow, and which gesture the model is not sure of. The step after that is a recording of their own hand (the page's test hook `window.__vdGestures` has what is needed to build one), not another round of threshold changes.

## Deployments

| Date | Commit | What changed for the visitor |
| --- | --- | --- |
| 21 Dec 2026 | `502eaa4` | Version 4: flick, tap, zoom |
| 21 Dec 2026 | `a563438` | A zoom gesture switches between 100% and 200% |
| 21 Dec 2026 | `fedd7e0` | Moving pictures of the gestures, "poke" wording, holding still presses large cards |
| 21 Dec 2026 | `389d421` | The pointer stays put through a flick and the hand's way back, "Copy a report" link, the panel scrolls on a short screen |
| 25 Dec 2026 | `3378feb` | Phones: bottom sheet, small camera picture, pointer reaches the whole upright screen, screen kept awake. From branch `claude/beautiful-volta-ut233c` |

The last row is what is live. The live address served the script with build id `3378feb` after the deployment. The phone browser test ran against a local build of that commit, not the live address: Vercel's bot protection challenges an automated browser there. To go back, roll the project back to `dpl_Af9FgiXJdVYKuibok2xof4QqqnH6` (`389d421`). No real phone, Safari or real hand has been tried on it yet.

## How to deploy

The project is connected to the GitHub repository: every push to any branch builds a preview there, and production changes only when a production deployment is made. With the Vercel tools: create a production deployment of project `vibrantdesign-gesture` from GitHub repository `dspce28/vibrantdesign`, branch `claude/beautiful-volta-ut233c` (it holds everything from `claude/busy-dijkstra-ms0h2j` and the phone work), at the head commit; wait for it to be ready; then open `/gesture/` on the live address. With the CLI, from a checkout of the branch linked to that project: `vercel --prod`.

Locally:

```bash
npm install
NEXT_PUBLIC_GESTURES=1 npm run build
NEXT_PUBLIC_GESTURES=1 npx next start -p 3210
```

Then open http://localhost:3210/gesture/ and press "Start camera".
