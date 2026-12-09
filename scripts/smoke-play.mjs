/* global __play */
// Prueba de humo de los juegos 3D de /play/ en un Chromium headless (WebGL por software).
// Para cada idioma y viewport arranca los 4 juegos y comprueba que:
//   - el motor monta y la partida arranca (el tutorial aparece la primera vez),
//   - el personaje se mueve con el joystick (el loop corre),
//   - una acción accesible ("agarrar") funciona,
//   - no hay errores de página, de consola ni requests fallidas (404, 5xx).
// Uso: pnpm build && pnpm smoke:play   (levanta `astro preview` por su cuenta).
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = Number(process.env.SMOKE_PORT || 4329);
const BASE = `http://localhost:${PORT}`;
const GAMES = (process.env.SMOKE_GAMES || 'enrutador,migracion,guardia,terminal').split(',');
const RUNS = [
  { lang: 'es', viewport: { width: 1100, height: 760 }, mobile: false },
  { lang: 'en', viewport: { width: 390, height: 844 }, mobile: true },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(url, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if ((await fetch(url)).ok) return; } catch { /* sin storage/servidor: se ignora */ }
    await sleep(300);
  }
  throw new Error(`El preview no respondió en ${url}`);
}

const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(PORT), '--ignore-lock'], { stdio: ['ignore', 'ignore', 'inherit'], detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* sin storage/servidor: se ignora */ } };
process.on('exit', stop);

const fails = [];
let browser;
try {
  await waitForServer(`${BASE}/es/play/`);
  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  for (const run of RUNS.filter((r) => !process.env.SMOKE_LANGS || process.env.SMOKE_LANGS.split(',').includes(r.lang))) {
    const ctx = await browser.newContext({ viewport: run.viewport, hasTouch: run.mobile, isMobile: run.mobile });
    const p = await ctx.newPage();
    const tag = (g) => `[${run.lang} ${run.viewport.width}px ${g}]`;
    let cur = 'carga';
    p.on('pageerror', (e) => fails.push(`${tag(cur)} pageerror: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') fails.push(`${tag(cur)} console: ${m.text().slice(0, 200)}`); });
    p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) fails.push(`${tag(cur)} HTTP ${r.status()} ${r.url()}`); });
    p.on('requestfailed', (r) => { if (r.url().startsWith(BASE)) fails.push(`${tag(cur)} request falló: ${r.url()}`); });

    await p.goto(`${BASE}/${run.lang}/play/`, { waitUntil: 'load' });
    for (const g of GAMES) {
      cur = g;
      const n0 = fails.length;
      const check = (ok, msg) => { if (!ok) fails.push(`${tag(g)} ${msg}`); return ok; };
      await p.evaluate(() => document.getElementById('stage3').scrollIntoView({ block: 'start' }));
      await p.click(`[data-game="${g}"]`);
      try { await p.waitForSelector('[data-gstart]', { timeout: 30000 }); } catch { check(false, 'no apareció el botón de empezar'); continue; }
      await sleep(1000);
      await p.click('[data-gstart]');
      try { await p.waitForFunction(() => window.__play && window.__play.A && window.__play.running && window.__play.A.enabled, null, { timeout: 30000 }); } catch { check(false, 'la partida no arrancó'); continue; }
      check(await p.$('.coach'), 'no apareció el tutorial la primera vez');

      // Se espera por condiciones (no por tiempos fijos): en los runners de CI el WebGL por
      // software da pocos cuadros por segundo.
      const until = (fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms, polling: 200 }).then(() => true, () => false);

      // El loop corre: el personaje se mueve con el joystick (se re-aplica en cada sondeo).
      const p0 = await p.evaluate(() => [__play.A.pos.x, __play.A.pos.z]);
      const moved = await until(([x, z]) => { const A = __play.A; A.joy.x = 0.7; A.joy.y = 0.7; return Math.hypot(A.pos.x - x, A.pos.z - z) > 0.3; }, p0, 15000);
      await p.evaluate(() => { __play.A.joy.x = 0; __play.A.joy.y = 0; });
      check(moved, `el personaje no se movió (${p0} → ${await p.evaluate(() => [__play.A.pos.x, __play.A.pos.z])})`);

      // Acción accesible: agarrar algo (en algunos juegos hay que esperar a que aparezca algo para agarrar).
      const hasQuick = await until(() => { const d = document.querySelector('details.quick'); if (d) d.open = true; return !!document.querySelector('[data-quick]:not([disabled])'); }, null, 20000);
      if (check(hasQuick, 'no hay acciones accesibles')) {
        const acted = await until(() => {
          const A = __play.A, L = __play.L || {}, st = JSON.stringify([!!A.carry, __play.reacts || 0, L.score, L.msg]);
          if (window.__smoke0 == null) { window.__smoke0 = st; const b = document.querySelector('[data-quick]:not([disabled])'); window.__smokeBtn = b ? b.textContent : '(sin botón)'; if (b) b.click(); return false; }
          return st !== window.__smoke0;
        }, null, 10000);
        const info = await p.evaluate(() => { const r = [window.__smokeBtn, window.__smoke0]; window.__smoke0 = null; return r.join(' · '); });
        check(acted, `la acción accesible no cambió nada (${info})`);
      }
      await p.click('[data-tutskip]').catch(() => {});
      console.log(`${tag(g)} ${fails.length === n0 ? 'ok' : 'FALLÓ'}`);
    }
    // Gira multinube: desde la pantalla de inicio arranca el primer juego en modo gira.
    cur = 'gira';
    const nt = fails.length;
    await p.click(`[data-game="${GAMES.at(-1)}"]`);
    try {
      await p.waitForSelector('#ov [data-gtour]', { timeout: 30000 });
      await p.click('#ov [data-gtour]');
      await p.waitForFunction((g0) => __play.tour && __play.running && __play.id === g0 && __play.A && __play.A.enabled, 'enrutador', { timeout: 30000, polling: 200 });
    } catch { fails.push(`${tag('gira')} la gira no arrancó en enrutador`); }
    console.log(`${tag('gira')} ${fails.length === nt ? 'ok' : 'FALLÓ'}`);
    await ctx.close();
  }
} catch (e) {
  fails.push(`fallo general: ${e.stack || e}`);
} finally {
  if (browser) await browser.close();
  stop();
}

if (fails.length) {
  console.error(`\n${fails.length} problema(s):\n- ${fails.join('\n- ')}`);
  process.exit(1);
}
console.log('\nSmoke de /play/: los 4 juegos arrancan, se mueven y responden, sin errores.');
