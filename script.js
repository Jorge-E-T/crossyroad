/* Hopping game: 3D lane-crossing arcade game for phones, computers and the rabbit r1.
   The game's name lives in config.js. */
(() => {
'use strict';
const CFG = Object.assign({ name: 'YOUR GAME NAME', shortName: 'MY GAME' }, window.GAME_CONFIG || {});
const $ = id => document.getElementById(id);
const rand = Math.random, PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
document.title = CFG.name;

/* ================= device ================= */
let R1 = false;
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
function detect() {
  R1 = Math.min(innerWidth, innerHeight) <= 320 || /[?&]r1\b/.test(location.search) || /rabbit/i.test(navigator.userAgent);
  document.documentElement.classList.toggle('r1', R1);
}
detect();

/* ================= save data (localStorage + r1 creation storage) ================= */
const SAVE_KEY = 'hopperSave';
function fixSave(s) {
  s = s && typeof s === 'object' ? s : {};
  s.coins = Math.max(0, s.coins | 0);
  s.best = s.best || {}; s.best.classic |= 0; s.best.arcade |= 0;
  if (!Array.isArray(s.owned)) s.owned = ['chicken'];
  if (!s.owned.includes('chicken')) s.owned.unshift('chicken');
  s.skin = s.owned.includes(s.skin) ? s.skin : 'chicken';
  for (const k of ['music', 'sfx', 'vib']) if (typeof s[k] !== 'boolean') s[k] = true;
  if (typeof s.fancy !== 'boolean') s.fancy = !R1;
  s.runs |= 0; s.sv |= 0; s.gift = s.gift || ''; s.hints |= 0;
  if (!Array.isArray(s.gearOwned)) s.gearOwned = [];
  s.gear = Object.assign({ head: null, face: null, neck: null, body: null, back: null }, s.gear || {});
  for (const k in s.gear) if (s.gear[k] && !s.gearOwned.includes(s.gear[k])) s.gear[k] = null;
  return s;
}
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
  if (!s) { // bring over coins, scores and characters from the first version of the game
    s = {};
    try {
      s.coins = parseInt(localStorage.getItem('crossyCoins')) || 0;
      s.best = { classic: parseInt(localStorage.getItem('crossyHighScore_classic')) || 0, arcade: parseInt(localStorage.getItem('crossyHighScore_arcade')) || 0 };
      s.skin = localStorage.getItem('crossyActiveSkin') || 'chicken';
      s.owned = JSON.parse(localStorage.getItem('crossyUnlockedSkins') || '["chicken"]');
    } catch (e) {}
  }
  return fixSave(s);
}
let save = loadSave();
function persist() {
  save.sv++;
  const js = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY, js); } catch (e) {}
  try { const cs = window.creationStorage; if (cs && cs.plain && cs.plain.setItem) cs.plain.setItem(SAVE_KEY, btoa(js)); } catch (e) {}
}
try {
  const cs = window.creationStorage;
  if (cs && cs.plain && cs.plain.getItem) Promise.resolve(cs.plain.getItem(SAVE_KEY)).then(v => {
    if (!v) return;
    const o = fixSave(JSON.parse(atob(v)));
    if (o.sv > save.sv) { save = o; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} refreshTitle(); }
  }).catch(() => {});
} catch (e) {}
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

/* ================= sound ================= */
let AC = null, master, sfxBus, musBus, NB = null;
function initAudio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
      sfxBus = AC.createGain(); sfxBus.connect(master);
      musBus = AC.createGain(); musBus.gain.value = 0.2; musBus.connect(master);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
}
function tone(f, d, o = {}) {
  if (!AC) return;
  const { type = 'sine', v = 0.12, to = 0, when = 0, bus = sfxBus } = o;
  if (bus === sfxBus && !save.sfx) return;
  const t = AC.currentTime + when, os = AC.createOscillator(), g = AC.createGain();
  os.type = type; os.frequency.setValueAtTime(f, t);
  if (to) os.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  os.connect(g); g.connect(bus); os.start(t); os.stop(t + d + 0.03);
}
function noise(d, o = {}) {
  if (!AC) return;
  const { v = 0.2, f0 = 1000, f1 = f0, type = 'lowpass', when = 0, q = 1, bus = sfxBus } = o;
  if (bus === sfxBus && !save.sfx) return;
  if (!NB) { NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const a = NB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = rand() * 2 - 1; }
  const t = AC.currentTime + when, s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NB; s.loop = true; fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t); s.stop(t + d + 0.03);
}
const SFX = {
  hop() { tone(380 + rand() * 40, 0.09, { type: 'triangle', to: 760, v: 0.13 }); },
  bump() { tone(170, 0.1, { type: 'square', to: 110, v: 0.07 }); },
  coin() { tone(988, 0.07, { type: 'square', v: 0.05 }); tone(1319, 0.2, { type: 'square', v: 0.05, when: 0.07 }); },
  pad() { tone(260, 0.14, { to: 480, v: 0.1 }); noise(0.12, { v: 0.05, type: 'bandpass', f0: 1200, f1: 600 }); },
  splat() { noise(0.4, { v: 0.4, f0: 2200, f1: 180 }); tone(150, 0.3, { type: 'sawtooth', to: 45, v: 0.12 }); },
  splash() { noise(0.7, { v: 0.32, type: 'bandpass', f0: 2600, f1: 350, q: 0.7 }); for (let i = 0; i < 6; i++) tone(500 + rand() * 500, 0.07, { to: 900 + rand() * 500, v: 0.05, when: 0.12 + i * 0.07 }); },
  horn() { tone(311, 0.9, { type: 'sawtooth', v: 0.045 }); tone(392, 0.9, { type: 'sawtooth', v: 0.04 }); noise(1, { v: 0.07, f0: 500, f1: 300 }); },
  bell() { tone(1520, 0.22, { type: 'triangle', v: 0.06 }); },
  screech() { tone(2300, 0.75, { type: 'sawtooth', to: 850, v: 0.05 }); noise(0.6, { v: 0.05, type: 'highpass', f0: 3500, f1: 2000 }); },
  warn() { tone(880, 0.07, { type: 'square', v: 0.035 }); },
  ui() { tone(700, 0.05, { type: 'triangle', v: 0.08 }); },
  best() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: 'square', v: 0.045, when: i * 0.09 })); },
  gift() { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.25, { type: 'triangle', v: 0.08, when: i * 0.07 })); },
  start() { [392, 523, 659].forEach((f, i) => tone(f, 0.14, { type: 'triangle', v: 0.09, when: i * 0.06 })); },
};
const sfx = n => { try { SFX[n] && SFX[n](); } catch (e) {} };
const vib = p => { if (save.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

/* music: your music.mid (from music-data.js), played by a small chip-tune synth */
let mp = null;
function musicNote(n, vel, ch) {
  if (!AC || !save.music) return;
  const t = AC.currentTime, k = vel / 127;
  if (ch === 10) { noise(0.06, { v: 0.12 * k, type: 'highpass', f0: 5000, f1: 3000, bus: musBus }); return; }
  const f = 440 * Math.pow(2, (n - 69) / 12);
  for (const [type, v, det] of [['triangle', 0.5, 0], ['square', 0.09, 4]]) {
    const os = AC.createOscillator(), g = AC.createGain();
    os.type = type; os.frequency.value = f; os.detune.value = det;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * k, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    os.connect(g); g.connect(musBus); os.start(t); os.stop(t + 0.35);
  }
}
function startMusic() {
  if (mp || !save.music || !AC || typeof MidiPlayer === 'undefined' || !window.MUSIC_B64) return;
  try {
    const buf = Uint8Array.from(atob(window.MUSIC_B64), c => c.charCodeAt(0)).buffer;
    mp = new MidiPlayer.Player(ev => { if (ev.name === 'Note on' && ev.velocity > 0) musicNote(ev.noteNumber, ev.velocity, ev.channel); });
    mp.on('endOfFile', () => { stopMusic(); setTimeout(startMusic, 60); });
    mp.loadArrayBuffer(buf); mp.play();
  } catch (e) { mp = null; }
}
function stopMusic() { if (mp) { try { mp.stop(); } catch (e) {} mp = null; } }

/* ================= three.js setup ================= */
const Z = 2, U = 42, LW = U * Z, COLS = 17, MID = 8, HALF_U = U * COLS / 2, HALF = HALF_U * Z;
const TOP = { grass: 3, road: 0, rail: 1, river: -3 };
const HOP_MS = 165, JUMP = 20, EAGLE_MS = 10000, WARN_MS = 1700, AHEAD = 22, BEHIND = 13;
const colX = c => (c - MID) * LW;
const colOf = x => clamp(Math.round(x / LW) + MID, 0, COLS - 1);

const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !R1, powerPreference: 'high-performance' });
renderer.setPixelRatio(R1 ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = save.fancy;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6cc6ee);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10000);
camera.rotation.set(50 * PI / 180, 20 * PI / 180, 10 * PI / 180);
const CAM_D = 500, CAM_Y0 = -Math.tan(camera.rotation.x) * CAM_D, CAM_X0 = Math.tan(camera.rotation.y) * Math.sqrt(CAM_D ** 2 + CAM_Y0 ** 2);
const camT = { x: 0, y: 0 };

scene.add(new THREE.HemisphereLight(0xffffff, 0x8fa36a, 0.62));
const sun = new THREE.DirectionalLight(0xfff3dc, 0.72);
sun.castShadow = true;
sun.shadow.mapSize.set(R1 ? 512 : 2048, R1 ? 512 : 2048);
Object.assign(sun.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 1, far: 2400 });
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);

const GEO = {}, MAT = {};
const geo = (w, d, h) => GEO[w + '|' + d + '|' + h] || (GEO[w + '|' + d + '|' + h] = new THREE.BoxGeometry(w * Z, d * Z, h * Z));
const cyl = (r, h, s = 16) => GEO['c' + r + '|' + h + '|' + s] || (GEO['c' + r + '|' + h + '|' + s] = new THREE.CylinderGeometry(r * Z, r * Z, h * Z, s));
function mat(c, o) { const k = c + (o ? JSON.stringify(o) : ''); return MAT[k] || (MAT[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}))); }
function box(p, w, d, h, c, x, y, z, o) {
  const m = new THREE.Mesh(geo(w, d, h), (o && o.mat) || mat(c, o && o.m));
  m.position.set(x * Z, y * Z, z * Z);
  m.castShadow = !(o && o.ns); m.receiveShadow = !!(o && o.rs);
  p.add(m); return m;
}

/* ================= characters ================= */
/* Every character is built from boxes (sizes in "units"; 1 unit = 2 world pixels).
   Each one also stores anchor points (head top, face front, neck, body, back) so gear fits it. */
function rigged() {
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  root.userData = { rig, legs: [], wings: [], hat: [], spin: [], flame: [], float: false, A: null };
  return root;
}
function leg(r, x, y, h, c, foot, fw = 3, fd = 4) {
  const g = new THREE.Group(); g.position.set(x * Z, y * Z, h * Z); r.userData.rig.add(g);
  box(g, 2, 2, h, c, 0, 0, -h / 2);
  if (foot) box(g, fw, fd, 1, foot, 0, fd / 2 - 1.2, -h + 0.5);
  r.userData.legs.push(g); return g;
}
function legs4(r, c, h, x, yf, yb, hoof) { for (const [lx, ly] of [[-x, yf], [x, yf], [-x, yb], [x, yb]]) leg(r, lx, ly, h, c, hoof || c, 2.6, 2.6); }
function sideEyes(g, hw, y, z, s = 1) {
  for (const k of [-1, 1]) {
    box(g, 0.5, 1.8 * s, 2.2 * s, 0x1d1d26, k * (hw / 2 + 0.2), y, z, { ns: 1 });
    box(g, 0.6, 0.7 * s, 0.7 * s, 0xffffff, k * (hw / 2 + 0.25), y + 0.4 * s, z + 0.6 * s, { ns: 1 });
  }
}
function frontEyes(g, x, y, z, s = 1) {
  for (const k of [-1, 1]) {
    box(g, 2 * s, 0.5, 2.4 * s, 0x1d1d26, k * x, y + 0.2, z, { ns: 1 });
    box(g, 0.8 * s, 0.6, 0.8 * s, 0xffffff, k * x + 0.4 * s, y + 0.3, z + 0.6 * s, { ns: 1 });
  }
}
function whiteEyes(g, x, y, z, s = 1) {
  for (const k of [-1, 1]) {
    box(g, 2.8 * s, 0.4, 3 * s, 0xffffff, k * x, y + 0.2, z, { ns: 1 });
    box(g, 1.5 * s, 0.5, 1.9 * s, 0x1d1d26, k * x + 0.3 * s, y + 0.35, z - 0.2 * s, { ns: 1 });
  }
}
function wing(r, g, w, d, h, c, x, y, z) { const m = box(g, w, d, h, c, x, y, z); r.userData.wings.push(m); return m; }
function hatBox(r, ...a) { const m = box(r.userData.rig, ...a); r.userData.hat.push(m); return m; }
// anchors: h=[x,y,top,w,d] head top · f=[frontY,eyeZ,w] face · n=[y,z,w,d] neck ring · b=[y,z,w,d,h] body · k=[y,z,w,onTop] back
function A(r, h, f, n, b, k) { r.userData.A = { h, f, n, b, k }; return r; }

