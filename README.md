# Minji Park: portfolio

Plain HTML, CSS and JS. No build step; GitHub Pages serves it as is.

## Pages

- `index.html`: the opening voyage, work board, project list, about, contact
- `hug.html`, `ohm.html`, `carrot.html`, `eligere.html`, `luma-reef.html`: case studies
- `experience.html` and `resume.pdf` (`resume.html` only forwards old links). The PDF is printed from the page (Chrome, Print, Save as PDF); replace it with your own any time.
- `project-1/2/4/5.html` only forward old links. The old `style.css`, `script.js` and `images/hobby-*.svg` are no longer used.

## Shared files

- `experience.css`, `experience.js`: the Experience timeline. To add a picture, put `<img src="pictures/NAME.jpg" alt="what it shows">` inside an empty `<figure class="slot">`. Tool logos are in `pictures/logos/` (Simple Icons, CC0; the logos belong to their owners)
- `portfolio.css`: type, colours, header, case studies, experience
- `board.css`, `board.js`: the work board, a zoomable map
- `hobbies.css`, `hobbies.js`: the Hobbies page: cut-out objects drift around four names and gather by the one you point at. The list `THINGS` holds the pictures (`pictures/cut-*.webp`, Smithsonian Open Access, CC0)
- `story.css`, `story.js`: the scroll story that opens the home page. `BEATS` at the top sets when each chapter's words come and go, `VOY` how long the voyage about Minji lasts; its cut-out pictures are in `story/`
- `motion.js`: case study openings, statements that ink in, numbers that count up. Off when a visitor has reduced motion on
- `pictures.js`: the projects, in order, and every picture on the board with its tags

## Before sharing

- The pictures are stand-ins from Smithsonian Open Access (CC0). Those in `story/` have their backgrounds removed, and the print on the yellow mug is painted out.
- Minji's own pictures are parked in `saved/minji/`. Textures to reuse are in `saved/textures/`.

The Thai and Korean hellos use Noto Sans (SIL Open Font License), cut down to just those letters: `fonts/hello-*.woff2`.

## Run locally

```bash
python3 -m http.server 8000
```
