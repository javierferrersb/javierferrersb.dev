---
title: Slack to Spotify
summary: Adds the songs people recommend in Slack to a playlist
short: Songs from Slack to a playlist
year: "2025"
period: Feb 2025
group: personal
order: 7
figure: equaliser
built: [Python, Flask, Slack API, Spotify API]
links:
  - { label: Code, href: "https://github.com/javierferrersb/slack-spotify-playlist-bot" }
details:
  - name: Events
    text: "Slack sends each message to a small Flask server, which checks Slack’s signature first."
  - name: Search
    text: "The first line is split into title and artist, and each one has its own filter in the Spotify search. The bot adds the first result."
  - name: Login
    text: "The Spotify library kept its token in a file, which gave me trouble when I deployed the bot. So I wrote my own cache, which keeps the token in an environment variable."
---

In Texas I was in a student organisation with a Slack channel for the song you were listening to right now. People posted a title and an artist all day, and I wanted all those songs in one place.

So I built a bot that collects them in a Spotify playlist. When you post a song, it reacts with an hourglass while it searches, and with a check mark when the song is in the playlist. It skips replies in threads, so people can still talk about a song.
