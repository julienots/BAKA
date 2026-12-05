// Sonde de performance : appels de dessin, triangles, coût CPU d'un pas de jeu (hors GPU), par chapitre et par qualité
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:4173/');
  await p.waitForFunction(() => window.__game && window.__game.player.model.skin, null, { timeout: 120000 });
  for (const q of (process.argv[2] || 'medium').split(',')) for (const ch of [0, 1, 2, 3, 4]) {
    const r = await p.evaluate(([ch, q]) => {
      const g = window.__game; g.settings.quality = q; g.startChapter(ch, 0, true); g.state = 'play'; g.cine = null; g.player.control = true; g.resize();
      document.getElementById('titleCard')?.classList.add('hidden');
      for (let i = 0; i < 90; i++) g.stepNoInput(1 / 60);
      let t0 = performance.now(); for (let i = 0; i < 120; i++) g.stepNoInput(1 / 60); const stepMs = (performance.now() - t0) / 120;
      g.renderer.info.autoReset = false; g.renderer.info.reset(); g.render(1 / 60); const inf = g.renderer.info;
      const calls = inf.render.calls, tris = inf.render.triangles;
      const calls2 = calls; g.renderer.info.autoReset = true; t0 = performance.now(); for (let i = 0; i < 20; i++) g.render(1 / 60); const rcpu = (performance.now() - t0) / 20;
      return { ch, q, stepMs: +stepMs.toFixed(2), calls, kTris: Math.round(tris / 1000), geos: inf.memory.geometries, tex: inf.memory.textures, renderCpuMs: +rcpu.toFixed(1), props: g.physics ? g.physics.props.length : 0, enemies: g.enemies.length };
    }, [ch, q]);
    console.log(JSON.stringify(r));
  }
  await b.close();
})();
