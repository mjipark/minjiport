# Minji Park: portfolio

Plain HTML, CSS and JS. No build step; GitHub Pages serves it as is.

## Pages

- `index.html`: cookie intro, work board, project list, about, contact
- `hug.html`, `ohm.html`, `carrot.html`, `eligere.html`, `luma-reef.html`: case studies
- `resume.html` and `resume.pdf`. The PDF is printed from the page (Chrome, Print, Save as PDF); replace it with your own any time.
- `project-1/2/4/5.html` only forward old links. `hobbies.html` still uses the old `style.css` and `script.js`.

## Shared files

- `portfolio.css`: type, colours, header, case studies, resume
- `board.css`, `board.js`: the work board (map, grid, calendar, filter)
- `pictures.js`: the projects, in order, and every picture on the board with its tags
- `cookie-drop.js`, `drop.css`: the intro

## Before sharing

- Everything inside `<mark>` (highlighted yellow) is made-up sample copy. Replace it and delete the tag. To find what is left: `grep -c "<mark>" *.html`
- The pictures are stand-ins from Smithsonian Open Access (CC0), and their dates in `pictures.js` are samples.
- Minji's own pictures are parked in `saved/minji/`.

## Run locally

```bash
python3 -m http.server 8000
```
