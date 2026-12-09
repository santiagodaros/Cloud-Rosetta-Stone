// @ts-nocheck
/*
 * Juegos 3D de Nube a Nube (F4-23) con capa de aprendizaje (F4-25).
 * Portado del prototipo jugable: Three.js r128, personaje en tercera persona y 3 niveles por juego.
 * La lógica de aprendizaje (memoria, repaso, medallas, racha) vive en src/lib/learning.ts y tiene tests.
 * Los textos de la interfaz viven en strings.js (es/en); las advertencias llegan en el idioma de la página.
 */
import { applyOrigin, ORIGIN_KEY } from '../../lib/origin-client.ts';
import { STR } from './strings.js';
import { makeAudio } from './audio.js';
import { dailyReview, dayKey, mastery, medal, pickIndex, record, streak, weight } from '../../lib/learning.ts';

/*
 * Three.js (~700 KB) se carga recién cuando el escenario se acerca a la pantalla: el progreso y el
 * repaso del día funcionan al instante, sin esperar el motor 3D.
 */
let THREE = null;
let threeP = null;
function loadThree() {
  if (!threeP) {
    threeP = Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/loaders/RGBELoader.js'),
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    ]).then(([T, a, b, c, d, e]) => (THREE = { ...T, GLTFLoader: a.GLTFLoader, RGBELoader: b.RGBELoader, EffectComposer: c.EffectComposer, RenderPass: d.RenderPass, UnrealBloomPass: e.UnrealBloomPass }));
    threeP.catch(() => { threeP = null; });
  }
  return threeP;
}
/* Celulares y pantallas chicas arrancan con menos resolución y sombras más chicas. */
const LOW = () => matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const vibrate = (ms) => { try { if (set().vib && navigator.vibrate) navigator.vibrate(ms); } catch { /* se ignora */ } };
const C = { azure: 'Azure', aws: 'AWS', gcp: 'GCP' };
const K = ['aws', 'azure', 'gcp'];
const SEVO = ['security', 'iam', 'networking', 'cost', 'reliability', 'operations'];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pm = (k) => '<span class="pm ' + (k || 'none') + '" aria-hidden="true"></span>';
const short = (s) => String(s || '').replace(/\s*\(.*?\)/g, '').trim();
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem('nube-a-nube:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nube-a-nube:' + k, JSON.stringify(v)); } catch { /* se ignora */ } },
};
/* Ajustes del jugador. `sound` es el interruptor general de siempre (clave 'sfx'). */
const SET_DEF = { music: 0.5, sfx: 0.8, sens: 1, invert: false, fx: true, vib: true, quality: 'auto', autocam: null, look: 'none', contrast: null, diff: 'normal' };
const set = () => { const s = Object.assign({}, SET_DEF, store.get('settings', {}), { sound: store.get('sfx', true) }); if (s.autocam == null) s.autocam = matchMedia('(pointer: coarse)').matches; if (s.contrast == null) s.contrast = matchMedia('(prefers-contrast: more)').matches; return s; };
/* autocam: por defecto, prendida en pantallas táctiles (donde girar la cámara arrastrando es incómodo). */
/** Sacudón, hitstop, FOV y puntos flotantes: se apagan con reduced motion o desde Ajustes. */
const fxOn = () => !RM() && set().fx;
const ICONS = {
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  flash: '<path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
};
const ic = (n) => `<svg class="ix" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* Datos del sitio: los carga initPlay() desde el JSON que arma la página en build time. */
let D = { caps: [] };
let G = [];
let CAPS = {};
let AB = '/';
let NAMES = {};
let S = STR.es;
const NF = (n) => Number(n).toLocaleString(S.loc);
function capGotchas(cap, k) { return G.filter((g) => g.cap === cap && g.p === k).sort((a, b) => SEVO.indexOf(a.sev) - SEVO.indexOf(b.sev)); }
/* La nube de origen es la misma preferencia "Mi nube" del resto del sitio. */
const origin = () => { try { const o = localStorage.getItem(ORIGIN_KEY); return K.includes(o) ? o : ''; } catch { return ''; } };
function setOrigin(o) { try { if (o) localStorage.setItem(ORIGIN_KEY, o); else localStorage.removeItem(ORIGIN_KEY); } catch { /* se ignora */ } applyOrigin(o); const sel = document.getElementById('origin-select'); if (sel) sel.value = o; }
function live(m) { const l = document.getElementById('play-live'); if (!l) return; l.textContent = ''; setTimeout(() => { l.textContent = m; }, 30); }
function toast(m) { const t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status'); t.textContent = m; (document.querySelector('.play') || document.body).appendChild(t); setTimeout(() => t.remove(), 1800); }
function copy(text, ok) { if (!navigator.clipboard) return toast(S.copyFail); navigator.clipboard.writeText(text).then(() => toast(ok), () => toast(S.copyFail)); }

/* Assets reales (Poly Haven CC0 · Kenney MIT), servidos desde public/assets/3d. */
const HDRI = { hdr_fireplace: 'hdri/fireplace_256.hdr', hdr_sky: 'hdri/kloppenheim_06_puresky_512.hdr' };
const aURL = (p) => AB + 'assets/3d/' + p;
const aTex = (name, srgb, rep) => { const t = new THREE.TextureLoader().load(aURL('textures/' + name + '_512.jpg')); if (srgb) t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t; };
const aPBR = (base, rep) => ({ map: aTex(base + '_diff', true, rep), normalMap: aTex(base + '_nor_gl', false, rep), roughnessMap: aTex(base + '_rough', false, rep) });
function aEnv(E, name) {
  return new Promise((res) => {
    if (!HDRI[name]) return res(null);
    try { new THREE.RGBELoader().load(aURL(HDRI[name]), (tex) => { if (E.dead) return res(null); const pg = new THREE.PMREMGenerator(E.r); const env = pg.fromEquirectangular(tex).texture; pg.dispose(); tex.mapping = THREE.EquirectangularReflectionMapping; env.__eq = tex; res(env); }, undefined, () => res(null)); } catch { res(null); }
  });
}
function aGLTF(name, kit) {
  return new Promise((res) => {
    try { new THREE.GLTFLoader().load(aURL(`models/${kit}/${name}.glb`), (g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); res(g); }, undefined, () => res(null)); } catch { res(null); }
  });
}
const aGLB = (name, kit) => aGLTF(name, kit).then((g) => (g ? g.scene : null));

function fitTo(obj, size, axis) { const b = new THREE.Box3().setFromObject(obj); const s = b.getSize(new THREE.Vector3()); const d = axis === 'y' ? s.y : Math.max(s.x, s.z); if (d > 0) obj.scale.multiplyScalar(size / d); return obj; }
function sitOn(obj, y) { const b = new THREE.Box3().setFromObject(obj); obj.position.y += y - b.min.y; return obj; }
function sinkBase(obj, top) {
  obj.updateMatrixWorld(true); const ys = new Set(); const v = new THREE.Vector3();
  obj.traverse((o) => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); ys.add(Math.round(v.y * 1000) / 1000); } } });
  const lv = [...ys].sort((a, b) => a - b); const slabTop = lv.length > 1 ? lv[1] : lv[0]; obj.position.y += top - slabTop - 0.01; return obj;
}

/* ================= Juegos 3D ================= */
const GAMES = [
  ['enrutador', '', '', 'flash'],
  ['migracion', '', '', 'arch'],
  ['guardia', '', '', 'warn'],
  ['terminal', '', '', 'code'],
];
const TOUR = GAMES.map((g) => g[0]);
/** Nombre y descripción de cada juego en el idioma de la página (los completa initPlay). */
const nameGames = () => GAMES.forEach((g) => { const t = S.games[g[0]]; g[1] = t[0]; g[2] = t[1] + ' ' + S.levels3; });
const GM = { id: store.get('game3d', 'enrutador'), eng: null, st: null, running: false };
const HX = { aws: 0xd27a26, azure: 0x3b8fe8, gcp: 0x2fae74 };
const CSS_HX = (k) => '#' + HX[k].toString(16).padStart(6, '0');
const best = (id) => (store.get('best', {})[id] || 0);
/** Estrellas (0 a 3) por juego: la mejor marca queda guardada y se muestra en la tarjeta. */
const bestStars = (id) => (store.get('stars', {})[id] || 0);
// Accesorios del personaje: se desbloquean con el total de estrellas de los 4 juegos (máximo 12).
const LOOKS = [['none', 0], ['scarf', 3], ['antenna', 6], ['cape', 9], ['gold', 12]];
const totalStars = () => Object.values(store.get('stars', {})).reduce((a, n) => a + (n | 0), 0);
const lookOk = (l) => { const e = LOOKS.find((x) => x[0] === l); return !!e && totalStars() >= e[1]; };
const curLook = () => { const l = set().look; return lookOk(l) ? l : 'none'; };
// Dificultad: t multiplica los tiempos límite y los intervalos; s, las velocidades.
const DIFFS = { easy: { t: 1.5, s: 0.72 }, normal: { t: 1, s: 1 }, hard: { t: 0.8, s: 1.25 } };
const diffK = () => (GM.daily ? 'normal' : DIFFS[set().diff] ? set().diff : 'normal'); // el desafío del día se juega en Normal para todos
const DF = () => DIFFS[diffK()];
// Logros: se guardan con la fecha en que se consiguieron.
const ACH = ['first', 'all4', 'three', 'fast', 'hard', 'allstars', 'sage', 'pad', 'daily', 'tour'];
/** RNG determinista (FNV-1a + mulberry32): el desafío del día saca las mismas advertencias para todos. */
function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } let a = h >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Etiquetas que se atenúan cuando quedan pegadas a la cámara (no tapan la escena). */
const FADE = new Set();
function unlockAch(id) {
  const all = store.get('ach', {}); if (all[id]) return false;
  all[id] = new Date().toISOString().slice(0, 10); store.set('ach', all);
  toast(S.achGot(S.ach[id][0])); try { AU.sfx.coin(); } catch { /* se ignora */ }
  renderLearning(); return true;
}
// Récords de tiempo por nivel (tiempo de juego real: sin pausas ni carteles). No cuentan los niveles con tutorial.
const fmtT = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
function levelDone() {
  if (!GM.L || GM.prac) return; const lvl = GM.L.level, t = GM.lt || 0; GM.sessLv = GM.sessLv || [];
  if (GM.lvlTut || t <= 0) { GM.sessLv.push({ lvl, t, tut: true }); return; }
  const key = diffK() === 'normal' ? GM.id : GM.id + ':' + diffK(); const all = store.get('lvlbest', {}); const row = all[key] || {}; const prev = row[lvl]; const rec = !prev || t < prev;
  if (rec) { row[lvl] = +t.toFixed(2); all[key] = row; store.set('lvlbest', all); }
  if (t < 15) unlockAch('fast');
  GM.sessLv.push({ lvl, t, rec, prev });
}
const setStars = (id, n) => { const b = store.get('stars', {}); if (n > (b[id] || 0)) { b[id] = n; store.set('stars', b); } };
const starStr = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const cardMeta = (id) => { if (best(id)) return S.best + NF(best(id)) + ' · ' + starStr(bestStars(id)); const r = store.get('gstat', {})[id]; const tot = r ? r.ok + r.no : 0; return r && r.n && tot ? S.gstat(NF(r.n), Math.round((r.ok / tot) * 100)) : S.unplayed; };
const setBest = (id, v) => { const b = store.get('best', {}); if (v > (b[id] || 0)) { b[id] = v; store.set('best', b); return true; } return false; };
const easeO = (t) => 1 - Math.pow(1 - t, 3);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Motor común ---------- */
function makeEngine(cv, o) {
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  const QL = set().quality; let pr = QL === 'low' ? 1 : Math.min(devicePixelRatio, LOW() ? 1.5 : 2); r.setPixelRatio(pr); r.localClippingEnabled = true; r.shadowMap.enabled = !!o.shadows && QL !== 'low'; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = o.exposure || 1.1;
  const HC = set().contrast; if (HC) { o = Object.assign({}, o, { fog: 0, bloom: null }); }
  const sc = new THREE.Scene(); sc.background = new THREE.Color(o.bg); if (o.fog) sc.fog = new THREE.FogExp2(o.bg, o.fog); if (HC) sc.add(new THREE.AmbientLight(0xffffff, 0.35));
  const cam = new THREE.PerspectiveCamera(o.fov || 45, 1, 0.1, 200);
  let comp = null, bloom = null;
  try { if (o.bloom && QL !== 'low' && THREE.EffectComposer && THREE.UnrealBloomPass) { comp = new THREE.EffectComposer(r); comp.addPass(new THREE.RenderPass(sc, cam)); bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), o.bloom[0], o.bloom[1], o.bloom[2]); comp.addPass(bloom); } } catch { comp = null; }
  const E = { r, sc, cam, comp, fns: [], tws: [], raf: 0, t0: performance.now(), dead: false, paused: false, vis: true, q: 0, trauma: 0, hs: 0, kick: 0, fov0: 0 };
  /* Game feel: hitstop congela la simulación un instante, el kick abre el FOV y el trauma sacude la cámara. */
  E.feel = (ok) => { if (!fxOn()) return; E.hs = Math.max(E.hs, ok ? 0.05 : 0.11); E.trauma = Math.min(1, E.trauma + (ok ? 0.12 : 0.2)); if (ok) { if (!E.kick) E.fov0 = cam.fov; E.kick = Math.min(7, E.kick + 3.5); } };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { E.vis = es[0].isIntersecting; }) : null; if (io) io.observe(cv);
  E.size = () => { const b = cv.parentElement.getBoundingClientRect(); r.setSize(b.width, b.height, false); if (comp) comp.setSize(b.width, b.height); cam.aspect = b.width / b.height; E.aspect = cam.aspect; if (o.onSize) o.onSize(b.width, b.height, cam); cam.updateProjectionMatrix(); };
  E.size(); addEventListener('resize', E.size);
  E.tween = (obj, to, ms, done, ez) => { if (RM()) { Object.assign(obj, to); if (done) done(); return; } const from = {}; for (const k in to) from[k] = obj[k]; E.tws.push({ obj, from, to, ms, t: performance.now(), done, ez: ez || easeO }); };
  E.tw = (obj, to, ms, ez) => new Promise((res) => E.tween(obj, to, ms, res, ez));
  let last = performance.now(), acc = 0, frames = 0;
  /* Si el promedio baja de ~40 FPS: primero menos resolución, después sin bloom, después sin sombras. */
  const adapt = (raw) => {
    acc += raw; frames++; if (frames < 90) return; const avg = acc / frames; acc = 0; frames = 0;
    if (avg < 1 / 40) return;
    if (pr > 1) { pr = Math.max(1, pr - 0.25); r.setPixelRatio(pr); E.size(); }
    else if (comp) { comp = null; E.comp = null; }
    else if (r.shadowMap.enabled) { r.shadowMap.enabled = false; sc.traverse((m) => { if (m.material) [].concat(m.material).forEach((x) => { x.needsUpdate = true; }); }); }
    else return;
    E.q++;
  };
  const loop = (now) => {
    if (E.dead) return; if (!document.body.contains(cv)) { E.dispose(); return; }
    E.raf = requestAnimationFrame(loop);
    const raw = (now - last) / 1000; last = now;
    if (!E.vis) return;
    if (E.paused) { if (comp) comp.render(); else r.render(sc, cam); return; }
    if (GM.running && raw < 0.25 && QL === 'auto') adapt(raw);
    const dt = Math.max(0, Math.min(0.05, raw));
    E.tws = E.tws.filter((a) => { const p = Math.min(1, (now - a.t) / a.ms); const e = a.ez(p); for (const k in a.to) a.obj[k] = a.from[k] + (a.to[k] - a.from[k]) * e; if (p >= 1) { if (a.done) a.done(); return false; } return true; });
    let gdt = dt; if (E.hs > 0) { E.hs -= dt; gdt = dt * 0.06; }
    E.fns.forEach((f) => f(gdt, now / 1000, dt));
    if (comp) comp.render(); else r.render(sc, cam);
  };
  E.raf = requestAnimationFrame(loop);
  E.dispose = () => { E.dead = true; cancelAnimationFrame(E.raf); removeEventListener('resize', E.size); if (io) io.disconnect(); try { r.dispose(); } catch { /* se ignora */ } };
  return E;
}
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t._c = c; t._x = x; return t; }
function wrapLines(x, text, maxW, maxLines) { const words = String(text).split(' '); const out = []; let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; if (out.length === maxLines - 1) { const rest = words.slice(words.indexOf(w)).join(' '); let r2 = rest; while (x.measureText(r2 + '…').width > maxW && r2.length) r2 = r2.slice(0, -1); out.push(r2 + (r2.length < rest.length ? '…' : '')); return out; } } else line = t; } out.push(line); return out; }
function textSprite(text, o) {
  o = Object.assign({ w: 640, size: 34, pad: 22, bg: 'rgba(10,10,10,.82)', fg: '#ededed', border: 'rgba(255,255,255,.18)', lines: 3, scale: 0.006 }, o);
  const meas = document.createElement('canvas').getContext('2d'); meas.font = `600 ${o.size}px Geist, system-ui, sans-serif`;
  const lines = wrapLines(meas, text, o.w - o.pad * 2, o.lines); const h = o.pad * 2 + lines.length * o.size * 1.25 + (o.tag ? o.size : 0);
  const t = ctex(o.w, Math.ceil(h), (x, w, hh) => { x.fillStyle = o.bg; roundRect(x, 1, 1, w - 2, hh - 2, 18); x.fill(); x.strokeStyle = o.border; x.lineWidth = 2; x.stroke(); let y = o.pad; if (o.tag) { x.fillStyle = o.tagColor || '#a1a1a1'; x.font = `500 ${o.size * 0.62}px "Geist Mono", monospace`; x.fillText(o.tag, o.pad, y + o.size * 0.6); y += o.size; } x.fillStyle = o.fg; x.font = `600 ${o.size}px Geist, system-ui, sans-serif`; lines.forEach((l, i) => x.fillText(l, o.pad, y + o.size * (i + 0.95) * 1.2)); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(o.w * o.scale, h * o.scale, 1); return s;
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
let DOT = null;
/** Textura de partícula suave (círculo con halo), compartida por todas las explosiones. */
const dotTex = () => DOT || (DOT = ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
function burst(E, pos, color, n = 40) {
  if (RM()) return;
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3); const v = [];
  for (let i = 0; i < n; i++) { p.set([pos.x, pos.y, pos.z], i * 3); const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3.5; v.push(new THREE.Vector3(Math.cos(a) * r, 2 + Math.random() * 4, Math.sin(a) * r)); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color, map: dotTex(), size: 0.32, sizeAttenuation: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, m); E.sc.add(pts); let life = 0;
  const f = (dt) => { life += dt; const a = g.attributes.position.array; for (let i = 0; i < n; i++) { v[i].y -= 9 * dt; v[i].x *= 1 - dt * 1.5; v[i].z *= 1 - dt * 1.5; a[i * 3] += v[i].x * dt; a[i * 3 + 1] += v[i].y * dt; a[i * 3 + 2] += v[i].z * dt; } g.attributes.position.needsUpdate = true; m.opacity = Math.max(0, 1 - life / 1.1); m.size = 0.32 * (1 - life * 0.5); if (life > 1.1) { E.sc.remove(pts); g.dispose(); m.dispose(); E.fns.splice(E.fns.indexOf(f), 1); } };
  E.fns.push(f);
  if (n >= 30) ring(E, pos, color);
}
/** Onda expansiva plana: marca el lugar del acierto sin tapar la escena. */
function ring(E, pos, color) {
  if (!fxOn()) return;
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const r = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), m); r.rotation.x = -Math.PI / 2; r.position.set(pos.x, Math.max(0.05, pos.y - 1.1), pos.z); E.sc.add(r); let life = 0;
  const f = (dt, t, rdt) => { life += rdt || dt; const k = life / 0.55; r.scale.setScalar(0.3 + k * 2.4); m.opacity = Math.max(0, 0.9 * (1 - k)); if (k >= 1) { E.sc.remove(r); r.geometry.dispose(); m.dispose(); E.fns.splice(E.fns.indexOf(f), 1); } };
  E.fns.push(f);
}
/** Sacudón por trauma: se suma por evento y decae solo; el avatar lo aplica después de seguir al personaje. */
function shake(E, amt = 0.25) { if (!fxOn()) return; E.trauma = Math.min(1, E.trauma + amt * 1.6); }

function startScreen() {
  const g = GAMES.find((x) => x[0] === GM.id);
  return `<div class="ovc"><span class="k2" style="margin:0">${g[1]}${best(g[0]) ? ' · ' + S.bestShort + ' ' + NF(best(g[0])) : ''}</span><h2>${esc(g[2])}</h2><p>${S.how[GM.id]} ${S.mv}</p><div class="chips" style="justify-content:center"><button type="button" class="btn pri" data-gstart>${ic('flash')}${S.start}</button><button type="button" class="btn" data-gdaily title="${esc(S.dailyHint)}">${ic('calendar')}${S.dailyBtn}</button><button type="button" class="btn" data-gtour title="${esc(S.tourHint)}">${ic('route')}${S.tourBtn}</button><button type="button" class="btn" data-gset>${ic('gear')}${S.settings}</button></div>${gstatLine(g[0])}${dailyBest(g[0]) ? `<p class="dch">${S.dailyBest(NF(dailyBest(g[0])))}</p>` : ''}${tourBest() ? `<p class="dch">${S.tourBestL(NF(tourBest()))}</p>` : ''}</div>`;
}
/** Estadísticas acumuladas por juego: partidas y aciertos (incluye práctica). */
const gstat = (id) => store.get('gstat', {})[id] || { n: 0, ok: 0, no: 0 };
const bumpStat = (id, f) => { const all = store.get('gstat', {}); const r = all[id] || { n: 0, ok: 0, no: 0 }; r[f]++; all[id] = r; store.set('gstat', all); };
function gstatLine(id) { const r = gstat(id); const tot = r.ok + r.no; return r.n && tot ? `<p class="gst">${S.gstat(NF(r.n), Math.round((r.ok / tot) * 100))}</p>` : ''; }
/** Aciertos por nube de la partida en curso. */
function perCloudHTML(c = GM.sessC || {}) { const ks = K.filter((k) => c[k] && c[k][1]); return ks.length ? `<div class="pcl"><span class="k2">${S.perCloud}</span>${ks.map((k) => `<span style="--pc:${CLOUD_HEX(k)}"><i></i>${C[k]} <b>${c[k][0]}/${c[k][1]}</b></span>`).join('')}</div>` : ''; }
/** Récord del desafío de hoy por juego (se reinicia al cambiar el día). */
const dailyBest = (id) => { const d = store.get('dch', {}); return d.day === dayKey(new Date()) ? d.best?.[id] || 0 : 0; };
const setDailyBest = (id, v) => { const today = dayKey(new Date()); let d = store.get('dch', {}); if (d.day !== today) d = { day: today, best: {} }; d.best = d.best || {}; const rec = v > (d.best[id] || 0); if (rec) d.best[id] = v; store.set('dch', d); return rec; };
async function mountGame() {
  if (GM.eng) { GM.eng.dispose(); GM.eng = null; }
  if (GM.cleanup) { GM.cleanup(); GM.cleanup = null; }
  GM.running = false; setPause(false); showPauseBtn(false); AU.music.stop(); GM.setOpen = false; endTutorial(false); GM.daily = null; GM.hint = null; GM.prac = null; GM.pracCaps = null; GM.lastMiss = null; FADE.clear(); hideWhy();
  const cv = document.getElementById('c3'); if (!cv) return;
  const ov = document.getElementById('ov'); ov.hidden = false;
  document.getElementById('hud2').innerHTML = '';
  const tk = (GM.tk = (GM.tk || 0) + 1);
  if (!THREE) {
    ov.innerHTML = `<div class="ovc"><span class="k2" style="margin:0">${S.loading}</span></div>`;
    try { await loadThree(); } catch { document.getElementById('nogl').hidden = false; ov.hidden = true; return; }
    if (tk !== GM.tk) return;
  }
  ov.innerHTML = startScreen();
  try { GM.eng = ({ enrutador: gRouter, migracion: gIsland, guardia: gOncall, terminal: gTerminal })[GM.id](cv); } catch (e) { console.error(e); document.getElementById('nogl').hidden = false; }
}
/** Lista de advertencias para repasar debajo del juego. */
function reviewHTML(review) { return review && review.length ? `<div class="review"><p class="k2">${S.toReview}</p>${review.map((g) => `<details class="g"><summary><span class="t">${pm(g.p)} ${esc(g.t)}</span><span class="pill">${C[g.p]}</span></summary><div class="bd"><p>${esc(g.b)}</p>${g.href ? `<p><a href="${esc(g.href)}">${S.seeArch}</a></p>` : ''}<span class="src">${g.src.slice(0, 1).map((s) => `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.replace(/^https?:\/\//, ''))}</a>`).join('')}</span></div></details>`).join('')}</div>` : ''; }
function endScreen(score, lines, share, review, stars) {
  hideWhy();
  GM.running = false; showPauseBtn(false); vibrate([30, 40, 30]); AU.music.stop(); AU.sfx.win(); endTutorial(false);
  const prac = !!GM.prac; bumpStat(GM.id, 'n');
  // Lo fallado en esta partida (sin repetidos), para "Practicar lo fallado".
  const seen = new Set(); GM.lastMiss = (review || []).filter((g) => g && g.key && !seen.has(g.key) && seen.add(g.key)); review = GM.lastMiss;
  if (GM.tour) return tourStep(score, lines, review);
  const dRec = GM.daily && !prac ? setDailyBest(GM.id, score) : false; if (GM.daily) { unlockAch('daily'); share = S.dailyShare(GM.daily) + share; }
  stars = Math.max(0, Math.min(3, stars | 0)); let rec = false, unl = [];
  if (!prac) {
    rec = setBest(GM.id, score); const ts0 = totalStars(); setStars(GM.id, stars); const ts1 = totalStars();
    unl = LOOKS.filter(([, n]) => n > 0 && ts0 < n && ts1 >= n).map(([l]) => S.look[l]);
    const played = store.get('played', {}); played[GM.id] = 1; store.set('played', played);
    unlockAch('first'); if (GAMES.every((g) => played[g[0]])) unlockAch('all4'); if (stars === 3) unlockAch('three'); if (stars === 3 && diffK() === 'hard') unlockAch('hard'); if (ts1 >= 12) unlockAch('allstars');
  }
  if (progStats().dom >= 10) unlockAch('sage');
  const ov = document.getElementById('ov'); if (!ov) return;
  const lv = (GM.sessLv || []).length ? `<div class="lvt"><span class="k2">${S.lvTitle}${diffK() !== 'normal' ? ' · ' + S.diff[diffK()] : ''}</span>${GM.sessLv.map((r) => `<span class="${r.rec ? 'rec' : ''}">${S.lvRow(r.lvl + 1)} · <b>${fmtT(r.t)}</b> · ${r.tut ? S.lvTut : r.rec ? '★ ' + S.lvNew : S.lvBest(fmtT(r.prev))}</span>`).join('')}</div>` : '';
  const learned = GM.sessNew ? `<p class="lrn">${S.learned(GM.sessNew, progStats().dom)}</p>` : '';
  ov.innerHTML = `<div class="ovc end"><span class="k2" style="margin:0">${prac ? S.practiceTag : rec ? S.newBest : S.best + NF(best(GM.id))}</span><div class="stars" role="img" aria-label="${S.starsLabel(stars)}">${[0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}" style="--i:${i}">★</span>`).join('')}</div><div class="big">${NF(score)}</div>${GM.daily ? `<p class="dch">${S.dailyBtn} · ${S.dailyEnd(NF(dailyBest(GM.id)), dRec)}</p>` : ''}${prac ? `<p class="dch">${S.practiceEnd}</p>` : ''}<p>${lines}${GM.hints ? ' ' + S.hintsUsed(GM.hints) : ''}</p>${perCloudHTML()}${lv}${learned}${unl.length ? `<p class="unl">${S.unlocked(unl.join(', '))}</p>` : ''}
    <div class="chips" style="justify-content:center"><button type="button" class="btn pri" ${GM.daily ? 'data-gdaily' : 'data-gstart'}>${ic('refresh')}${S.again}</button>${review.length ? `<button type="button" class="btn" data-gpractice title="${esc(S.practiceHint)}">${ic('target')}${S.practiceBtn(review.length)}</button>` : ''}<button type="button" class="btn" data-gshare="${esc(share)}">${ic('share')}${S.copyResult}</button></div></div>`;
  ov.hidden = false;
  const h = document.getElementById('hud2');
  if (h) h.innerHTML = reviewHTML(review);
  renderLearning();
  document.querySelectorAll('.gcard em').forEach((em, i) => { const id = GAMES[i][0]; em.textContent = cardMeta(id); });
  const b = ov.querySelector('[data-gstart],[data-gdaily]'); if (b) b.focus({ preventScroll: true });
}

/* ================= Gira multinube: el nivel 1 de los 4 juegos seguidos ================= */
/** Niveles que se juegan: en la gira, solo el primero de cada juego. */
const lvCap = (LV) => (GM.tour ? 1 : LV.length);
const tourBest = () => store.get('tourbest', 0) | 0;
const gName = (id) => GAMES.find((g) => g[0] === id)[1];
function markCard(id) { document.querySelectorAll('.gcard').forEach((c) => { const on = c.dataset.game === id; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); }
/** Pasa al juego `id` de la gira y lo arranca sin pasar por la pantalla de inicio. */
async function tourGo(id) {
  if (!GM.tour || !id) return;
  GM.id = id; markCard(id); await mountGame();
  const b = GM.tour && GM.eng && document.querySelector('#ov [data-gstart]'); if (b) b.click();
}
function tourStep(score, lines, review) {
  const T = GM.tour; const c = GM.sessC || {};
  const ok = (GM.sessLv || []).length > 0; lines = S.tourLv(gName(GM.id), ok);
  T.rows.push({ id: GM.id, score, ok });
  K.forEach((k) => { if (c[k]) { const r = (T.c[k] = T.c[k] || [0, 0]); r[0] += c[k][0]; r[1] += c[k][1]; } });
  const seen = new Set(T.review.map((g) => g.key)); review.forEach((g) => { if (!seen.has(g.key)) { seen.add(g.key); T.review.push(g); } });
  T.learned += GM.sessNew || 0; T.hints += GM.hints || 0;
  const total = T.rows.reduce((a, r) => a + r.score, 0);
  const rows = `<div class="lvt"><span class="k2">${S.tourRows}</span>${T.rows.map((r) => `<span>${r.ok ? '✓' : '✗'} ${esc(gName(r.id))} · <b>${NF(r.score)}</b></span>`).join('')}</div>`;
  const ov = document.getElementById('ov'); if (!ov) return;
  const next = TOUR[T.rows.length];
  if (next) {
    ov.innerHTML = `<div class="ovc end"><span class="k2" style="margin:0">${S.tourTag(T.rows.length, TOUR.length)}</span><div class="big">${NF(total)}</div><p>${lines}</p>${rows}
    <div class="chips" style="justify-content:center"><button type="button" class="btn pri" data-gtournext>${ic('route')}${S.tourNext(gName(next))}</button><button type="button" class="btn" data-gtourquit>${ic('close')}${S.tourQuit}</button></div></div>`;
  } else {
    GM.tour = null; GM.lastMiss = null;
    const prev = tourBest(); const rec = total > prev; if (rec) store.set('tourbest', total); unlockAch('tour');
    const share = S.tourShare(NF(total), T.rows.map((r) => `${gName(r.id)} ${NF(r.score)}`).join(' · '));
    const learned = T.learned ? `<p class="lrn">${S.learned(T.learned, progStats().dom)}</p>` : '';
    ov.innerHTML = `<div class="ovc end"><span class="k2" style="margin:0">${rec ? S.tourNewBest : S.tourBestL(NF(prev))}</span><h2 style="margin:4px 0 0">${S.tourDone}</h2><div class="big">${NF(total)}</div><p>${S.tourSum(T.rows.filter((r) => r.ok).length, T.rows.length)}${T.hints ? ' ' + S.hintsUsed(T.hints) : ''}</p>${rows}${perCloudHTML(T.c)}${learned}
    <div class="chips" style="justify-content:center"><button type="button" class="btn pri" data-gtour>${ic('refresh')}${S.tourAgain}</button><button type="button" class="btn" data-gshare="${esc(share)}">${ic('share')}${S.copyResult}</button></div></div>`;
    const h = document.getElementById('hud2'); if (h) h.innerHTML = reviewHTML(T.review.slice(0, 12));
    renderLearning();
  }
  ov.hidden = false; live(S.tourTag(T.rows.length, TOUR.length) + ' · ' + NF(total));
  document.querySelectorAll('.gcard em').forEach((em, i) => { em.textContent = cardMeta(GAMES[i][0]); });
  const b = ov.querySelector('[data-gtournext],[data-gtour]'); if (b) b.focus({ preventScroll: true });
}

/* ================= Game feel: ruido, polvo, puntos flotantes y Nubi ================= */
/** Ruido determinista en [-1, 1] para el sacudón (no depende de Math.random por frame). */
function noise1(t, seed) { const x = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }
/** Polvo al aterrizar de un salto alto. */
function dust(E, pos, y) {
  const n = 10, g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xd9d2c3, transparent: true, opacity: 0.7, depthWrite: false });
  const geo = new THREE.SphereGeometry(0.09, 6, 4); const v = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const b = new THREE.Mesh(geo, m); b.position.set(pos.x, y + 0.08, pos.z); g.add(b); v.push([Math.cos(a) * 1.8, Math.sin(a) * 1.8]); }
  E.sc.add(g); let life = 0;
  const f = (dt) => { life += dt; g.children.forEach((b, i) => { b.position.x += v[i][0] * dt; b.position.z += v[i][1] * dt; b.position.y += dt * 0.4; b.scale.setScalar(1 + life * 3); }); m.opacity = Math.max(0, 0.7 - life * 1.6); if (life > 0.45) { E.sc.remove(g); geo.dispose(); m.dispose(); E.fns.splice(E.fns.indexOf(f), 1); } };
  E.fns.push(f);
}
/** Puntos ganados: suben sobre el personaje y se desvanecen. */
function popup(E, pos, text) {
  if (!fxOn()) return;
  const sp = textSprite(text, { w: 260, size: 64, pad: 10, lines: 1, bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', fg: '#ffe17a', scale: 0.0055 });
  const bx = sp.scale.x, by = sp.scale.y; sp.material.depthTest = false; sp.renderOrder = 10; sp.position.set(pos.x, pos.y + 2.3, pos.z); E.sc.add(sp); let life = 0;
  const f = (dt, t, rdt) => { life += rdt || dt; sp.position.y += (rdt || dt) * 1.1; sp.material.opacity = Math.min(1, 3 - life * 3); const s = life < 0.12 ? 0.6 + life * 4 : 1; sp.scale.set(bx * s, by * s, 1); if (life > 1) { E.sc.remove(sp); sp.material.map.dispose(); sp.material.dispose(); E.fns.splice(E.fns.indexOf(f), 1); } };
  E.fns.push(f);
}
/**
 * Nubi: la nubecita que te acompaña. Flota sobre tu hombro, te mira, festeja los aciertos y se
 * pone gris (con lluvia) cuando te equivocás. Su antena toma el color de tu nube de origen.
 */
function makeNubi(E) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, emissive: 0x9fb6ff, emissiveIntensity: 0.18, flatShading: true });
  const puff = new THREE.IcosahedronGeometry(1, 1);
  [[0, 0, 0, 0.36], [-0.3, -0.06, 0, 0.26], [0.3, -0.05, 0, 0.27], [-0.13, 0.17, -0.04, 0.24], [0.16, 0.15, -0.05, 0.22]].forEach(([x, y, z, r]) => { const m = new THREE.Mesh(puff, skin); m.position.set(x, y, z); m.scale.setScalar(r); m.castShadow = true; body.add(m); });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1a1a22 }); const eyeG = new THREE.SphereGeometry(0.05, 10, 8);
  const eyes = [-0.11, 0.11].map((x) => { const e = new THREE.Mesh(eyeG, eyeM); e.position.set(x, 0.03, 0.33); e.scale.set(1, 1.35, 0.6); body.add(e); return e; });
  const cheekM = new THREE.MeshBasicMaterial({ color: 0xff9db0, transparent: true, opacity: 0.7 });
  [-0.2, 0.2].forEach((x) => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), cheekM); c.position.set(x, -0.05, 0.335); body.add(c); });
  const o = origin(); const tipC = o ? HX[o] : 0xffd34d;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), new THREE.MeshBasicMaterial({ color: 0x9aa4b8 })); stem.position.y = 0.42; body.add(stem);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: tipC })); tip.position.y = 0.52; body.add(tip);
  g.scale.setScalar(0.7); E.sc.add(g);
  const N = { mood: 0, moodT: 0, hop: 0, spin: 0, init: false }; const tgt = new THREE.Vector3(); const gray = new THREE.Color(0x8d97a8), white = new THREE.Color(0xffffff);
  let bub = null, bubT = 0;
  /** Globo de diálogo sobre Nubi; reemplaza al anterior. */
  N.say = (text, ms) => { if (bub) { g.remove(bub); bub.material.map.dispose(); bub.material.dispose(); } bub = textSprite(text, { w: 460, size: 38, pad: 16, lines: 2, bg: 'rgba(22,24,32,.94)', fg: '#ffffff', border: 'rgba(255,255,255,.4)', scale: 0.0078 }); bub.material.color.setScalar(0.92); bub.material.depthTest = false; bub.renderOrder = 11; bub.position.y = 1.25; g.add(bub); bubT = (ms || 1800) / 1000; };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  N.react = (ok) => { N.say(pick(ok ? S.nubiOk : S.nubiNo), 1300); N.react2(ok); };
  N.react2 = (ok) => { if (RM()) { N.mood = ok ? 1 : -1; N.moodT = 0.8; return; } N.mood = ok ? 1 : -1; N.moodT = ok ? 0.9 : 1.4; if (ok) { N.hop = 0.5; N.spin = Math.PI * 2; } else burst(E, g.position.clone().add(new THREE.Vector3(0, -0.2, 0)), 0x6fa8ff, 14); };
  N.update = (dt, t, player, cam) => {
    const ry = player.rotation.y; tgt.set(player.position.x + Math.cos(ry) * 0.75 - Math.sin(ry) * 0.35, player.position.y + 1.85, player.position.z - Math.sin(ry) * 0.75 - Math.cos(ry) * 0.35);
    if (!N.init) { g.position.copy(tgt); N.init = true; }
    g.position.lerp(tgt, 1 - Math.pow(0.03, dt));
    N.moodT = Math.max(0, N.moodT - dt); if (!N.moodT) N.mood = 0; N.hop = Math.max(0, N.hop - dt);
    const bob = Math.sin(t * 3.2) * 0.07 + (N.hop ? Math.sin((0.5 - N.hop) / 0.5 * Math.PI) * 0.45 : 0) - (N.mood < 0 ? 0.18 : 0);
    body.position.y = bob;
    const face = Math.atan2(cam.position.x - g.position.x, cam.position.z - g.position.z);
    if (N.spin > 0) { const d = Math.min(N.spin, dt * 14); N.spin -= d; body.rotation.y += d; } else { let d = face - body.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); body.rotation.y += d * Math.min(1, dt * 6); }
    body.rotation.z = N.mood < 0 ? Math.sin(t * 2) * 0.12 : Math.sin(t * 1.7) * 0.05;
    skin.color.lerp(N.mood < 0 ? gray : white, Math.min(1, dt * 8)); skin.emissive.setHex(N.mood > 0 ? 0x7dffb0 : 0x9fb6ff); skin.emissiveIntensity = N.mood > 0 ? 0.35 : 0.18;
    if (bub) { bubT -= dt; bub.material.opacity = Math.min(1, bubT * 4); if (bubT <= 0) { g.remove(bub); bub.material.map.dispose(); bub.material.dispose(); bub = null; } }
    const blink = (t % 3.7) < 0.12; eyes.forEach((e) => { e.scale.y = N.mood > 0 ? 0.45 : blink ? 0.15 : N.mood < 0 ? 0.9 : 1.35; });
  };
  return N;
}

/**
 * Personaje de los cuatro juegos, armado con primitivas (no descarga nada). Mide ~1.2 de alto
 * y mira hacia +z. Toma el color de la nube de origen.
 * Camina con brazos y piernas en contrafase, encoge las piernas en el aire y respira en reposo.
 */
/* Joystick (Gamepad API, mapeo estándar). Cada consumidor lleva sus propios flancos de botón. */
const PADPREV = {};
function readPad(who) {
  const list = navigator.getGamepads ? [...navigator.getGamepads()] : []; const g = list.find((x) => x && x.connected); if (!g) return null;
  const now = g.buttons.map((b) => !!(b && b.pressed)); const prev = PADPREV[who] || []; PADPREV[who] = now;
  const edge = (i) => now[i] && !prev[i]; const dz = (v) => (Math.abs(v || 0) < 0.18 ? 0 : v);
  return { x: dz(g.axes[0]) + (now[15] ? 1 : 0) - (now[14] ? 1 : 0), y: -dz(g.axes[1]) + (now[12] ? 1 : 0) - (now[13] ? 1 : 0), rx: dz(g.axes[2]), jump: edge(0), act: edge(1) || edge(2), hint: edge(3), start: edge(9) || edge(8) };
}
// Fuera de la partida (o en pausa) el motor no corre: un sondeo liviano maneja Start y el botón A en los menús.
let padLoop = 0;
addEventListener('gamepadconnected', () => {
  if (GM.A && GM.A.say) GM.A.say(S.padOn, 4200); if (GM.running) unlockAch('pad');
  if (padLoop) return;
  const tick = () => {
    const gp = readPad('menu'); if (!gp) { padLoop = 0; return; }
    if (gp.start && GM.running && !GM.setOpen) setPause(!(GM.eng && GM.eng.paused));
    else if (gp.jump && !GM.setOpen) { const b = document.querySelector('#ov:not([hidden]) [data-gtournext], #ov:not([hidden]) [data-gstart], #ov:not([hidden]) [data-gresume]') || document.querySelector('#ov:not([hidden]) [data-gdaily]'); if (b) b.click(); }
    padLoop = requestAnimationFrame(tick);
  };
  padLoop = requestAnimationFrame(tick);
});

function makeHero(look) {
  const o = origin(); const main = look === 'gold' ? 0xf2c14e : o ? HX[o] : 0x4b3fd6;
  const M = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.6 : r, flatShading: true });
  const suit = look === 'gold' ? new THREE.MeshStandardMaterial({ color: main, roughness: 0.35, metalness: 0.35, emissive: 0x3a2a00, flatShading: true }) : M(main), dark = M(0x23262f, 0.8), skin = M(0xffd3ad, 0.7), white = M(0xf4f6fb, 0.4), eye = new THREE.MeshBasicMaterial({ color: 0x15161c });
  const g = new THREE.Group(); const root = new THREE.Group(); g.add(root);
  const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; (parent || root).add(m); return m; };
  const limb = (x, y, w, h, mat, foot) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); root.add(pv); mesh(new THREE.BoxGeometry(w, h, w * 1.05), mat, 0, -h / 2, 0, pv); if (foot) mesh(new THREE.BoxGeometry(w * 1.1, 0.08, w * 1.6), dark, 0, -h + 0.02, 0.04, pv); return pv; };
  const legs = [limb(-0.11, 0.38, 0.14, 0.32, dark, true), limb(0.11, 0.38, 0.14, 0.32, dark, true)];
  const torso = mesh(new THREE.BoxGeometry(0.46, 0.4, 0.3), suit, 0, 0.58, 0); torso.geometry.translate(0, 0, 0);
  mesh(new THREE.BoxGeometry(0.2, 0.14, 0.02), white, 0, 0.6, 0.16); // credencial
  const arms = [limb(-0.29, 0.75, 0.12, 0.34, suit), limb(0.29, 0.75, 0.12, 0.34, suit)];
  arms.forEach((a) => mesh(new THREE.SphereGeometry(0.07, 8, 6), skin, 0, -0.36, 0, a));
  const head = new THREE.Group(); head.position.y = 0.98; root.add(head);
  mesh(new THREE.SphereGeometry(0.25, 14, 10), skin, 0, 0, 0, head);
  [-0.09, 0.09].forEach((x) => { const e = mesh(new THREE.SphereGeometry(0.035, 8, 6), eye, x, -0.02, 0.235, head); e.scale.set(1, 1.4, 0.6); });
  const cap = mesh(new THREE.SphereGeometry(0.262, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), suit, 0, 0.08, 0, head); cap.scale.y = 0.85;
  mesh(new THREE.BoxGeometry(0.34, 0.03, 0.16), suit, 0, 0.12, 0.24, head); // visera
  const set = mesh(new THREE.TorusGeometry(0.27, 0.018, 6, 20, Math.PI), dark, 0, 0.02, 0, head); set.rotation.z = 0; // vincha del headset
  mesh(new THREE.BoxGeometry(0.05, 0.1, 0.1), dark, -0.27, 0, 0, head); mesh(new THREE.BoxGeometry(0.05, 0.1, 0.1), dark, 0.27, 0, 0, head);
  // Accesorios desbloqueables.
  let cape = null, bulb = null, tail = null;
  if (look === 'scarf') { const red = M(0xd8433b, 0.7); const ring = mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 16), red, 0, 0.8, 0); ring.rotation.x = Math.PI / 2; tail = new THREE.Group(); tail.position.set(0.1, 0.8, -0.12); root.add(tail); mesh(new THREE.BoxGeometry(0.09, 0.03, 0.3), red, 0, 0, -0.15, tail); }
  if (look === 'antenna') { mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), dark, 0.08, 0.36, 0, head); bulb = mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0x7cf2ff, emissive: 0x2ad8ff, emissiveIntensity: 1.5 }), 0.08, 0.52, 0, head); }
  if (look === 'cape') { cape = new THREE.Group(); cape.position.set(0, 0.78, -0.16); root.add(cape); const c = mesh(new THREE.BoxGeometry(0.44, 0.5, 0.03), M(0xe8553a, 0.8), 0, -0.25, 0, cape); c.castShadow = true; }
  let ph = 0;
  const update = (dt, t, speed, air) => {
    if (cape) cape.rotation.x = Math.max(cape.rotation.x - dt * 3, Math.min(1.1, (air ? 0.9 : speed * 0.8) + Math.sin(t * 6) * 0.05 * speed));
    if (tail) tail.rotation.x = 0.2 + speed * 0.6 + Math.sin(t * 9) * 0.12 * speed;
    if (bulb) bulb.material.emissiveIntensity = 1 + Math.sin(t * 4) * 0.6;
    ph += dt * (6 + speed * 8); const sw = air ? 0 : Math.sin(ph) * 0.75 * Math.min(1, speed);
    legs[0].rotation.x = air ? -0.6 : sw; legs[1].rotation.x = air ? 0.35 : -sw;
    arms[0].rotation.x = air ? -2.4 : -sw * 0.9; arms[1].rotation.x = air ? -2.4 : sw * 0.9;
    arms[0].rotation.z = air ? -0.25 : 0; arms[1].rotation.z = air ? 0.25 : 0;
    root.position.y = air ? 0 : Math.abs(Math.sin(ph)) * 0.05 * Math.min(1, speed) + (speed < 0.05 ? Math.sin(t * 2.2) * 0.012 : 0);
    head.rotation.z = speed < 0.05 ? Math.sin(t * 1.3) * 0.04 : 0;
  };
  update(0, 0, 0, false);
  return { g, update };
}

/* ================= Motor común: personaje en tercera persona ================= */
function makeAvatar(E, cv, o) {
  o = Object.assign({ start: new THREE.Vector3(0, 0, 0), speed: 4.6, jump: 8.2, camDist: 6.2, camH: 3.3, fallY: -3, yaw: -Math.PI / 2 }, o);
  const { sc, cam } = E;
  const A = { pos: o.start.clone(), vel: new THREE.Vector3(), ground: null, yaw: o.yaw, carry: null, cols: [], picks: [], zones: [], keys: {}, joy: { x: 0, y: 0 }, jumpQ: false, enabled: false, lastPrompt: null, onFall: null, onTick: null };
  const player = new THREE.Group(); sc.add(player); A.player = player;
  let hero = makeHero(curLook()); player.add(hero.g);
  // Alto contraste: anillo bajo el personaje y una marca (anillo negro y amarillo, visible a través de todo) bajo cada cosa que se puede agarrar.
  const hc = set().contrast; const hcMarks = new Map(); const hcBox = new THREE.Box3(), hcTmp = new THREE.Box3();
  const ringM = (r0, r1, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true })); m.rotation.x = -Math.PI / 2; m.renderOrder = 10; return m; };
  if (hc) { const ring = ringM(0.42, 0.56, 0x00e5ff); ring.position.y = 0.03; player.add(ring); }
  const hcUpdate = () => {
    A.picks.forEach((p) => { if (!hcMarks.has(p) && p.parent) { const g = new THREE.Group(); const y = ringM(0.6, 0.82, 0xffe14d); y.renderOrder = 11; g.add(ringM(0.8, 1, 0x000000), y); sc.add(g); hcMarks.set(p, g); } });
    hcMarks.forEach((g, p) => {
      if (!p.parent || p.userData.done || !A.picks.includes(p)) { sc.remove(g); hcMarks.delete(p); return; }
      g.visible = p !== A.carry && p.visible !== false; if (!g.visible) return;
      // Caja solo de las mallas (sin los carteles con el nombre) para ubicar y escalar la marca.
      p.updateMatrixWorld(true); hcBox.makeEmpty();
      p.traverse((m) => { if (m.isMesh && m.geometry) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); hcBox.union(hcTmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); } });
      if (hcBox.isEmpty()) return; const r = Math.max(0.3, Math.max(hcBox.max.x - hcBox.min.x, hcBox.max.z - hcBox.min.z) * 0.62);
      g.position.set((hcBox.min.x + hcBox.max.x) / 2, hcBox.min.y + 0.03, (hcBox.min.z + hcBox.max.z) / 2); g.scale.setScalar(r);
    });
  };
  A.setLook = (l) => { player.remove(hero.g); hero = makeHero(l); player.add(hero.g); };
  const bea = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), new THREE.MeshBasicMaterial({ color: 0xffd34d })); bea.rotation.x = Math.PI; bea.visible = false; sc.add(bea);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })); disc.rotation.x = -Math.PI / 2; sc.add(disc);
  const nubi = makeNubi(E); A.react = nubi.react; A.say = nubi.say;
  if (o.flashlight) { const fl = new THREE.SpotLight(0xfff2d6, 0, 14, 0.5, 0.5, 1.2); fl.position.set(0, 1.4, 0); const tg = new THREE.Object3D(); tg.position.set(0, 0.6, 3); player.add(fl); player.add(tg); fl.target = tg; A.flash = fl; }
  const inside = (c, x, z) => (c.t === 'cyl' ? Math.hypot(x - c.x, z - c.z) <= c.r : Math.abs(x - c.x) <= c.hw && Math.abs(z - c.z) <= c.hd);
  A.autocam = set().autocam;
  A.spawn = (v) => { A.pos.copy(v || o.start); A.vel.set(0, 0, 0); A.ground = null; A.lastScore = null; A.idleAt = null; };
  A.dist = (obj) => Math.hypot(obj.position.x - A.pos.x, obj.position.z - A.pos.z);
  A.nearest = (list, r) => { let best = null, bd = r; list.forEach((x) => { const p = x.position || x.pos; const d = Math.hypot(p.x - A.pos.x, p.z - A.pos.z); if (d < bd && Math.abs(p.y - A.pos.y) < 2.4) { bd = d; best = x; } }); return best; };
  A.pick = (obj) => { A.carry = obj; obj.userData.carried = true; SFX.pick(); E.tween(obj.scale, { x: 0.72, y: 0.72, z: 0.72 }, 150); };
  A.drop = () => { const c = A.carry; if (!c) return null; A.carry = null; c.userData.carried = false; c.scale.setScalar(1); c.position.set(A.pos.x, (A.ground ? A.ground.top : A.pos.y) + 0.45, A.pos.z); return c; };
  A.act = () => {
    if (!A.enabled) return; A.idleAt = null;
    if (A.carry) { const z = A.nearest(A.zones.filter((z) => z.accepts && (!z.active || z.active())), 1.9); if (z) return z.accepts(A.carry); if (o.dropAnywhere !== false) A.drop(); return; }
    const p = A.nearest(A.picks.filter((p) => !p.userData.done && !p.userData.carried && (!p.userData.can || p.userData.can())), 1.5); if (p) return A.pick(p);
    const z = A.nearest(A.zones.filter((z) => z.act && (!z.active || z.active())), 1.9); if (z) z.act();
  };
  const prompt = () => {
    if (A.carry) { const z = A.nearest(A.zones.filter((z) => z.accepts && (!z.active || z.active())), 1.9); return z ? (z.label ? z.label(A.carry) : S.dropHere) : (A.carry.userData.hint || ''); }
    const p = A.nearest(A.picks.filter((p) => !p.userData.done && !p.userData.carried && (!p.userData.can || p.userData.can())), 1.5); if (p) return S.grab + (p.userData.name || '');
    const z = A.nearest(A.zones.filter((z) => z.act && (!z.active || z.active())), 1.9); return z ? (z.label ? z.label() : '') : '';
  };
  const fadeV = new THREE.Vector3(); const camBase = new THREE.Vector3(); const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), right = new THREE.Vector3(), mv = new THREE.Vector3(), camPos = new THREE.Vector3();
  A.update = (dt, t, rdt) => {
    A.cols.forEach((c) => { if (c.move) c.move(t, c); });
    const gp = readPad('game');
    if (gp && GM.running && !GM.padAch) { GM.padAch = true; unlockAch('pad'); }
    if (A.enabled && GM.running) { GM.lt = (GM.lt || 0) + (rdt || dt); if (GM.tut) GM.lvlTut = true; }
    if (hc) hcUpdate();
    if (A.enabled) {
      if (gp) { if (gp.hint) useHint(); if (gp.jump) A.jumpQ = true; if (gp.act) A.act(); if (gp.rx) { const c = set(); A.yaw += gp.rx * dt * 2.4 * c.sens * (c.invert ? -1 : 1); } }
      const kx = (A.keys.KeyD || A.keys.ArrowRight ? 1 : 0) - (A.keys.KeyA || A.keys.ArrowLeft ? 1 : 0) + A.joy.x + (gp ? gp.x : 0);
      const kz = (A.keys.KeyW || A.keys.ArrowUp ? 1 : 0) - (A.keys.KeyS || A.keys.ArrowDown ? 1 : 0) + A.joy.y + (gp ? gp.y : 0);
      fwd.set(Math.cos(A.yaw), 0, Math.sin(A.yaw)); right.crossVectors(fwd, up);
      mv.set(0, 0, 0).addScaledVector(fwd, kz).addScaledVector(right, kx); const mag = Math.min(1, mv.length());
      if (mag > 0.05) { mv.normalize(); A.vel.x = mv.x * o.speed * mag; A.vel.z = mv.z * o.speed * mag; if (!drag && kz > -0.2 && A.autocam) { let dy = Math.atan2(mv.z, mv.x) - A.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); A.yaw += dy * Math.min(1, dt * 1.4) * mag; } let d = Math.atan2(mv.x, mv.z) - player.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); player.rotation.y += d * Math.min(1, dt * 12); }
      else { A.vel.x *= Math.max(0, 1 - dt * 12); A.vel.z *= Math.max(0, 1 - dt * 12); }
      if (A.jumpQ) A.jbuf = 0.12; A.jumpQ = false; A.jbuf = (A.jbuf || 0) - dt; A.coy = A.ground ? 0.1 : (A.coy || 0) - dt;
      if (A.jbuf > 0 && A.coy > 0) { A.vel.y = o.jump; A.ground = null; A.jbuf = 0; A.coy = 0; A.jumps = (A.jumps || 0) + 1; SFX.jump(); if (!RM()) player.scale.set(0.84, 1.2, 0.84); }
      A.vel.y -= 22 * dt; const py = A.pos.y; A.pos.addScaledVector(A.vel, dt);
      if (o.bounds) { A.pos.x = Math.max(o.bounds[0], Math.min(o.bounds[1], A.pos.x)); A.pos.z = Math.max(o.bounds[2], Math.min(o.bounds[3], A.pos.z)); }
      let land = null; for (const c of A.cols) { if (c.off) continue; if (inside(c, A.pos.x, A.pos.z) && A.vel.y <= 0 && py >= c.top - 0.06 && A.pos.y <= c.top) land = c; }
      if (land) { if (!A.ground && A.vel.y < -6 && !RM()) { player.scale.set(1.2, 0.78, 1.2); dust(E, A.pos, land.top); } A.pos.y = land.top; A.vel.y = 0; A.ground = land; }
      else if (A.ground) { const c = A.ground; if (c.off || !inside(c, A.pos.x, A.pos.z)) A.ground = null; else { A.pos.y = c.top; A.vel.y = 0; } }
      if (A.ground && A.ground.dx) { A.pos.x += A.ground.dx; } if (A.ground && A.ground.dz) { A.pos.z += A.ground.dz; }
      if (A.pos.y < o.fallY) { if (A.carry) { const c = A.carry; A.carry = null; c.userData.carried = false; c.scale.setScalar(1); if (c.userData.home) c.position.copy(c.userData.home); } A.spawn(); if (A.onFall) A.onFall(); }
      A.mag = mag; if (A.idleAt == null || mag > 0.05 || A.jbuf > 0) A.idleAt = t; // reloj real: la pista sale a los 9 s aunque el equipo sea lento
      if (t - A.idleAt > 9 && GM.running) { A.idleAt = t + 6; nubi.say(A.carry ? S.nubiCarry : S.nubiIdle[GM.id], 3200); }
      const txt = prompt(); if (txt !== A.lastPrompt) { A.lastPrompt = txt; const el = document.getElementById('prompt3'); if (el) { el.textContent = txt; el.hidden = !txt; } }
    }
    hero.update(dt, t, A.enabled ? A.mag || 0 : 0, A.enabled && !A.ground);
    player.position.copy(A.pos);
    disc.position.set(A.pos.x, (A.ground ? A.ground.top : A.pos.y) + 0.02, A.pos.z);
    if (A.carry) A.carry.position.set(A.pos.x, A.pos.y + 1.6 + Math.sin(t * 6) * 0.03, A.pos.z);
    rdt = rdt || dt; const k = 1 - Math.pow(0.0005, rdt); player.scale.x += (1 - player.scale.x) * k * 0.9; player.scale.y += (1 - player.scale.y) * k * 0.9; player.scale.z += (1 - player.scale.z) * k * 0.9;
    // camFit: en pantallas angostas (celular vertical) la cámara se aleja para que entre todo el ancho del escenario.
    const kf = o.camFit && E.aspect ? Math.min(1.35, Math.max(1, o.camFit / E.aspect)) : 1;
    camPos.set(A.pos.x - Math.cos(A.yaw) * o.camDist * kf, A.pos.y + o.camH * kf, A.pos.z - Math.sin(A.yaw) * o.camDist * kf);
    if (!A.camInit) { camBase.copy(camPos); A.camInit = true; }
    camBase.lerp(camPos, 1 - Math.pow(0.001, dt)); cam.position.copy(camBase); cam.lookAt(A.pos.x + Math.cos(A.yaw) * 1.5, A.pos.y + 1, A.pos.z + Math.sin(A.yaw) * 1.5);
    FADE.forEach((s) => { if (!s.parent) return; s.getWorldPosition(fadeV); const d = fadeV.distanceTo(cam.position); s.material.opacity = d < 2.4 ? 0.15 : d < 4.4 ? 0.15 + ((d - 2.4) / 2) * 0.85 : 1; });
    if (E.trauma > 0) { E.trauma = Math.max(0, E.trauma - 1.5 * rdt); const sh = E.trauma * E.trauma, f = t * 31; cam.position.x += 0.5 * sh * noise1(f, 1); cam.position.y += 0.5 * sh * noise1(f, 2); cam.rotation.z += 0.08 * sh * noise1(f, 3); }
    if (E.kick > 0) { E.kick *= Math.pow(0.004, rdt); if (E.kick < 0.05) E.kick = 0; cam.fov = E.fov0 + E.kick; cam.updateProjectionMatrix(); }
    const L = GM.L; if (L && typeof L.score === 'number') { if (A.lastScore != null && L.score > A.lastScore && GM.running) popup(E, A.pos, '+' + NF(L.score - A.lastScore)); A.lastScore = L.score; }
    nubi.update(rdt, t, player, cam);
    bea.visible = false;
    if (A.enabled && !A.carry && o.beacon !== false) { const c = A.nearest(A.picks.filter((p) => !p.userData.done && !p.userData.carried && p.visible !== false), 99); if (c) { bea.visible = true; bea.position.set(c.position.x, c.position.y + 2.5 + Math.sin(t * 4) * 0.12, c.position.z); bea.rotation.y += dt * 2; } }
    if (A.onTick) A.onTick(dt, t);
  };
  E.fns.push(A.update);
  // entrada
  const onKey = (e) => { if (!A.enabled || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const down = e.type === 'keydown'; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); A.keys[e.code] = down; if (down && e.code === 'Space') A.jumpQ = true; if (down && e.code === 'KeyE' && !e.repeat) A.act(); if (down && e.code === 'KeyH' && !e.repeat) useHint(); if (down && e.code === 'KeyQ') A.yaw -= 0.3 * set().sens; if (down && e.code === 'KeyR') A.yaw += 0.3 * set().sens; };
  let drag = null; const onDown = (e) => { drag = { x: e.clientX, yaw: A.yaw }; }; const onMove = (e) => { if (drag) { const c = set(); A.yaw = drag.yaw + (e.clientX - drag.x) * 0.008 * c.sens * (c.invert ? -1 : 1); } }; const onUp = () => { drag = null; };
  const onClick = (e) => { const tt = e.target.closest('[data-tact],[data-tjump]'); if (!tt || !A.enabled) return; e.stopImmediatePropagation(); if (tt.dataset.tact != null) A.act(); else A.jumpQ = true; };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey); cv.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); document.addEventListener('click', onClick, true);
  const pad = document.createElement('div'); pad.className = 'tpad'; pad.innerHTML = '<div class="joy"><span></span></div><div class="tbtns"><button type="button" data-tjump>' + S.jump + '</button><button type="button" data-tact>' + (o.actLabel || S.grabDrop) + '</button></div><p class="prompt3" id="prompt3" hidden></p><div class="lvlb" id="lvlb" hidden></div>';
  cv.parentElement.appendChild(pad);
  const joy = pad.querySelector('.joy'), knob = joy.querySelector('span'); let jid = null;
  joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(jid); e.stopPropagation(); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId !== jid) return; const b = joy.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } A.joy.x = x; A.joy.y = -y; knob.style.transform = `translate(${x * 26}px,${y * 26}px)`; });
  const jend = () => { jid = null; A.joy.x = 0; A.joy.y = 0; knob.style.transform = ''; }; joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);
  A.banner = (title, sub) => new Promise((res) => { GM.lt = 0; GM.lvlTut = !!GM.tut; AU.music.level(GM.L && GM.L.level ? GM.L.level : 0); if (GM.L && GM.L.level > 0) { burst(E, new THREE.Vector3(A.pos.x, A.pos.y + 1.2, A.pos.z), 0xffd34d, 70); A.say(S.nubiLevel, 1900); } const b = document.getElementById('lvlb'); if (!b) return res(); SFX.lvl(); b.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; b.hidden = false; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); live(title + (sub ? '. ' + sub : '')); setTimeout(() => { b.hidden = true; res(); }, RM() ? 600 : 2000); });
  A.dispose = () => { removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); document.removeEventListener('click', onClick, true); pad.remove(); };
  return A;
}
/* Barra de HUD común a los juegos con personaje */
function hud3p(stats, msg, keysHint, quick) {
  const h = document.getElementById('hud2'); if (!h || !GM.running) return;
  const [kind, text] = (msg || '|').split('|');
  const hUsed = GM.L && GM.hintLv === GM.L.level;
  h.innerHTML = `<div class="hudrow">${stats.map((s) => `<span class="stat"><b>${s[0]}</b>${s[1]}</span>`).join('')}${GM.hint ? `<button type="button" class="hintb" data-ghint title="${esc(S.hintTitle)}" ${hUsed ? 'disabled' : ''}>${ic('bulb')}${hUsed ? S.hintSpent : S.hintBtn}</button>` : ''}</div>
    ${text ? `<p class="${kind === 'ok' ? 'okline' : kind === 'no' ? 'errline' : 'next'}">${kind === 'ok' ? ic('tick') : kind === 'no' ? ic('close') : ''} ${esc(text)}</p>` : ''}
    ${whyHTML()}
    <p class="keys">${S.keys(keysHint || S.hintGrabDrop)}</p>
    ${quick && quick.length ? `<details class="quick" ${GM.quickOpen ? 'open' : ''}><summary>${S.quick}</summary><div class="chips" style="margin-top:8px">${quick.map((q, i) => `<button type="button" class="chip" data-quick="${i}" ${q.disabled ? 'disabled' : ''} ${q.on ? 'aria-pressed="true"' : ''}>${q.label}</button>`).join('')}</div></details>` : ''}`;
  GM.quick = quick || [];
  const d = h.querySelector('details.quick'); if (d) d.addEventListener('toggle', () => { GM.quickOpen = d.open; });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-ghint]')) { e.stopImmediatePropagation(); useHint(); } }, true);
/** Pista: una por nivel, cuesta 100 puntos. Cada juego define GM.hint() (devuelve false si no hay a qué darle pista). */
function useHint() {
  const L = GM.L; if (!GM.running || !GM.A || !GM.A.enabled || !GM.hint || !L) return;
  if (GM.hintLv === L.level) { toast(S.hintUsed); return; }
  const s0 = L.score; L.score = Math.max(0, L.score - 100); GM.hintLv = L.level;
  if (!GM.hint()) { L.score = s0; GM.hintLv = -1; toast(S.hintNone); return; }
  GM.hints = (GM.hints || 0) + 1; try { AU.sfx.coin(); } catch { /* se ignora */ }
  const said = String(L.msg || '').split('|')[1]; if (said && GM.A.say) GM.A.say(said, 4200); if (said) live(said);
}
/** Late unas veces para señalar algo (pista). */
function pulse(E, obj, k = 1.35, n = 3) { if (!obj) return; const b = obj.scale.x; let i = 0; const go = () => { if (E.dead || i++ >= n) { obj.scale.setScalar(b); return; } E.tween(obj.scale, { x: b * k, y: b * k, z: b * k }, 220, () => E.tween(obj.scale, { x: b, y: b, z: b }, 220, go)); }; go(); }
document.addEventListener('click', (e) => { const t = e.target.closest('[data-quick]'); if (!t || !GM.running || !GM.quick) return; e.stopImmediatePropagation(); const q = GM.quick[+t.dataset.quick]; if (q && q.run) q.run(); }, true);
function floorBox(E, x, z, w, d, top, matOpts) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), new THREE.MeshStandardMaterial(Object.assign({ color: 0x777777, roughness: 0.8 }, matOpts || {}))); m.position.set(x, top - 0.2, z); m.receiveShadow = true; m.castShadow = true; E.sc.add(m); return { mesh: m, col: { t: 'box', x, z, hw: w / 2, hd: d / 2, top } }; }
function holoLabel(text, color, w) { const s = textSprite(text, { w: w || 560, size: 44, lines: 3, bg: color, fg: '#fff', border: 'rgba(255,255,255,.45)', scale: 0.0048 }); FADE.add(s); return s; }

const wait = (ms) => new Promise((r) => setTimeout(r, RM() ? 0 : ms));

/* ================= Juegos con personaje y niveles ================= */
/* Memoria de aprendizaje: [aciertos, errores, última vez] por advertencia */
const memGet = () => store.get('mem', {});
/** Anota el intento; cuenta las advertencias que ves por primera vez en esta partida. */
function remember(g, ok) { const m = memGet(); if (!m[g.key]) GM.sessNew = (GM.sessNew || 0) + 1; store.set('mem', record(m, g.key, ok, Date.now())); }
function learn(g, ok, mark) {
  if (!g) return;
  if (mark !== false) { remember(g, ok); renderLearning(); }
  if (GM.running) { const c = (GM.sessC = GM.sessC || {}); const r = (c[g.p] = c[g.p] || [0, 0]); r[1]++; if (ok) r[0]++; bumpStat(GM.id, ok ? 'ok' : 'no'); }
  GM.why = { g, ok }; SFX[ok ? 'ok' : 'no'](); react(ok);
  if (!ok && GM.running) whyToast(g);
}
/** Respuesta física a un acierto o error: Nubi reacciona y el motor hace hitstop, sacudón o kick de FOV. */
function react(ok) { GM.reacts = (GM.reacts || 0) + 1; if (GM.A && GM.A.react) GM.A.react(ok); if (GM.eng && GM.eng.feel) GM.eng.feel(ok); }
const clip = (t, n) => { t = String(t || ''); if (t.length <= n) return t; const c = t.lastIndexOf(' ', n - 1); return t.slice(0, c > n * 0.6 ? c : n - 1) + '…'; };
function whyCard(g, ok) {
  return `<div class="why ${ok ? 'ok' : 'no'}"><span class="wk">${ok ? S.whyOk : S.whyNo} · ${pm(g.p)} ${C[g.p]}</span><b>${esc(g.t)}</b><p>${esc(clip(g.b, 260))}</p><span class="lk">${g.href ? `<a href="${esc(g.href)}">${S.linkArch}</a>` : ''}${g.capHref ? `<a href="${esc(g.capHref)}">${S.linkDict}</a>` : ''}${g.src && g.src[0] ? `<a href="${esc(g.src[0])}" target="_blank" rel="noopener">${S.linkDocs}</a>` : ''}</span></div>`;
}
/** Al errar: la explicación aparece dentro del juego unos segundos; "Leer más" pausa y la muestra entera. */
function whyToast(g) {
  const st = document.getElementById('stage3'); if (!st) return;
  st.querySelectorAll('.why3').forEach((x) => x.remove()); clearTimeout(GM.whyT);
  const el = document.createElement('div'); el.className = 'why3'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="wk">${S.whyTitle} · ${pm(g.p)} ${C[g.p]}</span><b>${esc(clip(g.t, 90))}</b><span class="wb">${esc(clip(g.b, 150))}</span><button type="button" data-whymore>${S.whyMore}</button>`;
  st.appendChild(el); GM.whyT = setTimeout(() => el.remove(), 9000);
}
function hideWhy() { clearTimeout(GM.whyT); document.querySelectorAll('.why3').forEach((x) => x.remove()); }
function whyHTML() { const w = GM.why; return w && w.g ? whyCard(w.g, w.ok) : ''; }
function progStats() { const per = mastery(memGet(), G, K); return { per, dom: per.reduce((a, r) => a + r.mastered, 0), bad: per.reduce((a, r) => a + r.review, 0) }; }
/* Pausa: congela la simulación (los timers de los juegos corren con el dt del motor). */
function showPauseBtn(on) { const b = document.getElementById('gpause'); if (b) b.hidden = !on; }
function setPause(on) {
  const E = GM.eng; if (!E) return; if (on && !GM.running) return;
  E.paused = on; if (GM.A) GM.A.keys = {}; AU.music.pause(on); if (on) hideWhy();
  const ov = document.getElementById('ov'); if (!ov) return;
  if (on) { ov.innerHTML = `<div class="ovc"><span class="k2" style="margin:0">${S.pause}</span><h2>${esc(GAMES.find((x) => x[0] === GM.id)[1])}</h2><div class="chips" style="justify-content:center"><button type="button" class="btn pri" data-gresume>${ic('flash')}${S.resume}</button><button type="button" class="btn" data-gset>${ic('gear')}${S.settings}</button></div></div>`; ov.hidden = false; const b = ov.querySelector('[data-gresume]'); if (b) b.focus({ preventScroll: true }); }
  else if (GM.running) ov.hidden = true;
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && GM.setOpen) { e.preventDefault(); closeSettings(); return; } if (GM.setOpen) return; if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && GM.running && GM.eng && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); setPause(!GM.eng.paused); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && GM.running) setPause(true); });
/* ================= Tutorial jugable (primera vez en cada juego) ================= */
/*
 * Cuatro pasos sobre la partida real: moverse, saltar, agarrar y entregar. Mientras dura, el
 * nivel no presiona (no se caen paquetes ni vencen tickets ni corre el reloj). Quien juega con
 * las acciones accesibles salta directo al paso que corresponde.
 */
