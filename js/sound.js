/* Seaside Mahjong: soft notes made in code. Silent unless the player turns sounds on. */
(function () {
  'use strict';
  let ctx = null;
  const tones = { pick: [[587, 0]], take: [[523, 0], [784, .09]], back: [[330, 0]], hint: [[440, 0], [587, .12]], mix: [[392, 0], [494, .08], [440, .16]], win: [[392, 0], [494, .16], [587, .32], [784, .5]] };
  window.Sound = { on: false, play(name) {
    if (!this.on) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume();
      for (const [f, d] of tones[name]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + d;
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.09, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .7);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .75);
      }
    } catch (e) { /* no sound on this device */ }
  } };
})();