function Chicken() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 6, 0xf39c12, 0xf39c12); leg(r, 3, 0, 6, 0xf39c12, 0xf39c12);
  box(g, 14, 15, 12, 0xffffff, 0, -1.5, 12);
  box(g, 11, 10, 11, 0xffffff, 0, 2, 22.5);
  hatBox(r, 2.6, 7, 4, 0xe8364f, 0, 1.5, 30); hatBox(r, 2.6, 3, 2.5, 0xe8364f, 0, 5, 29);
  box(g, 5, 4.5, 3, 0xf5a623, 0, 9.2, 23.5);
  box(g, 2.8, 2, 3.8, 0xe8364f, 0, 8.2, 20);
  sideEyes(g, 11, 4, 25);
  wing(r, g, 2, 9, 7, 0xeeeeee, -8, -2, 13); wing(r, g, 2, 9, 7, 0xeeeeee, 8, -2, 13);
  box(g, 9, 3, 7, 0xeeeeee, 0, -10, 16); box(g, 5, 2, 4, 0xeeeeee, 0, -11.5, 20.5);
  return A(r, [0, 2, 28, 11, 10], [7, 25, 11], [-1.5, 17.5, 14, 15], [-1.5, 12, 14, 15, 12], [-9.2, 13, 12]);
}
function Pig() {
  const r = rigged(), g = r.userData.rig;
  for (const [x, y] of [[-4.5, 4], [4.5, 4], [-4.5, -6], [4.5, -6]]) leg(r, x, y, 4, 0xf29bb9, 0x9c5a70, 2.6, 2.6);
  box(g, 15, 20, 12, 0xf7aac6, 0, -1, 10);
  box(g, 14, 9, 12, 0xf7aac6, 0, 12.5, 12.5);
  box(g, 8, 3, 5.5, 0xec84a8, 0, 18, 11.5);
  for (const k of [-1, 1]) box(g, 1.6, 0.5, 2, 0x8c3b5a, k * 1.8, 19.6, 11.8, { ns: 1 });
  for (const k of [-1, 1]) { const e = box(g, 4.5, 2, 4.5, 0xec84a8, k * 5, 10, 20.5); e.rotation.y = k * 0.35; e.rotation.x = 0.3; }
  frontEyes(g, 4, 17, 16);
  box(g, 2, 2, 2, 0xec84a8, 0, -11.8, 13); box(g, 2, 2, 2, 0xec84a8, 1.5, -12.6, 14.6); box(g, 2, 2, 2, 0xec84a8, 0, -13, 16.2);
  g.position.y = -2 * Z;
  return A(r, [0, 12.5, 18.5, 14, 9], [17, 16.5, 14], [12.5, 8, 14.4, 9.4], [-1, 10, 15, 20, 12], [-1, 16, 12, 1]);
}
function GiftBox() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3.5, 0, 4, 0x8b5a2b, 0x6d4421, 3, 3.5); leg(r, 3.5, 0, 4, 0x8b5a2b, 0x6d4421, 3, 3.5);
  box(g, 15, 15, 14, 0xe63946, 0, 0, 11);
  box(g, 3.4, 15.4, 14.4, 0xffd23f, 0, 0, 11); box(g, 15.4, 3.4, 14.4, 0xffd23f, 0, 0, 11);
  box(g, 16, 16, 3, 0xf04e5a, 0, 0, 17); box(g, 3.6, 16.4, 3.2, 0xffd23f, 0, 0, 17); box(g, 16.4, 3.6, 3.2, 0xffd23f, 0, 0, 17);
  for (const k of [-1, 1]) { const b = hatBox(r, 6, 3, 4.5, 0xffd23f, k * 3.6, 0, 21); b.rotation.y = -k * 0.45; }
  hatBox(r, 3, 3, 3, 0xf4b400, 0, 0, 20);
  for (const k of [-1, 1]) { box(g, 3.4, 0.4, 3.8, 0xffffff, k * 4.6, 7.6, 11, { ns: 1 }); box(g, 1.8, 0.6, 2.4, 0x1d1d26, k * 4.6, 7.8, 10.6, { ns: 1 }); }
  box(g, 3, 0.5, 1, 0x7a1020, 0, 7.6, 7, { ns: 1 });
  return A(r, [0, 0, 18.5, 16, 16], [8, 11, 15], [0, 6, 15.6, 15.6], [0, 11, 15, 15, 14], [-7.5, 11, 12]);
}
function Duck() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -2.5, 0, 4, 0xff9f1c, 0xff9f1c, 3.6, 4.6); leg(r, 2.5, 0, 4, 0xff9f1c, 0xff9f1c, 3.6, 4.6);
  box(g, 12, 14, 9, 0xffe14d, 0, -1, 8.5);
  box(g, 9.5, 9, 9, 0xffe14d, 0, 2.5, 17);
  box(g, 6.5, 5, 2.2, 0xff9f1c, 0, 9, 16);
  hatBox(r, 1.6, 3, 3.2, 0xffd21f, 0, 1, 23); hatBox(r, 1.6, 2, 2, 0xffd21f, 0, -0.5, 24.5);
  sideEyes(g, 9.5, 4.2, 18.6, 0.9);
  wing(r, g, 1.6, 8, 5, 0xf5cc2a, -6.7, -1.5, 9); wing(r, g, 1.6, 8, 5, 0xf5cc2a, 6.7, -1.5, 9);
  box(g, 5, 3, 3, 0xf5cc2a, 0, -9, 11.5);
  return A(r, [0, 2.5, 21.5, 9.5, 9], [7, 18.6, 9.5], [-1, 13, 12.4, 14.4], [-1, 8.5, 12, 14, 9], [-8, 9, 10]);
}
function Pigeon() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -2.5, 0, 5, 0xd9636b, 0xd9636b, 3, 4); leg(r, 2.5, 0, 5, 0xd9636b, 0xd9636b, 3, 4);
  box(g, 12, 17, 10, 0x9aa3ae, 0, -1.5, 10);
  box(g, 10, 9.6, 2.6, 0x3fa57f, 0, 3, 15.6); box(g, 10.2, 9.8, 1.4, 0x7b5aa6, 0, 3, 14.2);
  box(g, 9, 9, 8.5, 0x87909b, 0, 3, 20.8);
  box(g, 2.4, 4, 2, 0x3b3b3b, 0, 9.4, 20.2); box(g, 2.6, 1.6, 1.2, 0xf0f0f0, 0, 7.8, 21.5);
  for (const k of [-1, 1]) { box(g, 0.5, 2.6, 2.6, 0xff8c1a, k * 4.7, 4.8, 22, { ns: 1 }); box(g, 0.6, 1.3, 1.3, 0x111111, k * 4.8, 5, 22.1, { ns: 1 }); }
  for (const k of [-1, 1]) { wing(r, g, 2, 12, 7, 0x7d8791, k * 7, -2.5, 11); box(g, 2.2, 1.5, 7.2, 0x2f3338, k * 7, -4, 11); box(g, 2.2, 1.5, 7.2, 0x2f3338, k * 7, -7, 11); }
  const t = box(g, 8, 7, 2, 0x4d545c, 0, -12, 12); t.rotation.x = 0.35;
  box(g, 8.2, 1.6, 2.2, 0x22262b, 0, -15, 13.1);
  return A(r, [0, 3, 25, 9, 9], [7.5, 22, 9], [3, 15.6, 10.4, 10], [-1.5, 10, 12, 17, 10], [-2.5, 15, 9, 1]);
}
function Bunny() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 1, 4, 0xf4f0ea, 0xf4f0ea, 3.6, 5.5); leg(r, 3, 1, 4, 0xf4f0ea, 0xf4f0ea, 3.6, 5.5);
  box(g, 13, 14, 11, 0xf4f0ea, 0, -1, 9.5);
  box(g, 11, 10, 10, 0xf4f0ea, 0, 3, 19);
  for (const k of [-1, 1]) { const e = box(g, 3, 1.8, 12, 0xf4f0ea, k * 2.8, 1.5, 29.5); e.rotation.y = k * 0.12; box(g, 1.6, 0.4, 9, 0xf7a1b5, k * 2.8, 2.5, 29.5, { ns: 1 }); }
  box(g, 2.2, 0.8, 1.6, 0xf06292, 0, 8.3, 19.5, { ns: 1 });
  for (const k of [-1, 1]) box(g, 2.5, 0.4, 1.6, 0xffc5d3, k * 3.6, 8.2, 17, { ns: 1 });
  sideEyes(g, 11, 5, 21);
  box(g, 4.5, 3.5, 4.5, 0xffffff, 0, -9.5, 11);
  return A(r, [0, 3, 24, 11, 10], [8, 21, 11], [-1, 15, 13.4, 14.4], [-1, 9.5, 13, 14, 11], [-8, 10, 11]);
}
function Penguin() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 1, 3, 0xff9f1c, 0xff9f1c, 4, 5.5); leg(r, 3, 1, 3, 0xff9f1c, 0xff9f1c, 4, 5.5);
  box(g, 14, 13, 21, 0x263240, 0, 0, 13.5);
  box(g, 10, 0.6, 14, 0xffffff, 0, 6.6, 11, { ns: 1 });
  box(g, 10, 0.6, 5, 0xffffff, 0, 6.6, 20.5, { ns: 1 });
  box(g, 3.5, 3.5, 2.2, 0xff9f1c, 0, 8.2, 18.6);
  for (const k of [-1, 1]) { box(g, 1.8, 0.5, 2.2, 0x1d1d26, k * 2.6, 6.9, 21.2, { ns: 1 }); box(g, 0.7, 0.6, 0.7, 0xffffff, k * 2.6 + 0.4, 7, 21.8, { ns: 1 }); }
  for (const k of [-1, 1]) { const f = wing(r, g, 2, 6, 11, 0x1b2430, k * 8, 0, 14); f.rotation.y = -k * 0.15; }
  return A(r, [0, 0, 24, 14, 13], [6.6, 21, 14], [0, 17, 14.4, 13.4], [0, 13.5, 14, 13, 21], [-6.5, 13, 12]);
}
function Goat() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0xe8e2d6, 6, 4.5, 4, -5, 0x5a4a3a);
  box(g, 13, 18, 10, 0xf2ede4, 0, -1, 11);
  box(g, 9, 9, 10, 0xf2ede4, 0, 10, 19);
  box(g, 7, 3, 5, 0xe6ddd0, 0, 15.5, 17);
  box(g, 3, 2, 5, 0xd8d0c0, 0, 14, 12.5);
  for (const k of [-1, 1]) { const h = box(g, 2, 2, 7, 0x8a7a62, k * 2.5, 8, 26.5); h.rotation.x = -0.45; box(g, 4, 2, 1.6, 0xe8e2d6, k * 6, 10, 21); }
  sideEyes(g, 9, 11.5, 21);
  box(g, 3, 2, 4, 0xf2ede4, 0, -10.5, 17);
  return A(r, [0, 10, 24, 9, 9], [14.5, 21, 9], [10, 15, 9.4, 9.4], [-1, 11, 13, 18, 10], [-2, 16, 10, 1]);
}
function Sheep() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0x3a3a3a, 5, 4.5, 4, -5, 0x222222);
  box(g, 15, 19, 11, 0xf7f7f2, 0, -1, 10.5);
  for (const [x, y] of [[-4, -6], [4, -6], [-4, 2], [4, 2], [0, -2]]) box(g, 7, 7, 3, 0xffffff, x, y, 17);
  box(g, 8, 8, 8, 0x3a3a3a, 0, 11, 16);
  box(g, 9, 5, 3, 0xffffff, 0, 10, 20.5);
  for (const k of [-1, 1]) box(g, 4, 2, 1.6, 0x3a3a3a, k * 5.5, 10, 18);
  whiteEyes(g, 2, 15, 17, 0.8);
  box(g, 4, 3, 4, 0xffffff, 0, -11.5, 14);
  return A(r, [0, 11, 22, 9, 8], [15, 17, 8], [11, 13, 8.4, 8.4], [-1, 10.5, 15, 19, 11], [-2, 18.5, 12, 1]);
}
function Cow() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0xffffff, 6, 5, 4.5, -6, 0x333333);
  box(g, 16, 22, 12, 0xffffff, 0, -1, 12);
  box(g, 16.4, 6, 6, 0x222222, 0, 2, 14); box(g, 7, 7, 12.4, 0x222222, -4, -7, 12); box(g, 5, 5, 12.4, 0x222222, 4, 5, 12);
  box(g, 11, 9, 10, 0xffffff, 0, 13, 17);
  box(g, 9, 3, 5, 0xf4a6b8, 0, 18.5, 14.5);
  for (const k of [-1, 1]) { box(g, 1.6, 0.5, 1.6, 0x8c3b5a, k * 2, 20.1, 15, { ns: 1 }); box(g, 2, 2, 4, 0xf0e6c8, k * 4, 12, 24); box(g, 4, 2, 2, 0xffffff, k * 7.5, 12, 20); }
  frontEyes(g, 3, 17.5, 19.5, 0.9);
  box(g, 1.6, 1.6, 8, 0xffffff, 0, -12.5, 13); box(g, 2.4, 2.4, 3, 0x222222, 0, -12.5, 8.5);
  return A(r, [0, 13, 22, 11, 9], [17.5, 19.5, 11], [13, 13, 11.4, 9.4], [-1, 12, 16, 22, 12], [-2, 18, 12, 1]);
}
function Bull() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0x4a2e20, 6, 5, 4.5, -6, 0x1d1d26);
  box(g, 17, 22, 13, 0x5b3a29, 0, -1, 12.5);
  box(g, 17.4, 8, 6, 0x4a2e20, 0, 6, 16);
  box(g, 12, 9, 10, 0x4a2e20, 0, 13, 17);
  box(g, 10, 3, 5, 0x8a5a44, 0, 18.5, 14.5);
  box(g, 3.6, 0.8, 3, 0xffd23f, 0, 20.2, 12.4, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 6, 2.4, 2.4, 0xf3ead2, k * 8, 12, 22.5); box(g, 2.4, 2.4, 4, 0xf3ead2, k * 10, 12, 25); box(g, 3.4, 0.6, 1, 0x1d1d26, k * 2.8, 17.6, 22, { ns: 1 }).rotation.y = k * 0.35; }
  frontEyes(g, 2.8, 17.5, 19.5, 0.9);
  box(g, 1.6, 1.6, 8, 0x5b3a29, 0, -12.5, 13); box(g, 2.4, 2.4, 3, 0x1d1d26, 0, -12.5, 8.5);
  return A(r, [0, 13, 22, 12, 9], [17.5, 19.5, 12], [13, 13, 12.4, 9.4], [-1, 12.5, 17, 22, 13], [-2, 19, 12, 1]);
}
function Robot() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 6, 0x8a96a3, 0x5c6670, 3.5, 4.5); leg(r, 3, 0, 6, 0x8a96a3, 0x5c6670, 3.5, 4.5);
  box(g, 14, 11, 12, 0xb8c4cf, 0, 0, 12);
  box(g, 8, 0.5, 5, 0x2fd0ff, 0, 5.7, 12.5, { m: { emissive: 0x0a6a88 }, ns: 1 });
  for (const k of [-2, 0, 2]) box(g, 1.2, 0.6, 1.2, [0xff5d7a, 0xffd23f, 0x3ccf6e][k / 2 + 1], k, 5.8, 9, { m: { emissive: 0x333333 }, ns: 1 });
  box(g, 5, 5, 1.6, 0x8a96a3, 0, 0, 18.6);
  box(g, 12, 10, 10, 0xd3dce4, 0, 0, 24.4);
  box(g, 9, 0.5, 3.4, 0x1d1d26, 0, 5.1, 25, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 2, 0.6, 1.4, 0x40e0ff, k * 2.2, 5.3, 25, { m: { emissive: 0x20a0c0 }, ns: 1 }); box(g, 1.5, 3, 3, 0x8a96a3, k * 6.7, 0, 24.4); }
  hatBox(r, 1, 1, 5, 0x8a96a3, 0, 0, 31.8); hatBox(r, 2.2, 2.2, 2.2, 0xff3b3b, 0, 0, 34.8, { m: { emissive: 0x991111 } });
  wing(r, g, 3, 4, 9, 0x8a96a3, -8.5, 0, 12); wing(r, g, 3, 4, 9, 0x8a96a3, 8.5, 0, 12);
  return A(r, [0, 0, 29.4, 12, 10], [5, 25, 12], [0, 17.5, 14.4, 11.4], [0, 12, 14, 11, 12], [-5.5, 12, 11]);
}
function Llama() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0xefe2c6, 7, 3.5, 4, -5, 0x6b5a45);
  box(g, 12, 16, 9, 0xf3e7cf, 0, -1, 11.5);
  box(g, 12.6, 8, 2, 0xef476f, 0, -1, 16.4); box(g, 12.8, 2, 2.2, 0xffd23f, 0, -1, 16.5); box(g, 12.8, 1, 2.3, 0x3a86ff, 0, -4, 16.5);
  box(g, 7, 6, 12, 0xf3e7cf, 0, 6, 20);
  box(g, 8, 9, 7, 0xf3e7cf, 0, 8, 28.5);
  box(g, 5, 3, 4, 0xe6d6b6, 0, 13.5, 27);
  for (const k of [-1, 1]) box(g, 2, 1.6, 5, 0xf3e7cf, k * 2.5, 7, 34.5);
  sideEyes(g, 8, 10, 29.5, 0.9);
  box(g, 3, 2, 4, 0xf3e7cf, 0, -9.5, 15);
  return A(r, [0, 8, 32, 8, 9], [12.5, 29.5, 8], [6, 22, 7.4, 6.4], [-1, 11.5, 12, 16, 9], [-3, 17.5, 10, 1]);
}
function Capybara() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0x8b5e3c, 3, 4.5, 4, -5, 0x5a3c26);
  box(g, 15, 20, 11, 0xa0703f, 0, -1, 8.5);
  box(g, 12, 10, 10, 0x9a6a3a, 0, 12, 11);
  box(g, 10, 2, 6, 0x7a5230, 0, 17.8, 10);
  for (const k of [-1, 1]) { box(g, 1.4, 0.5, 1.4, 0x2a1a10, k * 1.8, 18.9, 11.5, { ns: 1 }); box(g, 3, 2, 2, 0x7a5230, k * 4.5, 10, 17); }
  frontEyes(g, 3.6, 17, 14, 0.7);
  return A(r, [0, 12, 16, 12, 10], [17, 14, 12], [12, 8, 12.4, 10.4], [-1, 8.5, 15, 20, 11], [-3, 14, 12, 1]);
}
function Beaver() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3.5, 1, 3, 0x5a3c26, 0x3d2817, 4, 5); leg(r, 3.5, 1, 3, 0x5a3c26, 0x3d2817, 4, 5);
  box(g, 13, 13, 12, 0x8b5a2b, 0, 0, 9);
  box(g, 9, 0.5, 9, 0xc8a27a, 0, 6.6, 9, { ns: 1 });
  box(g, 11, 10, 9, 0x8b5a2b, 0, 1, 19.5);
  box(g, 6, 3, 4, 0xc8a27a, 0, 7.2, 18.5);
  box(g, 2.4, 1, 1.6, 0x2a1a10, 0, 8.8, 20, { ns: 1 });
  box(g, 3, 0.6, 2.4, 0xffffff, 0, 8.8, 16, { ns: 1 });
  for (const k of [-1, 1]) box(g, 3, 2, 2.5, 0x6b4423, k * 4.5, 0, 24.5);
  frontEyes(g, 3, 6, 21.5, 0.8);
  const t = box(g, 10, 14, 2, 0x4a3020, 0, -12, 3); t.rotation.x = 0.15;
  wing(r, g, 2, 3, 5, 0x6b4423, -7.5, 2, 9); wing(r, g, 2, 3, 5, 0x6b4423, 7.5, 2, 9);
  return A(r, [0, 1, 24, 11, 10], [6, 21.5, 11], [0, 15, 13.4, 13.4], [0, 9, 13, 13, 12], [-6.5, 10, 11]);
}
function Frog() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -5.5, -3, 3, 0x4caf50, 0x4caf50, 4, 6); leg(r, 5.5, -3, 3, 0x4caf50, 0x4caf50, 4, 6);
  leg(r, -4, 4, 3, 0x4caf50, 0x4caf50, 3, 4); leg(r, 4, 4, 3, 0x4caf50, 0x4caf50, 3, 4);
  box(g, 15, 15, 8, 0x5cc45a, 0, 0, 7);
  box(g, 10, 0.5, 5, 0xc8f0a0, 0, 7.6, 6.5, { ns: 1 });
  box(g, 14, 9, 5, 0x5cc45a, 0, 3, 13);
  for (const k of [-1, 1]) {
    box(g, 5, 5, 4, 0x5cc45a, k * 4, 3, 17);
    box(g, 3.4, 0.5, 3, 0xffffff, k * 4, 5.6, 17.5, { ns: 1 }); box(g, 1.8, 0.6, 2, 0x1d1d26, k * 4, 5.8, 17.3, { ns: 1 });
    box(g, 2.4, 0.4, 1.4, 0xff8fa3, k * 5, 7.7, 10.5, { ns: 1 });
  }
  box(g, 8, 0.5, 0.8, 0x2e7d32, 0, 7.7, 12, { ns: 1 });
  return A(r, [0, 3, 19, 12, 7], [5.6, 17.5, 13], [2, 10.5, 15.4, 13.4], [0, 7, 15, 15, 8], [0, 11, 12, 1]);
}
function Snail() {
  const r = rigged(), g = r.userData.rig;
  box(g, 8, 22, 4, 0xc9b99a, 0, 0, 2);
  box(g, 7, 6, 12, 0xc9b99a, 0, 8, 10);
  for (const k of [-1, 1]) { box(g, 1.4, 1.4, 6, 0xc9b99a, k * 2, 9, 19); box(g, 2.6, 2.6, 2.6, 0x1d1d26, k * 2, 9, 22.6); box(g, 0.9, 0.9, 0.9, 0xffffff, k * 2 + 0.6, 10.4, 23.3, { ns: 1 }); }
  box(g, 3, 0.5, 0.8, 0x7a5a3a, 0, 11.1, 11, { ns: 1 });
  box(g, 11, 14, 14, 0xd9822b, 0, -3, 11); box(g, 11.4, 10, 10, 0xb5651d, 0, -3, 11); box(g, 11.8, 6, 6, 0xf0a04b, 0, -3, 11); box(g, 12.2, 2.4, 2.4, 0xb5651d, 0, -3, 11);
  return A(r, [0, 8, 16, 7, 6], [11, 14, 7], [8, 7, 7.4, 6.4], [-3, 11, 11, 14, 14], [-3, 18, 9, 1]);
}
function Kangaroo() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 1, 5, 0xb07a45, 0xb07a45, 3.5, 8); leg(r, 3, 1, 5, 0xb07a45, 0xb07a45, 3.5, 8);
  box(g, 12, 11, 13, 0xc48a52, 0, -1, 11.5);
  box(g, 8, 0.5, 7, 0xe8c79a, 0, 4.6, 10, { ns: 1 });
  box(g, 3.5, 2, 3, 0xc48a52, 0, 5.4, 14); box(g, 0.8, 0.5, 0.8, 0x1d1d26, 0.8, 6.5, 14.4, { ns: 1 });
  box(g, 9, 10, 8, 0xc48a52, 0, 1, 22);
  box(g, 5, 4, 4, 0xb07a45, 0, 7.5, 21);
  box(g, 2, 0.6, 1.4, 0x2a1a10, 0, 9.6, 22.6, { ns: 1 });
  for (const k of [-1, 1]) box(g, 2.5, 1.6, 7, 0xc48a52, k * 3, 0, 29.5);
  sideEyes(g, 9, 3, 23.5, 0.9);
  wing(r, g, 2, 3, 5, 0xb07a45, -5, 3, 13); wing(r, g, 2, 3, 5, 0xb07a45, 5, 3, 13);
  const t = box(g, 4, 14, 4, 0xb07a45, 0, -12, 5); t.rotation.x = -0.25;
  return A(r, [0, 1, 26, 9, 10], [6, 23.5, 9], [-1, 18, 12.4, 11.4], [-1, 11.5, 12, 11, 13], [-6.5, 12, 10]);
}
function Crab() {
  const r = rigged(), g = r.userData.rig;
  for (const y of [-3, 0, 3]) for (const k of [-1, 1]) leg(r, k * 7.5, y, 3, 0xd84a2b, null);
  box(g, 18, 13, 6, 0xe85a35, 0, 0, 6);
  box(g, 16, 11, 2, 0xf26a42, 0, 0, 10);
  for (const k of [-1, 1]) {
    box(g, 1.2, 1.2, 5, 0xe85a35, k * 3, 4, 13); box(g, 2.6, 2.6, 2.6, 0x1d1d26, k * 3, 4, 16.5); box(g, 0.9, 0.9, 0.9, 0xffffff, k * 3 + 0.6, 5.4, 17.2, { ns: 1 });
    wing(r, g, 3, 6, 2, 0xe85a35, k * 10, 6, 7);
    box(g, 5, 5, 5, 0xf26a42, k * 11, 10, 8); box(g, 1, 3, 5.2, 0x9a2a14, k * 11, 11.5, 8, { ns: 1 });
  }
  box(g, 4, 0.5, 0.8, 0x7a1a0a, 0, 6.6, 6, { ns: 1 });
  return A(r, [0, 0, 11, 14, 10], [4.2, 16.5, 9], [0, 7.5, 18.4, 13.4], [0, 6, 18, 13, 6], [-1, 11, 12, 1]);
}
function Monkey() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 5, 0x6b4226, 0x6b4226, 3, 4); leg(r, 3, 0, 5, 0x6b4226, 0x6b4226, 3, 4);
  box(g, 12, 11, 11, 0x7a4a2a, 0, 0, 10.5);
  box(g, 8, 0.5, 7, 0xd9b48a, 0, 5.6, 10, { ns: 1 });
  box(g, 11, 10, 10, 0x7a4a2a, 0, 1, 21);
  box(g, 8, 0.6, 7, 0xe3c095, 0, 6.2, 20.5, { ns: 1 });
  box(g, 6, 2, 3, 0xe3c095, 0, 7, 18.5);
  for (const k of [-1, 1]) { box(g, 0.8, 0.5, 0.8, 0x3a2414, k * 1, 8.1, 19, { ns: 1 }); box(g, 3, 2, 4, 0xe3c095, k * 6.6, 1, 22); }
  frontEyes(g, 2, 6.5, 22.5, 0.8);
  wing(r, g, 2.5, 3, 9, 0x6b4226, -7.3, 1, 11); wing(r, g, 2.5, 3, 9, 0x6b4226, 7.3, 1, 11);
  const t = box(g, 2, 2, 10, 0x6b4226, 0, -7.5, 11); t.rotation.x = -0.6; box(g, 2, 4, 2, 0x6b4226, 0, -11, 16);
  return A(r, [0, 1, 26, 11, 10], [6.5, 22.5, 11], [0, 16, 12.4, 11.4], [0, 10.5, 12, 11, 11], [-5.5, 11, 10]);
}
function Squirrel() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -2.5, 1, 3, 0xb85c20, 0xb85c20, 3, 4); leg(r, 2.5, 1, 3, 0xb85c20, 0xb85c20, 3, 4);
  box(g, 10, 10, 10, 0xd2691e, 0, 0, 8);
  box(g, 6, 0.5, 7, 0xf5deb3, 0, 5.1, 8, { ns: 1 });
  box(g, 9, 9, 8, 0xd2691e, 0, 2, 17);
  for (const k of [-1, 1]) box(g, 2.4, 1.6, 4, 0xd2691e, k * 3, 1, 23);
  box(g, 4, 2, 3, 0xf5deb3, 0, 7, 16); box(g, 1.6, 0.6, 1.2, 0x2a1a10, 0, 8.2, 17, { ns: 1 });
  sideEyes(g, 9, 4, 18.5, 0.9);
  box(g, 3, 3, 3, 0x8b5a2b, 0, 6.5, 10.5); box(g, 3.4, 3.4, 1.4, 0x5a3a1a, 0, 6.5, 12.6);
  box(g, 9, 6, 16, 0xd2691e, 0, -8, 13); box(g, 9, 7, 6, 0xe07a2e, 0, -6, 23); box(g, 7, 4, 3, 0xf0a060, 0, -4, 26.5);
  return A(r, [0, 2, 21, 9, 9], [6.5, 18.5, 9], [0, 13, 10.4, 10.4], [0, 8, 10, 10, 10], [-5.5, 8, 8]);
}
function Santa() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 5, 0x222222, 0x111111, 3.5, 5); leg(r, 3, 0, 5, 0x222222, 0x111111, 3.5, 5);
  box(g, 14, 12, 12, 0xd62828, 0, 0, 11);
  box(g, 14.6, 12.6, 1.6, 0xffffff, 0, 0, 5.8);
  box(g, 14.4, 12.4, 2, 0x1d1d26, 0, 0, 9); box(g, 3, 0.5, 2.4, 0xffd23f, 0, 6.3, 9, { ns: 1 });
  box(g, 2.4, 0.5, 6, 0xffffff, 0, 6.2, 13.5, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 9, 0xd62828, k * 8.5, 0, 12); }
  box(g, 10, 10, 9, 0xf6c9a8, 0, 0, 21.5);
  box(g, 10.4, 3, 7, 0xffffff, 0, 4.5, 19.5); box(g, 6, 1, 1.6, 0xffffff, 0, 6.3, 21.8);
  box(g, 2, 1, 1.6, 0xe8967a, 0, 6.3, 23);
  frontEyes(g, 2.2, 5, 24, 0.75);
  hatBox(r, 11, 11, 2, 0xffffff, 0, 0, 27); hatBox(r, 9, 9, 5, 0xd62828, 0, 0, 30.5); hatBox(r, 5, 5, 4, 0xd62828, 1.5, -1.5, 35); hatBox(r, 3, 3, 3, 0xffffff, 3, -3, 37.5);
  return A(r, [0, 0, 26, 10, 10], [5, 24, 10], [0, 17, 14.4, 12.4], [0, 11, 14, 12, 12], [-6, 12, 11]);
}
function Ghost() {
  const r = rigged(), g = r.userData.rig, o = { m: { transparent: true, opacity: 0.9 } };
  box(g, 14, 13, 18, 0xf4f6ff, 0, 0, 14, o);
  [-5.25, -1.75, 1.75, 5.25].forEach((x, i) => box(g, 3.5, 13, i % 2 ? 2 : 3.5, 0xf4f6ff, x, 0, i % 2 ? 4 : 3.3, o));
  wing(r, g, 3, 4, 5, 0xf4f6ff, -8.2, 2, 14); wing(r, g, 3, 4, 5, 0xf4f6ff, 8.2, 2, 14);
  for (const k of [-1, 1]) { box(g, 3, 0.5, 4, 0x1d1d26, k * 3, 6.6, 17.5, { ns: 1 }); box(g, 2.4, 0.4, 1.2, 0xffb3c6, k * 4.6, 6.6, 14.2, { ns: 1 }); }
  box(g, 2.4, 0.5, 2.4, 0x1d1d26, 0, 6.6, 13, { ns: 1 });
  r.userData.float = true;
  return A(r, [0, 0, 23, 14, 13], [6.5, 17.5, 14], [0, 13, 14.4, 13.4], [0, 14, 14, 13, 18], [-6.5, 14, 11]);
}
function CarBuddy() {
  const r = rigged(), g = r.userData.rig;
  box(g, 14, 20, 7, 0x2b8ff0, 0, 0, 7);
  box(g, 12, 10, 6, 0x2b8ff0, 0, -2, 13.5);
  box(g, 12.4, 8, 4, 0x2e4057, 0, -2, 13.6, { ns: 1 }); box(g, 10, 0.5, 4, 0xbfe7ff, 0, 3.1, 13.5, { ns: 1 });
  for (const x of [-7, 7]) for (const y of [-6, 6]) { box(g, 3, 6, 6, 0x23252b, x, y, 3); box(g, 3.2, 2.6, 2.6, 0xc7ccd4, x, y, 3, { ns: 1 }); }
  for (const k of [-1, 1]) { box(g, 3, 0.5, 2.6, 0xfff3b0, k * 4, 10.1, 8.2, { m: { emissive: 0xffe680 }, ns: 1 }); box(g, 1.4, 0.6, 1.4, 0x1d1d26, k * 4, 10.3, 8, { ns: 1 }); box(g, 2.6, 0.5, 1.6, 0xff3b30, k * 4.5, -10.1, 8, { m: { emissive: 0x991111 }, ns: 1 }); }
  box(g, 6, 0.5, 1, 0x1d1d26, 0, 10.1, 5.5, { ns: 1 });
  return A(r, [0, -2, 16.5, 12, 10], [3.2, 14, 10], [0, 9, 14, 20], [0, 7, 14, 20, 7], [-4, 16.5, 10, 1]);
}
function Snowman() {
  const r = rigged(), g = r.userData.rig;
  box(g, 15, 15, 10, 0xffffff, 0, 0, 5); box(g, 12, 12, 8, 0xffffff, 0, 0, 14); box(g, 10, 10, 8, 0xffffff, 0, 0, 22);
  box(g, 1.6, 5, 1.6, 0xff8c1a, 0, 7.5, 22);
  for (const k of [-1, 1]) box(g, 1.6, 0.5, 1.6, 0x1d1d26, k * 2.2, 5.1, 23.6, { ns: 1 });
  for (const z of [16, 13]) box(g, 1.6, 0.5, 1.6, 0x1d1d26, 0, 6.1, z, { ns: 1 });
  for (const z of [7, 4]) box(g, 1.8, 0.5, 1.8, 0x1d1d26, 0, 7.6, z, { ns: 1 });
  for (const k of [-1, 1]) { const a = wing(r, g, 10, 1, 1, 0x6b4423, k * 10, 0, 15); a.rotation.y = k * 0.4; }
  box(g, 12.4, 12.4, 2, 0xd62828, 0, 0, 18.4); box(g, 3, 0.8, 6, 0xd62828, 3, 6.4, 15);
  hatBox(r, 12, 12, 1, 0x1d1d26, 0, 0, 26.5); hatBox(r, 8, 8, 7, 0x1d1d26, 0, 0, 30.5); hatBox(r, 8.4, 8.4, 1.6, 0xd62828, 0, 0, 28);
  return A(r, [0, 0, 26, 10, 10], [5, 23.6, 10], [0, 18.4, 12.6, 12.6], [0, 14, 12, 12, 8], [-6, 14, 10]);
}
function Leprechaun() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 5, 0x1e6b2e, 0x1d1d26, 3.5, 5); leg(r, 3, 0, 5, 0x1e6b2e, 0x1d1d26, 3.5, 5);
  box(g, 13, 11, 11, 0x2e8b3e, 0, 0, 10.5);
  box(g, 13.4, 11.4, 1.8, 0x1d1d26, 0, 0, 8); box(g, 2.6, 0.5, 2.2, 0xffd23f, 0, 5.8, 8, { ns: 1 });
  for (const k of [-1, 1]) wing(r, g, 3, 4, 8, 0x2e8b3e, k * 8, 0, 11);
  box(g, 10, 10, 9, 0xf6c9a8, 0, 0, 20.5);
  box(g, 10.4, 3, 6, 0xe8701a, 0, 4.5, 18.5); box(g, 6, 2, 3, 0xe8701a, 0, 5, 15);
  box(g, 2, 1, 1.6, 0xe8967a, 0, 5.5, 21.6);
  frontEyes(g, 2.2, 5, 22.8, 0.75);
  hatBox(r, 13, 13, 1, 0x1e6b2e, 0, 0, 25.5); hatBox(r, 9, 9, 7, 0x2e8b3e, 0, 0, 29.5); hatBox(r, 9.4, 9.4, 1.6, 0x1d1d26, 0, 0, 27); hatBox(r, 3, 0.5, 2, 0xffd23f, 0, 4.8, 27, { ns: 1 });
  return A(r, [0, 0, 25, 10, 10], [5, 22.8, 10], [0, 16, 13.4, 11.4], [0, 10.5, 13, 11, 11], [-5.5, 11, 10]);
}
function Turkey() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 6, 0xd9a441, 0xd9a441, 3, 4); leg(r, 3, 0, 6, 0xd9a441, 0xd9a441, 3, 4);
  box(g, 14, 15, 12, 0x6b4226, 0, -1, 12);
  box(g, 4, 4, 4, 0xc9d3dc, 0, 5, 19.5);
  box(g, 6, 6, 7, 0xc9d3dc, 0, 6, 23);
  box(g, 2.4, 3, 2, 0xffcc33, 0, 10, 23.5); box(g, 1.6, 1.6, 4, 0xd62828, 0, 9.6, 20.5);
  sideEyes(g, 6, 7.5, 24, 0.8);
  wing(r, g, 2, 10, 8, 0x5a3820, -8, -1, 12); wing(r, g, 2, 10, 8, 0x5a3820, 8, -1, 12);
  const fan = new THREE.Group(); fan.position.set(0, -9 * Z, 12 * Z); fan.rotation.x = -0.25; g.add(fan);
  for (let i = -3; i <= 3; i++) { const fg = new THREE.Group(); fg.rotation.y = i * 0.3; fan.add(fg); box(fg, 4, 1.5, 15, [0x8b4a1f, 0xd9822b, 0xf0c050][(i + 3) % 3], 0, 0, 7.5); box(fg, 4.2, 1.6, 2, 0xfff3d6, 0, 0, 14.5, { ns: 1 }); }
  return A(r, [0, 6, 26.5, 6, 6], [9, 24, 6], [5, 19.5, 5, 5], [-1, 12, 14, 15, 12], [-8.5, 12, 11]);
}
function Fox() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0x2a2a2a, 5, 4, 4, -5, 0x1d1d26);
  box(g, 12, 17, 9, 0xf07a1e, 0, -1, 9.5);
  box(g, 8, 0.5, 6, 0xffffff, 0, 7.6, 10, { ns: 1 });
  box(g, 10, 9, 9, 0xf07a1e, 0, 10, 16.5);
  box(g, 5, 4, 4, 0xffffff, 0, 16, 14); box(g, 2, 0.8, 1.6, 0x1d1d26, 0, 18.2, 15.2, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 3, 2, 5, 0xf07a1e, k * 3.2, 9, 23.5); box(g, 3.2, 2.2, 1.6, 0x2a2a2a, k * 3.2, 9, 25.5); }
  frontEyes(g, 2.6, 14.6, 18.2, 0.75);
  box(g, 5, 9, 5, 0xf07a1e, 0, -13, 13); box(g, 5.4, 4, 5.4, 0xffffff, 0, -18.5, 14);
  return A(r, [0, 10, 21, 10, 9], [14.5, 18.2, 10], [10, 13, 10.4, 9.4], [-1, 9.5, 12, 17, 9], [-2, 14, 10, 1]);
}
function Panda() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3.5, 0, 5, 0x1d1d26, 0x1d1d26, 3.6, 4.6); leg(r, 3.5, 0, 5, 0x1d1d26, 0x1d1d26, 3.6, 4.6);
  box(g, 15, 13, 12, 0xffffff, 0, 0, 11); box(g, 15.4, 13.4, 4, 0x1d1d26, 0, 0, 15);
  wing(r, g, 3, 4, 8, 0x1d1d26, -9, 1, 12); wing(r, g, 3, 4, 8, 0x1d1d26, 9, 1, 12);
  box(g, 13, 11, 11, 0xffffff, 0, 0, 22.5);
  for (const k of [-1, 1]) { box(g, 3.6, 0.5, 4, 0x1d1d26, k * 3, 5.6, 23, { ns: 1 }); box(g, 1.4, 0.6, 1.4, 0xffffff, k * 3, 5.8, 23.6, { ns: 1 }); box(g, 4, 3, 4, 0x1d1d26, k * 5.5, 0, 29.5); }
  box(g, 2.4, 0.6, 1.6, 0x1d1d26, 0, 5.7, 20.3, { ns: 1 });
  return A(r, [0, 0, 28, 13, 11], [5.6, 23, 13], [0, 17, 15.4, 13.4], [0, 11, 15, 13, 12], [-6.5, 11, 12]);
}
function Cat() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0xa7a7ae, 5, 4, 4, -4);
  box(g, 11, 15, 9, 0xb0b0b8, 0, -1, 9.5);
  for (const y of [-6, -2, 2]) box(g, 11.4, 1.6, 2, 0x7a7a82, 0, y, 13.6);
  box(g, 11, 9, 9, 0xb0b0b8, 0, 9, 16.5);
  for (const k of [-1, 1]) { box(g, 3, 2, 4, 0xb0b0b8, k * 3.5, 8, 23); box(g, 1.6, 0.4, 2.4, 0xf7a1b5, k * 3.5, 9.1, 22.8, { ns: 1 }); box(g, 4, 0.3, 0.3, 0xffffff, k * 5.5, 13.7, 15, { ns: 1 }); }
  frontEyes(g, 2.6, 13.5, 18, 0.8);
  box(g, 1.6, 0.6, 1.2, 0xf06292, 0, 13.8, 16, { ns: 1 });
  box(g, 2.4, 2.4, 12, 0xb0b0b8, 0, -9.5, 18);
  return A(r, [0, 9, 21, 11, 9], [13.5, 18, 11], [9, 12.5, 11.4, 9.4], [-1, 9.5, 11, 15, 9], [-2, 14, 9, 1]);
}
function Dog() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0xd9a066, 5, 4, 4, -4);
  box(g, 12, 15, 9, 0xe0aa6e, 0, -1, 9.5); box(g, 6, 6, 9.4, 0x8b5a2b, 2, -4, 9.6);
  box(g, 11, 10, 9, 0xe0aa6e, 0, 9, 16.5);
  box(g, 6, 3, 4, 0xf3d2a6, 0, 15.5, 15); box(g, 2.4, 1, 1.8, 0x1d1d26, 0, 17.2, 16.5, { ns: 1 });
  box(g, 2, 0.6, 2, 0xf06292, 0, 17.1, 13, { ns: 1 });
  for (const k of [-1, 1]) box(g, 2.5, 5, 7, 0x8b5a2b, k * 6.6, 9, 16);
  frontEyes(g, 2.6, 14, 18.5, 0.8);
  box(g, 11.4, 2, 1.6, 0xd62828, 0, 6, 12.5);
  const t = box(g, 2, 2, 7, 0xe0aa6e, 0, -9.5, 15.5); t.rotation.x = 0.4;
  return A(r, [0, 9, 21, 11, 10], [14, 18.5, 11], [9, 12.5, 11.4, 10.4], [-1, 9.5, 12, 15, 9], [-2, 14, 10, 1]);
}
function Owl() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -2.5, 1, 3, 0xf0a030, 0xf0a030, 3, 4); leg(r, 2.5, 1, 3, 0xf0a030, 0xf0a030, 3, 4);
  box(g, 14, 13, 16, 0x8b5a2b, 0, 0, 11);
  box(g, 10, 0.5, 7, 0xe8c79a, 0, 6.6, 7.5, { ns: 1 });
  box(g, 12, 0.6, 7, 0xf2dfc0, 0, 6.7, 15, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 4.4, 0.5, 4.4, 0xffd23f, k * 3, 7, 15.5, { ns: 1 }); box(g, 2.4, 0.6, 2.4, 0x1d1d26, k * 3, 7.2, 15.5, { ns: 1 }); box(g, 0.8, 0.7, 0.8, 0xffffff, k * 3 + 0.6, 7.3, 16.2, { ns: 1 }); box(g, 3, 2, 4, 0x6b4423, k * 5, 0, 21); }
  box(g, 2, 2, 3, 0xf0a030, 0, 7.5, 12.5);
  wing(r, g, 2, 9, 10, 0x6b4423, -8, 0, 11); wing(r, g, 2, 9, 10, 0x6b4423, 8, 0, 11);
  return A(r, [0, 0, 19, 14, 13], [7, 15.5, 13], [0, 10, 14.4, 13.4], [0, 11, 14, 13, 16], [-6.5, 11, 11]);
}
function Koala() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 4, 0x8a8f96, 0x6b7078, 3, 4); leg(r, 3, 0, 4, 0x8a8f96, 0x6b7078, 3, 4);
  box(g, 13, 12, 11, 0x9aa0a8, 0, 0, 9.5);
  box(g, 8, 0.5, 7, 0xd9dde2, 0, 6.1, 9.5, { ns: 1 });
  box(g, 12, 10, 10, 0x9aa0a8, 0, 0, 20);
  for (const k of [-1, 1]) { box(g, 5, 2.5, 5, 0x9aa0a8, k * 7.5, 0, 24); box(g, 3.4, 0.6, 3.4, 0xe8ebef, k * 7.5, 1.3, 24, { ns: 1 }); }
  box(g, 3.4, 1.2, 4, 0x2a2a2e, 0, 5.6, 19.5);
  frontEyes(g, 3, 5, 21.8, 0.7);
  wing(r, g, 2.5, 3, 7, 0x8a8f96, -7.7, 1, 10); wing(r, g, 2.5, 3, 7, 0x8a8f96, 7.7, 1, 10);
  return A(r, [0, 0, 25, 12, 10], [5, 21.8, 12], [0, 15, 13.4, 12.4], [0, 9.5, 13, 12, 11], [-6, 10, 10]);
}
function Unicorn() {
  const r = rigged(), g = r.userData.rig;
  legs4(r, 0xffffff, 7, 4, 4.5, -5, 0xd8c3ff);
  box(g, 12, 18, 10, 0xffffff, 0, -1, 12);
  box(g, 7, 6, 8, 0xffffff, 0, 7, 19);
  box(g, 8, 10, 8, 0xffffff, 0, 10, 24);
  box(g, 6, 3, 5, 0xf7e6ff, 0, 15.5, 22.5);
  const h = hatBox(r, 2, 2, 7, 0xffd23f, 0, 12.5, 30.5); h.rotation.x = 0.35;
  for (const k of [-1, 1]) box(g, 2, 1.6, 3.5, 0xffffff, k * 2.5, 8, 29.5);
  [0xff6b8a, 0xffb02e, 0xffe066, 0x6bd56b, 0x5aa7ff, 0xb08bff].forEach((c, i) => box(g, 3, 2.4, 2.6, c, 0, 4.2 + (i < 2 ? 3 : 0), 28.5 - i * 2.3));
  sideEyes(g, 8, 12, 25, 0.9);
  [0xff6b8a, 0xffe066, 0x5aa7ff].forEach((c, i) => box(g, 3, 3, 3, c, 0, -11, 15 - i * 3));
  return A(r, [0, 10, 28, 8, 10], [15, 25, 8], [7, 19, 7.4, 6.4], [-1, 12, 12, 18, 10], [-3, 17.5, 10, 1]);
}
function Dragon() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3.5, 0, 5, 0x3fa34d, 0x3fa34d, 4, 5); leg(r, 3.5, 0, 5, 0x3fa34d, 0x3fa34d, 4, 5);
  box(g, 14, 13, 12, 0x4fbf5d, 0, -1, 11);
  box(g, 9, 0.5, 9, 0xffe08a, 0, 5.6, 10.5, { ns: 1 });
  box(g, 11, 11, 9, 0x4fbf5d, 0, 2, 21.5);
  box(g, 8, 4, 5, 0x5fd06d, 0, 9.5, 20);
  for (const k of [-1, 1]) { box(g, 1.2, 0.5, 1, 0x1d5a26, k * 2, 11.6, 21.5, { ns: 1 }); box(g, 2, 2, 4, 0xfff3d6, k * 3, 0, 28); const w = wing(r, g, 10, 1, 8, 0x2e8b3e, k * 10, -4, 17); w.rotation.y = -k * 0.5; }
  sideEyes(g, 11, 5, 23.5);
  for (const z of [18, 14, 10]) box(g, 2, 2, 3, 0xffb02e, 0, -8.5, z);
  box(g, 4, 10, 4, 0x4fbf5d, 0, -12, 6); box(g, 2.4, 3, 3, 0xffb02e, 0, -17.5, 6);
  return A(r, [0, 2, 26, 11, 11], [7.5, 23.5, 11], [-1, 17, 14.4, 13.4], [-1, 11, 14, 13, 12], [-7.5, 12, 11]);
}
function Alien() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -2.5, 0, 5, 0x7ed957, 0x5cb83a, 3, 4); leg(r, 2.5, 0, 5, 0x7ed957, 0x5cb83a, 3, 4);
  box(g, 10, 9, 10, 0x6a5acd, 0, 0, 10); box(g, 4, 0.5, 4, 0xffd23f, 0, 4.6, 12, { ns: 1 });
  box(g, 15, 12, 11, 0x9ef06a, 0, 0, 21);
  for (const k of [-1, 1]) { const e = box(g, 5, 0.5, 4, 0x111111, k * 3.5, 6.1, 22, { ns: 1 }); e.rotation.y = k * 0.2; box(g, 1, 0.6, 1, 0xffffff, k * 3.5 + 0.8, 6.3, 23, { ns: 1 }); hatBox(r, 1, 1, 5, 0x7ed957, k * 3, 0, 29); hatBox(r, 2.4, 2.4, 2.4, 0xff5de0, k * 3, 0, 32.5, { m: { emissive: 0x8a1f7a } }); }
  box(g, 2, 0.5, 0.8, 0x2e7d32, 0, 6.1, 18, { ns: 1 });
  wing(r, g, 2, 3, 7, 0x7ed957, -6, 0, 10); wing(r, g, 2, 3, 7, 0x7ed957, 6, 0, 10);
  return A(r, [0, 0, 26.5, 15, 12], [6, 22, 15], [0, 15, 10.4, 9.4], [0, 10, 10, 9, 10], [-4.5, 10, 9]);
}
function Dino() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3.5, -1, 6, 0x2a9d8f, 0x2a9d8f, 4, 6); leg(r, 3.5, -1, 6, 0x2a9d8f, 0x2a9d8f, 4, 6);
  box(g, 13, 16, 12, 0x2ec4b6, 0, -2, 12);
  box(g, 9, 0.5, 8, 0x9ff0e4, 0, 6.1, 12, { ns: 1 });
  box(g, 11, 14, 9, 0x2ec4b6, 0, 8, 23);
  box(g, 9, 1, 1, 0xffffff, 0, 14.8, 19.5, { ns: 1 }); box(g, 10.4, 6, 1, 0x1f8f84, 0, 11, 19.2, { ns: 1 });
  sideEyes(g, 11, 10, 25);
  wing(r, g, 2, 4, 2, 0x2a9d8f, -5, 7, 14); wing(r, g, 2, 4, 2, 0x2a9d8f, 5, 7, 14);
  for (const y of [-7, -2, 3]) box(g, 2, 3, 3, 0xff9f1c, 0, y, 19.5);
  box(g, 6, 12, 6, 0x2ec4b6, 0, -15, 11); box(g, 4, 6, 4, 0x2ec4b6, 0, -22, 9);
  return A(r, [0, 8, 27.5, 11, 14], [15, 25, 11], [-2, 17.5, 13.4, 16.4], [-2, 12, 13, 16, 12], [-10, 13, 11]);
}

