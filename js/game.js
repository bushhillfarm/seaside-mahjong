/* Seaside Mahjong: the screens, tapping, hints, stepping back, mixing up, daily diary and saving. */
(function () {
  'use strict';
  const M = window.Mahjong, $ = id => document.getElementById(id), SAVE = 'seaside-mahjong-1', FIRST_DAY = '2026-12-01';
  const BLURB = ['48 tiles, and you can never get stuck', '72 tiles', '96 tiles', '128 tiles, stacked high'];
  const range = M.range, SHAPES = M.SHAPES;

  /* ---- saving ---- */
  const store = { prefs: { night: false, sound: false, shade: true, timer: false }, done: {}, games: {}, tally: SHAPES.map(() => 0), best: SHAPES.map(() => 0), free: 0 };
  try {
    const old = JSON.parse(localStorage.getItem(SAVE)) || {};
    Object.assign(store, old, { prefs: Object.assign(store.prefs, old.prefs) });
  } catch (e) { /* a fresh start */ }
  let warned = false;
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify(store)); }
    catch (e) { if (!warned) { warned = true; toast('This browser is not letting the game save your place.'); } }
  }

  /* ---- little movements: one-off and short, and none at all if the device asks for less movement ---- */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function move(el, frames, ms, delay) { if (el && el.animate && !still.matches) return el.animate(frames, { duration: ms, delay: delay || 0, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); }
  const SHAKE = [0, -3, 3, -2, 1, 0].map(x => ({ transform: `translateX(${x}px)` }));

  /* ---- dates ---- */
  const pad2 = n => String(n).padStart(2, '0');
  const keyOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dateOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => keyOf(new Date());
  const say = (key, opts) => dateOf(key).toLocaleDateString('en-GB', opts);
  let day = today(), month = day.slice(0, 7), lastToday = day;

  function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 3400); }
  const bitsIn = n => range(4).filter(i => n & 1 << i).length;

  /* ---- small pictures ---- */
  const LAYER = ['#8cc3cf', '#5ea6b8', '#3d879d', '#27677e', '#174b60'];
  const thumbs = SHAPES.map((_, s) => {
    const b = M.boards[s], W = b.cols * 10, H = b.rows * 12;
    return `<svg class="thumb" viewBox="-1 -1 ${W + 2} ${H + 2}" aria-hidden="true">${b.tiles.map(t => `<rect x="${t.x * 10 + .5 - t.z * .8}" y="${t.y * 12 + .5 - t.z * .8}" width="9" height="11" rx="1.6" fill="${LAYER[t.z]}"/>`).join('')}</svg>`;
  });
  // A sandcastle in four parts: the wall, two towers, then the keep with its flag.
  function castle(bits) {
    const c = (i, col) => bits & 1 << i ? `class="full" fill="${col}"` : 'class="bud"';
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path ${c(3, '#e9b65c')} d="M14 14h3v2.500h2V14h2v2.500h2V14h3v14H14Z"/><path ${c(3, '#dc4a3c')} d="M19.300 14V4.500l7.200 2.800-5.900 2.600V14Z"/><path ${c(1, '#f0c777')} d="M4 17h2.500v2.200h2V17h2.200v2.200h2V17H15v18H4Z"/><path ${c(2, '#f0c777')} d="M25 17h2.300v2.200h2V17h2.200v2.200h2V17H36v18H25Z"/><path ${c(0, '#d99f45')} d="M2 27h36v9.500H2Z"/><path d="M17 36.500v-4a3 3 0 0 1 6 0v4Z" fill="${bits & 1 ? '#7b4a26' : 'none'}"/></svg>`;
  }

  /* ---- home ---- */
  const progress = g => Math.round(g.on.filter(x => !x).length / g.on.length * 100);
  function dayButton(level) {
    const g = store.games[`d|${day}|${level}`], done = (store.done[day] || 0) & 1 << level, s = M.dailyShape(day, level);
    return `<button type="button" data-level="${level}">${thumbs[s]}<span><b>${M.LEVELS[level]}</b><small>${SHAPES[s].name}</small><small>${g ? progress(g) + '% done' : done ? '✓ Finished' : WORTH[level]}</small></span></button>`;
  }
  const WORTH = ['48 tiles', '72 tiles', '96 tiles', '128 tiles'];
  function shapeButton(s) {
    const g = store.games['f|' + s], n = store.tally[s];
    const note = g ? progress(g) + '% done' : store.prefs.timer && store.best[s] ? 'Best ' + clock(store.best[s]) : n ? `${n} finished` : '';
    return `<button type="button" data-shape="${s}">${thumbs[s]}<b>${SHAPES[s].name}</b>${note ? `<small>${note}</small>` : ''}</button>`;
  }
  function drawHome() {
    const now = today();
    if (now !== lastToday) { if (day === lastToday) day = now; month = day.slice(0, 7); lastToday = now; }
    $('dayTitle').textContent = day === now ? "Today's puzzles" : say(day, { weekday: 'long', day: 'numeric', month: 'long' });
    $('toToday').hidden = day === now;
    $('dayLevels').innerHTML = range(4).map(dayButton).join('');
    $('shapes').innerHTML = range(4).map(l => `<h3>${M.LEVELS[l]} <small>${BLURB[l]}</small></h3><div class="trio">${range(3).map(i => shapeButton(l * 3 + i)).join('')}</div>`).join('');
    $('monthTitle').textContent = say(month + '-01', { month: 'long', year: 'numeric' });
    $('prevMonth').disabled = month <= FIRST_DAY.slice(0, 7);
    $('nextMonth').disabled = month >= now.slice(0, 7);
    const [y, m] = month.split('-').map(Number), blank = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
    $('diary').innerHTML = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="dow" aria-hidden="true">${d}</span>`).join('') + '<span></span>'.repeat(blank) + range(days).map(i => {
      const k = `${month}-${pad2(i + 1)}`, bits = store.done[k] || 0;
      return `<button type="button" data-day="${k}"${k > now || k < FIRST_DAY ? ' disabled' : ''} class="${k === day ? 'here' : ''}" aria-label="${say(k, { day: 'numeric', month: 'long' })}, ${bitsIn(bits)} of 4 finished">${castle(bits)}<small>${i + 1}</small></button>`;
    }).join('');
  }
  function goHome() { pause(); if (game && !game.over) save(); game = null; $('play').hidden = true; $('home').hidden = false; document.body.classList.remove('playing'); drawHome(); scrollTo(0, 0); }
  function shiftMonth(by) { const [y, m] = month.split('-').map(Number); month = keyOf(new Date(y, m - 1 + by, 1)).slice(0, 7); drawHome(); }

  /* ---- a game ----
     s shape, v picture on each tile, on 1 for each tile still there, t time, h hints, m mixes,
     undo: either [a, b] (a pair taken) or { v, on } (everything as it was before a mix or a restart), first: the deal */
  let game = null, sel = -1, hint = null, tiles = [], plan = []; // plan: the way to finish that the last hint found
  const fresh = (s, v) => ({ s, v, first: v.slice(), on: v.map(() => 1), undo: [], t: 0, h: 0, m: 0 });
  function newFree(s) { store.free++; return fresh(s, M.deal(s, (Date.now() ^ store.free * 7919) >>> 0, Art.POOL)); }
  function open(s, d) {
    const level = SHAPES[s].level, key = d ? `d|${d}|${level}` : 'f|' + s;
    if (!store.games[key]) store.games[key] = d ? fresh(s, M.daily(d, level, Art.POOL)) : newFree(s);
    game = store.games[key]; game.key = key; game.day = d || null;
    sel = -1; hint = null; plan = []; $('falling').innerHTML = ''; $('toast').classList.remove('on');
    $('home').hidden = true; $('play').hidden = false; document.body.classList.add('playing');
    $('playTitle').textContent = SHAPES[s].name + (d ? ', ' + say(d, { day: 'numeric', month: 'short' }) : '');
    const b = M.boards[s];
    $('board').innerHTML = b.tiles.map((t, i) => `<button type="button" class="tile" data-i="${i}" style="--x:${t.x};--y:${t.y};--d:${b.tall - 1 - t.z};z-index:${t.z * 100 + t.y * 8 + t.x}"><span class="face"></span></button>`).join('');
    tiles = [...$('board').children];
    fit(); draw(); go(); save(); scrollTo(0, 0);
    tiles.forEach((el, i) => { if (game.on[i]) move(el, [{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, b.tiles[i].z * 110 + (b.tiles[i].x + b.tiles[i].y) * 12); });
    if (!M.pairs(s, game.on, game.v).length) stuck();
  }
  // As big as the space allows. Tiles are a little taller than wide, and each layer is shifted up and left.
  function fit() {
    if (!game) return;
    const b = M.boards[game.s], box = $('table').getBoundingClientRect(), T = .085, H = 1.2;
    const w = Math.floor(Math.min((box.width - 6) / (b.cols + b.tall * T), (box.height - 8) / (b.rows * H + b.tall * T), 84) * 4) / 4;
    const st = $('board').style, t = w * T;
    st.setProperty('--w', w + 'px'); st.setProperty('--h', w * H + 'px'); st.setProperty('--t', t + 'px');
    st.width = b.cols * w + b.tall * t + 'px'; st.height = b.rows * w * H + b.tall * t + 'px';
    if (w < 27 && w > 0 && innerWidth > innerHeight && !fit.said) { fit.said = true; toast('The tiles are bigger with your phone upright.'); }
  }
  new ResizeObserver(fit).observe($('table'));

  /* ---- the timer ----
     Time is always kept quietly with the game (t, in milliseconds) but only shown if asked for.
     It stops while the game is out of sight, on the first screen, in a pop-up and once finished. */
  let since = 0;
  const clock = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + pad2(m) : m) + ':' + pad2(s % 60); };
  function count() { if (since && game) { const now = Date.now(); game.t += Math.max(0, now - since); since = now; } }
  function pause() { count(); since = 0; }
  function go() { if (game && !game.over && !document.hidden && !document.querySelector('dialog[open]')) since = since || Date.now(); showClock(); }
  function showClock() { const on = !!game && store.prefs.timer; $('clock').hidden = !on; if (on) $('clock').textContent = clock(game.t); }
  setInterval(() => { if (since) { count(); showClock(); } }, 500);
  addEventListener('pagehide', () => { pause(); if (game && !game.over) save(); });

  /* ---- drawing ---- */
  const free = i => M.isFree(M.boards[game.s], game.on, i);
  function draw() {
    if (!game) return;
    $('board').classList.toggle('shading', store.prefs.shade);
    tiles.forEach((el, i) => {
      const v = game.v[i], on = game.on[i], open = on && free(i), cl = el.classList;
      if (el.v !== v) { el.v = v; el.firstElementChild.innerHTML = Art.pic(v); }
      cl.toggle('off', !on); cl.toggle('shut', on && !open); cl.toggle('sel', i === sel);
      cl.toggle('show', !!hint && hint.stage > 1 && hint.pair.includes(i));
      el.tabIndex = open ? 0 : -1;
      el.setAttribute('aria-label', Art.names[v] + (open ? '' : ', not free yet')); el.setAttribute('aria-pressed', i === sel);
    });
    $('undoBtn').disabled = !game.undo.length;
    $('restartBtn').disabled = !game.on.includes(0) && !game.undo.length;
    $('mixBtn').disabled = !game.on.includes(1);
    drawNote();
  }
  function drawNote() {
    const left = game.on.filter(Boolean).length / 2;
    let text = `${left} pair${left === 1 ? '' : 's'} left`, button = '';
    if (hint && hint.tangle) { text = 'There are pairs to take, but this has got into a tangle and can no longer be finished.'; button = 'Step back'; }
    else if (hint) { text = `Look for two <span class="word">${Art.pic(game.v[hint.pair[0]])}</span>${Art.twos[game.v[hint.pair[0]]]}.`; button = hint.stage < 2 ? 'Show me' : ''; }
    $('noteText').innerHTML = text; $('noteBtn').textContent = button; $('noteBtn').hidden = !button;
    document.body.classList.toggle('asking', !!hint);
  }

  /* ---- playing ---- */
  let told = 0;
  function tap(i) {
    if (!game || game.over || !game.on[i]) return;
    if (!free(i)) {
      move(tiles[i].firstElementChild, SHAKE, 260);
      if (told++ % 4 === 0) { const up = M.boards[game.s].up[i]; toast(up >= 0 && game.on[up] ? 'There is a tile on top of that one.' : 'That one is tucked in. Its left or right side needs to be clear.'); }
      return;
    }
    if (sel === i) { sel = -1; draw(); return; }
    if (sel >= 0 && game.v[sel] === game.v[i]) return take(sel, i);
    sel = i; Sound.play('pick'); draw();
  }
  function take(a, b) {
    count(); fly(a, b);
    plan = plan.length && plan[0].includes(a) && plan[0].includes(b) ? plan.slice(1) : [];
    game.on[a] = game.on[b] = 0; game.undo.push([a, b]); sel = -1; hint = null;
    Sound.play('take'); draw(); save();
    if (!game.on.includes(1)) win();
    else if (!M.pairs(game.s, game.on, game.v).length) setTimeout(() => { if (game && !game.over && !document.querySelector('dialog[open]') && !M.pairs(game.s, game.on, game.v).length) stuck(); }, 450);
  }
  // The two tiles drift together and fade.
  function fly(a, b) {
    if (still.matches) return;
    const [p, q] = [a, b].map(i => tiles[i].getBoundingClientRect());
    [[a, 1], [b, -1]].forEach(([i, side]) => {
      const c = tiles[i].cloneNode(true); c.className = 'tile fly'; c.removeAttribute('data-i'); c.style.zIndex = 9500; c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); $('board').append(c);
      const x = (q.left - p.left) / 2 * side - side * p.width * .52, y = (q.top - p.top) / 2 * side;
      const k = move(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(1.06)`, opacity: 1, offset: .6 }, { transform: `translate(${x}px,${y - 16}px) scale(.8)`, opacity: 0 }], 430);
      const end = () => c.remove(); if (k) { k.effect.updateTiming({ fill: 'both' }); k.onfinish = k.oncancel = end; setTimeout(end, 600); } else end();
    });
  }
  function unwind() {
    plan = [];
    const u = game.undo.pop();
    if (Array.isArray(u)) { game.on[u[0]] = game.on[u[1]] = 1; return u; }
    game.v = u.v; game.on = u.on; if (u.t) game.t += u.t; return [];
  }
  const land = list => list.forEach(i => move(tiles[i], [{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240));
  function back() { if (!game || game.over || !game.undo.length) return; count(); sel = -1; hint = null; const two = unwind(); Sound.play('back'); draw(); land(two); showClock(); save(); }

  /* ---- hints, tangles, stepping back and mixing up ---- */
  function askHint() {
    if (!game || game.over) return;
    if (hint && !hint.tangle && hint.stage < 2) return showHint();
    if (hint) return;
    const two = M.pairs(game.s, game.on, game.v);
    if (!two.length) return stuck();
    const look = plan.length ? { moves: plan } : M.solve(game.s, game.on, game.v, 3000);
    plan = look.moves || [];
    sel = -1; game.h++; Sound.play('hint');
    hint = look.stuck ? { tangle: true } : { stage: 1, pair: look.moves ? look.moves[0] : two[0] };
    draw(); save();
  }
  function showHint() { hint.stage = 2; draw(); }
  // Back to the last moment from which it can certainly be finished. The deal itself, and any mix, always can.
  function stepBack() {
    let n = 0; const landed = [];
    count(); sel = -1; hint = null;
    while (game.undo.length && Array.isArray(game.undo[game.undo.length - 1])) {
      if (M.solve(game.s, game.on, game.v, 800).moves) break;
      landed.push(...unwind()); n++;
    }
    Sound.play('back'); draw(); land(landed); save();
    toast(n ? `${n} pair${n > 1 ? 's' : ''} put back. It can be finished from here.` : 'It can be finished from here.');
  }
  function mix() {
    if (!game || game.over) return;
    const v = M.remix(game.s, game.on, game.v, Date.now() >>> 0);
    if (!v) { toast('The last tiles are stacked, so mixing would not help. Undo a pair or two first.'); return false; }
    count(); game.undo.push({ v: game.v, on: game.on.slice() }); game.v = v; game.m++; plan = []; sel = -1; hint = null;
    Sound.play('mix'); draw(); save();
    tiles.forEach((el, i) => { if (game.on[i]) move(el.firstElementChild.firstElementChild, [{ transform: 'scale(.3) rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, Math.random() * 160); });
    toast('All mixed up. Undo puts them back.');
    return true;
  }
  function stuck() {
    const left = game.on.filter(Boolean).length, can = !!M.remix(game.s, game.on, game.v, 1);
    $('stuckText').textContent = `${left} tiles are left, but none of the free ones match. It happens to everyone.` + (can ? '' : ' The last ones are stacked, so stepping back is the way on.');
    $('stuckMix').hidden = !can; pause(); $('stuck').showModal();
  }

  /* ---- finishing ---- */
  let cheered = null; // the game the finishing pop-up belongs to
  function win() {
    const mine = game, { s, day: d, key } = game, level = SHAPES[s].level;
    pause(); showClock(); $('toast').classList.remove('on');
    const first = !store.best[s], quick = !game.h && !game.m && store.prefs.timer && (first || game.t < store.best[s]);
    if (quick) store.best[s] = game.t;
    if (d) store.done[d] = (store.done[d] || 0) | 1 << level; else store.tally[s]++;
    delete store.games[key]; save(); game.over = true;
    $('noteText').textContent = 'All clear!'; ['undoBtn', 'mixBtn', 'restartBtn'].forEach(b => $(b).disabled = true);
    Sound.play('win'); rain();
    const bits = d ? store.done[d] : 0, helped = [game.h && `${game.h} hint${game.h > 1 ? 's' : ''}`, game.m && `${game.m} mix-up${game.m > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
    $('wonTime').hidden = !store.prefs.timer;
    $('wonTime').textContent = `Time ${clock(game.t)}` + (helped ? `, with ${helped}` : quick ? first ? '. Your first time to beat for this shape!' : '. Your best yet for this shape!' : `. Your best is ${clock(store.best[s])}`);
    $('wonPic').innerHTML = d ? castle(bits) : Art.pic(Math.random() * Art.POOL | 0);
    $('wonTitle').textContent = d && bits === 15 ? 'What a sandcastle!' : ['Lovely!', 'Beautifully done!', 'Splendid!', 'Magnificent!'][level];
    $('wonText').textContent = !d ? `You have cleared the ${SHAPES[s].name.toLowerCase()} ${store.tally[s] === 1 ? 'for the first time' : store.tally[s] + ' times'}.` : bits === 15 ? 'All four puzzles for this day are finished.' : `Another part of ${d === today() ? "today's" : "that day's"} sandcastle is built.`;
    const next = d ? range(4).map(i => (level + 1 + i) % 4).find(l => !(bits & 1 << l)) : level * 3 + (s + 1) % 3;
    $('wonNext').hidden = next === undefined;
    if (next !== undefined) {
      const to = d ? M.dailyShape(d, next) : next;
      $('wonNext').textContent = d ? `Play ${M.LEVELS[next]}` : `Play the ${SHAPES[to].name.toLowerCase()}`;
      $('wonNext').onclick = () => { game = null; $('won').close(); open(to, d); };
    }
    setTimeout(() => { if (game === mine && !$('won').open) { cheered = mine; $('won').showModal(); $('wonPic').querySelectorAll('.full, use').forEach((p, i) => move(p, [{ transform: 'scale(0)' }, { transform: 'scale(1.1)', offset: .7 }, { transform: 'none' }], 480, 160 + i * 110)); } }, still.matches ? 500 : 1200);
  }
  function rain() {
    if (still.matches) return;
    $('falling').innerHTML = range(22).map(() => `<i style="left:${Math.random() * 94}%;width:${24 + Math.random() * 20}px;animation-delay:${Math.random() * 2.5}s;animation-duration:${5 + Math.random() * 3}s">${Art.pic(Math.random() * Art.POOL | 0)}</i>`).join('');
    clearTimeout(rain.t); rain.t = setTimeout(() => $('falling').innerHTML = '', 11000);
  }

  /* ---- settings ---- */
  function applyPrefs() { document.body.classList.toggle('night', store.prefs.night); Sound.on = store.prefs.sound; document.querySelector('meta[name=theme-color]').content = store.prefs.night ? '#182830' : '#dceef1'; }
  function openSettings() {
    $('swapBtn').hidden = !game || !!game.over || !!game.day;
    document.querySelectorAll('[data-pref]').forEach(b => b.checked = store.prefs[b.dataset.pref]);
    pause(); $('settings').showModal();
  }
  document.querySelectorAll('[data-pref]').forEach(b => b.onchange = () => { store.prefs[b.dataset.pref] = b.checked; applyPrefs(); showClock(); if (b.dataset.pref === 'sound' && b.checked) Sound.play('hint'); if (game && !game.over) draw(); save(); });
  $('swapBtn').onclick = () => { const s = game.s; since = 0; delete store.games[game.key]; $('settings').close(); open(s); };
  $('restartBtn').onclick = () => { if (!game.over) { pause(); $('restart').showModal(); } };
  $('restartYes').onclick = () => {
    game.undo.push({ v: game.v, on: game.on, t: game.t }); if (game.undo.length > 1) game.undo = game.undo.slice(-200);
    game.v = game.first.slice(); game.on = game.v.map(() => 1); game.t = 0; sel = -1; hint = null; plan = [];
    $('restart').close(); draw(); showClock(); save(); toast('Back to the beginning. Undo brings your place back.');
  };

  /* ---- taps and keys ---- */
  $('board').onclick = e => { const b = e.target.closest('[data-i]'); if (b) tap(+b.dataset.i); };
  $('undoBtn').onclick = back; $('mixBtn').onclick = mix; $('hintBtn').onclick = askHint;
  $('noteBtn').onclick = () => { if (!hint) return; if (hint.tangle) stepBack(); else showHint(); };
  $('stuckBack').onclick = () => { $('stuck').close(); stepBack(); };
  $('stuckMix').onclick = () => { $('stuck').close(); mix(); };
  $('homeBtn').onclick = goHome;
  $('wonHome').onclick = () => $('won').close();
  $('won').addEventListener('close', () => { if (game && game === cheered) goHome(); });
  document.querySelectorAll('[data-settings]').forEach(b => b.onclick = openSettings);
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  $('settings').onclick = e => { if (e.target === $('settings')) $('settings').close(); };
  ['settings', 'stuck', 'restart'].forEach(d => $(d).addEventListener('close', () => { go(); if (!game && !$('home').hidden) drawHome(); }));
  $('dayLevels').onclick = e => { const b = e.target.closest('[data-level]'); if (b) open(M.dailyShape(day, +b.dataset.level), day); };
  $('shapes').onclick = e => { const b = e.target.closest('[data-shape]'); if (b) open(+b.dataset.shape); };
  $('diary').onclick = e => { const b = e.target.closest('[data-day]'); if (b) { day = b.dataset.day; drawHome(); scrollTo({ top: 0, behavior: 'smooth' }); } };
  $('toToday').onclick = () => { day = today(); month = day.slice(0, 7); drawHome(); };
  $('prevMonth').onclick = () => shiftMonth(-1); $('nextMonth').onclick = () => shiftMonth(1);
  addEventListener('keydown', e => {
    if (!game || game.over || document.querySelector('dialog[open]') || e.altKey) return;
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); back(); } return; }
    if (e.key === 'h') askHint();
    else if (e.key === 'u') back();
    else if (e.key === 'Escape') { sel = -1; hint = null; draw(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (game && !game.over) save(); } else if (game) go(); else drawHome(); });

  Art.install(); applyPrefs(); drawHome();
  try { sessionStorage.removeItem('retry'); } catch (e) { /* fine */ }
})();
