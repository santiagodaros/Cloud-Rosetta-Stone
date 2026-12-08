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
const GAMES = ['enrutador', 'migracion', 'guardia', 'terminal'];
const RUNS = [
  { lang: 'es', viewport: { width: 1100, height: 760 }, mobile: false },
  { lang: 'en', viewport: { width: 390, height: 844 }, mobile: true },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(url, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await sleep(300);
  }
  throw new Error(`El preview no respondió en ${url}`);
}

const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(PORT)], { stdio: ['ignore', 'ignore', 'inherit'], detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', stop);

const fails = [];
let browser;
try {
  await waitForServer(`${BASE}/es/play/`);
  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  for (const run of RUNS) {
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
      const check = (ok, msg) => { if (!ok) fails.push(`${tag(g)} ${msg}`); return ok; };
      await p.evaluate(() => document.getElementById('stage3').scrollIntoView({ block: 'start' }));
      await p.click(`[data-game="${g}"]`);
      try { await p.waitForSelector('[data-gstart]', { timeout: 30000 }); } catch { check(false, 'no apareció el botón de empezar'); continue; }
      await sleep(1000);
      await p.click('[data-gstart]');
      try { await p.waitForFunction(() => window.__play && window.__play.A && window.__play.running && window.__play.A.enabled, null, { timeout: 30000 }); } catch { check(false, 'la partida no arrancó'); continue; }
      check(await p.$('.coach'), 'no apareció el tutorial la primera vez');

      // El loop corre: el personaje se mueve con el joystick.
      const p0 = await p.evaluate(() => [__play.A.pos.x, __play.A.pos.z]);
      await p.evaluate(() => { __play.A.joy.x = 0.7; __play.A.joy.y = 0.7; });
      await sleep(1500);
      await p.evaluate(() => { __play.A.joy.x = 0; __play.A.joy.y = 0; });
      const p1 = await p.evaluate(() => [__play.A.pos.x, __play.A.pos.z]);
      check(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.3, `el personaje no se movió (${p0} → ${p1})`);

      // Acción accesible: agarrar algo.
      await p.evaluate(() => { const d = document.querySelector('details.quick'); if (d) d.open = true; });
      if (check(await p.$('[data-quick]:not([disabled])'), 'no hay acciones accesibles')) {
        const r0 = await p.evaluate(() => [!!__play.A.carry, __play.reacts || 0]);
        // El HUD se vuelve a dibujar seguido: se busca y se clickea el botón en el mismo tick.
        await p.evaluate(() => document.querySelector('[data-quick]:not([disabled])').click());
        await sleep(600);
        const r1 = await p.evaluate(() => [!!__play.A.carry, __play.reacts || 0]);
        check(r1[0] !== r0[0] || r1[1] !== r0[1], 'la acción accesible no cambió nada');
      }
      await p.click('[data-tutskip]').catch(() => {});
      console.log(`${tag(g)} ok`);
    }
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
