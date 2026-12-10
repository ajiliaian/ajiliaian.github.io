# Aian Ajili — personal site

Vanilla HTML/CSS/JS. No build step and no libraries.

## Files
- `index.html`: all five pages as `<section class="page" data-page="…">`
- `css/style.css`: theme, hero, pages, transition layers, phone and reduced-motion rules
- `js/entrance.js`: `ASSETS`, `WORD`, `CONTACT` constants, hero entrance, ambient embers
- `js/transition.js`: hash router, `goTo(pageId, { direction })`, dot-dragon transition
- `js/pyre.js`: Home background, a sword planted in a burning pyre behind "AIAN"
- `js/pages.js`: overlay menu, Fanart 3D gallery, click-to-play project videos, "Copy email", contact flame dots

Project videos only play inline when the site is served over http(s), not when `index.html`
is opened straight from disk (YouTube shows "Error 153" without a referrer). From disk,
the play button opens the video on YouTube instead.

## Images
Put the images in `assets/`, then fill in the paths in `ASSETS` at the top of `js/entrance.js`:

| Key | Suggested file |
|---|---|
| `heroPlate` | `assets/hero-plate.jpg` (1344×752 or larger) |
| `mounds` | `assets/mounds.png` (transparent, same size as the plate) |
| `dragonSilhouette` | `assets/dragon.png` (transparent, facing right) |
| `cardArt` | `assets/card-art.jpg` |
| `fanart` | `[{ src: "assets/fanart/01.jpg", alt: "…" }, …]` |

If you use your own dragon PNG, adjust `DRAGON_PNG` (mouth, eye, tail, body axis) at the top of `js/transition.js`.

## Add a page
Add a `<section class="page page-std pre" data-page="newpage" data-title="New page">` and a nav link with `data-page="newpage"`.

## Run locally
```bash
cd aian-ajili-site
python3 -m http.server 8642
```
Then open http://localhost:8642. A server is needed because the transition reads image pixels, which browsers block on `file://`.