function startTutorial() {
  endTutorial(false);
  if ((store.get('tut', {}))[GM.id]) return;
  const st = document.getElementById('stage3'); if (!st) return;
  const el = document.createElement('div'); el.className = 'coach'; el.setAttribute('role', 'status'); st.appendChild(el);
  const T = { el, step: 0, t0: null, from: null, j0: 0, r0: GM.reacts || 0, done: false };
  GM.tut = T;
  const touch = matchMedia('(pointer: coarse)').matches;
  const steps = [
    { txt: () => S.tutMove[touch ? 'touch' : 'key'], ok: (A) => T.from && Math.hypot(A.pos.x - T.from.x, A.pos.z - T.from.z) > 1.5 },
    { txt: () => S.tutJump[touch ? 'touch' : 'key'], ok: (A) => (A.jumps || 0) > T.j0 },
    { txt: () => S.tutGrab[GM.id], ok: (A) => !!A.carry },
    { txt: () => S.tutDrop[GM.id], ok: () => (GM.reacts || 0) > T.r0 },
  ];
  const paint = () => { el.innerHTML = `<div class="ch"><b>${S.tutTitle(T.step + 1, steps.length)}</b><button type="button" class="chip" data-tutskip>${S.tutSkip}</button></div><p>${steps[T.step].txt()}</p><div class="cd" aria-hidden="true">${steps.map((_, i) => `<i class="${i < T.step ? 'ok' : i === T.step ? 'on' : ''}"></i>`).join('')}</div>`; live(el.querySelector('p').textContent); };
  T.tick = () => {
    const A = GM.A; if (!A || !A.enabled || T.done) return;
    if (!T.from) { T.from = A.pos.clone(); T.j0 = A.jumps || 0; paint(); }
    let k = T.step; if (A.carry && k < 2) k = 2; if ((GM.reacts || 0) > T.r0 && k < 3) k = 3;
    if (k !== T.step) { T.step = k; paint(); }
    if (steps[T.step].ok(A)) {
      SFX.coin(); T.step++;
      if (T.step === 1) T.j0 = A.jumps || 0;
      if (T.step >= steps.length) return endTutorial(true, true);
      paint();
    }
  };
  T.loop = setInterval(T.tick, 120);
}
function endTutorial(save, completed) {
  const T = GM.tut; if (!T) return; GM.tut = null; T.done = true; clearInterval(T.loop);
  if (save) { const all = store.get('tut', {}); all[GM.id] = true; store.set('tut', all); }
  if (completed) { T.el.innerHTML = `<p class="cdone">${S.tutDone}</p>`; live(S.tutDone); if (GM.A && GM.A.say) GM.A.say(S.tutDone, 2200); setTimeout(() => T.el.remove(), 2200); }
  else T.el.remove();
}

