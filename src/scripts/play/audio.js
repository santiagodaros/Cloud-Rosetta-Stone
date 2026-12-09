// @ts-nocheck
/*
 * Audio de los juegos: un solo AudioContext con dos buses (música y efectos) y música de fondo
 * generativa por juego, sintetizada con Web Audio (sin archivos que descargar).
 * La música sube de intensidad con el nivel: en el 1 suenan bajo y arpegio, en el 2 se suma el
 * hi-hat y en el 3 el bombo.
 */

/** Notas como grados de escala; `prog` es la progresión (grado de la tónica de cada compás). */
const SONGS = {
  // Enrutador: synth-pop con pulso de cinta transportadora
  enrutador: { bpm: 112, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], lead: 'square', bass: 'triangle', arp: [0, 2, 4, 7, 4, 2, 0, 4] },
  // Migración: aventura luminosa, pentatónica mayor
  migracion: { bpm: 98, root: 48, scale: [0, 2, 4, 7, 9], prog: [0, 3, 4, 2], lead: 'triangle', bass: 'sine', arp: [0, 1, 2, 3, 4, 3, 2, 1] },
  // Guardia 3 AM: tenso y oscuro
  guardia: { bpm: 126, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 0, 5, 6], lead: 'sawtooth', bass: 'square', arp: [0, 4, 2, 4, 0, 5, 2, 5] },
  // Terminal: dórico, retro de laboratorio
  terminal: { bpm: 104, root: 43, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 0, 4], lead: 'square', bass: 'triangle', arp: [0, 2, 4, 6, 4, 2, 7, 4] },
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function makeAudio(settings) {
  let ac = null, sfxBus = null, musicBus = null, noise = null;
  const ctx = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC(); sfxBus = ac.createGain(); musicBus = ac.createGain();
      // compresor suave para que música y efectos no saturen juntos
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
      sfxBus.connect(comp); musicBus.connect(comp); comp.connect(ac.destination);
      const buf = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = buf;
      apply();
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  };
  /** Aplica volúmenes: el interruptor general de sonido apaga los dos buses. */
  function apply() {
    if (!ac) return; const s = settings(); const t = ac.currentTime;
    sfxBus.gain.setTargetAtTime(s.sound ? s.sfx : 0, t, 0.03);
    musicBus.gain.setTargetAtTime(s.sound && !M.paused ? s.music * 0.55 : 0, t, 0.08);
  }
  /** Efecto corto (los SFX de siempre, ahora por el bus de efectos). */
  const beep = (f, d, type, v, f2) => {
    const s = settings(); if (!s.sound || !s.sfx) return; const c = ctx(); if (!c) return;
    try { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; const j = 0.96 + Math.random() * 0.08; o.type = type || 'sine'; o.frequency.setValueAtTime(f * j, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2 * j, t + d); g.gain.setValueAtTime(v || 0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + d + 0.02); } catch { /* se ignora */ }
  };

  /* ---------- música ---------- */
  const M = { song: null, id: null, step: 0, next: 0, timer: 0, level: 0, paused: false };
  const tone = (m, t, d, type, v, cut) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(hz(m), t);
    let out = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); out = f; }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    out.connect(g); g.connect(musicBus); o.start(t); o.stop(t + d + 0.05);
  };
  const hat = (t, v) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f); f.connect(g); g.connect(musicBus); s.start(t); s.stop(t + 0.06); };
  const kick = (t) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.22); };
  const deg = (song, d) => { const n = song.scale.length; const o = Math.floor(d / n); return song.root + song.scale[((d % n) + n) % n] + 12 * o; };
  const stepAt = (t) => {
    const s = M.song, i = M.step, bar = Math.floor(i / 16), k = i % 16, ch = s.prog[bar % s.prog.length], sx = 60 / s.bpm / 4;
    if (k === 0 || k === 10) tone(deg(s, ch) - 12, t, sx * (k === 0 ? 7 : 5), s.bass, 0.22, 900);
    if (k % 2 === 0) tone(deg(s, ch + s.arp[(k / 2) % s.arp.length]) + 12, t, sx * 1.6, s.lead, M.level >= 1 ? 0.06 : 0.045, 2600);
    if (k === 0 && bar % 2 === 0) [0, 2, 4].forEach((x) => tone(deg(s, ch + x), t, sx * 15, 'sine', 0.035));
    if (M.level >= 1 && k % 2 === 1) hat(t, k % 4 === 3 ? 0.07 : 0.035);
    if (M.level >= 2 && k % 4 === 0) kick(t);
  };
  const tick = () => { if (!M.song || M.paused || !ac) return; while (M.next < ac.currentTime + 0.15) { stepAt(M.next); M.next += 60 / M.song.bpm / 4; M.step++; } };
  const music = {
    play(id) { const c = ctx(); if (!c || !SONGS[id]) return; music.stop(); M.song = SONGS[id]; M.id = id; M.step = 0; M.level = 0; M.paused = false; M.next = c.currentTime + 0.08; apply(); M.timer = setInterval(tick, 40); },
    level(n) { M.level = n; },
    pause(on) { M.paused = on; if (!on && ac && M.song) M.next = ac.currentTime + 0.05; apply(); },
    stop() { clearInterval(M.timer); M.timer = 0; M.song = null; },
    playing: () => !!M.song,
  };
  return {
    beep, music, apply, ctx,
    sfx: {
      pick: () => beep(620, 0.08, 'triangle', 0.06), jump: () => beep(380, 0.12, 'square', 0.025, 720),
      ok: () => { beep(660, 0.09, 'triangle'); setTimeout(() => beep(990, 0.14, 'triangle'), 80); },
      no: () => beep(200, 0.28, 'sawtooth', 0.04, 110),
      lvl: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.13, 'triangle', 0.06), i * 90)),
      coin: () => beep(1180, 0.07, 'square', 0.025, 1560),
      win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.07), i * 110)),
    },
  };
}
