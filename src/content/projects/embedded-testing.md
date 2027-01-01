---
title: Testing ChatGPT on embedded systems
summary: How far AI-written code gets on real hardware
short: AI-written code on real hardware
year: "2024"
period: Aug 2024 – Dec 2024
context: The University of Texas at Austin
label: Group of 3
group: university
order: 12
figure: chip
built: [C, C++, STM32F401, STM32 HAL, Ceedling, Unity]
details:
  - name: Hardware
    text: "Our board has six inputs, four outputs and two PWM signals, and an H-bridge that drives a 24 V motor with an encoder."
  - name: Tests on the chip
    text: "Our C++ class works like JUnit, and sends each result to the computer over USB. The tests cover every statement and every path. For functions with only on and off inputs, they cover every combination."
  - name: Tests on the computer
    text: "ChatGPT wrote unit tests for Ceedling and Unity, but its mocks of the hardware calls were always wrong."
  - name: Design
    text: "For four relays that switch in sequence, the best answer was a state machine. ChatGPT wrote a long chain of conditions, and some of them could never run."
---

Can ChatGPT write and test code for real hardware without help? Three of us tried it on an STM32F401 microcontroller, with our own circuit board and a motor to control.

It did well with simple functions. But when the code touched the pins of the chip, the tests it wrote were always wrong. The fix was to have it take the hardware calls out, so that each function returns its outputs as plain data. After that, its tests worked.

Our conclusion was that ChatGPT helps, but a person still has to check its work.
