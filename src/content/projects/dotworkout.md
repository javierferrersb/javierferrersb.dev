---
title: Dot Workout
summary: Apple Watch workouts from Claude or ChatGPT
short: Apple Watch workouts MCP
year: "2026"
period: "2026"
group: personal
order: 2
figure: watch
built: [TypeScript, MCP, Protocol Buffers, Cloudflare Workers, PWA]
links:
  - { label: Web app, href: "https://workout.javierferrersb.dev" }
  - { label: Code, href: "https://github.com/javierferrersb/dotworkout" }
  - { label: Claude, href: "https://claude.ai/directory/connectors/dotworkout" }
  - { label: ChatGPT, href: "https://chatgpt.com/plugins/plugin_asdk_app_6b0f44ceefa08191945d7630c06b2a52" }
shots:
  - src: ../../assets/projects/dotworkout-builder.png
    dark: ../../assets/projects/dotworkout-builder-dark.png
    alt: The web app, where you can build a workout step by step
video:
  src: /projects/dotworkout-swim.mp4
  poster: ../../assets/projects/dotworkout-demo.png
  alt: On an iPhone, Claude looks at recent training and plans a swim, and the Fitness app adds it to the Apple Watch
details:
  - name: File format
    text: "A workout file is plain Protocol Buffers with no header. I started from an open-source schema and made ten corrections. Unknown fields survive a decode and encode, so equal bytes do not prove that a schema is complete. The tests also check that no unknown field is left."
  - name: Rules
    text: "The goals and targets that each of the 14 activities accepts were read from a real device. The server checks every plan against them, and says which step is wrong."
  - name: No storage
    text: "The whole workout travels inside the link, after the #. So the server needs no database and no accounts, and it runs on Cloudflare Workers."
  - name: Code
    text: "The binary format, the workout rules, the MCP server and the web app are separate TypeScript packages. The web app runs entirely in the browser."
---

I plan my workouts with Claude and ChatGPT, but there was no way to send them to my Apple Watch. So I built an MCP server for it. You ask for a workout, open the link on your iPhone, and save it to your Watch.

It works inside your own chat, so each workout can fit what Claude or ChatGPT already knows about you, like your level and your goals.

Apple's `.workout` format is closed and undocumented, so a big part of the work was decoding it. I used 20 real exports, and my code can write each one again, byte for byte.
