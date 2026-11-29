# Lingo Daily

A small daily-vocabulary app for Japanese and French. No build step, no dependencies.

## Run it

```
python -m http.server 8080
```

Then open http://localhost:8080. (Opening `index.html` directly also mostly works, but some browsers block saving progress on `file://` pages.)

## Install it like an app

Lingo Daily is a Progressive Web App (PWA): it has an icon, opens full-screen, and works offline once loaded.

- **Computer (Chrome/Edge):** open the app, then click the install icon in the address bar (or menu → *Install Lingo Daily*).
- **Android (Chrome):** menu ⋮ → *Add to Home screen* / *Install app*.
- **iPhone (Safari):** Share → *Add to Home Screen*.

Phones can only install it from an **https://** address. `localhost` works only on the computer running the server. To use it on your phone, host the folder somewhere free with HTTPS, such as GitHub Pages, Netlify or Cloudflare Pages. It's just static files.

Progress is stored on each device separately, so your phone and computer each keep their own streak.

Installed copies check for new files every time they open online, so pushed changes show up right away. If you add a new file, add it to `FILES` in `sw.js` and bump `CACHE` (for example `lingo-daily-v5`) so it's available offline.

## How it works

- Each day you get a lesson: a few **new words** (default 5, change it on the home screen) plus **reviews** of words that are due.
- New words are shown first as cards with pronunciation, then quizzed both ways (meaning → word and word → meaning).
- Words you miss come back at the end of the lesson and again tomorrow. Words you get right come back after 1, 3, 7, 14, 30, then 60 days (simple spaced repetition).
- Streak, XP and progress are saved in your browser's `localStorage`, separately for each language.
- Pronunciation uses your browser's built-in text-to-speech. If you don't hear Japanese or French, install that language's voice in your OS speech settings.
- Keyboard: `1`–`4` to answer, `Enter` to continue.

## Phrases & questions

A second section with 60 everyday phrases per language (`phrases.js`), grouped by situation: meeting people, common questions, getting around, eating out, shopping, when you get stuck, small talk and emergencies.

- It has its own daily lesson: 3 new phrases a day plus reviews, using the same spaced repetition as words.
- Besides "what does this mean?" and "how do you say…?", phrases get a **listening** question: you hear the phrase without seeing it, then pick the meaning.
- **Browse the phrasebook** lists every phrase with audio, whether you've learned it yet or not.

## Crossword

The home screen has a crossword built from your words, with each word's English meaning as its clue. A new grid is generated every time (`crossword.js`).

- It uses words you've learned. If you know fewer than 15, it fills in with the words coming up next.
- **Japanese:** one kana per square. An on-screen kana bank holds every kana in the puzzle plus a few decoys, so you don't need a Japanese keyboard.
- **French:** no articles, accents or spaces, like printed French crosswords (*le pain* → `PAIN`, *l'école* → `ECOLE`). Multi-word phrases are skipped. You can type on your own keyboard too, and use the arrow keys to move.
- When you fill in a word correctly, it turns green and is read aloud. Tap it (or the speaker by its clue) to hear it again.
- **Check** marks wrong squares in red. **Reveal word** fills in the current word. Each word you solve without revealing earns 5 XP.

## Adding words

There are about 295 beginner words per language, in 14 groups: greetings, numbers, food, people, body, places, everyday things, animals & nature, time, days of the week, verbs, adjectives, colors, and question words. At 5 new words a day, that's about two months per language.

To add more, edit `words.js`. Add rows to any group, or add a new group. Lessons rotate through the groups 5 words at a time (5 greetings, then 5 numbers, then 5 food words, …). Within a group, words are taught in the order listed. Keep each English meaning unique within a language, so quiz answers aren't ambiguous.