// id, default name, price, builder, colour used for the feathers when you get hit.
// Rename them in config.js (names section) — no need to touch this list.
const SKINS = [
  ['chicken', 'Chicken', 0, Chicken, 0xffffff], ['pig', 'Pig', 20, Pig, 0xf7aac6], ['gifty', 'Gift Box', 30, GiftBox, 0xe63946],
  ['duck', 'Baby Duck', 30, Duck, 0xffe14d], ['pigeon', 'Pigeon', 40, Pigeon, 0x9aa3ae], ['bunny', 'Bunny', 60, Bunny, 0xf4f0ea],
  ['penguin', 'Penguin', 80, Penguin, 0x263240], ['goat', 'Goat', 40, Goat, 0xf2ede4], ['sheep', 'Sheep', 40, Sheep, 0xffffff],
  ['cow', 'Cow', 50, Cow, 0xffffff], ['bull', 'Bull', 70, Bull, 0x5b3a29], ['robot', 'Robot', 120, Robot, 0xb8c4cf],
  ['llama', 'Llama', 70, Llama, 0xf3e7cf], ['capybara', 'Capybara', 90, Capybara, 0xa0703f], ['beaver', 'Beaver', 50, Beaver, 0x8b5a2b],
  ['frog', 'Frog', 40, Frog, 0x5cc45a], ['snail', 'Snail', 60, Snail, 0xd9822b], ['kangaroo', 'Kangaroo', 80, Kangaroo, 0xc48a52],
  ['crab', 'Crab', 60, Crab, 0xe85a35], ['monkey', 'Monkey', 60, Monkey, 0x7a4a2a], ['squirrel', 'Squirrel', 50, Squirrel, 0xd2691e],
  ['santa', 'Santa', 150, Santa, 0xd62828], ['ghost', 'Ghost', 100, Ghost, 0xf4f6ff], ['car', 'Car', 110, CarBuddy, 0x2b8ff0],
  ['snowman', 'Snowman', 100, Snowman, 0xffffff], ['leprechaun', 'Leprechaun', 120, Leprechaun, 0x2e8b3e], ['turkey', 'Turkey', 70, Turkey, 0x6b4226],
  ['fox', 'Fox', 60, Fox, 0xf07a1e], ['panda', 'Panda', 90, Panda, 0xffffff], ['cat', 'Cat', 50, Cat, 0xb0b0b8],
  ['dog', 'Dog', 50, Dog, 0xe0aa6e], ['owl', 'Owl', 70, Owl, 0x8b5a2b], ['koala', 'Koala', 80, Koala, 0x9aa0a8],
  ['unicorn', 'Unicorn', 150, Unicorn, 0xffffff], ['dragon', 'Dragon', 150, Dragon, 0x4fbf5d], ['alien', 'Alien', 130, Alien, 0x9ef06a],
  ['dino', 'Dino', 140, Dino, 0x2ec4b6],
].map(([id, name, cost, build, col]) => ({ id, name: (CFG.names && CFG.names[id]) || name, cost, build, col }));
const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

