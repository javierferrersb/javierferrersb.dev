# javierferrersb.dev

A personal website, live at https://www.javierferrersb.dev. Static Astro site, plain CSS, a little TypeScript, no UI framework. `README.md` says where the content and the code are.

## Commands

```bash
npm run dev      # http://localhost:4321
npm run build    # type check and build
npm test         # build, then test in Chrome and WebKit, on a phone, a phone on its side and a computer
npm run share    # remake the pictures for shared links; needs npm run dev
```

While you work, build and run only the tests that matter, for example `npx playwright test gallery --project "safari phone"`. Run all of `npm test` before a push.

## Publishing

`main` is the live site. Work on a branch, check its preview, and merge only after the owner approves it.

After a change of a title, a short description or a dot picture, run `npm run share`. A test fails if you forget it.

## Each change

- Add a Playwright test for each change that a visitor can notice. Check that it fails without the change.
- Look at the result on a phone and on a computer, in light and in dark mode.
- Reproduce a bug before you fix it.
- WebKit in Playwright is not a real iPhone. Safe areas, gestures and toolbar colours need a check on a real one.
- A comment says what the code does or why it must be so. History belongs in Git.

## Design

- **Simple and calm**, with one thing that stands out. If a part feels crowded, remove something.
- **Short, factual text.** No filler and no slogans. Never invent a fact.
- **Technical details for each project.** The story stays short. `details` in the project file tells an engineer how it was built, and has only what the code or the paper shows.
- **Light mode as good as dark mode.** The dots look weaker in light mode, so check it with care.

### Motion

- Fast. Closing is faster than opening. Very little bounce.
- Hover is a small hint, and press is a slightly larger one. A press pulls parts together, not apart.
- Each icon moves in its own way that fits its meaning. The play button of the gallery does not move.
- The highlight on the home page jumps between rows at once. It animates only on the first entry and on exit.
- Motion never blocks a key, a tap or a swipe. Fast repeated input must not stack animations.
- Respect the reduced motion setting.
- It must stay smooth on a phone. Measure before you change how something is drawn.

### Dot pictures

- The grid stays fixed. Only the size and the colour of the dots change.
- One unit of a drawing is one dot, at every size. A larger picture gets larger dots, and not more of them.
- Leave an empty line of dots at the edges, so that nothing looks cut off.
- Each picture tells what its project does, starts from a still state, and is about as long as the others.
- The games are easter eggs. Each one starts only when someone catches the right thing in the picture.

### Phone

- A swipe down closes what is open. The page fills the areas behind the phone's own bars.
- Make it obvious when a row has more to show than fits.
