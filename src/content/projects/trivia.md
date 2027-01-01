---
title: Trivia App
summary: A trivia game with over 6,000 visitors
year: "2022"
period: Jun 2022 – Jul 2022
group: personal
order: 8
figure: trivia
built: [Next.js, TypeScript, Material Web, PWA]
links:
  - { label: Play, href: "https://trivia.javierferrersb.dev" }
  - { label: Microsoft Store, href: "https://apps.microsoft.com/detail/9pgp0k5fgxgz" }
  - { label: Code, href: "https://github.com/javierferrersb/trivia" }
shots:
  - src: ../../assets/projects/trivia-question.png
    alt: A question with four answers
  - src: ../../assets/projects/trivia-score.png
    alt: A perfect score, with confetti
  - src: ../../assets/projects/trivia-start.png
    alt: The start page, where you choose a topic
details:
  - name: Installable
    text: "A web manifest and a service worker let you install the site like an app."
  - name: Quiz state
    text: "One reducer holds the whole quiz. When you go back through the questions at the end, your answers stay as they were."
  - name: Errors
    text: "A request to the question database stops after ten seconds. A slow network, a wrong reply and an empty topic each have their own message."
  - name: Interface
    text: "It uses Google’s Material Web components, and loads each one only when a screen needs it."
---

Pick a topic, answer five questions, and get confetti if you know them all. The questions come from the Open Trivia Database.

It is a web app that installs like a native one, so I could put the same code on the Microsoft Store. It has had over 6,000 visitors, from places as far apart as the USA, Kenya, Belgium, Nigeria and Australia.
