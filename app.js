(() => {
  'use strict';

  // ---------- config ----------
  const STORE_KEY = 'lingo-daily-v1';
  // Days until the next review, indexed by "box" (how well you know a word).
  // A missed word drops to box 0 and comes back tomorrow.
  const INTERVALS = [1, 1, 3, 7, 14, 30, 60];
  const MAX_BOX = INTERVALS.length - 1;
  const MAX_REVIEWS = 20;
  const PRACTICE_SIZE = 10;
  const XP_PER_CORRECT = 10;

  const LANGS = {
    ja: { name: 'Japanese', label: '日本語', voice: 'ja-JP', mark: 'あ' },
    fr: { name: 'French', label: 'Français', voice: 'fr-FR', mark: 'Fr' },
  };

  // ---------- dates ----------
  const pad = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (key, n) => {
    const [y, m, d] = key.split('-').map(Number);
    return dayKey(new Date(y, m - 1, d + n));
  };

  // ---------- state (saved in localStorage) ----------
  function loadState() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { /* ignore */ }
    const s = Object.assign({ lang: 'ja', perDay: 5, streak: 0, lastDay: null, xp: 0, progress: {} }, saved || {});
    for (const l of Object.keys(LANGS)) {
      s.progress[l] = Object.assign({ cards: {}, lastLesson: null, lastPhraseLesson: null }, s.progress[l]);
    }
    if (!LANGS[s.lang]) s.lang = 'ja';
    return s;
  }
  const state = loadState();
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

  // Two decks per language: single words, and phrases/questions.
  // Both share the same progress map (their ids never overlap).
  const words = (l = state.lang) => window.WORDS[l];
  const phrases = (l = state.lang) => window.PHRASES[l];
  const deckItems = (deck = 'words', l = state.lang) => (deck === 'phrases' ? phrases(l) : words(l));
  const cards = (l = state.lang) => state.progress[l].cards;
  const findWord = id => {
    const l = id.slice(0, 2);
    return words(l).find(w => w.id === id) || phrases(l).find(w => w.id === id);
  };
  const learnedWords = (deck = 'words', l = state.lang) => deckItems(deck, l).filter(w => cards(l)[w.id]);
  const unseenWords = (deck = 'words', l = state.lang) => deckItems(deck, l).filter(w => !cards(l)[w.id]);
  const PHRASES_PER_LESSON = 3;
  const lastLessonKey = deck => (deck === 'phrases' ? 'lastPhraseLesson' : 'lastLesson');
  function dueWords(deck = 'words', l = state.lang) {
    const today = dayKey(), c = cards(l);
    return deckItems(deck, l)
      .filter(w => c[w.id] && c[w.id].due <= today)
      .sort((a, b) => (c[a.id].due < c[b.id].due ? -1 : 1));
  }
  function currentStreak() {
    const today = dayKey();
    return state.lastDay === today || state.lastDay === addDays(today, -1) ? state.streak : 0;
  }

  // ---------- helpers ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const speakerIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  const speakBtn = (w, cls = 'speak') => `<button class="${cls}" data-action="say" data-id="${esc(w.id)}" aria-label="Play pronunciation">${speakerIcon}</button>`;

  // ---------- pronunciation (browser text-to-speech) ----------
  let voices = [];
  const hasSpeech = 'speechSynthesis' in window;
  if (hasSpeech) {
    voices = speechSynthesis.getVoices();
    speechSynthesis.onvoiceschanged = () => { voices = speechSynthesis.getVoices(); };
  }
  // queue = true plays after whatever is already playing instead of cutting it off.
  function speak(word, queue = false) {
    if (!hasSpeech || !word) return;
    const code = LANGS[word.lang].voice;
    const u = new SpeechSynthesisUtterance(word.say);
    u.lang = code;
    u.rate = 0.85;
    const v = voices.find(v => v.lang.replace('_', '-').toLowerCase() === code.toLowerCase())
           || voices.find(v => v.lang.toLowerCase().startsWith(word.lang));
    if (v) u.voice = v;
    if (!queue) speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  // ---------- lessons ----------
  let screen = 'home';
  let lesson = null;

  function buildLesson(mode, deck = 'words') {
    const perLesson = deck === 'phrases' ? PHRASES_PER_LESSON : state.perDay;
    const fresh = mode === 'practice' ? [] : unseenWords(deck).slice(0, perLesson);
    const reviews = mode === 'practice'
      ? shuffle(learnedWords(deck)).slice(0, PRACTICE_SIZE)
      : dueWords(deck).slice(0, MAX_REVIEWS);

    // Phrases also get a listening question: hear it, pick the meaning.
    const reviewDirs = deck === 'phrases' && hasSpeech ? ['to-en', 'from-en', 'listen'] : ['to-en', 'from-en'];
    const pickDir = () => reviewDirs[Math.floor(Math.random() * reviewDirs.length)];

    // Round 1: meaning of each new item + one question per review item.
    // Round 2: new items again, the other way round (English -> target),
    //          plus (phrases) a listening question.
    const round1 = [
      ...fresh.map(w => ({ w, dir: 'to-en' })),
      ...reviews.map(w => ({ w, dir: pickDir() })),
    ];
    const round2 = fresh.flatMap(w => [
      { w, dir: 'from-en' },
      ...(deck === 'phrases' && hasSpeech ? [{ w, dir: 'listen' }] : []),
    ]);

    return {
      mode, deck, fresh, reviews,
      queue: [...shuffle(round1), ...shuffle(round2)],
      introIndex: 0,
      done: 0,
      attempts: 0,
      correct: 0,
      missed: new Set(),
    };
  }

  function makeOptions(q) {
    const pool = deckItems(q.w.deck, q.w.lang).filter(x => x.id !== q.w.id && x.meaning !== q.w.meaning);
    const sameCat = shuffle(pool.filter(x => x.cat === q.w.cat));
    const others = shuffle(pool.filter(x => x.cat !== q.w.cat));
    const picks = [...sameCat, ...others].slice(0, 3);
    return shuffle([q.w, ...picks]);
  }

  function startLesson(mode, deck = 'words') {
    lesson = buildLesson(mode, deck);
    if (!lesson.queue.length) return;
    screen = lesson.fresh.length ? 'intro' : 'quiz';
    render();
  }

  function finishLesson() {
    const today = dayKey();
    const c = cards();
    if (lesson.mode !== 'practice') {
      for (const w of [...lesson.fresh, ...lesson.reviews]) {
        const card = c[w.id] || { box: 0 };
        card.box = lesson.missed.has(w.id) ? 0 : Math.min(card.box + 1, MAX_BOX);
        card.due = addDays(today, INTERVALS[card.box]);
        c[w.id] = card;
      }
      state.progress[state.lang][lastLessonKey(lesson.deck)] = today;
    }
    lesson.xp = lesson.correct * XP_PER_CORRECT;
    state.xp += lesson.xp;
    if (state.lastDay !== today) {
      state.streak = state.lastDay === addDays(today, -1) ? state.streak + 1 : 1;
      state.lastDay = today;
    }
    save();
    screen = 'done';
    render();
  }

  // ---------- screens ----------
  const app = document.getElementById('app');

  let lastScreen = null;
  function render() {
    document.body.dataset.lang = state.lang;
    ({ home: renderHome, intro: renderIntro, quiz: renderQuiz, done: renderDone, list: renderList, xword: renderXword, phrases: renderPhrases })[screen]();
    if (screen !== lastScreen || screen !== 'xword') window.scrollTo(0, 0);
    lastScreen = screen;
  }

  function renderHome() {
    const L = LANGS[state.lang];
    const today = dayKey();
    const total = words().length;
    const learned = learnedWords().length;
    const due = dueWords().length;
    const fresh = Math.min(state.perDay, unseenWords().length);
    const doneToday = state.progress[state.lang].lastLesson === today;

    let hero;
    if (!doneToday && (fresh || due)) {
      const parts = [];
      if (fresh) parts.push(plural(fresh, 'new word'));
      if (due) parts.push(plural(Math.min(due, MAX_REVIEWS), 'review'));
      hero = `
        <span class="label">Today's ${esc(L.name)} lesson</span>
        <h2>${parts.join(' · ')}</h2>
        <p class="muted">About ${Math.max(1, Math.round((fresh * 2 + Math.min(due, MAX_REVIEWS)) * 6 / 60))} min</p>
        <button class="btn primary" data-action="start">Start lesson</button>`;
    } else if (due) {
      hero = `
        <span class="label">Reviews waiting</span>
        <h2>${plural(due, 'word')} to review</h2>
        <button class="btn primary" data-action="start">Review now</button>`;
    } else if (fresh) {
      hero = `
        <span class="label">Today</span>
        <h2>Done for today ✓</h2>
        <p class="muted">Come back tomorrow to review and keep your streak going.</p>
        <button class="btn" data-action="start">Learn ${plural(fresh, 'more word')}</button>
        ${learned ? '<button class="btn link" data-action="practice">Practice old words</button>' : ''}`;
    } else {
      hero = `
        <span class="label">Today</span>
        <h2>You've learned every word 🎉</h2>
        <p class="muted">Add more to <code>words.js</code>, or keep practicing.</p>
        <button class="btn primary" data-action="practice">Practice</button>`;
    }

    app.innerHTML = `
      <header class="topbar">
        <div class="brand"><div class="brand-mark">${esc(L.mark)}</div><h1>Lingo Daily</h1></div>
        <div class="lang-switch" role="tablist">
          ${Object.entries(LANGS).map(([k, v]) =>
            `<button class="${k === state.lang ? 'on' : ''}" data-action="lang" data-lang="${k}" role="tab" aria-selected="${k === state.lang}">${esc(v.label)}</button>`).join('')}
        </div>
      </header>

      <section class="stats">
        <div class="stat"><b>🔥 ${currentStreak()}</b><span>day streak</span></div>
        <div class="stat"><b>${learned}</b><span>words learned</span></div>
        <div class="stat"><b>${state.xp}</b><span>total XP</span></div>
      </section>

      <section class="card hero">${hero}</section>

      <section class="card hero">${phraseCard()}</section>

      <section class="card hero">
        <span class="label">Practice</span>
        <h2>Crossword</h2>
        <p class="muted">Fill in the ${esc(L.name)} words. The clues are their meanings.</p>
        <button class="btn" data-action="xword">${xword && xword.lang === state.lang && !xword.done ? 'Continue crossword' : 'Play a crossword'}</button>
      </section>

      <section class="card">
        <div class="row between">
          <span class="muted">${esc(L.name)} progress</span>
          <span><b>${learned}</b> / ${total}</span>
        </div>
        <div class="progress-mini" style="margin-top:10px"><i style="width:${(learned / total) * 100}%"></i></div>
        ${learned ? '<button class="btn small" style="margin-top:14px" data-action="list">See my words</button>' : ''}
      </section>

      <section class="card settings">
        <label class="row between">
          <span>New words per day</span>
          <select id="perDay">
            ${[3, 5, 8, 10].map(n => `<option value="${n}" ${n === state.perDay ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <div class="row between">
          <span class="muted">Start ${esc(L.name)} over</span>
          <button class="btn small" data-action="reset">Reset</button>
        </div>
      </section>
      ${hasSpeech ? '' : '<p class="muted" style="font-size:13px">Audio pronunciation isn\'t available in this browser.</p>'}
    `;
  }

  function phraseCard() {
    const total = phrases().length;
    const learned = learnedWords('phrases').length;
    const due = dueWords('phrases').length;
    const fresh = Math.min(PHRASES_PER_LESSON, unseenWords('phrases').length);
    const doneToday = state.progress[state.lang].lastPhraseLesson === dayKey();
    let title, button;
    if (!doneToday && (fresh || due)) {
      const parts = [];
      if (fresh) parts.push(plural(fresh, 'new phrase'));
      if (due) parts.push(plural(Math.min(due, MAX_REVIEWS), 'review'));
      title = parts.join(' · ');
      button = `<button class="btn primary" data-action="pstart">Start phrases</button>`;
    } else if (due) {
      title = `${plural(due, 'phrase')} to review`;
      button = `<button class="btn primary" data-action="pstart">Review phrases</button>`;
    } else if (fresh) {
      title = 'Phrases done for today ✓';
      button = `<button class="btn" data-action="pstart">Learn ${plural(fresh, 'more phrase')}</button>`;
    } else {
      title = 'You know every phrase 🎉';
      button = `<button class="btn" data-action="ppractice">Practice phrases</button>`;
    }
    return `
      <span class="label">Phrases &amp; questions · ${learned} / ${total}</span>
      <h2>${title}</h2>
      <p class="muted">Everyday sentences, like asking where the station is. Includes listening practice.</p>
      ${button}
      <button class="btn link" data-action="plist">Browse the phrasebook</button>`;
  }

  function renderPhrases() {
    const c = cards();
    const byCat = {};
    for (const p of phrases()) (byCat[p.cat] ||= []).push(p);
    app.innerHTML = `
      <div class="lesson-top">
        <button class="icon-btn" data-action="home" aria-label="Back">←</button>
        <h1>${esc(LANGS[state.lang].name)} phrasebook</h1>
      </div>
      <p class="muted" style="font-size:14px">Tap the speaker to hear any phrase. Dots show the ones you've learned.</p>
      <section class="card">
        ${Object.entries(byCat).map(([cat, list]) => `
          <div class="cat-title">${esc(cat)}</div>
          <div class="word-list">
            ${list.map(p => `
              <div class="word-row phrase-row">
                ${speakBtn(p)}
                <div class="w">
                  <b>${esc(p.main)}</b>
                  ${p.sub ? `<small>${esc(p.sub)}</small>` : ''}
                  ${p.note ? `<small>${esc(p.note)}</small>` : ''}
                  <div class="m-inline">${esc(p.meaning)}</div>
                </div>
                ${c[p.id] ? `<div class="dots" title="Strength">${Array.from({ length: MAX_BOX }, (_, i) => `<i class="${i < c[p.id].box ? 'on' : ''}"></i>`).join('')}</div>` : ''}
              </div>`).join('')}
          </div>`).join('')}
      </section>
    `;
  }

  function lessonTop() {
    const total = lesson.done + lesson.queue.length;
    const pct = screen === 'intro' ? 0 : (lesson.done / total) * 100;
    return `
      <div class="lesson-top">
        <button class="icon-btn" data-action="quit" aria-label="Quit lesson">✕</button>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>`;
  }

  const bigClass = w => (w.main.length > 8 ? 'big long' : 'big');

  function renderIntro() {
    const w = lesson.fresh[lesson.introIndex];
    const last = lesson.introIndex === lesson.fresh.length - 1;
    app.innerHTML = `
      ${lessonTop()}
      <span class="label">New ${lesson.deck === 'phrases' ? 'phrase' : 'word'} ${lesson.introIndex + 1} of ${lesson.fresh.length}</span>
      <section class="card word-card">
        <span class="chip">${esc(w.cat)}</span>
        <div class="${bigClass(w)}">${esc(w.main)}</div>
        ${w.sub ? `<div class="sub">${esc(w.sub)}</div>` : ''}
        ${speakBtn(w)}
        <div class="meaning">${esc(w.meaning)}</div>
        ${w.note ? `<div class="sub" style="font-size:14px">${esc(w.note)}</div>` : ''}
      </section>
      <div class="spacer"></div>
      <button class="btn primary" data-action="next">${last ? "Got it — let's practice" : (lesson.deck === 'phrases' ? 'Next phrase' : 'Next word')}</button>
    `;
    speak(w);
  }

  function renderQuiz() {
    const q = lesson.queue[0];
    if (!q.options) q.options = makeOptions(q);
    const toEn = q.dir === 'to-en';
    const listen = q.dir === 'listen';
    const showMeanings = toEn || listen; // answer options are English meanings

    let prompt;
    if (toEn) {
      prompt = `<span class="label">What does this mean?</span>
         <section class="card word-card">
           <div class="${bigClass(q.w)}">${esc(q.w.main)}</div>
           ${q.w.sub ? `<div class="sub">${esc(q.w.sub)}</div>` : ''}
           ${speakBtn(q.w)}
         </section>`;
    } else if (listen) {
      prompt = `<span class="label">Listen. What does it mean?</span>
         <section class="card word-card">
           ${speakBtn(q.w, 'speak huge')}
           ${q.answered
             ? `<div class="${bigClass(q.w)}">${esc(q.w.main)}</div>${q.w.sub ? `<div class="sub">${esc(q.w.sub)}</div>` : ''}`
             : '<div class="sub">Tap to hear it again</div>'}
         </section>`;
    } else {
      prompt = `<span class="label">How do you say this in ${esc(LANGS[q.w.lang].name)}?</span>
         <section class="card word-card"><div class="big en">“${esc(q.w.meaning)}”</div></section>`;
    }

    const options = q.options.map((o, i) => {
      let cls = 'option';
      if (q.answered) {
        if (o.id === q.w.id) cls += ' correct';
        else if (i === q.chosen) cls += ' wrong';
      }
      const text = showMeanings
        ? esc(o.meaning)
        : `${esc(o.main)}${o.lang === 'ja' && o.sub ? `<span class="opt-sub">${esc(o.sub)}</span>` : ''}`;
      return `<button class="${cls}" data-action="answer" data-i="${i}" ${q.answered ? 'disabled' : ''}>
                <span class="key">${i + 1}</span><span>${text}</span></button>`;
    }).join('');

    let feedback = '';
    if (q.answered) {
      const answer = `<b>${esc(q.w.main)}</b>${q.w.sub ? ` <span class="muted">(${esc(q.w.sub)})</span>` : ''} = ${esc(q.w.meaning)}`;
      feedback = q.ok
        ? `<section class="feedback good"><h3>Correct!</h3><div>${answer}</div>
             <button class="btn" data-action="continue">Continue</button></section>`
        : `<section class="feedback bad"><h3>Not quite</h3><div>${answer}</div>
             <div class="muted" style="font-size:14px">You'll see this one again at the end.</div>
             <button class="btn" data-action="continue">Continue</button></section>`;
    }

    app.innerHTML = `
      ${lessonTop()}
      ${prompt}
      <div class="options">${options}</div>
      <div class="spacer"></div>
      ${feedback}
    `;
    if (showMeanings && !q.answered) speak(q.w);
    if (q.answered) app.querySelector('[data-action="continue"]').focus();
  }

  function renderDone() {
    const all = [...lesson.fresh, ...lesson.reviews];
    const acc = lesson.attempts ? Math.round((lesson.correct / lesson.attempts) * 100) : 100;
    const title = lesson.mode === 'practice' ? 'Practice complete!' : 'Lesson complete!';
    app.innerHTML = `
      <div class="done-head">
        <div class="emoji">${acc >= 90 ? '🌟' : acc >= 70 ? '👏' : '💪'}</div>
        <h2>${title}</h2>
        <p class="muted">Come back tomorrow for your next words.</p>
      </div>
      <section class="stats">
        <div class="stat"><b>+${lesson.xp}</b><span>XP</span></div>
        <div class="stat"><b>${acc}%</b><span>accuracy</span></div>
        <div class="stat"><b>🔥 ${currentStreak()}</b><span>day streak</span></div>
      </section>
      <section class="card">
        <span class="label">Words in this lesson</span>
        <div class="word-list">
          ${all.map(w => `
            <div class="word-row ${lesson.missed.has(w.id) ? 'missed' : ''}">
              ${speakBtn(w)}
              <div class="w"><b>${esc(w.main)}</b>${w.sub ? `<small>${esc(w.sub)}</small>` : ''}</div>
              <div class="m">${esc(w.meaning)}${lesson.missed.has(w.id) ? '<br><small>review tomorrow</small>' : ''}</div>
            </div>`).join('')}
        </div>
      </section>
      <button class="btn primary" data-action="home">Done</button>
    `;
  }

  function renderList() {
    const c = cards();
    const learned = learnedWords();
    const byCat = {};
    for (const w of learned) (byCat[w.cat] ||= []).push(w);
    const remaining = words().length - learned.length;
    app.innerHTML = `
      <div class="lesson-top">
        <button class="icon-btn" data-action="home" aria-label="Back">←</button>
        <h1>My ${esc(LANGS[state.lang].name)} words</h1>
      </div>
      <section class="card">
        ${Object.entries(byCat).map(([cat, list]) => `
          <div class="cat-title">${esc(cat)}</div>
          <div class="word-list">
            ${list.map(w => `
              <div class="word-row">
                ${speakBtn(w)}
                <div class="w"><b>${esc(w.main)}</b>${w.sub ? `<small>${esc(w.sub)}</small>` : ''}</div>
                <div class="m">${esc(w.meaning)}
                  <div class="dots" title="Strength">${Array.from({ length: MAX_BOX }, (_, i) => `<i class="${i < c[w.id].box ? 'on' : ''}"></i>`).join('')}</div>
                </div>
              </div>`).join('')}
          </div>`).join('')}
      </section>
      ${remaining ? `<p class="muted" style="text-align:center">${plural(remaining, 'word')} still to unlock</p>` : ''}
    `;
  }

  // ---------- crossword ----------
  let xword = null;
  const XP_PER_XWORD_WORD = 5;
  const otherDir = d => (d === 'a' ? 'd' : 'a');

  // The letters that go in the grid. Japanese: one kana per square.
  // French: no article, no accents, single words only (PAIN for "le pain").
  function crosswordCells(w) {
    if (w.lang === 'ja') return [...w.say];
    let s = w.main.replace(/^(le|la|les)\s+/i, '').replace(/^l'/i, '');
    if (/[\s'’?!-]/.test(s)) return null;
    s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    return /^[A-Z]{3,}$/.test(s) ? [...s] : null;
  }

  function newCrossword() {
    // Words you've learned come first; if you know only a few, upcoming
    // words fill in the gaps.
    const learned = shuffle(learnedWords());
    const pool = learned.length >= 15 ? learned : [...learned, ...unseenWords()];
    const entries = pool
      .map(w => ({ cells: crosswordCells(w), clue: w.meaning, word: w }))
      .filter(e => e.cells);
    const puzzle = window.makeCrossword(entries);
    const learnedIds = new Set(learned.map(w => w.id));

    let keys = [];
    if (puzzle) {
      const used = [...new Set(puzzle.words.flatMap(w => w.cells))];
      if (state.lang === 'ja') {
        // A kana bank: every kana in the puzzle plus a few decoys, in kana order.
        const all = [...new Set(words('ja').flatMap(w => [...w.say]))].filter(k => !used.includes(k));
        keys = [...used, ...shuffle(all).slice(0, 6)].sort((a, b) => a.localeCompare(b, 'ja'));
      } else {
        keys = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');
      }
    }

    xword = {
      lang: state.lang,
      puzzle,
      keys,
      fill: new Map(),     // "r,c" -> letter typed
      wrong: new Set(),    // squares marked wrong by Check
      revealed: new Set(), // squares filled in by Reveal
      solved: new Set(),   // indexes of words filled in correctly (locked, playable)
      sel: null,
      dir: 'a',
      msg: '',
      done: false,
      xp: 0,
      newWords: puzzle ? puzzle.words.filter(w => !learnedIds.has(w.word.id)).length : 0,
    };
    if (puzzle) selectWord(0);
  }

  function selectWord(i) {
    const w = xword.puzzle.words[i];
    xword.dir = w.dir;
    xword.sel = w.keys.find(k => !xword.fill.get(k)) || w.keys[0];
  }

  function currentWord() {
    const cell = xword.puzzle.cells.get(xword.sel);
    const i = cell[xword.dir] ?? cell[otherDir(xword.dir)];
    return xword.puzzle.words[i];
  }

  const wordFilled = w => w.keys.every(k => xword.fill.get(k));
  const wordCorrect = w => w.keys.every((k, i) => xword.fill.get(k) === w.cells[i]);

  function clickCell(k) {
    const cell = xword.puzzle.cells.get(k);
    if (xword.sel === k && cell.a !== undefined && cell.d !== undefined) xword.dir = otherDir(xword.dir);
    else if (cell[xword.dir] === undefined) xword.dir = otherDir(xword.dir);
    xword.sel = k;
    const w = currentWord();
    if (xword.solved.has(xword.puzzle.words.indexOf(w))) speak(w.word); // replay a solved word
    render();
  }

  const isLocked = k =>
    xword.revealed.has(k) || xword.puzzle.words.some((w, i) => xword.solved.has(i) && w.keys.includes(k));

  function setCell(k, ch) {
    if (isLocked(k)) return;
    if (ch) xword.fill.set(k, ch); else xword.fill.delete(k);
    xword.wrong.delete(k);
  }

  function typeKey(ch) {
    if (xword.done || !xword.sel) return;
    const w = currentWord();
    setCell(xword.sel, ch);
    xword.msg = '';
    const i = w.keys.indexOf(xword.sel);
    if (i < w.keys.length - 1) xword.sel = w.keys[i + 1];
    else if (wordFilled(w)) jumpToNextWord(w);
    afterChange();
  }

  function backspace() {
    if (xword.done || !xword.sel) return;
    const w = currentWord();
    const k = xword.sel;
    if (xword.fill.get(k) && !isLocked(k)) setCell(k, null);
    else {
      const i = w.keys.indexOf(k);
      if (i > 0) { xword.sel = w.keys[i - 1]; setCell(xword.sel, null); }
    }
    xword.msg = '';
    render();
  }

  function moveSel(dr, dc) {
    if (xword.done || !xword.sel) return;
    xword.dir = dc ? 'a' : 'd';
    let [r, c] = xword.sel.split(',').map(Number);
    for (let step = 0; step < 12; step++) {
      r += dr; c += dc;
      if (xword.puzzle.cells.has(r + ',' + c)) { xword.sel = r + ',' + c; break; }
    }
    if (xword.puzzle.cells.get(xword.sel)[xword.dir] === undefined) xword.dir = otherDir(xword.dir);
    render();
  }

  function jumpToNextWord(from) {
    const list = xword.puzzle.words;
    const start = list.indexOf(from);
    for (let n = 1; n <= list.length; n++) {
      const i = (start + n) % list.length;
      if (!wordFilled(list[i])) return selectWord(i);
    }
  }

  function afterChange() {
    const p = xword.puzzle;
    // Play each word the moment it's filled in correctly.
    // One letter can finish two crossing words; read them one after the other.
    let first = true;
    p.words.forEach((w, i) => {
      if (!xword.solved.has(i) && wordCorrect(w)) {
        xword.solved.add(i);
        speak(w.word, !first);
        first = false;
      }
    });

    if (p.words.every(wordCorrect)) {
      xword.done = true;
      const clean = p.words.filter(w => !w.keys.some(k => xword.revealed.has(k))).length;
      xword.xp = clean * XP_PER_XWORD_WORD;
      state.xp += xword.xp;
      save();
    } else if (p.words.every(wordFilled)) {
      xword.msg = 'Every square is filled, but some letters are wrong. Tap Check to see which.';
    }
    render();
  }

  function checkCrossword() {
    let wrong = 0;
    for (const [k, cell] of xword.puzzle.cells) {
      const v = xword.fill.get(k);
      if (v && v !== cell.ch) { xword.wrong.add(k); wrong++; }
    }
    xword.msg = wrong ? `${plural(wrong, 'square')} marked in red.` : 'Everything so far is right!';
    render();
  }

  function revealWord() {
    if (xword.done || !xword.sel) return;
    const w = currentWord();
    w.keys.forEach((k, i) => {
      xword.fill.set(k, w.cells[i]);
      xword.wrong.delete(k);
      xword.revealed.add(k);
    });
    xword.msg = '';
    jumpToNextWord(w);
    afterChange();
  }

  function renderXword() {
    if (!xword || xword.lang !== state.lang) newCrossword();
    const p = xword.puzzle;
    const top = `
      <div class="lesson-top">
        <button class="icon-btn" data-action="home" aria-label="Back">←</button>
        <h1 style="flex:1">Crossword</h1>
        <button class="btn small" data-action="xnew">New puzzle</button>
      </div>`;

    if (!p) {
      app.innerHTML = `${top}<section class="card"><p>Couldn't build a puzzle from these words. Try again, or learn a few more words first.</p></section>`;
      return;
    }

    const cur = xword.done ? null : currentWord();
    const curKeys = new Set(cur ? cur.keys : []);
    const curSolved = cur && xword.solved.has(p.words.indexOf(cur));
    const solvedKeys = new Set(p.words.filter((w, i) => xword.solved.has(i)).flatMap(w => w.keys));

    let grid = '';
    for (let r = 0; r < p.rows; r++) {
      for (let c = 0; c < p.cols; c++) {
        const k = r + ',' + c;
        const cell = p.cells.get(k);
        if (!cell) { grid += '<div class="xcell empty"></div>'; continue; }
        let cls = 'xcell';
        if (curKeys.has(k)) cls += ' inword';
        if (k === xword.sel && !xword.done) cls += ' sel';
        if (xword.wrong.has(k)) cls += ' wrong';
        if (xword.revealed.has(k)) cls += ' revealed';
        else if (solvedKeys.has(k)) cls += ' good';
        if (xword.done) cls += ' solved';
        grid += `<button class="${cls}" data-action="xcell" data-k="${k}" aria-label="Square ${k}">${cell.num ? `<span class="n">${cell.num}</span>` : ''}${esc(xword.fill.get(k) || '')}</button>`;
      }
    }

    const clueList = dir => p.words
      .map((w, i) => ({ w, i }))
      .filter(({ w }) => w.dir === dir)
      .map(({ w, i }) => {
        const active = cur === w ? ' active' : '';
        const isSolved = xword.done || xword.solved.has(i);
        const filled = isSolved ? ' solvedclue' : wordFilled(w) ? ' filled' : '';
        const answer = isSolved
          ? `<span class="xanswer">${speakBtn(w.word, 'speak tiny')}${esc(w.word.main)}${w.word.lang === 'ja' && w.word.main !== w.word.say ? ` <span class="muted">${esc(w.word.say)}</span>` : ''}</span>`
          : '';
        return `<li class="xclue${active}${filled}" data-action="xclue" data-i="${i}">
                  <b>${w.num}</b><span>${esc(w.clue)} <span class="muted">(${w.cells.length})</span>${answer}</span></li>`;
      }).join('');

    const dock = xword.done
      ? `<section class="feedback good">
           <h3>Solved! +${xword.xp} XP</h3>
           <div>${plural(p.words.length, 'word')}${xword.revealed.size ? ' (revealed words earn no XP)' : ''}.</div>
           <button class="btn" data-action="xnew">New puzzle</button>
         </section>`
      : `<div class="xdock">
           <div class="xcluebar">
             <div><b>${cur.num} ${cur.dir === 'a' ? 'Across' : 'Down'}</b> ${esc(cur.clue)} <span class="muted">(${cur.cells.length})</span></div>
             ${curSolved ? `<div class="xanswer">${speakBtn(cur.word, 'speak tiny')}${esc(cur.word.main)}${cur.word.lang === 'ja' && cur.word.main !== cur.word.say ? ` <span class="muted">${esc(cur.word.say)}</span>` : ''}</div>` : ''}
           </div>
           ${xword.msg ? `<div class="xmsg">${esc(xword.msg)}</div>` : ''}
           <div class="xkeys ${state.lang}">
             ${xword.keys.map(ch => `<button class="xkey" data-action="xkey" data-ch="${esc(ch)}">${esc(ch)}</button>`).join('')}
             <button class="xkey wide" data-action="xback" aria-label="Delete">⌫</button>
           </div>
           <div class="row">
             <button class="btn small" data-action="xcheck">Check</button>
             <button class="btn small" data-action="xreveal">Reveal word</button>
           </div>
         </div>`;

    app.innerHTML = `
      ${top}
      ${xword.newWords ? `<p class="muted" style="font-size:13px">Includes ${plural(xword.newWords, 'word')} you haven't learned yet.</p>` : ''}
      <div class="xgrid" style="--cols:${p.cols}">${grid}</div>
      ${dock}
      <section class="card xclues">
        <div><span class="label">Across</span><ol>${clueList('a')}</ol></div>
        <div><span class="label">Down</span><ol>${clueList('d')}</ol></div>
      </section>
    `;
  }

  // ---------- actions ----------
  function answer(i) {
    const q = lesson.queue[0];
    if (!q || q.answered || !q.options[i]) return;
    q.answered = true;
    q.chosen = i;
    q.ok = q.options[i].id === q.w.id;
    lesson.attempts++;
    if (q.ok) lesson.correct++;
    else lesson.missed.add(q.w.id);
    speak(q.w);
    render();
  }

  function next() {
    if (screen === 'intro') {
      if (lesson.introIndex < lesson.fresh.length - 1) lesson.introIndex++;
      else screen = 'quiz';
      return render();
    }
    if (screen === 'quiz') {
      const q = lesson.queue.shift();
      if (q.ok) lesson.done++;
      else lesson.queue.push({ w: q.w, dir: q.dir }); // try again at the end
      return lesson.queue.length ? render() : finishLesson();
    }
  }

  const actions = {
    lang: el => { state.lang = el.dataset.lang; save(); render(); },
    start: () => startLesson('lesson'),
    practice: () => startLesson('practice'),
    next,
    continue: next,
    answer: el => answer(Number(el.dataset.i)),
    say: el => speak(findWord(el.dataset.id)),
    list: () => { screen = 'list'; render(); },
    pstart: () => startLesson('lesson', 'phrases'),
    ppractice: () => startLesson('practice', 'phrases'),
    plist: () => { screen = 'phrases'; render(); },
    xword: () => {
      if (!xword || xword.lang !== state.lang || xword.done) newCrossword();
      screen = 'xword';
      render();
    },
    xnew: () => { newCrossword(); render(); },
    xcell: el => clickCell(el.dataset.k),
    xkey: el => typeKey(el.dataset.ch),
    xback: () => backspace(),
    xcheck: () => checkCrossword(),
    xreveal: () => revealWord(),
    xclue: el => { if (!xword.done) { selectWord(Number(el.dataset.i)); render(); } },
    home: () => { screen = 'home'; lesson = null; render(); },
    quit: () => {
      if (confirm('Quit this lesson? Your progress in it won\'t be saved.')) actions.home();
    },
    reset: () => {
      const name = LANGS[state.lang].name;
      if (confirm(`Reset all ${name} progress? This can't be undone.`)) {
        state.progress[state.lang] = { cards: {}, lastLesson: null };
        save();
        render();
      }
    },
  };

  app.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
  });

  app.addEventListener('change', e => {
    if (e.target.id === 'perDay') {
      state.perDay = Number(e.target.value);
      save();
      render();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (screen === 'quiz') {
      const q = lesson.queue[0];
      if (!q.answered && /^[1-4]$/.test(e.key)) { e.preventDefault(); answer(Number(e.key) - 1); }
      else if (q.answered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); }
    } else if (screen === 'xword' && xword && xword.puzzle && !xword.done) {
      const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (e.key === 'Backspace') { e.preventDefault(); backspace(); }
      else if (arrows[e.key]) { e.preventDefault(); moveSel(...arrows[e.key]); }
      else if (xword.lang === 'fr' && /^[a-z]$/i.test(e.key)) { e.preventDefault(); typeKey(e.key.toUpperCase()); }
    } else if (screen === 'intro' && e.key === 'Enter') {
      e.preventDefault();
      next();
    }
  });

  render();
})();
