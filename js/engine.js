/* Seaside Mahjong: the rules, the dealer (every deal can be finished) and the look-ahead behind the hints. No drawing. */
(function (root) {
  'use strict';
  const SHAPES = root.SHAPES || require('./shapes.js').SHAPES;
  const LEVELS = ['Paddling', 'Rock pools', 'Sailing', 'Deep sea'];
  // How many different pictures a deal uses. With one pair of each (Paddling) no choice can ever be wrong.
  const PICTURES = [24, 24, 28, 32];
  const range = n => Array.from({ length: n }, (_, i) => i);

  function random(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function seedOf(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

  /* Tiles of each shape, with who sits on top of whom and who is beside whom. */
  const boards = SHAPES.map(s => {
    const tiles = [], at = {};
    s.layers.forEach((rows, z) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') { at[[z, y, x]] = tiles.length; tiles.push({ z, y, x }); } })));
    const look = (z, y, x) => { const i = at[[z, y, x]]; return i === undefined ? -1 : i; };
    return { tiles, cols: Math.max(...tiles.map(t => t.x)) + 1, rows: Math.max(...tiles.map(t => t.y)) + 1, tall: s.layers.length,
      up: tiles.map(t => look(t.z + 1, t.y, t.x)), left: tiles.map(t => look(t.z, t.y, t.x - 1)), right: tiles.map(t => look(t.z, t.y, t.x + 1)) };
  });

  // `on` holds 1 for each tile still there.
  function isFree(b, on, i) {
    if (!on[i] || b.up[i] >= 0 && on[b.up[i]]) return false;
    return !(b.left[i] >= 0 && on[b.left[i]] && b.right[i] >= 0 && on[b.right[i]]);
  }
  const freeOnes = (shape, on) => on.map((_, i) => i).filter(i => isFree(boards[shape], on, i));
  function pairs(shape, on, v) {
    const free = freeOnes(shape, on), out = [];
    free.forEach((a, k) => { for (let m = k + 1; m < free.length; m++) if (v[a] === v[free[m]]) out.push([a, free[m]]); });
    return out;
  }

  // Take the tiles off two at a time, in any order the rules allow. Putting pictures on in that order makes a deal that can be finished.
  function peel(shape, on, rnd, tries) {
    for (let t = 0; t < tries; t++) {
      const left = on.slice(), order = [];
      for (;;) {
        const free = freeOnes(shape, left);
        if (free.length < 2) break;
        const two = shuffle(free, rnd).slice(0, 2);
        order.push(two); left[two[0]] = left[two[1]] = 0;
      }
      if (!left.includes(1)) return order;
    }
    return null;
  }
  // Only deals that the look-ahead can see right through are used, so hints work from the first tile.
  function deal(shape, seed, total) {
    const n = boards[shape].tiles.length, on = Array(n).fill(1), kinds = PICTURES[SHAPES[shape].level];
    let v;
    for (let go = 0; go < 20; go++) {
      const rnd = random(seed + go * 104729), order = peel(shape, on, rnd, 2000);
      const use = shuffle(range(total), rnd).slice(0, kinds), list = shuffle(order.map((_, i) => use[i % kinds]), rnd);
      v = Array(n);
      order.forEach(([a, b], i) => { v[a] = v[b] = list[i]; });
      if (solve(shape, on, v, 1000).moves) break;
    }
    return v;
  }
  // Mix up what is left so that it can still be finished. Null if no mix would work (say, the last two are stacked).
  function remix(shape, on, v, seed) {
    const rnd = random(seed), order = peel(shape, on, rnd, 400);
    if (!order) return null;
    const count = {}, list = [];
    v.forEach((p, i) => { if (on[i]) count[p] = (count[p] || 0) + 1; });
    Object.keys(count).forEach(p => { for (let k = 0; k < count[p]; k += 2) list.push(+p); });
    shuffle(list, rnd);
    const out = v.slice();
    order.forEach(([a, b], i) => { out[a] = out[b] = list[i]; });
    return out;
  }

  /* Look ahead. Returns { moves } if a way to finish was found, { stuck: true } if there certainly is none,
     or {} if it could not tell within `budget` positions. */
  function solve(shape, on, v, budget, seed) {
    const b = boards[shape], rnd = random(seed || 1);
    let spent = 0;
    function run(limit, jumble) {
      const cur = on.slice(), moves = [], seen = new Set();
      let left = cur.reduce((a, x) => a + x, 0), used = 0;
      const take = (x, y) => { cur[x] = cur[y] = 0; left -= 2; moves.push([x, y]); };
      const back = to => { while (moves.length > to) { const [x, y] = moves.pop(); cur[x] = cur[y] = 1; left += 2; } };
      function go() { // 1 finished, 0 no way, -1 ran out
        const mark = moves.length;
        let groups;
        for (let again = true; again;) { // when every copy left of a picture is free, taking them all is always safe
          again = false; groups = {};
          const have = {};
          cur.forEach((x, i) => { if (x) { have[v[i]] = (have[v[i]] || 0) + 1; if (isFree(b, cur, i)) (groups[v[i]] = groups[v[i]] || []).push(i); } });
          for (const p in groups) if (groups[p].length === have[p]) { const g = groups[p]; for (let k = 0; k < g.length; k += 2) take(g[k], g[k + 1]); again = true; }
        }
        if (!left) return 1;
        const key = cur.join('');
        if (seen.has(key)) { back(mark); return 0; }
        seen.add(key);
        if (++used > limit) return -1;
        const opts = [];
        for (const p in groups) { const g = groups[p]; for (let x = 0; x < g.length; x++) for (let y = x + 1; y < g.length; y++) opts.push([g[x], g[y], worth(g[x]) + worth(g[y]) + rnd() * jumble]); }
        opts.sort((x, y) => y[2] - x[2]);
        for (const [x, y] of opts) { const here = moves.length; take(x, y); const r = go(); if (r) return r; back(here); }
        back(mark); return 0;
      }
      // Tiles that hold others down are the best to take first.
      function worth(i) {
        const t = b.tiles[i], L = b.left[i], Rr = b.right[i];
        return t.z * 1.5 + (L >= 0 && cur[L] ? 1 : 0) + (Rr >= 0 && cur[Rr] ? 1 : 0);
      }
      const r = go(); spent += used;
      return r === 1 ? { moves } : r === 0 ? { stuck: true } : null;
    }
    for (let k = 0; spent < budget; k++) { const r = run(Math.min(60 * 2 ** (k >> 1), budget - spent), k ? 3 : 0); if (r) return r; }
    return {};
  }

  // The shape for each level changes from day to day, taking turns.
  const dayNumber = key => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  const dailyShape = (key, level) => level * 3 + (dayNumber(key) + level) % 3;
  const daily = (key, level, total) => deal(dailyShape(key, level), seedOf(`seaside ${key} ${level}`), total);

  Object.assign(root, { Mahjong: { LEVELS, PICTURES, SHAPES, boards, range, random, shuffle, seedOf, isFree, freeOnes, pairs, deal, remix, solve, dailyShape, daily } });
})(typeof window === 'undefined' ? module.exports : window);
