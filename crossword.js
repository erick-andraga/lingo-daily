// Crossword generator. Pure functions, no UI.
//
// makeCrossword(entries) takes [{ cells: ['P','A','I','N'], clue, word }, ...]
// in priority order (words you've learned first) and lays as many as it can
// into a compact grid where every word crosses at least one other.
(() => {
  'use strict';

  const key = (r, c) => r + ',' + c;
  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // One attempt at building a grid from the candidates, in order.
  function build(cands, target, maxSize) {
    const grid = new Map(); // "r,c" -> { ch, a: bool, d: bool }
    const placed = [];
    let minR = 0, maxR = 0, minC = 0, maxC = 0;

    const step = dir => (dir === 'a' ? [0, 1] : [1, 0]);

    // How many existing letters this placement crosses, or -1 if it doesn't fit.
    function fits(cells, r, c, dir) {
      const [dr, dc] = step(dir);
      const n = cells.length;
      if (grid.has(key(r - dr, c - dc)) || grid.has(key(r + dr * n, c + dc * n))) return -1;
      let cross = 0;
      for (let i = 0; i < n; i++) {
        const rr = r + dr * i, cc = c + dc * i;
        const cell = grid.get(key(rr, cc));
        if (cell) {
          if (cell.ch !== cells[i] || cell[dir]) return -1;
          cross++;
        } else if (grid.has(key(rr + dc, cc + dr)) || grid.has(key(rr - dc, cc - dr))) {
          return -1; // would touch a parallel word side by side
        }
      }
      return cross;
    }

    function place(entry, r, c, dir) {
      const [dr, dc] = step(dir);
      entry.cells.forEach((ch, i) => {
        const k = key(r + dr * i, c + dc * i);
        const cell = grid.get(k) || { ch, a: false, d: false };
        cell[dir] = true;
        grid.set(k, cell);
      });
      minR = Math.min(minR, r); minC = Math.min(minC, c);
      maxR = Math.max(maxR, r + dr * (entry.cells.length - 1));
      maxC = Math.max(maxC, c + dc * (entry.cells.length - 1));
      placed.push({ ...entry, r, c, dir });
    }

    function bestSpot(entry) {
      let best = null;
      for (const [k, cell] of grid) {
        const [pr, pc] = k.split(',').map(Number);
        entry.cells.forEach((ch, i) => {
          if (ch !== cell.ch) return;
          for (const dir of ['a', 'd']) {
            if (cell[dir]) continue;
            const r = dir === 'd' ? pr - i : pr;
            const c = dir === 'a' ? pc - i : pc;
            const cross = fits(entry.cells, r, c, dir);
            if (cross < 1) continue;
            const [dr, dc] = step(dir);
            const h = Math.max(maxR, r + dr * (entry.cells.length - 1)) - Math.min(minR, r) + 1;
            const w = Math.max(maxC, c + dc * (entry.cells.length - 1)) - Math.min(minC, c) + 1;
            if (h > maxSize || w > maxSize) continue;
            const score = cross * 20 - h * w - Math.abs(h - w) * 2 + Math.random();
            if (!best || score > best.score) best = { r, c, dir, score };
          }
        });
      }
      return best;
    }

    const remaining = cands.slice();
    // Start with one of the longer early candidates, laid across.
    const firstIdx = remaining
      .slice(0, 6)
      .reduce((bi, e, i, arr) => (e.cells.length > arr[bi].cells.length ? i : bi), 0);
    const [first] = remaining.splice(firstIdx, 1);
    if (!first || first.cells.length > maxSize) return null;
    place(first, 0, 0, 'a');

    // Two passes: a word that didn't fit early may fit once others are in.
    for (let pass = 0; pass < 2 && placed.length < target; pass++) {
      for (let i = 0; i < remaining.length && placed.length < target; i++) {
        const spot = bestSpot(remaining[i]);
        if (spot) {
          place(remaining[i], spot.r, spot.c, spot.dir);
          remaining.splice(i--, 1);
        }
      }
    }

    return { placed, minR, minC, rows: maxR - minR + 1, cols: maxC - minC + 1 };
  }

  function finalize(layout) {
    const { minR, minC, rows, cols } = layout;
    const words = layout.placed
      .map(p => ({ ...p, r: p.r - minR, c: p.c - minC }))
      .sort((x, y) => x.r - y.r || x.c - y.c || (x.dir === 'a' ? -1 : 1));

    // Number the start cells, reading order, sharing a number when a cell
    // starts both an across and a down word.
    const numbers = new Map();
    let n = 0;
    for (const w of words) {
      const k = key(w.r, w.c);
      if (!numbers.has(k)) numbers.set(k, ++n);
      w.num = numbers.get(k);
    }

    const cells = new Map(); // "r,c" -> { ch, num, a: wordIndex, d: wordIndex }
    words.forEach((w, wi) => {
      const [dr, dc] = w.dir === 'a' ? [0, 1] : [1, 0];
      w.keys = w.cells.map((ch, i) => {
        const k = key(w.r + dr * i, w.c + dc * i);
        const cell = cells.get(k) || { ch, num: numbers.get(k) || null };
        cell[w.dir] = wi;
        cells.set(k, cell);
        return k;
      });
    });

    return { rows, cols, words, cells };
  }

  window.makeCrossword = function makeCrossword(entries, { target = 9, maxSize = 11, attempts = 60 } = {}) {
    // Same answer twice (e.g. 花 and 鼻 are both はな) would be confusing.
    const seen = new Set();
    const unique = entries.filter(e => {
      const s = e.cells.join('');
      if (seen.has(s) || e.cells.length < 2 || e.cells.length > maxSize) return false;
      seen.add(s);
      return true;
    });

    let best = null;
    for (let i = 0; i < attempts; i++) {
      // Keep the priority order loosely: shuffle within the first chunk, then the rest.
      const head = shuffle(unique.slice(0, 24));
      const tail = shuffle(unique.slice(24));
      const layout = build([...head, ...tail], target, maxSize);
      if (!layout) continue;
      const score = layout.placed.length * 100 - layout.rows * layout.cols;
      if (!best || score > best.score) best = { layout, score };
      if (layout.placed.length >= target && layout.rows * layout.cols <= 81) break;
    }
    return best ? finalize(best.layout) : null;
  };
})();