/* ================= gear (worn by whichever character is selected) ================= */
const sq = (w, d) => Math.min(w, d);
const GEAR = [
  ['tophat', 'Top Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 5, s + 5, 1, 0x1d1d26, x, y, t + 0.5); box(g, s - 1, s - 1, 9, 0x1d1d26, x, y, t + 5.5); box(g, s - 0.6, s - 0.6, 2, 0xd62828, x, y, t + 2.2); }],
  ['partyhat', 'Party Hat', 'head', 20, (g, [x, y, t, w, d]) => { const s = sq(w, d); [0.8, 0.62, 0.44, 0.26].forEach((k, i) => box(g, s * k, s * k, 3, i % 2 ? 0xffd23f : 0x8e5cf7, x, y, t + 1.5 + i * 3)); box(g, 2.6, 2.6, 2.6, 0xff5d7a, x, y, t + 13.2); }],
  ['crown', 'Crown', 'head', 80, (g, [x, y, t, w, d]) => { const s = sq(w, d) - 1, m = { m: { emissive: 0x5a4000 } }; box(g, s, s, 3, 0xffc81f, x, y, t + 1.5, m); for (const a of [-1, 0, 1]) for (const b of [-1, 1]) { box(g, 1.8, 1.8, 3, 0xffc81f, x + a * (s / 2 - 0.9), y + b * (s / 2 - 0.9), t + 4.5, m); box(g, 1.8, 1.8, 3, 0xffc81f, x + b * (s / 2 - 0.9), y + a * (s / 2 - 0.9), t + 4.5, m); } box(g, 2, 0.5, 2, 0xe63946, x, y + s / 2 + 0.1, t + 1.6, { ns: 1 }); box(g, 1.6, 0.5, 1.6, 0x3a86ff, x - s / 3, y + s / 2 + 0.1, t + 1.6, { ns: 1 }); box(g, 1.6, 0.5, 1.6, 0x3ccf6e, x + s / 3, y + s / 2 + 0.1, t + 1.6, { ns: 1 }); }],
  ['cowboy', 'Cowboy Hat', 'head', 50, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 8, s + 6, 1, 0x9c6b3c, x, y, t + 0.6); for (const k of [-1, 1]) { const e = box(g, 3, s + 6, 1, 0x9c6b3c, x + k * (s / 2 + 3.5), y, t + 1.6); e.rotation.y = k * 0.6; } box(g, s - 1, s - 2, 6, 0xb07a45, x, y, t + 4); box(g, s - 0.6, s - 1.6, 1.6, 0x4a2e20, x, y, t + 2); box(g, s - 1.2, 1, 1.4, 0x9c6b3c, x, y, t + 7.2); }],
  ['cap', 'Baseball Cap', 'head', 25, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 0.4, d + 0.4, 4, 0x3a86ff, x, y, t + 1.6); box(g, s * 0.8, 6, 1, 0x1d4fae, x, y + d / 2 + 2.6, t + 0.2); box(g, 1.6, 1.6, 1, 0xffffff, x, y, t + 4); box(g, 3, 0.4, 2, 0xffffff, x, y + d / 2 + 0.3, t + 2, { ns: 1 }); }],
  ['beanie', 'Winter Beanie', 'head', 25, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 1, d + 1, 5, 0xe63946, x, y, t + 1.8); box(g, s + 1.4, d + 1.4, 1.8, 0xffffff, x, y, t - 0.2); box(g, s + 1.2, d + 1.2, 1, 0xffffff, x, y, t + 2.5); box(g, 3.4, 3.4, 3.4, 0xffffff, x, y, t + 5.6); }],
  ['viking', 'Viking Helmet', 'head', 60, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 1, d + 1, 3.5, 0x9ea7b0, x, y, t + 1); box(g, s - 2, d - 2, 2, 0xb7c0c7, x, y, t + 3.5); box(g, s + 1.4, d + 1.4, 1.2, 0xc8963e, x, y, t - 0.4); for (const k of [-1, 1]) { const h = box(g, 2, 2, 6, 0xfff3d6, x + k * (s / 2 + 1.5), y, t + 4); h.rotation.y = k * 0.6; box(g, 1.4, 1.4, 2.4, 0xfff3d6, x + k * (s / 2 + 3.3), y, t + 7.4); } }],
  ['propeller', 'Propeller Cap', 'head', 45, (g, [x, y, t, w, d], r) => { const s = sq(w, d); [0xe63946, 0xffd23f, 0x3a86ff, 0x3ccf6e].forEach((c, i) => box(g, (s + 0.4) / 2, (d + 0.4) / 2, 3, c, x + (i % 2 ? 1 : -1) * (s + 0.4) / 4, y + (i < 2 ? 1 : -1) * (d + 0.4) / 4, t + 1.3)); box(g, 1, 1, 3, 0x777777, x, y, t + 4.2); const p = new THREE.Group(); p.position.set(x * Z, y * Z, (t + 5.8) * Z); g.add(p); box(p, 12, 1.6, 0.6, 0xff5d7a, 0, 0, 0); box(p, 1.6, 12, 0.6, 0xff5d7a, 0, 0, 0); r.userData.spin.push(p); }],
  ['bow', 'Hair Bow', 'head', 20, (g, [x, y, t, w]) => { const bx = x + w / 2 - 2.2; for (const k of [-1, 1]) { const l = box(g, 4, 2, 3.4, 0xff5d9e, bx + k * 2.6, y, t + 1.6); l.rotation.y = k * 0.35; } box(g, 1.8, 2.2, 1.8, 0xe0357a, bx, y, t + 1.6); }],
  ['sunglasses', 'Sunglasses', 'face', 30, (g, [yf, z, w]) => { const c = 0x1d1d26; for (const k of [-1, 1]) { box(g, w * 0.38, 0.7, 3, c, k * w * 0.23, yf + 0.5, z, { ns: 1 }); box(g, 1, 0.8, 0.8, 0xffffff, k * w * 0.23 - w * 0.08, yf + 0.9, z + 0.7, { ns: 1 }); box(g, 0.6, 6, 0.8, c, k * (w / 2 + 0.4), yf - 2.5, z + 1.1, { ns: 1 }); } box(g, w + 0.8, 0.8, 0.8, c, 0, yf + 0.5, z + 1.2, { ns: 1 }); }],
  ['nerd', 'Nerd Glasses', 'face', 25, (g, [yf, z, w]) => { for (const k of [-1, 1]) { box(g, w * 0.36, 0.5, 3.4, 0x2b2b2b, k * w * 0.24, yf + 0.4, z, { ns: 1 }); box(g, w * 0.26, 0.6, 2.4, 0xd8f0ff, k * w * 0.24, yf + 0.5, z, { ns: 1, m: { transparent: true, opacity: 0.75 } }); box(g, 0.6, 6, 0.8, 0x2b2b2b, k * (w / 2 + 0.4), yf - 2.5, z + 1, { ns: 1 }); } box(g, w * 0.14, 0.6, 0.8, 0x2b2b2b, 0, yf + 0.4, z + 0.6, { ns: 1 }); }],
  ['hearts', 'Heart Glasses', 'face', 35, (g, [yf, z, w]) => { for (const k of [-1, 1]) { const cx = k * w * 0.24; box(g, w * 0.34, 0.6, 2, 0xff3d7f, cx, yf + 0.4, z - 0.4, { ns: 1 }); for (const j of [-1, 1]) box(g, w * 0.15, 0.6, 1.8, 0xff3d7f, cx + j * w * 0.09, yf + 0.4, z + 1.2, { ns: 1 }); box(g, w * 0.12, 0.6, 1, 0xff3d7f, cx, yf + 0.4, z - 1.8, { ns: 1 }); box(g, 0.6, 6, 0.8, 0xff3d7f, k * (w / 2 + 0.4), yf - 2.5, z + 0.6, { ns: 1 }); } }],
  ['mustache', 'Mustache', 'face', 20, (g, [yf, z, w]) => { const c = 0x4a2e20; box(g, w * 0.45, 0.8, 1.6, c, 0, yf + 0.6, z - 3.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 1.6, 0.8, 2.4, c, k * w * 0.27, yf + 0.6, z - 2.8, { ns: 1 }); }],
  ['bowtie', 'Bow Tie', 'neck', 20, (g, [y, z, w, d]) => { const f = y + d / 2 + 0.4; box(g, 1.8, 1, 1.8, 0xb5172f, 0, f, z, { ns: 1 }); for (const k of [-1, 1]) box(g, 2.8, 0.9, 2.6, 0xe63946, k * 2.2, f, z, { ns: 1 }); }],
  ['scarf', 'Cozy Scarf', 'neck', 30, (g, [y, z, w, d]) => { box(g, w + 1, d + 1, 2.6, 0x3a86ff, 0, y, z); for (const k of [-1, 0, 1]) box(g, 1.2, d + 1.2, 2.8, 0xffffff, k * w / 3, y, z, { ns: 1 }); box(g, 3, 1, 7, 0x3a86ff, w / 4, y + d / 2 + 0.6, z - 3.5); box(g, 3.2, 1.2, 1, 0xffffff, w / 4, y + d / 2 + 0.6, z - 5); }],
  ['tux', 'Tuxedo', 'body', 70, (g, [y, z, w, d, h]) => { box(g, w + 0.6, d + 0.6, h * 0.82, 0x1d1d26, 0, y, z - h * 0.09); box(g, w * 0.34, 0.5, h * 0.62, 0xffffff, 0, y + d / 2 + 0.5, z, { ns: 1 }); for (const zz of [-0.15, 0.05]) box(g, 0.9, 0.6, 0.9, 0x1d1d26, 0, y + d / 2 + 0.8, z + zz * h, { ns: 1 }); for (const k of [-1, 1]) box(g, 1.6, 0.7, 1.4, 0x1d1d26, k * 1.3, y + d / 2 + 0.8, z + h * 0.27, { ns: 1 }); box(g, w * 0.6, 1, h * 0.45, 0x1d1d26, 0, y - d / 2 - 0.6, z - h * 0.4); }],
  ['backpack', 'Backpack', 'back', 35, (g, [y, z, w, top]) => { if (top) { box(g, w * 0.7, 8, 4, 0xff6b35, 0, y, z + 2); box(g, w * 0.5, 4, 1, 0xffb02e, 0, y, z + 4.4); box(g, w * 0.72, 1.4, 4.2, 0x8a3a1a, 0, y + 2, z + 2); } else { box(g, w * 0.7, 4, 9, 0xff6b35, 0, y - 2, z); box(g, w * 0.5, 1, 4, 0xffb02e, 0, y - 4.4, z - 1.5); box(g, w * 0.72, 4.2, 1.6, 0x8a3a1a, 0, y - 2, z + 3.6); } }],
  ['cape', 'Hero Cape', 'back', 45, (g, [y, z, w, top]) => { if (top) { box(g, w + 1, 12, 0.8, 0xd62828, 0, y, z + 0.4); for (const k of [-1, 1]) box(g, 0.8, 12, 6, 0xd62828, k * (w / 2 + 0.9), y, z - 2.6); } else { const c = box(g, w + 1, 0.8, 13, 0xd62828, 0, y - 0.8, z - 0.5); c.rotation.x = -0.12; box(g, w + 1.4, 1.6, 1.6, 0xffd23f, 0, y - 0.4, z + 6); } }],
  ['jetpack', 'Jetpack', 'back', 90, (g, [y, z, w, top], r) => { for (const k of [-1, 1]) { if (top) { box(g, 3.5, 9, 3.5, 0xb0bec5, k * 2.2, y, z + 2); box(g, 3.7, 1.2, 3.7, 0xe63946, k * 2.2, y + 3, z + 2); const f = box(g, 2.4, 3, 2.4, 0xffa21f, k * 2.2, y - 6, z + 2, { m: { emissive: 0xff6a00 }, ns: 1 }); r.userData.flame.push(f); } else { box(g, 3.5, 3.5, 9, 0xb0bec5, k * 2.2, y - 2.2, z + 1); box(g, 3.7, 3.7, 1.2, 0xe63946, k * 2.2, y - 2.2, z + 4); const f = box(g, 2.4, 2.4, 3, 0xffa21f, k * 2.2, y - 2.2, z - 5, { m: { emissive: 0xff6a00 }, ns: 1 }); r.userData.flame.push(f); } } }],
  ['wings', 'Angel Wings', 'back', 75, (g, [y, z, w, top]) => { for (const k of [-1, 1]) { const a = box(g, 9, 1, 6, 0xffffff, k * 5.5, top ? y : y - 1, top ? z + 3 : z + 3); a.rotation.y = -k * 0.45; const b = box(g, 6, 1.1, 4, 0xeef4ff, k * 9.5, top ? y : y - 1, top ? z + 6 : z + 6); b.rotation.y = -k * 0.6; } }],
].map(([id, name, slot, cost, make]) => ({ id, name: (CFG.names && CFG.names[id]) || name, slot, cost, make }));
const gearById = id => GEAR.find(x => x.id === id);
const SLOT_NAMES = { head: 'Hat', face: 'Face', neck: 'Neck', body: 'Outfit', back: 'Back' };