/* ================= Ajustes ================= */
function settingsHTML() {
  const s = set(); const pct = (v) => Math.round(v * 100);
  const rg = (k, label, v, min, max) => `<label class="rg"><span>${label}</span><input type="range" min="${min}" max="${max}" step="5" value="${v}" data-set="${k}"></label>`;
  const sw = (k, label) => `<label class="sw"><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}><span>${label}</span></label>`;
  return `<div class="ovc sets" role="dialog" aria-modal="true" aria-labelledby="sets-h"><h2 id="sets-h">${S.settings}</h2><div class="srows">
    ${sw('sound', S.setSound)}${rg('music', S.setMusic, pct(s.music), 0, 100)}${rg('sfx', S.setSfx, pct(s.sfx), 0, 100)}
    ${rg('sens', S.setSens, pct(s.sens), 40, 200)}${sw('autocam', S.setAutocam)}${sw('invert', S.setInvert)}${sw('contrast', S.setContrast)}${sw('fx', S.setFx)}${sw('vib', S.setVib)}
    <label class="rg"><span>${S.setDiff}</span><select data-set="diff">${Object.keys(DIFFS).map((k) => `<option value="${k}" ${diffK() === k ? 'selected' : ''}>${S.diff[k]}</option>`).join('')}</select></label>
    <p class="k2 shint">${S.diffHint}</p>
    <label class="rg"><span>${S.setLook}</span><select data-set="look">${LOOKS.map(([l, n]) => `<option value="${l}" ${curLook() === l ? 'selected' : ''} ${lookOk(l) ? '' : 'disabled'}>${S.look[l]}${lookOk(l) ? '' : ' · ' + S.lookLocked(n)}</option>`).join('')}</select></label>
    <p class="k2 shint">${S.lookHint(totalStars(), LOOKS[LOOKS.length - 1][1])}</p>
    <label class="rg"><span>${S.setQuality}</span><select data-set="quality">${['auto', 'high', 'low'].map((q) => `<option value="${q}" ${s.quality === q ? 'selected' : ''}>${S.quality[q]}</option>`).join('')}</select></label>
    </div>${GM.running ? `<p class="k2">${S.setNext}</p>` : ''}<button type="button" class="btn" data-tutreset>${S.tutReplay}</button><button type="button" class="btn pri" data-gsetclose>${ic('tick')}${S.done}</button></div>`;
}
function openSettings() {
  const ov = document.getElementById('ov'); if (!ov || GM.setOpen) return;
  if (GM.running && GM.eng && !GM.eng.paused) setPause(true);
  GM.setPrev = ov.innerHTML; GM.setPrevHidden = ov.hidden; GM.setC = set().contrast; GM.setD = diffK(); GM.setQ = set().quality; GM.setOpen = true;
  ov.innerHTML = settingsHTML(); ov.hidden = false; const f = ov.querySelector('[data-set]'); if (f) f.focus({ preventScroll: true });
}
function closeSettings() {
  const ov = document.getElementById('ov'); if (!ov || !GM.setOpen) return; GM.setOpen = false;
  if (!GM.running && (set().quality !== GM.setQ || set().contrast !== GM.setC || diffK() !== GM.setD) && THREE) { mountGame(); return; }
  ov.innerHTML = GM.setPrev || ''; ov.hidden = !!GM.setPrevHidden;
  const b = ov.querySelector('[data-gresume],[data-gstart]'); if (b) b.focus({ preventScroll: true });
}
const applyHC = () => { const p = document.getElementById('play'); if (p) p.classList.toggle('hc', !!set().contrast); };
const onSet = (e) => {
  const el = e.target.closest && e.target.closest('[data-set]'); if (!el) return; const k = el.dataset.set;
  if (k === 'sound') { store.set('sfx', el.checked); renderLearning(); }
  else { const all = store.get('settings', {}); all[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? (+el.value) / 100 : el.value; store.set('settings', all); }
  AU.apply(); if (k === 'autocam' && GM.A) GM.A.autocam = el.checked; if (k === 'contrast') applyHC(); if (k === 'look' && GM.A && GM.A.setLook && e.type === 'change') GM.A.setLook(curLook()); if (e.type === 'change' && (k === 'sfx' || k === 'sound')) SFX.pick(); if (k === 'vib' && el.checked) vibrate(30);
};
document.addEventListener('input', onSet); document.addEventListener('change', onSet);
const AU = makeAudio(set);
const SFX = Object.assign({}, AU.sfx, { ok: () => { vibrate(15); AU.sfx.ok(); }, no: () => { vibrate(70); AU.sfx.no(); } });
const CLOUD_HEX = (k) => '#' + HX[k].toString(16).padStart(6, '0');
function lifeStr(n) { return '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, 3 - n)); }
function shortTitle(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
/** Próxima advertencia: repaso espaciado (primero lo que fallaste) y foco en tu nube de origen. */
function pickG(used) {
  while (GM.prac && GM.prac.length) { const k = GM.prac.shift(); const g = G.find((x) => x.key === k); if (g && !used.has(k)) { used.add(k); return g; } }
  if (GM.daily && GM.drng) { const pool = G.filter((g) => !used.has(g.key)); const src = pool.length ? pool : G; const g = src[Math.floor(GM.drng() * src.length)]; used.add(g.key); return g; }
  const m = memGet(); const pool = G.filter((g) => !used.has(g.key)); const src = pool.length ? pool : G; const o = origin() || undefined;
  const i = pickIndex(src.map((g) => weight(g, m[g.key], o, o ? NAMES[o] : [])), Math.random);
  used.add(src[i].key); return src[i];
}
function warmWorld(E, o) {
  const { sc } = E; o = o || {};
  sc.add(new THREE.HemisphereLight(o.sky || 0xffd6b0, o.ground || 0x2a2140, o.hemi == null ? 0.5 : o.hemi));
  const sun = new THREE.DirectionalLight(o.sun || 0xffc48a, o.sunI == null ? 1.5 : o.sunI); sun.position.set(-10, 16, 8); sun.castShadow = true; sun.shadow.mapSize.set(LOW() ? 1024 : 2048, LOW() ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 60 }); sc.add(sun);
  return sun;
}

/* ---------- 1 · Enrutador: la mesa de envíos ---------- */
function gRouter(cv) {
  const E = makeEngine(cv, { bg: 0x0b0d14, fog: 0.03, bloom: [0.7, 0.45, 0.6], fov: 55, shadows: true, exposure: 1.0, onSize: (w, h, cam) => { cam.fov = w < 560 ? 70 : 55; } });
  const { sc } = E; warmWorld(E, { sky: 0x8fa6ff, ground: 0x111122, hemi: 0.45, sun: 0xffffff, sunI: 0.9 });
  aEnv(E, 'hdr_fireplace').then((env) => { if (env && !E.dead) sc.environment = env; });
  const floor = floorBox(E, 0, 0.5, 18, 14, 0, aPBR('metal_plate', [5, 4]));
  floor.mesh.material.metalness = 0.6; floor.mesh.material.color.set(0x8a93a8);
  const A = makeAvatar(E, cv, { start: new THREE.Vector3(0, 0, -1.4), yaw: -Math.PI / 2, bounds: [-8.6, 8.6, -5.6, 4.2], camDist: 8.5, camH: 7.5, camFit: 1.1, actLabel: S.rAct });
  A.cols.push(floor.col);
  // cintas
  const beltTex = ctex(256, 64, (x, w, h) => { x.fillStyle = '#2a3348'; x.fillRect(0, 0, w, h); x.fillStyle = '#5b7bd6'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 14, h); }); beltTex.wrapS = THREE.RepeatWrapping; beltTex.repeat.set(8, 1);
  const belts = [0.2, 2.0].map((z, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 1.3), [new THREE.MeshStandardMaterial({ color: 0x222833 }), new THREE.MeshStandardMaterial({ color: 0x222833 }), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.6, emissive: 0x1a2a55, emissiveIntensity: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x222833 }), new THREE.MeshStandardMaterial({ color: 0x30384a }), new THREE.MeshStandardMaterial({ color: 0x30384a })]); m.position.set(0, 0.25, z); m.receiveShadow = true; m.castShadow = true; m.visible = i === 0; sc.add(m); return { m, z, on: i === 0 }; });
  // portales
  const PX = [-4.5, 0, 4.5]; const portals = K.map((k, i) => { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 16, 48), new THREE.MeshBasicMaterial({ color: HX[k] })); ring.position.y = 1.3; g.add(ring); const disk = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), new THREE.MeshBasicMaterial({ color: HX[k], transparent: true, opacity: 0.18, side: THREE.DoubleSide })); disk.position.y = 1.3; g.add(disk); const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.15, 32), new THREE.MeshStandardMaterial({ color: 0x1a1f2a, metalness: 0.6, roughness: 0.4 })); base.position.y = 0.08; g.add(base); const lab = textSprite(C[k], { w: 360, size: 72, lines: 1, bg: CLOUD_HEX(k), fg: '#fff', border: 'rgba(255,255,255,.5)', scale: 0.005 }); lab.position.y = 2.75; g.add(lab); g.position.set(PX[i], 0, -4.4); sc.add(g); return { k, g, ring, disk, pos: g.position }; });
  const L = { level: 0, ok: 0, lives: 3, score: 0, combo: 1, packets: [], used: new Set(), spawnIn: 1, review: [], msg: '', shuffleIn: 15 };
  const LV = [{ name: S.rLv[0], goal: 5, belts: 1, every: 5.5, speed: 1.0 }, { name: S.rLv[1], goal: 7, belts: 2, every: 4.4, speed: 1.3 }, { name: S.rLv[2], goal: 9, belts: 2, every: 3.6, speed: 1.55, shuffle: true }];
  { const df = DF(); LV.forEach((l) => { l.every *= df.t; l.speed *= df.s; }); }
  portals.forEach((p) => A.zones.push({ pos: p.pos, accepts: (pk) => deliver(pk, p), label: () => S.rSend(C[p.k]) }));
  const spawn = () => {
    const lanes = belts.filter((b) => b.on); const b = lanes[Math.floor(Math.random() * lanes.length)];
    const g = pickG(L.used); const pk = new THREE.Group();
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0xbfe0ff, emissive: 0x3d8bff, emissiveIntensity: 0.6, roughness: 0.3 })); cube.castShadow = true; pk.add(cube);
    // Cartel 3D corto y grande; el texto completo se lee arriba (prompt3) al acercarte o cargarlo.
    const lab = textSprite(shortTitle(g.t, 40), { w: 520, size: 46, pad: 18, lines: 2, scale: 0.0074 }); lab.position.y = 1.15; pk.add(lab);
    pk.position.set(-7.6, 0.85, b.z); pk.userData = { pickable: true, name: g.t, g, belt: b, hint: g.t }; sc.add(pk); L.packets.push(pk); A.picks.push(pk); hud();
  };
  const remove = (pk) => { sc.remove(pk); L.packets = L.packets.filter((x) => x !== pk); A.picks = A.picks.filter((x) => x !== pk); };
  const deliver = (pk, p) => {
    A.carry = null; pk.userData.carried = false; const ok = pk.userData.g.p === p.k; remove(pk);
    if (ok) { learn(pk.userData.g, true); L.ok++; L.score += 100 * L.combo; L.combo = Math.min(4, L.combo + 1); burst(E, new THREE.Vector3(p.pos.x, 1.3, p.pos.z), HX[p.k], 60); L.msg = 'ok|' + S.rSent(C[p.k], L.combo); if (L.ok >= LV[L.level].goal) return nextLevel(); }
    else { miss(pk.userData.g, S.rWas(C[pk.userData.g.p], shortTitle(pk.userData.g.t, 70))); const r = portals.find((x) => x.k === pk.userData.g.p); r.ring.material.color.set(0xffffff); setTimeout(() => r.ring.material.color.set(HX[r.k]), 500); }
    hud();
  };
  const miss = (g, text) => { learn(g, false); L.lives--; L.combo = 1; L.review.push(g); shake(E, 0.3, 350); L.msg = 'no|' + text; if (L.lives <= 0) end(); };
  const nextLevel = async () => { A.enabled = false; levelDone(); if (L.level + 1 >= lvCap(LV)) return end(true); L.level++; L.ok = 0; L.lives = Math.min(3, L.lives + 1); [...L.packets].forEach(remove); setup(); await A.banner(S.level(L.level + 1), LV[L.level].name); if (GM.running) { A.enabled = true; hud(); } };
  const setup = () => { const lv = LV[L.level]; belts.forEach((b, i) => { b.on = i < lv.belts; b.m.visible = b.on; }); L.spawnIn = 1; L.shuffleIn = 14; PX.forEach((x, i) => { portals[i].pos.x = x; }); };
  const end = (won) => { if (!GM.running) return; GM.running = false; A.enabled = false; endScreen(L.score, (won ? S.rWon : S.reached(L.level + 1)) + S.livesLine(lifeStr(L.lives)), S.rShare(L.score, L.level + 1), L.review.slice(0, 8), won ? 3 : L.level); };
  A.onTick = (dt, t) => {
    beltTex.offset.x -= dt * 0.6 * (LV[L.level] ? LV[L.level].speed : 1);
    portals.forEach((p) => { p.ring.rotation.z += dt * 0.8; p.disk.material.opacity = 0.14 + Math.sin(t * 3 + p.pos.x) * 0.06; });
    if (!GM.running || !A.enabled) return;
    const lv = LV[L.level];
    L.spawnIn -= dt; if (L.spawnIn <= 0 && !(GM.tut && L.packets.length)) { spawn(); L.spawnIn = lv.every; } // en el tutorial, un paquete por vez y sin que se caiga
    L.packets.slice().forEach((pk) => { if (pk.userData.carried) return; if (pk.userData.belt && !pk.userData.dropped) { pk.position.x += (GM.tut && pk.position.x > -2 ? 0 : lv.speed) * dt; pk.rotation.y += dt; if (pk.position.x > 7.8) { remove(pk); miss(pk.userData.g, S.rFell(C[pk.userData.g.p])); hud(); } } });
    L.packets.forEach((pk) => { if (!pk.userData.carried && pk.position.y < 0.6 && !pk.userData.belt) pk.position.y = 0.45; });
    if (lv.shuffle) { L.shuffleIn -= dt; if (L.shuffleIn <= 0) { L.shuffleIn = 14; const xs = shuffle(PX); portals.forEach((p, i) => E.tween(p.pos, { x: xs[i] }, 900)); L.msg = '|' + S.rShuffle; hud(); } }
    const sec = Math.floor(t); if (sec !== L.ls) { L.ls = sec; }
  };
  const origDrop = A.drop; A.drop = () => { const c = origDrop(); if (c) { c.userData.belt = null; c.userData.dropped = true; } return c; };
  const hud = () => hud3p([[`${L.level + 1}/3`, S.stLevel], [`${L.ok}/${LV[L.level].goal}`, S.rPackets], [NF(L.score), S.stScore], ['x' + L.combo, S.stCombo], [lifeStr(L.lives), S.lives]],
    L.msg || (A.carry ? '|' + S.rCarry(A.carry.userData.g.t) : '|' + S.rIdle), S.rKeys,
    A.carry ? K.map((k) => ({ label: S.rSend(C[k]), run: () => { const p = portals.find((x) => x.k === k); deliver(A.carry, p); } })) : L.packets.filter((p) => !p.userData.carried).slice(0, 3).map((p) => ({ label: S.rQuickGrab(esc(shortTitle(p.userData.g.t, 60))), run: () => { A.pick(p); hud(); } })));
  const origPick = A.pick; A.pick = (o) => { origPick(o); L.msg = ''; hud(); };
  GM.hint = () => { const pk = A.carry || L.packets.find((p) => !p.userData.carried); if (!pk) return false; const p = portals.find((x) => x.k === pk.userData.g.p); pulse(E, p.ring); p.ring.material.color.set(0xffffff); setTimeout(() => p.ring.material.color.set(HX[p.k]), 1400); L.msg = '|' + S.hintGo(shortTitle(pk.userData.g.t, 60), C[p.k]); hud(); return true; };
  GM.cleanup = () => A.dispose(); GM.A = A; GM.L = L;
  E.start = async () => { Object.assign(L, { level: 0, ok: 0, lives: 3, score: 0, combo: 1, review: [], msg: '', used: new Set() }); [...L.packets].forEach(remove); setup(); GM.running = true; A.spawn(); await A.banner(S.level(1), LV[0].name); if (GM.running) { A.enabled = true; hud(); } };
  return E;
}

