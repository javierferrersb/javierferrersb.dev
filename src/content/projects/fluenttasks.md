---
title: FluentTasks
summary: A native Google Tasks app for Windows
year: "2026"
period: Feb 2026 – Mar 2026
group: personal
order: 3
figure: tasks
built: [C#, .NET 10, WinUI 3, Google Tasks API]
links:
  - { label: Microsoft Store, href: "https://apps.microsoft.com/detail/9pjxbn8816ff" }
  - { label: Website, href: "https://fluenttasks.javierferrersb.dev" }
  - { label: Code, href: "https://github.com/javierferrersb/FluentTasks" }
shots:
  - { src: ../../assets/projects/fluenttasks-list.png, alt: A task list in FluentTasks }
  - { src: ../../assets/projects/fluenttasks-details.png, alt: "The details of a task, with a due date and notes" }
  - { src: ../../assets/projects/fluenttasks-search.png, alt: A search in a task list }
details:
  - name: Structure
    text: "Three projects keep the task models, the Google API and the interface apart. The interface follows MVVM, and gets its services through dependency injection."
  - name: Sync
    text: "It syncs every five minutes, and two seconds after your last change. So a few quick edits become one sync."
  - name: Safe updates
    text: "An update in Google Tasks replaces the whole task. So the app reads the task first, changes only its own fields, and sends all of it back. Nothing that it does not show gets lost."
---

Google has no desktop app for Google Tasks, so I built the one I wanted for Windows. It is fully native, it looks at home on Windows 11, and it keeps your lists in sync in the background.

You can drag tasks into order, nest subtasks and give each list its own icon. It also speaks more than 40 languages.

It is open source, and you can get it from the Microsoft Store.
