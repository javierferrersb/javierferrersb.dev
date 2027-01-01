---
title: Personal website
summary: The page you are on
year: "2026"
period: Dec 2026
group: personal
order: 2
figure: website
built: [Astro, TypeScript, CSS, WebGL 2, Playwright]
links:
  - { label: Code, href: "https://github.com/javierferrersb/javierferrersb.dev" }
shots:
  - src: ../../assets/projects/website-home.png
    dark: ../../assets/projects/website-home-dark.png
    alt: The home page, with the flag of dots
  - src: ../../assets/projects/website-project.png
    dark: ../../assets/projects/website-project-dark.png
    alt: A project, open over the home page
  - src: ../../assets/projects/website-colors.png
    dark: ../../assets/projects/website-colors-dark.png
    alt: The home page in the colours of the flag of Spain
details:
  - name: Flag
    text: "WebGL 2 draws the flag. A small program on the graphics chip calculates the size and the colour of each dot, so the script sends only two numbers for each frame. A browser without WebGL 2 gets the same flag on a normal canvas."
  - name: Pictures
    text: "The picture of each project is an animation on a hidden canvas. The site samples every frame on a grid, and the fuller a cell is, the larger its dot."
  - name: Pages
    text: "Astro turns one Markdown file per project into plain HTML, and there is no UI framework. A project opens over the home page, but it also has its own page, which works without JavaScript."
  - name: Tests
    text: "Playwright uses the finished site in Chrome and in WebKit, the engine of Safari. It does this on a phone, on a phone on its side and on a computer."
---

Who I am, where I have worked and what I have built, from university projects to apps that you can try.

I wanted it to be simple and quick to read, and much of the work went into the small things.

There are also some easter eggs hidden in the site. I will not tell you where.
