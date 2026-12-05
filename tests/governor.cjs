// Régulateur de performance : descend d'un palier sur images lentes, remonte lentement, sans exception, effets coupés puis rétablis
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4173/');
  await p.waitForFunction(() => window.__game && window.__game.player.model.skin, null, { timeout: 120000 });
  const r = await p.evaluate(() => {
    const g = window.__game; g.startChapter(0, 0, true); g.state = 'play'; g.cine = null; g.input.isTouch = true; g.settings.quality = 'medium'; g.resize();
    const log = [], snap = tag => log.push([tag, g.dynIdx, +g.dynScale.toFixed(2), g.post.shedLevel, g.post.streakOn, g.post.aoOn, g.post.taps, g.post.raySteps, g.upWait]);
    g.dynIdx = 2; g.dynScale = .75; g.dynShed = 1; g.resize(); g.dynT = 99; g.ft = 1 / 60; snap('départ');
    let resizes = 0; const rs = g.resize.bind(g); g.resize = () => { resizes++; rs(); };
    const feed = (sec, fps) => { for (let i = 0; i < sec * 60; i++) { g.adaptResolution(1 / fps); } };
    feed(20, 30); snap('20 s à 30 i/s');           // doit descendre palier par palier, jamais en rafale
    feed(40, 30); snap('60 s à 30 i/s');
    feed(30, 60); snap('30 s à 60 i/s');           // remontée lente
    feed(200, 60); snap('230 s à 60 i/s');
    g.render(1 / 60); snap('rendu ok');
    return { log, resizes };
  });
  console.log(JSON.stringify(r.log)); console.log('redimensionnements:', r.resizes, 'erreurs:', errs);
  await b.close();
})();
