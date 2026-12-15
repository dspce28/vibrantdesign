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

Builds made with `NEXT_PUBLIC_GESTURES=1` add `/gesture/`: the site runs in a full-screen frame and a webcam hand tracker drives it. Every page also gets a "Use hand gestures" button. Without the variable the site is unchanged and `/gesture/` is a 404.

| Gesture | Action |
| --- | --- |
| Move your hand | Move the cursor ring (relative, like a touchpad) |
| Index finger out, other fingers curled; tilt up / down and hold | Scroll up / down |
| Double-tap thumb to index fingertip | Click (single taps are ignored on purpose) |
| Pinch and hold ~0.6s, open to a "C" and pause, then spread / close | Zoom 100%–400% (open your palm, or stop moving, to keep it) |

- Hand reading: `src/gesture/`, the engine from the `gesture-website` project (tracking in a Web Worker, detectors tuned on recordings of real hands). Shell that applies it to the framed site: `src/components/gesture/GestureShell.tsx`.
- Hand tracking is MediaPipe, served from the site itself (`public/mediapipe/`); video never leaves the browser.
- Embedded YouTube films and 360° tours are other sites' frames, so gestures cannot click inside them.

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
