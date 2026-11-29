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
      s.progress[l] = Object.assign({ cards: {}, lastLesson: null }, s.progress[l]);
    }
    if (!LANGS[s.lang]) s.lang = 'ja';
    return s;
  }
  const state = loadState();
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

  const words = (l = state.lang) => window.WORDS[l];
  const cards = (l = state.lang) => state.progress[l].cards;
  const findWord = id => words(id.slice(0, 2)).find(w => w.id === id);
  const learnedWords = (l = state.lang) => words(l).filter(w => cards(l)[w.id]);
  const unseenWords = (l = state.lang) => words(l).filter(w => !cards(l)[w.id]);
  function dueWords(l = state.lang) {
    const today = dayKey(), c = cards(l);
    return words(l)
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
  function speak(word) {
    if (!hasSpeech || !word) return;
    const code = LANGS[word.lang].voice;
    const u = new SpeechSynthesisUtterance(word.say);
    u.lang = code;
    u.rate = 0.85;
    const v = voices.find(v => v.lang.replace('_', '-').toLowerCase() === code.toLowerCase())
           || voices.find(v => v.lang.toLowerCase().startsWith(word.lang));
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  // ---------- lessons ----------
  let screen = 'home';
  let lesson = null;

  function buildLesson(mode) {
    const fresh = mode === 'practice' ? [] : unseenWords().slice(0, state.perDay);
    const reviews = mode === 'practice'
      ? shuffle(learnedWords()).slice(0, PRACTICE_SIZE)
      : dueWords().slice(0, MAX_REVIEWS);

    // Round 1: meaning of each new word + one question per review word.
    // Round 2: new words again, the other way round (English -> target).
    const round1 = [
      ...fresh.map(w => ({ w, dir: 'to-en' })),
      ...reviews.map(w => ({ w, dir: Math.random() < 0.5 ? 'to-en' : 'from-en' })),
    ];
    const round2 = fresh.map(w => ({ w, dir: 'from-en' }));

    return {
      mode, fresh, reviews,
      queue: [...shuffle(round1), ...shuffle(round2)],
      introIndex: 0,
      done: 0,
      attempts: 0,
      correct: 0,
      missed: new Set(),
    };
  }

  function makeOptions(q) {
    const pool = words(q.w.lang).filter(x => x.id !== q.w.id && x.meaning !== q.w.meaning);
    const sameCat = shuffle(pool.filter(x => x.cat === q.w.cat));
    const others = shuffle(pool.filter(x => x.cat !== q.w.cat));
    const picks = [...sameCat, ...others].slice(0, 3);
    return shuffle([q.w, ...picks]);
  }

  function startLesson(mode) {
    lesson = buildLesson(mode);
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
      state.progress[state.lang].lastLesson = today;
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

  function render() {
    document.body.dataset.lang = state.lang;
    ({ home: renderHome, intro: renderIntro, quiz: renderQuiz, done: renderDone, list: renderList })[screen]();
    window.scrollTo(0, 0);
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

  function lessonTop() {
    const total = lesson.done + lesson.queue.length;
    const pct = screen === 'intro' ? 0 : (lesson.done / total) * 100;
    return `
      <div class="lesson-top">
        <button class="icon-btn" data-action="quit" aria-label="Quit lesson">✕</button>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>`;
  }

  function renderIntro() {
    const w = lesson.fresh[lesson.introIndex];
    const last = lesson.introIndex === lesson.fresh.length - 1;
    app.innerHTML = `
      ${lessonTop()}
      <span class="label">New word ${lesson.introIndex + 1} of ${lesson.fresh.length}</span>
      <section class="card word-card">
        <span class="chip">${esc(w.cat)}</span>
        <div class="big">${esc(w.main)}</div>
        ${w.sub ? `<div class="sub">${esc(w.sub)}</div>` : ''}
        ${speakBtn(w)}
        <div class="meaning">${esc(w.meaning)}</div>
      </section>
      <div class="spacer"></div>
      <button class="btn primary" data-action="next">${last ? "Got it — let's practice" : 'Next word'}</button>
    `;
    speak(w);
  }

  function renderQuiz() {
    const q = lesson.queue[0];
    if (!q.options) q.options = makeOptions(q);
    const toEn = q.dir === 'to-en';

    const prompt = toEn
      ? `<span class="label">What does this mean?</span>
         <section class="card word-card">
           <div class="big">${esc(q.w.main)}</div>
           ${q.w.sub ? `<div class="sub">${esc(q.w.sub)}</div>` : ''}
           ${speakBtn(q.w)}
         </section>`
      : `<span class="label">How do you say this in ${esc(LANGS[q.w.lang].name)}?</span>
         <section class="card word-card"><div class="big en">“${esc(q.w.meaning)}”</div></section>`;

    const options = q.options.map((o, i) => {
      let cls = 'option';
      if (q.answered) {
        if (o.id === q.w.id) cls += ' correct';
        else if (i === q.chosen) cls += ' wrong';
      }
      const text = toEn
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
    if (toEn && !q.answered) speak(q.w);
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
    } else if (screen === 'intro' && e.key === 'Enter') {
      e.preventDefault();
      next();
    }
  });

  render();
})();
