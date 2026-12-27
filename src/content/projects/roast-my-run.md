---
title: Roast My Run
summary: Connects to Strava and roasts your runs
year: "2025"
period: Dec 2025
group: personal
order: 5
figure: route
built: [Next.js, TypeScript, Strava API, Gemini API, Vitest, Playwright]
links:
  - { label: Try it, href: "https://roast-my-run.javierferrersb.dev" }
  - { label: Code, href: "https://github.com/javierferrersb/Roast-My-Run" }
shots:
  - { src: ../../assets/projects/roast-my-run-roast.png, alt: A run and the roast that the AI wrote about it }
  - { src: ../../assets/projects/roast-my-run-home.png, alt: "The start page, with a button to connect Strava" }
details:
  - name: Sign-in
    text: "Strava’s OAuth tokens stay in HTTP-only cookies, where scripts on the page cannot read them. The server renews them a minute before they expire."
  - name: Prompt
    text: "The server calculates the pace and sends Gemini 2.5 Flash only the name, distance, time, pace, climb and heart rate of the run. Each language has its own prompt."
  - name: Tests
    text: "Vitest tests the code and Playwright tests the site in a browser. Both run before each commit."
---

Connect Strava, pick a run, and get roasted by a cynical running coach who is hard to impress. A slow run gets mocked, a short one was "a warm-up", and a high heart rate gets you asked if you need an ambulance.

If your run was really fast, you may get some grudging respect. Google Gemini plays the coach, in English, Spanish, French or German.

The live version sometimes takes a break, when it reaches the Gemini limits.
