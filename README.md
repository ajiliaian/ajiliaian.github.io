# Aian Ajili — personal website

My personal portfolio website for **SITE 1101: Principles of Information Systems** at ADA University.
It is themed after House Targaryen from Game of Thrones: black stone, fire and dragons.

- **Live site:** https://ajiliaian.github.io
- **Repository:** https://github.com/ajiliaian/ajiliaian.github.io

## Pages

| Page | What is on it |
|---|---|
| Home | Cinematic entrance: my name behind two hills, a sword burning in a pyre, my profile photo and four highlights |
| About | A gamified quest map of my journey from 2015 to today: travel the road, light the beacons, earn XP, ranks and badges. Plus a character sheet with my skills and languages |
| Projects | Project 1 (Logic Gates), Project 2 (Hour of Code) and Project 3 (Robotics), each with title, description and video, plus a link to this repository |
| Fanart | A 3D rotating gallery of fanart |
| Contact | LinkedIn and GitHub |

Every page has the navigation bar at the top, and the inner pages end with a footer that links to this repository.
Switching pages plays a transition where a dragon made of dots burns the old page away.

## How it is built

Plain HTML, CSS and JavaScript with the Canvas 2D API. No frameworks, no libraries and no build step,
so it runs on GitHub Pages as it is.

```
index.html          all five pages as <section class="page" data-page="…">
css/style.css       theme, layout, page styles, phone and reduced-motion rules
js/entrance.js      asset paths, contact details, Home entrance animation, embers
js/pyre.js          Home background: sword planted in a burning pyre
js/transition.js    hash router and the dot-dragon page transition
js/about-map.js     About quest map: road layout, travel, XP, ranks and badges
js/pages.js         menu, project videos, Fanart gallery, Contact
assets/img/         images (profile photo, fanart)
```

Each script is wrapped in its own function scope and exposes one small object (`window.Entrance`,
`window.Pyre`, `window.Fanart`, …), so the modules don't leak variables into each other.

## Edit the About map

Each milestone is an `<li>` inside `<ol class="q-list">` in `index.html`, in date order:

```html
<li data-type="work" data-year="2026" data-when="Oct 2026 – Present" data-short="AlovCloud">
  <h4>Front-End / Web Developer</h4><p class="q-l-org">AlovCloud · Oct 2026 – Present</p><p>What I did there.</p>
</li>
```

`data-type` is one of `edu`, `cert`, `code`, `volunteer`, `envoy` or `work`; it picks the icon and the badge.
`data-short` is the label under the beacon. Add or remove items and the map redraws itself.

## Images

Image paths live in the `ASSETS` object at the top of `js/entrance.js`:

| Key | File |
|---|---|
| `cardArt` | `assets/img/profile.jpeg`, my profile photo on Home |
| `fanart` | `[{ src: "assets/img/fanart/01.jpg", alt: "…" }, …]` |
| `heroPlate`, `mounds`, `dragonSilhouette` | optional; the site draws its own versions in code when empty |

## Run locally

```bash
python3 -m http.server 8642
```

Then open http://localhost:8642. Opening `index.html` straight from disk mostly works, but YouTube
refuses to play embedded videos there (Error 153), so the play buttons open YouTube instead.

## Deploy

GitHub Pages serves the site from the root of the `main` branch. Every push to `main` updates
https://ajiliaian.github.io within a minute or two.

## Built with AI

I built this site with Claude Code (Anthropic) as my AI coding agent. The full conversation is
exported in `docs/ai-chat.md`.
