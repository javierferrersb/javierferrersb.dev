---
title: Hércules
summary: Bachelor's thesis project
year: "2023"
period: Jan 2023 – Jul 2023
context: Universitat Politècnica de València
group: university
order: 14
figure: ranking
built: [TypeScript, Next.js, Tailwind CSS, Express, Prisma, MySQL, Docker, Vitest]
shots:
  - src: ../../assets/projects/hercules-class.png
    alt: The schedule of a padel class
  - src: ../../assets/projects/hercules-booking.png
    alt: The free hours of a tennis court
  - src: ../../assets/projects/hercules-league.png
    alt: A football league with its teams and rounds
details:
  - name: Bookings
    text: "Everything needs the same courts. So one table holds the time slots of every court, and a booking, a class or a match each takes a slot from it."
  - name: Leagues
    text: "The rounds come from the circle method: one team stays in its place and the others rotate, so each round has new pairs."
  - name: Shared types
    text: "The site and the API live in one repository and share their Zod schemas. So both check the same data in the same way."
  - name: Access
    text: "Members, managers, instructors and referees each have their own part of the site. The API checks a signed token (JWT) on protected routes."
  - name: Tests
    text: "The API tests run against a real MySQL database in Docker, which is emptied before each test."
---

I played in my university's tennis league. The sports website was hard to use on a phone, and after every match we wrote the result down with pen and paper, so the ranking could be days late.

For my bachelor's thesis I built the platform I wished we had. You can book a court, join a class or sign up a team for a league, and the results go straight into the ranking. I also made the component library, following Material Design 3.

It got a 9.5 out of 10.
