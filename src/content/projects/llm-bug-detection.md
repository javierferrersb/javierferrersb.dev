---
title: LLMs vs. static bug detectors
summary: Which one finds more bugs in Java code
year: "2025"
period: Feb 2025 – May 2025
context: The University of Texas at Austin
label: Group project
group: university
order: 10
figure: bugs
built: [Python, LM Studio, SonarQube, Docker, GPT-4o, DeepSeek, Gemma, Mistral, Llama]
details:
  - name: Programs
    text: "GPT-4o, Claude 3.7 and Gemini 2.0 wrote the programs, from 10 to 220 lines long. The bugs are of six kinds, such as concurrency, null pointers and security."
  - name: Pipeline
    text: "A Python script gave the same prompt to four open models in LM Studio, and read their answers as JSON. We gave it to GPT-4o by hand. SonarQube ran in Docker."
  - name: Scoring
    text: "ChatGPT compared each of the 120 reports with the list of known bugs, and we checked its work."
  - name: False alarms
    text: "GPT-4o reported 4 bugs that were not there, and SonarQube 94. Many of those were advice about style."
---

We had language models write 20 Java programs with 80 bugs in them, then compared several large language models with SonarQube, a static analysis tool.

- GPT-4o found the most bugs, at 58.75%.
- Mistral and Gemma, two open models that we ran locally, found 52.5% and 48.75%.
- SonarQube found 7.5%, and focused on style and optimisation.