/* ---------- 2 · Migración con niveles ---------- */
function gIsland(cv) {
  const E = makeEngine(cv, { bg: 0x9fb7c9, fog: 0.018, bloom: null, fov: 55, shadows: true, exposure: 0.95, onSize: (w, h, cam) => { cam.fov = w < 560 ? 68 : 55; } });
  const { sc } = E; warmWorld(E, { hemi: 0.55, sunI: 1.7 });
  aEnv(E, 'hdr_sky').then((env) => { if (!env || E.dead) return; sc.background = env.__eq || env; sc.environment = env; if (!set().contrast) sc.fog = new THREE.FogExp2(0xe8c3a0, 0.012); });
  const wg = new THREE.PlaneGeometry(120, 120, 70, 70); wg.rotateX(-Math.PI / 2); const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x2b5c86, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 })); water.position.y = -2.2; sc.add(water); const wb = wg.attributes.position.array.slice();
  const LX = -8, RX = 8, TOP = 0.32;
  const A = makeAvatar(E, cv, { start: new THREE.Vector3(LX + 2, TOP + 0.01, 2.4), yaw: -0.15 });
  const isl = (x) => { const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.3, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x5aa05a, flatShading: true })); g.add(top); const rock = new THREE.Mesh(new THREE.ConeGeometry(4.3, 4.2, 12), new THREE.MeshStandardMaterial({ color: 0x5a4030, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -2.4; rock.castShadow = true; g.add(rock); g.position.set(x, 0, 0); sc.add(g); A.cols.push({ t: 'cyl', x, z: 0, r: 3.95, top: TOP }); return g; };
  const Li = isl(LX), Ri = isl(RX);
  const plats = [{ x: -2.6, z: 0.8, y: 0.9 }, { x: 0, z: -0.3, y: 1.6 }, { x: 2.6, z: 0.6, y: 0.9 }].map((p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 2.0), new THREE.MeshStandardMaterial({ color: 0xe7b84f })); m.position.set(p.x, p.y - 0.2, p.z); m.castShadow = true; m.receiveShadow = true; sc.add(m); const c = { t: 'box', x: p.x, z: p.z, hw: 1.0, hd: 1.0, top: p.y, base: { ...p }, mesh: m }; A.cols.push(c); return c; });
  const bridgeCol = { t: 'box', x: 0, z: 0, hw: 4.3, hd: 0.8, top: TOP, off: true }; A.cols.push(bridgeCol);
  const clouds = []; let flagModel = null, coinModel = null;
  (async () => {
    const plat = await aGLB('platform-grass-large-round', 'kenney-platformer'); if (!plat || E.dead) return;
    [Li, Ri].forEach((g) => { const p = plat.clone(true); fitTo(p, 8.4); const bb = new THREE.Box3().setFromObject(p); p.position.y += TOP - bb.max.y; g.children[0].visible = false; g.add(p); });
    const pm = await aGLB('platform-medium', 'kenney-platformer'); if (pm && !E.dead) plats.forEach((c) => { const k = pm.clone(true); fitTo(k, 2.1); const bb = new THREE.Box3().setFromObject(k); k.position.y += 0.2 - bb.max.y; c.mesh.material.visible = false; c.mesh.add(k); });
    const spots = [[Li, -2.0, -3.0], [Li, 1.2, -3.1], [Ri, -1.2, -3.1], [Ri, 2.0, -3.0], [Li, -3.0, 1.9], [Ri, 3.0, 2.0]];
    for (let i = 0; i < spots.length; i++) { const t = await aGLB(i % 2 ? 'grass-trees-tall' : 'grass-trees', 'kenney-city'); if (!t || E.dead) return; fitTo(t, i % 2 ? 2.4 : 1.8, 'y'); t.position.set(spots[i][1], 0, spots[i][2]); sinkBase(t, 0.2); spots[i][0].add(t); }
    const cl = await aGLB('cloud', 'kenney-platformer'); if (cl && !E.dead) for (let i = 0; i < 7; i++) { const c = cl.clone(true); fitTo(c, 3 + Math.random() * 2); c.position.set(-30 + Math.random() * 60, 7 + Math.random() * 4, -14 - Math.random() * 10); c.userData.v = 0.3 + Math.random() * 0.4; sc.add(c); clouds.push(c); }
    flagModel = await aGLB('flag', 'kenney-platformer'); coinModel = await aGLB('coin', 'kenney-platformer');
  })();
  const LV = [{ name: S.mLv[0], move: [] }, { name: S.mLv[1], move: [1] }, { name: S.mLv[2], move: [0, 1, 2], blink: 1 }];
  const L = { level: 0, placed: 0, score: 0, coins: 0, mistakes: 0, review: [], msg: '', objs: [] };
  const dfS = DF().s;
  plats.forEach((c, i) => { c.move = (t) => { const lv = LV[L.level]; const old = c.mesh.position.clone(); if (lv && lv.move.includes(i)) { const ts = t * dfS; if (i === 1) c.mesh.position.z = c.base.z + Math.sin(ts * 0.9) * 1.6; else c.mesh.position.x = c.base.x + Math.sin(ts * 0.8 + i) * 0.7; } else c.mesh.position.set(c.base.x, c.base.y - 0.2, c.base.z); c.dx = c.mesh.position.x - old.x; c.dz = c.mesh.position.z - old.z; c.x = c.mesh.position.x; c.z = c.mesh.position.z; if (lv && lv.blink === i) { const on = Math.sin(t * 1.6) > -0.55; c.off = !on; c.mesh.visible = on || Math.sin(t * 30) > 0; } else { c.off = false; c.mesh.visible = true; } }; });
  const crate = (text, color) => { const side = new THREE.MeshStandardMaterial({ color: 0xc8955c }); const face = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (x, w, h) => { x.fillStyle = '#c8955c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a5a2e'; x.lineWidth = 14; x.strokeRect(10, 10, w - 20, h - 20); x.beginPath(); x.moveTo(18, 18); x.lineTo(w - 18, h - 18); x.stroke(); x.fillStyle = color; x.fillRect(0, 0, w, 30); }) }); const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), [face, face, side, side, face, face]); m.castShadow = true; const s = holoLabel(text, color, 520); s.position.y = 0.95; m.add(s); return m; };
  const setup = () => {
    L.objs.forEach((o) => (o.parent || sc).remove(o)); L.objs = []; A.picks = []; A.zones = []; L.placed = 0; bridgeCol.off = true;
    const o = origin(); const pair = o ? [o, shuffle(K.filter((k) => k !== o))[0]] : shuffle(K.flatMap((a) => K.filter((b) => b !== a).map((b) => [a, b])))[0]; L.from = pair[0]; L.to = pair[1];
    const pc = GM.pracCaps; const caps = shuffle(D.caps.filter((c) => c.p[L.from] && c.p[L.to] && !c.p[L.from][0].none && !c.p[L.to][0].none && short(c.p[L.from][0].s) !== short(c.p[L.to][0].s))).sort((a, b) => (pc && pc.has(b.id) ? 1 : 0) - (pc && pc.has(a.id) ? 1 : 0)).slice(0, 4);
    if (pc) caps.forEach((c) => pc.delete(c.id)); // cada capacidad practicada sale una vez
    const homes = [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.0], [0.6, 1.4]]; const ps = shuffle([[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]]);
    caps.forEach((c, i) => {
      const cr = crate(short(c.p[L.from][0].s), CLOUD_HEX(L.from)); cr.userData = { cap: c.id, name: short(c.p[L.from][0].s), home: new THREE.Vector3(LX + homes[i][0], TOP + 0.4, homes[i][1]), hint: S.mHint(C[L.to]) }; cr.position.copy(cr.userData.home); sc.add(cr); L.objs.push(cr); A.picks.push(cr);
      const ped = new THREE.Group(); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0xe9e4d8 })); base.position.y = 0.15; base.castShadow = true; ped.add(base); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 8, 32), new THREE.MeshBasicMaterial({ color: HX[L.to] })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.31; ped.add(ring); const lab = holoLabel(short(c.p[L.to][0].s), CLOUD_HEX(L.to)); lab.position.y = 1.6; ped.add(lab);
      ped.position.set(RX + ps[i][0], TOP, ps[i][1]); ped.userData = { cap: c.id, ring, done: false, label: short(c.p[L.to][0].s) }; sc.add(ped); L.objs.push(ped);
      A.zones.push({ pos: ped.position, active: () => !ped.userData.done, accepts: (cr2) => place(cr2, ped), label: () => S.mDrop(short(c.p[L.to][0].s)) });
    });
    [[-2.6, 1.7, 0.8], [0, 2.4, -0.3], [2.6, 1.7, 0.6], [-5.2, 1.1, -2.6], [4.8, 1.1, 2.8]].forEach((p, i) => { let co; if (coinModel) { co = coinModel.clone(true); fitTo(co, 0.55, 'y'); } else co = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.6 })); co.position.set(p[0], p[1], p[2]); co.userData = { coin: true, base: p[1], plat: i < 3 ? plats[i] : null }; sc.add(co); L.objs.push(co); });
    A.spawn();
  };
  const place = (cr, ped) => {
    A.carry = null; cr.userData.carried = false; cr.scale.setScalar(1); const ok = cr.userData.cap === ped.userData.cap;
    if (ok) { cr.userData.done = true; ped.userData.done = true; L.placed++; L.score += 250; cr.position.set(ped.position.x, ped.position.y + 0.72, ped.position.z); ped.userData.ring.material.color.set(0xffd34d); burst(E, cr.position, 0xffd27a, 36); const gs = capGotchas(cr.userData.cap, L.to); if (gs[0]) { L.review.push(gs[0]); learn(gs[0], true, false); } else { SFX.ok(); react(true); } const sign = textSprite(gs.length ? '⚠ ' + gs[0].t : S.mNoGotcha, { w: 640, size: 40, pad: 18, lines: 3, bg: gs.length ? '#f5c451' : '#2fae74', fg: '#161616', border: 'rgba(0,0,0,.2)', scale: 0.0045 }); sign.position.set(ped.position.x, 2.8, ped.position.z); sc.add(sign); L.objs.push(sign); L.msg = 'ok|' + CAPS[cr.userData.cap].name + (gs[0] ? S.mWatch + gs[0].t : ''); if (L.placed === 4) bridge(); }
    else { SFX.no(); react(false); L.mistakes++; L.score = Math.max(0, L.score - 60); shake(E, 0.18, 300); cr.position.copy(cr.userData.home); L.msg = 'no|' + S.mWrong(C[L.from]); }
    hud();
  };
  const bridge = async () => {
    A.enabled = false; levelDone(); for (let i = 0; i < 15; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 1.6), new THREE.MeshStandardMaterial({ color: 0x9a6b3f })); pl.castShadow = true; pl.position.set(-4.0 + i * 0.57, 4, 0); sc.add(pl); L.objs.push(pl); E.tween(pl.position, { y: TOP - 0.07 }, 380); await wait(55); }
    bridgeCol.off = false; if (flagModel) { const f = flagModel.clone(true); fitTo(f, 1.8, 'y'); f.position.set(RX + 2.6, 0, -2.4); sitOn(f, TOP); sc.add(f); L.objs.push(f); }
    burst(E, new THREE.Vector3(RX, 2, 0), 0xffe08a, 90); L.score += 400; L.msg = 'ok|' + S.mDone; hud(); await wait(1400);
    if (!GM.running) return; if (L.level + 1 >= lvCap(LV)) { GM.running = false; endScreen(L.score, S.mEnd(L.coins, L.mistakes), S.mShare(L.score), L.review.slice(0, 8), L.mistakes <= 1 ? 3 : L.mistakes <= 4 ? 2 : 1); return; }
    L.level++; setup(); await A.banner(S.level(L.level + 1), LV[L.level].name + ' · ' + C[L.from] + ' → ' + C[L.to]); if (GM.running) { A.enabled = true; L.msg = ''; hud(); }
  };
  A.onFall = () => { L.msg = 'no|' + S.mWater; hud(); };
  A.onTick = (dt, t) => {
    const a = wg.attributes.position.array; for (let i = 0; i < a.length; i += 3) a[i + 1] = wb[i + 1] + Math.sin(wb[i] * 0.35 + t * 1.1) * 0.14 + Math.cos(wb[i + 2] * 0.4 + t * 0.9) * 0.12; wg.attributes.position.needsUpdate = true;
    clouds.forEach((c) => { c.position.x += c.userData.v * dt; if (c.position.x > 34) c.position.x = -34; });
    L.objs.forEach((o) => { if (!o.userData || !o.userData.coin) return; o.rotation.y += dt * 2.5; o.position.y = o.userData.base + Math.sin(t * 2 + o.position.x) * 0.1; if (o.userData.plat) { o.position.x = o.userData.plat.x; o.position.z = o.userData.plat.z; o.visible = !o.userData.plat.off; } if (A.enabled && o.visible && Math.hypot(o.position.x - A.pos.x, o.position.z - A.pos.z) < 0.75 && Math.abs(o.position.y - (A.pos.y + 0.6)) < 0.9) { o.userData.coin = false; sc.remove(o); SFX.coin(); L.coins++; L.score += 20; burst(E, o.position, 0xffd84d, 14); hud(); } });
  };
  const hud = () => hud3p([[`${L.level + 1}/3`, S.stLevel], [`${pm(L.from)} ${C[L.from]} → ${pm(L.to)} ${C[L.to]}`, S.mStMig], [`${L.placed}/4`, S.mStCrates], [String(L.coins), S.mStCoins], [NF(L.score), S.stScore]],
    L.msg || '|' + S.mIdle, S.hintGrabDrop,
    A.carry ? A.zones.filter((z) => z.active()).map((z) => ({ label: esc(z.label()), run: () => z.accepts(A.carry) })) : A.picks.filter((p) => !p.userData.done).map((p) => ({ label: S.grab + esc(p.userData.name), run: () => { A.pick(p); hud(); } })));
  const op = A.pick; A.pick = (o) => { op(o); L.msg = ''; hud(); };
  GM.hint = () => { const cr = A.carry || A.picks.find((p) => !p.userData.done); if (!cr) return false; const ped = L.objs.find((o) => o.userData && o.userData.ring && o.userData.cap === cr.userData.cap); if (!ped) return false; const r = ped.userData.ring; pulse(E, r, 1.5); r.material.color.set(0xffffff); setTimeout(() => { if (!ped.userData.done) r.material.color.set(HX[L.to]); }, 1400); L.msg = '|' + S.hintGo(cr.userData.name, ped.userData.label); hud(); return true; };
  GM.cleanup = () => A.dispose(); GM.A = A; GM.L = L;
  E.start = async () => { Object.assign(L, { level: 0, score: 0, coins: 0, mistakes: 0, review: [], msg: '' }); setup(); GM.running = true; await A.banner(S.level(1), LV[0].name + ' · ' + C[L.from] + ' → ' + C[L.to]); if (GM.running) { A.enabled = true; hud(); } };
  return E;
}