// Build the chosen character wearing the equipped gear (or a specific gear list for previews)
function buildCharacter(skinId, gearIds) {
  const r = skinById(skinId).build(), A = r.userData.A, g = r.userData.rig;
  const ids = gearIds || Object.values(save.gear).filter(Boolean);
  for (const id of ids) {
    const it = gearById(id); if (!it) continue;
    const a = { head: A.h, face: A.f, neck: A.n, body: A.b, back: A.k }[it.slot];
    if (it.slot === 'head') r.userData.hat.forEach(m => { m.visible = false; });
    it.make(g, a, r);
  }
  return r;
}


/* ================= world pieces ================= */
function Tree(kind) {
  const t = new THREE.Group();
  const greens = [[0x4fae35, 0x62c443, 0x79d655], [0x3f9e3a, 0x55b84a, 0x6fcf5d], [0x5aa834, 0x6fc046, 0x8ad55c]][Math.floor(rand() * 3)];
  if (kind === 2) { // round bush
    box(t, 22, 20, 10, greens[0], 0, 0, 5); box(t, 15, 14, 6, greens[1], 0, 0, 12);
    if (rand() < 0.5) for (let i = 0; i < 3; i++) box(t, 2, 2, 2, [0xff5d7a, 0xffd23f, 0xffffff][i], (rand() - 0.5) * 16, -9.2, 4 + rand() * 6, { ns: 1 });
    return t;
  }
  const tall = kind === 1;
  box(t, 7, 7, tall ? 12 : 8, 0x7a4b2a, 0, 0, tall ? 6 : 4);
  let z = tall ? 12 : 8;
  const tiers = tall ? [[26, 16], [21, 13], [14, 10], [7, 6]] : [[26, 14], [18, 10], [10, 6]];
  tiers.forEach(([s, h], i) => { box(t, s, s, h, greens[i % 3], 0, 0, z + h / 2); z += h; });
  t.rotation.z = (Math.floor(rand() * 4)) * PI / 2;
  return t;
}
function Rock() {
  const r = new THREE.Group();
  box(r, 16, 13, 8, 0x98a1a8, 0, 0, 4); box(r, 10, 9, 5, 0xb7c0c7, 2, 1, 10);
  return r;
}
function Coin() {
  const c = new THREE.Group(), inner = new THREE.Group();
  const a = new THREE.Mesh(cyl(6.5, 2, 18), mat(0xffc81f, { emissive: 0x6a4a00 })); a.rotation.x = PI / 2; a.castShadow = true;
  const b = new THREE.Mesh(cyl(4.2, 2.6, 18), mat(0xfff08a, { emissive: 0x6a5a10 })); b.rotation.x = PI / 2;
  inner.add(a, b); inner.rotation.z = PI / 2; c.add(inner); c.userData.inner = inner;
  return c;
}
function Car() {
  const c = new THREE.Group();
  const col = [0xef476f, 0xffc233, 0x06d6a0, 0x2b8ff0, 0xf78c6b, 0x9b5de5, 0xf5f5f5][Math.floor(rand() * 7)];
  box(c, 50, 26, 9, col, 0, 0, 9);
  box(c, 52, 27, 2, 0x4a4f5a, 0, 0, 5);
  box(c, 27, 23, 6, 0x2e4057, -4, 0, 16.5);
  box(c, 25, 22, 3, col, -4, 0, 21);
  box(c, 2, 20, 4, 0xbfe7ff, 9.6, 0, 16.5, { ns: 1 });
  for (const [x, y] of [[15, 12], [-15, 12], [15, -12], [-15, -12]]) { box(c, 9, 4, 9, 0x23252b, x, y, 4.5); box(c, 4, 4.4, 4, 0xc7ccd4, x, y, 4.5, { ns: 1 }); }
  for (const k of [-1, 1]) { box(c, 1, 5, 3, 0xfff3b0, 25.3, k * 8, 10, { m: { emissive: 0xffe680 }, ns: 1 }); box(c, 1, 5, 3, 0xff3b30, -25.3, k * 8, 10, { m: { emissive: 0x991111 }, ns: 1 }); }
  c.userData.len = 52 * Z;
  return c;
}
function Truck() {
  const t = new THREE.Group();
  const col = [0xef476f, 0x2b8ff0, 0xffa62b, 0x06d6a0][Math.floor(rand() * 4)];
  const box2 = [0xf4f1e8, 0xd9e2ec, 0xfff3d6][Math.floor(rand() * 3)];
  box(t, 92, 20, 4, 0x3a3d44, 0, 0, 6);
  box(t, 20, 26, 20, col, 34, 0, 16);
  box(t, 1, 22, 8, 0xbfe7ff, 44.2, 0, 20, { ns: 1 });
  box(t, 10, 26.4, 7, 0x2e4057, 35, 0, 20, { ns: 1 });
  box(t, 62, 28, 26, box2, -10, 0, 21);
  box(t, 62.4, 28.4, 3, col, -10, 0, 12);
  for (const x of [34, -4, -30]) for (const y of [-12, 12]) { box(t, 10, 4, 10, 0x23252b, x, y, 5); box(t, 4, 4.4, 4, 0xc7ccd4, x, y, 5, { ns: 1 }); }
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xfff3b0, 44.3, k * 9, 10, { m: { emissive: 0xffe680 }, ns: 1 });
  t.userData.len = 92 * Z;
  return t;
}
function Train() {
  const t = new THREE.Group();
  const [a, b] = [[0xe63946, 0xffd23f], [0x2b6fe0, 0xffffff], [0x1b9e5a, 0xffd23f], [0x5b3cc4, 0xff9f1c]][Math.floor(rand() * 4)];
  // locomotive (front points +x)
  box(t, 48, 26, 4, 0x2d2f36, 0, 0, 6);
  box(t, 34, 24, 18, a, 6, 0, 17);
  box(t, 34.4, 24.4, 3, b, 6, 0, 13);
  box(t, 16, 28, 26, a, -14, 0, 21);
  box(t, 16.4, 22, 7, 0x2e4057, -14, 0, 26, { ns: 1 });
  box(t, 18, 30, 3, 0x2d2f36, -14, 0, 35.5);
  box(t, 6, 6, 10, 0x2d2f36, 16, 0, 30); box(t, 8, 8, 2, 0x2d2f36, 16, 0, 35.5);
  box(t, 4, 22, 8, b, 25, 0, 10);
  box(t, 1, 6, 6, 0xfff3b0, 23.3, 0, 22, { m: { emissive: 0xffe680 }, ns: 1 });
  for (const x of [-16, -5, 6, 17]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, x, y, 5);
  // carriages
  const n = 3 + Math.floor(rand() * 2);
  const colors = [0xffffff, 0xf4e3c1, a, 0xd9e2ec];
  let cx = -24 - 4;
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length], mid = cx - 20;
    box(t, 4, 4, 3, 0x2d2f36, cx + 1, 0, 8);
    box(t, 40, 26, 4, 0x2d2f36, mid, 0, 6);
    box(t, 38, 26, 20, c, mid, 0, 18);
    box(t, 40, 28, 3, 0x6b7280, mid, 0, 29.5);
    box(t, 38.4, 26.4, 2.5, b === 0xffffff ? a : b, mid, 0, 11);
    for (const k of [-12, 0, 12]) box(t, 8, 26.6, 7, 0x2e4057, mid + k, 0, 20.5, { ns: 1 });
    for (const x of [-13, 13]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, mid + x, y, 5);
    cx -= 44;
  }
  t.userData.front = 27 * Z; t.userData.back = (cx + 2) * Z;
  return t;
}
function LilyPad() {
  const p = new THREE.Group();
  const d = new THREE.Mesh(cyl(17, 1.5, 16), mat(0x58b84a)); d.rotation.x = PI / 2; d.position.z = 0.75 * Z; d.receiveShadow = true; p.add(d);
  const d2 = new THREE.Mesh(cyl(12, 1.7, 14), mat(0x67c757)); d2.rotation.x = PI / 2; d2.position.z = 0.8 * Z; d2.receiveShadow = true; p.add(d2);
  const n = box(p, 9, 9, 2, 0x3c8f33, 12, 0, 0.8, { ns: 1 }); n.rotation.z = PI / 4;
  if (rand() < 0.35) { box(p, 4, 4, 2.5, 0xff8fb3, -6, -5, 2.5); box(p, 1.8, 1.8, 1.2, 0xffe066, -6, -5, 4, { ns: 1 }); }
  p.userData.phase = rand() * 6;
  return p;
}
function Eagle() {
  const e = new THREE.Group();
  box(e, 16, 26, 10, 0x5a4030, 0, 0, 0);
  box(e, 10, 10, 10, 0xf7f3ea, 0, 16, 3);
  box(e, 4, 6, 4, 0xffb020, 0, 23, 1);
  for (const k of [-1, 1]) box(e, 0.5, 2, 2, 0x111111, k * 5.2, 18, 5, { ns: 1 });
  const wl = new THREE.Group(), wr = new THREE.Group();
  box(wl, 40, 14, 2, 0x4a3424, -20, 0, 0); box(wl, 14, 10, 2, 0x2f2118, -44, -2, 0);
  box(wr, 40, 14, 2, 0x4a3424, 20, 0, 0); box(wr, 14, 10, 2, 0x2f2118, 44, -2, 0);
  wl.position.x = -8 * Z; wr.position.x = 8 * Z; e.add(wl, wr); e.userData.w = [wl, wr];
  box(e, 12, 12, 2, 0xf7f3ea, 0, -17, 1);
  for (const k of [-1, 1]) box(e, 3, 3, 6, 0xffb020, k * 4, 2, -7);
  e.visible = false;
  return e;
}

