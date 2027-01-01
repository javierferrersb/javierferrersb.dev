---
title: Reading basketball shots
summary: Classifies shots from a wearable sensor and video
short: Shot types from a sensor and video
year: "2025"
period: Jan 2025 – Apr 2025
context: The University of Texas at Austin
label: Group of 4
group: university
order: 11
figure: basketball
built: [Python, scikit-learn, TensorFlow, PyTorch, MediaPipe, OpenCV]
details:
  - name: Sensor
    text: "The phone records acceleration and rotation. We trained a random forest on statistics and frequencies from short windows of the signal, and a convolutional network on the signal itself."
  - name: Video
    text: "MediaPipe finds 33 points of the body in each frame. A second random forest tells the shots apart from those points, about as well as the sensor models."
  - name: Evaluation
    text: "We also left one player out of the training and tested on that player. That is how we found that the models do not work well for new players."
  - name: What did not work
    text: "We tried to learn from video and sensor together, with a ResNet-18 and an LSTM. With contrastive learning, it reached only 60%."
---

Can a wearable sensor and a camera give useful feedback to basketball players and coaches? Four of us put a phone in an armband to record how the arm moves, filmed the shots, and built a small tool to mark where each shot starts and ends.

The models tell layups, mid-range shots and three-pointers apart with about 85% accuracy, but only for players they already know. With a new player they did much worse, because everyone shoots in their own way.

We also tried to measure skill. The steadier the model's confidence was from shot to shot, the better the player tended to be.
