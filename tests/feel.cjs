// Ressenti du mouvement et robustesse des collisions : démarrage, freinage, demi-tour, mur fin, coin de plafond, dégagement
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:4173/');
  await p.waitForFunction(() => window.__game && window.__game.player.model.skin, null, { timeout: 120000 });
  const r = await p.evaluate(async () => {
    const g = window.__game, I = g.input; let P = g.player; const W = () => g.world; const out = {};
    g.startChapter(0, 0, true); P = g.player; g.state = 'play'; g.cine = null; P.state = 'normal'; P.control = true; document.getElementById('titleCard')?.classList.add('hidden');
    const step = (mx = 0, btn = {}) => { I.mx = mx; I.mz = 0; I.run = false; I.botBtn = btn; g.stepNoInput(1 / 60); };
    P.place(4, 0, 0, 1); for (let i = 0; i < 60; i++) step();
    // 1) démarrage : temps pour atteindre 90 % de la marche
    let t = 0; while (P.vel.x < .9 * 1.3 && t < 120) { step(1); t++; } out.startMs = Math.round(t * 1000 / 60);
    for (let i = 0; i < 30; i++) step(1);
    // 2) freinage : distance parcourue après lâcher
    const x0 = P.pos.x; t = 0; while (Math.abs(P.vel.x) > .05 && t < 120) { step(0); t++; } out.brakeMs = Math.round(t * 1000 / 60); out.brakeDist = +(P.pos.x - x0).toFixed(3);
    // 3) demi-tour : temps pour passer de +vitesse à -vitesse
    for (let i = 0; i < 40; i++) step(1); t = 0; while (P.vel.x > -.5 && t < 120) { step(-1); t++; } out.turnMs = Math.round(t * 1000 / 60);
    for (let i = 0; i < 40; i++) step(0);
    // 4) mur fin à grande vitesse : aucune traversée
    const w = W(); const wall = w.block(1020, 0, -3, 1020.05, 3, 3, { mat: null }); let tunneled = 0;
    for (const v of [8, 20, 45, 90]) {
      const body = { pos: new P.pos.constructor(1019, 0.5, 0), vel: new P.vel.constructor(v, 0, 0), hw: .17, hd: .15, h: 1.12, grounded: false };
      for (let i = 0; i < 6; i++) w.moveBody(body, 1 / 60, 'player');
      if (body.pos.x > 1020.05) tunneled++;
    }
    out.thinWallTunnelled = tunneled;
    // chute rapide sur un sol fin
    const floor = w.block(1030, 0, -3, 1040, .05, 3, { mat: null }); const fb = { pos: new P.pos.constructor(1035, 6, 0), vel: new P.vel.constructor(0, -60, 0), hw: .17, hd: .15, h: 1.12, grounded: false };
    for (let i = 0; i < 12; i++) w.moveBody(fb, 1 / 60, 'player'); out.fastFallLanded = fb.grounded; out.fastFallY = +fb.pos.y.toFixed(3);
    // 5) coin de plafond : un saut dont le bord du crâne frôle un plafond doit continuer à monter (glissement de côté)
    w.block(1050, 1.3, -3, 1050.2, 1.6, 3, { mat: null });
    const mk = (x, y, extra = {}) => ({ pos: new P.pos.constructor(x, y, 0), vel: new P.vel.constructor(0, 6, 0), hw: .17, hd: .15, h: 1.12, grounded: false, ...extra });
    const cb = mk(1050.2 + .17 - .04, 0, { cornerFix: true }), c0 = mk(1050.2 + .17 - .04, 0);
    for (let i = 0; i < 4; i++) { w.moveBody(cb, 1 / 60, 'player'); w.moveBody(c0, 1 / 60, 'player'); }
    out.cornerY = +cb.pos.y.toFixed(2); out.cornerYSansCorrection = +c0.pos.y.toFixed(2);
    // plafond plein : la tête doit rester bloquée (pas de glissement abusif)
    w.block(1055, 1.3, -3, 1058, 1.6, 3, { mat: null }); const cf = mk(1056.5, 0, { cornerFix: true }); for (let i = 0; i < 4; i++) w.moveBody(cf, 1 / 60, 'player'); out.fullCeilingBlocked = cf.pos.y < .2;
    // 6) dégagement : un bloc apparaît dans Mio
    const mkS = d => ({ pos: new P.pos.constructor(1060, 0, 0), vel: new P.vel.constructor(0, 0, 0), hw: .17, hd: .15, h: 1.12, grounded: true, depen: d });
    w.block(1059.9, 0, -.5, 1060.05, 1.5, .5, { mat: null });
    const ov = b => !!w.overlapAny(b.pos.x - .17, b.pos.y, b.pos.z - .15, b.pos.x + .17, b.pos.y + 1.12, b.pos.z + .15, 'player');
    const s1 = mkS(true), s0 = mkS(false); w.moveBody(s1, 1 / 60, 'player'); w.moveBody(s0, 1 / 60, 'player');
    out.depenetrated = !ov(s1); out.stuckSansDepen = ov(s0);
    // 7) marche : lissage visuel d'une marche de 20 cm
    P.place(70, 0, 0, 1); w.block(71, 0, -3, 75, .2, 3, { mat: null }); for (let i = 0; i < 30; i++) step(0);
    let maxVis = 0, pops = 0, prevY = P.pos.y; for (let i = 0; i < 90; i++) { step(1); maxVis = Math.max(maxVis, P.stepVis); }
    out.stepSmoothed = maxVis > .05; out.onStep = +P.pos.y.toFixed(3);
    return out;
  });
  console.log(JSON.stringify(r, null, 1)); await b.close();
})();
