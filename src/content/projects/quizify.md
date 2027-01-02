---
title: Quizify
summary: A desktop app to write, schedule and grade quizzes
short: A desktop app for quizzes
year: "2022"
period: Feb 2022 – Jun 2022
context: Universitat Politècnica de València
label: Group of 4
group: university
order: 17
figure: exam
built: [C#, .NET 6, WPF, Entity Framework, SQL Server]
shots:
  - src: ../../assets/projects/quizify-question.png
    alt: A student answers a question against the clock
  - src: ../../assets/projects/quizify-list.png
    alt: The questions that a teacher has written
  - src: ../../assets/projects/quizify-marking.png
    alt: A teacher marks an answer
  - src: ../../assets/projects/quizify-answers.png
    alt: What the class answered to a question
details:
  - name: Layers
    text: "The interface, the rules and the data are separate. The rules reach the SQL Server database only through one interface, with Entity Framework behind it."
  - name: Life of a quiz
    text: "Each state is its own class: draft, published, active, finished and graded. The state decides what can happen next, so nobody can grade a quiz that is still open."
  - name: Questions
    text: "Open, true or false, multiple choice and matching questions share one base class. A quiz can take a random question from a bank."
---

The whole life of an exam in one desktop app. Teachers write the questions, open the quiz and mark it, and students take it against the clock. At the end, the statistics show how it went.

Four of us built it for a university course, as team Dunder Mifflin. It works in Spanish and English, and it has a dark mode for late nights of marking.
