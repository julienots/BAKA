// Audio : coût CPU de update() et nœuds créés par image (pics = à-coups) en calme puis en poursuite ; mode allégé et complet
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/audio/i.test(m.text()) && m.type() !== 'log') errs.push(m.text().slice(0, 160)); });
  await p.goto('http://localhost:4173/');
  await p.waitForFunction(() => window.__game && window.__game.player.model.skin, null, { timeout: 120000 });
  for (const lite of (process.argv[2] === 'old' ? [false] : [true, false])) {
    const r = await p.evaluate(async lite => {
      const g = window.__game, A = g.audio; if (A.ctx) { try { A.ctx.close(); } catch (e) { } A.ctx = null; }
      A.lite = lite; A.init(); await A.ctx.resume(); g.startChapter(0, 0, true); g.state = 'play'; g.cine = null;
      let perFrame = 0; const C = A.ctx;
      for (const k of ['createOscillator', 'createGain', 'createBiquadFilter', 'createBufferSource', 'createStereoPanner']) { const f = C[k].bind(C); C[k] = (...a) => { perFrame++; return f(...a); }; }
      A.setMood('calm'); A.setChapter(0);
      const run = async (n, o) => { const ms = [], nodes = []; for (let i = 0; i < n; i++) { perFrame = 0; const t = performance.now(); A.update(1 / 60, o); ms.push(performance.now() - t); nodes.push(perFrame); if (i % 30 === 0) await new Promise(r => setTimeout(r, 1)); }
        const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)]; return { avgMs: +(ms.reduce((a, b) => a + b, 0) / n).toFixed(3), p99Ms: +pct(ms, .99).toFixed(2), maxMs: +Math.max(...ms).toFixed(2), maxNodes: Math.max(...nodes), totalNodes: nodes.reduce((a, b) => a + b, 0) }; };
      for (let i = 0; i < 120; i++) A.update(1 / 60, {}); // laisse passer l'initialisation
      const calm = await run(60 * 12, { danger: 0, chase: false, exert: .4 });
      const chase = await run(60 * 4, { danger: 1, chase: true, exert: .8 });
      return { lite, sampleRate: C.sampleRate, calm, chase, queueLeft: (A.queue || []).length, rebuilds: A.rebuilds || 0, state: C.state };
    }, lite);
    console.log(JSON.stringify(r));
  }
  console.log('erreurs audio:', errs.length, errs.slice(0, 3));
  await b.close();
})();