/* ---------- 3 · Guardia 3 AM: caminás el datacenter ---------- */
function gOncall(cv) {
  const E = makeEngine(cv, { bg: 0x02040a, fog: 0.05, bloom: [1.1, 0.5, 0.15], fov: 60, shadows: false, exposure: 1.05, onSize: (w, h, cam) => { cam.fov = w < 560 ? 72 : 60; } });
  const { sc } = E;
  const amb = new THREE.AmbientLight(0x2a3550, 0.7); sc.add(amb);
  const floor = floorBox(E, 0, -2, 6, 36, 0, Object.assign(aPBR('metal_plate', [2, 12]), { metalness: 0.7, color: 0x5a6270 }));
  aEnv(E, 'hdr_fireplace').then((env) => { if (!env || E.dead) return; floor.mesh.material.envMap = env; floor.mesh.material.envMapIntensity = 0.35; floor.mesh.material.needsUpdate = true; });
  const A = makeAvatar(E, cv, { start: new THREE.Vector3(0, 0.01, 13), yaw: -Math.PI / 2, bounds: [-1.7, 1.7, -18.5, 14.5], camDist: 5, camH: 2.8, flashlight: true, actLabel: S.gAct });
  A.cols.push(floor.col);
  const ceil = []; for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 2.4), new THREE.MeshBasicMaterial({ color: 0x5f7cff })); l.position.set(0, 3.6, 12 - i * 4.4); sc.add(l); const pl = new THREE.PointLight(0x5470ff, 0.4, 7); pl.position.set(0, 3.4, 12 - i * 4.4); sc.add(pl); ceil.push(pl, l); }
  const ledGeo = new THREE.BoxGeometry(0.04, 0.03, 0.02); const ledM = [new THREE.MeshBasicMaterial({ color: 0x2fae74 }), new THREE.MeshBasicMaterial({ color: 0x0f3a24 })];
  const racks = []; for (const side of [-1, 1]) for (let i = 0; i < 8; i++) { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6, 1.6), new THREE.MeshStandardMaterial({ color: 0x0d1016, metalness: 0.6, roughness: 0.35 })); body.position.y = 1.3; g.add(body); const leds = []; for (let u = 0; u < 20; u++) for (let c = 0; c < 4; c++) { const m = new THREE.Mesh(ledGeo, ledM[Math.random() < 0.6 ? 0 : 1]); m.position.set(-0.4 + c * 0.08, 0.25 + u * 0.11, 0.81); g.add(m); leds.push(m); } const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.5), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0 })); panel.position.set(0, 1.3, 0.815); g.add(panel); g.position.set(side * 2.6, 0, 11 - i * 3.6); g.rotation.y = side * -Math.PI / 2; sc.add(g); racks.push({ g, leds, panel, side, front: new THREE.Vector3(side * 1.5, 0, 11 - i * 3.6) }); }
  const desks = K.map((k, i) => { const g = new THREE.Group(); const d = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.8), new THREE.MeshStandardMaterial({ color: 0x1b1f28 })); d.position.y = 0.45; g.add(d); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ map: ctex(512, 288, (x, w, h) => { x.fillStyle = '#05070c'; x.fillRect(0, 0, w, h); x.strokeStyle = CLOUD_HEX(k); x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = CLOUD_HEX(k); x.font = '700 56px Geist, system-ui'; x.textAlign = 'center'; x.fillText(S.gTeam(C[k]), w / 2, 130); x.fillStyle = '#8a8a8a'; x.font = '500 28px "Geist Mono", monospace'; x.fillText('on-call', w / 2, 200); }) })); scr.position.set(0, 1.5, -0.2); g.add(scr); const glow = new THREE.PointLight(HX[k], 0.8, 4); glow.position.set(0, 1.6, 0.6); g.add(glow); g.position.set(-1.9 + i * 1.9, 0, -17.4); sc.add(g); return { k, g, glow, pos: new THREE.Vector3(-1.9 + i * 1.9, 0, -16.6) }; });
  const LV = [{ name: S.gLv[0], n: 4, conc: 1, time: 32 }, { name: S.gLv[1], n: 6, conc: 2, time: 28 }, { name: S.gLv[2], n: 6, conc: 2, time: 26, dark: true }];
  { const df = DF(); LV.forEach((l) => { l.time *= df.t; }); }
  const L = { level: 0, res: 0, done: 0, lives: 3, score: 0, inc: [], used: new Set(), review: [], msg: '', smoke: [] };
  desks.forEach((d) => A.zones.push({ pos: d.pos, accepts: (tk) => handoff(tk, d), label: () => S.gHandoff(C[d.k]) }));
  const raise = () => {
    const lv = LV[L.level]; const free = racks.filter((r) => !L.inc.some((x) => x.r === r)); const r = free[Math.floor(Math.random() * free.length)]; const g = pickG(L.used);
    const tk = new THREE.Group(); const tab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.04), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff3030, emissiveIntensity: 0.8 })); tk.add(tab); const lab = textSprite('INC · ' + shortTitle(g.t, 44), { w: 560, size: 42, pad: 18, lines: 2, bg: 'rgba(60,8,8,.92)', scale: 0.005 }); lab.material.depthTest = false; lab.renderOrder = 9; lab.position.y = 0.75; tk.add(lab); tk.position.set(r.front.x, 1.2, r.front.z); tk.userData = { g, name: g.t, hint: g.t + ' — ' + S.gHint }; sc.add(tk); A.picks.push(tk);
    const inc = { r, g, tk, left: lv.time, id: 4100 + L.done * 7 + L.inc.length }; tk.userData.inc = inc; L.inc.push(inc); live(S.gAlarm(g.t));
  };
  const close = (inc, ok, why) => { learn(inc.g, ok); L.inc = L.inc.filter((x) => x !== inc); A.picks = A.picks.filter((x) => x !== inc.tk); sc.remove(inc.tk); inc.r.panel.material.opacity = 0; L.done++; if (ok) { L.res++; L.score += Math.round(300 + inc.left * 25); burst(E, new THREE.Vector3(inc.r.front.x, 2, inc.r.front.z), 0x2fae74, 40); L.msg = 'ok|' + S.gResolved(inc.id, C[inc.g.p]); } else { L.lives--; L.review.push(inc.g); shake(E, 0.3, 500); for (let i = 0; i < 12; i++) L.smoke.push(Object.assign(new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.5, depthWrite: false })), { userData: { life: 2 + Math.random() } })); L.smoke.slice(-12).forEach((s) => { s.position.set(inc.r.front.x - inc.r.side * 0.4, 2.4, inc.r.front.z + (Math.random() - 0.5)); s.scale.set(0.7, 0.7, 1); sc.add(s); }); L.msg = 'no|' + S.gWasTeam(why, C[inc.g.p]); if (L.lives <= 0) return end(); } if (L.done >= LV[L.level].n) return nextLevel(); hud(); };
  const smokeTex = ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(200,200,210,.6)'); g.addColorStop(1, 'rgba(200,200,210,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const handoff = (tk, d) => { A.carry = null; tk.userData.carried = false; const inc = tk.userData.inc; const ok = inc.g.p === d.k; if (ok) { const s0 = d.glow.intensity; d.glow.intensity = 3; setTimeout(() => { d.glow.intensity = s0; }, 400); } close(inc, ok, S.gEscalated); };
  const nextLevel = async () => { A.enabled = false; levelDone(); [...L.inc].forEach((i) => { sc.remove(i.tk); i.r.panel.material.opacity = 0; }); L.inc = []; A.picks = []; if (L.level + 1 >= lvCap(LV)) return end(true); L.level++; L.done = 0; L.lives = Math.min(3, L.lives + 1); setupLevel(); A.spawn(); await A.banner(S.level(L.level + 1), LV[L.level].name); if (GM.running) { A.enabled = true; hud(); } };
  const setupLevel = () => { const dark = LV[L.level].dark; amb.intensity = dark ? 0.08 : 0.7; ceil.forEach((c) => { if (c.isLight) c.intensity = dark ? 0.02 : 0.4; else c.visible = !dark; }); A.flash.intensity = dark ? 3.2 : 0; };
  const end = (won) => { if (!GM.running) return; GM.running = false; A.enabled = false; endScreen(L.score, (won ? S.gWon : S.reached(L.level + 1)) + S.gEnd(L.res), S.gShare(L.score, L.res), L.review.slice(0, 8), won ? 3 : L.level); };
  let blink = 0;
  A.onTick = (dt, t) => {
    blink += dt; if (blink > 0.12) { blink = 0; for (let n = 0; n < 24; n++) { const r = racks[Math.floor(Math.random() * racks.length)]; r.leds[Math.floor(Math.random() * r.leds.length)].material = ledM[Math.random() < 0.65 ? 0 : 1]; } }
    L.smoke.forEach((s) => { s.position.y += dt * 0.6; s.userData.life -= dt; s.material.opacity = Math.max(0, s.userData.life * 0.25); s.scale.multiplyScalar(1 + dt * 0.4); }); L.smoke = L.smoke.filter((s) => { if (s.userData.life <= 0) { sc.remove(s); return false; } return true; });
    if (!GM.running || !A.enabled) return;
    const lv = LV[L.level];
    if (L.inc.length < lv.conc && L.done + L.inc.length < lv.n) { L.raiseIn = (L.raiseIn == null ? 1 : L.raiseIn) - dt; if (L.raiseIn <= 0) { raise(); L.raiseIn = 2.5; hud(); } }
    L.inc.slice().forEach((inc) => { if (!inc.tk.userData.carried) inc.tk.rotation.y += dt; inc.r.panel.material.opacity = 0.25 + Math.abs(Math.sin(t * 7)) * 0.35; if (!GM.tut) inc.left -= dt; if (inc.left <= 0) { if (A.carry === inc.tk) A.carry = null; close(inc, false, S.gTimeout); } });
    const s = Math.ceil(Math.min(...L.inc.map((i) => i.left).concat([99]))); if (s !== L.ls) { L.ls = s; hud(); }
  };
  const hud = () => hud3p([[`${L.level + 1}/3`, S.stLevel], [`${L.done}/${LV[L.level].n}`, S.gStInc], [NF(L.score), S.stScore], [lifeStr(L.lives), S.lives]].concat(L.inc.map((i) => [`${Math.ceil(i.left)} s`, 'INC-' + i.id])),
    L.msg || (L.inc.length ? '|' + S.gGo : '|' + S.gCalm), S.gKeys,
    A.carry ? K.map((k) => ({ label: S.gHandoff(C[k]), run: () => handoff(A.carry, desks.find((d) => d.k === k)) })) : L.inc.map((i) => ({ label: S.gTake(i.id, esc(shortTitle(i.g.t, 50))), run: () => { A.pick(i.tk); hud(); } })));
  const op = A.pick; A.pick = (o) => { op(o); L.msg = ''; hud(); };
  GM.hint = () => { const inc = (A.carry && A.carry.userData.inc) || L.inc.slice().sort((a, b) => a.left - b.left)[0]; if (!inc) return false; const d = desks.find((x) => x.k === inc.g.p); const s0 = d.glow.intensity; d.glow.intensity = 3.5; pulse(E, d.g, 1.08); setTimeout(() => { d.glow.intensity = s0; }, 1600); L.msg = '|' + S.hintGo('INC-' + inc.id, S.gTeam(C[d.k])); hud(); return true; };
  GM.cleanup = () => A.dispose(); GM.A = A; GM.L = L;
  E.start = async () => { [...L.inc].forEach((i) => sc.remove(i.tk)); Object.assign(L, { level: 0, res: 0, done: 0, lives: 3, score: 0, inc: [], used: new Set(), review: [], msg: '', raiseIn: 1 }); A.picks = []; setupLevel(); GM.running = true; A.spawn(); await A.banner(S.level(1), LV[0].name); if (GM.running) { A.enabled = true; hud(); } };
  return E;
}

