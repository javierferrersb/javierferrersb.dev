---
title: Teaching a robot to grasp cloth
summary: Reinforcement learning against inverse kinematics
short: A robot arm that learns from images
year: "2025"
period: Jan 2025 – May 2025
context: The University of Texas at Austin
group: university
order: 12
figure: cloth
built: [Python, PyTorch, Stable-Baselines3, Robosuite, MuJoCo, OpenCV, Optuna]
shots:
  - { src: ../../assets/projects/cloth-flat.png, alt: The simulated robot arm above a flat piece of cloth }
  - { src: ../../assets/projects/cloth-folded.png, alt: The same cloth, partly folded }
  - { src: ../../assets/projects/cloth-camera.png, alt: "What the robot sees: a clean image, a brighter one, and a noisy one" }
details:
  - name: Simulation
    text: "The cloth is a 5 × 5 grid of flexible elements in MuJoCo. Robosuite removed the tags that make it soft, so I changed how it reads its models."
  - name: Controller
    text: "OpenCV finds a corner of the cloth in the camera image. Inverse kinematics then moves the arm above it, down, and up again."
  - name: Agent
    text: "A convolutional network trained with PPO for 300,000 steps. It sees only a 256 × 256 image, and gets rewards when it comes near the cloth, touches it and lifts it. Optuna chose the training settings."
  - name: Speed
    text: "The agent needed 120 to 190 steps for a lift, and the controller 250."
---

Cloth is hard for a robot, because it folds and slips when you touch it. I compared two ways for a simulated robot arm to pick up a piece of cloth: a controller with fixed steps, and an agent that learns by itself from camera images.

At first the agent sometimes learned to cheat. It slammed the cloth against the table, which broke the simulation and gave it the reward for a lift. I had to tune the cloth, and limit where the arm could move, to keep it honest.

With a clean camera image, the agent picked up the cloth 85% of the time and the controller 80%. With a very noisy one, it was 60% against 40%.
