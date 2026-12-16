# Doomsday Ready: the unofficial Avengers: Doomsday catch-up guide

A fast, mobile-first, spoiler-safe ready reckoner for fans catching up before **Avengers: Doomsday** (UAE and UK: 16 Dec 2026; US: 18 Dec 2026).

Live: https://avengers-doomsday-catchup.vercel.app

## What's inside
- **5-minute brief**: the whole story so far in five short cards, plus the one paragraph to remember.
- **Watch plan**: 58 films and series ranked *must-watch / helpful / optional* for Doomsday, with four paths (Express 5 films, Must-watch, Full prep, Everything), release or story order, type filters, search, approximate hours left, and watched ticks saved in the browser. Includes a print-friendly checklist and a share button.
- **Who's where**: 42 characters by universe (main, Fantastic Four's, X-Men's, outside time), with the publicly announced Doomsday cast marked. Status lines stay blurred until you reveal them.
- **Threads**: 11 plot threads Doomsday picks up, each linking to the titles that set it up.
- **Ready check**: a 7-question quiz.
- **Glossary**: plain-English terms.
- **Spoiler switch**: off by default. Turning it on opens recaps and statuses for *released* titles. Nothing on the site comes from Doomsday itself.

## Files
| Path | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `assets/styles.css` | Original design (no official branding) |
| `assets/data.js` | All content: titles, characters, threads, quiz, glossary. Edit here to update. |
| `assets/app.js` | Rendering and interactivity, no dependencies |
| `assets/icon.svg`, `assets/og.png` | Original icon and social preview image |
| `site.webmanifest` | Lets phones add it to the home screen |
| `vercel.json` | Security headers (strict CSP, no framing) and caching |

No build step, no frameworks, no third-party scripts, no tracking. Works as plain static files on Vercel, Netlify, Cloudflare Pages or GitHub Pages.

## Updating content
Everything lives in `assets/data.js`. Each title has a `tier`, a `date` (for release order), a `story` index (for story order), an approximate runtime in minutes, a spoiler-free `hook`, a `why` line for Doomsday, and a spoiler `recap`.

Facts about Doomsday are limited to what was publicly announced (release dates, directors, announced cast, official synopsis) as of 16 December 2026. Rumours are left out.

## Disclaimer
Unofficial fan guide for education and discussion. Not affiliated with, endorsed by, or sponsored by Marvel, Disney or Sony. Character and title names belong to their respective owners. All summaries are original writing; no official images, logos, posters, stills or artwork are used.