/* water texture shared by every river lane */
const waterCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#46baf0'); g.addColorStop(0.5, '#36a8e4'); g.addColorStop(1, '#2b93d4');
  x.fillStyle = g; x.fillRect(0, 0, 256, 64);
  const streak = (col, n, lw) => {
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = rand() * 256, py = 6 + rand() * 52, w = 12 + rand() * 26;
      for (const o of [0, -256, 256]) { x.beginPath(); x.moveTo(px + o, py); x.quadraticCurveTo(px + o + w / 2, py - 3, px + o + w, py); x.stroke(); }
    }
  };
  streak('rgba(20,90,160,.28)', 12, 3); streak('rgba(255,255,255,.55)', 14, 2); streak('rgba(255,255,255,.9)', 5, 1.5);
  return c;
})();

/* ================= lanes ================= */
let lanes = [], deco = [], maxLane = 0;
function pickType(i) {
  if (i < 3) return 'grass';
  const d = Math.min(i / 120, 1), p = lanes[i - 1] && lanes[i - 1].type, p2 = lanes[i - 2] && lanes[i - 2].type;
  if (p === 'road' && p2 !== 'road' && rand() < 0.45) return 'road';
  const w = [['grass', 30 - 10 * d], ['road', 33 + 6 * d], ['rail', i > 6 ? 12 : 0], ['river', i > 4 ? 14 : 0]];
  let s = w.reduce((a, b) => a + b[1], 0) * rand(), t = 'grass';
  for (const [k, v] of w) { if ((s -= v) < 0) { t = k; break; } }
  if (t === 'river' && p === 'river') t = 'grass';
  if (t === 'rail' && p === 'rail' && rand() < 0.6) t = 'grass';
  return t;
}
function ground(L, cMid, cSide, depth = 14) {
  const top = L.top;
  const m = new THREE.Mesh(geo(HALF_U * 2, U, depth), mat(cMid)); m.position.z = (top - depth / 2) * Z; m.receiveShadow = true; L.g.add(m);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(geo(820, U, depth), mat(cSide)); sd.position.set(s * (HALF_U + 410) * Z, 0, (top - depth / 2) * Z); sd.receiveShadow = true; L.g.add(sd); }
}
function addCoin(L, avoid) {
  if (rand() > 0.17) return;
  let c, n = 0;
  do { c = mode === 'arcade' ? MID + Math.floor(rand() * 7) - 3 : 1 + Math.floor(rand() * (COLS - 2)); n++; } while ((L.occ.has(c) || c === avoid) && n < 20);
  if (L.occ.has(c)) return;
  const coin = Coin(); coin.position.set(colX(c), 0, (L.top + 10) * Z); L.g.add(coin); L.coins.set(c, coin);
}
function makeLane(i) {
  const type = i < 0 ? 'grass' : pickType(i);
  const L = { i, type, top: TOP[type], g: new THREE.Group(), occ: new Set(), coins: new Map(), items: [], on: true };
  L.g.position.y = i * LW;
  const d = Math.min(Math.max(i, 0) / 120, 1);
  if (type === 'grass') {
    ground(L, i & 1 ? 0xa8e35f : 0x9cda55, i & 1 ? 0x8bc94a : 0x82c044);
    let n, allowed = c => true;
    if (i < 0) n = 6 + Math.floor(rand() * 5);
    else if (i === 0) { n = 3; allowed = c => c < 5 || c > 11; }
    else if (i < 3) { n = Math.floor(rand() * 3); allowed = c => c !== MID; }
    else n = mode === 'arcade' ? 1 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * (3 + 2 * d));
    for (let k = 0, tries = 0; k < n && tries < 60; tries++) {
      const c = Math.floor(rand() * COLS);
      if (L.occ.has(c) || !allowed(c)) continue;
      L.occ.add(c); k++;
      const r = rand(), o = r < 0.15 ? Rock() : Tree(r < 0.45 ? 1 : r < 0.62 ? 2 : 0);
      o.position.set(colX(c), 0, L.top * Z); L.g.add(o);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) if (rand() < 0.75) { const t = Tree(rand() < 0.5 ? 1 : 0); t.position.set(s * (HALF_U + 21 + 42 * k) * Z, (rand() - 0.5) * 8, L.top * Z); L.g.add(t); }
    if (save.fancy) for (let k = 0; k < 4; k++) { const fx = (rand() - 0.5) * HALF_U * 2, c = colOf(fx * Z); if (L.occ.has(c)) continue; box(L.g, 2, 2, 2.4, [0xff5d7a, 0xffd23f, 0xffffff, 0xb388ff][k], fx, (rand() - 0.5) * 30, L.top + 1.2, { ns: 1 }); }
    if (i >= 0) addCoin(L);
  } else if (type === 'road') {
    ground(L, 0x4b5060, 0x3d414f);
    if (lanes[i - 1] && lanes[i - 1].type === 'road') for (let x = -740; x <= 740; x += 56) box(L.g, 24, 1.6, 0.4, 0xf3f3f3, x, -U / 2, 0.2, { ns: 1, rs: 1 });
    else for (const s of [-1]) box(L.g, HALF_U * 2 + 1640, 1.4, 0.4, 0x6b7080, 0, s * (U / 2 - 1), 0.2, { ns: 1 });
    L.dir = rand() < 0.5 ? 1 : -1;
    const truck = rand() < 0.3, n = truck ? 2 : 2 + (rand() < 0.4 + 0.3 * d ? 1 : 0);
    L.speed = (truck ? 0.09 : 0.11 + rand() * 0.09) * (1 + 0.7 * d);
    const proto = truck ? Truck : Car, items = [];
    for (let k = 0; k < n; k++) { const v = proto(); if (L.dir < 0) v.rotation.z = PI; items.push(v); L.g.add(v); }
    L.wrap = (HALF_U + 160) * Z + items[0].userData.len / 2;
    const span = 2 * L.wrap / n, off = rand() * span;
    items.forEach((v, k) => { v.position.set(-L.wrap + off + k * span + (rand() - 0.5) * span * 0.35, 0, L.top * Z); });
    L.items = items; L.kind = truck ? 'truck' : 'car';
    addCoin(L);
  } else if (type === 'rail') {
    ground(L, 0x9b8b7b, 0x887a6b);
    for (let x = -620; x <= 620; x += 26) box(L.g, 5, 34, 1.2, 0x6d4c41, x, 0, L.top + 0.6, { ns: 1, rs: 1 });
    for (const y of [-9, 9]) box(L.g, HALF_U * 2 + 1640, 2, 2, 0xb8c4cc, 0, y, L.top + 2, { rs: 1 });
    L.lightMat = new THREE.MeshLambertMaterial({ color: 0x5a1010, emissive: 0x000000 });
    for (const c of [2, 8, 14]) {
      box(L.g, 2, 2, 22, 0x6b7a88, colX(c) / Z, 19, L.top + 11);
      box(L.g, 6, 4, 7, 0x2f3740, colX(c) / Z, 19, L.top + 24);
      box(L.g, 3.4, 1, 3.4, 0, colX(c) / Z, 16.7, L.top + 24, { mat: L.lightMat, ns: 1 });
    }
    L.dir = rand() < 0.5 ? 1 : -1;
    L.train = Train(); L.train.visible = false; if (L.dir < 0) L.train.rotation.z = PI;
    L.train.position.z = L.top * Z; L.g.add(L.train);
    L.next = gt + 1500 + rand() * 5000; L.warn = false; L.active = false;
    addCoin(L);
  } else { // river
    const tex = new THREE.CanvasTexture(waterCanvas);
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(12, 1);
    L.tex = tex; L.waterMat = new THREE.MeshLambertMaterial({ map: tex });
    const w = new THREE.Mesh(new THREE.PlaneGeometry((HALF_U * 2 + 1640) * Z, LW), L.waterMat);
    w.position.z = L.top * Z; w.receiveShadow = true; L.g.add(w); L.water = w;
    for (const y of [-1, 1]) box(L.g, HALF_U * 2 + 1640, 1.5, 0.3, 0xffffff, 0, y * (U / 2 - 1.2), L.top + 0.2, { ns: 1, m: { transparent: true, opacity: 0.6 } });
    L.dir = rand() < 0.5 ? 1 : -1;
    L.speed = (0.05 + rand() * 0.045) * (1 + 0.4 * d);
    const n = 3 + (rand() < 0.5 ? 1 : 0);
    L.wrap = (HALF_U + 90) * Z;
    const span = 2 * L.wrap / n, off = rand() * span;
    for (let k = 0; k < n; k++) { const p = LilyPad(); p.position.set(-L.wrap + off + k * span + (rand() - 0.5) * span * 0.3, 0, L.top * Z); L.g.add(p); L.items.push(p); }
  }
  scene.add(L.g);
  return L;
}
function dropLane(L) {
  if (!L.on) return;
  L.on = false; scene.remove(L.g);
  if (L.tex) { L.tex.dispose(); L.waterMat.dispose(); L.water.geometry.dispose(); }
  if (L.lightMat) L.lightMat.dispose();
}
function ensureLanes() {
  while (lanes.length <= maxLane + AHEAD) lanes.push(makeLane(lanes.length));
  for (const L of lanes) if (L.on && L.i < maxLane - BEHIND) dropLane(L);
  if (maxLane > BEHIND - 4) for (const L of deco) if (L.on && L.i < maxLane - BEHIND) dropLane(L);
}

/* ================= game state ================= */
let state = 'title', mode = 'classic', gt = 0, score = 0, runCoins = 0, newBest = false, laneEnter = 0, queued = null, death = null, bonusReady = false, warnShown = false;
const P = { lane: 0, col: MID, x: 0, y: 0, z: TOP.grass * Z, face: 0, faceT: 0, hop: null, pad: null, padOff: 0, landT: -1e9, mesh: null };
const eagle = Eagle(); scene.add(eagle);

function setCharacter() {
  if (P.mesh) scene.remove(P.mesh);
  P.mesh = buildCharacter(save.skin);
  scene.add(P.mesh);
}
function resetGame() {
  for (const L of lanes.concat(deco)) dropLane(L);
  lanes = []; deco = []; maxLane = 0; gt = 0;
  for (let i = -1; i >= -16; i--) deco.push(makeLane(i));
  ensureLanes();
  Object.assign(P, { lane: 0, col: MID, x: 0, y: 0, z: TOP.grass * Z, face: 0, faceT: 0, hop: null, pad: null, landT: -1e9 });
  setCharacter();
  score = 0; runCoins = 0; newBest = false; queued = null; death = null; laneEnter = 0; warnShown = false;
  eagle.visible = false;
  camT.x = 0; camT.y = LW * 1.2;
  $('score').textContent = '0';
  updateHUD();
  setDanger(false); $('trainBanner').classList.remove('on');
}
function startGame(m) {
  initAudio(); sfx('start');
  mode = m; resetGame();
  save.runs++; persist();
  state = 'play';
  $('title').hidden = true; $('hud').hidden = false; closeOv();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  startMusic();
  if (save.hints < 3 || mode === 'arcade') showHint();
  resize();
}

/* ================= movement ================= */
function laneAt(i) { return i < 0 ? deco[-i - 1] : lanes[i]; }
function findClear(li, from) { // arcade: auto step around trees
  const L = lanes[li]; if (!L || !L.occ.has(from)) return from;
  const cand = [];
  for (let o = 1; o < COLS; o++) for (const c of [from - o, from + o]) if (c >= 0 && c < COLS && !L.occ.has(c) && !cand.includes(c)) cand.push(c);
  const nx = lanes[li + 1];
  if (nx && nx.type === 'grass') { const ok = cand.find(c => [-1, 0, 1].some(d => c + d >= 0 && c + d < COLS && !nx.occ.has(c + d))); if (ok !== undefined) return ok; }
  return cand.length ? cand[0] : from;
}
const FACE = { up: 0, left: PI / 2, right: -PI / 2, down: PI };
function bump(dir) { P.faceT = FACE[dir]; sfx('bump'); P.landT = gt - 40; }
function tryMove(dir) {
  if (state !== 'play') return;
  if (P.hop) { queued = dir; return; }
  if (mode === 'arcade' && dir !== 'up') return; // arcade = forward only
  const cur = lanes[P.lane], onRiver = cur.type === 'river';
  let tl = P.lane, tx = P.x, tcol = null;
  if (dir === 'up' || dir === 'down') {
    tl += dir === 'up' ? 1 : -1;
    if (tl < 0 || tl < maxLane - 4) { bump(dir); return; }
    const L = lanes[tl];
    if (L.type !== 'river') {
      tcol = colOf(P.x);
      if (mode === 'arcade' && dir === 'up') tcol = findClear(tl, tcol);
      if (L.occ.has(tcol)) { bump(dir); return; }
      tx = colX(tcol);
    }
  } else {
    const s = dir === 'left' ? -1 : 1;
    if (onRiver) { tx = P.x + s * LW; if (Math.abs(tx) > HALF - LW * 0.3) { bump(dir); return; } }
    else { tcol = P.col + s; if (tcol < 0 || tcol >= COLS || cur.occ.has(tcol)) { bump(dir); return; } tx = colX(tcol); }
  }
  P.faceT = FACE[dir];
  P.hop = { t0: gt, fx: P.x, fy: P.y, fz: P.z, tx, ty: tl * LW, tz: lanes[tl].top * Z, fl: P.lane, tl, tcol, dir };
  P.pad = null;
  if (dir === 'up') { maxLane = Math.max(maxLane, tl); ensureLanes(); }
  sfx('hop'); vib(6);
  if (save.fancy) for (let i = 0; i < 3; i++) particle(P.x, P.y, P.z + 2, 0xe9edf2, 0.12, 0.08, 380, 0.6);
}
function land() {
  const h = P.hop; P.hop = null;
  P.lane = h.tl; P.x = h.tx; P.y = h.ty; P.z = h.tz; P.landT = gt;
  const L = lanes[P.lane];
  if (L.type === 'river') {
    let best = null, bd = 1e9;
    for (const p of L.items) { const dd = Math.abs(p.position.x - P.x); if (dd < bd) { bd = dd; best = p; } }
    if (!best || bd > 17 * Z + 12) { die('drown'); return; }
    P.pad = best; P.padOff = clamp(P.x - best.position.x, -7 * Z, 7 * Z); sfx('pad');
  } else { P.col = h.tcol; }
  if (h.dir === 'up' || h.dir === 'down') { laneEnter = gt; setDanger(false); warnShown = false; }
  if (P.lane > score) {
    score = P.lane;
    const el = $('score'); el.textContent = score; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    if (score > save.best[mode]) {
      if (!newBest && save.best[mode] > 0) { toast('New best!'); sfx('best'); }
      newBest = true; save.best[mode] = score;
    }
    if (score % 25 === 0) { save.coins += 5; runCoins += 5; toast('+5 coins'); sfx('gift'); updateHUD(); }
    $('best').textContent = 'Best ' + save.best[mode];
  }
  const coin = L.coins.get(P.col);
  if (coin && L.type !== 'river') {
    L.coins.delete(P.col);
    const wp = new THREE.Vector3(); coin.getWorldPosition(wp); L.g.remove(coin); coin.position.copy(wp); scene.add(coin);
    FX.push({ m: coin, vx: 0, vy: 0, vz: 0.55, g: 0.0016, t: 0, life: 420, spin: 1 });
    save.coins++; runCoins++; sfx('coin'); vib(12); updateHUD();
  }
  if (queued) { const q = queued; queued = null; tryMove(q); }
}

