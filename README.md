# javierferrersb.dev

My personal website: who I am, what I built and where I worked. It is live at [javierferrersb.dev](https://www.javierferrersb.dev).

It is a static site made with [Astro](https://astro.build), plain CSS and a little TypeScript, with no UI framework.

## Run it

You need Node 22.23.4 or later (`.nvmrc` selects 26).

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # type check, then build to dist/
npm test         # build, then test in Chrome and in WebKit, Safari's engine
```

The tests need Chrome, and WebKit once: `npx playwright install webkit`.

## Change the content

| What | Where |
| --- | --- |
| Projects | One Markdown file each in `src/content/projects/`. `src/content.config.ts` describes the fields. |
| Name, work and links | `src/data/profile.ts` |
| About | `src/pages/index.astro` |
| Pictures for shared links | `npm run share`, while `npm run dev` runs. Do this after you change a title, a short description or a dot picture. |

## How the dot pictures work

Each project has an animated picture made of dots. The dots never move. Only their size and colour change.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dots-dark.svg">
  <img src="docs/dots-light.svg" alt="Three layers, one behind the other. First, a tennis racket and a ball drawn with smooth lines. Second, the same picture as a grid of cells, darker where the drawing fills more of the cell. Third, the picture as dots, larger where the cell is fuller. One cell is marked through all three layers: 6 by 6 pixels, 55% filled, one dot.">
</picture>

1. **Draw.** A picture is a function that draws one moment in time on a small hidden canvas. Each dot has 6 × 6 pixels there.
2. **Average.** The code measures how much of each cell the drawing fills.
3. **Dots.** A fuller cell gets a larger dot. A cell that is less than about a third full gets none.

This repeats up to 60 times a second, and each dot changes smoothly to its new size. The code is in `src/scripts/figure.ts`, and each picture is a file in `src/scripts/pictures/`. Some pictures hide a small game.

## Where things are

In `src/scripts/`:

- `flag-buttons.ts`, `wave.ts`: a small flag at the end of the page gives its colors (`src/data/colors.ts`) to the site, with a wave.
- `flag/`: the striped flag of dots on the home page, in WebGL 2, with a 2D canvas as a fallback.
- `figure.ts`, `pictures/`, `drawing/`: the dot pictures and the tools to draw them.
- `games/`: the games inside the pictures.
- `tray.ts`: opens a project over the home page. Each project also has its own page, which works without JavaScript.
- `gallery/`: the screenshots and videos of a project, with swipe and zoom.
- `motion.ts`: what all the motion shares, such as the colours and the reduced motion setting.

`src/styles/` has one file for each part of the page.
