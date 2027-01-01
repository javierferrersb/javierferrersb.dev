---
title: Cornershot
summary: A fast screenshot tool for Windows
year: "2026"
period: Dec 2026
group: personal
order: 2
figure: capture
built: [Rust, Win32, Direct2D, DirectComposition]
links:
  - { label: Microsoft Store, href: "https://apps.microsoft.com/detail/9nv6cb3b7097" }
  - { label: Download, href: "https://github.com/javierferrersb/cornershot/releases/latest" }
  - { label: Code, href: "https://github.com/javierferrersb/cornershot" }
shots:
  - src: ../../assets/projects/cornershot-markup.png
    dark: ../../assets/projects/cornershot-markup-dark.png
    alt: The editor, with an arrow and a text on a picture
  - { src: ../../assets/projects/cornershot-area.png, alt: An area of the screen that is ready to capture }
  - { src: ../../assets/projects/cornershot-window.png, alt: A captured window with round corners and a shadow }
  - { src: ../../assets/projects/cornershot-video.png, alt: "The video editor, where you cut the start and the end" }
details:
  - name: Capture
    text: "GDI, the old way to read the screen, was the fastest in my tests, also when all processor cores were busy. A window that others cover, or a display with HDR, uses the newer Windows.Graphics.Capture."
  - name: No delay
    text: "The numbers beside the crosshair are part of the pointer picture, and the display hardware moves the pointer. A window that follows it would always be one frame late."
  - name: Video
    text: "Each frame goes from the capture to the encoder on the graphics card, and never through the memory of the processor."
  - name: Subject
    text: "A small U-2-Net model finds the person or object in a picture. It is inside the program and runs on your computer, so no picture leaves it."
---

You press a shortcut and drag. The picture floats in the corner of the screen, and you can drag it into any app or click it to mark it up. If you ignore it, it goes to your folder.

It also records video, and copies the text in a picture, or only the person or object in it. You can choose between two themes, Cupertino and Redmond.

It is free and open source, for Windows 11.
