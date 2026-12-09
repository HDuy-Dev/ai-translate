// Review page game feel: short sound cues made with Web Audio (no audio files), and confetti.
const Game = (() => {
  const CUES = { right: [[76, 0], [79, .07], [84, .14]], miss: [[64, 0], [60, .12]], tap: [[88, 0]],
    done: [[72, 0], [76, .1], [79, .2], [84, .3], [79, .45], [84, .55]] }; // [MIDI note, seconds from now]
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let ctx;

  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function tone(m, t, len, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + len);
  }

  return {
    cue(kind) {
      ctx ||= new AudioContext();
      ctx.resume();
      for (const [m, at] of CUES[kind]) tone(m, ctx.currentTime + at, kind === 'done' ? 0.3 : 0.18, kind === 'miss' ? 'triangle' : 'square', 0.06);
    },
    // Confetti from the top middle of node.
    burst(node, n = 24) {
      if (calm.matches || !node) return;
      const r = node.getBoundingClientRect(), colors = ['#2563eb', '#f97316', '#22c55e', '#facc15', '#db2777'];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI, d = 80 + Math.random() * 160; // fan out upward, then the keyframe drops it
        const bit = el('i', { class: 'confetti', 'aria-hidden': 'true',
          style: `left:${r.left + r.width / 2}px;top:${r.top + 10}px;background:${colors[i % 5]};` +
            `--dx:${Math.cos(a) * d}px;--dy:${-Math.sin(a) * d * 0.7}px;--r:${Math.random() * 720 - 360}deg` });
        bit.onanimationend = () => bit.remove();
        document.body.append(bit);
      }
    },
  };
})();
