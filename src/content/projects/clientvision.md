---
title: ClientVision
summary: Meeting preparation for consultants, built in six hours
short: Meeting preparation for consultants
year: "2025"
period: Oct 2025
context: CDTM Valencia Hackathon
label: Group project
group: personal
order: 6
figure: calendar
built: [React, Node.js, Express, MongoDB, GPT-4o mini, Tavily API]
links:
  - { label: Code, href: "https://github.com/javierferrersb/cdtm-hackathon" }
shots:
  - src: ../../assets/projects/clientvision-meetings.png
    alt: The upcoming meetings, with the person and the company of each one
  - src: ../../assets/projects/clientvision-briefing.png
    alt: The briefing for a meeting, about the person and the company
  - src: ../../assets/projects/clientvision-assistant.png
    alt: The assistant answers a question about the meeting
details:
  - name: Research
    text: "It searches the web for the person and the company at the same time, with Tavily. GPT-4o mini turns the results into structured data."
  - name: Briefing
    text: "A second request combines both into a short summary and five tips."
  - name: Cache
    text: "Each briefing is saved in MongoDB, so to open it again costs no new search."
  - name: Assistant
    text: "It runs a new search for each question, and gives the results to the model together with the details of the meeting."
---

At a hackathon in Valencia, my team and I had six hours to help consultants who walk into a meeting with someone they have never met.

ClientVision reads your Google Calendar, finds out who you are about to meet and what their company does, and writes you a short briefing with tips for the conversation. If you still have a question, an assistant searches the web for you.

The people and companies in the screenshots are invented.