/* ================= death ================= */
const WHY = {
  car: ['SPLAT!', 'A car got you'], truck: ['SPLAT!', 'Flattened by a truck'], train: ['CHOO CHOO!', 'Hit by a train'],
  drown: ['SPLASH!', 'You fell in the river'], swept: ['WHOOSH!', 'The lily pad carried you away'], eagle: ['SNATCHED!', 'Too slow! The eagle got you'],
};
function die(kind, o = {}) {
  if (state !== 'play') return;
  state = 'dying'; death = Object.assign({ kind, t: 0 }, o);
  P.hop = null; queued = null; setDanger(false); $('trainBanner').classList.remove('on');
  stopMusic(); persist();
  const col = skinById(save.skin).col;
  if (kind === 'car' || kind === 'truck' || kind === 'train') {
    sfx('splat'); vib([40, 30, 100]);
    for (let i = 0; i < 16; i++) particle(P.x, P.y, P.z + 20, i % 3 ? col : 0xff5d7a, 0.35, 0.5, 900, 0.7);
    if (kind === 'train') { death.vx = o.dir * 1.2; death.vz = 0.9; sfx('horn'); }
  } else if (kind === 'drown' || kind === 'swept') {
    sfx('splash'); vib([30, 40, 30]);
    for (let i = 0; i < 18; i++) particle(P.x, P.y, P.z + 4, i % 2 ? 0xffffff : 0x8fd8ff, 0.25, 0.6, 800, 0.8);
  } else if (kind === 'eagle') {
    sfx('screech'); vib([80, 60, 80]);
    eagle.visible = true; death.sx = P.x + 260; death.sy = P.y + 760; death.sz = 520;
  }
}
function updateDeath(dt) {
  const d = death; if (!d) return;
  d.t += dt;
  const rig = P.mesh.userData.rig;
  if (d.kind === 'car' || d.kind === 'truck') {
    rig.scale.z = Math.max(0.12, 1 - d.t / 70); rig.scale.x = rig.scale.y = Math.min(1.4, 1 + d.t / 160);
    P.z = lanes[P.lane].top * Z + 0.5;
  } else if (d.kind === 'train') {
    P.x += d.vx * dt; P.z += d.vz * dt; d.vz -= 0.0018 * dt; P.mesh.rotation.x += 0.02 * dt; P.mesh.rotation.y += 0.013 * dt;
  } else if (d.kind === 'drown' || d.kind === 'swept') {
    P.z -= 0.07 * dt; P.mesh.visible = d.t < 450;
  } else if (d.kind === 'eagle') {
    const T1 = 950, ty = P.y, tz = P.z + 34;
    if (d.t < T1) {
      const k = d.t / T1, e = k * k;
      eagle.position.set(lerp(d.sx, P.x, e), lerp(d.sy, ty, e), lerp(d.sz, tz, e)); eagle.rotation.z = PI;
      if (!d.grab) d.gx = P.x;
    } else {
      const k = Math.min((d.t - T1) / 800, 1);
      eagle.rotation.z = lerp(PI, PI * 2, Math.min(k * 2, 1));
      eagle.position.set(d.gx - 120 * k, ty + 700 * k * k, tz + 600 * k * k);
      P.x = eagle.position.x; P.y = eagle.position.y; P.z = eagle.position.z - 36;
    }
    const f = Math.sin(gt / 55) * 0.55; eagle.userData.w[0].rotation.y = f; eagle.userData.w[1].rotation.y = -f;
  }
  if (!d.done && d.t > (d.kind === 'eagle' ? 1650 : 1050)) { d.done = true; eagle.visible = d.kind !== 'eagle' && eagle.visible; showOver(); }
}

/* ================= particles ================= */
const FX = [], PGEO = new THREE.BoxGeometry(3 * Z, 3 * Z, 3 * Z);
function particle(x, y, z, color, spd, up, life, size) {
  const m = new THREE.Mesh(PGEO, mat(color)); m.position.set(x, y, z); m.scale.setScalar(size * (0.6 + rand() * 0.6));
  scene.add(m); FX.push({ m, vx: (rand() - 0.5) * spd, vy: (rand() - 0.5) * spd, vz: up * (0.4 + rand() * 0.6), g: 0.0018, t: 0, life: life * (0.7 + rand() * 0.6) });
}
function updateFx(dt) {
  for (let i = FX.length - 1; i >= 0; i--) {
    const f = FX[i]; f.t += dt; f.vz -= f.g * dt;
    f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
    if (f.spin) { f.m.rotation.z += dt * 0.03; f.m.scale.setScalar(Math.max(0.01, 1 - f.t / f.life)); }
    else { f.m.rotation.x += dt * 0.012; f.m.rotation.y += dt * 0.008; }
    if (f.t > f.life) { scene.remove(f.m); FX.splice(i, 1); }
  }
}

/* ================= per-frame world update ================= */
function updateWorld(dt) {
  let banner = false;
  for (const L of lanes) {
    if (!L.on) continue;
    if (L.type === 'road') {
      for (const v of L.items) { v.position.x += L.dir * L.speed * dt; if (L.dir > 0 && v.position.x > L.wrap) v.position.x -= 2 * L.wrap; else if (L.dir < 0 && v.position.x < -L.wrap) v.position.x += 2 * L.wrap; }
    } else if (L.type === 'river') {
      for (const p of L.items) {
        p.position.x += L.dir * L.speed * dt;
        if (L.dir > 0 && p.position.x > L.wrap) p.position.x -= 2 * L.wrap; else if (L.dir < 0 && p.position.x < -L.wrap) p.position.x += 2 * L.wrap;
        p.position.z = L.top * Z + Math.sin(gt * 0.004 + p.userData.phase) * 0.7;
        p.rotation.z += 0.0004 * dt * L.dir;
      }
      L.tex.offset.x -= L.dir * L.speed * dt / ((HALF_U * 2 + 1640) * Z / 12);
      L.tex.offset.y = Math.sin(gt * 0.0015 + L.i) * 0.04;
    } else if (L.type === 'rail') {
      const near = Math.abs(L.i - P.lane) <= 3 && state === 'play';
      if (!L.warn && !L.active && gt > L.next) { L.warn = true; L.warnT = gt; L.bellT = 0; }
      if (L.warn) {
        const on = Math.floor((gt - L.warnT) / 180) % 2 === 0;
        L.lightMat.emissive.setHex(on ? 0xff2020 : 0x220000);
        if (near && gt - L.bellT > 360) { L.bellT = gt; sfx('bell'); }
        if (state === 'play' && (L.i === P.lane || L.i === P.lane + 1 || (P.hop && L.i === P.hop.tl))) banner = true;
        if (gt - L.warnT > WARN_MS) {
          L.warn = false; L.active = true; L.train.visible = true;
          const edge = (HALF_U + 430) * Z;
          L.train.position.x = L.dir > 0 ? -edge - L.train.userData.front : edge + L.train.userData.front;
          if (near) { sfx('horn'); vib(30); }
        }
      }
      if (L.active) {
        const edge = (HALF_U + 430) * Z, t = L.train;
        t.position.x += L.dir * 1.15 * dt;
        L.lightMat.emissive.setHex(Math.floor(gt / 180) % 2 ? 0xff2020 : 0x220000);
        if ((L.dir > 0 && t.position.x + t.userData.back > edge) || (L.dir < 0 && t.position.x - t.userData.back < -edge)) {
          L.active = false; t.visible = false; L.next = gt + 2500 + rand() * 5500; L.lightMat.emissive.setHex(0);
        }
      }
    }
    for (const c of L.coins.values()) { c.rotation.z += dt * 0.004; c.position.z = (L.top + 10) * Z + Math.sin(gt * 0.005 + L.i) * 2; }
  }
  $('trainBanner').classList.toggle('on', banner);
}

/* propellers spin, jetpack flames flicker, ghosts float */
function animExtras(ud, t) {
  for (const p of ud.spin) p.rotation.z = t * 0.02;
  for (const f of ud.flame) f.scale.set(1, 1, 0.7 + Math.abs(Math.sin(t * 0.03)) * 0.7);
  if (ud.float) ud.rig.position.z = (3 + Math.sin(t * 0.005) * 1.2) * Z;
}

/* ================= player update ================= */
function updatePlayer(dt) {
  if (!P.mesh) return;
  const rig = P.mesh.userData.rig, ud = P.mesh.userData;
  if (state === 'play') {
    if (P.hop) {
      const h = P.hop, t = Math.min((gt - h.t0) / HOP_MS, 1), s = Math.sin(t * PI);
      P.x = lerp(h.fx, h.tx, t); P.y = lerp(h.fy, h.ty, t); P.z = lerp(h.fz, h.tz, t) + s * JUMP;
      rig.scale.set(1 - 0.08 * s, 1 - 0.08 * s, 1 + 0.16 * s);
      for (const l of ud.legs) l.rotation.x = -0.7 * s;
      ud.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * 0.7 * s; });
      if (t >= 1) land();
    } else {
      const k = (gt - P.landT) / 130;
      const sq = k >= 0 && k < 1 ? Math.sin(k * PI) * 0.2 : 0;
      rig.scale.set(1 + sq * 0.4, 1 + sq * 0.4, 1 - sq);
      for (const l of ud.legs) l.rotation.x *= 0.7;
      ud.wings.forEach(w => { w.rotation.y *= 0.7; });
      if (P.pad) {
        const L = lanes[P.lane];
        P.x = P.pad.position.x + P.padOff; P.z = P.pad.position.z + 1.5 * Z;
        if (Math.abs(P.x) > HALF + LW * 0.4) die('swept');
        else P.col = colOf(P.x);
        if (!L) P.pad = null;
      }
    }
    // collisions: the lane the body is in right now
    const li = P.hop ? ((gt - P.hop.t0) / HOP_MS < 0.5 ? P.hop.fl : P.hop.tl) : P.lane;
    const L = laneAt(li);
    if (L && state === 'play') {
      const half = 7 * Z;
      if (L.type === 'road') for (const v of L.items) { if (Math.abs(v.position.x - P.x) < v.userData.len / 2 + half - 4) { die(L.kind); break; } }
      if (L.type === 'rail' && L.active) {
        const t = L.train, a = L.dir > 0 ? t.position.x + t.userData.back : t.position.x - t.userData.front, b = L.dir > 0 ? t.position.x + t.userData.front : t.position.x - t.userData.back;
        if (P.x + half > a && P.x - half < b) die('train', { dir: L.dir });
      }
    }
    // eagle timer
    if (state === 'play' && !P.hop) {
      const idle = gt - laneEnter;
      if (idle > EAGLE_MS - 2200 && !warnShown) { warnShown = true; setDanger(true); sfx('warn'); }
      if (idle > EAGLE_MS) die('eagle');
    }
  }
  if (state === 'dying') updateDeath(dt);
  // facing
  let df = P.faceT - P.face; while (df > PI) df -= 2 * PI; while (df < -PI) df += 2 * PI;
  P.face += df * Math.min(1, dt / 50);
  if (state !== 'dying' || death.kind !== 'train') P.mesh.rotation.z = P.face;
  if (state !== 'paused') animExtras(ud, gt);
  P.mesh.position.set(P.x, P.y, P.z);
}
function updateCamera(dt) {
  if (state === 'play' || state === 'paused') {
    const k = 1 - Math.exp(-dt / 110);
    camT.x += (clamp(P.x, -HALF + 260, HALF - 260) - camT.x) * k;
    camT.y += (P.y + LW * 1.1 - camT.y) * k;
  }
  camera.position.set(CAM_X0 + camT.x, CAM_Y0 + camT.y, CAM_D);
  sun.position.set(camT.x - 220, camT.y - 260, 520); sun.target.position.set(camT.x, camT.y, 0);
}

/* ================= title screen hero ================= */
const heroCv = $('hero');
let hero = null;
function initHero() {
  const r = new THREE.WebGLRenderer({ canvas: heroCv, antialias: true, alpha: true });
  r.setPixelRatio(R1 ? 1 : Math.min(devicePixelRatio || 1, 2));
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x9bb070, 0.7));
  const dl = new THREE.DirectionalLight(0xfff3dc, 0.6); dl.position.set(-120, -160, 300); s.add(dl);
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); c.rotation.copy(camera.rotation);
  c.position.set(CAM_X0 * 0.6, CAM_Y0 * 0.6, CAM_D * 0.6 + 30);
  const island = new THREE.Group();
  box(island, 60, 52, 6, 0xa8e35f, 0, 0, -3); box(island, 60, 52, 10, 0x9a6a3e, 0, 0, -11); box(island, 60, 52, 6, 0x7d5430, 0, 0, -19);
  const t = Tree(1); t.position.set(-23 * Z, 19 * Z, 0); t.scale.setScalar(0.6); island.add(t);
  const b = Tree(2); b.position.set(22 * Z, 18 * Z, 0); b.scale.setScalar(0.6); island.add(b);
  for (let i = 0; i < 5; i++) box(island, 2, 2, 2.4, [0xff5d7a, 0xffd23f, 0xffffff, 0xb388ff, 0xff9f1c][i], -24 + i * 11, -20 + (i % 2) * 6, 1.2, { ns: 1 });
  s.add(island);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(9 * Z, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  sh.position.z = 0.3; s.add(sh);
  const coins = [0, 1, 2].map(i => { const k = Coin(); s.add(k); return k; });
  hero = { r, s, c, ch: null, sh, coins, skin: null };
  heroSize();
}
function heroSize() {
  if (!hero) return;
  const w = heroCv.clientWidth || 200, h = heroCv.clientHeight || 200;
  hero.r.setSize(w, h, false);
  const half = 78, a = h / w;
  if (a > 1) Object.assign(hero.c, { left: -half, right: half, top: half * a, bottom: -half * a });
  else Object.assign(hero.c, { left: -half / a, right: half / a, top: half, bottom: -half });
  hero.c.updateProjectionMatrix();
}
function renderHero(now) {
  if (!hero) initHero();
  const key = save.skin + JSON.stringify(save.gear);
  if (hero.skin !== key) { if (hero.ch) hero.s.remove(hero.ch); hero.ch = buildCharacter(save.skin); hero.s.add(hero.ch); hero.skin = key; }
  const ch = hero.ch, ud = ch.userData, cyc = (now % 1100) / 1100;
  let z = 0, s = 0, sq = 0;
  if (cyc < 0.42) { s = Math.sin(cyc / 0.42 * PI); z = s * 26; }
  else if (cyc < 0.58) sq = Math.sin((cyc - 0.42) / 0.16 * PI) * 0.22;
  ch.position.z = z;
  ud.rig.scale.set(1 - 0.08 * s + sq * 0.4, 1 - 0.08 * s + sq * 0.4, 1 + 0.18 * s - sq);
  for (const l of ud.legs) l.rotation.x = -0.8 * s;
  ud.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * 0.9 * s; });
  animExtras(ud, now);
  ch.rotation.z = PI - 0.3 + Math.sin(now / 1700) * 0.6;
  hero.sh.scale.setScalar(1 - s * 0.35);
  hero.coins.forEach((k, i) => { const a = now / 1300 + i * 2.1; k.position.set(Math.cos(a) * 34, Math.sin(a) * 28, 34 + Math.sin(now / 300 + i) * 6); k.rotation.z = now / 250; k.scale.setScalar(0.6); });
  hero.r.render(hero.s, hero.c);
}

/* pictures of characters and gear for the shop (drawn once, then cached) */
const THUMBS = {};
function thumbRenderer() {
  const cv = document.createElement('canvas'); cv.width = cv.height = R1 ? 120 : 160;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x9bb070, 0.75));
  const dl = new THREE.DirectionalLight(0xfff3dc, 0.55); dl.position.set(-120, -160, 300); s.add(dl);
  const c = new THREE.OrthographicCamera(-44, 44, 44, -44, 0.1, 5000); c.rotation.copy(camera.rotation);
  c.position.set(CAM_X0 * 0.6, CAM_Y0 * 0.6 + 8, CAM_D * 0.6 + 34);
  return {
    shot(model, key, rot) { model.rotation.z = rot === undefined ? PI - 0.5 : rot; animExtras(model.userData, 400); s.add(model); r.render(s, c); THUMBS[key] = cv.toDataURL(); s.remove(model); },
    done() { r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); },
  };
}
function makeThumbs(list) {
  const todo = list.filter(([key]) => !THUMBS[key]);
  if (!todo.length) return;
  try { const t = thumbRenderer(); for (const [key, build, rot] of todo) t.shot(build(), key, rot); t.done(); } catch (e) {}
}

/* ================= UI ================= */
function buildName() {
  $('gameName').innerHTML = '';
  if (CFG.logo) { // your own logo picture (set it in config.js)
    const img = $('logo'); img.src = CFG.logo; img.hidden = false;
    img.onerror = () => { img.hidden = true; $('gameName').hidden = false; };
    if (!CFG.showNameWithLogo) $('gameName').hidden = true;
  }
  let i = 0;
  for (const word of CFG.name.split(/\s+/)) {
    const w = document.createElement('span'); w.className = 'w';
    for (const ch of word) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.style.setProperty('--i', i++); w.appendChild(s); }
    $('gameName').appendChild(w);
  }
}
function updateHUD() { $('coins').textContent = save.coins; $('best').textContent = 'Best ' + save.best[mode]; }
function refreshTitle() {
  $('tCoins').textContent = save.coins;
  $('bests').textContent = 'Best: Classic ' + save.best.classic + '  ·  Arcade ' + save.best.arcade;
  $('giftBadge').hidden = save.gift === today();
}
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
function setDanger(on) { $('danger').classList.toggle('on', on); }
function hintText() {
  if (R1) return mode === 'arcade' ? 'Scroll, swipe up or press the side button to hop' : 'Scroll or swipe up to hop · Swipe sideways to dodge';
  if (TOUCH) return mode === 'arcade' ? 'Tap or swipe up to hop' : 'Tap or swipe up to hop · Swipe left or right to dodge';
  return mode === 'arcade' ? 'Press ↑ or Space to hop' : 'Arrow keys or WASD to hop · Esc to pause';
}
function showHint() { const el = $('hint'); el.textContent = hintText(); el.classList.add('on'); save.hints++; clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3200); }