/* ---------- 4 · Terminal: el laboratorio ---------- */
function gTerminal(cv) {
  const E = makeEngine(cv, { bg: 0x0c0907, fog: 0.035, bloom: [0.6, 0.4, 0.5], fov: 55, shadows: true, exposure: 0.95, onSize: (w, h, cam) => { cam.fov = w < 560 ? 70 : 55; } });
  const { sc } = E; sc.add(new THREE.HemisphereLight(0x5a4632, 0x080605, 0.45));
  const lamp = new THREE.PointLight(0xffae5c, 1.4, 22, 1.4); lamp.position.set(0, 5, 0); lamp.castShadow = true; sc.add(lamp);
  aEnv(E, 'hdr_fireplace').then((env) => { if (env && !E.dead) sc.environment = env; });
  const floor = floorBox(E, 0, 0, 14, 12, 0, Object.assign(aPBR('wood_table_001', [3, 3]), { roughness: 1 }));
  const A = makeAvatar(E, cv, { start: new THREE.Vector3(0, 0.01, 4), yaw: -Math.PI / 2, bounds: [-6.6, 6.6, -5.2, 5.6], camDist: 6.4, camH: 3.6, camFit: 1.0, actLabel: S.tAct, beacon: false });
  A.cols.push(floor.col);
  const risers = [[-4.5, -2.5], [4.5, -2.5], [-4.5, 2.6], [4.5, 2.6]].map(([x, z]) => { const r = floorBox(E, x, z, 1.8, 1.8, 1.0, { color: 0x6b4a2f }); r.mesh.visible = false; r.col.off = true; A.cols.push(r.col); return r; });
  // consola CRT
  const crt = new THREE.Group(); crt.position.set(0, 0, -4.4); sc.add(crt);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1, 1.4), new THREE.MeshStandardMaterial(Object.assign({ roughness: 1 }, aPBR('wood_table_001', [1, 0.5])))); desk.position.y = 0.5; desk.castShadow = true; crt.add(desk);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 1.4), new THREE.MeshStandardMaterial({ color: 0xcdc3ad })); shell.position.set(0, 1.9, -0.1); shell.castShadow = true; crt.add(shell);
  const sC = document.createElement('canvas'); sC.width = 768; sC.height = 576; const sx = sC.getContext('2d'); const sT = new THREE.CanvasTexture(sC); sT.encoding = THREE.sRGBEncoding;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.42), new THREE.MeshBasicMaterial({ map: sT })); scr.position.set(0, 1.95, 0.62); crt.add(scr);
  const glow = new THREE.PointLight(0x55ff9a, 0.9, 6); glow.position.set(0, 2, 1.4); crt.add(glow);
  const slot = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 10, 32), new THREE.MeshBasicMaterial({ color: 0x55ff9a })); slot.rotation.x = Math.PI / 2; slot.position.set(0, 1.05, 0.5); crt.add(slot);
  const screen = (lines, color) => { sx.fillStyle = '#031007'; sx.fillRect(0, 0, 768, 576); sx.font = '500 34px "Geist Mono", monospace'; sx.textBaseline = 'top'; let y = 30; lines.forEach((l) => { sx.fillStyle = l.c || color || '#4dff9a'; sx.shadowColor = sx.fillStyle; sx.shadowBlur = 10; wrapLines(sx, l.t, 700, 4).forEach((w) => { sx.fillText(w, 34, y); y += 44; }); y += 8; }); sx.shadowBlur = 0; for (let i = 0; i < 576; i += 4) { sx.fillStyle = 'rgba(0,0,0,.2)'; sx.fillRect(0, i, 768, 2); } sT.needsUpdate = true; };
  const LV = [{ name: S.tLv[0], n: 4, kinds: ['cloud'], opts: 3 }, { name: S.tLv[1], n: 5, kinds: ['translate'], opts: 3, orbit: true }, { name: S.tLv[2], n: 5, kinds: ['cloud', 'translate'], opts: 4, orbit: true, risers: true, time: 30 }];
  { const df = DF(); LV.forEach((l) => { if (l.time) l.time *= df.t; }); }
  const L = { level: 0, n: 0, lives: 3, score: 0, streak: 0, q: null, tokens: [], used: new Set(), review: [], msg: '', left: 0 };
  A.zones.push({ pos: new THREE.Vector3(0, 0, -3.4), accepts: (tok) => insert(tok), label: () => S.tInsert });
  const makeToken = (text, color) => { const g = new THREE.Group(); const cube = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.2 })); cube.castShadow = true; g.add(cube); const lab = holoLabel(text, typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color, 480); lab.position.y = 0.85; g.add(lab); g.userData = { name: text, cube }; return g; };
  const ask = () => {
    L.tokens.forEach((t) => sc.remove(t)); L.tokens = []; A.picks = [];
    const lv = LV[L.level]; const kind = lv.kinds[Math.floor(Math.random() * lv.kinds.length)];
    let q;
    if (kind === 'cloud') { const g = pickG(L.used); q = { kind, text: S.tWhich(g.t), answer: g.p, g, options: K.map((k) => ({ v: k, label: C[k], color: HX[k] })) }; if (lv.opts > 3) q.options.push({ v: 'none', label: S.tNone, color: 0x888888 }); }
    else { const c = shuffle(D.caps.filter((c) => K.every((k) => c.p[k] && !c.p[k][0].none)))[0]; const o = origin(); const [a, b] = o ? [o, shuffle(K.filter((k) => k !== o))[0]] : shuffle(K); const right = short(c.p[b][0].s); const distract = shuffle(D.caps.filter((x) => x.id !== c.id && x.p[b] && !x.p[b][0].none).map((x) => short(x.p[b][0].s)).filter((s) => s !== right)).slice(0, lv.opts - 1); q = { kind, text: S.tTranslate(short(c.p[a][0].s), C[a], C[b]), answer: right, c, b, options: shuffle([right].concat(distract)).map((s) => ({ v: s, label: s, color: HX[b] })) }; }
    L.q = q; L.left = lv.time || 0;
    const spots = shuffle(lv.risers ? [[-4.5, 1.6, -2.5], [4.5, 1.6, -2.5], [-4.5, 1.6, 2.6], [4.5, 1.6, 2.6], [-2, 0.8, 0.5], [2, 0.8, 0.5]] : [[-3.6, 0.8, 0], [0, 0.8, 1.6], [3.6, 0.8, 0], [0, 0.8, -1.6], [-2.4, 0.8, 2.8]]);
    q.options.forEach((o, i) => { const tok = makeToken(o.label, o.color); const s = spots[i]; tok.position.set(s[0], s[1], s[2]); tok.userData.v = o.v; tok.userData.home = tok.position.clone(); tok.userData.ang = (i / q.options.length) * Math.PI * 2; tok.userData.hint = S.tHint; sc.add(tok); L.tokens.push(tok); A.picks.push(tok); });
    risers.forEach((r) => { r.mesh.visible = !!lv.risers; r.col.off = !lv.risers; });
    screen([{ t: S.tCmd(L.level + 1), c: '#7dffb4' }, { t: q.text }, { t: S.tBring, c: '#2f9e64' }]); hud();
  };
  const insert = (tok) => {
    if (!L.q) return; // entre respuesta y próxima pregunta no se aceptan tokens (ni doble toque)
    A.carry = null; tok.userData.carried = false; const ok = tok.userData.v === L.q.answer; const lv = LV[L.level]; if (L.q.kind === 'cloud') learn(L.q.g, ok); else learn(capGotchas(L.q.c.id, L.q.b)[0], ok, false);
    if (ok) { L.n++; L.streak++; const mult = L.streak >= 5 ? 2 : 1; L.score += (150 + Math.min(L.streak, 8) * 25) * mult; sc.remove(tok); burst(E, new THREE.Vector3(0, 1.8, -3.6), 0x4dff9a, 50); screen([{ t: 'deploying… [##########] 100%  ✔ ok', c: L.streak >= 5 ? '#ffc35a' : '#4dff9a' }, { t: L.streak >= 5 ? S.tSudo : S.tStreak(L.streak), c: '#ffc35a' }]); glow.color.set(L.streak >= 5 ? 0xffb347 : 0x55ff9a); L.msg = 'ok|' + S.tRight(L.streak >= 5);
      L.q = null; A.picks = []; if (L.n >= lv.n) { hud(); return nextLevel(); } setTimeout(() => { if (GM.running) ask(); }, RM() ? 0 : 900); }
    else { L.streak = 0; L.lives--; tok.position.copy(tok.userData.home); shake(E, 0.15, 300); glow.color.set(0xff4060); setTimeout(() => glow.color.set(0x55ff9a), 500); const right = L.q.kind === 'cloud' ? C[L.q.answer] : L.q.answer; screen([{ t: S.tErr(right), c: '#ff5a6a' }, { t: L.q.text }]); L.msg = 'no|' + S.tWrong(right); L.review.push(L.q.kind === 'cloud' ? L.q.g : (capGotchas(L.q.c.id, L.q.b)[0] || null)); L.q = null; A.picks = []; if (L.lives <= 0) return end(); setTimeout(() => { if (GM.running) ask(); }, RM() ? 0 : 1200); }
    hud();
  };
  const nextLevel = async () => { A.enabled = false; levelDone(); if (L.level + 1 >= lvCap(LV)) return end(true); L.level++; L.n = 0; L.lives = Math.min(3, L.lives + 1); A.spawn(); await A.banner(S.level(L.level + 1), LV[L.level].name); if (GM.running) { A.enabled = true; ask(); } };
  const end = (won) => { if (!GM.running) return; GM.running = false; A.enabled = false; screen([{ t: '$ shutdown -h now', c: '#8a8a8a' }]); endScreen(L.score, (won ? S.tWon : S.reached(L.level + 1)) + S.tEnd(L.streak), S.tShare(L.score, L.level + 1), L.review.filter(Boolean).slice(0, 8), won ? 3 : L.level); };
  A.onTick = (dt, t) => {
    slot.rotation.z += dt; L.tokens.forEach((tok, i) => { tok.userData.cube.rotation.y += dt * 1.5; if (tok.userData.carried) return; const lv = LV[L.level]; if (lv && lv.orbit && !lv.risers) { tok.userData.ang += dt * 0.35; tok.position.x = Math.cos(tok.userData.ang) * 3.6; tok.position.z = Math.sin(tok.userData.ang) * 2.6 + 0.4; } tok.position.y = tok.userData.home.y + Math.sin(t * 2 + i) * 0.12; });
    if (!GM.running || !A.enabled || !LV[L.level].time || !L.q) return; if (!GM.tut) L.left -= dt; if (L.left <= 0) { L.lives--; L.streak = 0; L.msg = 'no|' + S.tTimeUp; if (L.q) { L.review.push(L.q.kind === 'cloud' ? L.q.g : null); if (L.q.kind === 'cloud') learn(L.q.g, false); } if (L.lives <= 0) return end(); ask(); } const s = Math.ceil(L.left); if (s !== L.ls) { L.ls = s; hud(); }
  };
  const hud = () => hud3p([[`${L.level + 1}/3`, S.stLevel], [`${L.n}/${LV[L.level].n}`, S.tStAns], [NF(L.score), S.stScore], [String(L.streak) + (L.streak >= 5 ? ' · sudo' : ''), S.tStStreak], [lifeStr(L.lives), S.lives]].concat(LV[L.level].time ? [[Math.max(0, Math.ceil(L.left)) + ' s', S.tStTime]] : []),
    L.msg || (L.q ? '|' + L.q.text : ''), S.tKeys,
    L.tokens.filter((t) => !t.userData.carried).map((t) => ({ label: S.tAnswer(esc(t.userData.name)), run: () => insert(t) })));
  const op = A.pick; A.pick = (o) => { op(o); L.msg = ''; hud(); };
  GM.hint = () => { if (!L.q) return false; const wrong = L.tokens.filter((t) => t.userData.v !== L.q.answer && t !== A.carry); const drop = shuffle(wrong).slice(0, Math.max(1, wrong.length - 1)); if (!wrong.length) return false; drop.forEach((t) => { burst(E, t.position, 0x9a9a9a, 14); sc.remove(t); }); L.tokens = L.tokens.filter((t) => !drop.includes(t)); A.picks = A.picks.filter((t) => !drop.includes(t)); L.msg = '|' + S.hintCut(drop.length); hud(); return true; };
  GM.cleanup = () => A.dispose(); GM.A = A; GM.L = L;
  screen([{ t: 'NUBE-A-NUBE BIOS v1.0', c: '#7dffb4' }, { t: S.tBoot(G.length), c: '#2f9e64' }, { t: S.tReady }]);
  E.start = async () => { Object.assign(L, { level: 0, n: 0, lives: 3, score: 0, streak: 0, review: [], msg: '', used: new Set() }); GM.running = true; A.spawn(); await A.banner(S.level(1), LV[0].name); if (GM.running) { A.enabled = true; ask(); } };
  return E;
}

