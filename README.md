# Vibrant Designs — website (prototype)

Next.js 16 (App Router) · React 19 · Tailwind v4 · Three.js (@react-three/fiber) · Motion (Framer Motion) · Lenis.

## Run locally

```bash
npm install
npm run dev
```

## Build targets

| Target | Command | Output |
| --- | --- | --- |
| Vercel (preview, until go-live) | `npm run build` | standard Next.js build |
| Hostinger (production) | `STATIC_EXPORT=1 npm run build` | static site in `out/` |

**Hostinger deploy:** upload the *contents* of `out/` into `public_html/`. `public/.htaccess` is copied into `out/` and handles HTTPS/www redirect, trailing slashes, the 404 page, caching and security headers. Images are pre-rendered WebP (`-768` / `-1600`), so no image server is needed.

## Touch-free (hand gesture) copy

Builds made with `NEXT_PUBLIC_GESTURES=1` add `/gesture/`: the site runs in a full-screen frame and a webcam hand tracker drives it, like a phone held at arm's length. Every page also gets a "Use hand gestures" button. Without the variable the site is unchanged and `/gesture/` is a 404.

| Gesture | Action |
| --- | --- |
| Move your hand | Move the pointer ring; a control near it lights up |
| Flick the fingers up / down (quick flick, slow return) | The page glides on / back by most of a screen. Flicks add up |
| Poke with the index finger: out and back | Click the control that is lit |
| Hold the pointer still on a control until the ring fills | Click (the sure way when a poke is not seen). 1.6 s on a button, 2.4 s on a large card |
| Quickly spread thumb and index finger | Zoom in to 200% around the pointer. The same gesture again zooms back out |

The panel shows each gesture as a small moving picture of a recorded hand, and has Back, Home and zoom − / + buttons (100, 150, 200, 300%). Its "Copy a report" link puts a few lines on the clipboard about what was and was not recognised, for when something does not respond.

- A small model reads the gestures. It was trained on recordings of real people at a webcam (the IPN Hand dataset, CC BY 4.0). How it works, how well it measured and the credits: [`docs/gesture-model.md`](docs/gesture-model.md).
- Code: `src/gesture/` (camera and tracker in a Web Worker; `air/` is the gesture reader), `src/components/gesture/GestureShell.tsx` (applies it to the framed site). Weights: `public/models/air-gestures.json`.
- Training code, accuracy checks and a browser test fed with recorded hands: [`tools/gesture-model/`](tools/gesture-model/README.md).
- Hand tracking is MediaPipe, served from the site itself (`public/mediapipe/`); video never leaves the browser.
- Embedded YouTube films and 360° tours are other sites' frames, so gestures cannot click inside them.
- Where the work stands: [`docs/gesture-status.md`](docs/gesture-status.md).

## Where to edit content

| What | File |
| --- | --- |
| Company facts, stats, contact, address, hours, socials, nav | `src/data/site.ts` |
| Projects (names, sectors, summaries, featured) | `src/data/projects.ts` + `src/data/projects-media.json` |
| Services, process, FAQs | `src/data/services.ts` |
| Project photos | `public/media/projects/<slug>/<n>-{768,1600}.webp` |

Everything else (sitemap, `llms.txt`, JSON-LD, meta tags) is generated from those files.

## Before go-live — items marked `CONFIRM`

Search the code for `CONFIRM`:

- Headline numbers (years, projects, team size, sq ft). The company profile PDF gives conflicting figures.
- Map coordinates and opening hours.
- Permission to show client logos.
- Project summaries were written from the photos. Check each one, and say whether a project is a render or a finished build.

## SEO / AEO / GEO

- Per-page metadata, canonicals, OG/Twitter tags, geo meta tags.
- JSON-LD: Organization/LocalBusiness, WebSite, Service, CreativeWork, FAQPage, BreadcrumbList.
- `/sitemap.xml` (with images), `/robots.txt` (AI crawlers allowed), `/llms.txt`.
- Old WordPress URLs are preserved (`/project/<slug>/`, `/office-interior-design/`, etc.).

## Phase 2

- Contact form currently opens WhatsApp / email with a pre-filled message. Add a PHP mailer on Hostinger.
- Journal links out to the existing WordPress posts. Migrate them in.
- Replace prototype photography with the real project images and video.