let activeOv = null, ovStack = [];
function openOv(id) {
  if (activeOv) ovStack.push(activeOv);
  if (activeOv) $(activeOv).classList.remove('on');
  activeOv = id; $(id).classList.add('on');
  const f = focusables()[0]; if (f && (R1 || !TOUCH)) f.focus({ preventScroll: true });
}
function closeOv() {
  if (activeOv) $(activeOv).classList.remove('on');
  activeOv = ovStack.pop() || null;
  if (activeOv) { $(activeOv).classList.add('on'); if (activeOv === 'charOv') renderChars(); if (activeOv === 'overOv') fillOver(); }
}
function closeAll() { for (const id of ovStack.concat(activeOv ? [activeOv] : [])) $(id).classList.remove('on'); ovStack = []; activeOv = null; }
function menuRoot() { return activeOv ? $(activeOv) : !$('title').hidden ? $('title') : null; }
function focusables() { const r = menuRoot(); return r ? [...r.querySelectorAll('button,.giftbox')].filter(b => !b.disabled && !b.hidden && b.offsetParent !== null) : []; }
function focusStep(d) {
  const f = focusables(); if (!f.length) return;
  let i = f.indexOf(document.activeElement); i = i < 0 ? 0 : (i + d + f.length) % f.length;
  f[i].focus({ preventScroll: true }); f[i].scrollIntoView({ block: 'nearest' }); sfx('ui');
}

function toggles(el) {
  const T = [['music', 'Music'], ['sfx', 'Sounds'], ['vib', 'Vibration'], ['fancy', 'Fancy graphics']];
  el.innerHTML = T.filter(([k]) => k !== 'vib' || navigator.vibrate).map(([k, n]) => `<button class="tog ${save[k] ? 'on' : ''}" data-k="${k}"><span>${n}</span><i></i></button>`).join('');
}
document.addEventListener('click', e => {
  const t = e.target.closest('.tog'); if (!t) return;
  const k = t.dataset.k; save[k] = !save[k]; t.classList.toggle('on', save[k]); persist(); initAudio(); sfx('ui');
  if (k === 'music') { if (save.music && (state === 'play' || state === 'title')) startMusic(); else stopMusic(); }
  if (k === 'fancy') { renderer.shadowMap.enabled = save.fancy; scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; }); }
});

function pause() { if (state !== 'play') return; state = 'paused'; stopMusic(); toggles($('pauseOv').querySelector('.toggles')); openOv('pauseOv'); }
function resume() { if (state !== 'paused') return; closeAll(); state = 'play'; startMusic(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
function goMenu() {
  closeAll(); stopMusic(); state = 'title';
  $('hud').hidden = true; $('title').hidden = false; setDanger(false); $('trainBanner').classList.remove('on');
  refreshTitle(); startMusic(); resize();
  if (R1 || !TOUCH) $('classicBtn').focus({ preventScroll: true });
}
function fillOver() {
  const [a, b] = WHY[death ? death.kind : 'car'];
  $('overTitle').textContent = a; $('overWhy').textContent = b;
  $('oScore').textContent = score; $('oBest').textContent = save.best[mode]; $('oCoins').textContent = '+' + runCoins;
  $('newBest').hidden = !newBest; $('bonusBtn').hidden = !bonusReady;
}
function showOver() {
  state = 'over'; persist();
  bonusReady = save.runs % 4 === 0;
  fillOver(); openOv('overOv');
  if (newBest) sfx('best');
}

/* characters + gear shop */
let shopTab = 'chars';
function lockedPrizes() { return SKINS.filter(s => !save.owned.includes(s.id)).map(s => ({ kind: 'char', it: s })).concat(GEAR.filter(g => !save.gearOwned.includes(g.id)).map(g => ({ kind: 'gear', it: g }))); }
function renderChars() {
  $('cCoins').textContent = save.coins;
  $('eggBtn').disabled = !lockedPrizes().length || save.coins < 100;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === shopTab));
  const focusId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
  const coinLbl = c => `<span style="display:flex;align-items:center;gap:5px"><i class="coin"></i>${c}</span>`;
  if (shopTab === 'chars') {
    $('gearPrev').hidden = true;
    makeThumbs(SKINS.map(s => [s.id, () => buildCharacter(s.id, [])]));
    $('charGrid').innerHTML = SKINS.map(s => {
      const own = save.owned.includes(s.id), sel = save.skin === s.id;
      return `<div class="char ${sel ? 'sel' : ''} ${own ? '' : 'locked'}"><img src="${THUMBS[s.id] || ''}" alt=""><b>${s.name}</b><button class="btn sm ${sel ? 'gray' : own ? 'green' : 'orange'}" data-id="${s.id}" ${(!own && save.coins < s.cost) || sel ? 'disabled' : ''}>${sel ? 'Selected' : own ? 'Select' : coinLbl(s.cost)}</button></div>`;
    }).join('');
  } else {
    const look = 'look:' + save.skin + JSON.stringify(save.gear);
    makeThumbs([[look, () => buildCharacter(save.skin)]].concat(GEAR.map(gr => ['g:' + save.skin + ':' + gr.id, () => buildCharacter(save.skin, [gr.id]), gr.slot === 'back' ? 0.6 : undefined])));
    $('gearPrev').hidden = false; $('gearPrevImg').src = THUMBS[look] || '';
    $('gearPrevTxt').textContent = skinById(save.skin).name + ' wears this in the game';
    $('charGrid').innerHTML = GEAR.map(gr => {
      const own = save.gearOwned.includes(gr.id), on = save.gear[gr.slot] === gr.id;
      return `<div class="char ${on ? 'sel' : ''} ${own ? '' : 'locked dim'}"><img src="${THUMBS['g:' + save.skin + ':' + gr.id] || ''}" alt=""><b>${gr.name}</b><small class="slot">${SLOT_NAMES[gr.slot]}</small><button class="btn sm ${on ? 'blue' : own ? 'green' : 'orange'}" data-gear="${gr.id}" data-id="g-${gr.id}" ${!own && save.coins < gr.cost ? 'disabled' : ''}>${on ? 'Take off' : own ? 'Wear' : coinLbl(gr.cost)}</button></div>`;
    }).join('');
  }
  if (focusId) { const b = $('charGrid').querySelector(`[data-id="${focusId}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); }
}
function afterLookChange() { persist(); renderChars(); refreshTitle(); updateHUD(); if (state === 'over' || state === 'title') setCharacter(); }
$('charGrid').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]'); if (!b) return;
  if (b.dataset.gear) {
    const gr = gearById(b.dataset.gear);
    if (!save.gearOwned.includes(gr.id)) { if (save.coins < gr.cost) return; save.coins -= gr.cost; save.gearOwned.push(gr.id); save.gear[gr.slot] = gr.id; sfx('gift'); vib(20); }
    else { save.gear[gr.slot] = save.gear[gr.slot] === gr.id ? null : gr.id; sfx('ui'); }
  } else {
    const s = skinById(b.dataset.id);
    if (!save.owned.includes(s.id)) { if (save.coins < s.cost) return; save.coins -= s.cost; save.owned.push(s.id); sfx('gift'); vib(20); }
    else sfx('ui');
    save.skin = s.id;
  }
  afterLookChange();
  const nb = $('charGrid').querySelector(`[data-id="${b.dataset.id}"]`); if (nb) nb.closest('.char').animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
});
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { shopTab = t.dataset.tab; sfx('ui'); renderChars(); $('charGrid').scrollTop = 0; });
function grantPrize(p) {
  if (p.kind === 'char') { save.owned.push(p.it.id); save.skin = p.it.id; }
  else { save.gearOwned.push(p.it.id); save.gear[p.it.slot] = p.it.id; }
}
$('eggBtn').onclick = () => {
  const L = lockedPrizes();
  if (!L.length || save.coins < 100) return;
  const p = L[Math.floor(rand() * L.length)];
  save.coins -= 100; grantPrize(p);
  sfx('gift'); vib([20, 40, 20]); toast('You got ' + p.it.name + '!');
  shopTab = p.kind === 'char' ? 'chars' : 'gear';
  afterLookChange();
};

/* gifts: coins, and sometimes a character or a piece of gear */
let giftAmount = 0, giftDaily = false, giftOpened = false, giftPrize = null;
function openGift(daily) {
  giftDaily = daily; giftOpened = false; giftPrize = null;
  giftAmount = daily ? 20 + Math.floor(rand() * 31) : 10 + Math.floor(rand() * 16);
  const L = lockedPrizes();
  if (L.length && rand() < (daily ? 0.25 : 0.4)) { const g = L.filter(p => p.kind === 'gear'), pool = g.length && rand() < 0.75 ? g : L; giftPrize = pool[Math.floor(rand() * pool.length)]; }
  $('giftTitle').textContent = daily ? 'Daily gift' : 'Free gift';
  $('giftBox').classList.remove('open'); $('giftAmt').innerHTML = ''; $('giftAmt').classList.remove('pop'); $('giftImg').hidden = true;
  $('giftMsg').textContent = R1 ? 'Press the side button to open' : 'Tap the gift to open it';
  $('giftOk').hidden = true;
  openOv('giftOv'); $('giftBox').focus({ preventScroll: true });
}
function openBox() {
  if (giftOpened) return; giftOpened = true;
  $('giftBox').classList.add('open');
  if (giftDaily) save.gift = today(); else bonusReady = false;
  if (giftPrize) {
    grantPrize(giftPrize);
    const key = giftPrize.kind === 'char' ? giftPrize.it.id : 'g:' + save.skin + ':' + giftPrize.it.id;
    makeThumbs([[key, () => giftPrize.kind === 'char' ? buildCharacter(giftPrize.it.id, []) : buildCharacter(save.skin, [giftPrize.it.id])]]);
    $('giftImg').src = THUMBS[key] || ''; $('giftImg').hidden = false;
    $('giftAmt').textContent = giftPrize.it.name;
    $('giftMsg').textContent = giftPrize.kind === 'char' ? 'New character! It is selected for your next game.' : 'New gear! Your character is wearing it now.';
    setCharacter();
  } else {
    save.coins += giftAmount;
    $('giftAmt').innerHTML = `<i class="coin"></i>+${giftAmount}`;
    $('giftMsg').textContent = giftDaily ? 'Come back tomorrow for another gift' : 'Nice!';
  }
  $('giftAmt').classList.add('pop');
  persist(); sfx('gift'); vib([15, 30, 15]);
  const card = $('giftOv').querySelector('.card');
  for (let i = 0; i < 26; i++) {
    const c = document.createElement('i'); c.className = 'confetti';
    c.style.background = ['#ef476f', '#ffd23f', '#3ccf6e', '#3a86ff', '#8e5cf7', '#ff9f1c'][i % 6];
    c.style.setProperty('--dx', (rand() - 0.5) * 320 + 'px'); c.style.setProperty('--dy', (rand() - 0.7) * 260 + 'px'); c.style.setProperty('--r', rand() * 720 + 'deg');
    card.appendChild(c); setTimeout(() => c.remove(), 1200);
  }
  $('giftOk').hidden = false; $('giftOk').focus({ preventScroll: true });
  refreshTitle(); updateHUD();
}
$('giftBox').onclick = openBox;
$('giftBox').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBox(); } };
$('giftOk').onclick = () => { sfx('ui'); closeOv(); };

/* help */
function fillHelp() {
  const li = [];
  if (R1) li.push('<b>Scroll wheel</b> up hops forward, down hops back.', '<b>Side button</b> hops forward. <b>Hold it</b> to pause.', '<b>Swipe</b> the screen up, left or right too.');
  if (TOUCH && !R1) li.push('<b>Tap</b> or <b>swipe up</b> to hop forward.', '<b>Swipe left or right</b> to step sideways, <b>down</b> to step back.');
  if (!TOUCH) li.push('<b>Arrow keys</b> or <b>WASD</b> to hop. <b>Space</b> hops forward. <b>Esc</b> pauses.');
  li.push('<b>Classic</b>: move any way. <b>Arcade</b>: forward only, and you step around trees by yourself.',
    'Watch for the <b>flashing lights</b>: a train is coming.', 'Land on the <b>lily pads</b> to cross rivers. Don\'t ride them off the edge!',
    'Wait too long and the <b>eagle</b> swoops in.', 'Grab <b>coins</b> to unlock characters and gear. Every 25 rows gives +5 coins, and there is a gift every day.', 'Gear you wear (hats, glasses, capes...) shows on your character in the game.');
  $('helpList').innerHTML = li.map(x => '<li>' + x + '</li>').join('');
}

/* buttons */
$('classicBtn').onclick = () => startGame('classic');
$('arcadeBtn').onclick = () => startGame('arcade');
$('charBtn').onclick = () => { initAudio(); sfx('ui'); renderChars(); openOv('charOv'); };
$('overChars').onclick = () => { sfx('ui'); renderChars(); openOv('charOv'); };
$('charClose').onclick = () => { sfx('ui'); closeOv(); };
$('giftBtn').onclick = () => { initAudio(); if (save.gift === today()) { sfx('bump'); toast('Next gift tomorrow'); return; } openGift(true); };
$('bonusBtn').onclick = () => openGift(false);
$('setBtn').onclick = () => { initAudio(); sfx('ui'); toggles($('setOv').querySelector('.toggles')); openOv('setOv'); };
$('setDone').onclick = () => { sfx('ui'); closeOv(); };
$('helpBtn').onclick = () => { sfx('ui'); fillHelp(); openOv('helpOv'); };
$('helpDone').onclick = () => { sfx('ui'); closeOv(); };
let resetArm = 0;
$('resetBtn').onclick = () => {
  if (Date.now() - resetArm > 2500) { resetArm = Date.now(); $('resetBtn').textContent = 'Tap again to reset'; setTimeout(() => { $('resetBtn').textContent = 'Reset best scores'; }, 2500); return; }
  save.best = { classic: 0, arcade: 0 }; persist(); refreshTitle(); $('resetBtn').textContent = 'Scores reset!'; resetArm = 0;
};
$('pauseBtn').onclick = () => { sfx('ui'); pause(); };
$('resumeBtn').onclick = resume;
$('pMenuBtn').onclick = goMenu;
$('menuBtn').onclick = goMenu;
$('retryBtn').onclick = () => { closeAll(); startGame(mode); };

/* ================= input ================= */
const touch = $('touch');
let sw = null;
touch.addEventListener('pointerdown', e => {
  initAudio();
  if (state !== 'play') return;
  sw = { x: e.clientX, y: e.clientY, done: false };
  try { touch.setPointerCapture(e.pointerId); } catch (_) {}
});
touch.addEventListener('pointermove', e => {
  if (!sw || sw.done) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (Math.hypot(dx, dy) > (R1 ? 16 : 26)) { sw.done = true; tryMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'up' : 'down')); }
});
touch.addEventListener('pointerup', () => { if (sw && !sw.done) tryMove('up'); sw = null; });
touch.addEventListener('pointercancel', () => { sw = null; });

function back() {
  if (activeOv === 'pauseOv') resume();
  else if (activeOv === 'overOv') goMenu();
  else if (activeOv) closeOv();
}
addEventListener('keydown', e => {
  initAudio();
  const k = e.key;
  if (state === 'play' && !activeOv) {
    const m = { ArrowUp: 'up', w: 'up', W: 'up', ' ': 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' }[k];
    if (m) { e.preventDefault(); if (!e.repeat) tryMove(m); return; }
    if (k === 'Escape' || k === 'p' || k === 'P') { pause(); return; }
    return;
  }
  if (k === 'Escape') { back(); return; }
  if (menuRoot() && (k === 'ArrowDown' || k === 'ArrowRight')) { e.preventDefault(); focusStep(1); }
  if (menuRoot() && (k === 'ArrowUp' || k === 'ArrowLeft')) { e.preventDefault(); focusStep(-1); }
});

/* rabbit r1 hardware: scroll wheel and side button */
const once = f => e => { if (e) { if (e.__h) return; try { e.__h = 1; } catch (_) {} } f(); };
let lastWheel = 0;
function hwWheel(d) {
  initAudio();
  if (state === 'play' && !activeOv) { const now = performance.now(); if (now - lastWheel < 90) return; lastWheel = now; tryMove(d < 0 ? 'up' : 'down'); return; }
  focusStep(d);
}
function hwSide() {
  initAudio();
  if (state === 'play' && !activeOv) { tryMove('up'); return; }
  const a = document.activeElement, root = menuRoot();
  if (a && root && root.contains(a) && a !== document.body) a.click();
  else focusStep(1);
}
function hwLong() { initAudio(); if (state === 'play') pause(); else back(); }
for (const t of [window, document]) {
  t.addEventListener('scrollUp', once(() => hwWheel(-1)));
  t.addEventListener('scrollDown', once(() => hwWheel(1)));
  t.addEventListener('sideClick', once(hwSide));
  t.addEventListener('longPressStart', once(hwLong));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); else stopMusic(); } });
document.addEventListener('pointerdown', () => { initAudio(); if (state === 'title') startMusic(); }, { passive: true });

/* ================= resize + main loop ================= */
function resize() {
  detect();
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  const upp = Math.max(600 / w, 820 / h);
  Object.assign(camera, { left: -w * upp / 2, right: w * upp / 2, top: h * upp / 2, bottom: -h * upp / 2 });
  camera.updateProjectionMatrix();
  heroSize();
}
addEventListener('resize', resize);

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(now - (last || now), 50); last = now;
  if (state === 'play' || state === 'dying' || state === 'over') { gt += dt; updateWorld(dt); }
  if (state !== 'paused') { updatePlayer(dt); updateFx(dt); }
  updateCamera(dt);
  if ($('title').hidden) renderer.render(scene, camera);
  else renderHero(now);
}

buildName(); refreshTitle(); resetGame(); resize();
requestAnimationFrame(loop);
if (R1 || !TOUCH) setTimeout(() => $('classicBtn').focus({ preventScroll: true }), 300);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