/* ---------- Eventos del hub ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.gtour != null) { e.stopImmediatePropagation(); GM.tour = { rows: [], c: {}, review: [], learned: 0, hints: 0 }; tourGo(TOUR[0]); return; }
  if (d.gtournext != null) { e.stopImmediatePropagation(); if (GM.tour) tourGo(TOUR[GM.tour.rows.length]); return; }
  if (d.gtourquit != null) { e.stopImmediatePropagation(); GM.tour = null; mountGame(); return; }
  if (d.game) { e.stopImmediatePropagation(); if (d.game === GM.id && !GM.running && !GM.tour) return; GM.tour = null; GM.id = d.game; store.set('game3d', d.game); document.querySelectorAll('.gcard').forEach((c) => { const on = c.dataset.game === d.game; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); mountGame(); return; }
  if (d.gsfx != null) { e.stopImmediatePropagation(); const v = !store.get('sfx', true); store.set('sfx', v); t.setAttribute('aria-pressed', String(v)); t.textContent = v ? S.sfxOn : S.sfxOff; AU.apply(); if (v) SFX.ok(); return; }
  if (d.gset != null) { e.stopImmediatePropagation(); openSettings(); return; }
  if (d.tutreset != null) { e.stopImmediatePropagation(); store.set('tut', {}); toast(S.tutReset); return; }
  if (d.tutskip != null) { e.stopImmediatePropagation(); endTutorial(true); return; }
  if (d.whymore != null) { e.stopImmediatePropagation(); const w = GM.why; e.target.closest('.why3')?.remove(); if (!w || !GM.running) return; setPause(true); const c = document.querySelector('#ov .ovc'); if (c) c.querySelector('h2').insertAdjacentHTML('afterend', whyCard(w.g, w.ok)); return; }
  if (d.gsetclose != null) { e.stopImmediatePropagation(); closeSettings(); return; }
  if (d.gpause != null || d.gresume != null) { e.stopImmediatePropagation(); setPause(d.gpause != null); return; }
  if (d.gstart != null || d.gdaily != null || d.gpractice != null) { e.stopImmediatePropagation(); if (!GM.eng) return; GM.daily = d.gdaily != null ? dayKey(new Date()) : null; GM.drng = GM.daily ? seeded(GM.daily + ':' + GM.id) : null; GM.prac = d.gpractice != null && GM.lastMiss && GM.lastMiss.length ? GM.lastMiss.map((g) => g.key) : null; GM.pracCaps = GM.prac ? new Set(GM.lastMiss.map((g) => g.cap)) : null; GM.why = null; GM.sessNew = 0; GM.sessLv = []; GM.sessC = {}; GM.hintLv = -1; GM.hints = 0; setPause(false); showPauseBtn(true); document.getElementById('ov').hidden = true; AU.music.play(GM.id); GM.eng.start(); startTutorial(); const s = document.getElementById('stage3'); const hb = (document.querySelector('header') || { getBoundingClientRect: () => ({ bottom: 0 }) }).getBoundingClientRect().bottom; if (s && s.getBoundingClientRect().top < Math.max(0, hb)) s.scrollIntoView({ block: 'start', behavior: RM() ? 'auto' : 'smooth' }); return; }
  if (d.gshare != null) { e.stopImmediatePropagation(); return copy(d.gshare, S.copied); }
}, true);

/* ================= Progreso, medallas, nube de origen y repaso del día ================= */
function achHTML() {
  const got = store.get('ach', {}); const n = ACH.filter((a) => got[a]).length;
  // Plegado por defecto: abierto agranda la tarjeta de progreso y estira la del repaso diario.
  return `<details class="achs"${GM.achOpen ? ' open' : ''}><summary><span class="k2">${S.achTitle(n, ACH.length)}</span><span class="mini" aria-hidden="true">${ACH.map((a) => (got[a] ? '★' : '☆')).join('')}</span></summary><ul>${ACH.map((a) => `<li class="${got[a] ? 'on' : ''}" title="${esc(S.ach[a][1])}"><span aria-hidden="true">${got[a] ? '★' : '☆'}</span><span><b>${S.ach[a][0]}</b><small>${S.ach[a][1]}</small></span></li>`).join('')}</ul></details>`;
}
document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.achs')) GM.achOpen = e.target.open; }, true);
function renderLearning() {
  const el = document.getElementById('play-progress'); if (!el) return;
  const st = progStats(); const sfx = store.get('sfx', true); const o = origin();
  const medals = st.per.map((r) => ({ ...r, m: medal(r.mastered, r.n) })).filter((r) => r.m);
  el.innerHTML = `<div class="ph"><div><b>${S.progTitle}</b><span>${st.dom ? S.progDom(st.dom, G.length) : S.progNone(G.length)}${st.bad ? S.progBad(st.bad) : ''}</span></div><button type="button" class="chip" data-gsfx aria-pressed="${sfx}">${sfx ? S.sfxOn : S.sfxOff}</button></div>
    <div class="origin" role="group" aria-label="${S.originLabel}"><span>${S.originFrom}</span>${[''].concat(K).map((k) => `<button type="button" class="chip" data-gorigin="${k}" aria-pressed="${o === k}">${k ? pm(k) + ' ' + C[k] : S.originNone}</button>`).join('')}</div>
    ${o ? `<p class="k2" style="margin:0">${S.originNote(K.filter((k) => k !== o).map((k) => C[k]), C[o])}</p>` : ''}
    <div class="pbars">${st.per.map((r) => `<div class="pr"><span>${pm(r.p)} ${C[r.p]}</span><span class="bar" role="img" aria-label="${S.barLabel(r.mastered, r.n, C[r.p])}"><i style="width:${r.n ? Math.max(r.mastered ? 3 : 0, Math.round((r.mastered / r.n) * 100)) : 0}%;background:${CSS_HX(r.p)}"></i></span><span class="n">${r.mastered}/${r.n}</span></div>`).join('')}</div>
    ${medals.length ? `<div class="medals">${medals.map((r) => `<span class="medal"><span class="md ${r.m}" aria-hidden="true"></span>${C[r.p]} · ${S.medal[r.m]}<button type="button" class="chip" data-gmedal="${r.p}">${S.share}</button></span>`).join('')}</div>` : `<p class="k2" style="margin:0">${S.medalsHelp}</p>`}
    ${achHTML()}`;
}
const DQ = { pending: null };
function dailyState() {
  const today = dayKey(new Date()); const all = store.get('daily', { days: [] });
  if (!all.cur || all.cur.day !== today) { all.cur = { day: today, keys: dailyReview(G, memGet(), today, 5).map((g) => g.key), ans: [] }; store.set('daily', all); }
  return all;
}
function renderDaily() {
  const el = document.getElementById('play-daily'); if (!el || !G.length) return;
  const all = dailyState(); const cur = all.cur; const n = streak(all.days || [], cur.day);
  const items = cur.keys.map((k) => G.find((g) => g.key === k)).filter(Boolean); const i = cur.ans.length;
  let inner;
  if (DQ.pending) inner = `${whyCard(DQ.pending.g, DQ.pending.ok)}<div><button type="button" class="btn pri" data-dnext>${i >= items.length ? S.finish : S.next}</button></div>`;
  else if (i >= items.length) { const ok = cur.ans.filter(Boolean).length; inner = `<p style="margin:0">${S.dailyDone(ok, items.length)}</p>`; }
  else { const g = items[i]; inner = `<div class="dq"><p class="k2" style="margin:0">${S.dailyQ(i + 1, items.length)}</p><p class="qt">${esc(g.mt || g.t)}</p><div class="chips">${K.map((k) => `<button type="button" class="btn" data-dans="${k}">${pm(k)} ${C[k]}</button>`).join('')}</div></div>`; }
  el.innerHTML = `<div class="dh"><b>${S.dailyTitle}</b><span class="streak">${n ? S.dailyStreak(n) : S.dailyStart}</span></div><div class="dsteps" aria-hidden="true">${items.map((_, j) => `<i class="${cur.ans[j] == null ? '' : cur.ans[j] ? 'ok' : 'no'}"></i>`).join('')}</div>${inner}`;
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t || !t.closest('.play')) return; const d = t.dataset;
  if (d.gorigin != null) { setOrigin(d.gorigin); renderLearning(); return; }
  if (d.gmedal) {
    const r = progStats().per.find((x) => x.p === d.gmedal); const m = medal(r.mastered, r.n); if (!m) return;
    const text = S.medalShare(S.medal[m], C[r.p], r.mastered, r.n, location.origin + location.pathname);
    if (navigator.share) navigator.share({ text }).catch(() => {}); else copy(text, S.medalCopied);
    return;
  }
  if (d.dans) {
    const all = dailyState(); const cur = all.cur; const g = G.find((x) => x.key === cur.keys[cur.ans.length]); if (!g) return;
    const ok = g.p === d.dans; cur.ans.push(ok); remember(g, ok); SFX[ok ? 'ok' : 'no']();
    if (cur.ans.length >= cur.keys.length && !(all.days || []).includes(cur.day)) all.days = (all.days || []).concat(cur.day).slice(-400);
    store.set('daily', all); DQ.pending = { g, ok }; renderDaily(); renderLearning(); live(ok ? S.correct : S.wasOf(C[g.p]));
    const nb = document.querySelector('[data-dnext]'); if (nb) nb.focus({ preventScroll: true });
    return;
  }
  if (d.dnext != null) { DQ.pending = null; renderDaily(); return; }
});

/** Punto de entrada: la página pasa los datos ya localizados. */
export function initPlay(data) {
  G = data.g; D = { caps: data.caps }; CAPS = Object.fromEntries(data.caps.map((c) => [c.id, c])); AB = data.base; NAMES = data.names; S = STR[data.lang] || STR.es; nameGames();
  document.querySelectorAll('.gcard').forEach((c) => { const on = c.dataset.game === GM.id; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); const em = c.querySelector('em'); if (em) em.textContent = cardMeta(c.dataset.game); });
  applyHC(); window.__play = GM; GM.AU = AU; // gancho de lectura para las pruebas end-to-end
  renderLearning(); renderDaily();
  const st = document.getElementById('stage3');
  if (st && 'IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); mountGame(); } }, { rootMargin: '400px' }); io.observe(st); }
  else mountGame();
}
