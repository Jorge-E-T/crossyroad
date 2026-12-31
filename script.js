/* Hopping game: 3D lane-crossing arcade game for phones, computers and the rabbit r1.
   The game's name lives in config.js. */
(() => {
'use strict';
const CFG = Object.assign({ name: 'YOUR GAME NAME', shortName: 'MY GAME' }, window.GAME_CONFIG || {});
const $ = id => document.getElementById(id);
let rnd = Math.random; const rand = () => rnd(); const PI = Math.PI;
// 2-player games: both phones build the exact same course from a shared seed
let MPG = null; // the 2-player game being played (null when playing alone)
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const seedOf = (...n) => n.reduce((h, v) => (Math.imul(h ^ (v | 0), 2654435761) ^ (h >>> 13)) | 0, 0x9e3779b9 | 0);
const wrapX = (x, w) => ((x + w) % (2 * w) + 2 * w) % (2 * w) - w;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
document.title = CFG.name;
// Test mode (config.js testMode: true, or ?test in the address): everything unlocked, kept apart from real progress
const TEST = !!CFG.testMode || /[?&]test\b/.test(location.search);

/* ================= device ================= */
let R1 = false;
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || /[?&]touch\b/.test(location.search);
function detect() {
  R1 = Math.min(innerWidth, innerHeight) <= 320 || /[?&]r1\b/.test(location.search) || /rabbit/i.test(navigator.userAgent);
  document.documentElement.classList.toggle('r1', R1);
}
detect();

/* ================= save data (localStorage + r1 creation storage) ================= */
const SAVE_KEY = TEST ? 'hopperSaveTest' + ((/[?&]p([2-6])\b/.exec(location.search) || [])[1] || '') : 'hopperSave';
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
  if (!Array.isArray(s.worlds)) s.worlds = ['meadow'];
  s.tutDone = !!s.tutDone || (s.runs > 0 && s.tutDone === undefined);
  if (!s.worlds.includes(s.world)) s.world = 'meadow';
  s.god = !!s.god;
  s.nick = typeof s.nick === 'string' ? s.nick.slice(0, 12) : '';
  s.best.speed |= 0; if (!s.speedBest || typeof s.speedBest !== 'object') s.speedBest = {};
  s.speedSecs = clamp(Math.round((+s.speedSecs || 120) / 30) * 30, 60, 300);
  if (s.lang !== 'en' && s.lang !== 'es') s.lang = /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
  s.gear = Object.assign({ head: null, face: null, neck: null, body: null, back: null, trail: null }, s.gear || {});
  for (const k in s.gear) if (s.gear[k] && !s.gearOwned.includes(s.gear[k])) s.gear[k] = null;
  return s;
}
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
  if (!s && TEST) s = {};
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

/* ================= language (English / Español) ================= */
const STR = {
  en: {
    speedRun: 'Speed Run', speedSub: 'Beat the clock', speedTime: 'Speed Run time', finish: 'FINISH!', finishBanner: 'FINISH', timesUp: "TIME'S UP!",
    yourTime: 'Your time: {0}', reachedOf: 'You reached row {0} of {1}', time: 'Time', newRecord: 'New record!', goalLine: 'Goal {0} · {1} to go',
    twoPlayers: 'Multiplayer', mpIntro: 'Race up to {0} friends! Everyone plays on their own phone or r1, on exactly the same course.', mpMake: 'Make a game', mpJoin: 'Join a game',
    mpNotSet: "Online play isn't switched on yet. Follow the steps in SETUP-ONLINE.md (about 15 minutes, only once).", mpConnecting: 'Connecting…', mpNoNet: "Couldn't connect. Check the internet and try again.",
    mpEnter: 'Type the code from your friend', mpNoRoom: 'No game has that code. Check it and try again.', mpFull: 'That game is full ({0} players).', mpCode: 'Game code', mpTell: 'Tell your friends this code.',
    mpWaitFriend: 'Waiting for friends to join…', mpWaitHost: 'Waiting for {0} to press Start…', you: 'You', friend: 'Friend', mpMode: 'Game', mpWorld: 'World', mpBoth: 'worlds you both have',
    mpStart: 'Start!', mpLeft: 'Your friend left the game', mpClosed: 'The player who made the game closed it.', mpWin: 'You win!', mpLose: 'Good try!', mpTie: "It's a tie!", mpStill: 'Others are still playing…',
    rematch: 'Rematch', leave: 'Leave', mpSpeedRule: 'Places go by who crosses the finish first, then by most rows.', mpScoreRule: 'Most rows wins. The game ends when everyone is out.', friendFin: 'Your friend crossed the finish!',
    player: 'Player', mpYourName: 'Your nickname', mpNameHint: 'Type a name', mpNeedName: 'Type a nickname first.', mpLeftName: '{0} left the game', nameFin: '{0} crossed the finish!',
    mpAny: 'any world someone has (just for this game)', mpCount: '{0} of {1} players', mpPlace: '{0} place', placeOf: '{0} of {1}',
    mpPrizeRule: 'Prizes: 1st +30, 2nd +15, 3rd +5 coins, if everyone reaches {0} rows.', mpPrize: 'You won +{0} coins!', mpNoPrize: 'No coin prize for this place.', mpUnfair: 'No coin prizes: everyone must reach {0} rows.',
    exitLine: 'EXIT in {0} rows', escaped: 'ESCAPED!', coinsGot: '{0} coins', escapeLine: 'Best escape: {0}',
    mpExitRule: 'Reach the EXIT to win. If more than one player gets out, most coins wins. Everyone else is placed by rows.',
    records: 'Fastest times ({0})', go: 'GO!',
    skip: 'Skip', tutorial: 'Play the tutorial', tutStep: 'Lesson {0} of {1}', tutGood: 'Great!', tutDone: "You're ready. Go!",
    tut0T: 'Tap the screen to hop forward. Hop 3 times!', tut1T: 'Swipe left, then right, to move sideways.', tut2T: 'Swipe down to step back.',
    tut0R1: 'Scroll up, tap or press the side button to hop forward. Hop 3 times!', tut1R1: 'Swipe left, then right, to move sideways.', tut2R1: 'Scroll down or swipe down to step back.',
    tut0K: 'Press ↑ (or W) to hop forward. Hop 3 times!', tut1K: 'Press ← and → to move sideways.', tut2K: 'Press ↓ to step back.',
    best: 'Best', classic: 'Classic', classicSub: 'Hop & dodge', arcade: 'Arcade', arcadeSub: 'Forward only', characters: 'Characters', world: 'World', gift: 'Gift',
    paused: 'Paused', resume: 'Resume', mainMenu: 'Main menu', newBest: 'New best!', score: 'Score', coins: 'Coins', freeGift: 'Free gift!', playAgain: 'Play again', menu: 'Menu',
    gear: 'Gear', egg: 'Mystery egg', eggSub: 'Random character or gear', dailyPrize: 'Daily prize', freePrize: 'Free prize', collect: 'Collect', worlds: 'Worlds',
    settings: 'Settings', howTo: 'How to play', resetBest: 'Reset best scores', done: 'Done', gotIt: 'Got it', language: 'Language',
    trainComing: 'Train coming!', dinoComing: 'T. rex coming!', tubeComing: 'Mind the gap!', tubersComing: 'Snow tubers coming!', metroComing: 'Métro coming!', coasterComing: 'Roller coaster coming!', gummyComing: 'Gummy train coming!', policeComing: 'Police coming!', patrolComing: 'Ski patrol coming!', sheriffComing: 'Sheriff coming!', carabinieriComing: 'Carabinieri coming!', wardenComing: 'Game warden coming!', laPoliceComing: 'La Police is coming!', nypdComing: 'NYPD coming!', subwayComing: 'Subway coming!', shuttleComing: 'Shuttle coming!', rocketLaunch: 'Rocket launch!', plus5: '+5 coins', bestLine: 'Best: Classic {0}  ·  Arcade {1}', speedLine: 'Speed Run ({0}): {1}',
    secret: 'Secret prize', selected: 'Selected', select: 'Select', takeOff: 'Take off', wear: 'Wear', wears: '{0} wears this in the game', youGot: 'You got {0}!',
    unlocked: '{0} unlocked!', playingHere: 'Playing here', playHere: 'Play here', pullPhone: 'Tap the machine to pull the lever!', pullR1: 'Press the side button to pull the lever',
    comes: 'Here it comes...', openPhone: 'Tap the gift to open it', openR1: 'Press the side button to open it', eggPhone: 'Tap the golden egg to hatch it!', eggR1: 'Press the side button to hatch the egg!', secretChar: 'A secret character! It is selected for your next game.',
    newChar: 'New character! It is selected for your next game.', newGear: 'New gear! Your character is wearing it now.', tomorrow: 'Come back tomorrow for another prize',
    nice: 'Nice!', nextGift: 'Next gift tomorrow', tapAgain: 'Tap again to reset', scoresReset: 'Scores reset!', testMode: 'TEST MODE',
    toTop: 'Scroll to the top', toBottom: 'Scroll to the bottom', music: 'Music', sfx: 'Sounds', vib: 'Vibration', fancy: 'Fancy graphics', god: "Test: can't get hit", pause: 'Pause', close: 'Close', machine: 'Prize machine: pull the lever',
    slot_head: 'Hat', slot_face: 'Face', slot_neck: 'Neck', slot_body: 'Outfit', slot_back: 'Back', slot_trail: 'Trail', slot_feet: 'Feet',
    hintR1A: 'Scroll, swipe up or press the side button to hop', hintR1: 'Scroll or swipe up to hop · Swipe sideways to dodge',
    hintTA: 'Tap or swipe up to hop', hintT: 'Tap or swipe up to hop · Swipe left or right to dodge', hintKA: 'Press ↑ or Space to hop', hintK: 'Arrow keys or WASD to hop · Esc to pause',
    helpR1: ['<b>Scroll wheel</b> up hops forward, down hops back.', '<b>Side button</b> hops forward. <b>Hold it</b> to pause.', '<b>Swipe</b> the screen up, left or right too.'],
    helpT: ['<b>Tap</b> or <b>swipe up</b> to hop forward.', '<b>Swipe left or right</b> to step sideways, <b>down</b> to step back.'],
    helpK: ['<b>Arrow keys</b> or <b>WASD</b> to hop. <b>Space</b> hops forward. <b>Esc</b> pauses.'],
    help: ['<b>Classic</b>: hop forward, sideways or back. <b>Arcade</b>: forward only, and you step around trees by yourself.',
      'Get as far as you can without getting hit. <b>Flashing lights</b> mean a train is coming. <b>Red and blue lights</b> and a siren on an empty road mean a police car is about to race through.',
      'Cross water by landing on the <b>lily pads</b>, logs, ice or canoes, and don\'t let them carry you off the edge.',
      'Don\'t stand still too long, or the <b>eagle</b> swoops in and grabs you.',
      '<b>Speed Run</b>: reach the finish banner before the clock runs out. Change the time in Settings.',
      'Collect <b>coins</b> (plus 5 more every 25 rows) to unlock characters, gear and worlds. Tap <b>Gift</b> once a day for a free prize.',
      'Tap <b>World</b> to pick where you play. In <b>Outer Space</b>, stay out of craters and off launch pads when they flash. In <b>Dinosaur Valley</b>, the rivers are lava: ride the rock rafts across.',
      'In the <b>Savanna</b>, a flashing ring on the grass means lightning is about to strike and start a fire there, so get away from it. Some rivers have stepping stones that stay still. In <b>Venice</b>, ride the gondolas or walk across a bridge.',
      '<b>Maze worlds</b> ({mazes}) have an end and no clock: find your way through the maze to the <b>EXIT</b> tiles. A new maze is made every game.',
      'In <b>Paris</b>, follow the route from the Eiffel Tower to the <b>EXIT</b> below the Sacré-Cœur. At the end, the pétanque players throw their boules at the spot you are standing on, so keep moving.',
      'In <b>London</b>, follow the route from Buckingham Palace to the <b>EXIT</b> at the Tower of London. When Tower Bridge\'s bell rings, its middle lifts up, so wait for it to come back down. At the end, the Tower\'s ravens swoop at the spot you are standing on, so keep moving.',
      'In <b>Escape from New York</b>, follow the same route every game from the southern tip of Manhattan all the way through Central Park: cross the streets and slip between the buildings. Watch out for pile drivers at construction sites and subway grates that drop open when steam puffs out. At the end, dodge the apples thrown from the windows. Buildings near you turn see-through so you can always see yourself.',
      'In the mazes, warning lights or flickering candles mean something is about to slam, chop or open on that tile, so wait for it. In the Pyramid, floor tiles that crack and shake are about to drop into a pit. Conveyor belts carry you sideways. At the end, a machine fires at the spot you are standing on, so keep moving.',
      '<b>Multiplayer</b>: type a nickname and tap <b>Make a game</b>, then tell friends the 4-digit code so they can join (up to 6). Everyone plays the same course on their own screen.',
      'In Multiplayer, most rows wins. In Speed Run, the first one across the finish wins. In the maze worlds, players who reach the EXIT win, and the one with the most coins comes first. 1st, 2nd and 3rd win coins if everyone reaches {n} rows.',
      'In Multiplayer, pausing does not stop the game, because the others keep playing.'],
  },
  es: {
    speedRun: 'Contrarreloj', speedSub: 'Gana al reloj', speedTime: 'Tiempo de Contrarreloj', finish: '¡META!', finishBanner: 'META', timesUp: '¡SIN TIEMPO!',
    yourTime: 'Tu tiempo: {0}', reachedOf: 'Llegaste a la fila {0} de {1}', time: 'Tiempo', newRecord: '¡Nuevo récord!', goalLine: 'Meta {0} · faltan {1}',
    twoPlayers: 'Multijugador', mpIntro: '¡Compite con hasta {0} amigos! Cada uno juega en su propio teléfono o r1, en el mismo recorrido.', mpMake: 'Crear partida', mpJoin: 'Unirse a una partida',
    mpNotSet: 'El juego en línea aún no está activado. Sigue los pasos de SETUP-ONLINE.md (unos 15 minutos, solo una vez).', mpConnecting: 'Conectando…', mpNoNet: 'No se pudo conectar. Revisa el internet e inténtalo otra vez.',
    mpEnter: 'Escribe el código de tu amigo', mpNoRoom: 'Ninguna partida tiene ese código. Revísalo e inténtalo otra vez.', mpFull: 'Esa partida está llena ({0} jugadores).', mpCode: 'Código de la partida', mpTell: 'Diles este código a tus amigos.',
    mpWaitFriend: 'Esperando a que se unan amigos…', mpWaitHost: 'Esperando a que {0} pulse Empezar…', you: 'Tú', friend: 'Amigo', mpMode: 'Juego', mpWorld: 'Mundo', mpBoth: 'mundos que ambos tienen',
    mpStart: '¡Empezar!', mpLeft: 'Tu amigo salió de la partida', mpClosed: 'Quien creó la partida la cerró.', mpWin: '¡Ganaste!', mpLose: '¡Buen intento!', mpTie: '¡Empate!', mpStill: 'Otros siguen jugando…',
    rematch: 'Revancha', leave: 'Salir', mpSpeedRule: 'Los lugares van por quién cruza la meta primero y luego por más filas.', mpScoreRule: 'Gana quien avance más filas. La partida termina cuando todos quedan fuera.', friendFin: '¡Tu amigo cruzó la meta!',
    player: 'Jugador', mpYourName: 'Tu apodo', mpNameHint: 'Escribe un nombre', mpNeedName: 'Primero escribe un apodo.', mpLeftName: '{0} salió de la partida', nameFin: '¡{0} cruzó la meta!',
    mpAny: 'cualquier mundo que alguien tenga (solo en esta partida)', mpCount: '{0} de {1} jugadores', mpPlace: '{0} lugar', placeOf: '{0} de {1}',
    mpPrizeRule: 'Premios: 1.º +30, 2.º +15, 3.º +5 monedas, si todos llegan a {0} filas.', mpPrize: '¡Ganaste +{0} monedas!', mpNoPrize: 'Este lugar no gana monedas.', mpUnfair: 'Sin premio de monedas: todos deben llegar a {0} filas.',
    exitLine: 'SALIDA a {0} filas', escaped: '¡ESCAPASTE!', coinsGot: '{0} monedas', escapeLine: 'Mejor escape: {0}',
    mpExitRule: 'Llega a la SALIDA para ganar. Si sale más de un jugador, gana quien tenga más monedas. Los demás se ordenan por filas.',
    records: 'Mejores tiempos ({0})', go: '¡YA!',
    skip: 'Saltar', tutorial: 'Jugar el tutorial', tutStep: 'Lección {0} de {1}', tutGood: '¡Muy bien!', tutDone: '¡Ya estás listo! ¡Vamos!',
    tut0T: 'Toca la pantalla para saltar hacia adelante. ¡Salta 3 veces!', tut1T: 'Desliza a la izquierda y luego a la derecha para moverte de lado.', tut2T: 'Desliza hacia abajo para retroceder.',
    tut0R1: 'Gira la rueda hacia arriba, toca o presiona el botón lateral para saltar. ¡Salta 3 veces!', tut1R1: 'Desliza a la izquierda y luego a la derecha para moverte de lado.', tut2R1: 'Gira la rueda hacia abajo o desliza hacia abajo para retroceder.',
    tut0K: 'Presiona ↑ (o W) para saltar hacia adelante. ¡Salta 3 veces!', tut1K: 'Presiona ← y → para moverte de lado.', tut2K: 'Presiona ↓ para retroceder.',
    best: 'Récord', classic: 'Clásico', classicSub: 'Salta y esquiva', arcade: 'Arcade', arcadeSub: 'Solo adelante', characters: 'Personajes', world: 'Mundo', gift: 'Regalo',
    paused: 'Pausa', resume: 'Continuar', mainMenu: 'Menú principal', newBest: '¡Nuevo récord!', score: 'Puntos', coins: 'Monedas', freeGift: '¡Regalo gratis!', playAgain: 'Jugar otra vez', menu: 'Menú',
    gear: 'Accesorios', egg: 'Huevo sorpresa', eggSub: 'Personaje o accesorio', dailyPrize: 'Premio diario', freePrize: 'Premio gratis', collect: 'Recoger', worlds: 'Mundos',
    settings: 'Ajustes', howTo: 'Cómo jugar', resetBest: 'Borrar récords', done: 'Listo', gotIt: 'Entendido', language: 'Idioma',
    trainComing: '¡Viene el tren!', dinoComing: '¡Viene un T. rex!', tubeComing: '¡Cuidado con el hueco!', tubersComing: '¡Vienen los tubos de nieve!', metroComing: '¡Viene el metro!', coasterComing: '¡Viene la montaña rusa!', gummyComing: '¡Viene el tren de gomitas!', policeComing: '¡Viene la policía!', patrolComing: '¡Viene la patrulla de esquí!', sheriffComing: '¡Viene el sheriff!', carabinieriComing: '¡Vienen los Carabinieri!', wardenComing: '¡Viene el guardabosques!', laPoliceComing: '¡Viene la Police!', nypdComing: '¡Viene la NYPD!', subwayComing: '¡Viene el metro!', shuttleComing: '¡Viene el transbordador!', rocketLaunch: '¡Despega un cohete!', plus5: '+5 monedas', bestLine: 'Récord: Clásico {0}  ·  Arcade {1}', speedLine: 'Contrarreloj ({0}): {1}',
    secret: 'Premio secreto', selected: 'Elegido', select: 'Elegir', takeOff: 'Quitar', wear: 'Poner', wears: '{0} lo lleva puesto en el juego', youGot: '¡Ganaste {0}!',
    unlocked: '¡{0} desbloqueado!', playingHere: 'Jugando aquí', playHere: 'Jugar aquí', pullPhone: '¡Toca la máquina para jalar la palanca!', pullR1: 'Presiona el botón lateral para jalar la palanca',
    comes: '¡Ahí viene!', openPhone: 'Toca el regalo para abrirlo', openR1: 'Presiona el botón lateral para abrirlo', eggPhone: '¡Toca el huevo dorado para abrirlo!', eggR1: '¡Presiona el botón lateral para abrir el huevo!', secretChar: '¡Un personaje secreto! Ya está elegido para tu próxima partida.',
    newChar: '¡Nuevo personaje! Ya está elegido para tu próxima partida.', newGear: '¡Nuevo accesorio! Tu personaje ya lo lleva puesto.', tomorrow: 'Vuelve mañana por otro premio',
    nice: '¡Genial!', nextGift: 'El próximo regalo, mañana', tapAgain: 'Toca otra vez para borrar', scoresReset: '¡Récords borrados!', testMode: 'MODO PRUEBA',
    toTop: 'Ir arriba', toBottom: 'Ir abajo', music: 'Música', sfx: 'Sonidos', vib: 'Vibración', fancy: 'Gráficos detallados', god: 'Prueba: invencible', pause: 'Pausa', close: 'Cerrar', machine: 'Máquina de premios: jala la palanca',
    slot_head: 'Cabeza', slot_face: 'Cara', slot_neck: 'Cuello', slot_body: 'Traje', slot_back: 'Espalda', slot_trail: 'Rastro', slot_feet: 'Pies',
    hintR1A: 'Gira la rueda, desliza hacia arriba o presiona el botón lateral para saltar', hintR1: 'Gira la rueda o desliza hacia arriba para saltar · Desliza a los lados para esquivar',
    hintTA: 'Toca o desliza hacia arriba para saltar', hintT: 'Toca o desliza hacia arriba para saltar · Desliza a los lados para esquivar', hintKA: 'Presiona ↑ o Espacio para saltar', hintK: 'Flechas o WASD para saltar · Esc para pausar',
    helpR1: ['<b>Rueda</b> hacia arriba: saltas adelante; hacia abajo: saltas atrás.', '<b>Botón lateral</b>: saltas adelante. <b>Mantenlo presionado</b> para pausar.', 'También puedes <b>deslizar</b> la pantalla arriba, a la izquierda o a la derecha.'],
    helpT: ['<b>Toca</b> o <b>desliza hacia arriba</b> para saltar adelante.', '<b>Desliza a la izquierda o derecha</b> para moverte de lado, <b>hacia abajo</b> para retroceder.'],
    helpK: ['<b>Flechas</b> o <b>WASD</b> para saltar. <b>Espacio</b> salta adelante. <b>Esc</b> pausa.'],
    help: ['<b>Clásico</b>: salta adelante, de lado o hacia atrás. <b>Arcade</b>: solo adelante, y esquivas los árboles solo.',
      'Llega lo más lejos que puedas sin que te golpeen. Las <b>luces que parpadean</b> avisan que viene un tren. Las <b>luces rojas y azules</b> y una sirena en una calle vacía avisan que va a pasar una patrulla a toda velocidad.',
      'Cruza el agua saltando sobre los <b>nenúfares</b>, troncos, hielo o canoas, y no dejes que te saquen por la orilla.',
      'No te quedes quieto mucho tiempo o el <b>águila</b> bajará a atraparte.',
      '<b>Contrarreloj</b>: llega a la meta antes de que se acabe el tiempo. Cambia el tiempo en Ajustes.',
      'Junta <b>monedas</b> (y 5 más cada 25 filas) para desbloquear personajes, accesorios y mundos. Toca <b>Regalo</b> una vez al día para un premio gratis.',
      'En la <b>Sabana</b>, un anillo que parpadea en el pasto significa que va a caer un rayo y empezar un incendio ahí, así que aléjate. Algunos ríos tienen piedras que no se mueven. En <b>Venecia</b>, sube a las góndolas o cruza por un puente.',
      'Toca <b>Mundo</b> para elegir dónde juegas. En el <b>Espacio Exterior</b>, no caigas en los cráteres y aléjate de las plataformas cuando parpadeen. En el <b>Valle de los Dinosaurios</b>, los ríos son de lava: crúzalos sobre las balsas de roca.',
      'Los <b>mundos laberinto</b> ({mazes}) tienen un final y no tienen reloj: encuentra el camino por el laberinto hasta las casillas de <b>SALIDA</b>. Cada partida tiene un laberinto nuevo.',
      'En <b>París</b>, sigue la ruta desde la Torre Eiffel hasta la <b>SALIDA</b> bajo el Sagrado Corazón. Al final, los jugadores de petanca lanzan sus bolas al lugar donde estás, así que no te quedes quieto.',
      'En <b>Londres</b>, sigue la ruta desde el Palacio de Buckingham hasta la <b>SALIDA</b> en la Torre de Londres. Cuando suena la campana del Puente de la Torre, su parte central se levanta, así que espera a que baje. Al final, los cuervos de la Torre se lanzan al lugar donde estás, así que no te quedes quieto.',
      'En <b>Escape de Nueva York</b>, sigues siempre la misma ruta desde la punta sur de Manhattan hasta el final de Central Park: cruza las calles y pasa entre los edificios. Cuidado con los martinetes de las obras y las rejillas del metro que se abren cuando sale vapor. Al final, esquiva las manzanas que lanzan desde las ventanas. Los edificios cerca de ti se vuelven transparentes para que siempre te veas.',
      'En los laberintos, las luces de aviso o las velas que parpadean significan que algo está por cerrarse, cortar o abrirse en esa casilla, así que espera. En la Pirámide, las baldosas que se agrietan y tiemblan están por caer a un pozo. Las bandas transportadoras te llevan de lado. Al final, una máquina dispara al lugar donde estás parado, así que no te quedes quieto.',
      '<b>Multijugador</b>: escribe un apodo y toca <b>Crear partida</b>, luego diles a tus amigos el código de 4 números para que se unan (hasta 6). Todos juegan el mismo recorrido en su propia pantalla.',
      'En Multijugador gana quien avance más filas. En Contrarreloj gana el primero en cruzar la meta. En los mundos laberinto, ganan quienes lleguen a la SALIDA, y el que tenga más monedas queda primero. El 1.º, 2.º y 3.º ganan monedas si todos llegan a {n} filas.',
      'En Multijugador, pausar no detiene el juego, porque los demás siguen jugando.'],
  },
};
// Spanish names. You can change these in config.js (namesEs).
const ES_NAMES = {
  chicken: 'Pollo', pig: 'Cerdito', gifty: 'Caja de Regalo', duck: 'Patito', pigeon: 'Paloma', bunny: 'Conejito', penguin: 'Pingüino', goat: 'Cabra', sheep: 'Oveja', cow: 'Vaca',
  bull: 'Toro', robot: 'Robot', llama: 'Llama', capybara: 'Capibara', beaver: 'Castor', frog: 'Rana', snail: 'Caracol', kangaroo: 'Canguro', crab: 'Cangrejo', monkey: 'Mono',
  squirrel: 'Ardilla', santa: 'Santa Claus', ghost: 'Fantasma', car: 'Carrito', snowman: 'Muñeco de Nieve', leprechaun: 'Duende', turkey: 'Pavo', fox: 'Zorro', panda: 'Panda',
  cat: 'Gato', dog: 'Perro', owl: 'Búho', koala: 'Koala', unicorn: 'Unicornio', dragon: 'Dragón', alien: 'Extraterrestre', dino: 'Dino', piggybank: 'Alcancía',
  frankenstein: 'Frankenstein', mallard: 'Pato Real', goose: 'Ganso', racehorse: 'Caballo de Carreras', fish: 'Pez', giraffe: 'Jirafa', clown: 'Payaso', polarbear: 'Oso Polar',
  flea: 'Pulga', wizard: 'Mago Malvado', gingerbread: 'Hombre de Jengibre',
  tophat: 'Sombrero de Copa', partyhat: 'Gorro de Fiesta', crown: 'Corona', cowboy: 'Sombrero de Vaquero', cap: 'Gorra', beanie: 'Gorro de Invierno', viking: 'Casco Vikingo',
  propeller: 'Gorra de Hélice', bow: 'Moño', sunglasses: 'Lentes de Sol', nerd: 'Lentes de Nerd', hearts: 'Lentes de Corazón', mustache: 'Bigote', bowtie: 'Corbata de Moño',
  scarf: 'Bufanda', tux: 'Esmoquin', backpack: 'Mochila', cape: 'Capa de Héroe', jetpack: 'Mochila Cohete', wings: 'Alas de Ángel', astronaut: 'Casco de Astronauta',
  chef: 'Gorro de Chef', gradcap: 'Birrete', santahat: 'Gorro de Santa', halo: 'Aureola', sombrero: 'Sombrero Mexicano', pilgrim: 'Sombrero de Peregrino',
  liberty: 'Corona de la Libertad', gradrobe: 'Toga de Graduación', santasuit: 'Traje de Santa', lederhosen: 'Lederhosen',
  meadow: 'Pradera', winter: 'Invierno Mágico', desert: 'Desierto', space: 'Espacio Exterior',
  rainforest: 'Selva Tropical', dinovalley: 'Valle de los Dinosaurios', skimountain: 'Montaña de Esquí', london: 'Londres', paris: 'París', midway: 'Carnaval', candy: 'Reino de los Dulces', octopus: 'Pulpo', trex: 'Bebé T-Rex', cowpoke: 'Vaquero', mariachi: 'Mariachi', junior: 'Junior', bubi: 'Bubi', charro: 'Sombrero de Charro', parrot: 'Loro', poodle: 'Caniche Francés', horseknight: 'Caballero a Caballo', seaturtle: 'Tortuga Marina', narwhal: 'Narval', sloth: 'Perezoso', bee: 'Abeja', mermaid: 'Sirena', flowercrown: 'Corona de Flores', stargl: 'Lentes de Estrella', tutu: 'Tutú', notetrail: 'Rastro de Notas', hearttrail: 'Rastro de Corazones', startrail: 'Rastro de Estrellas', petaltrail: 'Rastro de Pétalos', cannery: 'Enlatadora Crossy', mansion: 'Mansión Embrujada', workshop: 'Taller de Juguetes', savanna: 'Sabana Africana', venice: 'Venecia', pyramid: 'Pirámide del Faraón', nyc: 'Escape de Nueva York', balloondog: 'Perro de Globo', taxi: 'Taxi', snowboarder: 'J-Mac', skier: 'Esquiador', emu: 'Emú', sabretooth: 'Tigre Dientes de Sable', longrooster: 'Gallo Cuellilargo', platypus: 'Ornitorrinco', friedchicken: 'Pollo Frito', roastturkey: 'Pavo Asado', skates: 'Patines de Hielo', heels: 'Tacones Altos', chucks: 'Chuck Taylor', rainboots: 'Botas de Lluvia', grizzly: 'Oso', salamander: 'Salamandra', minieiffel: 'Mini Torre Eiffel', mime: 'Mimo', doubledecker: 'Autobús de Dos Pisos', phonebox: 'Cabina Roja', royalguard: 'Guardia Real', bearskin: 'Gorro de Guardia Real', tiara: 'Tiara de la Reina', beanie: 'Gorro de Invierno', snowboard: 'Tabla de Snowboard', skis: 'Esquís', statuelady: 'Dama Estatua', pizzachef: 'Chef Pizzero', warthog: 'Jabalí Verrugoso', flamingo: 'Flamenco', hyena: 'Hiena', camel: 'Camello', reindeer: 'Reno', popcorn: 'Cubeta de Palomitas', jellyfish: 'Medusa', hamster: 'Hámster en su Bola', goldengoose: 'Ganso Dorado', piratehat: 'Sombrero Pirata', knight: 'Casco de Caballero', witchhat: 'Sombrero de Bruja', hardhat: 'Casco de Obra', bunnyears: 'Orejas de Conejo', icecream: 'Sombrero de Helado', snorkel: 'Esnórquel', glasses3d: 'Lentes 3D', monocle: 'Monóculo', heromask: 'Antifaz de Héroe', lifejacket: 'Chaleco Salvavidas', footprints: 'Rastro de Huellas', rainbowtrail: 'Rastro de Arcoíris', bubbletrail: 'Rastro de Burbujas', confettitrail: 'Rastro de Confeti', kiwi: 'Kiwi', policecar: 'Patrulla', moneytrail: 'Rastro de Dinero', alligator: 'Caimán', yeti: 'Yeti', tiger: 'Tigre', elephant: 'Elefante', axolotl: 'Ajolote', whale: 'Ballena', moose: 'Alce',
  skunk: 'Zorrillo', armadillo: 'Armadillo', pufferfish: 'Pez Globo', chameleon: 'Camaleón', woodpecker: 'Pájaro Carpintero', aardvark: 'Cerdo Hormiguero', alpaca: 'Alpaca', dodo: 'Dodo', kookaburra: 'Cucaburra', komodo: 'Dragón de Komodo', spider: 'Araña', scorpion: 'Escorpión', lobster: 'Langosta', orangutan: 'Orangután', gorilla: 'Gorila', toucan: 'Tucán', raccoon: 'Mapache', snowleopard: 'Leopardo de las Nieves', cheetah: 'Guepardo', lemur: 'Lémur', porcupine: 'Puercoespín', thimble: 'Dedal', iron: 'Plancha', battleship: 'Acorazado', racecar: 'Auto de Carreras', wheelbarrow: 'Carretilla', tophatpiece: 'Sombrero de Copa', boot: 'Bota', scottie: 'Terrier Escocés',
  headphones: 'Audífonos', newsboy: 'Gorra Newsboy', trapper: 'Gorro de Trampero', fedora: 'Fedora', bowler: 'Bombín', porkpie: 'Sombrero Pork Pie', buckethat: 'Gorro de Pescador', beret: 'Boina', yarmulke: 'Kipá', hijab: 'Hiyab', keffiyeh: 'Kufiya', veil: 'Velo de Novia', conical: 'Sombrero Cónico', aviators: 'Lentes de Aviador', xray: 'Lentes de Rayos X', clogs: 'Zuecos', ballet: 'Zapatillas de Ballet', kimono: 'Kimono', dashiki: 'Dashiki', poncho: 'Poncho Mexicano', kilt: 'Falda Escocesa', diaper: 'Pañal', weddingdress: 'Vestido de Novia',
  mouseears: 'Orejas de Ratón', safari: 'Casco de Safari', fez: 'Fez', turban: 'Turbante', steampunk: 'Gafas Steampunk', clownhat: 'Sombrero de Payaso',
  clownnose: 'Nariz de Payaso', conehead: 'Cono de Tráfico', redtie: 'Corbata Roja', lei: 'Collar de Flores', hula: 'Falda Hawaiana',
  nutcracker: 'Cascanueces', gummy: 'Osito de Goma', pinata: 'Piñata', meerkat: 'Suricata', riverboatmouse: 'Ratón Capitán', elf: 'Duende Navideño',
  spaceman: 'Astronauta', ronaldduck: 'Ronald Duck', chipmunk: 'Ardilla Listada', turtle: 'Tortuga', peacock: 'Pavo Real', windup: 'Llave de Cuerda', flowerpot: 'Sombrero Maceta',
  zebra: 'Cebra', hippo: 'Hipopótamo', buffalo: 'Búfalo', rhino: 'Rinoceronte', ostrich: 'Avestruz', baboon: 'Babuino', vulture: 'Buitre', gazelle: 'Gacela',
  werewolf: 'Hombre Lobo', lagoon: 'Monstruo de la Laguna', dracula: 'Drácula', mummy: 'Momia', toaster: 'Tostadora',
  gondolier: 'Sombrero de Gondolero', carnival: 'Máscara de Carnaval', pharaoh: 'Tocado de Faraón', camera: 'Cámara de Turista', binoculars: 'Binoculares', bandana: 'Pañuelo',
};
const ES_DESC = { paris: 'De la Torre Eiffel al Sagrado Corazón', skimountain: 'Esquiadores, snowboarders y osos pardos', london: 'Del Palacio de Buckingham a la Torre de Londres', meadow: 'Carreteras, vías de tren y ríos con nenúfares', winter: 'Quitanieves, trenes árticos y hielo flotante', desert: 'Cactus, camiones cisterna y trenes de carga', space: 'Buggies lunares, naves, cráteres y cohetes', rainforest: 'Jeeps, trenes de troncos, canoas y un volcán', savanna: 'Safaris, estampidas de elefantes e incendios', venice: 'Canales, góndolas, Vespas y un tren bala', cannery: 'Laberinto de cajas, bandas, prensas y montacargas', mansion: 'Laberinto tenebroso de fantasmas y trampillas', pyramid: 'Tumba laberinto con rocas, momias y escarabajos', workshop: 'Laberinto de juguetes con soldaditos y trenes', dinovalley: 'Manadas de dinosaurios, un T. rex y ríos de lava', midway: 'Carritos chocones, montaña rusa y botes de cisne', candy: 'Autos de gominola, tren de gomitas y río de chocolate', nyc: 'Desde el Battery hasta Harlem, cruzando Manhattan' };
const isEs = () => save.lang === 'es';
function t(k, ...a) { let s = (STR[save.lang] || STR.en)[k]; if (s === undefined) s = STR.en[k]; if (typeof s === 'string') a.forEach((v, i) => { s = s.replace('{' + i + '}', v); }); return s; }
function label(id, en) { return isEs() ? ((CFG.namesEs && CFG.namesEs[id]) || ES_NAMES[id] || en) : ((CFG.names && CFG.names[id]) || en); }
function gameName() { return (isEs() && CFG.nameEs) || CFG.name; }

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
  siren() { tone(620, 0.32, { type: 'square', to: 980, v: 0.03 }); tone(980, 0.32, { type: 'square', to: 620, v: 0.03, when: 0.32 }); },
  chime() { tone(784, 0.28, { type: 'triangle', v: 0.06 }); tone(523, 0.4, { type: 'triangle', v: 0.06, when: 0.3 }); },
  chirp() { tone(700, 0.08, { type: 'square', to: 1100, v: 0.02 }); },
  screech() { tone(2300, 0.75, { type: 'sawtooth', to: 850, v: 0.05 }); noise(0.6, { v: 0.05, type: 'highpass', f0: 3500, f1: 2000 }); },
  warn() { tone(880, 0.07, { type: 'square', v: 0.035 }); },
  ui() { tone(700, 0.05, { type: 'triangle', v: 0.08 }); },
  best() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: 'square', v: 0.045, when: i * 0.09 })); },
  gift() { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.25, { type: 'triangle', v: 0.08, when: i * 0.07 })); },
  crank() { for (let i = 0; i < 9; i++) noise(0.03, { v: 0.16, type: 'bandpass', f0: 3200, q: 2, when: i * 0.07 }); tone(180, 1.1, { type: 'sawtooth', to: 420, v: 0.025 }); },
  clunk() { tone(140, 0.22, { type: 'square', to: 55, v: 0.12 }); noise(0.18, { v: 0.22, f0: 900, f1: 200 }); },
  beep() { tone(1250, 0.12, { type: 'square', v: 0.04 }); },
  zoom() { noise(1.1, { v: 0.25, type: 'bandpass', f0: 300, f1: 2500, q: 0.8 }); tone(120, 1, { type: 'sawtooth', to: 600, v: 0.04 }); },
  ufoArrive() { tone(110, 1.6, { type: 'sawtooth', to: 160, v: 0.035 }); for (let i = 0; i < 8; i++) tone(700 + (i % 2) * 250, 0.18, { type: 'sine', v: 0.045, when: i * 0.19, to: 950 - (i % 2) * 250 }); },
  beam() { for (let i = 0; i < 10; i++) tone(300 + i * 90, 0.24, { type: 'sine', v: 0.06, when: i * 0.18, to: 420 + i * 90 }); noise(1.9, { v: 0.05, type: 'highpass', f0: 4000, f1: 9000 }); tone(220, 1.9, { type: 'triangle', to: 880, v: 0.04 }); },
  ufoAway() { for (let i = 0; i < 6; i++) tone(500 + (i % 2) * 300, 0.13, { v: 0.06, when: i * 0.13, to: 800 - (i % 2) * 300 }); tone(300, 1.2, { to: 2400, v: 0.05, when: 0.2 }); },
  warble() { for (let i = 0; i < 6; i++) tone(500 + (i % 2) * 300, 0.12, { type: 'sine', v: 0.06, when: i * 0.12, to: 800 - (i % 2) * 300 }); },
  start() { [392, 523, 659].forEach((f, i) => tone(f, 0.14, { type: 'triangle', v: 0.09, when: i * 0.06 })); },
};
const sfx = n => { try { SFX[n] && SFX[n](); } catch (e) {} };
const vib = p => { if (save.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

/* music: original chiptune songs, one for the title screen and one per world.
   Set music: "midi" in config.js to play your own music.mid (music-data.js) instead. */
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], PDOM = [0, 1, 4, 5, 7, 8, 10];
const SONGS = {
  title: { bpm: 132, root: 55, scale: MAJ, lead: 'square', bass: 'pump', arp: 0, chords: [0, 4, 5, 3, 0, 4, 3, 4],
    mel: ['4-4-5-4=', '2-4-6-4-', '5=4=2-4-', '3-2-0---', '4-4-5-7=', '8=7=6-4-', '5-4-3-2-', '1-2-4---'], drums: 'k-h-s-h-k-k-s-h-' },
  meadow: { bpm: 120, root: 48, scale: MAJ, lead: 'square', bass: 'walk', arp: 8, chords: [0, 4, 5, 3, 0, 4, 3, 4],
    mel: ['0-2-4-7=', '6-4-6-8=', '7-5-4-5=', '3-5-7-5-', '9=8=7-4-', '6=7=8---', '7-5-7-9=', '8=7=5=4='], drums: 'k-h-s-h-k-h-s-hh' },
  winter: { bpm: 108, root: 53, scale: MAJ, lead: 'triangle', bass: 'walk', arp: 0, bells: 1, chords: [0, 5, 3, 4, 0, 5, 3, 4],
    mel: ['4---3-2-', '0---1-2-', '3-4-5-3-', '4-------', '7---5-4-', '5---4-2-', '3-2-1-2-', '0-------'], drums: 'k-c-s-c-k-c-s-cc' },
  desert: { bpm: 104, root: 50, scale: PDOM, lead: 'square', vib: 1, bass: 'drone', arp: 0, chords: [0, 0, 1, 0, 6, 6, 1, 0],
    mel: ['0-1-2=1-', '0---4---', '5-4-2-1-', '0-------', '4-5-6=5-', '4-2-1---', '2-1-0-1-', '0-------'], drums: 't--e-t-et-e-t-e-' },
  mansion: { bpm: 96, root: 45, scale: MIN, lead: 'triangle', bass: 'pulse', arp: 8, pad: 1, chords: [0, 5, 3, 4, 0, 5, 6, 4],
    mel: ['0---2-3-', '4---3-2-', '0---7-6-', '4-------', '5---4-3-', '2---3-4-', '7-6-4-2-', '0-------'], drums: 'k---s---k-k-s---' },
  workshop: { bpm: 132, root: 60, scale: MAJ, lead: 'square', bass: 'pump', arp: 8, chords: [0, 3, 4, 0, 5, 3, 1, 4],
    mel: ['0-2-4-7-', '6-4-2---', '4-4-5-4-', '2---0---', '0-2-4-7-', '9-7-6-4-', '5-4-2-4-', '0-------'], drums: 'k-h-s-h-k-k-s-h-' },
  savanna: { bpm: 112, root: 50, scale: MAJ, lead: 'triangle', bass: 'walk', arp: 8, chords: [0, 3, 4, 0, 5, 3, 4, 0],
    mel: ['4-4-5-4-', '2-0-2---', '4-4-5-7-', '5-4-2---', '7-7-5-4-', '5-4-2-0-', '2-4-5-4-', '0-------'], drums: 'k-hhs-hhk-hks-hh' },
  venice: { bpm: 104, root: 55, scale: MAJ, lead: 'triangle', bass: 'walk', arp: 16, chords: [0, 4, 0, 4, 3, 0, 4, 0],
    mel: ['7---6-5-', '4---2---', '5---4-2-', '0-------', '7---9-7-', '5---4---', '2-4-5-4-', '0-------'], drums: 'k---h-h-k---h-h-' },
  nyc: { bpm: 124, root: 48, scale: [0, 2, 3, 5, 7, 9, 10], lead: 'square', bass: 'walk', arp: 0, chords: [0, 3, 1, 4, 0, 3, 4, 0],
    mel: ['4-2-4-5-', '4---2---', '0-2-3-4-', '2-------', '7-5-4-2-', '4-5-7---', '5-4-2-1-', '0-------'], drums: 'k-hsk-hsk-hsk-hs' },
  pyramid: { bpm: 100, root: 50, scale: [0, 1, 4, 5, 7, 8, 10], lead: 'square', bass: 'pulse', arp: 8, chords: [0, 1, 0, 6, 0, 1, 5, 4],
    mel: ['0-1-2-1-', '0---4---', '5-4-2-1-', '0-------', '4-5-7-5-', '4---2---', '1-2-1-0-', '0-------'], drums: 'k--hk-s-k--hk-sh' },
  cannery: { bpm: 126, root: 50, scale: MIN, lead: 'square', bass: 'pump', arp: 8, chords: [0, 0, 5, 3, 0, 0, 6, 4],
    mel: ['0-0-4-0-', '7-6-4---', '0-0-4-0-', '3-4-2---', '5-5-4-5-', '7---6-4-', '0-2-3-4-', '7-------'], drums: 'k-hsk-h-k-hsk-hh' },
  dinovalley: { bpm: 96, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], lead: 'triangle', bass: 'drone', arp: 8, pad: 1, chords: [0, 5, 3, 4, 0, 5, 6, 4],
    mel: ['0---4---', '5-4-2---', '0---4-5-', '7-------', '7-5-4-5-', '4---2---', '0-2-4-2-', '0-------'], drums: 't---k-t-t---k-tt' },
  skimountain: { bpm: 128, root: 57, scale: MAJ, lead: 'triangle', bass: 'pump', arp: 16, chords: [0, 4, 5, 3, 0, 4, 3, 4],
    mel: ['4-5-7-9-', '7---4---', '5-7-5-4-', '2-------', '4-5-7-11-'.slice(0, 8), '9---7---', '5-4-2-1-', '0-------'], drums: 'k-hhs-hhk-hhs-hh' },
  paris: { bpm: 116, root: 57, scale: MAJ, lead: 'triangle', bass: 'walk', arp: 0, pad: 1, chords: [0, 5, 1, 4, 0, 5, 3, 4],
    mel: ['4-5-4-2-', '0---4---', '5-4-5-7-', '4-------', '7-9-7-5-', '4---2---', '1-2-4-2-', '0-------'], drums: 'k--hs-h-k--hs-hh' },
  london: { bpm: 112, root: 55, scale: MAJ, lead: 'square', bass: 'pump', arp: 0, chords: [0, 3, 4, 0, 5, 3, 4, 0],
    mel: ['0-2-4-5-', '7---4---', '5-4-2-4-', '0-------', '7-7-9-7-', '5---4---', '2-4-2-1-', '0-------'], drums: 'k-s-k-s-kks-k-ss' },
  midway: { bpm: 132, root: 53, scale: MAJ, lead: 'square', bass: 'pump', arp: 0, chords: [0, 0, 4, 4, 3, 3, 4, 0],
    mel: ['4-5-4-3-', '4---0---', '4-5-4-3-', '4---7---', '6-5-4-3-', '2---5---', '4-3-2-1-', '0-------'], drums: 'k-h-s-h-k-h-s-hh' },
  candy: { bpm: 120, root: 60, scale: MAJ, lead: 'triangle', bass: 'walk', arp: 16, chords: [0, 5, 3, 4, 0, 5, 3, 4],
    mel: ['7-9-7-4-', '5---4---', '2-4-5-7-', '4-------', '9-7-9-11-'.slice(0, 8), '7---5---', '4-5-4-2-', '0-------'], drums: 'k-hhs-h-k-hhs-he' },
  space: { bpm: 116, root: 45, scale: MIN, lead: 'triangle', bass: 'pulse', arp: 16, pad: 1, chords: [0, 5, 2, 6, 0, 5, 2, 4],
    mel: ['4-------', '2---0---', '4-5-4-2-', '1-------', '4-------', '7---6---', '4-5-6-7-', '8-------'], drums: 'k---h-k-s---h-h-' },
};
const noteOf = (sg, d, oct) => { const s = sg.scale, o = Math.floor(d / 7); return sg.root + oct * 12 + s[((d % 7) + 7) % 7] + 12 * o; };
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
let seq = null, mp = null;
function mNote(n, t, dur, type, v, o = {}) {
  const os = AC.createOscillator(), g = AC.createGain();
  os.type = type; os.frequency.setValueAtTime(hz(n), t);
  if (o.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.5; lg.gain.value = 6; l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(t + dur + 0.05); }
  let dest = musBus;
  if (o.lp) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.connect(musBus); dest = f; }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.01)); g.gain.setValueAtTime(v, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  os.connect(g); g.connect(dest); os.start(t); os.stop(t + dur + 0.05);
}
function mDrum(c, t) {
  const w = t - AC.currentTime, b = musBus;
  if (c === 'k' || c === 'x') tone(150, 0.18, { to: 45, v: 0.55, when: w, bus: b });
  if (c === 's') { noise(0.14, { v: 0.22, type: 'bandpass', f0: 1900, f1: 1200, when: w, bus: b }); tone(210, 0.08, { type: 'triangle', v: 0.1, when: w, bus: b }); }
  if (c === 'h' || c === 'x') noise(0.035, { v: 0.07, type: 'highpass', f0: 7000, when: w, bus: b });
  if (c === 'c') noise(0.07, { v: 0.07, type: 'bandpass', f0: 6000, q: 3, when: w, bus: b });
  if (c === 't') tone(115, 0.22, { to: 80, v: 0.4, when: w, bus: b });
  if (c === 'e') noise(0.05, { v: 0.13, type: 'bandpass', f0: 3200, q: 2, when: w, bus: b });
}
function playStep(sg, step, t, spb) {
  const bars = sg.mel.length, bar = Math.floor(step / 16) % bars, s16 = step % 16, ch = sg.chords[bar % sg.chords.length];
  const tri = [ch, ch + 2, ch + 4];
  if (s16 % 2 === 0) { // melody (eighth notes; '=' holds, '-' rests)
    const line = sg.mel[bar], c = line[s16 / 2];
    if (c >= '0' && c <= '9') { let len = 1; while (line[s16 / 2 + len] === '=') len++; mNote(noteOf(sg, +c, 2), t, spb * 2 * len * 0.95, sg.lead, sg.lead === 'square' ? 0.05 : 0.11, { vib: sg.vib }); }
  }
  const bn = noteOf(sg, ch, 0);
  if (sg.bass === 'pump' && s16 % 2 === 0) mNote(bn + (s16 % 4 ? 12 : 0), t, spb * 1.8, 'triangle', 0.16);
  if (sg.bass === 'walk' && s16 % 4 === 0) mNote(s16 % 8 ? noteOf(sg, ch + 4, 0) : bn, t, spb * 3.6, 'triangle', 0.18);
  if (sg.bass === 'drone' && s16 === 0) mNote(bn, t, spb * 15.5, 'triangle', 0.13, { att: 0.08 });
  if (sg.bass === 'pulse' && s16 % 2 === 0) mNote(bn, t, spb * 1.6, 'square', 0.035, { lp: 700 });
  if (sg.arp && s16 % (16 / sg.arp) === 0) { const i = (s16 / (16 / sg.arp)) % 4, d = [0, 1, 2, 1][i]; mNote(noteOf(sg, tri[d], 1) + (sg.arp === 16 ? 12 : 0), t, spb * 0.9, 'square', 0.022, { lp: 2600 }); }
  if (sg.bells && s16 % 4 === 0) mNote(noteOf(sg, tri[(s16 / 4) % 3], 3), t, spb * 3, 'sine', 0.05);
  if (sg.pad && s16 === 0) for (const d of tri) mNote(noteOf(sg, d, 1), t, spb * 16, 'sawtooth', 0.018, { lp: 900, att: 0.4 });
  const dc = sg.drums[s16]; if (dc && dc !== '-') mDrum(dc, t);
  if (sg.bells && s16 % 2 === 1) noise(0.05, { v: 0.035, type: 'highpass', f0: 8000, when: t - AC.currentTime, bus: musBus });
}
function musicTick() {
  if (!seq || !AC) return;
  const sg = seq.sg, spb = 60 / sg.bpm / 4;
  if (seq.next < AC.currentTime) seq.next = AC.currentTime + 0.02;
  while (seq.next < AC.currentTime + 0.15) { playStep(sg, seq.step, seq.next, spb); seq.next += spb; seq.step = (seq.step + 1) % (sg.mel.length * 16); }
}
function startMusic() {
  if (!save.music || !AC || seq || mp) return;
  if (CFG.music === 'midi' && typeof MidiPlayer !== 'undefined' && window.MUSIC_B64) { startMidi(); return; }
  const id = state === 'title' ? 'title' : WID;
  seq = { sg: SONGS[id] || SONGS.meadow, step: 0, next: AC.currentTime + 0.05, timer: setInterval(musicTick, 25) };
}
function stopMusic() {
  if (seq) { clearInterval(seq.timer); seq = null; }
  if (mp) { try { mp.stop(); } catch (e) {} mp = null; }
}
// your own music.mid (when music: "midi" in config.js)
function startMidi() {
  try {
    const buf = Uint8Array.from(atob(window.MUSIC_B64), c => c.charCodeAt(0)).buffer;
    mp = new MidiPlayer.Player(ev => {
      if (!(ev.name === 'Note on' && ev.velocity > 0) || !save.music) return;
      if (ev.channel === 10) { noise(0.06, { v: 0.1, type: 'highpass', f0: 5000, bus: musBus }); return; }
      mNote(ev.noteNumber, AC.currentTime, 0.3, 'triangle', 0.4 * ev.velocity / 127);
    });
    mp.on('endOfFile', () => { stopMusic(); setTimeout(startMusic, 60); });
    mp.loadArrayBuffer(buf); mp.play();
  } catch (e) { mp = null; }
}

/* ================= three.js setup ================= */
const Z = 2, U = 42, LW = U * Z, COLS = 17, MID = 8, HALF_U = U * COLS / 2, HALF = HALF_U * Z;
const TOP = { grass: 3, road: 0, chase: 0, rail: 1, river: -3, crater: 3, rocket: 1, lava: -3, wall: 3, belt: 3, press: 3, trap: 3, exit: 3, backwall: 3 };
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

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 12000); // the camera sits far back so tall things near the bottom of the screen are never cut off
camera.rotation.set(50 * PI / 180, 20 * PI / 180, 10 * PI / 180);
const CAM_ROT = camera.rotation.clone(); // the normal view angle: previews always use this, never Ski Mountain's tilted one
const CAM_D = 1800, CAM_Y0 = -Math.tan(camera.rotation.x) * CAM_D, CAM_X0 = Math.tan(camera.rotation.y) * Math.sqrt(CAM_D ** 2 + CAM_Y0 ** 2);
const camT = { x: 0, y: 0 };

const hemi = new THREE.HemisphereLight(0xffffff, 0x8fa36a, 0.62); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dc, 0.72);
sun.castShadow = true;
sun.shadow.mapSize.set(R1 ? 1024 : 2048, R1 ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -1000, right: 1000, top: 1000, bottom: -1000, near: 1, far: 2600 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.2;
scene.add(sun, sun.target);

const SUN_OFF = new THREE.Vector3(-220, -260, 520), SN_R = new THREE.Vector3(), SN_U = new THREE.Vector3(), SN_P = new THREE.Vector3(), SN_F = new THREE.Vector3();
function fitShadow() { // size the shadow area so it always covers the whole screen (and a bit more), at any screen size
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  camera.position.set(CAM_X0, CAM_Y0, CAM_D); camera.updateMatrixWorld(true);
  const lc = new THREE.OrthographicCamera(); lc.position.copy(SUN_OFF); lc.lookAt(0, 0, 0); lc.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(lc.matrixWorld).invert(), ray = new THREE.Ray(), v = new THREE.Vector3(), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const nx of [-1, 1]) for (const ny of [-1, 1]) for (const hz of [-40, 0, 260]) { // ground level and the tops of tall things
    v.set(nx * 1.15, ny * 1.15, -1).unproject(camera); ray.origin.copy(v); ray.direction.set(0, 0, -1).transformDirection(camera.matrixWorld);
    pl.constant = -hz; if (!ray.intersectPlane(pl, v)) continue;
    v.applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  camera.position.set(cx, cy, cz); camera.updateMatrixWorld(true);
  if (x0 > x1) return;
  Object.assign(sun.shadow.camera, { left: x0 - 80, right: x1 + 80, bottom: y0 - 80, top: y1 + 80 });
  sun.shadow.camera.updateProjectionMatrix();
}
function snapSun(x, y) { // move the shadow only in whole shadow-pixel steps, so shadow edges don't shimmer while you move
  const cam = sun.shadow.camera, tex = Math.max((cam.right - cam.left) / sun.shadow.mapSize.x, (cam.top - cam.bottom) / sun.shadow.mapSize.y);
  cam.updateMatrixWorld(true); SN_R.setFromMatrixColumn(cam.matrixWorld, 0).normalize(); SN_U.setFromMatrixColumn(cam.matrixWorld, 1).normalize(); SN_F.setFromMatrixColumn(cam.matrixWorld, 2).normalize();
  SN_P.set(x, y, 0);
  const a = Math.round(SN_P.dot(SN_R) / tex) * tex, b = Math.round(SN_P.dot(SN_U) / tex) * tex, c = SN_P.dot(SN_F);
  SN_P.copy(SN_R).multiplyScalar(a).addScaledVector(SN_U, b).addScaledVector(SN_F, c);
  sun.target.position.copy(SN_P); sun.position.copy(SN_P).add(SUN_OFF);
}
const GEO = {}, MAT = {};
const geo = (w, d, h) => GEO[w + '|' + d + '|' + h] || (GEO[w + '|' + d + '|' + h] = new THREE.BoxGeometry(w * Z, d * Z, h * Z));
const cyl = (r, h, s = 16) => GEO['c' + r + '|' + h + '|' + s] || (GEO['c' + r + '|' + h + '|' + s] = new THREE.CylinderGeometry(r * Z, r * Z, h * Z, s));
function mat(c, o) { const k = c + (o ? JSON.stringify(o) : ''); return MAT[k] || (MAT[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}))); }
const seeThru = q => (Array.isArray(q) ? q : [q]).some(t => t.transparent && t.opacity < 0.95); // glass, ghosts, wings: they would throw solid shadows
function box(p, w, d, h, c, x, y, z, o) {
  const m = new THREE.Mesh(geo(w, d, h), (o && o.mat) || mat(c, o && o.m));
  m.position.set(x * Z, y * Z, z * Z);
  m.castShadow = !(o && o.ns) && !seeThru(m.material); m.receiveShadow = !!(o && o.rs);
  p.add(m); return m;
}

/* ================= characters ================= */
/* Every character is built from boxes (sizes in "units"; 1 unit = 2 world pixels).
   Each one also stores anchor points (head top, face front, neck, body, back) so gear fits it. */
function rigged() {
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  root.userData = { rig, legs: [], wings: [], hat: [], spin: [], twist: [], flame: [], float: false, A: null };
  return root;
}
function leg(r, x, y, h, c, foot, fw = 3, fd = 4) {
  const g = new THREE.Group(); g.position.set(x * Z, y * Z, h * Z); r.userData.rig.add(g);
  box(g, 2, 2, h, c, 0, 0, -h / 2);
  if (foot) box(g, fw, fd, 1, foot, 0, fd / 2 - 1.2, -h + 0.5);
  g.userData.h = h; r.userData.legs.push(g); return g;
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
function SnowboarderBuddy() { // rides a snowboard everywhere; hops (ollies) when standing still
  const r = rigged(), g = r.userData.rig, J = 0x2ec4b6, P = 0x3a3a44;
  const bd = new THREE.Group(); bd.rotation.z = PI / 2; g.add(bd); box(bd, 12, 26, 1.6, 0xff5d7a, 0, 0, 0.8); box(bd, 10, 22, 0.4, 0xffffff, 0, 0, 1.8, { ns: 1 }); for (const y of [-11, 11]) box(bd, 10, 4, 1.6, 0xff5d7a, 0, y + Math.sign(y) * 2, 1.6);
  r.userData.board = { g: bd, y: 0, side: 8, len: 34 };
  for (const y of [-5, 5]) { box(bd, 4.4, 4.4, 2, 0x1d1d26, 0, y, 3); box(bd, 3.8, 3.8, 8, P, 0, y * 0.8, 7.5); } /* boots on the board: his stance turns with it */
  box(g, 11, 10, 11, J, 0, 0, 16); box(g, 11.4, 10.4, 1.4, 0x1d1d26, 0, 0, 11, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 3, 3, 9, J, k * 7, 0, 16); box(g, 3, 3.4, 2.4, 0x1d1d26, k * 7, 0, 11); }
  box(g, 9, 8, 8, 0xf2c9a0, 0, 0, 26); frontEyes(g, 2, 4.1, 27, 0.65);
  hatBox(r, 10, 9, 4, 0xff9f1c, 0, 0, 31.5); hatBox(r, 3, 3, 3, 0xffffff, 0, 0, 35); hatBox(r, 9, 1, 2.4, 0x1d1d26, 0, 4.4, 28.6, { ns: 1 }); // beanie and goggles
  return A(r, [0, 0, 30, 9, 8], [4.1, 27, 9], [0, 21.4, 11, 10], [0, 16, 11, 10, 11], [-5, 17, 11]);
}
function SkierBuddy() { // a skier on two skis, a pole in each hand
  const r = rigged(), g = r.userData.rig, J = 0xe63946;
  const skis = []; for (const x of [-3, 3]) { const sk = new THREE.Group(); sk.position.set(x * Z, 0, 0.6 * Z); g.add(sk); box(sk, 3, 28, 1, 0x1d5fd8, 0, 2, 0); box(sk, 3, 3, 2, 0x1d5fd8, 0, 15.4, 1); sk.userData.side = Math.sign(x); sk.userData.pz = Math.atan2(2.9, 16); skis.push(sk);
    box(g, 4, 6, 4, 0x1d1d26, x, 0, 3); box(g, 3.4, 3.4, 7, 0x1d1d26, x, 0, 8.5); } r.userData.skis = skis;
  box(g, 11, 9, 10, J, 0, 0, 16.5); box(g, 11.4, 9.4, 1.4, 0xffffff, 0, 0, 18, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 3, 3, 9, J, k * 7, 0, 16); box(g, 3.2, 3.4, 2.4, 0x1d1d26, k * 7, 0, 11.4); const p = box(g, 0.8, 0.8, 20, 0x9aa0a8, k * 7.6, -1, 8); p.rotation.x = 0.25; box(g, 3, 3, 0.6, 0x1d1d26, k * 7.6, -3.4, 0.6, { ns: 1 }); }
  box(g, 8, 8, 8, 0xf2c9a0, 0, 0, 25.5); frontEyes(g, 2, 4.1, 26.5, 0.65);
  hatBox(r, 9.4, 9.4, 4, 0xffffff, 0, -0.2, 31); hatBox(r, 9.6, 1, 2.6, 0xff9f1c, 0, 4.3, 28.2, { ns: 1, m: { emissive: 0x553300 } }); // helmet and goggles
  return A(r, [0, 0, 29.5, 8, 8], [4.1, 26.5, 8], [0, 21.4, 11, 9], [0, 16.5, 11, 9, 10], [-4.5, 17, 11]);
}
function GrizzlyBear() { // a big brown grizzly with a shoulder hump
  const r = rigged(), g = r.userData.rig, B = 0x7a4e2c, B2 = 0x5e3a20;
  legs4(r, B2, 5, 5, 4.5, -6, 0x3a2414);
  box(g, 16, 22, 13, B, 0, -1, 11.5); box(g, 14, 8, 6, B2, 0, 4, 19);
  box(g, 11, 10, 9, B, 0, 13, 15.5); box(g, 6, 4, 4, 0xa8784a, 0, 19, 14); box(g, 2.6, 1, 1.8, 0x1d1d26, 0, 21, 15.6, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 2.6, 2, 2.6, B2, k * 4, 11, 21.2); box(g, 1.4, 0.4, 1.4, 0x3a2414, k * 4, 12, 21.2, { ns: 1 }); }
  frontEyes(g, 2.8, 18, 17.4, 0.7); box(g, 3, 2, 3, B, 0, -12.5, 15);
  return A(r, [0, 13, 20, 11, 10], [18, 17.4, 11], [13, 12, 11.4, 10.4], [-1, 11.5, 16, 22, 13], [-2, 18, 12, 1]);
}
function Salamander() { // a fire salamander: glossy black with yellow spots, a long tail
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26, Y = 0xffd23f;
  for (const [x, y] of [[-6, 5], [6, 5], [-6, -6], [6, -6]]) { leg(r, x, y, 2.5, K, K, 3, 3); }
  box(g, 10, 22, 6, K, 0, 0, 6); box(g, 9, 9, 5.5, K, 0, 14, 6.5); box(g, 6, 12, 4, K, 0, -16, 5); box(g, 4, 8, 3, K, 0, -25, 4.5);
  for (const [x, y, z] of [[-3, 6, 9.2], [3, -2, 9.2], [-2.5, -8, 9.2], [2.5, 12, 9.4], [-2, 16, 9.4], [1.5, -16, 7.2], [-1, -24, 6.2], [4.6, 3, 7], [-4.6, -5, 7]]) box(g, 2.4, 2.4, 0.6, Y, x, y, z, { ns: 1 });
  box(g, 9.4, 4, 1, 0xff7a1a, 0, 18.4, 4.4, { ns: 1 }); const tg = box(g, 1.2, 5, 0.6, 0xff4a6a, 0, 19, 5); tg.visible = false; r.userData.tongue = tg;
  for (const k of [-1, 1]) { box(g, 3, 3, 3, K, k * 3.2, 15, 10); box(g, 2.2, 1, 2.2, 0xffffff, k * 3.2, 16.6, 10.4, { ns: 1 }); box(g, 1.2, 0.6, 1.2, K, k * 3.2, 17.2, 10.6, { ns: 1 }); }
  return A(r, [0, 14, 11.5, 9, 9], [18.4, 9, 9], [0, 9, 10, 9], [0, 6, 10, 22, 6], [0, 9.2, 10, 1]);
}
function MiniEiffel() { // a little Eiffel Tower on tiptoes, lit with sparkling lights
  const r = rigged(), g = r.userData.rig, I = 0x8a6a4a, I2 = 0x6e5236, sp = new THREE.MeshLambertMaterial({ color: 0xfff6c8, emissive: 0 });
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const l = box(g, 3, 3, 14, I, x * 6.5, y * 6.5, 7); l.rotation.y = -x * 0.32; l.rotation.x = y * 0.32; box(g, 4.4, 4.4, 1.6, I2, x * 8.6, y * 8.6, 0.8); }
  box(g, 16, 16, 2, I2, 0, 0, 14.5); for (let x = -6; x <= 6; x += 4) box(g, 1, 16.4, 1.4, I, x, 0, 13, { ns: 1 });           // the first floor
  const arch = box(g, 10, 0.6, 3, I2, 0, 7.8, 10.5, { ns: 1 });
  box(g, 9, 9, 12, I, 0, 0, 21.5); for (let z = 17; z <= 26; z += 3) box(g, 9.4, 9.4, 0.6, I2, 0, 0, z, { ns: 1 });                 // up to the second floor
  box(g, 11, 11, 1.6, I2, 0, 0, 28.2); box(g, 5, 5, 12, I, 0, 0, 35); box(g, 3, 3, 8, I, 0, 0, 45); box(g, 5.6, 5.6, 2, I2, 0, 0, 42); box(g, 1, 1, 7, 0xd9d9d9, 0, 0, 52.5);
  frontEyes(g, 2.2, 4.6, 22, 0.75); box(g, 3, 0.4, 0.6, 0x3a2414, 0, 4.7, 19.5, { ns: 1 });
  const dots = []; for (const [x, y, z] of [[0, 8.2, 15], [-7, 8.2, 14.6], [7, 8.2, 14.6], [0, 4.8, 28.6], [-5, 5.8, 28.6], [5, 5.8, 28.6], [0, 2.7, 36], [0, 2.7, 40], [0, 1.7, 46], [-2.6, 0, 33], [2.6, 0, 33], [0, 0.6, 55]])
    dots.push(box(g, 1.2, 1.2, 1.2, 0, x, y, z, { mat: sp.clone(), ns: 1 }));
  r.userData.sparkle = dots;
  return A(r, [0, 0, 49, 3, 3], [4.6, 22, 9], [0, 28.2, 11, 11], [0, 21.5, 9, 9, 12], [-4.6, 22, 9]);
}
function Mime() { // a French mime: white face, beret, striped shirt, white gloves, braces
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26, Wt = 0xf6f6f6;
  leg(r, -3, 0, 7, K, K, 3.6, 5); leg(r, 3, 0, 7, K, K, 3.6, 5);
  box(g, 12, 9, 12, Wt, 0, 0, 13); for (const z of [8.6, 11.4, 14.2, 17]) box(g, 12.4, 9.4, 1.4, K, 0, 0, z, { ns: 1 });           // the stripes
  for (const k of [-1, 1]) box(g, 1.4, 9.6, 12, 0xd62828, k * 3, 0, 13, { ns: 1 });                                                  // red braces
  for (const k of [-1, 1]) { wing(r, g, 3, 3.4, 9, Wt, k * 7.5, 0, 13.5); box(g, 3.6, 3.8, 3, 0xffffff, k * 7.5, 0, 8, { m: { emissive: 0x333333 } }); }
  box(g, 9, 8, 9, 0xffffff, 0, 0, 24); frontEyes(g, 2.2, 4.1, 25.6, 0.7); for (const k of [-1, 1]) box(g, 0.5, 0.4, 2.6, K, k * 2.2, 4.1, 28, { ns: 1 }); // white face, eyebrows
  box(g, 3, 0.5, 1.2, 0xd62828, 0, 4.1, 21.8, { ns: 1 }); box(g, 0.6, 0.4, 2, K, -2.6, 4.1, 23.4, { ns: 1 });                         // red lips, a painted tear
  hatBox(r, 11, 10, 2.6, K, 0.8, -0.4, 29.6); hatBox(r, 1, 1, 2, K, 0.8, -0.4, 31.8);                                                   // the beret
  return A(r, [0, 0, 28.5, 9, 8], [4.1, 25.6, 9], [0, 19, 12, 9], [0, 13, 12, 9, 12], [-4.5, 13, 12]);
}
function Emu() { // a tall shaggy emu: long legs, fluffy brown body, a long blue-grey neck
  const r = rigged(), g = r.userData.rig, B = 0x7a5a3a, B2 = 0x5a4028, N = 0x6a8aa8;
  leg(r, -3, 0, 16, 0x8a8a7a, 0x6a6a5a, 3.4, 5.4); leg(r, 3, 0, 16, 0x8a8a7a, 0x6a6a5a, 3.4, 5.4);
  box(g, 14, 18, 11, B, 0, -1, 21.5); for (const [x, y, z] of [[-6, -6, 17], [6, -3, 18], [-5, 4, 25], [5, -8, 25], [0, -10, 20], [-6, 0, 21], [6, 5, 21]]) box(g, 4, 5, 4, B2, x, y, z, { ns: 1 }); // shaggy feathers
  const nk = new THREE.Group(); nk.position.set(0, 7 * Z, 25 * Z); g.add(nk); r.userData.neck = nk;
  box(nk, 4.6, 4.6, 7, B, 0, 0, 3); box(nk, 3.8, 3.8, 8, N, 0, 1.4, 10); box(nk, 3.4, 3.4, 6, N, 0, 2.4, 17);
  box(nk, 6, 7, 5, B2, 0, 4.4, 22.4); box(nk, 3, 4, 2, 0x3a3a3a, 0, 9, 21.6); sideEyes(nk, 6, 5.6, 23.4);
  return A(r, [0, 11.4, 50, 6, 7], [16, 48.4, 6], [8.4, 34, 5, 5], [-1, 21.5, 14, 18, 11], [-9.6, 23, 14]);
}
function Sabretooth() { // a sabre-toothed cat: tawny coat, two great curved fangs, a stubby tail
  const r = rigged(), g = r.userData.rig, T = 0xc89a5a, T2 = 0xa87a44, W = 0xfff3e0;
  legs4(r, T, 6, 5, 6, -6, T2);
  box(g, 15, 22, 12, T, 0, -1, 12); for (const [x, y] of [[-7.6, -4], [7.6, 2], [-7.6, 6], [7.6, -8]]) box(g, 0.6, 3, 5, T2, x, y, 13, { ns: 1 }); // faint spots
  box(g, 13, 11, 10, T, 0, 13, 17); box(g, 8, 4, 4, W, 0, 19, 13.6); box(g, 2.6, 1, 1.6, 0x3a2a1a, 0, 20.6, 15.6, { ns: 1 });
  for (const s of [-1, 1]) { const f = box(g, 1.6, 1.6, 8, 0xfffaf0, s * 2.2, 20, 9.4); f.rotation.x = -0.18; box(g, 3, 2, 3, T, s * 4.4, 11, 23.4); box(g, 1.6, 0.4, 1.6, T2, s * 4.4, 12.1, 23.4, { ns: 1 }); }
  frontEyes(g, 3, 18.6, 19.4, 0.8); box(g, 9, 0.6, 1, 0x3a2a1a, 0, 18.7, 21.8, { ns: 1 });
  box(g, 3, 3, 4, T2, 0, -13, 16);
  return A(r, [0, 13, 22, 13, 11], [18.6, 19.4, 13], [13, 13, 13.4, 11.4], [-1, 12, 15, 22, 12], [-2, 17, 13, 1]);
}
function LongRooster() { // a rooster with a normal neck that stretches very, very long when it crows
  const r = rigged(), g = r.userData.rig, W = 0xf4efe4, O = 0xd96a1a, R = 0xd62828;
  leg(r, -3, 0, 7, 0xf2b70a, 0xf2b70a, 3.4, 4.4); leg(r, 3, 0, 7, 0xf2b70a, 0xf2b70a, 3.4, 4.4);
  box(g, 13, 15, 11, W, 0, -1, 12.5); wing(r, g, 2, 9, 7, 0xe8dfcc, -7.6, -1, 13); wing(r, g, 2, 9, 7, 0xe8dfcc, 7.6, -1, 13);
  for (let k = 0; k < 4; k++) { const t = box(g, 2, 3, 12 - k * 2, k % 2 ? 0x1d3a2a : 0x1d1d26, (k - 1.5) * 2.4, -10 - k * 0.6, 20 + k); t.rotation.x = -0.5 - k * 0.12; } /* the tail feathers */
  const nk = new THREE.Group(); nk.position.set(0, 4.5 * Z, 16.5 * Z); g.add(nk); r.userData.neck = nk;            /* the neck: only this part stretches */
  box(nk, 5, 5, 7.5, O, 0, 0, 3.75); for (const z of [1.5, 4, 6.5]) box(nk, 5.3, 5.3, 1, 0xe8822a, 0, 0, z, { ns: 1 });
  const hd = new THREE.Group(); g.add(hd); r.userData.headG = hd;                                                   /* the whole head rides on top of the neck */
  box(hd, 7, 8, 7, W, 0, 5, 27.5); box(hd, 3.4, 3, 2.4, 0xf2b70a, 0, 10, 27.4); box(hd, 2, 2.4, 3.6, R, 0, 8.4, 24.4); /* head, beak, wattle */
  for (const [w, d, h, y, z] of [[2.2, 7, 4, 5, 32.6], [2.2, 3, 3, 8, 31.8]]) r.userData.hat.push(box(hd, w, d, h, R, 0, y, z)); /* the comb */
  sideEyes(hd, 7, 6.6, 28.6);
  return A(r, [0, 5, 31, 7, 8], [9, 28.6, 7], [4.5, 21, 5.4, 5.4], [-1, 12.5, 13, 15, 11], [-8.6, 13, 13]);
}
function Platypus() { // a platypus: a duck's bill, a beaver's tail, webbed feet
  const r = rigged(), g = r.userData.rig, B = 0x7a5232, B2 = 0x5e3e24, Bl = 0x3a3e48;
  for (const [x, y] of [[-5, 5], [5, 5], [-5, -5], [5, -5]]) leg(r, x, y, 2.6, B2, Bl, 4.4, 4.6);
  box(g, 13, 20, 7, B, 0, 0, 6); box(g, 11, 6, 6, B, 0, 11, 7); box(g, 9, 9, 2.4, Bl, 0, 17, 6); box(g, 10, 1, 1.6, 0x2a2e36, 0, 12.6, 6.6, { ns: 1 });
  sideEyes(g, 11, 12, 8.8, 0.8);
  const tl = new THREE.Group(); tl.position.set(0, -10 * Z, 5 * Z); g.add(tl); box(tl, 11, 11, 2.4, B2, 0, -5, 0); for (let y = -9; y < 0; y += 2.5) box(tl, 11.4, 0.4, 2.6, 0x4a3018, 0, y, 0, { ns: 1 }); r.userData.tail = tl;
  return A(r, [0, 11, 10, 11, 6], [14.2, 8.4, 11], [8, 8, 11.4, 6.4], [0, 6, 13, 20, 7], [0, 9.6, 13, 1]);
}
function FriedChicken() { // a ready-to-eat fried chicken: golden and crunchy, on two drumstick legs
  const r = rigged(), g = r.userData.rig, Gd = 0xc8861e, Gd2 = 0xa86410, Gd3 = 0xe0a03a;
  for (const x of [-4, 4]) { const lg = leg(r, x, 0, 7, Gd2, 0xf4ecdc, 3.4, 3.4); box(lg, 4.6, 4.6, 5, Gd, 0, 0, -3); }
  box(g, 16, 17, 12, Gd, 0, 0, 13); box(g, 13, 13, 4, Gd3, 0, 0, 20.6);
  for (let k = 0; k < 26; k++) { const a = k * 2.4, z = 8 + (k * 7 % 14), sx = Math.cos(a), sy = Math.sin(a); box(g, 2.4, 2.4, 2, k % 3 ? Gd2 : Gd3, sx * 8.2, sy * 8.7, z, { ns: 1 }); } // the crispy, crunchy coating
  for (const s of [-1, 1]) { wing(r, g, 3, 8, 6, Gd2, s * 9.4, 0, 14); }
  frontEyes(g, 2.6, 8.6, 16.6, 0.8); box(g, 3, 0.4, 0.8, 0x5a3008, 0, 8.6, 13.4, { ns: 1 });
  return A(r, [0, 0, 22.6, 13, 13], [8.6, 16.6, 12], [0, 19, 13, 13], [0, 13, 16, 17, 12], [-8.6, 14, 16]);
}
function RoastTurkey() { // a cooked turkey: golden and glistening, no head, strutting on its drumsticks and swinging its wings like arms
  const r = rigged(), g = r.userData.rig, Br = 0xb8661e, Br2 = 0x9a4e14, sh = { m: { shininess: 80, specular: 0x664422 } };
  for (const x of [-4.5, 4.5]) { const lg = leg(r, x, 0, 11, 0xf4ecdc, 0xffffff, 4, 4); box(lg, 5, 5.4, 5, Br, 0, 0, -2, sh); box(lg, 4.4, 4.4, 1.4, 0xffffff, 0, 0, -10, { ns: 1 }); } /* drumstick legs: meaty tops, bare bones, paper frills at the feet */
  box(g, 17, 19, 11, Br, 0, 0, 16, sh); box(g, 13, 15, 3, 0xc87a2a, 0, 0, 22.6, sh); box(g, 11, 3, 7, Br2, 0, -10.2, 17, sh);
  box(g, 8, 3, 5, Br2, 0, 9.8, 19.5, sh); box(g, 4, 0.5, 2.6, 0x4a1e04, 0, 11.4, 20, { ns: 1 });                       /* where the head used to be */
  for (const s of [-1, 1]) wing(r, g, 3, 7, 10, Br2, s * 10, 1, 16.5);                                                 /* wings, swung like arms */
  return A(r, [0, 0, 24.1, 13, 15], [9.8, 19, 12], [6, 22, 10, 8], [0, 16, 17, 19, 11], [-9.7, 17, 17]);
}
/* ---------- new animals ---------- */
function Skunk() { /* a skunk: black with a white stripe and a big bushy tail it raises to make a stink */
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26, Wt = 0xf4f4f4;
  legs4(r, K, 4, 4, 4, -4);
  box(g, 12, 16, 9, K, 0, -1, 8.5); box(g, 3, 15, 0.8, Wt, 0, -2, 13.3, { ns: 1 });
  box(g, 10, 8, 8, K, 0, 10, 11); box(g, 4, 3, 3, K, 0, 15, 9.5); box(g, 1.6, 0.8, 1.2, 0xf06292, 0, 16.6, 10.4, { ns: 1 }); box(g, 2, 8.4, 0.8, Wt, 0, 10, 15.3, { ns: 1 });
  for (const s of [-1, 1]) box(g, 2.4, 1.6, 2.4, K, s * 3.6, 9, 16);
  frontEyes(g, 2.4, 14, 12.4, 0.75);
  const tl = new THREE.Group(); tl.position.set(0, -8 * Z, 11 * Z); tl.rotation.x = -0.35; g.add(tl); r.userData.tail = tl;
  box(tl, 8, 6, 12, K, 0, -3, 6); box(tl, 9, 7, 6, K, 0, -2, 13); box(tl, 2.6, 7.2, 17, Wt, 0, -2.6, 8.4, { ns: 1 });
  return A(r, [0, 10, 15, 10, 8], [14, 12.4, 10], [8, 12, 10.4, 8.4], [-1, 8.5, 12, 16, 9], [-2, 13, 12, 1]);
}
function Armadillo() { /* an armadillo: a banded shell, a long snout and big ears; it rolls up into a ball */
  const r = rigged(), g = r.userData.rig, S = 0xa89478, S2 = 0x8a765c, Sk = 0xd8b8a0;
  legs4(r, Sk, 3, 4, 4, -4);
  box(g, 13, 18, 9, S, 0, -1, 7.5); for (let y = -7; y <= 5; y += 3) box(g, 13.4, 1, 9.4, S2, 0, y, 7.7, { ns: 1 }); box(g, 11, 16, 2, S, 0, -1, 12.6);
  box(g, 7, 6, 6, Sk, 0, 10, 7); box(g, 3, 6, 3, Sk, 0, 15, 6); box(g, 1.6, 0.6, 1, 0x5a3a2a, 0, 18.1, 6.4, { ns: 1 });
  for (const s of [-1, 1]) box(g, 1, 2.4, 4, Sk, s * 2.4, 8.4, 11.6);
  sideEyes(g, 7, 11.6, 8.4, 0.7);
  const tl = box(g, 2, 9, 2, S2, 0, -13, 5); tl.rotation.x = 0.25;
  return A(r, [0, 10, 10, 7, 6], [13, 8.4, 7], [8, 10, 8, 6], [-1, 7.5, 13, 18, 9], [-1, 13.6, 11, 1]);
}
function Pufferfish() { /* a pufferfish: round, spotted and spiky; it puffs itself up */
  const r = rigged(), g = r.userData.rig, Y = 0xe8c860, Wb = 0xf6f0dc, Br = 0x8a6a3a, Sp = 0xc8a040;
  const bd = new THREE.Group(); bd.position.z = 9 * Z; g.add(bd); r.userData.puff = bd;
  box(bd, 14, 15, 13, Y, 0, 0, 0); box(bd, 12, 13, 1.6, Wb, 0, 0, -6.4);
  for (let k = 0; k < 20; k++) { const a = k * 2.4, e = ((k * 7) % 5 - 2) * 2.6, ry = Math.sin(a) * 8.2, rx = Math.cos(a) * 7.7; if (ry > 6 && Math.abs(rx) < 4 && e > -2) continue; box(bd, 1.2, 1.2, 1.2, Sp, rx, ry, e, { ns: 1 }); }
  for (let k = 0; k < 6; k++) box(bd, 1.2, 1.2, 1.4, Sp, ((k * 5) % 11) - 5, ((k * 7) % 11) - 6, 7.1, { ns: 1 });
  for (const [x, y] of [[-4, -3], [3, 2], [-2, 4], [5, -4], [0, -6]]) box(bd, 1.6, 1.6, 0.4, Br, x, y, 6.6, { ns: 1 });
  box(bd, 4, 1, 2.4, 0xd88a5a, 0, 7.8, -1.4);
  for (const s of [-1, 1]) { box(bd, 0.6, 3, 2.8, 0x1d1d26, s * 7.2, 4, 2); box(bd, 0.7, 1, 1, 0xffffff, s * 7.3, 4.6, 2.9, { ns: 1 }); wing(r, bd, 1, 4, 4, Sp, s * 7.6, -2, -1); }
  box(bd, 2, 5, 7, Sp, 0, -9.5, 0);
  return A(r, [0, 0, 15.5, 14, 15], [7.5, 11, 14], [0, 9, 14, 15], [0, 9, 14, 15, 13], [-7.5, 11, 14]);
}
function Chameleon() { /* a chameleon: a curly tail, turret eyes and a long sticky tongue; it changes colour */
  const r = rigged(), g = r.userData.rig, C = 0x5cb85c, mats = [];
  const B = (w, d, h, c, x, y, z) => { const m = box(g, w, d, h, c, x, y, z, { mat: new THREE.MeshLambertMaterial({ color: c }) }); m.material.userData.c0 = c; m.material.userData.o = mats.length * 0.07; mats.push(m.material); return m; };
  for (const [x, y] of [[-4, 4], [4, 4], [-4, -4], [4, -4]]) leg(r, x, y, 5, 0x4a9a4a, 0x3a7a3a, 2.6, 2.4);
  B(10, 16, 9, C, 0, 0, 10); B(2, 15, 2, 0x4a9a4a, 0, 0, 15.4); for (const y of [-5, 0, 5]) B(10.4, 1.4, 6, 0x9ad89a, 0, y, 10);
  B(8, 8, 8, C, 0, 10, 11.5); B(4, 6, 3, 0x4a9a4a, 0, 8, 16.5);
  for (const s of [-1, 1]) { B(2.6, 3.4, 3.4, 0x8ad08a, s * 4.6, 11, 13); box(g, 0.6, 1.4, 1.4, 0x1d1d26, s * 6, 11.6, 13.4, { ns: 1 }); }
  box(g, 6, 0.4, 0.6, 0x2a5a2a, 0, 14.1, 9.6, { ns: 1 });
  B(3, 6, 3, C, 0, -10, 10); B(3, 3, 5, C, 0, -13.5, 8); B(3, 4, 3, C, 0, -12.5, 5); B(3, 3, 3, C, 0, -10.5, 6.4);
  const tg = box(g, 1.4, 1, 1.4, 0xf06292, 0, 14.5, 10.4, { ns: 1 }); r.userData.tongue = tg; r.userData.chamMats = mats;
  return A(r, [0, 10, 18, 8, 8], [14, 13, 8], [8, 13, 8.4, 8.4], [0, 10, 10, 16, 9], [-1, 14.5, 10, 1]);
}
function Woodpecker() { /* a woodpecker: black and white with a red cap; it drums its beak like a jackhammer */
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26, Wt = 0xf4f4f4, R = 0xd62828;
  leg(r, -2.5, 0, 5, 0x5a5a5a, 0x5a5a5a, 3, 3.6); leg(r, 2.5, 0, 5, 0x5a5a5a, 0x5a5a5a, 3, 3.6);
  box(g, 10, 12, 11, K, 0, -1, 10.5); box(g, 7, 2, 8, Wt, 0, 5.2, 10, { ns: 1 });
  for (const s of [-1, 1]) { wing(r, g, 1.6, 9, 8, K, s * 5.6, -1, 11); for (const z of [8.5, 11, 13.5]) box(g, 1.8, 7, 0.8, Wt, s * 5.7, -1, z, { ns: 1 }); }
  box(g, 8, 8, 8, K, 0, 3, 20); box(g, 8.4, 7, 2.4, R, 0, 2, 24.6); box(g, 8.4, 4, 2, Wt, 0, 4, 18.6, { ns: 1 });
  box(g, 2, 7, 2, 0x6a6a6a, 0, 10, 20); sideEyes(g, 8, 5, 21, 0.8);
  const tl = box(g, 4, 8, 2, K, 0, -9, 8); tl.rotation.x = 0.6;
  return A(r, [0, 3, 25.8, 8, 8], [7, 21, 8], [2, 16, 8, 8], [-1, 10.5, 10, 12, 11], [-6.5, 11, 10]);
}
function Aardvark() { /* an aardvark: a pig's snout, a rabbit's ears and a long sticky tongue for ants */
  const r = rigged(), g = r.userData.rig, C = 0xc8a898, C2 = 0xa88878;
  legs4(r, C2, 5, 4.5, 5, -5, 0x5a4a3a);
  box(g, 13, 20, 11, C, 0, -1, 11); box(g, 9, 8, 8, C, 0, 12, 12); box(g, 5, 8, 4, C, 0, 19, 10.4); box(g, 4.4, 0.6, 3.4, 0xe0b0a8, 0, 23.2, 10.4, { ns: 1 });
  for (const s of [-1, 1]) { box(g, 0.8, 0.5, 0.8, 0x5a3a3a, s, 23.6, 10.6, { ns: 1 }); const e = box(g, 2, 1.4, 8, C2, s * 3, 9, 19); e.rotation.y = s * 0.25; }
  sideEyes(g, 9, 14, 14, 0.7);
  const tl = box(g, 3.4, 12, 3.4, C2, 0, -14, 9); tl.rotation.x = 0.4;
  const tg = box(g, 1, 1, 0.8, 0xf06292, 0, 23.4, 8.8, { ns: 1 }); r.userData.tongue = tg;
  return A(r, [0, 12, 16, 9, 8], [16, 14, 9], [10, 12, 9.4, 8.4], [-1, 11, 13, 20, 11], [-2, 16.5, 12, 1]);
}
function Alpaca() { /* an alpaca: all fluff, a long neck and a woolly topknot; it hums */
  const r = rigged(), g = r.userData.rig, W = 0xf2e6d0, W2 = 0xe0d0b4;
  legs4(r, W2, 7, 4, 5, -5, 0x5a4a3a);
  box(g, 13, 18, 10, W, 0, -1, 12); for (const [x, y, z] of [[-5.6, -6, 15], [5.6, 2, 14], [-5.6, 5, 9], [5.6, -7, 10], [0, -9, 15]]) box(g, 4, 4, 4, W2, x, y, z);
  box(g, 6, 6, 13, W, 0, 7, 22); box(g, 7, 8, 7, W, 0, 9, 31); box(g, 7.6, 6, 4, W2, 0, 8, 35.6); box(g, 4, 3, 3, 0xd8c4a4, 0, 13.5, 29.6); box(g, 1.6, 0.5, 1, 0x5a3a2a, 0, 15.1, 30.4, { ns: 1 });
  for (const s of [-1, 1]) box(g, 1.6, 1.6, 5, W2, s * 2.6, 7, 37);
  frontEyes(g, 2, 13, 32, 0.7);
  box(g, 4, 4, 5, W2, 0, -11, 15);
  return A(r, [0, 9, 37.6, 7, 8], [13, 32, 7], [7, 24, 6.4, 6.4], [-1, 12, 13, 18, 10], [-2, 17, 12, 1]);
}
function Dodo() { /* a dodo: plump and blue-grey, a big hooked beak and a curly tuft of a tail */
  const r = rigged(), g = r.userData.rig, G = 0x8a96a8, G2 = 0x6a7688, Y = 0xf2c94c;
  leg(r, -3.5, 0, 4, Y, Y, 3.6, 4.6); leg(r, 3.5, 0, 4, Y, Y, 3.6, 4.6);
  box(g, 16, 17, 13, G, 0, -1, 10.5); box(g, 12, 2, 9, 0xb0b8c4, 0, 7.6, 9.5, { ns: 1 });
  for (const s of [-1, 1]) wing(r, g, 1.6, 6, 6, G2, s * 8.6, 0, 12);
  box(g, 9, 9, 9, 0xb8bcc4, 0, 5, 21); box(g, 4, 7, 4, 0xd8c870, 0, 12, 20); box(g, 4, 3, 3, 0x9ab84a, 0, 15, 18.6);
  sideEyes(g, 9, 7, 22.6, 0.8);
  for (const [x, z] of [[-2, 16], [0, 17.5], [2, 16]]) { const f = box(g, 2, 3, 6, 0xf4f4f0, x, -10, z); f.rotation.x = -0.6; }
  return A(r, [0, 5, 25.5, 9, 9], [9.5, 22.6, 9], [4, 17.5, 10, 9], [-1, 10.5, 16, 17, 13], [-9.5, 12, 16]);
}
function Kookaburra() { /* a kookaburra: a big head, a big beak and the loudest laugh in the bush */
  const r = rigged(), g = r.userData.rig, Br = 0x7a5a3a, Cr = 0xf2e8d4, Bl = 0x5a8ab8;
  leg(r, -2.5, 0, 4, 0x8a8a8a, 0x8a8a8a, 3, 3.6); leg(r, 2.5, 0, 4, 0x8a8a8a, 0x8a8a8a, 3, 3.6);
  box(g, 11, 12, 11, Cr, 0, -1, 9.5);
  for (const s of [-1, 1]) { wing(r, g, 1.8, 10, 8, Br, s * 6, -1.5, 11); box(g, 1.9, 3, 2, Bl, s * 6.1, 1.5, 13, { ns: 1 }); }
  box(g, 11, 10, 10, Cr, 0, 2, 19.5); box(g, 11.4, 8, 3, Br, 0, 1, 23.4); box(g, 11.4, 1.6, 2, Br, 0, 3, 19.6, { ns: 1 });
  box(g, 3, 9, 3, 0x3a3a3a, 0, 10, 18.4); box(g, 2.6, 8, 1.4, 0xd8c8a8, 0, 10, 16.6);
  sideEyes(g, 11, 4.4, 20.8, 0.8);
  const tl = box(g, 5, 9, 2, Br, 0, -10, 9); tl.rotation.x = 0.5;
  return A(r, [0, 2, 24.9, 11, 10], [7, 20.6, 11], [1, 14.5, 11, 11], [-1, 9.5, 11, 12, 11], [-7.5, 10, 11]);
}
function KomodoDragon() { /* a Komodo dragon: the biggest lizard there is, with a flickering forked tongue */
  const r = rigged(), g = r.userData.rig, C = 0x7a6a4a, C2 = 0x5a4c34;
  for (const [x, y] of [[-6, 6], [6, 6], [-6, -5], [6, -5]]) leg(r, x, y, 4, C2, 0x3a3428, 3.4, 3.6);
  box(g, 12, 22, 7, C, 0, -1, 7.5); for (let k = 0; k < 12; k++) box(g, 1.4, 1.4, 0.6, C2, ((k * 5) % 9) - 4, -10 + k * 1.8, 11.2, { ns: 1 });
  box(g, 9, 10, 6, C, 0, 14, 8); box(g, 7, 6, 4, C, 0, 21, 7); box(g, 7.2, 0.6, 1, 0x3a2a1a, 0, 21, 5.8, { ns: 1 });
  sideEyes(g, 9, 15, 10, 0.7);
  const tl = new THREE.Group(); tl.position.set(0, -12 * Z, 7 * Z); g.add(tl); box(tl, 8, 8, 5, C, 0, -4, -0.5); box(tl, 5, 8, 3.6, C, 0, -11, -1.5); box(tl, 3, 7, 2.4, C2, 0, -18, -2.4); r.userData.tail = tl;
  const tg = new THREE.Group(); tg.position.set(0, 24 * Z, 6.6 * Z); tg.scale.set(1, 0.01, 1); g.add(tg); for (const s of [-1, 1]) { const f = box(tg, 0.6, 3, 0.4, 0xf2c94c, s * 0.5, 1.5, 0, { ns: 1 }); f.rotation.z = s * 0.3; } r.userData.tongue = tg;
  return A(r, [0, 14, 11, 9, 10], [19, 10, 9], [10, 9, 9.4, 6.4], [-1, 7.5, 12, 22, 7], [-2, 11, 12, 1]);
}
function Spider() { /* a fuzzy tarantula on eight legs; it climbs its own silk thread */
  const r = rigged(), g = r.userData.rig, Br = 0x5a3a2a, Or = 0xd8742a;
  for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, y = 4.5 - Math.floor(i / 2) * 3; const lg = new THREE.Group(); lg.position.set(s * 3.6 * Z, y * Z, 7 * Z); g.add(lg);
    const up = box(lg, 1.4, 1.4, 5.8, Br, s * 2.5, 0, 1.5); up.rotation.y = s * 1.03; box(lg, 1.8, 1.8, 1.8, Or, s * 5, 0, 3); const dn = box(lg, 1.2, 1.2, 10, Br, s * 5.5, 0, -2); dn.rotation.y = -s * 0.1;
    lg.userData.h = 7; r.userData.legs.push(lg); }
  box(g, 10, 11, 8, Br, 0, -6, 9); box(g, 4, 5, 0.6, Or, 0, -6, 13.3, { ns: 1 }); box(g, 8, 8, 6, Br, 0, 2.5, 8);
  for (const s of [-1, 1]) { box(g, 1.2, 1.2, 2.6, Or, s * 1.6, 6.8, 5.4); box(g, 1.4, 0.5, 1.4, 0x1d1d26, s * 1.4, 6.6, 9.6, { ns: 1 }); box(g, 0.8, 0.5, 0.8, 0x1d1d26, s * 3, 6.6, 10.4, { ns: 1 }); box(g, 0.5, 0.6, 0.5, 0xffffff, s * 1.2, 6.7, 10, { ns: 1 }); }
  const web = new THREE.Group(); web.position.set(0, -3 * Z, 0.3 * Z); g.add(web); const parts = []; /* a web it spins on the ground around itself: spokes first, then rings */
  const piece = (rot, w, y, at) => { const pv = new THREE.Group(); pv.rotation.z = rot; web.add(pv); const m = box(pv, w, w === 0.5 ? 24 : 0.5, 0.2, 0xf8f8f8, 0, y, 0, { ns: 1 }); m.visible = false; m.userData.at = at; parts.push(m); };
  for (let i = 0; i < 8; i++) piece(i * PI / 4, 0.5, 12, 0.06 + i * 0.03);
  for (let j = 0; j < 4; j++) { const rr = 6 + j * 5; for (let i = 0; i < 8; i++) piece(i * PI / 4 + PI / 8, 2 * rr * Math.sin(PI / 8) + 0.2, rr * Math.cos(PI / 8), 0.32 + (j * 8 + i) * 0.018); }
  r.userData.web = parts;
  return A(r, [0, 2.5, 11, 8, 8], [6.5, 9.6, 8], [2.5, 11, 8, 8], [-2, 8.5, 10, 18, 8], [-6, 13, 10, 1]);
}
function clawPair(r, g, c, c2, y, z, sz) { /* two big pincers that can snap */
  const out = []; for (const s of [-1, 1]) { box(g, 2, 6, 2, c, s * 5, y - 4, z); const cl = new THREE.Group(); cl.position.set(s * 6 * Z, y * Z, z * Z); g.add(cl); cl.userData.s = s;
    box(cl, 4 * sz, 4 * sz, 3 * sz, c, 0, 0, 0); for (const e of [-1, 1]) box(cl, 1.4 * sz, 4 * sz, 2 * sz, c2, e * 0.9 * sz, 3.4 * sz, 0); out.push(cl); }
  r.userData.claws = out;
}
function Scorpion() { /* a scorpion: two big pincers and a curled tail with a stinger */
  const r = rigged(), g = r.userData.rig, C = 0xb8742a, C2 = 0x8a5418;
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; leg(r, s * 6, 2 - Math.floor(i / 2) * 3.5, 3, C2, C2, 2, 2); }
  box(g, 11, 14, 5, C, 0, -1, 5.5); for (let y = -6; y <= 4; y += 2.5) box(g, 11.4, 0.6, 5.4, C2, 0, y, 5.6, { ns: 1 });
  box(g, 8, 6, 4, C, 0, 8, 5); frontEyes(g, 1.6, 11, 6.4, 0.6);
  clawPair(r, g, C, C2, 15, 5, 1);
  const tl = new THREE.Group(); tl.position.set(0, -8 * Z, 6 * Z); g.add(tl); r.userData.tail = tl;
  for (const [y, z] of [[-2, 1], [-5, 3], [-7, 7], [-6.5, 11], [-4, 13.5], [-1, 14]]) box(tl, 3.4, 3, 3, C, 0, y, z);
  const st = box(tl, 1.4, 3, 1.4, 0x3a2a1a, 0, 1.6, 12.6); st.rotation.x = -0.8;
  return A(r, [0, 8, 7, 8, 6], [11, 6.4, 8], [6, 6, 8, 6], [-1, 5.5, 11, 14, 5], [-1, 8, 11, 1]);
}
function Lobster() { /* a lobster: bright red, two big crusher claws, long feelers and a fan tail */
  const r = rigged(), g = r.userData.rig, R = 0xd8342a, R2 = 0xa8241a;
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; leg(r, s * 5, 3 - Math.floor(i / 2) * 3.5, 3, R2, R2, 2, 2); }
  box(g, 9, 12, 6, R, 0, 2, 6); for (let k = 0; k < 4; k++) box(g, 8 - k, 3, 5 - k * 0.4, k % 2 ? R2 : R, 0, -5.5 - k * 3, 5.5);
  box(g, 9, 3, 1.4, R2, 0, -17.5, 4.2);
  box(g, 6, 5, 5, R, 0, 10, 6.5); frontEyes(g, 1.8, 12.6, 8.6, 0.6);
  for (const s of [-1, 1]) { const a = box(g, 0.5, 16, 0.5, R2, s * 2, 18, 10, { ns: 1 }); a.rotation.x = 0.4; a.rotation.z = s * 0.3; }
  clawPair(r, g, R, R2, 17, 6, 1.4);
  return A(r, [0, 10, 9, 6, 5], [12.6, 8.6, 6], [6, 8, 7, 6], [0, 6, 9, 12, 6], [-1, 9, 9, 1]);
}
function apeArms(r, g, C, C2, F, armLen, armW) { /* long, swinging ape arms (they count as the wings) */
  for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(s * 8.4 * Z, 0, 16 * Z); arm.userData.s = s; g.add(arm); box(arm, armW, armW, armLen, C, 0, 0, -armLen / 2 + 1); box(arm, armW + 0.4, armW + 0.6, 2, F, 0, 0.4, -armLen + 0.2); r.userData.wings.push(arm); }
}
function Orangutan() { /* an orangutan: shaggy orange hair, a wise face with cheek pads and very long arms */
  const r = rigged(), g = r.userData.rig, O = 0xc8581e, O2 = 0xa8441a, F = 0x6a4a3a;
  leg(r, -3, 0, 5, O2, F, 3, 3.4); leg(r, 3, 0, 5, O2, F, 3, 3.4);
  box(g, 14, 11, 12, O, 0, 0, 11); for (const [x, z] of [[-7.2, 8], [7.2, 8], [-7.2, 13], [7.2, 13]]) box(g, 1, 7, 3, O2, x, 0, z, { ns: 1 });
  apeArms(r, g, O, O2, F, 16, 3);
  box(g, 10, 9, 9, O, 0, 1, 21.5); box(g, 7, 1, 6, 0x8a6a5a, 0, 5.6, 21, { ns: 1 }); for (const s of [-1, 1]) box(g, 2.4, 1.2, 6, 0x9a7a6a, s * 4.6, 5.4, 21, { ns: 1 });
  frontEyes(g, 1.6, 6.2, 22.6, 0.6); box(g, 3, 0.4, 0.6, 0x3a2a1a, 0, 6.2, 19.2, { ns: 1 });
  box(g, 10.4, 9.4, 2, O2, 0, 1, 26.2);
  return A(r, [0, 1, 27.2, 10, 9], [6.2, 22.6, 8], [1, 17, 10, 9], [0, 11, 14, 11, 12], [-5.5, 12, 14]);
}
function Gorilla() { /* a silverback gorilla: big chest, big arms, and it beats its chest */
  const r = rigged(), g = r.userData.rig, K = 0x2a2a30, K2 = 0x3a3a42, F = 0x4a4048;
  leg(r, -3.5, 0, 5, K, F, 3.4, 3.6); leg(r, 3.5, 0, 5, K, F, 3.4, 3.6);
  box(g, 16, 12, 13, K, 0, 0, 11.5); box(g, 12, 1, 8, F, 0, 6.2, 13, { ns: 1 }); box(g, 14, 2, 8, 0xa8a8b0, 0, -6.2, 13, { ns: 1 });
  apeArms(r, g, K, K2, F, 15, 4.2); r.userData.wings.forEach(a => { a.position.x = a.userData.s * 9.8 * Z; a.position.z = 17 * Z; });
  box(g, 10, 9, 9, K, 0, 2, 22); box(g, 8, 2, 5, F, 0, 6.6, 21); box(g, 10.4, 2, 2, K2, 0, 6, 24.4); box(g, 3, 0.6, 1.4, 0x1d1d26, 0, 7.7, 21.6, { ns: 1 });
  frontEyes(g, 2, 6.8, 23, 0.6); box(g, 6, 6, 3, K, 0, 1, 27.4);
  return A(r, [0, 2, 28.9, 10, 9], [7, 23, 10], [2, 17.5, 10, 9], [0, 11.5, 16, 12, 13], [-6, 12, 16]);
}
function Toucan() { /* a toucan: glossy black, a yellow bib and an enormous rainbow beak */
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26;
  leg(r, -2.5, 0, 4, 0x4a7ab8, 0x4a7ab8, 3, 3.6); leg(r, 2.5, 0, 4, 0x4a7ab8, 0x4a7ab8, 3, 3.6);
  box(g, 10, 12, 12, K, 0, -1, 10); box(g, 8, 2, 6, 0xfff4c8, 0, 5.2, 13, { ns: 1 }); box(g, 5, 2, 2, 0xd62828, 0, 4.4, 4.6, { ns: 1 });
  for (const s of [-1, 1]) wing(r, g, 1.6, 10, 9, K, s * 5.6, -1.5, 10);
  box(g, 9, 9, 8, K, 0, 2, 20); box(g, 9.4, 3, 4, 0xfff4c8, 0, 5, 18.4, { ns: 1 });
  box(g, 5, 10, 5, 0xff9f1c, 0, 11, 20); box(g, 5.2, 4, 5.2, 0xffd23f, 0, 8, 20.1, { ns: 1 }); box(g, 4.4, 3, 3, 0xd62828, 0, 16.4, 19.4); box(g, 5.4, 1, 1, 0x1d1d26, 0, 11, 18.6, { ns: 1 });
  for (const s of [-1, 1]) box(g, 0.5, 3, 3, 0x7ac8f0, s * 4.6, 4, 21, { ns: 1 }); sideEyes(g, 9.2, 4, 21, 0.7);
  const tl = box(g, 4, 9, 2, K, 0, -9, 7); tl.rotation.x = 0.5;
  const be = box(g, 1.8, 1.8, 1.8, 0x8a2be2, 0, 16, 23, { ns: 1 }); be.visible = false; r.userData.berry = be;
  return A(r, [0, 2, 24, 9, 9], [6.5, 21, 9], [1, 15.5, 9, 9], [-1, 10, 10, 12, 12], [-7, 10, 10]);
}
function Raccoon() { /* a raccoon: a bandit's mask, a ringed tail and busy little hands */
  const r = rigged(), g = r.userData.rig, Gr = 0x8a8a92, Gr2 = 0x6a6a72, K = 0x1d1d26, Wt = 0xf0f0f0;
  legs4(r, Gr2, 4, 4, 5, -5, K);
  box(g, 12, 15, 10, Gr, 0, -2, 9);
  box(g, 11, 9, 9, Gr, 0, 9, 13); box(g, 9.4, 0.6, 3.2, K, 0, 13.6, 14.4, { ns: 1 }); box(g, 9.4, 0.6, 1.2, Wt, 0, 13.6, 16.8, { ns: 1 });
  box(g, 5, 4, 4, 0xd8d8dc, 0, 15, 11.4); box(g, 2, 1, 1.4, K, 0, 17.1, 12.4, { ns: 1 });
  for (const s of [-1, 1]) { box(g, 3, 2, 3, Gr, s * 3.8, 8, 18.6); box(g, 1.6, 0.4, 1.6, K, s * 3.8, 9.1, 18.6, { ns: 1 }); box(g, 1.6, 0.6, 1.6, 0x1d1d26, s * 2.6, 13.8, 14.6, { ns: 1 }); box(g, 0.7, 0.7, 0.7, 0xffffff, s * 2.3, 14.1, 15, { ns: 1 }); }
  for (let k = 0; k < 5; k++) box(g, 4.4 - k * 0.3, 3, 4.4 - k * 0.3, k % 2 ? K : Gr, 0, -10.5 - k * 2.8, 10 + k * 1.2);
  return A(r, [0, 9, 17.5, 11, 9], [13.6, 14.5, 11], [9, 12.6, 11.4, 9.4], [-2, 9, 12, 15, 10], [-3, 14, 12, 1]);
}
function bigCat(r, g, C, C2, K, spots, eye) { /* the shared body of the new big cats */
  legs4(r, C, 6, 4.5, 5, -5, C2);
  box(g, 12, 20, 9, C, 0, -1, 11); box(g, 11, 10, 9, C, 0, 12, 15); box(g, 7, 3, 4, C2, 0, 17.6, 12.6); box(g, 2.4, 1, 1.4, 0x3a2a2a, 0, 19.2, 14, { ns: 1 });
  for (const [x, y, z] of spots) box(g, Math.abs(x) > 1 ? 0.6 : 1.8, 1.8, Math.abs(x) > 1 ? 1.8 : 0.6, K, x, y, z, { ns: 1 });
  for (const s of [-1, 1]) { box(g, 3, 2, 3, C, s * 4, 10, 21); box(g, 1.6, 0.4, 1.6, C2, s * 4, 11.1, 21, { ns: 1 }); }
  frontEyes(g, 2.6, 17, 17.6, 0.75); for (const s of [-1, 1]) box(g, 1, 0.6, 1, eye, s * 2.6, 17.4, 17.6, { ns: 1 });
}
function SnowLeopard() { /* a snow leopard: smoky grey fur with dark rosettes and a huge fluffy tail */
  const r = rigged(), g = r.userData.rig, C = 0xdcdcd4, C2 = 0xf4f4ee, K = 0x4a4a52;
  bigCat(r, g, C, C2, K, [[-6.1, -6, 11], [6.1, -2, 9], [-6.1, 3, 12], [6.1, 5, 11], [-6.1, -1, 8], [6.1, -7, 12], [0, -5, 15.6], [0, 2, 15.6], [0, -8, 15.6], [0, 12, 19.6]], 0x8ac8d8);
  const tl = new THREE.Group(); tl.position.set(0, -11 * Z, 12 * Z); g.add(tl); r.userData.tail = tl;
  box(tl, 5, 12, 5, C, 0, -5, 0); box(tl, 5.4, 5.4, 9, C, 0, -10.5, 4); for (const z of [1, 5]) box(tl, 5.6, 5.6, 1, K, 0, -10.5, z, { ns: 1 }); box(tl, 5.2, 1, 5.2, K, 0, -3, 0, { ns: 1 });
  return A(r, [0, 12, 19.5, 11, 10], [17, 17.6, 11], [11, 15, 11.4, 9.4], [-1, 11, 12, 20, 9], [-2, 15.5, 12, 1]);
}
function Cheetah() { /* a cheetah: golden with black spots and black tear lines; the fastest runner of all */
  const r = rigged(), g = r.userData.rig, C = 0xe0b050, C2 = 0xf8ecc8, K = 0x1d1d26;
  bigCat(r, g, C, C2, K, [[-6.1, -6, 11], [6.1, -2, 9], [-6.1, 3, 12], [6.1, 5, 11], [-6.1, -1, 8], [6.1, -7, 12], [-6.1, -9, 9], [6.1, 1, 13], [0, -5, 15.6], [0, 2, 15.6], [0, -8, 15.6], [0, 6, 15.6]], 0xffb000);
  for (const s of [-1, 1]) box(g, 0.8, 0.5, 4, K, s * 2.2, 17.2, 14.4, { ns: 1 });
  const tl = box(g, 2, 2, 13, C, 0, -12, 12); tl.rotation.x = -0.9; for (const k of [0, 1, 2]) box(g, 2.4, 2.4, 1.2, K, 0, -14 - k * 2.4, 13.4 + k * 1.7, { ns: 1 });
  return A(r, [0, 12, 19.5, 11, 10], [17, 17.6, 11], [11, 15, 11.4, 9.4], [-1, 11, 12, 20, 9], [-2, 15.5, 12, 1]);
}
function Lemur() { /* a ring-tailed lemur: big orange eyes and a striped tail held high; it sunbathes */
  const r = rigged(), g = r.userData.rig, Gr = 0x9a9aa2, Wt = 0xf0f0ea, K = 0x1d1d26;
  legs4(r, Gr, 6, 3.5, 4, -4, K);
  box(g, 10, 14, 8, Gr, 0, -1, 10); box(g, 8, 10, 1, Wt, 0, 0, 5.8, { ns: 1 });
  box(g, 8, 7, 7, Wt, 0, 9, 14); box(g, 4, 4, 3.4, K, 0, 13.5, 12.6);
  for (const s of [-1, 1]) { box(g, 2.6, 0.6, 2.6, K, s * 2, 12.6, 15, { ns: 1 }); box(g, 1.8, 0.6, 1.8, 0xff9f1c, s * 2, 12.8, 15.1, { ns: 1 }); box(g, 0.8, 0.6, 0.8, K, s * 2, 13, 15.1, { ns: 1 }); box(g, 2, 1.6, 3, Gr, s * 3, 8, 18.6); }
  for (let k = 0; k < 8; k++) box(g, 3, 3, 3.4, k % 2 ? K : Wt, 0, -9 - Math.min(k, 3) * 1.4, 12 + k * 3);
  return A(r, [0, 9, 17.5, 8, 7], [12.6, 15, 8], [8, 12, 8.4, 7.4], [-1, 10, 10, 14, 8], [-2, 14, 10, 1]);
}
function Porcupine() { /* a porcupine: a round brown body bristling with quills that stand on end */
  const r = rigged(), g = r.userData.rig, Br = 0x6a4a32, Br2 = 0x4a3222;
  legs4(r, Br2, 3, 4, 4, -4, Br2);
  box(g, 13, 17, 9, Br, 0, -1, 7.5); box(g, 7, 6, 6, 0x8a6a52, 0, 9, 7); box(g, 3, 3, 3, 0x8a6a52, 0, 12.6, 6.6); box(g, 1.4, 0.5, 1, 0x1d1d26, 0, 14.2, 7.2, { ns: 1 }); sideEyes(g, 7, 10.6, 8.6, 0.7);
  const q = new THREE.Group(); q.position.set(0, -1 * Z, 10 * Z); g.add(q); r.userData.quills = q;
  for (let x = -5; x <= 5; x += 2.5) for (let y = -7; y <= 5; y += 3) { const k = Math.round(x + y * 3), m = box(q, 0.8, 0.8, 7, k % 3 ? 0xf0e8d8 : Br2, x, y, 2.6); m.rotation.y = x * 0.1; m.rotation.x = -0.7 - (5 - y) * 0.03; m.userData.rx = m.rotation.x; }
  return A(r, [0, 9, 10, 7, 6], [12, 8.6, 7], [8, 9, 7.4, 6.4], [-1, 7.5, 13, 17, 9], [-1, 15, 12, 1]);
}
/* ---------- game-piece characters (painted bright, not pewter) ---------- */
function Thimble() { /* a thimble with a dimpled top, a happy face and stubby legs */
  const r = rigged(), g = r.userData.rig, C = 0xe84a8a, C2 = 0xc8306a;
  leg(r, -3, 0, 4, 0x1d1d26, 0x1d1d26, 3, 3.6); leg(r, 3, 0, 4, 0x1d1d26, 0x1d1d26, 3, 3.6);
  const th = new THREE.Mesh(new THREE.CylinderGeometry(6 * Z, 7.4 * Z, 16 * Z, 16), mat(C)); th.rotation.x = PI / 2; th.position.z = 12 * Z; th.castShadow = true; g.add(th);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.9 * Z, 7.9 * Z, 1.8 * Z, 16), mat(C2)); rim.rotation.x = PI / 2; rim.position.z = 4.9 * Z; rim.castShadow = true; g.add(rim);
  for (let x = -4; x <= 4; x += 2) for (let y = -4; y <= 4; y += 2) if (x * x + y * y < 22) box(g, 1, 1, 0.4, C2, x, y, 20.1, { ns: 1 });
  for (const z of [8.5, 12, 15.5, 18.5]) for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2, rr = 7.4 - (z - 4) / 16 * 1.4 + 0.05, x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (y > 2 && Math.abs(x) < 5 && z < 17 && z > 9) continue; box(g, 0.8, 0.8, 0.8, C2, x, y, z, { ns: 1 }); }
  for (const s of [-1, 1]) { box(g, 2.2, 0.5, 2.6, 0xffffff, s * 2.4, 6.9, 14, { ns: 1 }); box(g, 1.2, 0.6, 1.6, 0x1d1d26, s * 2.4, 7.1, 13.6, { ns: 1 }); }
  box(g, 3.4, 0.5, 0.8, 0x7a1040, 0, 7.1, 10.6, { ns: 1 });
  const nd = new THREE.Group(); nd.visible = false; g.add(nd); r.userData.needle = nd; box(nd, 0.8, 0.8, 16, 0xd8dde4, 0, 0, 8, { m: { shininess: 140, specular: 0xffffff } }); box(nd, 0.5, 0.5, 2, 0xd8dde4, 0, 0, -0.6); box(nd, 0.4, 2.4, 0.4, 0xd62828, 0, -1.2, 15.4, { ns: 1 }); /* a sewing needle with red thread */
  return A(r, [0, 0, 20.3, 12, 12], [7, 14, 12], [0, 18, 12, 12], [0, 12, 14, 14, 16], [-7, 12, 13]);
}
function Iron() { /* a steam iron: a pointed shiny sole plate, a handle on top and puffs of steam */
  const r = rigged(), g = r.userData.rig, C = 0x3a86ff, C2 = 0x2a66d0, S = 0xd8dde4, sh = { m: { shininess: 120, specular: 0xffffff } };
  box(g, 12, 13, 2, S, 0, -2.5, 1.2, sh); const tp = box(g, 8.5, 8.5, 2, S, 0, 4, 1.2, sh); tp.rotation.z = PI / 4;
  box(g, 11, 12, 6, C, 0, -2.5, 5.2); const f = box(g, 7.6, 7.6, 6, C, 0, 3.4, 5.2); f.rotation.z = PI / 4;
  box(g, 3, 12, 2.4, C2, 0, -3, 14.6); for (const y of [-8, 2]) box(g, 3, 2.4, 6, C2, 0, y, 10.6);
  box(g, 4, 4, 1, 0xffd23f, 0, -6.4, 8.6); box(g, 1, 2, 1.2, 0x1d1d26, 0, -6.4, 9, { ns: 1 });
  for (const s of [-1, 1]) { box(g, 2.4, 2.4, 0.4, 0xffffff, s * 1.8, 3, 8.4, { ns: 1 }); box(g, 1.2, 1.2, 0.5, 0x1d1d26, s * 1.8, 3.4, 8.6, { ns: 1 }); }
  box(g, 1, 8, 1, 0x1d1d26, 0, -12.5, 5);
  return A(r, [0, -3, 15.8, 4, 12], [5, 8.4, 6], [-3, 10, 8, 10], [-2, 5.2, 11, 12, 6], [-9, 6, 11]);
}
function Battleship() { /* a battleship: grey decks, a red hull, gun turrets and a smokestack */
  const r = rigged(), g = r.userData.rig, Gr = 0x7a8a9a, Gr2 = 0x5a6a7a, R = 0xc0392b;
  box(g, 9, 24, 3, R, 0, -1, 1.8); box(g, 9, 24, 4, Gr, 0, -1, 5.2); const bw = box(g, 6.4, 6.4, 7, Gr, 0, 11, 3.6); bw.rotation.z = PI / 4; box(g, 4.4, 4.4, 3, R, 0, 11, 1.6).rotation.z = PI / 4;
  box(g, 6, 7, 5, Gr2, 0, -1, 9.7); box(g, 5, 4, 4, Gr, 0, 0, 14); box(g, 5.2, 0.4, 1, 0x1d1d26, 0, 2.1, 14.6, { ns: 1 });
  box(g, 3, 3, 7, 0x3a3a3a, 0, -4.4, 15); box(g, 3.2, 3.2, 1, R, 0, -4.4, 18); box(g, 0.6, 0.6, 9, 0x3a3a3a, 0, 1, 20.5); box(g, 0.4, 3, 2, 0xd62828, 0, 2.6, 23.6, { ns: 1 });
  const tur = []; for (const y of [8, -9]) { const tr = new THREE.Group(); tr.position.set(0, y * Z, 7.2 * Z); tr.userData.d = y > 0 ? 1 : -1; g.add(tr); box(tr, 5, 5, 2.4, Gr2, 0, 0, 1.2); for (const s of [-1, 1]) box(tr, 0.8, 7, 0.8, 0x3a3a3a, s, 4 * tr.userData.d, 1.6); tur.push(tr); }
  r.userData.turrets = tur;
  for (const s of [-1, 1]) { box(g, 1.4, 0.4, 1.6, 0xffffff, s * 1.2, 2.1, 15.2, { ns: 1 }); box(g, 0.7, 0.5, 0.9, 0x1d1d26, s * 1.2, 2.2, 15, { ns: 1 }); }
  return A(r, [0, 0, 16, 5, 4], [2.1, 15, 5], [0, 12, 6, 7], [-1, 6, 9, 24, 8], [-12, 7, 9, 1]);
}
function Racecar() { /* an old-time racing car: open cockpit, big wheels, a racing number and a driver in goggles */
  const r = rigged(), g = r.userData.rig, R = 0xd62828, K = 0x1d1d26;
  box(g, 7, 20, 5, R, 0, 0, 6); box(g, 5, 6, 4, R, 0, 12, 5.6); box(g, 4, 1, 3, 0x9aa0a8, 0, 15.2, 5.6); box(g, 6.4, 5, 6, R, 0, -10, 7);
  for (const s of [-1, 1]) { box(g, 0.4, 4, 4, 0xffffff, s * 3.6, -1, 6.4, { ns: 1 }); box(g, 0.5, 0.8, 2.6, K, s * 3.7, -1, 6.4, { ns: 1 }); box(g, 1.2, 9, 1.2, 0x9aa0a8, s * 4, -6, 4.4); }
  box(g, 5, 5, 1, K, 0, -3, 8.6); box(g, 4, 4, 4, 0xf2c9a0, 0, -3.4, 11); box(g, 4.4, 4.4, 2.4, 0xf4f4f4, 0, -3.4, 13.4); box(g, 4.6, 0.6, 1.2, 0x3a3a3a, 0, -1.2, 11.8, { ns: 1 }); box(g, 4, 0.6, 1, 0xf4f4f4, 0, -6, 9.6);
  for (const [y, rr] of [[8, 3.4], [-8, 4]]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(rr * Z, rr * Z, 2.6 * Z, 14), mat(K)); w.rotation.z = PI / 2; w.position.set(s * 5.4 * Z, y * Z, rr * Z); w.castShadow = true; g.add(w); box(g, 0.6, 2, 2, 0xd8dde4, s * 6.8, y, rr, { ns: 1 }); }
  return A(r, [0, -3.4, 14.6, 4.4, 4.4], [-1.2, 11.8, 4.4], [-3.4, 9, 5, 5], [0, 6, 7, 20, 5], [-9, 10, 6.4, 1]);
}
function Wheelbarrow() { /* a garden wheelbarrow: a green tub of dirt, one wheel up front and two handles */
  const r = rigged(), g = r.userData.rig, Gn = 0x3ccf6e, Gn2 = 0x2aa858;
  box(g, 12, 14, 1, Gn2, 0, 0, 8); for (const e of [-1, 1]) box(g, 1, 14, 6, Gn, e * 6, 0, 11); const fp = box(g, 12, 1, 7, Gn, 0, 7.6, 11.5); fp.rotation.x = -0.5; box(g, 12, 1, 6, Gn, 0, -7, 11);
  box(g, 10.4, 12, 2, 0x6b4a2e, 0, 0, 13.4); for (const [x, y] of [[-2, 2], [3, -3], [1, 4]]) box(g, 2, 2, 1.4, 0x5a3a20, x, y, 14.8);
  const wh = new THREE.Mesh(new THREE.CylinderGeometry(4 * Z, 4 * Z, 2 * Z, 14), mat(0x1d1d26)); wh.rotation.z = PI / 2; wh.position.set(0, 11 * Z, 4 * Z); wh.castShadow = true; g.add(wh); box(g, 2.2, 1.6, 1.6, 0xd8dde4, 0, 11, 4, { ns: 1 });
  for (const e of [-1, 1]) { box(g, 1, 6, 1, 0x3a3a3a, e * 2, 8.6, 6); box(g, 1, 1, 6, 0x3a3a3a, e * 4, -5, 3); box(g, 1.2, 14, 1.2, 0x8b5a2b, e * 4.6, -10, 9); box(g, 1.6, 3, 1.6, 0x1d1d26, e * 4.6, -16.6, 9); }
  for (const s of [-1, 1]) { box(g, 2.4, 0.5, 2.6, 0xffffff, s * 2.6, 8.4, 12, { ns: 1 }).rotation.x = -0.5; box(g, 1.2, 0.6, 1.4, 0x1d1d26, s * 2.6, 8.7, 11.8, { ns: 1 }).rotation.x = -0.5; }
  return A(r, [0, 0, 15.5, 10, 12], [8.6, 12, 10], [0, 12, 12, 14], [0, 11, 12, 14, 7], [-8, 11, 12]);
}
function TopHatPiece() { /* a top hat on little legs; a rabbit pops out of it */
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26;
  leg(r, -3, 0, 4, K, K, 3, 3.6); leg(r, 3, 0, 4, K, K, 3, 3.6);
  box(g, 18, 18, 1.6, K, 0, 0, 4.8); box(g, 13, 13, 15, K, 0, 0, 13); box(g, 13.4, 13.4, 2.6, 0xd62828, 0, 0, 7.6); box(g, 13.4, 13.4, 0.8, 0x2a2a34, 0, 0, 20.4);
  for (const s of [-1, 1]) { box(g, 3, 0.5, 3.4, 0xffffff, s * 2.6, 6.6, 15, { ns: 1 }); box(g, 1.4, 0.6, 1.8, K, s * 2.6, 6.8, 14.6, { ns: 1 }); }
  box(g, 4, 0.5, 0.8, 0xffffff, 0, 6.6, 11.4, { ns: 1 });
  const bn = new THREE.Group(); bn.position.z = 14 * Z; bn.visible = false; g.add(bn); r.userData.bunny = bn;
  box(bn, 7, 6, 6, 0xf4f0ea, 0, 0, 3); for (const s of [-1, 1]) { box(bn, 1.6, 1.4, 7, 0xf4f0ea, s * 1.8, 0, 9.4); box(bn, 0.8, 0.4, 5, 0xffb0c8, s * 1.8, 0.7, 9.4, { ns: 1 }); } frontEyes(bn, 1.6, 3, 4, 0.5); box(bn, 1, 0.4, 0.8, 0xff8ab0, 0, 3.1, 2.4, { ns: 1 });
  return A(r, [0, 0, 20.8, 13, 13], [6.5, 15, 13], [0, 19, 13, 13], [0, 13, 13, 13, 15], [-6.5, 12, 13]);
}
function BootPiece() { /* a lace-up boot with a thick sole, a face on the toe cap and a big stomp */
  const r = rigged(), g = r.userData.rig, Br = 0x8b5a2b, Br2 = 0x6b4420, K = 0x2a1a10;
  box(g, 10, 22, 2.4, K, 0, 2, 1.2); box(g, 10, 20, 6, Br, 0, 2, 5.4); box(g, 9.4, 6, 5, Br2, 0, 10, 5); box(g, 10, 9, 16, Br, 0, -4.5, 15); box(g, 10.6, 9.6, 1.6, Br2, 0, -4.5, 23.2);
  for (let z = 10; z <= 21; z += 2.2) { for (const e of [-1, 1]) { const l = box(g, 5, 0.4, 0.6, 0xf4e8c8, 0, 0.1, z, { ns: 1 }); l.rotation.y = e * 0.35; box(g, 0.8, 0.5, 0.8, 0xd4af37, e * 2.6, 0.2, z, { ns: 1 }); } }
  for (const s of [-1, 1]) { box(g, 2.2, 0.5, 2.6, 0xffffff, s * 2.2, 13.1, 6.4, { ns: 1 }); box(g, 1.2, 0.6, 1.6, 0x1d1d26, s * 2.2, 13.3, 6.2, { ns: 1 }); }
  return A(r, [0, -4.5, 24, 10, 9], [13.1, 6.4, 9], [-4.5, 21, 10, 9], [0, 10, 10, 20, 12], [-9, 14, 10]);
}
function Scottie() { /* a Scottish terrier: a wiry black coat, bushy eyebrows, a beard and a red collar */
  const r = rigged(), g = r.userData.rig, K = 0x24242a, K2 = 0x3a3a44;
  legs4(r, K, 4, 4, 5, -5, K2);
  box(g, 12, 20, 9, K, 0, -1, 9.5); box(g, 12.6, 18, 3, K2, 0, -1, 5.6);
  box(g, 8, 10, 8, K, 0, 13, 13); box(g, 6, 6, 5, K, 0, 19, 11.6); box(g, 6.4, 4, 4, K2, 0, 19.4, 8.6); box(g, 2, 1, 1.6, 0x0a0a0e, 0, 22.3, 13); box(g, 7, 2, 1.6, K2, 0, 16.6, 16.6);
  for (const s of [-1, 1]) { box(g, 2.4, 1.6, 4, K, s * 2.6, 10, 18.6); box(g, 1.4, 0.5, 1.4, 0x0a0a0e, s * 2, 17.9, 15.2, { ns: 1 }); box(g, 0.6, 0.5, 0.6, 0xffffff, s * 1.8, 18, 15.6, { ns: 1 }); }
  box(g, 8.6, 3, 1.6, 0xd62828, 0, 10, 9.8); box(g, 1.4, 0.6, 1.4, 0xffd23f, 0, 11.6, 9.2, { ns: 1 });
  const tl = box(g, 2, 2, 6, K, 0, -11, 15); tl.rotation.x = -0.3;
  return A(r, [0, 13, 17.4, 8, 10], [18, 15.2, 8], [11, 10.4, 9, 9], [-1, 9.5, 12, 20, 9], [-2, 14, 12, 1]);
}
function wearShoes(r, g, a, make) { // put a pair of shoes on: on the feet of every leg, or under the body if there are no legs
  const legs = r.userData.legs || [], sc = clamp(a[2] / 13, 0.75, 1.25);
  if (legs.length) for (const lg of legs) { const h = lg.userData.h || 6, sh = new THREE.Group(); sh.position.set(0, 0.6 * Z, (-h + 0.2) * Z); sh.scale.setScalar(sc * (legs.length > 2 ? 0.8 : 1)); lg.add(sh); make(sh); }
  else for (const e of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(e * a[2] * 0.24 * Z, a[0] * Z, 0.2 * Z); sh.scale.setScalar(sc); g.add(sh); make(sh); }
}
const SHOES = {
  skates: sh => { box(sh, 4.4, 6.4, 5, 0xf4f4f4, 0, 0, 2.8); box(sh, 4.6, 2, 5.2, 0xf4f4f4, 0, -2.4, 3.4); for (let z = 2; z <= 5; z += 1.5) box(sh, 2.6, 0.4, 0.5, 0x8a8a8a, 0, 3.3, z, { ns: 1 });
    box(sh, 0.8, 7.4, 0.6, 0x9aa0a8, 0, 0.2, 0.2, { m: { shininess: 120, specular: 0xffffff } }); for (const y of [-2.4, 2.4]) box(sh, 0.8, 0.8, 1, 0x9aa0a8, 0, y, 0.7, { ns: 1 }); },      // white ice skates with steel blades
  heels: sh => { box(sh, 4, 3.8, 2.2, 0xd62828, 0, 1.6, 1.4); box(sh, 4, 6.4, 0.8, 0xa81c1c, 0, 0, 0.8); box(sh, 1.1, 1.1, 3.6, 0xa81c1c, 0, -2.6, 0.2); box(sh, 4.2, 1, 1, 0xd62828, 0, -1.6, 2.6, { ns: 1 }); }, // red high heels
  chucks: sh => { box(sh, 4.4, 6.6, 1.4, 0xf4f4f4, 0, 0, 0.7); box(sh, 4.2, 6.2, 4.6, 0x1d1d26, 0, -0.2, 3.4); box(sh, 4.3, 2.2, 2.2, 0xf4f4f4, 0, 2.6, 1.8); // black canvas high-tops with white toe caps
    for (let z = 2.6; z <= 5.2; z += 1.3) box(sh, 2.4, 0.4, 0.5, 0xf4f4f4, 0, 1, z, { ns: 1 });
    for (const e of [-1, 1]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(1.4 * Z, 1.4 * Z, 0.3 * Z, 12), mat(0xf4f4f4)); d.rotation.z = PI / 2; d.position.set(e * 2.2 * Z, -1.4 * Z, 3.8 * Z); sh.add(d); // the star patch on the side
      for (const rz of [0, 1.26, 2.51]) { const st = box(sh, 0.3, 2, 0.5, 0x1d3a8a, e * 2.4, -1.4, 3.8, { ns: 1 }); st.rotation.x = rz; } } },
  rainboots: sh => { box(sh, 4.6, 6.6, 1.2, 0x3a3a3a, 0, 0, 0.6); box(sh, 4.4, 6.2, 7.6, 0xffd23f, 0, -0.2, 4.6); box(sh, 4.6, 2.6, 2.4, 0xffd23f, 0, 2.4, 1.8); box(sh, 4.8, 4.6, 1, 0xe0b020, 0, -0.6, 8.2, { ns: 1 }); }, // yellow rain boots
  clogs: sh => { const Y = 0xe8b830; box(sh, 4.6, 7, 3.2, Y, 0, 0.4, 1.6); box(sh, 3.8, 2.6, 2.4, Y, 0, 4.2, 2.4).rotation.x = 0.45; box(sh, 3, 3, 0.4, 0x5a3a1a, 0, -1.4, 3.25, { ns: 1 }); box(sh, 1.4, 1.4, 0.4, 0xd62828, 0, 1.8, 3.3, { ns: 1 }); box(sh, 0.6, 1.6, 0.4, 0x2a9d4a, 0, 0.6, 3.3, { ns: 1 }); }, /* wooden Dutch clogs with a painted tulip */
  ballet: sh => { const P2 = 0xf6b8c8; box(sh, 3.6, 6, 1.6, P2, 0, 0.4, 0.8); box(sh, 3, 2, 2, P2, 0, 3, 1.2); for (const e of [-1, 1]) box(sh, 0.4, 0.4, 6, P2, e * 1.1, 0, 4.4, { ns: 1 }).rotation.y = e * 0.45; }, /* pink satin ballet slippers with ribbons */
};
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
function Kiwi() { // a round, fuzzy, flightless kiwi bird with a long thin beak (a small bird)
  const r = rigged(), g = r.userData.rig, B = 0x6b4a2e, B2 = 0x7d5a38, B3 = 0x5a3c24;
  leg(r, -3, 1, 5, 0xc9b48a, 0xc9b48a, 3.4, 4); leg(r, 3, 1, 5, 0xc9b48a, 0xc9b48a, 3.4, 4);
  box(g, 16, 18, 11, B, 0, -1, 11); box(g, 14, 20, 9, B2, 0, -1, 11.5); box(g, 18, 14, 9, B3, 0, -1, 11);   // round fuzzy body
  for (const [x, y, z] of [[-6, -6, 15], [5, 3, 16], [-2, -9, 9], [6, -7, 12], [-7, 4, 10]]) box(g, 2, 2, 2, B2, x, y, z, { ns: 1 }); // shaggy tufts
  box(g, 9, 8, 8, B, 0, 9, 14);                                                                    // small head
  const beak = box(g, 1.6, 12, 1.8, 0xd9c08a, 0, 18, 12.5); beak.rotation.x = -0.28;                 // long thin beak
  for (const k of [-1, 1]) box(g, 0.6, 0.6, 2.4, 0x3a2a1a, k * 1.6, 13, 15.6, { ns: 1 });               // whiskers
  sideEyes(g, 9, 11, 16, 0.7);
  r.scale.setScalar(0.68); // kiwis are small birds
  return A(r, [0, 9, 18, 9, 8], [13, 16, 9], [0, 6, 13, 14, 10], [-1, 11, 16, 18, 11], [-8, 13, 12]);
}
function PoliceBuddy() { // a little black-and-white police car; its lights flash whenever it moves
  const r = rigged(), g = r.userData.rig;
  box(g, 14, 20, 4, 0xffffff, 0, 0, 5.5); box(g, 14, 20, 4, 0x1d1d26, 0, 0, 9.5);
  box(g, 12, 10, 6, 0x1d1d26, 0, -2, 14.5); box(g, 12.4, 8, 4, 0x2e4057, 0, -2, 14.6, { ns: 1 }); box(g, 10, 0.5, 4, 0xbfe7ff, 0, 3.1, 14.5, { ns: 1 });
  box(g, 11, 9, 1.2, 0xffffff, 0, -2, 17.8);
  for (const k of [-1, 1]) box(g, 0.5, 4, 3.6, 0xffc233, k * 7.2, 1, 7.6, { ns: 1, m: { emissive: 0x5a3c00 } });                       // gold star badge on each door
  for (const x of [-7, 7]) for (const y of [-6, 6]) { box(g, 3, 6, 6, 0x23252b, x, y, 3); box(g, 3.2, 2.6, 2.6, 0xc7ccd4, x, y, 3, { ns: 1 }); }
  for (const k of [-1, 1]) { box(g, 3, 0.5, 2.6, 0xfff3b0, k * 4, 10.1, 9.2, { m: { emissive: 0xffe680 }, ns: 1 }); box(g, 2.6, 0.5, 1.6, 0xff3b30, k * 4.5, -10.1, 9.6, { m: { emissive: 0x991111 }, ns: 1 }); }
  box(g, 10, 0.6, 2, 0x2a2a2a, 0, 10.3, 5, { ns: 1 });
  const red = new THREE.MeshLambertMaterial({ color: 0xff2020, emissive: 0 }), blue = new THREE.MeshLambertMaterial({ color: 0x2060ff, emissive: 0 });
  box(g, 9, 3, 1, 0x2a2a2a, 0, -2, 18.8, { ns: 1 }); box(g, 4, 2.6, 2, 0, -2.4, -2, 20, { mat: red, ns: 1 }); box(g, 4, 2.6, 2, 0, 2.4, -2, 20, { mat: blue, ns: 1 });
  r.userData.siren = [red, blue];
  return A(r, [0, -2, 21, 11, 9], [3.2, 15, 10], [0, 9, 14, 20], [0, 8, 14, 20, 8], [-4, 17.5, 10, 1]);
}
function BalloonDog() { // a shiny twisted-balloon dog
  const r = rigged(), g = r.userData.rig, m = new THREE.MeshPhongMaterial({ color: 0xff5d9e, shininess: 100, specular: 0xffffff }), O = { mat: m };
  for (const [x, y] of [[-3, 4], [3, 4], [-3, -4], [3, -4]]) { const l = leg(r, x, y, 6, 0xff5d9e, 0xff5d9e, 2.4, 2.4); l.children.forEach(c => { c.material = m; }); }
  box(g, 6, 14, 6, 0, 0, 0, 10, O); box(g, 5, 5, 9, 0, 0, 6, 16, O); box(g, 6, 9, 5, 0, 0, 9, 22, O); box(g, 4, 5, 4, 0, 0, 14.5, 21.5, O); // body, neck, head, snout
  for (const k of [-1, 1]) { const e = box(g, 3, 3, 8, 0, k * 3.4, 7, 25, O); e.rotation.y = k * 0.5; }                    // long ears
  const tl = box(g, 3, 3, 9, 0, 0, -8, 15, O); tl.rotation.x = -0.5; box(g, 1.2, 1.2, 1.2, 0xffffff, 0, -9.6, 19.4, { ns: 1 }); // tail with the knot
  for (const k of [-1, 1]) box(g, 1.2, 0.5, 1.6, 0x1d1d26, k * 1.8, 13.6, 23.5, { ns: 1 });
  for (const [x, z] of [[1.6, 13], [-1, 23], [0, 9]]) box(g, 1.4, 0.4, 2.4, 0xffffff, x, x > 0 ? 3.2 : 4.6, z, { ns: 1, m: { transparent: true, opacity: 0.6 } }); // shine
  return A(r, [0, 9, 24.5, 6, 9], [13.6, 23.5, 6], [0, 18, 5.4, 5.4], [0, 10, 6, 14, 6], [-3, 13, 6, 1]);
}
function TaxiBuddy() { // a little yellow New York taxi with a TAXI light on the roof
  const r = rigged(), g = r.userData.rig, Y = 0xffc21a;
  box(g, 14, 20, 4, Y, 0, 0, 5.5); box(g, 14, 20, 4, Y, 0, 0, 9.5);
  for (const k of [-1, 1]) for (let i = 0; i < 8; i++) box(g, 0.5, 2.2, 1.6, i % 2 ? 0x1d1d26 : 0xffffff, k * 7.2, -8 + i * 2.3, 8.2, { ns: 1 }); // checker stripe
  box(g, 12, 10, 6, Y, 0, -2, 14.5); box(g, 12.4, 8, 4, 0x2e4057, 0, -2, 14.6, { ns: 1 }); box(g, 10, 0.5, 4, 0xbfe7ff, 0, 3.1, 14.5, { ns: 1 });
  box(g, 11, 9, 1.2, Y, 0, -2, 17.8);
  for (const x of [-7, 7]) for (const y of [-6, 6]) { box(g, 3, 6, 6, 0x23252b, x, y, 3); box(g, 3.2, 2.6, 2.6, 0xc7ccd4, x, y, 3, { ns: 1 }); }
  for (const k of [-1, 1]) { box(g, 3, 0.5, 2.6, 0xfff3b0, k * 4, 10.1, 9.2, { m: { emissive: 0xffe680 }, ns: 1 }); box(g, 2.6, 0.5, 1.6, 0xff3b30, k * 4.5, -10.1, 9.6, { m: { emissive: 0x991111 }, ns: 1 }); }
  box(g, 10, 0.6, 2, 0x2a2a2a, 0, 10.3, 5, { ns: 1 });
  const sm = new THREE.MeshLambertMaterial({ color: 0xfff6c8, emissive: 0 }); box(g, 7.4, 3.2, 3, 0, 0, -2, 20, { mat: sm, ns: 1 });
  const s1 = signPlane(g, 'TAXI', 6.8, 2.6, 0xfff6c8, 0x1d1d26, 0, -3.7, 20), s2 = signPlane(g, 'TAXI', 6.8, 2.6, 0xfff6c8, 0x1d1d26, 0, -0.3, 20); s2.rotation.y = PI;
  r.userData.taxiLight = [sm, s1.material, s2.material];
  return A(r, [0, -2, 21.5, 11, 9], [3.2, 15, 10], [0, 9, 14, 20], [0, 8, 14, 20, 8], [-4, 17.5, 10, 1]);
}
function StatueLady() { // a green-copper statue lady with a torch and a tablet (an original design)
  const r = rigged(), g = r.userData.rig, C = 0x5fb89a, C2 = 0x4fa88a;
  leg(r, -2.5, 0, 3, C2, C2, 3, 4); leg(r, 2.5, 0, 3, C2, C2, 3, 4);
  box(g, 14, 11, 14, C, 0, 0, 10); box(g, 12, 10, 6, C2, 0, 0, 19.5);
  for (const x of [-4, 0, 4]) box(g, 0.8, 11.4, 13, C2, x, 0, 9.5, { ns: 1 });                                      // robe folds
  box(g, 8, 8, 8, C, 0, 1, 26.5); frontEyes(g, 1.8, 5, 27.5, 0.75);
  hatBox(r, 8.8, 8.8, 1.6, C2, 0, 1, 30.8);
  for (let i = -2; i <= 2; i++) { const sp = hatBox(r, 1.2, 1.2, 5, C, i * 1.9, 4.6, 33); sp.rotation.y = i * 0.32; sp.rotation.x = 0.3; } // the crown's rays
  box(g, 3, 3, 11, C, 7, 1, 27); box(g, 2, 2, 4, C2, 7, 1, 34.5);                                                     // raised arm and torch handle
  const fl = box(g, 3.2, 3.2, 4, 0xffc233, 7, 1, 38.4, { m: { emissive: 0xc07000 } }); r.userData.torch = fl;
  box(g, 3, 8, 3, C, -7, 2, 17); box(g, 4, 1.6, 8, C2, -7.6, 5.4, 18);                                               // the tablet
  return A(r, [0, 1, 31, 8, 8], [5, 27.5, 8], [0, 22.5, 8, 8], [0, 14, 14, 11, 14], [-5.5, 14, 14]);
}
function PizzaChef() { // a pizza chef in whites with a red neckerchief
  const r = rigged(), g = r.userData.rig, Sk = 0xf2c9a0;
  leg(r, -3, 0, 5, 0x1d1d26, 0x1d1d26, 3.5, 5); leg(r, 3, 0, 5, 0x1d1d26, 0x1d1d26, 3.5, 5);
  box(g, 13, 9, 11, 0xffffff, 0, 0, 10.5); for (const x of [-2, 2]) for (const z of [8, 11, 14]) box(g, 1, 0.5, 1, 0x1d1d26, x, 4.6, z, { ns: 1 });
  box(g, 10, 9.4, 2, 0xd62828, 0, 0, 16.5); for (const k of [-1, 1]) box(g, 3, 3, 9, 0xffffff, k * 8, 0, 11);
  box(g, 9, 9, 8, Sk, 0, 0, 21.5); box(g, 6, 1, 1.6, 0x3a2a20, 0, 4.8, 19.6, { ns: 1 }); box(g, 2, 1.6, 2, 0xe8a880, 0, 5, 21.2); frontEyes(g, 2, 4.5, 23, 0.7);
  hatBox(r, 9.6, 9.6, 2, 0xffffff, 0, 0, 26.5); hatBox(r, 8, 8, 6, 0xffffff, 0, 0, 30.5); hatBox(r, 10, 10, 3, 0xf7f7f7, 0, 0, 34.5);
  const d = new THREE.Group(); d.visible = false; d.position.z = 40 * Z; g.add(d); upright(cyl(6.5, 1, 16), 0xf3d9a0, 0, 0, 0, d); upright(cyl(5, 1.2, 16), 0xe8c27a, 0, 0, 0.2, d, { ns: 1 });
  r.userData.dough = d;
  return A(r, [0, 0, 26, 9, 9], [4.6, 23, 9], [0, 16.5, 10, 9.4], [0, 10.5, 13, 9, 11], [-4.5, 11, 13]);
}
function Warthog() {
  const r = rigged(), g = r.userData.rig, B = 0x8a7868, B2 = 0x9a8878, D = 0x3a2e26;
  legs4(r, 0x6b5a4e, 5, 4, 5, -6, 0x2a2420);
  box(g, 12, 20, 10, B, 0, -1, 10); box(g, 10, 16, 2, 0x7a6858, 0, -1, 5.2);
  box(g, 2, 20, 3, D, 0, -1, 16.4); box(g, 2, 4, 4, D, 0, 8, 16.5);                                                  // the mane down its back
  box(g, 10, 9, 9, B, 0, 10, 11); box(g, 7, 4, 5, B2, 0, 15.5, 9); for (const k of [-1, 1]) box(g, 1.2, 0.5, 1.2, D, k * 1.6, 17.6, 9.6, { ns: 1 });
  for (const k of [-1, 1]) { const t = box(g, 1.4, 1.4, 5, 0xfff3d6, k * 3.8, 16, 12); t.rotation.y = -k * 0.4; t.rotation.x = 0.3; box(g, 1.6, 2, 1.6, 0x6b5a4e, k * 5.2, 12, 10); } // tusks and warts
  for (const k of [-1, 1]) box(g, 2.4, 1.2, 4, B, k * 4.2, 7, 16.5);
  sideEyes(g, 10, 12, 13.6, 0.8);
  const tl = box(g, 1, 1, 8, D, 0, -11.5, 17); tl.rotation.x = -0.2; box(g, 2, 2, 2.4, D, 0, -12.4, 21);
  return A(r, [0, 10, 15.5, 10, 9], [14.5, 13.6, 10], [6, 11, 11, 4], [-1, 10, 12, 20, 10], [-3, 17.5, 12, 1]);
}
function Flamingo() {
  const r = rigged(), g = r.userData.rig, P = 0xff8fb8, P2 = 0xff6fa0;
  leg(r, -1.8, 0, 14, 0xff7aa8, 0xff7aa8, 3, 4); leg(r, 1.8, 0, 14, 0xff7aa8, 0xff7aa8, 3, 4);
  box(g, 10, 15, 8, P, 0, -1, 18); for (const k of [-1, 1]) { wing(r, g, 1.5, 10, 6, P2, k * 5.5, -2, 19); box(g, 1.6, 3, 4, 0x1d1d26, k * 5.5, -7.5, 18.5); }
  box(g, 6, 3, 3, P2, 0, -9.5, 20);
  box(g, 2.6, 2.6, 7, P, 0, 5, 24.5); box(g, 2.6, 4, 2.6, P, 0, 6.2, 28.5); box(g, 2.6, 2.6, 4, P, 0, 7.6, 31);         // the S-shaped neck
  box(g, 5, 6, 5, P, 0, 8.6, 34.5); box(g, 2, 4, 2, 0xf4f0ea, 0, 12.6, 33.6); box(g, 2.1, 2, 2.2, 0x1d1d26, 0, 14.6, 32.6);
  sideEyes(g, 5, 9.4, 35.4, 0.7);
  return A(r, [0, 8.6, 37, 5, 6], [11.6, 35.4, 5], [5, 25, 3, 3], [-1, 18, 10, 15, 8], [-8.5, 18, 10]);
}
function Hyena() {
  const r = rigged(), g = r.userData.rig, T = 0xc9a26e, D = 0x3a2e26;
  leg(r, -4, 6, 8, 0xb08a5a, D, 2.6, 2.6); leg(r, 4, 6, 8, 0xb08a5a, D, 2.6, 2.6); leg(r, -4, -5, 6, 0xb08a5a, D, 2.6, 2.6); leg(r, 4, -5, 6, 0xb08a5a, D, 2.6, 2.6);
  const b = box(g, 12, 16, 9, T, 0, 0, 12.5); b.rotation.x = 0.15;                                                       // sloping back, front higher
  for (const [x, y, z] of [[6.2, -4, 12], [-6.2, 2, 13], [6.2, 3, 14], [-6.2, -5, 11], [6.2, -1, 9.5], [-6.2, -1, 15]]) box(g, 0.4, 2.4, 2.4, 0x6b4a2e, x, y, z, { ns: 1 }); // spots
  const mn = box(g, 2, 15, 3, D, 0, 0, 18); mn.rotation.x = 0.15;
  box(g, 9, 9, 8, T, 0, 10, 17); box(g, 6, 5, 4, D, 0, 15, 15.5);
  for (const k of [-1, 1]) { box(g, 4, 1.4, 4, T, k * 3.6, 8, 22.5); box(g, 2.4, 0.4, 2.4, 0x6b4a2e, k * 3.6, 8.8, 22.5, { ns: 1 }); }
  sideEyes(g, 9, 12, 19, 0.8);
  const tl = box(g, 1.4, 1.4, 7, D, 0, -9, 12); tl.rotation.x = -0.4;
  return A(r, [0, 10, 21, 9, 9], [14.5, 19, 9], [6, 15, 10, 4], [0, 12.5, 12, 16, 9], [-2, 17.5, 12, 1]);
}
function Camel() {
  const r = rigged(), g = r.userData.rig, C = 0xd9b27a, C2 = 0xd2a86a;
  legs4(r, C2, 9, 4, 6, -6, 0x8a6a40);
  box(g, 12, 20, 9, C, 0, -1, 13.5); box(g, 9, 10, 6, C2, 0, -2, 20.5); box(g, 6, 6, 2.5, C2, 0, -2, 24.5);           // body and hump
  const n1 = box(g, 4.5, 8, 4.5, C, 0, 10.5, 16.5); n1.rotation.x = 0.6; box(g, 4, 4, 9, C, 0, 13, 22.5);              // the long neck
  box(g, 6, 9, 5.5, C, 0, 15, 28); box(g, 5, 2, 2, 0xc49a62, 0, 19.2, 26.4); for (const k of [-1, 1]) box(g, 1.4, 1, 2, C2, k * 2.6, 12, 31.2);
  sideEyes(g, 6, 15.6, 29.4, 0.75);
  const tl = box(g, 1.2, 1.2, 7, 0x8a6a40, 0, -11.4, 14); tl.rotation.x = -0.2;
  return A(r, [0, 15, 31, 6, 8], [19.5, 29.4, 6], [12, 21, 4.4, 4.4], [-1, 13.5, 12, 20, 9], [-9, 18, 12, 1]);
}
function ReindeerBuddy() { // a reindeer with antlers and a glowing red nose
  const r = rigged(), g = r.userData.rig, B = 0x8b5a2b, A2 = 0x7a5a3a;
  legs4(r, 0x6b4a2e, 8, 4, 6, -6, 0x2a1e14);
  box(g, 11, 19, 9, B, 0, -1, 12.5); box(g, 10, 15, 2, 0xd9c8a8, 0, -1, 8.2); box(g, 3, 2, 3, 0xffffff, 0, -11, 15);
  box(g, 5, 5, 7, B, 0, 8, 18); box(g, 6, 3, 5, 0xe8dcc6, 0, 9.8, 15);
  box(g, 7, 8, 6, B, 0, 11, 23); box(g, 5, 4, 4, 0x9a6a3a, 0, 15.5, 22);
  const nm = new THREE.MeshLambertMaterial({ color: 0xff2020, emissive: 0x550000 }); box(g, 2.6, 1.6, 2.6, 0, 0, 17.9, 22.6, { mat: nm, ns: 1 }); r.userData.nose = nm;
  sideEyes(g, 7, 12.4, 24.6, 0.8); for (const k of [-1, 1]) box(g, 3, 1, 2, B, k * 4.6, 9, 25.6);
  for (const k of [-1, 1]) { const a = hatBox(r, 1.4, 1.4, 9, A2, k * 3, 10, 30); a.rotation.y = k * 0.45;
    const t1 = hatBox(r, 1.2, 4, 1.2, A2, k * 4.4, 12, 31); t1.rotation.x = -0.4; const t2 = hatBox(r, 1.2, 1.2, 4, A2, k * 6, 10, 34); t2.rotation.y = k * 0.8; hatBox(r, 1.2, 3.4, 1.2, A2, k * 5.6, 8.4, 33.4); }
  return A(r, [0, 11, 26, 7, 8], [15, 24.6, 7], [8, 19, 5.4, 5.4], [-1, 12.5, 11, 19, 9], [-3, 17, 11, 1]);
}
function PopcornBucket() { // a striped popcorn bucket heaped with popcorn
  const r = rigged(), g = r.userData.rig, R = 0xd62828;
  leg(r, -3, 0, 3, 0xffffff, R, 3, 4); leg(r, 3, 0, 3, 0xffffff, R, 3, 4);
  box(g, 12, 12, 14, 0xffffff, 0, 0, 10); for (const x of [-4, 0, 4]) { box(g, 2, 12.4, 14.2, R, x, 0, 10, { ns: 1 }); box(g, 12.4, 2, 14.2, R, 0, x, 10, { ns: 1 }); }
  box(g, 13, 13, 1.4, R, 0, 0, 17.4);
  for (const [x, y, z] of [[-4, -4, 19], [0, -4, 19.5], [4, -4, 19], [-4, 0, 19.5], [0, 0, 20.5], [4, 0, 19.5], [-4, 4, 19], [0, 4, 19.5], [4, 4, 19], [-2, -2, 22], [2, -2, 22.4], [-2, 2, 22.4], [2, 2, 22], [0, 0, 24.4], [5, 2, 20.8], [-5, -1, 21]])
    box(g, 3.4, 3.4, 3.4, (x + y + z) % 3 > 1 ? 0xffe9a0 : 0xfff6dc, x, y, z);
  whiteEyes(g, 2.6, 6.2, 12, 0.8); box(g, 4, 0.5, 1, 0x1d1d26, 0, 6.3, 8.6, { ns: 1 });
  return A(r, [0, 0, 25, 12, 12], [6.2, 12, 12], [0, 16, 12.4, 12.4], [0, 10, 12, 12, 14], [-6.2, 10, 12]);
}
function Jellyfish() { // a glowing pink jellyfish
  const r = rigged(), g = r.userData.rig, jm = new THREE.MeshLambertMaterial({ color: 0xff8fd0, emissive: 0x501040, transparent: true, opacity: 0.85 });
  box(g, 16, 16, 2, 0, 0, 0, 14.5, { mat: jm }); box(g, 14, 14, 6, 0, 0, 0, 18.5, { mat: jm }); box(g, 10, 10, 3, 0, 0, 0, 23, { mat: jm });
  const tent = new THREE.Group(); g.add(tent); const tm = new THREE.MeshLambertMaterial({ color: 0xffc2e6, emissive: 0x3a1030, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, t = new THREE.Group(); t.position.set(Math.cos(a) * 5 * Z, Math.sin(a) * 5 * Z, 14 * Z); tent.add(t); box(t, 1.4, 1.4, 9 + (i % 3) * 2, 0, 0, 0, -(9 + (i % 3) * 2) / 2, { mat: tm, ns: 1 }); t.userData.p = i; }
  frontEyes(g, 2.6, 7.1, 18.5, 0.8); for (const k of [-1, 1]) box(g, 2, 0.4, 1.2, 0xff5d9e, k * 4.6, 7.1, 16.6, { ns: 1 });
  r.userData.glow = jm; r.userData.tent = tent; r.userData.float = true;
  return A(r, [0, 0, 24.5, 10, 10], [7.2, 18.5, 14], [0, 14, 16, 16], [0, 17, 14, 14, 8], [-7, 18, 14]);
}
function HamsterBall() { // a hamster running inside a clear plastic ball
  const r = rigged(), g = r.userData.rig, H = 0xe0a060, ham = new THREE.Group(); g.add(ham);
  for (const k of [-1, 1]) box(ham, 2, 3, 2, 0xf2c9a0, k * 2.4, 2, 2);
  box(ham, 8, 9, 7, H, 0, 0, 7); box(ham, 6, 2, 5, 0xfff3e0, 0, 4.4, 6.5); box(ham, 7, 6, 6, H, 0, 4, 12); box(ham, 2, 1, 1.4, 0xff8fb3, 0, 7.2, 12, { ns: 1 });
  for (const k of [-1, 1]) { box(ham, 2.4, 1, 2.4, 0xff8fb3, k * 2.6, 3, 15.6); box(ham, 1.8, 0.6, 1.4, 0xffb3a0, k * 2.8, 7, 10.6, { ns: 1 }); }
  frontEyes(ham, 1.6, 6.8, 13, 0.6);
  const ball = new THREE.Group(); ball.position.z = 11 * Z; g.add(ball);
  const sm = new THREE.MeshPhongMaterial({ color: 0xcfefff, transparent: true, opacity: 0.28, shininess: 100, specular: 0xffffff, depthWrite: false });
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(11 * Z, 18, 12), sm));
  const band = new THREE.Mesh(new THREE.TorusGeometry(11 * Z, 0.6 * Z, 6, 28), mat(0x5ab8f0)); band.rotation.y = PI / 2; ball.add(band);
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(11 * Z, 0.4 * Z, 6, 28), mat(0x8fd0ff)); band2.rotation.y = PI / 2; band2.rotation.x = PI / 2; ball.add(band2);
  r.userData.ball = ball; r.userData.ham = ham;
  return A(r, [0, 4, 15, 7, 6], [7, 13, 7], [0, 10, 8, 9], [0, 7, 8, 9, 7], [-4.5, 8, 8]);
}
function GoldenGoose() { // a goose made of gold
  const r = Goose();
  r.traverse(m => { if (!m.isMesh || !m.material || !m.material.color) return; const h = m.material.color.getHex();
    if (h === 0xf5f5f0 || h === 0xe2e2da) { m.material = m.material.clone(); m.material.color.setHex(h === 0xf5f5f0 ? 0xffc81f : 0xe8a818); if (m.material.emissive) m.material.emissive.setHex(0x5a3c00); } });
  return r;
}
function Octopus() { // a purple octopus walking on its tentacles
  const r = rigged(), g = r.userData.rig, C = 0x9b5de5, C2 = 0xb98af0, tent = new THREE.Group(); g.add(tent);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, t = new THREE.Group(); t.position.set(Math.cos(a) * 5 * Z, Math.sin(a) * 5 * Z, 5 * Z); t.rotation.z = a; tent.add(t);
    box(t, 7, 2.6, 2.6, C, 3.5, 0, -2); box(t, 4, 2, 2, C2, 7.5, 0, -3.6); t.userData.p = i; }
  box(g, 14, 13, 10, C, 0, 0, 10); box(g, 12, 11, 8, C, 0, -1, 18); box(g, 8, 8, 4, C2, 0, -2, 23.5);
  for (const [x, z] of [[-4, 21], [3, 24], [5, 17]]) box(g, 2, 0.6, 2, C2, x, -6.6, z, { ns: 1 });
  whiteEyes(g, 3, 6.6, 13, 0.9); box(g, 3, 0.6, 1.4, 0x6a2a9a, 0, 6.7, 9.4, { ns: 1 });
  r.userData.tent = tent;
  return A(r, [0, -1, 25.5, 9, 9], [6.6, 13, 13], [0, 9, 14, 13], [0, 12, 14, 13, 10], [-6.6, 14, 12]);
}
function BabyTRex() { // a little brown T. rex with tiny arms
  const r = rigged(), g = r.userData.rig, C = 0x8b5a2b, C2 = 0xe0c08a;
  leg(r, -3, -1, 6, C, 0x4a2e16, 4, 5); leg(r, 3, -1, 6, C, 0x4a2e16, 4, 5);
  box(g, 11, 13, 11, C, 0, 0, 11.5); box(g, 8, 6, 9, C2, 0, 4, 10.5);
  for (const y of [-4, 0, 4]) upright(cone(1.6, 3, 4), 0x5a3a1c, 0, y - 1, 18.6, g);
  box(g, 11, 15, 9, C, 0, 6, 21); box(g, 10, 6, 3, 0xffffff, 0, 11, 17.8, { ns: 1 }); for (let x = -4; x <= 4; x += 2) box(g, 1, 1.4, 1.4, 0xffffff, x, 13.4, 18.6, { ns: 1 }); // a big toothy head
  sideEyes(g, 11, 6, 23.4, 0.9); for (const k of [-1, 1]) { box(g, 3, 1.4, 1.4, C, k * 6, 6, 13); box(g, 1, 2, 1, C2, k * 7.4, 7, 13); }      // tiny arms
  const tl = box(g, 5, 12, 5, C, 0, -11, 10); tl.rotation.x = 0.3; box(g, 3, 6, 3, C, 0, -17, 7.5);
  r.scale.setScalar(1.25); // a bit bigger than the Dino
  return A(r, [0, 6, 25.5, 11, 15], [13.5, 23.4, 11], [0, 16, 9, 9], [0, 11.5, 11, 13, 11], [-6.5, 12, 11]);
}
function CowboyBuddy() { // a cowboy with a hat, vest and lasso
  const r = rigged(), g = r.userData.rig, Sk = 0xf2c9a0;
  leg(r, -3, 0, 6, 0x2a4a7a, 0x6b3a1a, 3.6, 5); leg(r, 3, 0, 6, 0x2a4a7a, 0x6b3a1a, 3.6, 5);
  box(g, 12, 8, 10, 0xd62828, 0, 0, 11); box(g, 12.4, 8.4, 6, 0x8a5a2a, 0, 0, 12); box(g, 4, 8.6, 6, 0xd62828, 0, 0, 12, { ns: 1 }); box(g, 12.6, 8.6, 1.6, 0x3a2a1a, 0, 0, 7); box(g, 3, 1, 2, 0xffd23f, 0, 4.4, 7, { ns: 1 });
  box(g, 8, 8.6, 3, 0xffd23f, 0, 0, 15.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 3, 3, 9, 0xd62828, k * 7.5, 0, 11);
  box(g, 9, 9, 8, Sk, 0, 0, 20.5); frontEyes(g, 2, 4.6, 22, 0.7); box(g, 5, 1, 1.4, 0x6b3a1a, 0, 4.7, 19, { ns: 1 });
  hatBox(r, 17, 15, 1.4, 0xb5793a, 0, 0, 25); hatBox(r, 9, 9, 5, 0xb5793a, 0, 0, 28); hatBox(r, 9.4, 9.4, 1.4, 0x3a2a1a, 0, 0, 26.4);
  const las = new THREE.Group(); las.visible = false; las.position.set(7.5 * Z, 0, 32 * Z); g.add(las); const ring = new THREE.Mesh(new THREE.TorusGeometry(9 * Z, 0.6 * Z, 6, 22), mat(0xd9b27a)); las.add(ring); box(g, 0.8, 0.8, 0.8, 0xd9b27a, 7.5, 0, 16, { ns: 1 });
  r.userData.lasso = las;
  return A(r, [0, 0, 24.5, 9, 9], [4.6, 22, 9], [0, 15.6, 9, 8.6], [0, 11, 12, 8, 10], [-4.5, 11, 12]);
}
function Parrot() { // a bright scarlet parrot
  const r = rigged(), g = r.userData.rig;
  leg(r, -2, 0, 3, 0x6a6a6a, 0x6a6a6a, 2, 3); leg(r, 2, 0, 3, 0x6a6a6a, 0x6a6a6a, 2, 3);
  box(g, 10, 10, 13, 0xe63946, 0, 0, 10); box(g, 8, 4, 8, 0xffd23f, 0, 4.4, 8, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 1.5, 9, 10, 0x2b8ff0, k * 5.5, -1, 11); box(g, 1.6, 5, 3, 0x3ccf6e, k * 5.6, -2, 6); }
  box(g, 4, 4, 12, 0x2b8ff0, 0, -6, 4); box(g, 3, 3, 6, 0xffd23f, 0, -7, -1);
  box(g, 9, 9, 8, 0xe63946, 0, 1, 20); box(g, 6, 2, 4, 0xffffff, 0, 5.4, 20.5, { ns: 1 }); box(g, 3, 4, 5, 0xf3ead2, 0, 6.6, 18.6); box(g, 2, 2, 2, 0x1d1d26, 0, 8.4, 16.8);
  sideEyes(g, 9, 2.6, 21.6, 0.8);
  return A(r, [0, 1, 24, 9, 9], [5.6, 21.6, 9], [0, 15, 9, 9], [0, 10, 10, 10, 13], [-5, 11, 10]);
}
function Poodle() { // a fluffy French poodle with pompoms
  const r = rigged(), g = r.userData.rig, P = 0xffffff, P2 = 0xf3e6ee, pink = 0xff8fb3;
  for (const [x, y] of [[-3, 4], [3, 4], [-3, -4], [3, -4]]) { leg(r, x, y, 7, P2, P2, 2, 2); box(g, 4, 4, 3.5, P, x, y, 1.8); }
  box(g, 9, 14, 7, P2, 0, 0, 10); box(g, 11, 8, 9, P, 0, 3, 12);
  box(g, 7, 9, 7, P2, 0, 9, 16); box(g, 4, 5, 4, P2, 0, 13.5, 14.5); box(g, 2, 1.4, 1.6, 0x1d1d26, 0, 16, 15, { ns: 1 });
  box(g, 9, 9, 6, P, 0, 8.5, 21.5); for (const k of [-1, 1]) box(g, 3, 5, 8, P, k * 4.6, 8, 15.5);                       // pompom topknot and ears
  hatBox(r, 4, 4, 2, pink, 0, 8.5, 25); sideEyes(g, 7, 10, 17.4, 0.75);
  box(g, 1.4, 1.4, 6, P2, 0, -7, 14); box(g, 5, 5, 5, P, 0, -7.4, 18.5); box(g, 9.6, 9.6, 1.6, pink, 0, 6.5, 14.6, { ns: 1 });
  return A(r, [0, 8.5, 24.5, 9, 9], [13.5, 17.4, 7], [6, 14, 8, 6], [0, 11, 11, 14, 9], [-3, 16, 9, 1]);
}
function HorseKnight() { // a knight in armor riding a horse
  const r = rigged(), g = r.userData.rig, H = 0x8b5a2b, S = 0x9ea7b0;
  legs4(r, H, 8, 4, 6, -6, 0x2a1e14);
  box(g, 11, 20, 9, H, 0, -1, 12.5); box(g, 11.4, 12, 6, 0x2b5fae, 0, -1, 12.5); box(g, 11.8, 12.4, 1.4, 0xffd23f, 0, -1, 9.6, { ns: 1 }); // horse and its blue cloth
  box(g, 5, 6, 9, H, 0, 9, 18); box(g, 6, 9, 6, H, 0, 13, 22); box(g, 1.4, 6, 7, 0x2a1e14, 0, 6.5, 19); box(g, 2, 3, 3, 0x2a1e14, 0, -11.6, 14);
  sideEyes(g, 6, 14, 23.4, 0.7);
  box(g, 9, 7, 8, S, 0, -2, 21); for (const k of [-1, 1]) box(g, 2.6, 2.6, 7, S, k * 5.6, -2, 21);                     // the knight
  box(g, 7, 7, 7, S, 0, -2, 28.5); box(g, 5, 0.6, 1, 0x1d1d26, 0, 1.6, 29, { ns: 1 }); hatBox(r, 2, 4, 4, 0xd62828, 0, -2, 34);
  const lc = box(g, 1.4, 22, 1.4, 0xc9a06a, 5.6, 6, 22); lc.rotation.x = -0.25; box(g, 2.2, 3, 2.2, S, 5.6, 16.6, 24.6);
  return A(r, [0, -2, 32, 7, 7], [1.6, 28.5, 7], [-2, 24.6, 9, 7], [-2, 21, 9, 7, 8], [-5.5, 21, 9]);
}
function SeaTurtle() { // a sea turtle with flippers
  const r = rigged(), g = r.userData.rig, Sh = 0x3a7a5a, Sk = 0x8ac0a0, head = new THREE.Group(), fl = new THREE.Group(); g.add(head); g.add(fl);
  box(g, 18, 20, 6, Sh, 0, 0, 7); box(g, 14, 16, 4, 0x4a8a6a, 0, 0, 12); box(g, 8, 10, 2, 0x5a9a7a, 0, 0, 14.6);
  for (const [x, y] of [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, 0]]) box(g, 4, 4, 0.6, 0x2a5a42, x, y, 15.8, { ns: 1 });
  box(g, 17, 19, 2, 0xe8dcb0, 0, 0, 3.6);
  for (const k of [-1, 1]) { const f = box(fl, 10, 6, 1.6, Sk, k * 12, 5, 5); f.rotation.z = k * 0.4; const b = box(fl, 6, 4, 1.4, Sk, k * 10, -8, 4.6); b.rotation.z = -k * 0.4; }
  box(head, 7, 8, 6, Sk, 0, 13, 7); sideEyes(head, 7, 14, 8.6, 0.7); box(head, 3, 1, 1, 0x2a5a42, 0, 17.1, 6, { ns: 1 });
  r.userData.head = head; r.userData.flips = fl;
  return A(r, [0, 0, 15.5, 10, 12], [17, 8.6, 7], [0, 10, 16, 18], [0, 8, 18, 20, 6], [-10, 10, 14, 1]);
}
function Narwhal() { // a narwhal with its long spiral horn
  const r = rigged(), g = r.userData.rig, C = 0x8aa8c8, C2 = 0xe8f0f8;
  box(g, 14, 22, 12, C, 0, 0, 8); box(g, 12, 18, 3, C2, 0, 1, 2.6); box(g, 10, 8, 10, C, 0, 13, 8);
  for (const [x, y] of [[-4, -4], [3, 2], [-2, 6], [4, -6]]) box(g, 2.4, 2.4, 0.6, 0x5a7898, x, y, 14.2, { ns: 1 });
  const tail = new THREE.Group(); tail.position.set(0, -11 * Z, 7 * Z); g.add(tail); box(tail, 6, 6, 5, C, 0, -3, 0); box(tail, 16, 4, 2, C, 0, -7, 0);
  for (const k of [-1, 1]) { const f = box(g, 6, 4, 1.6, C, k * 8, 6, 4); f.rotation.y = k * 0.4; }
  for (let i = 0; i < 6; i++) box(g, 2.4 - i * 0.3, 3, 2.4 - i * 0.3, i % 2 ? 0xfff3d6 : 0xe8dcb8, 0, 18 + i * 3, 12 + i * 0.6);  // the spiral horn
  sideEyes(g, 10, 14, 10, 0.8);
  r.userData.tail = tail; r.userData.hornTip = [0, 36, 16];
  return A(r, [0, 13, 13, 10, 8], [17, 10, 10], [0, 8, 14, 14], [0, 8, 14, 22, 12], [-7, 10, 14, 1]);
}
function Sloth() { // a sleepy sloth
  const r = rigged(), g = r.userData.rig, C = 0x9a7a5a, C2 = 0xd9c4a0;
  leg(r, -3.5, 0, 4, C, 0x3a2a1a, 3.6, 4); leg(r, 3.5, 0, 4, C, 0x3a2a1a, 3.6, 4);
  box(g, 12, 10, 11, C, 0, 0, 10); box(g, 13, 11, 3, 0x8a6a4a, 0, 0, 13);
  for (const k of [-1, 1]) { box(g, 3, 3, 12, C, k * 7.5, 1, 11); for (const d of [-1, 0, 1]) box(g, 0.8, 0.8, 3, 0xf3ead2, k * 7.5 + d * 1, 2.6, 4.2, { ns: 1 }); } // long arms, long claws
  box(g, 10, 9, 8, C, 0, 1, 20); box(g, 8, 2, 6, C2, 0, 5.4, 19.5);
  for (const k of [-1, 1]) { box(g, 3.4, 1, 2.4, 0x5a3a22, k * 2.4, 6.6, 20.2, { ns: 1 }); box(g, 1.2, 1.2, 1.2, 0x1d1d26, k * 2.4, 7.1, 20.2, { ns: 1 }); }
  box(g, 2, 1, 1.2, 0x3a2a1a, 0, 6.6, 18.2, { ns: 1 }); box(g, 3, 0.6, 0.6, 0x5a3a22, 0, 6.6, 17, { ns: 1 });
  const br = new THREE.Group(); br.visible = false; br.position.z = 2 * Z; g.add(br); box(br, 34, 3, 3, 0x6b4a2a, 0, 1, -2); box(br, 6, 4, 2, 0x3a8a2a, 10, 1, 0); box(br, 5, 4, 2, 0x3a8a2a, -12, 1, -0.5);
  r.userData.branch = br;
  return A(r, [0, 1, 24, 10, 9], [5.6, 20.2, 9], [0, 15.5, 10, 9], [0, 10, 12, 10, 11], [-5, 11, 12]);
}
function Bee() { // a fuzzy bumblebee
  const r = rigged(), g = r.userData.rig, Y = 0xffd23f, K = 0x1d1d26;
  box(g, 12, 15, 11, Y, 0, 0, 12); for (const y of [-4, 1]) box(g, 12.4, 2.6, 11.4, K, 0, y, 12, { ns: 1 }); box(g, 4, 3, 4, K, 0, -9, 11);
  box(g, 10, 7, 9, K, 0, 9, 13); whiteEyes(g, 3, 12.6, 14, 0.9); box(g, 3, 0.6, 1, 0xff5d7a, 0, 12.7, 11, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 0.8, 0.8, 6, K, k * 2.6, 10, 20); box(g, 2, 2, 2, K, k * 3, 10, 23.4); }
  const wm = { m: { transparent: true, opacity: 0.6 } };
  for (const k of [-1, 1]) { const w = new THREE.Group(); w.position.set(k * 3 * Z, 0, 18 * Z); g.add(w); box(w, 12, 8, 0.8, 0xe8f6ff, k * 6, -1, 0, wm); r.userData.wings.push(w); }
  r.userData.float = true;
  return A(r, [0, 9, 17.5, 10, 7], [12.6, 14, 10], [0, 17, 12, 12], [0, 12, 12, 15, 11], [-7.5, 14, 12]);
}
function Mermaid() { // a mermaid with a shimmering tail
  const r = rigged(), g = r.userData.rig, Sk = 0xf2c9a0, T = 0x2ec4b6, T2 = 0x7ae8dc, Hr = 0xe63946;
  const tail = new THREE.Group(); tail.position.z = 6 * Z; g.add(tail);
  box(tail, 9, 8, 8, T, 0, 0, 2); box(tail, 7, 7, 4, T, 0, -1, -3); const fin = box(tail, 14, 3, 5, T2, 0, -4, -5); fin.rotation.x = 0.4;
  for (const z of [0, 3]) box(tail, 9.4, 8.4, 0.8, T2, 0, 0, z, { ns: 1 });
  box(g, 10, 8, 8, T, 0, 0, 12); box(g, 10, 7, 7, Sk, 0, 0, 18.5); for (const k of [-1, 1]) { box(g, 3.6, 1.4, 3.2, 0xb388ff, k * 2.6, 3.8, 20, { ns: 1 }); box(g, 2.6, 2.6, 8, Sk, k * 6.5, 0, 17); }
  box(g, 9, 9, 8, Sk, 0, 0, 26); frontEyes(g, 2, 4.6, 27.4, 0.7); box(g, 3, 0.6, 0.8, 0xff5d7a, 0, 4.7, 24.4, { ns: 1 });
  box(g, 10, 10, 3, Hr, 0, -0.5, 30.6); box(g, 10, 3, 14, Hr, 0, -5, 23); for (const k of [-1, 1]) box(g, 2, 8, 10, Hr, k * 5, -1, 25);
  hatBox(r, 3, 3, 3, 0xffd23f, 3, 3, 31.5);
  r.userData.tail = tail;
  return A(r, [0, 0, 30, 9, 9], [4.6, 27.4, 9], [0, 22, 10, 7], [0, 16, 10, 8, 8], [-5, 18, 10]);
}
function charroHat(g, x, y, t, s, H) { // a black felt charro hat with gold trim: wide brim curled up at the edge, tall rounded crown (H = hatBox-style adder)
  const K = 0x1d1d26, G = 0xd4a017, m = { m: { emissive: 0x4a3a00 } }, e = s / 2 + 5.5;
  H(g, s + 11, s + 11, 1.2, K, x, y, t + 0.8);
  for (const k of [-1, 1]) { H(g, s + 12, 1.6, 2.2, K, x, y + k * e, t + 1.8); H(g, 1.6, s + 12, 2.2, K, x + k * e, y, t + 1.8);
    H(g, s + 12.4, 0.5, 0.5, G, x, y + k * (e + 0.3), t + 2.9, m); H(g, 0.5, s + 12.4, 0.5, G, x + k * (e + 0.3), y, t + 2.9, m); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; H(g, 1, 1, 0.4, G, x + Math.cos(a) * (s / 2 + 3), y + Math.sin(a) * (s / 2 + 3), t + 1.5, m); } // embroidery on the brim
  H(g, s - 1, s - 1, 7, K, x, y, t + 4.6); H(g, s - 3.4, s - 3.4, 2.6, K, x, y, t + 9.4); H(g, s - 6, s - 6, 1.4, K, x, y, t + 11.3);
  H(g, s - 0.6, s - 0.6, 1.6, G, x, y, t + 2.2, m); for (const k of [-1, 1]) H(g, 0.5, s - 0.4, 5, G, x + k * (s / 2 - 0.4), y, t + 5.4, m);
}
function Mariachi() { // a mariachi in a black charro suit with silver buttons, a red bow and a guitar
  const r = rigged(), g = r.userData.rig, K = 0x1d1d26, S = 0xd8dde3, Sk = 0xc68a5e;
  leg(r, -3, 0, 6, K, 0x2a1a10, 3.6, 5); leg(r, 3, 0, 6, K, 0x2a1a10, 3.6, 5);
  for (const k of [-1, 1]) for (const z of [1.5, 3.5, 5.5]) box(g, 0.8, 1, 0.8, S, k * 4.9, 0.5, z, { ns: 1, m: { emissive: 0x444444 } }); // silver buttons down the pants
  box(g, 12, 8, 10, K, 0, 0, 11); box(g, 5, 8.4, 7, 0xffffff, 0, 0, 12, { ns: 1 }); box(g, 12.4, 8.4, 1.4, S, 0, 0, 7, { ns: 1 });
  for (const z of [9, 11, 13]) for (const k of [-1, 1]) box(g, 0.8, 1, 0.8, S, k * 3.4, 4.3, z, { ns: 1, m: { emissive: 0x444444 } });
  box(g, 6, 1, 2.4, 0xd62828, 0, 4.6, 15.4, { ns: 1 }); box(g, 2, 1.2, 2, 0xb01818, 0, 4.8, 15.4, { ns: 1 });             // the red bow
  for (const k of [-1, 1]) box(g, 3, 3, 9, K, k * 7.5, 0, 11);
  box(g, 9, 9, 8, Sk, 0, 0, 20.5); frontEyes(g, 2, 4.6, 22, 0.7); box(g, 5, 1, 1.6, 0x2a1a10, 0, 4.7, 19, { ns: 1 });
  const H = (gg, w, d, h, c, x, y, z, o) => hatBox(r, w, d, h, c, x, y, z, o); charroHat(g, 0, 0, 24, 9, H);
  const gt2 = new THREE.Group(); gt2.position.set(0, 5.5 * Z, 11 * Z); gt2.rotation.y = -0.7; g.add(gt2);              // the guitar
  box(gt2, 9, 2.4, 8, 0xc98a42, -2, 0, 0); box(gt2, 7, 2.4, 6, 0xc98a42, 4, 0, 0); box(gt2, 2.4, 2.6, 2.4, 0x3a2216, -1, 0.2, 0, { ns: 1 });
  box(gt2, 12, 1.6, 1.8, 0x6b3a1a, 12, 0, 0); box(gt2, 3, 1.8, 2.6, 0x3a2216, 19, 0, 0);
  const arm = new THREE.Group(); arm.position.set(-2 * Z, 6 * Z, 13 * Z); g.add(arm); box(arm, 2.6, 2.6, 6, Sk, 0, 0, -3); r.userData.strum = arm;
  return A(r, [0, 0, 24.5, 9, 9], [4.6, 22, 9], [0, 15.6, 9, 8.6], [0, 11, 12, 8, 10], [-4.5, 11, 12]);
}
function Junior() { // Junior: messy brown hair, black glasses, a blue tee with a yellow badge, dark pants and white sneakers
  const r = rigged(), g = r.userData.rig, Sk = 0xf2c9a0, Hr = 0x5a3418, Bl = 0x1e4fc0, K = 0x1d1d26;
  leg(r, -2.6, 0, 6, 0x2a2a32, 0xffffff, 3.6, 5.4); leg(r, 2.6, 0, 6, 0x2a2a32, 0xffffff, 3.6, 5.4);
  box(g, 12, 8, 10, Bl, 0, 0, 11); box(g, 12.4, 8.4, 1.4, 0x2a2a32, 0, 0, 6.4, { ns: 1 });
  box(g, 5, 0.5, 5, 0xffc233, 0, 4.2, 12, { ns: 1 }); box(g, 3.6, 0.6, 3.6, 0xd62828, 0, 4.3, 12, { ns: 1 });            // the badge on his tee
  const z1 = box(g, 1, 0.7, 2.6, 0xffffff, 0.4, 4.5, 12.6, { ns: 1 }); z1.rotation.y = 0.5; const z2 = box(g, 1, 0.7, 2.6, 0xffffff, -0.4, 4.5, 11.2, { ns: 1 }); z2.rotation.y = 0.5;
  for (const k of [-1, 1]) { box(g, 3.2, 3.2, 4, Bl, k * 7.6, 0, 14.4); box(g, 2.8, 2.8, 6, Sk, k * 7.6, 0, 9.4); }
  box(g, 10, 9, 9, Sk, 0, 0, 20.5); for (const k of [-1, 1]) box(g, 1.2, 2.4, 3, Sk, k * 5.4, 0, 20.5);
  box(g, 11, 10, 3, Hr, 0, -0.5, 26); box(g, 10.6, 3, 7, Hr, 0, -4.4, 22.5); box(g, 10.4, 2, 2.6, Hr, 0, 4.4, 24.4);         // messy brown hair
  for (const [x, y, z, w] of [[-3.5, 1, 28, 3], [0, -1, 28.6, 3.4], [3.4, 2, 27.8, 3], [-5.3, -2, 24, 1.6], [5.3, -2, 24, 1.6], [1.6, 3.6, 26.6, 2.6]]) box(g, w, w, 2.4, Hr, x, y, z);
  for (const k of [-1, 1]) { box(g, 3.8, 0.5, 3.4, K, k * 2.5, 4.6, 21.2, { ns: 1 }); box(g, 2.6, 0.6, 2.2, 0xffffff, k * 2.5, 4.75, 21.2, { ns: 1 }); box(g, 1, 0.7, 1.3, K, k * 2.3, 4.85, 21, { ns: 1 }); // thick black glasses
    box(g, 0.5, 4, 0.6, K, k * 4.6, 2.6, 22, { ns: 1 }); box(g, 2.6, 0.5, 0.8, 0x3a2410, k * 2.5, 4.6, 23.6, { ns: 1 }); }
  box(g, 1.4, 0.5, 0.6, K, 0, 4.6, 21.6, { ns: 1 }); box(g, 3, 0.5, 0.6, 0xa0523a, 0, 4.6, 17.8, { ns: 1 });
  return A(r, [0, 0, 27.5, 10, 9], [4.6, 21.2, 10], [0, 16, 9, 8], [0, 11, 12, 8, 10], [-4.4, 11, 12]);
}
function Bubi() { // Bubi: long dark brown hair, a black jacket over a plaid top, a black skirt and black shoes; a shop-a-holic
  const r = rigged(), g = r.userData.rig, Sk = 0xf0c08a, Hr = 0x4a2a16, K = 0x1d1d26;
  leg(r, -2.4, 0, 6, Sk, K, 3, 4.8); leg(r, 2.4, 0, 6, Sk, K, 3, 4.8);
  box(g, 12.4, 9, 4.6, K, 0, 0, 7.6);                                                                                    // black skirt
  box(g, 12, 8, 8.4, K, 0, 0, 13.6); box(g, 5, 8.4, 7.6, 0x8a8a90, 0, 0, 13.6, { ns: 1 });                               // jacket, plaid top
  for (const [x, z] of [[-1.3, 11], [1.3, 12.6], [-1.3, 14.2], [1.3, 15.8], [1.3, 11], [-1.3, 12.6], [1.3, 14.2], [-1.3, 15.8]]) box(g, 1.3, 0.6, 1.3, (x + z) % 2 > 0 ? 0x3a3a40 : 0xc8c8d0, x, 4.3, z, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 3, 3, 9, K, k * 7.5, 0, 12.5); box(g, 2.6, 2.6, 2, Sk, k * 7.5, 0, 7.2); }
  box(g, 10, 9, 9, Sk, 0, 0, 22); for (const k of [-1, 1]) box(g, 1.2, 2.4, 3, Sk, k * 5.4, 0, 22);
  frontEyes(g, 2.3, 4.6, 22.6, 0.85); for (const k of [-1, 1]) box(g, 3, 0.5, 0.8, 0x2a1a10, k * 2.4, 4.6, 24.8, { ns: 1 });
  box(g, 2.6, 0.5, 1, 0xc0605a, 0, 4.6, 19.4, { ns: 1 });
  box(g, 11, 10, 3, Hr, 0, -0.2, 27.6); box(g, 11.2, 3, 19, Hr, 0, -4.6, 18.5);                                          // long straight hair down her back
  for (const k of [-1, 1]) { box(g, 2.2, 8, 17, Hr, k * 5.7, -0.6, 18.8); box(g, 1.8, 1.8, 13, Hr, k * 4.6, 4.2, 20.5); } // and framing her face
  const bags = new THREE.Group(); bags.visible = false; g.add(bags);                                                    // her shopping bags
  for (const [x, y, c, w, h] of [[11, -1, 0xff5d9e, 7, 9.5], [-11, -1, 0x2ec4b6, 7, 9.5], [15, -4, 0xffc233, 6, 8], [-15, -4, 0x9b5de5, 6, 8]]) {
    box(bags, w, 3.4, h, c, x, y, h / 2 + 1); box(bags, w + 0.2, 3.6, 1, 0xffffff, x, y, h + 0.6, { ns: 1 }); const hd = box(bags, w * 0.6, 0.5, 2.6, K, x, y, h + 2.4, { ns: 1 }); hd.userData.h = 1; }
  r.userData.bags = bags;
  return A(r, [0, 0, 28.5, 10, 9], [4.6, 22.6, 10], [0, 17, 9, 8], [0, 12, 12, 8, 10], [-4.4, 12, 12]);
}
function Snowman() {
  const r = rigged(), g = r.userData.rig;
  box(g, 15, 15, 10, 0xffffff, 0, 0, 5); box(g, 12, 12, 8, 0xffffff, 0, 0, 14); box(g, 10, 10, 8, 0xffffff, 0, 0, 22);
  box(g, 1.6, 5, 1.6, 0xff8c1a, 0, 7.5, 22);
  for (const k of [-1, 1]) box(g, 1.6, 0.5, 1.6, 0x1d1d26, k * 2.2, 5.1, 23.6, { ns: 1 });
  for (const z of [16, 13]) box(g, 1.6, 0.5, 1.6, 0x1d1d26, 0, 6.1, z, { ns: 1 });
  for (const z of [7, 4]) box(g, 1.8, 0.5, 1.8, 0x1d1d26, 0, 7.6, z, { ns: 1 });
  for (const k of [-1, 1]) { const a = wing(r, g, 11, 1.2, 1.2, 0x6b4423, k * 10.5, 0, 15); a.rotation.y = k * 0.4; // stick arms, with twiggy fingers
    for (const [fx, fr] of [[k * 5.6, 0.7], [k * 5.6, -0.6], [k * 6, 0], [k * 0.5, 1]]) { const f = box(a, 3.4, 0.7, 0.7, 0x5a3818, fx + k * 1.2, 0, 0.4); f.rotation.y = -k * fr; } }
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

function PiggyBank() {
  const r = rigged(), g = r.userData.rig, shiny = { m: { emissive: 0x2a0a14 } };
  legs4(r, 0xff8fb6, 3, 5, 5, -6);
  box(g, 16, 20, 14, 0xffa3c4, 0, -1, 12, shiny);
  box(g, 8, 3, 6, 0xff8fb6, 0, 10.5, 13, shiny);
  for (const k of [-1, 1]) { box(g, 1.6, 0.5, 2.2, 0xc2507a, k * 1.8, 12.1, 13.3, { ns: 1 }); const e = box(g, 4, 2, 4, 0xff8fb6, k * 5, 6, 20.5); e.rotation.y = k * 0.3; }
  frontEyes(g, 4, 9, 16.5, 0.9);
  box(g, 7, 1.8, 0.4, 0x6d2340, 0, -3, 19.1, { ns: 1 });
  const c = box(g, 5.2, 1, 4.4, 0xffc81f, 0, -3, 20.6, { m: { emissive: 0x6a4a00 } }); c.rotation.x = 0.1;
  for (const k of [-1, 1]) { box(g, 0.4, 5, 2.4, 0xffffff, k * 8.1, 3, 16, { ns: 1 }); box(g, 0.4, 2.2, 2.2, 0xffd23f, k * 8.1, -6, 10, { ns: 1 }); box(g, 0.5, 1, 1, 0xff6a9a, k * 8.15, -6, 10, { ns: 1 }); }
  box(g, 2, 2, 2, 0xff8fb6, 0, -11.8, 14); box(g, 2, 2, 2, 0xff8fb6, 1.5, -12.6, 15.6);
  return A(r, [0, 4, 19, 10, 8], [9, 16.5, 12], [-1, 9, 16, 20], [-1, 12, 16, 20, 14], [-5, 19, 12, 1]);
}
function Frankenstein() { // a patched-together monster, our own take
  const r = rigged(), g = r.userData.rig, skin = 0xd9c6e6, stitch = 0x4a3354;
  leg(r, -3.2, 0, 6, 0x3b3b4a, 0x1d1d26, 4, 5.5); leg(r, 3.2, 0, 6, 0x3b3b4a, 0x1d1d26, 4, 5.5);
  box(g, 14, 11, 13, 0x4b3a6b, 0, 0, 12.5);
  box(g, 5, 0.5, 9, 0xe8e4dc, 0, 5.6, 14, { ns: 1 });
  box(g, 4, 0.5, 4, 0x6d5a8f, -4.2, 5.6, 10, { ns: 1 }); for (const z of [8.2, 10, 11.8]) box(g, 0.4, 0.6, 1.4, stitch, -6.4, 5.7, z, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 11, 0x4b3a6b, k * 8.5, 0, 13); box(g, 3.2, 4.2, 3, skin, k * 8.5, 0, 6.5); }
  box(g, 11, 10, 11, skin, 0, 0, 25);
  for (const [x, y, h, c] of [[-4, -3, 5, 0x2f6fd0], [-1, 1, 7, 0x3a86ff], [2.5, -2, 6, 0x2f6fd0], [4, 2.5, 4, 0x5aa7ff], [-3.5, 3, 4, 0x5aa7ff], [1, -4, 5, 0x3a86ff]]) { const t = hatBox(r, 3.4, 3.4, h, c, x, y, 30 + h / 2); t.rotation.y = x * 0.06; t.rotation.x = y * 0.05; }
  box(g, 11.6, 10.6, 1.6, 0x2f6fd0, 0, 0, 30.8);
  box(g, 6, 0.5, 0.6, stitch, 1, 5.1, 28.3, { ns: 1 }); for (const x of [-1, 1, 3]) box(g, 0.4, 0.6, 1.8, stitch, x, 5.15, 28.3, { ns: 1 });
  box(g, 3.2, 0.4, 3.2, 0xffffff, -2.6, 5.1, 25.4, { ns: 1 }); box(g, 1.6, 0.5, 1.8, 0x1d1d26, -2.3, 5.25, 25.2, { ns: 1 });
  box(g, 2.2, 0.4, 2.2, 0xfff2a8, 2.8, 5.1, 25, { ns: 1 }); box(g, 1.1, 0.5, 1.1, 0x1d1d26, 2.8, 5.25, 24.9, { ns: 1 });
  box(g, 3, 0.4, 3, 0xd3c2b0, 3.4, 5.08, 21.8, { ns: 1 }); for (const z of [20.5, 23.1]) box(g, 3.2, 0.5, 0.3, stitch, 3.4, 5.15, z, { ns: 1 });
  box(g, 5, 0.5, 0.6, stitch, -0.5, 5.1, 21.6, { ns: 1 }); for (const x of [-2.5, -0.5, 1.5]) box(g, 0.4, 0.6, 1.6, stitch, x, 5.15, 21.6, { ns: 1 });
  return A(r, [0, 0, 32, 11, 10], [5, 25.4, 11], [0, 19, 14.4, 11.4], [0, 12.5, 14, 11, 13], [-5.5, 13, 11]);
}

function Mallard() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -2.6, 0, 4, 0xff9f1c, 0xff9f1c, 3.6, 4.6); leg(r, 2.6, 0, 4, 0xff9f1c, 0xff9f1c, 3.6, 4.6);
  box(g, 12, 16, 10, 0xa4a9b0, 0, -1, 9);
  box(g, 12.2, 4, 7, 0x7a3b22, 0, 6, 9.5);
  box(g, 9.6, 9.6, 1.2, 0xffffff, 0, 4, 14.6);
  box(g, 9, 9, 9, 0x1f7a4a, 0, 4, 19.6, { m: { emissive: 0x0a2a18 } });
  box(g, 5, 5, 2, 0xf2c230, 0, 10.5, 18.6);
  sideEyes(g, 9, 6, 21.5, 0.9);
  for (const k of [-1, 1]) { wing(r, g, 2, 10, 6, 0x8a8f95, k * 6.8, -1.5, 10); box(g, 2.2, 3, 2, 0x2a5bd7, k * 6.9, -3, 11, { ns: 1 }); }
  box(g, 6, 3, 3, 0x2a2a2a, 0, -10, 12); box(g, 2, 2, 2, 0x2a2a2a, 0, -10.5, 14.5);
  return A(r, [0, 4, 24.1, 9, 9], [8.5, 21.5, 9], [4, 14.6, 10, 10], [-1, 9, 12, 16, 10], [-9, 10, 10]);
}
function Goose() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 5, 0xff8c1a, 0xff8c1a, 4, 5); leg(r, 3, 0, 5, 0xff8c1a, 0xff8c1a, 4, 5);
  box(g, 13, 18, 11, 0xf5f5f0, 0, -2, 10.5);
  box(g, 5, 5, 12, 0xf5f5f0, 0, 5, 20);
  box(g, 7, 9, 7, 0xf5f5f0, 0, 7, 28.5);
  box(g, 4, 6, 3, 0xff8c1a, 0, 13.5, 27.5); box(g, 2.4, 2, 2, 0xff8c1a, 0, 11, 30.4);
  sideEyes(g, 7, 9, 29.8, 0.85);
  wing(r, g, 2, 12, 8, 0xe2e2da, -7.5, -3, 12); wing(r, g, 2, 12, 8, 0xe2e2da, 7.5, -3, 12);
  box(g, 8, 3, 5, 0xe2e2da, 0, -12, 15);
  return A(r, [0, 7, 32, 7, 9], [11.5, 29.8, 7], [5, 20, 5.4, 5.4], [-2, 10.5, 13, 18, 11], [-11, 11, 11]);
}
function RaceHorse() {
  const r = rigged(), g = r.userData.rig, c = 0x8b4a22;
  legs4(r, 0x5a3520, 9, 4, 5, -6, 0x1d1d26);
  box(g, 12, 22, 11, c, 0, -1, 14.5);
  box(g, 12.6, 9, 7.5, 0xffffff, 0, -2, 17); box(g, 12.8, 9.2, 1.8, 0xe63946, 0, -2, 14.2); box(g, 0.4, 4, 4, 0x1d1d26, 6.6, -2, 17, { ns: 1 }); box(g, 0.4, 4, 4, 0x1d1d26, -6.6, -2, 17, { ns: 1 });
  const nk = box(g, 7, 7, 11, c, 0, 10, 22); nk.rotation.x = -0.45;
  box(g, 7, 12, 7, c, 0, 15, 27.5);
  box(g, 6, 4, 5, 0x6b3518, 0, 20.5, 26.5);
  box(g, 2, 9, 0.6, 0xffffff, 0, 15.5, 31.1, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 1.8, 1.6, 3.4, c, k * 2.2, 11, 32.5); box(g, 0.5, 1, 1, 0x1d1d26, k * 1.5, 22.6, 26.6, { ns: 1 }); }
  sideEyes(g, 7, 17, 29, 0.8);
  for (const [y, z] of [[7.5, 28], [5.5, 25], [3.5, 22]]) box(g, 2, 3, 4, 0x1d1d26, 0, y, z);
  const tl = box(g, 3, 3, 11, 0x1d1d26, 0, -13, 15); tl.rotation.x = 0.4;
  return A(r, [0, 15, 31, 7, 12], [21.2, 29, 7], [10, 22, 7.4, 7.4], [-1, 14.5, 12, 22, 11], [-4, 21, 10, 1]);
}
function Fish() {
  const r = rigged(), g = r.userData.rig;
  box(g, 10, 16, 12, 0xff8c1a, 0, 0, 9);
  box(g, 10.4, 1.6, 12.4, 0xffa64d, 0, -3, 9, { ns: 1 }); box(g, 10.4, 1.6, 12.4, 0xffa64d, 0, 1.5, 9, { ns: 1 });
  box(g, 10.4, 4, 10, 0xffb366, 0, 6.5, 9);
  box(g, 2, 6, 10, 0xffb347, 0, -10, 10); box(g, 2, 4, 15, 0xffb347, 0, -13.5, 10);
  hatBox(r, 2, 8, 5, 0xffb347, 0, -1, 17);
  wing(r, g, 5, 4, 1.5, 0xffb347, -6.5, 2, 5); wing(r, g, 5, 4, 1.5, 0xffb347, 6.5, 2, 5);
  for (const k of [-1, 1]) { box(g, 0.6, 4, 4, 0xffffff, k * 5.4, 4.5, 11.5, { ns: 1 }); box(g, 0.7, 2.2, 2.4, 0x1d1d26, k * 5.5, 5, 11.3, { ns: 1 }); }
  box(g, 3, 0.6, 2, 0xc84a00, 0, 8.6, 7.5, { ns: 1 });
  return A(r, [0, 2, 15, 10, 12], [8.6, 11.5, 10], [0, 6, 10.4, 16.4], [0, 9, 10, 16, 12], [0, 15, 8, 1]);
}
function Flea() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -4.5, -4, 8, 0x4a2e18, 0x4a2e18, 2.5, 6); leg(r, 4.5, -4, 8, 0x4a2e18, 0x4a2e18, 2.5, 6);
  leg(r, -3.5, 3, 5, 0x4a2e18, 0x4a2e18, 2, 3); leg(r, 3.5, 3, 5, 0x4a2e18, 0x4a2e18, 2, 3);
  box(g, 10, 14, 9, 0x6b4528, 0, -1, 11.5);
  for (const y of [-5, -1, 3]) box(g, 10.4, 1.4, 9.4, 0x4a2e18, 0, y, 11.5, { ns: 1 });
  box(g, 7, 6, 6, 0x7a5230, 0, 7.5, 14);
  box(g, 1, 4.5, 1, 0x3a2414, 0, 12, 12.5);
  for (const k of [-1, 1]) { const an = box(g, 0.8, 0.8, 6, 0x3a2414, k * 2, 7, 19); an.rotation.y = k * 0.4; box(g, 2.6, 0.4, 2.6, 0xffffff, k * 2, 10.6, 15, { ns: 1 }); box(g, 1.3, 0.5, 1.4, 0x1d1d26, k * 2, 10.8, 15, { ns: 1 }); }
  return A(r, [0, 7.5, 17, 7, 6], [10.6, 15, 7], [4, 13.5, 7.4, 6.4], [-1, 11.5, 10, 14, 9], [-3, 16, 8, 1]);
}
function EvilWizard() { // a sinister sorcerer of our own design
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 2, 0x1d1d26, 0x1d1d26, 3.5, 4.5); leg(r, 3, 0, 2, 0x1d1d26, 0x1d1d26, 3.5, 4.5);
  box(g, 14, 12, 16, 0x3b1f5c, 0, 0, 10);
  box(g, 14.4, 12.4, 1.6, 0x2fbf71, 0, 0, 2.6); box(g, 2.4, 0.5, 14, 0x2fbf71, 0, 6.2, 10, { ns: 1 }); box(g, 14.4, 12.4, 1.4, 0x1d1d26, 0, 0, 12);
  for (const k of [-1, 1]) wing(r, g, 3.4, 4.4, 9, 0x3b1f5c, k * 8.6, 0, 13);
  box(g, 9, 9, 8, 0xb9a7c9, 0, 0, 22);
  box(g, 9.4, 3, 8, 0xcfd3d8, 0, 4, 18.5); box(g, 5, 3, 5, 0xcfd3d8, 0, 4.2, 13.5);
  for (const k of [-1, 1]) { box(g, 2, 0.5, 1.2, 0xff2b2b, k * 2.1, 4.6, 23.4, { m: { emissive: 0xaa0000 }, ns: 1 }); const br = box(g, 3, 0.6, 0.8, 0x2a2230, k * 2.1, 4.6, 24.8, { ns: 1 }); br.rotation.y = -k * 0.35; }
  hatBox(r, 15, 15, 1.2, 0x241238, 0, 0, 26.6); hatBox(r, 9, 9, 5, 0x2c1646, 0, 0, 29.7); hatBox(r, 9.4, 9.4, 1.4, 0x2fbf71, 0, 0, 28);
  hatBox(r, 6, 6, 5, 0x2c1646, -1, 1, 34.5); const tip = hatBox(r, 4, 4, 5, 0x2c1646, -3, 2.5, 38.5); tip.rotation.y = -0.5;
  box(g, 1.4, 1.4, 30, 0x5a3a22, 10.5, 3, 15); box(g, 4.4, 4.4, 4.4, 0x7dff6a, 10.5, 3, 31.5, { m: { emissive: 0x2a8a1a } });
  return A(r, [0, 0, 26, 9, 9], [4.5, 23.4, 9], [0, 18, 14.4, 12.4], [0, 10, 14, 12, 16], [-6, 12, 11]);
}
function Giraffe() {
  const r = rigged(), g = r.userData.rig, y = 0xf0c060, sp = 0x9a5a2a;
  legs4(r, 0xe8b04a, 10, 4, 4.5, -5, 0x5a3a22);
  box(g, 12, 16, 9, y, 0, -1, 14.5);
  for (const [x, yy, z] of [[6.1, 2, 15], [6.1, -5, 13], [-6.1, -1, 16], [-6.1, 4, 12.5], [0, -2, 19.1]]) box(g, x ? 0.4 : 4, x ? 4 : 4, x ? 3 : 0.4, sp, x, yy, z, { ns: 1 });
  box(g, 5, 5, 18, y, 0, 6, 27);
  for (const z of [22, 28, 33]) box(g, 5.4, 2.4, 2.4, sp, 0, 6, z, { ns: 1 });
  box(g, 1.4, 3, 16, sp, 0, 3.4, 27);
  box(g, 6, 9, 6, y, 0, 8, 38);
  box(g, 5, 3, 4, 0xe8d0a0, 0, 13, 37);
  for (const k of [-1, 1]) { hatBox(r, 1.4, 1.4, 3, 0xa0602a, k * 1.6, 6, 42.5); hatBox(r, 2, 2, 1.4, 0x6b3a1a, k * 1.6, 6, 44.4); box(g, 2.6, 1.4, 1.4, y, k * 4, 6, 40); }
  sideEyes(g, 6, 9.5, 39, 0.8);
  box(g, 1.2, 1.2, 8, y, 0, -9.5, 14); box(g, 2, 2, 3, sp, 0, -9.5, 9.5);
  return A(r, [0, 8, 41, 6, 9], [12.5, 39, 6], [6, 24, 5.4, 5.4], [-1, 14.5, 12, 16, 9], [-4, 19, 10, 1]);
}
function Gingerbread() {
  const r = rigged(), g = r.userData.rig, c = 0xc07a3a, ic = 0xffffff;
  for (const k of [-1, 1]) { leg(r, k * 3.4, 0, 5, c, c, 4, 4); box(g, 4.2, 0.4, 0.8, ic, k * 3.4, 3.2, 2.2, { ns: 1 }); }
  box(g, 14, 6, 14, c, 0, 0, 11);
  for (const k of [-1, 1]) { wing(r, g, 5, 6, 3.5, c, k * 9, 0, 15); box(g, 0.8, 6.4, 3.8, ic, k * 11.2, 0, 15, { ns: 1 }); }
  box(g, 11, 6, 9, c, 0, 0, 23.5);
  for (const [cc, z] of [[0xe63946, 15], [0x3ccf6e, 11.5], [0xe63946, 8]]) box(g, 2, 0.8, 2, cc, 0, 3.2, z, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 1.6, 0.6, 1.8, 0x3a2414, k * 2.3, 3.1, 25, { ns: 1 }); box(g, 1, 0.6, 1, ic, k * 2.6, 3.2, 25.6, { ns: 1 }); }
  box(g, 4, 0.5, 0.8, ic, 0, 3.15, 21.3, { ns: 1 }); for (const k of [-1, 1]) box(g, 0.8, 0.5, 1.2, ic, k * 2.2, 3.15, 21.9, { ns: 1 });
  box(g, 11.4, 6.4, 0.8, ic, 0, 0, 27.6, { ns: 1 });
  return A(r, [0, 0, 28, 11, 6], [3.1, 25, 11], [0, 18, 14.4, 6.4], [0, 11, 14, 6, 14], [-3, 11, 11]);
}
function Clown() { // our own clown: blue polka-dot suit, green curls, little purple hat
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 5, 0x3a86ff, 0xe63946, 4.6, 8); leg(r, 3, 0, 5, 0x3a86ff, 0xe63946, 4.6, 8);
  box(g, 13, 11, 12, 0x3a86ff, 0, 0, 11);
  for (const [x, z, cc] of [[-3, 14, 0xffd23f], [3, 9, 0xe63946], [-2, 7.5, 0x3ccf6e], [3.5, 15, 0xffffff]]) box(g, 2.4, 0.5, 2.4, cc, x, 5.6, z, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 9, 0x3a86ff, k * 8, 0, 12); box(g, 3.4, 4.4, 2.4, 0xffffff, k * 8, 0, 7); }
  box(g, 16, 14, 2, 0xffffff, 0, 0, 17.8); box(g, 16.4, 14.4, 0.8, 0xe63946, 0, 0, 16.6);
  box(g, 10, 10, 9, 0xffe8d6, 0, 0, 22.5);
  box(g, 2.8, 2, 2.8, 0xff2b2b, 0, 5.9, 22.4, { m: { emissive: 0x550000 } });
  box(g, 5, 0.5, 1, 0xe63946, 0, 5.1, 19.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 1, 0.5, 1.2, 0xe63946, k * 2.6, 5.1, 20.3, { ns: 1 });
  frontEyes(g, 2.3, 5, 24.6, 0.75);
  for (const k of [-1, 1]) { box(g, 4, 8, 6, 0x3ccf6e, k * 6.4, 0, 23.5); box(g, 3, 6, 4, 0x2fbf5e, k * 7.6, 1, 21); }
  hatBox(r, 7, 7, 1, 0x8e5cf7, 0, 0, 27.5); hatBox(r, 5, 5, 5, 0x8e5cf7, 0, 0, 30.5); hatBox(r, 5.4, 5.4, 1.2, 0xffd23f, 0, 0, 29); hatBox(r, 2, 2, 2, 0xffd23f, 1.5, 0, 33.5);
  return A(r, [0, 0, 27, 10, 10], [5, 24.6, 10], [0, 17.8, 16.4, 14.4], [0, 11, 13, 11, 12], [-5.5, 12, 11]);
}
function PolarBear() {
  const r = rigged(), g = r.userData.rig, w = 0xf7f7f2;
  legs4(r, 0xf2f2ee, 5, 5, 4.5, -6, 0xdcdcd4);
  box(g, 16, 22, 13, w, 0, -1, 11.5);
  box(g, 11, 10, 9, w, 0, 13, 15.5);
  box(g, 6, 4, 4, 0xeeeeea, 0, 19, 14);
  box(g, 2.6, 1, 1.8, 0x1d1d26, 0, 21, 15.6, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 2.6, 2, 2.6, 0xf2f2ee, k * 4, 11, 21.2); box(g, 1.4, 0.4, 1.4, 0xc9c9c0, k * 4, 12, 21.2, { ns: 1 }); }
  frontEyes(g, 2.8, 18, 17.4, 0.7);
  box(g, 3, 2, 3, 0xf2f2ee, 0, -12.5, 15);
  return A(r, [0, 13, 20, 11, 10], [18, 17.4, 11], [13, 12, 11.4, 10.4], [-1, 11.5, 16, 22, 13], [-2, 18, 12, 1]);
}

function Alligator() {
  const r = rigged(), g = r.userData.rig, c = 0x3f7a3a, c2 = 0x2f6a2c;
  legs4(r, c2, 3, 6, 5, -6);
  box(g, 13, 22, 7, c, 0, -1, 6.5);
  for (const y of [-8, -3, 2, 7]) for (const k of [-1, 1]) box(g, 2.4, 2.4, 1.6, c2, k * 2.8, y, 10.8);
  box(g, 10, 14, 6, c, 0, 15, 7);
  box(g, 10.4, 6, 1, 0xf5f5e8, 0, 19, 4.6, { ns: 1 });
  for (const x of [-4, -1.5, 1.5, 4]) box(g, 1, 1, 1.6, 0xffffff, x, 21.6, 4.4, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 3, 3, 3, c, k * 3, 10, 11); box(g, 0.5, 1.8, 1.8, 0xffe066, k * 4.6, 10.4, 11.4, { ns: 1 }); box(g, 0.6, 0.8, 1.4, 0x111111, k * 4.7, 10.6, 11.4, { ns: 1 }); box(g, 1.2, 0.6, 0.8, 0x1d3a1a, k * 2, 22, 9.6, { ns: 1 }); }
  box(g, 8, 10, 5, c, 0, -16, 5.5); box(g, 5, 8, 4, c, 0, -24, 5); box(g, 3, 6, 3, c, 0, -30, 4.5);
  return A(r, [0, 10, 12.5, 6, 6], [22, 11.4, 9], [8, 8, 10.4, 6.4], [-1, 6.5, 13, 22, 7], [-2, 10, 11, 1]);
}
function Yeti() {
  const r = rigged(), g = r.userData.rig, w = 0xf2f6fa, sh = 0xdde8f0, sk = 0x8ab0c8;
  leg(r, -4, 0, 6, w, 0x8ab0c8, 5, 6); leg(r, 4, 0, 6, w, 0x8ab0c8, 5, 6);
  box(g, 18, 14, 16, w, 0, 0, 14);
  for (const [x, z] of [[-6, 9], [5, 12], [-2, 18], [7, 20]]) box(g, 3, 14.4, 3, sh, x, 0, z);
  for (const k of [-1, 1]) { wing(r, g, 5, 6, 14, w, k * 11.5, 1, 14); box(g, 5.4, 6.4, 3, sk, k * 11.5, 1, 6.5); }
  box(g, 14, 12, 11, w, 0, 0, 27.5);
  box(g, 10, 0.6, 8, sk, 0, 6.2, 26.5, { ns: 1 });
  whiteEyes(g, 2.4, 6.3, 28, 0.85);
  box(g, 5, 0.6, 1.2, 0x2a4a5f, 0, 6.6, 23.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 1, 0.6, 1.4, 0xffffff, k * 1.6, 6.7, 23, { ns: 1 });
  box(g, 15, 13, 3, sh, 0, 0, 34);
  return A(r, [0, 0, 35.5, 14, 12], [6.3, 28, 14], [0, 22, 18.4, 14.4], [0, 14, 18, 14, 16], [-7, 15, 13]);
}
function Tiger() {
  const r = rigged(), g = r.userData.rig, o = 0xf08a24, k = 0x1d1d26;
  legs4(r, o, 5, 4.5, 5, -5, 0xfff3e0);
  box(g, 13, 20, 10, o, 0, -1, 10);
  for (const y of [-8, -4, 0, 4]) box(g, 13.4, 1.6, 10.4, k, 0, y, 10.2, { ns: 1 });
  box(g, 12, 10, 10, o, 0, 12, 15);
  box(g, 7, 3, 4, 0xfff3e0, 0, 17.6, 12.5); box(g, 2.4, 1, 1.4, 0xf06292, 0, 19.2, 14, { ns: 1 });
  for (const x of [-3, 0, 3]) box(g, 1, 0.6, 3, k, x, 17.1, 19, { ns: 1 });
  for (const s of [-1, 1]) { box(g, 3, 2, 3, o, s * 4, 10, 21.5); box(g, 1.6, 0.4, 1.6, 0xfff3e0, s * 4, 11.1, 21.5, { ns: 1 }); box(g, 0.4, 3, 1.2, k, s * 6.1, 12, 15, { ns: 1 }); }
  frontEyes(g, 2.8, 17, 17.4, 0.8);
  const tl = box(g, 2.4, 2.4, 12, o, 0, -11.5, 15); tl.rotation.x = -0.4; box(g, 2.6, 2.6, 3, k, 0, -14, 20.5);
  return A(r, [0, 12, 20, 12, 10], [17, 17.4, 12], [12, 11, 12.4, 10.4], [-1, 10, 13, 20, 10], [-2, 15, 11, 1]);
}
function Elephant() {
  const r = rigged(), g = r.userData.rig, c = 0x9aa3ae;
  legs4(r, c, 7, 5.5, 5, -6, 0xdde2e8);
  box(g, 17, 22, 14, c, 0, -1, 14);
  box(g, 14, 10, 12, c, 0, 13, 18);
  for (const k of [-1, 1]) { const e = box(g, 2, 9, 12, 0x8a93a0, k * 9, 11, 18); e.rotation.z = -k * 0.35; box(g, 1.6, 4, 1.6, 0xfffbe8, k * 4, 19, 11.5); }
  box(g, 5, 4, 6, c, 0, 19.5, 14); box(g, 4, 4, 6, c, 0, 21.5, 9); box(g, 3.4, 4, 3, c, 0, 23, 5);
  frontEyes(g, 4, 17.9, 20.5, 0.75);
  box(g, 1.4, 1.4, 7, c, 0, -12.5, 14); box(g, 2.4, 2, 2, 0x5a5f6a, 0, -12.5, 10);
  return A(r, [0, 13, 24, 14, 10], [18, 20.5, 14], [13, 12.5, 14.4, 10.4], [-1, 14, 17, 22, 14], [-3, 21, 13, 1]);
}
function Axolotl() {
  const r = rigged(), g = r.userData.rig, p = 0xffb3c8, p2 = 0xff7aa2;
  legs4(r, p, 2, 5, 4, -4);
  box(g, 11, 16, 7, p, 0, -2, 5.5);
  box(g, 13, 10, 8, p, 0, 9, 7);
  for (const s of [-1, 1]) for (const [y, z, a] of [[8, 13, 0.6], [10, 9.5, 0.2], [12, 6.5, -0.2]]) { const f = box(g, 6, 1.6, 2, p2, s * 8.5, y, z); f.rotation.y = -s * a; }
  frontEyes(g, 3.2, 14, 8.5, 0.7);
  box(g, 5, 0.5, 0.8, 0xc2507a, 0, 14.1, 5.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 0.8, 0.5, 1, 0xc2507a, k * 2.8, 14.1, 6.2, { ns: 1 });
  box(g, 2, 6, 4, p2, 0, -1, 10.5);
  box(g, 6, 10, 5, p, 0, -14, 5); box(g, 1.6, 12, 7, p2, 0, -15, 6);
  return A(r, [0, 9, 11, 13, 10], [14, 8.5, 13], [4, 7, 11.4, 6], [-2, 5.5, 11, 16, 7], [-3, 9, 9, 1]);
}
function Whale() {
  const r = rigged(), g = r.userData.rig, b = 0x3a7bd5;
  box(g, 16, 24, 13, b, 0, 0, 8.5);
  box(g, 16.4, 16, 5, 0xdfefff, 0, 3, 4);
  for (const x of [-4, 0, 4]) box(g, 0.8, 12, 0.6, 0xa8c8f0, x, 4, 1.6, { ns: 1 });
  box(g, 14, 6, 9, b, 0, 14, 9);
  for (const k of [-1, 1]) { box(g, 0.5, 2.4, 2.4, 0xffffff, k * 7.3, 13, 11.5, { ns: 1 }); box(g, 0.6, 1.4, 1.4, 0x111111, k * 7.4, 13.4, 11.4, { ns: 1 }); wing(r, g, 6, 5, 1.6, b, k * 10, 6, 4); }
  box(g, 6, 0.6, 1, 0x1d3a6b, 0, 17.1, 6.5, { ns: 1 });
  box(g, 8, 8, 6, b, 0, -15, 9); for (const k of [-1, 1]) { const f = box(g, 9, 5, 1.8, b, k * 5, -20, 12); f.rotation.y = k * 0.3; }
  for (const [x, z, s] of [[0, 17, 2], [-1.6, 20, 2.4], [1.6, 20, 2.4], [-3, 22.5, 2], [3, 22.5, 2]]) box(g, s, s, s, 0xbfe7ff, x, 2, z, { ns: 1, m: { transparent: true, opacity: 0.85 } });
  return A(r, [0, 3, 15, 14, 12], [17.1, 11.5, 14], [6, 9, 16.4, 20], [0, 8.5, 16, 24, 13], [-2, 15, 12, 1]);
}
function Moose() {
  const r = rigged(), g = r.userData.rig, c = 0x6b4226, d = 0x4a2e1a;
  legs4(r, d, 10, 4.5, 5, -6, 0x2a1a10);
  box(g, 14, 22, 12, c, 0, -1, 16);
  box(g, 14.4, 8, 6, d, 0, 6, 20);
  const nk = box(g, 7, 7, 10, c, 0, 10, 21); nk.rotation.x = -0.4;
  box(g, 8, 14, 8, c, 0, 15, 24); box(g, 7, 5, 6, 0x5a3820, 0, 21, 22.5);
  box(g, 2.6, 3, 6, d, 0, 13, 17.5);
  for (const k of [-1, 1]) { box(g, 2.6, 1.6, 2, c, k * 5, 12, 27.5); const a = hatBox(r, 12, 3, 1.6, 0xd9c49a, k * 9, 12, 31); a.rotation.y = -k * 0.35; for (const x of [5, 9, 13]) hatBox(r, 1.6, 1.6, 4, 0xd9c49a, k * x, 12, 33.5); }
  sideEyes(g, 8, 18, 26.5, 0.8);
  return A(r, [0, 15, 28, 8, 14], [22, 26.5, 8], [10, 21, 7.4, 7.4], [-1, 16, 14, 22, 12], [-4, 22, 12, 1]);
}

function Nutcracker() {
  const r = rigged(), g = r.userData.rig, skin = 0xf6d8b8;
  leg(r, -3, 0, 7, 0x2b4fd8, 0x1d1d26, 4, 5.5); leg(r, 3, 0, 7, 0x2b4fd8, 0x1d1d26, 4, 5.5);
  box(g, 13, 10, 12, 0xd62828, 0, 0, 13);
  box(g, 13.4, 10.4, 1.6, 0xffffff, 0, 0, 9.4); box(g, 3, 0.5, 2, 0xffd23f, 0, 5.3, 9.4, { ns: 1 });
  for (const z of [17, 14.5, 12]) box(g, 1.4, 0.5, 1.4, 0xffd23f, 0, 5.15, z, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 4, 6, 2, 0xffd23f, k * 7.5, 0, 19.2); wing(r, g, 3, 4, 10, 0xd62828, k * 8, 0, 13); box(g, 3.4, 4.4, 2.5, 0xffffff, k * 8, 0, 7); }
  box(g, 10, 9, 9, skin, 0, 0, 23.5);
  box(g, 10.4, 3, 4, 0xffffff, 0, 3.4, 20.5); box(g, 6, 0.5, 0.8, 0x1d1d26, 0, 5, 21.6, { ns: 1 }); for (const x of [-2, 0, 2]) box(g, 0.6, 0.6, 1.2, 0xffffff, x, 5.05, 21.6, { ns: 1 });
  box(g, 6, 1, 1.4, 0x1d1d26, 0, 4.7, 23, { ns: 1 }); for (const k of [-1, 1]) box(g, 1.6, 0.5, 1.2, 0xff9aa8, k * 3.6, 4.55, 23.2, { ns: 1 });
  frontEyes(g, 2.2, 4.4, 25.4, 0.7);
  hatBox(r, 10, 9, 12, 0x1d1d26, 0, 0, 34); hatBox(r, 10.4, 9.4, 1.6, 0xffd23f, 0, 0, 29); hatBox(r, 3, 0.5, 3, 0xffd23f, 0, 4.7, 33, { ns: 1 }); hatBox(r, 2, 2, 6, 0xffffff, 0, -1, 43);
  return A(r, [0, 0, 28, 10, 9], [4.5, 25.4, 10], [0, 19, 13.4, 10.4], [0, 13, 13, 10, 12], [-5, 13, 11]);
}
function GummyBear() {
  const r = rigged(), g = r.userData.rig, c = 0xff3355, o = { m: { transparent: true, opacity: 0.82, emissive: 0x3a0010 } };
  const b = (w, d, h, x, y, z) => box(g, w, d, h, c, x, y, z, o);
  for (const k of [-1, 1]) { const l = new THREE.Group(); l.position.set(k * 3 * Z, 0, 4 * Z); g.add(l); box(l, 4, 4, 4, c, 0, 0, -2, o); r.userData.legs.push(l); }
  b(14, 11, 13, 0, 0, 10.5); box(g, 9, 0.5, 8, 0xff8aa0, 0, 5.6, 10, { ns: 1, m: { transparent: true, opacity: 0.7 } });
  for (const k of [-1, 1]) { const w = box(g, 3, 4, 7, c, k * 8.5, 1, 13, o); r.userData.wings.push(w); }
  b(12, 10, 10, 0, 0, 22); for (const k of [-1, 1]) b(4, 3, 4, k * 4.5, 0, 28);
  b(5, 2, 3.5, 0, 5.8, 20.5); box(g, 1.8, 0.6, 1.2, 0x7a0018, 0, 6.9, 21.4, { ns: 1 });
  for (const k of [-1, 1]) box(g, 1.4, 0.6, 1.8, 0x5a0010, k * 2.6, 5.1, 24, { ns: 1 });
  return A(r, [0, 0, 27, 12, 10], [5, 23.5, 12], [0, 17, 14.4, 11.4], [0, 10.5, 14, 11, 13], [-5.5, 11, 11]);
}
function Pinata() {
  const r = rigged(), g = r.userData.rig, cols = [0xff5d9e, 0xffd23f, 0x3a86ff, 0x3ccf6e, 0xff9f1c, 0xb08bff];
  legs4(r, 0xff5d9e, 7, 3.5, 5, -5, 0xffd23f);
  for (let i = 0; i < 5; i++) box(g, 10.4, 18.4, 2, cols[i], 0, 0, 8 + i * 2);
  for (let i = 0; i < 4; i++) box(g, 6.4, 6.4, 2, cols[(i + 2) % 6], 0, 7, 17 + i * 2);
  for (let i = 0; i < 4; i++) box(g, 8.4, 11, 1.8, cols[(i + 4) % 6], 0, 10, 23.3 + i * 1.8);
  for (const k of [-1, 1]) { box(g, 2, 2, 7, cols[k > 0 ? 0 : 3], k * 2.5, 8, 33); box(g, 2.4, 0.5, 2.4, 0xffffff, k * 2.4, 15.8, 27, { ns: 1 }); box(g, 1.2, 0.6, 1.4, 0x1d1d26, k * 2.4, 15.9, 26.8, { ns: 1 }); }
  box(g, 3, 1, 1.6, 0x1d1d26, 0, 15.8, 24.5, { ns: 1 });
  box(g, 2, 6, 2, cols[5], 0, -12, 14); box(g, 3, 3, 3, cols[1], 0, -15, 13);
  box(g, 0.6, 0.6, 14, 0xeeeeee, 0, 0, 25);
  return A(r, [0, 10, 30.5, 8, 11], [15.6, 27, 8], [7, 20, 6.8, 6.8], [0, 12, 10, 18, 10], [-2, 18, 9, 1]);
}
function Meerkat() {
  const r = rigged(), g = r.userData.rig, c = 0xc9a26e;
  leg(r, -2.2, 1, 4, 0xb08a5a, 0xb08a5a, 2.6, 3.5); leg(r, 2.2, 1, 4, 0xb08a5a, 0xb08a5a, 2.6, 3.5);
  box(g, 9, 8, 14, c, 0, 0, 11); box(g, 6, 0.5, 10, 0xe8d2a8, 0, 4.1, 10, { ns: 1 });
  box(g, 8, 9, 7, c, 0, 1, 22); box(g, 4, 3, 3, c, 0, 6.5, 21); box(g, 1.6, 0.6, 1.2, 0x1d1d26, 0, 8.1, 21.8, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 2.6, 0.5, 2.6, 0x3a2a1a, k * 2.2, 5.6, 23.2, { ns: 1 }); box(g, 1, 0.6, 1, 0xffffff, k * 2.2 + 0.4, 5.7, 23.7, { ns: 1 }); box(g, 1.6, 1.6, 1.6, 0x6b4a2a, k * 4.4, 0, 24); wing(r, g, 2, 2.4, 5, 0xb08a5a, k * 5, 3, 14); }
  box(g, 2, 10, 2, 0xb08a5a, 0, -8, 2); box(g, 2.2, 3, 2.2, 0x3a2a1a, 0, -12.5, 2);
  return A(r, [0, 1, 25.5, 8, 9], [5.6, 23.2, 8], [0, 18, 9.4, 8.4], [0, 11, 9, 8, 14], [-4, 12, 8]);
}
function RiverboatMouse() { // our own riverboat mouse: black, white face, big round ears, a tin-can captain's cap
  const r = rigged(), g = r.userData.rig, K = 0x1d1d22, W2 = 0xfbf7ee;
  leg(r, -2.8, 0, 5, K, 0x5a3a22, 3.5, 5); leg(r, 2.8, 0, 5, K, 0x5a3a22, 3.5, 5);
  box(g, 12.4, 10.4, 5, W2, 0, 0, 7.5);                                                                 // white shorts
  box(g, 12, 10, 8, K, 0, 0, 13.5);                                                                     // plain black shirt
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 8, K, k * 7.5, 0, 12.5); box(g, 3.4, 4.2, 2.6, 0xffffff, k * 7.5, 0, 7.6); } // arms, white gloves
  box(g, 10, 9, 8, K, 0, 0, 21);                                                                        // black head
  box(g, 8.4, 1, 6.4, W2, 0, 4.4, 20.2, { ns: 1 }); box(g, 6, 5, 4.4, W2, 0, 6.4, 18.8);                  // white face and snout
  box(g, 2.4, 1.4, 1.8, K, 0, 9.1, 19.6, { ns: 1 });                                                     // black nose
  for (const k of [-1, 1]) box(g, 1.4, 0.6, 3, K, k * 1.8, 5.1, 22, { ns: 1 });                            // black eyes
  for (const k of [-1, 1]) { const e = new THREE.Mesh(cyl(4.6, 1.2, 16), mat(K)); e.position.set(k * 6.4 * Z, -1 * Z, 27.5 * Z); e.rotation.z = k * 0.25; g.add(e); e.castShadow = true; } // big round ears
  const hat = new THREE.Mesh(cyl(3.6, 6, 14), mat(0xffffff)); hat.rotation.x = PI / 2; hat.position.set(0, 0.6 * Z, 28 * Z); g.add(hat); r.userData.hat.push(hat); // can-shaped cap
  const top = new THREE.Mesh(cyl(3.7, 0.8, 14), mat(0xe4e4e4)); top.rotation.x = PI / 2; top.position.set(0, 0.6 * Z, 31.2 * Z); g.add(top); r.userData.hat.push(top);
  r.userData.hat.push(hatBox(r, 6, 3, 0.8, 0x1d1d26, 0, 4, 25.3));                                         // short peak
  const tl = box(g, 1, 16, 1, K, 0, -12, 7); tl.rotation.x = 0.3; const t2 = box(g, 1, 6, 1, K, 0, -19.4, 4.2); t2.rotation.x = -0.4; // long thin black tail
  return A(r, [0, 0, 25, 10, 9], [5, 22, 10], [0, 17.5, 12.4, 10.4], [0, 12, 12, 10, 10], [-5, 12, 10]);
}
function ChristmasElf() {
  const r = rigged(), g = r.userData.rig, skin = 0xf6d0b0;
  for (const k of [-1, 1]) { const l = leg(r, k * 2.6, 0, 5, 0xd62828, 0x2e8b3e, 3.5, 6); box(l, 2.2, 2.2, 1.2, 0xffffff, 0, 0, -2.5); box(l, 2, 2, 2, 0x2e8b3e, 0, 4.4, -2.6); }
  box(g, 12, 9, 10, 0x2e8b3e, 0, 0, 10);
  box(g, 12.4, 9.4, 1.6, 0x1d1d26, 0, 0, 7.6); box(g, 2.4, 0.5, 2, 0xffd23f, 0, 4.8, 7.6, { ns: 1 });
  for (let i = 0; i < 5; i++) { const zz = box(g, 2.4, 9.6, 2.4, 0xd62828, -4.8 + i * 2.4, 0, 15.2); zz.rotation.y = PI / 4; }
  for (const k of [-1, 1]) wing(r, g, 2.6, 3, 8, 0x2e8b3e, k * 7.3, 0, 11);
  box(g, 9, 9, 8, skin, 0, 0, 20);
  for (const k of [-1, 1]) { const e = box(g, 1.2, 2.4, 4, skin, k * 5, 0, 21); e.rotation.y = -k * 0.6; box(g, 1.8, 0.4, 1.2, 0xff9aa8, k * 3, 4.6, 18.8, { ns: 1 }); }
  frontEyes(g, 2, 4.5, 21, 0.7); box(g, 3, 0.5, 0.6, 0x7a2a1a, 0, 4.6, 18, { ns: 1 });
  hatBox(r, 9.6, 9.6, 1.6, 0xd62828, 0, 0, 24.6); hatBox(r, 8, 8, 3, 0x2e8b3e, 0, 0, 27); hatBox(r, 6, 6, 3, 0x2e8b3e, 0.6, -0.6, 30); hatBox(r, 4, 4, 3, 0x2e8b3e, 1.4, -1.4, 33); hatBox(r, 2.4, 2.4, 2.6, 0x2e8b3e, 2.4, -2.4, 35.6); hatBox(r, 2.2, 2.2, 2.2, 0xffd23f, 3.4, -3.4, 37.6, { m: { emissive: 0x5a4400 } });
  return A(r, [0, 0, 24, 9, 9], [4.5, 21, 9], [0, 15.4, 12.4, 9.4], [0, 10, 12, 9, 10], [-4.5, 10, 10]);
}
function Spaceman() {
  const r = rigged(), g = r.userData.rig;
  leg(r, -3, 0, 6, 0xf2f2f2, 0x9aa3b1, 4, 5); leg(r, 3, 0, 6, 0xf2f2f2, 0x9aa3b1, 4, 5);
  box(g, 14, 11, 13, 0xf2f2f2, 0, 0, 12.5);
  box(g, 6, 0.5, 4, 0x3a4050, 0, 5.6, 14, { ns: 1 }); for (const [x, c] of [[-1.6, 0xff3b3b], [0, 0x3ccf6e], [1.6, 0x3a86ff]]) box(g, 1, 0.6, 1, c, x, 5.9, 14.6, { m: { emissive: 0x333333 }, ns: 1 });
  box(g, 3, 0.5, 2, 0x3a86ff, -4.5, 5.6, 17, { ns: 1 }); box(g, 3, 0.6, 1, 0xe63946, -4.5, 5.7, 17, { ns: 1 });
  box(g, 12, 5, 12, 0xdfe4ea, 0, -7.5, 13);
  for (const k of [-1, 1]) { wing(r, g, 3.4, 4.4, 10, 0xf2f2f2, k * 8.7, 0, 13); box(g, 3.8, 4.8, 3, 0x9aa3b1, k * 8.7, 0, 7.5); }
  box(g, 12, 12, 11, 0xffffff, 0, 0, 24.5);
  box(g, 9, 0.6, 6, 0xd4a017, 0, 6.1, 25, { m: { emissive: 0x3a2a00 }, ns: 1 }); box(g, 2, 0.7, 1.4, 0xffffff, -2.5, 6.2, 26.5, { ns: 1 });
  box(g, 2, 2, 2, 0xfff3b0, 6, 2, 28, { m: { emissive: 0xffe680 }, ns: 1 });
  return A(r, [0, 0, 30, 12, 12], [6.1, 25, 12], [0, 19.5, 14.4, 11.4], [0, 12.5, 14, 11, 13], [-10, 13, 11]);
}
function RonaldDuck() { // yellow duck, purple cap, dark blue shirt, purple sneakers
  const r = rigged(), g = r.userData.rig, y = 0xffd84a;
  leg(r, -2.8, 0, 4, 0xffb020, 0x8e5cf7, 4.2, 5.6); leg(r, 2.8, 0, 4, 0xffb020, 0x8e5cf7, 4.2, 5.6);
  box(g, 13, 13, 10, 0x1d2a6b, 0, -1, 9); box(g, 13.4, 13.4, 1.2, 0x15204f, 0, -1, 13.6);
  for (const k of [-1, 1]) { wing(r, g, 2.4, 9, 6, 0x1d2a6b, k * 7.6, -1, 10); box(g, 2.6, 3, 2.4, y, k * 7.6, 3, 7.6); }
  box(g, 10, 10, 9, y, 0, 2, 18.5);
  box(g, 6, 5.5, 2.6, 0xffb020, 0, 8.8, 17.2); box(g, 5.6, 5, 1, 0xff9a10, 0, 8.6, 15.6);
  frontEyes(g, 2.2, 6.9, 20.4, 0.8);
  box(g, 6, 3, 4, y, 0, -8.5, 10);
  hatBox(r, 10.6, 10.6, 3, 0x8e5cf7, 0, 2, 24.4); hatBox(r, 8, 5, 1, 0x7a48e0, 0, 8.6, 23.4); hatBox(r, 1.6, 1.6, 1, 0xffffff, 0, 2, 26.4);
  return A(r, [0, 2, 23, 10, 10], [7, 20.4, 10], [-1, 14, 13.4, 13.4], [-1, 9, 13, 13, 10], [-7.5, 10, 11]);
}
function Chipmunk() {
  const r = rigged(), g = r.userData.rig, c = 0xb5733a;
  leg(r, -2.5, 1, 3, 0x8b5a2b, 0x8b5a2b, 3, 4); leg(r, 2.5, 1, 3, 0x8b5a2b, 0x8b5a2b, 3, 4);
  box(g, 10, 10, 10, c, 0, 0, 8);
  for (const [x, col] of [[-2.4, 0x2a1a10], [0, 0xf5e6c8], [2.4, 0x2a1a10]]) box(g, 1.2, 10.4, 1, col, x, 0, 13.2, { ns: 1 });
  box(g, 6, 0.5, 7, 0xf5e6c8, 0, 5.1, 8, { ns: 1 });
  box(g, 9, 8, 8, c, 0, 2, 17);
  for (const k of [-1, 1]) { box(g, 3, 3, 3, 0xf0d6a8, k * 4, 4.5, 15.6); box(g, 0.5, 3, 1, 0x2a1a10, k * 4.6, 3, 18.6, { ns: 1 }); box(g, 2, 1.6, 2.4, c, k * 3, 1, 21.6); }
  box(g, 4, 2, 3, 0xf0d6a8, 0, 6.8, 16.4); box(g, 1.6, 0.6, 1.2, 0x5a3a22, 0, 7.9, 17.4, { ns: 1 });
  sideEyes(g, 9, 4, 18.6, 0.9);
  box(g, 3, 4, 12, c, 0, -6.5, 12); box(g, 3.2, 1, 12.2, 0x2a1a10, 0, -8, 12, { ns: 1 });
  return A(r, [0, 2, 21, 9, 8], [6, 18.6, 9], [0, 13, 10.4, 10.4], [0, 8, 10, 10, 10], [-5.5, 8, 8]);
}
function Turtle() {
  const r = rigged(), g = r.userData.rig, sk = 0x8ab060;
  legs4(r, sk, 3, 6, 5, -5);
  box(g, 17, 19, 2, 0xc9a86a, 0, 0, 5.5);
  box(g, 16, 18, 7, 0x3f7a3a, 0, 0, 9.5); box(g, 12, 14, 3, 0x4f8a46, 0, 0, 14.5);
  for (const [x, y] of [[-3, -4], [3, -4], [-3, 1], [3, 1], [0, 5], [0, -8]]) box(g, 4, 4, 0.6, 0x2f6a2c, x, y, 16.2, { ns: 1 });
  box(g, 7, 7, 6, sk, 0, 11, 8); box(g, 4, 3, 1, 0x5a7a3a, 0, 14.6, 6.6, { ns: 1 });
  frontEyes(g, 2, 14.4, 9.6, 0.7);
  box(g, 2, 3, 2, sk, 0, -11, 6);
  return A(r, [0, 0, 16, 12, 14], [14.5, 9.6, 7], [11, 6.5, 7.4, 7.4], [0, 9.5, 16, 18, 7], [0, 16, 12, 1]);
}
function Peacock() {
  const r = rigged(), g = r.userData.rig, b = 0x1f6fd0;
  leg(r, -2.5, 0, 6, 0x9aa3ae, 0x9aa3ae, 3, 4); leg(r, 2.5, 0, 6, 0x9aa3ae, 0x9aa3ae, 3, 4);
  box(g, 11, 14, 10, b, 0, 0, 11);
  for (const k of [-1, 1]) wing(r, g, 2, 10, 7, 0x2e8b6a, k * 6.5, -1, 11);
  box(g, 5, 5, 10, b, 0, 5, 20); box(g, 6, 7, 6, b, 0, 7, 27);
  box(g, 2, 3, 2, 0xd9c49a, 0, 11.5, 26.5);
  for (const k of [-1, 1]) box(g, 0.5, 4, 1, 0xffffff, k * 3.05, 8, 27.5, { ns: 1 });
  sideEyes(g, 6, 8.5, 28.2, 0.8);
  for (const x of [-1.6, 0, 1.6]) { hatBox(r, 0.6, 0.6, 4, 0x1f6fd0, x, 6, 31.5); hatBox(r, 1.4, 1.4, 1.4, 0x3ccfdf, x, 6, 34); }
  const fan = new THREE.Group(); fan.position.set(0, -7 * Z, 12 * Z); fan.rotation.x = -0.25; g.add(fan);
  for (let i = -4; i <= 4; i++) { const fg = new THREE.Group(); fg.rotation.y = i * 0.22; fan.add(fg); box(fg, 3, 1, 20, i % 2 ? 0x2e8b3e : 0x3a9a4a, 0, 0, 10); box(fg, 3.4, 1.2, 3.4, 0x1f3fa8, 0, -0.2, 17); box(fg, 1.8, 1.4, 1.8, 0x3ccfdf, 0, -0.3, 17, { ns: 1 }); }
  r.userData.fan = fan;
  return A(r, [0, 7, 30, 6, 7], [10.5, 28.2, 6], [5, 20, 5.4, 5.4], [0, 11, 11, 14, 10], [-7, 11, 9]);
}

// id, default name, price, builder, colour used for the feathers when you get hit.
// Rename them in config.js (names section) — no need to touch this list.
const K0 = 0x1d1d26;
/* ---- savanna animals ---- */
function Zebra() {
  const r = rigged(), g = r.userData.rig, W = 0xf6f4ee, K = 0x1d1d26;
  legs4(r, W, 9, 3.6, 5, -6, K);
  box(g, 9, 19, 9, W, 0, -0.5, 14.5);
  for (const y of [-8, -5, -2, 1, 4, 7]) box(g, 9.4, 1.6, 9.4, K, 0, y, 14.5, { ns: 1 });
  const nk = box(g, 4.5, 5, 10, W, 0, 9, 20); nk.rotation.x = -0.35; box(g, 4.7, 1.2, 10.2, K, 0, 9.4, 20, { ns: 1 });
  box(g, 5.5, 9, 5.5, W, 0, 13, 25.5); box(g, 5.7, 3, 5.7, K, 0, 16.5, 24.5);
  for (const y of [10.5, 12.5]) box(g, 5.7, 1, 5.7, K, 0, y, 25.6, { ns: 1 });
  box(g, 1.4, 10, 3, K, 0, 9, 26.5); // mane
  for (const k of [-1, 1]) box(g, 1.4, 1.4, 3.4, W, k * 2, 11, 29.5);
  sideEyes(g, 5.5, 13.5, 26.5, 0.8);
  box(g, 1.2, 1.2, 7, K, 0, -10.5, 14);
  return A(r, [0, 12, 28.2, 5.5, 8], [17.5, 26.5, 5.5], [9, 21, 5.6, 6], [-0.5, 14.5, 9, 19, 9], [-4, 19, 9, 1]);
}
function Hippo() {
  const r = rigged(), g = r.userData.rig, c = 0x8d7a90, p = 0xd9a0a8;
  legs4(r, c, 4, 6, 6, -7);
  box(g, 18, 24, 13, c, 0, -1, 10.5); box(g, 16, 20, 1.5, 0x9d8aa0, 0, -1, 17.4, { ns: 1 });
  box(g, 15, 11, 9, c, 0, 14, 11); box(g, 15.4, 5, 4, p, 0, 17.6, 8);  // big snout
  for (const k of [-1, 1]) { box(g, 2.4, 1, 1.6, 0x4a3a50, k * 3, 19.6, 13.4, { ns: 1 }); box(g, 1.6, 1, 2.4, 0xfffbe8, k * 4.6, 19.7, 7.8, { ns: 1 }); box(g, 2.4, 2.4, 2, c, k * 4.5, 9.5, 17.5); }
  frontEyes(g, 3.5, 12.6, 16.2, 0.7);
  box(g, 1.4, 2, 4, c, 0, -13.5, 12);
  return A(r, [0, 11, 18, 14, 10], [19.6, 16.2, 14], [8.4, 12, 15, 12], [-1, 10.5, 18, 24, 13], [-4, 17.4, 14, 1]);
}
function Buffalo() {
  const r = rigged(), g = r.userData.rig, c = 0x3a2e26, d = 0x2a211b;
  legs4(r, d, 8, 5, 6, -6, 0x1d1d26);
  box(g, 15, 22, 13, c, 0, -1, 15); box(g, 13, 8, 5, c, 0, 5, 23);
  box(g, 11, 10, 10, d, 0, 13, 14);
  for (const k of [-1, 1]) { box(g, 7, 3, 3, 0x6b6a66, k * 6, 12, 19); const h = box(g, 3, 3, 6, 0x6b6a66, k * 10, 12, 16); h.rotation.y = k * 0.4; box(g, 1.6, 2, 1.6, 0x9a9890, k * 10.5, 13, 12.5); }
  box(g, 11.6, 5, 2.6, 0x6b6a66, 0, 12, 20); // boss of the horns
  box(g, 7, 2, 4, 0x4a3e35, 0, 18.4, 11); for (const k of [-1, 1]) box(g, 1.2, 0.5, 1.2, K0, k * 1.6, 19.5, 11.5, { ns: 1 });
  frontEyes(g, 3.4, 18, 15.5, 0.7);
  box(g, 1.2, 1.2, 8, d, 0, -12.5, 14);
  return A(r, [0, 12, 21.5, 10, 9], [18.2, 15.5, 11], [9, 15, 13, 12], [-1, 15, 15, 22, 13], [-4, 21.5, 13, 1]);
}
function Rhino() {
  const r = rigged(), g = r.userData.rig, c = 0x8f949b;
  legs4(r, c, 6, 5.5, 6, -6, 0x6b7078);
  box(g, 16, 23, 13, c, 0, -1, 13); for (const y of [-6, 4]) box(g, 16.4, 1, 13.4, 0x7a7f86, 0, y, 13, { ns: 1 });
  box(g, 10, 13, 9, c, 0, 15, 12);
  const h1 = box(g, 3, 3, 8, 0xd8d0bd, 0, 20.4, 18); h1.rotation.x = -0.35; const h2 = box(g, 2.2, 2.2, 4, 0xd8d0bd, 0, 16.5, 17.5); h2.rotation.x = -0.2;
  for (const k of [-1, 1]) box(g, 2, 2, 3.6, c, k * 3.6, 9.5, 18);
  sideEyes(g, 10, 16, 13.5, 0.7);
  box(g, 1.2, 1.2, 6, c, 0, -12.5, 13);
  return A(r, [0, 12, 17, 10, 9], [21.5, 13.5, 10], [8.5, 12.5, 11, 10], [-1, 13, 16, 23, 13], [-4, 19.5, 13, 1]);
}
function Ostrich() {
  const r = rigged(), g = r.userData.rig, L = 0xe8b4a0;
  leg(r, -2.6, 0, 13, L, L, 3, 5); leg(r, 2.6, 0, 13, L, L, 3, 5);
  box(g, 13, 16, 10, 0x1d1d26, 0, -1, 18); box(g, 9, 4, 6, 0xffffff, 0, -10, 22);
  for (const k of [-1, 1]) { wing(r, g, 2, 11, 7, 0x2a2a33, k * 7, -1, 19); box(g, 2.2, 3, 3, 0xffffff, k * 7, -6, 17); }
  const nk = new THREE.Group(); nk.position.set(0, 6 * Z, 23 * Z); g.add(nk); r.userData.neck = nk; // neck and head together
  box(nk, 3, 3, 15, L, 0, 0, 7); box(nk, 5, 7, 5, L, 0, 2, 16); box(nk, 2.4, 3.4, 1.8, 0xe0902a, 0, 6.6, 15.4);
  sideEyes(nk, 5, 3.5, 17, 0.75);
  const sand = box(g, 12, 10, 3, 0xe0c890, 0, 20, 1.5, { ns: 1 }); sand.visible = false; r.userData.sand = sand; // the little sand pile
  return A(r, [0, 8, 41.5, 5, 7], [11.5, 40, 5], [6, 26, 3.6, 3.6], [-1, 18, 13, 16, 10], [-5, 23, 13, 1]);
}
function Baboon() {
  const r = rigged(), g = r.userData.rig, c = 0x8a7a4a, f = 0xd9a0a0;
  legs4(r, 0x6b5d36, 6, 4, 4, -4);
  box(g, 10, 14, 10, c, 0, -1, 11);
  box(g, 11, 6, 8, 0xa8975e, 0, 4, 16);   // mane
  box(g, 8, 8, 8, c, 0, 7, 20); box(g, 5, 6, 4.5, f, 0, 12, 18.6); box(g, 3.6, 1, 1.2, 0x5a2a2a, 0, 15.1, 18.6, { ns: 1 });
  frontEyes(g, 2, 11, 22, 0.6);
  for (const k of [-1, 1]) box(g, 1.6, 2, 2.4, c, k * 4.6, 7, 21);
  const t = box(g, 1.6, 8, 1.6, c, 0, -10, 14); t.rotation.x = 0.8;
  return A(r, [0, 7, 24, 8, 8], [11, 22, 8], [6, 16, 9, 8], [-1, 11, 10, 14, 10], [-4, 16, 10, 1]);
}
function Vulture() {
  const r = rigged(), g = r.userData.rig, B = 0x4a3a2e;
  leg(r, -2.6, 0, 4, 0xb9a48a, 0xb9a48a, 3, 4); leg(r, 2.6, 0, 4, 0xb9a48a, 0xb9a48a, 3, 4);
  box(g, 12, 14, 12, B, 0, -1, 10);
  for (const k of [-1, 1]) wing(r, g, 2, 14, 10, 0x3a2c22, k * 7, -1, 11);
  box(g, 11, 5, 3, 0xefe6d8, 0, 4, 17);   // white ruff
  box(g, 3, 3, 6, 0xe09a8a, 0, 6, 20.5); box(g, 6, 7, 5, 0xe09a8a, 0, 8, 25); box(g, 2.4, 3, 2.6, 0x6b6050, 0, 12.4, 24.6); box(g, 2, 1.4, 1.4, 0x6b6050, 0, 13.6, 23.4);
  sideEyes(g, 6, 8.8, 26, 0.7);
  box(g, 8, 4, 2, 0x3a2c22, 0, -9, 7);
  return A(r, [0, 8, 27.5, 6, 7], [11.5, 26, 6], [5, 19.5, 5, 5], [-1, 10, 12, 14, 12], [-4.6, 13, 12]);
}
function Gazelle() {
  const r = rigged(), g = r.userData.rig, c = 0xc8955a, w = 0xf2ebe0;
  legs4(r, c, 10, 3, 5, -5, 0x3a2e26);
  box(g, 8, 16, 8, c, 0, 0, 15); box(g, 8.2, 16.2, 3, w, 0, 0, 12, { ns: 1 }); box(g, 8.3, 14, 1.4, 0x3a2e26, 0, 0, 14, { ns: 1 });
  const nk = box(g, 3.4, 4, 8, c, 0, 8, 21); nk.rotation.x = -0.3;
  box(g, 4.5, 7, 4.5, c, 0, 11, 25.5); box(g, 3, 3, 2, w, 0, 14, 24);
  for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) box(g, 1.2, 1.2, 2.4, 0x2a211b, k * 1.4, 9.4 - i * 0.6, 28.5 + i * 2.2); box(g, 1, 2.6, 1.4, c, k * 2.8, 9.5, 27.6); }
  sideEyes(g, 4.5, 12, 26.5, 0.7);
  box(g, 1, 1, 4, 0x2a211b, 0, -8.5, 16);
  return A(r, [0, 10.5, 28, 4.5, 6], [14.5, 26.5, 4.5], [8, 20.5, 4, 4.5], [0, 15, 8, 16, 8], [-4, 19, 8, 1]);
}
/* ---- classic monsters (our own versions) ---- */
function Werewolf() {
  const r = rigged(), g = r.userData.rig, F = 0x6b4a2e, F2 = 0x8a6a46;
  leg(r, -3.2, 0, 6, 0x3a4a6a, F, 4, 6); leg(r, 3.2, 0, 6, 0x3a4a6a, F, 4, 6);
  box(g, 14, 10, 13, 0x4a6a9a, 0, 0, 12.5); box(g, 8, 0.6, 9, F2, 0, 5.2, 14, { ns: 1 }); for (const x of [-6, 6]) box(g, 2, 0.6, 3, F2, x, 5.2, 8, { ns: 1 }); // torn shirt + fur
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 11, F, k * 8.5, 0, 13); for (const d of [-1, 0, 1]) box(g, 0.7, 0.7, 2, 0xf2ead8, k * 8.5 + d, 1.4, 6.6, { ns: 1 }); }
  box(g, 11, 10, 10, F, 0, 0, 24.5); box(g, 6, 6, 5, F2, 0, 7, 23); box(g, 2.2, 1, 1.6, 0x1d1d26, 0, 10.1, 24.4, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 0.8, 0.6, 1.6, 0xffffff, k * 1.4, 10.1, 21, { ns: 1 }); const e = hatBox(r, 3, 2.4, 5, F, k * 3.8, -1, 31.5); e.rotation.y = k * 0.25; }
  for (const k of [-1, 1]) { box(g, 2.2, 0.5, 1.6, 0xffd23f, k * 2.6, 5.1, 26.4, { ns: 1, m: { emissive: 0x806a00 } }); box(g, 0.9, 0.6, 1.2, 0x1d1d26, k * 2.6, 5.2, 26.4, { ns: 1 }); }
  box(g, 11.4, 2, 3, F2, 0, -4, 29);
  return A(r, [0, 0, 29.5, 11, 10], [10, 26.4, 11], [0, 19, 14.4, 11.4], [0, 12.5, 14, 10, 13], [-5.5, 13, 11]);
}
function LagoonMonster() {
  const r = rigged(), g = r.userData.rig, G = 0x3f7a5a, G2 = 0x2f5f46, Y = 0xc9d98a;
  leg(r, -3.2, 0, 6, G, G2, 5, 6.5); leg(r, 3.2, 0, 6, G, G2, 5, 6.5);
  box(g, 13, 10, 13, G, 0, 0, 12.5); for (const z of [8, 11, 14, 17]) box(g, 9, 0.6, 1.4, Y, 0, 5.2, z, { ns: 1 });
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 11, G, k * 8, 0, 13); box(g, 1, 5, 4, G2, k * 9.8, -1, 11); }
  box(g, 11, 10, 10, G, 0, 0, 24); box(g, 6, 0.6, 2, 0x1d3a2a, 0, 5.2, 20.6, { ns: 1 }); box(g, 7, 1.2, 1.2, 0x7aa86a, 0, 5.3, 21.6, { ns: 1 }); // wide mouth + lips
  for (const k of [-1, 1]) { const f = box(g, 1, 6, 8, G2, k * 6.2, -1, 24); f.rotation.x = 0.3; for (const z of [20, 22.5, 25]) box(g, 1.1, 0.6, 1.4, 0x9a3a3a, k * 5.6, 3, z, { ns: 1 }); }
  hatBox(r, 1.4, 9, 4, G2, 0, -1, 30.5); // fin on the head
  for (const k of [-1, 1]) { box(g, 2.6, 1.2, 2.6, 0xe8e2a0, k * 2.6, 5.4, 26, { ns: 1 }); box(g, 1.2, 1.3, 1.2, 0x1d1d26, k * 2.6, 5.6, 26, { ns: 1 }); }
  return A(r, [0, 0, 29, 11, 10], [5, 26, 11], [0, 19, 13.4, 11.4], [0, 12.5, 13, 10, 13], [-5.5, 13, 11]);
}
function Dracula() {
  const r = rigged(), g = r.userData.rig, P = 0xe8e2ec;
  leg(r, -3, 0, 6, 0x1d1d26, 0x0d0d12, 4, 5.5); leg(r, 3, 0, 6, 0x1d1d26, 0x0d0d12, 4, 5.5);
  box(g, 13, 10, 13, 0x1d1d26, 0, 0, 12.5); box(g, 4, 0.6, 9, 0xffffff, 0, 5.2, 14, { ns: 1 }); box(g, 2.4, 0.7, 2, 0x8a1020, 0, 5.4, 17.4, { ns: 1 });
  box(g, 16, 2, 17, 0x1d1d26, 0, -6, 12); box(g, 14, 1, 15, 0xa8102a, 0, -5, 12.5, { ns: 1 });         // cape with red lining
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 11, 0x1d1d26, k * 8, 0, 13); const c = box(g, 2, 8, 9, 0x1d1d26, k * 7, -3, 24); c.rotation.z = k * 0.25; } // tall collar
  box(g, 10, 9, 10, P, 0, 0, 24);
  box(g, 10.4, 9.4, 3, 0x14141a, 0, -0.2, 29.6); box(g, 2.4, 0.6, 2.6, 0x14141a, 0, 4.6, 28, { ns: 1 }); // hair with widow's peak
  for (const k of [-1, 1]) { box(g, 2.2, 0.5, 1.4, 0xb01020, k * 2.4, 4.6, 25.6, { ns: 1 }); box(g, 0.6, 0.6, 1.4, 0xffffff, k * 1.2, 4.6, 20.6, { ns: 1 }); }
  box(g, 4, 0.5, 0.6, 0x7a1a2a, 0, 4.6, 21.4, { ns: 1 });
  const bat = new THREE.Group(), wl = new THREE.Group(), wr = new THREE.Group(); bat.visible = false; bat.position.z = 16 * Z; r.add(bat); // his vampire bat form
  box(bat, 8, 8, 8, 0x1d1d26, 0, 0, 0); box(bat, 7, 6, 6, 0x24242e, 0, 3, 6); for (const k of [-1, 1]) { const e = box(bat, 2, 1.4, 4, 0x1d1d26, k * 2.4, 3, 10.4); e.rotation.y = k * 0.3; box(bat, 1.4, 0.6, 1.2, 0xff2a2a, k * 1.6, 6.1, 7, { ns: 1, m: { emissive: 0xaa0000 } }); box(bat, 0.6, 0.6, 1.2, 0xffffff, k * 0.8, 6.1, 4.2, { ns: 1 }); }
  for (const [w, k] of [[wl, -1], [wr, 1]]) { w.position.x = k * 3.5 * Z; bat.add(w); box(w, 12, 6, 0.8, 0x2a2a34, k * 6, 0, 1); box(w, 6, 4, 0.8, 0x8a1020, k * 6, -0.5, 1.4, { ns: 1 }); for (const x of [4, 8, 12]) box(w, 1, 1, 3, 0x1d1d26, k * x, -3, 0, { ns: 1 }); }
  r.userData.bat = bat; bat.userData = { wl, wr };
  return A(r, [0, 0, 31, 10, 9], [4.6, 25.6, 10], [0, 19, 13.4, 11.4], [0, 12.5, 13, 10, 13], [-7, 13, 13]);
}
function Mummy() {
  const r = rigged(), g = r.userData.rig, B = [0xe8e0c8, 0xd9cfb0, 0xcfc4a2];
  leg(r, -3, 0, 6, B[1], B[2], 4, 5.5); leg(r, 3, 0, 6, B[1], B[2], 4, 5.5);
  box(g, 13, 10, 13, B[0], 0, 0, 12.5);
  for (let i = 0; i < 6; i++) { const b = box(g, 13.4, 10.4, 1.4, B[i % 3], 0, 0, 7 + i * 2.2, { ns: 1 }); b.rotation.y = (i % 2 ? 0.08 : -0.08); }
  for (const k of [-1, 1]) wing(r, g, 3, 4, 11, B[1], k * 8, 2, 14);
  box(g, 11, 10, 10, B[0], 0, 0, 24);
  for (let i = 0; i < 4; i++) { const b = box(g, 11.4, 10.4, 1.4, B[(i + 1) % 3], 0, 0, 20.5 + i * 2.4, { ns: 1 }); b.rotation.y = (i % 2 ? 0.1 : -0.06); }
  box(g, 2.4, 0.6, 1.4, 0x1d1408, -2.4, 5.2, 25.4, { ns: 1 }); box(g, 1.4, 0.7, 1.2, 0x7affb0, 2.6, 5.3, 25.4, { ns: 1, m: { emissive: 0x20a050 } }); // one glowing eye
  const tail = box(g, 2.6, 1, 9, B[2], 5, 5.4, 9); tail.rotation.y = 0.3; // loose bandage
  return A(r, [0, 0, 29, 11, 10], [5, 25.4, 11], [0, 19, 13.4, 11.4], [0, 12.5, 13, 10, 13], [-5.5, 13, 11]);
}
function Toaster() { // a chrome toaster that pops its toast as it hops
  const r = rigged(), g = r.userData.rig, C = 0xc9ced6;
  for (const [x, y] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) box(g, 2, 2, 2, 0x2a2c33, x, y, 1);
  box(g, 16, 11, 13, C, 0, 0, 8.5); box(g, 16.4, 11.4, 1.4, 0x8a939f, 0, 0, 3, { ns: 1 }); box(g, 16.4, 11.4, 1.4, 0xe9edf2, 0, 0, 14.4, { ns: 1 });
  for (const x of [-3.5, 3.5]) box(g, 2.4, 8, 0.6, 0x1d1d26, x, 0, 15.3, { ns: 1 });
  const pop = [];
  for (const x of [-3.5, 3.5]) { const t = new THREE.Group(); box(t, 2, 7, 8, 0xd9a05a, 0, 0, 0); box(t, 2.2, 7.4, 1.2, 0x8a5a2e, 0, 0, 3.8, { ns: 1 }); t.position.set(x * Z, 0, 15 * Z); t.userData.z0 = 15 * Z; g.add(t); pop.push(t); }
  box(g, 1.4, 1.4, 6, 0x1d1d26, 8.6, 2, 11); box(g, 2.4, 2.4, 1.4, 0x1d1d26, 9, 2, 13.6); // lever
  upright(cyl(1.6, 1, 10), 0xe63946, -5, 5.8, 6, g);                                   // dial
  frontEyes(g, 2.6, 5.4, 10, 0.8); box(g, 3, 0.5, 0.6, 0x1d1d26, 1, 5.6, 7, { ns: 1 });
  r.userData.pop = pop;
  return A(r, [0, 0, 15.2, 15, 10], [5.6, 10, 15], [0, 8, 16.4, 11.4], [0, 8.5, 16, 11, 13], [-5.6, 9, 14]);
}

const SKINS = [
  ['chicken', 'Chicken', 0, Chicken, 0xffffff], ['pig', 'Pig', 20, Pig, 0xf7aac6], ['gifty', 'Gift Box', 30, GiftBox, 0xe63946],
  ['duck', 'Baby Duck', 30, Duck, 0xffe14d], ['pigeon', 'Pigeon', 40, Pigeon, 0x9aa3ae], ['bunny', 'Bunny', 60, Bunny, 0xf4f0ea],
  ['penguin', 'Penguin', 80, Penguin, 0x263240], ['goat', 'Goat', 40, Goat, 0xf2ede4], ['sheep', 'Sheep', 40, Sheep, 0xffffff],
  ['cow', 'Cow', 50, Cow, 0xffffff], ['bull', 'Bull', 70, Bull, 0x5b3a29], ['robot', 'Robot', 120, Robot, 0xb8c4cf],
  ['llama', 'Llama', 70, Llama, 0xf3e7cf], ['capybara', 'Capybara', 90, Capybara, 0xa0703f], ['beaver', 'Beaver', 50, Beaver, 0x8b5a2b],
  ['frog', 'Frog', 40, Frog, 0x5cc45a], ['snail', 'Snail', 60, Snail, 0xd9822b], ['kangaroo', 'Kangaroo', 80, Kangaroo, 0xc48a52],
  ['crab', 'Crab', 60, Crab, 0xe85a35], ['monkey', 'Monkey', 60, Monkey, 0x7a4a2a], ['squirrel', 'Squirrel', 50, Squirrel, 0xd2691e],
  ['santa', 'Santa', 150, Santa, 0xd62828], ['ghost', 'Ghost', 100, Ghost, 0xf4f6ff], ['car', 'Car', 110, CarBuddy, 0x2b8ff0],
  ['snowman', 'Snowman', 100, Snowman, 0xffffff], ['emu', 'Emu', 90, Emu, 0x7a5a3a], ['sabretooth', 'Sabretooth Tiger', 130, Sabretooth, 0xc89a5a], ['longrooster', 'Long-Necked Rooster', 90, LongRooster, 0xd96a1a],
  ['platypus', 'Platypus', 90, Platypus, 0x7a5232], ['friedchicken', 'Ready-to-Eat Chicken', 80, FriedChicken, 0xc8861e], ['roastturkey', 'Cooked Turkey', 80, RoastTurkey, 0xb8661e], ['snowboarder', 'J-Mac', 100, SnowboarderBuddy, 0x2ec4b6], ['skier', 'Skier', 100, SkierBuddy, 0xe63946], ['grizzly', 'Bear', 90, GrizzlyBear, 0x7a4e2c],
  ['skunk', 'Skunk', 70, Skunk, 0x1d1d26], ['armadillo', 'Armadillo', 70, Armadillo, 0xa89478], ['pufferfish', 'Pufferfish', 80, Pufferfish, 0xe8c860], ['chameleon', 'Chameleon', 90, Chameleon, 0x5cb85c], ['woodpecker', 'Woodpecker', 70, Woodpecker, 0xd62828],
  ['aardvark', 'Aardvark', 80, Aardvark, 0xc8a898], ['alpaca', 'Alpaca', 80, Alpaca, 0xf2e6d0], ['dodo', 'Dodo', 90, Dodo, 0x8a96a8], ['kookaburra', 'Kookaburra', 80, Kookaburra, 0x7a5a3a], ['komodo', 'Komodo Dragon', 100, KomodoDragon, 0x7a6a4a],
  ['spider', 'Spider', 80, Spider, 0x5a3a2a], ['scorpion', 'Scorpion', 90, Scorpion, 0xb8742a], ['lobster', 'Lobster', 80, Lobster, 0xd8342a], ['orangutan', 'Orangutan', 100, Orangutan, 0xc8581e], ['gorilla', 'Gorilla', 100, Gorilla, 0x2a2a30],
  ['toucan', 'Toucan', 80, Toucan, 0xff9f1c], ['raccoon', 'Raccoon', 70, Raccoon, 0x8a8a92], ['snowleopard', 'Snow Leopard', 110, SnowLeopard, 0xdcdcd4], ['cheetah', 'Cheetah', 110, Cheetah, 0xe0b050], ['lemur', 'Lemur', 80, Lemur, 0x9a9aa2], ['porcupine', 'Porcupine', 70, Porcupine, 0x6a4a32],
  ['thimble', 'Thimble', 80, Thimble, 0xe84a8a], ['iron', 'Iron', 80, Iron, 0x3a86ff], ['battleship', 'Battleship', 90, Battleship, 0x7a8a9a], ['racecar', 'Racecar', 90, Racecar, 0xd62828], ['wheelbarrow', 'Wheelbarrow', 80, Wheelbarrow, 0x3ccf6e],
  ['tophatpiece', 'Top Hat', 80, TopHatPiece, 0x1d1d26], ['boot', 'Boot', 80, BootPiece, 0x8b5a2b], ['scottie', 'Scottish Terrier', 90, Scottie, 0x24242a],
  ['salamander', 'Salamander', 80, Salamander, 0x1d1d26], ['minieiffel', 'Mini Eiffel Tower', 120, MiniEiffel, 0x8a6a4a], ['mime', 'Mime', 90, Mime, 0xf6f6f6], ['leprechaun', 'Leprechaun', 120, Leprechaun, 0x2e8b3e], ['turkey', 'Turkey', 70, Turkey, 0x6b4226],
  ['fox', 'Fox', 60, Fox, 0xf07a1e], ['panda', 'Panda', 90, Panda, 0xffffff], ['cat', 'Cat', 50, Cat, 0xb0b0b8],
  ['dog', 'Dog', 50, Dog, 0xe0aa6e], ['owl', 'Owl', 70, Owl, 0x8b5a2b], ['koala', 'Koala', 80, Koala, 0x9aa0a8],
  ['unicorn', 'Unicorn', 150, Unicorn, 0xffffff], ['dragon', 'Dragon', 150, Dragon, 0x4fbf5d], ['alien', 'Alien', 130, Alien, 0x9ef06a],
  ['dino', 'Dino', 140, Dino, 0x2ec4b6], ['piggybank', 'Piggy Bank', 75, PiggyBank, 0xffa3c4], ['frankenstein', 'Frankenstein', 130, Frankenstein, 0xd9c6e6],
  ['mallard', 'Mallard', 50, Mallard, 0x1f7a4a], ['goose', 'Goose', 60, Goose, 0xf5f5f0], ['racehorse', 'Race Horse', 120, RaceHorse, 0x8b4a22],
  ['fish', 'Fish', 70, Fish, 0xff8c1a], ['giraffe', 'Giraffe', 110, Giraffe, 0xf0c060], ['clown', 'Clown', 90, Clown, 0x3a86ff],
  ['polarbear', 'Polar Bear', 100, PolarBear, 0xf7f7f2],
  ['alligator', 'Alligator', 90, Alligator, 0x3f7a3a], ['yeti', 'Yeti', 140, Yeti, 0xf2f6fa], ['tiger', 'Tiger', 110, Tiger, 0xf08a24],
  ['elephant', 'Elephant', 120, Elephant, 0x9aa3ae], ['axolotl', 'Axolotl', 80, Axolotl, 0xffb3c8], ['whale', 'Whale', 130, Whale, 0x3a7bd5], ['moose', 'Moose', 110, Moose, 0x6b4226],
  ['nutcracker', 'Nutcracker', 110, Nutcracker, 0xd62828], ['gummy', 'Gummy Bear', 70, GummyBear, 0xff3355], ['pinata', 'Piñata', 90, Pinata, 0xff5d9e],
  ['meerkat', 'Meerkat', 70, Meerkat, 0xc9a26e], ['riverboatmouse', 'Riverboat Mouse', 120, RiverboatMouse, 0xa9b0ba], ['elf', 'Christmas Elf', 90, ChristmasElf, 0x2e8b3e],
  ['spaceman', 'Spaceman', 140, Spaceman, 0xf2f2f2], ['ronaldduck', 'Ronald Duck', 100, RonaldDuck, 0xffd84a], ['chipmunk', 'Chipmunk', 60, Chipmunk, 0xb5733a],
  ['turtle', 'Turtle', 70, Turtle, 0x3f7a3a], ['peacock', 'Peacock', 110, Peacock, 0x1f6fd0],
  ['zebra', 'Zebra', 80, Zebra, 0xf6f4ee], ['hippo', 'Hippo', 90, Hippo, 0x8d7a90], ['buffalo', 'Buffalo', 80, Buffalo, 0x3a2e26], ['rhino', 'Rhino', 100, Rhino, 0x8f949b],
  ['ostrich', 'Ostrich', 80, Ostrich, 0x1d1d26], ['baboon', 'Baboon', 70, Baboon, 0x8a7a4a], ['vulture', 'Vulture', 70, Vulture, 0x4a3a2e], ['gazelle', 'Gazelle', 80, Gazelle, 0xc8955a],
  ['werewolf', 'Werewolf', 110, Werewolf, 0x6b4a2e], ['lagoon', 'Lagoon Monster', 110, LagoonMonster, 0x3f7a5a], ['dracula', 'Dracula', 120, Dracula, 0x1d1d26], ['mummy', 'Mummy', 100, Mummy, 0xe8e0c8],
  ['toaster', 'Toaster', 90, Toaster, 0xc9ced6], ['kiwi', 'Kiwi', 70, Kiwi, 0x6b4a2e], ['balloondog', 'Balloon Dog', 80, BalloonDog, 0xff5d9e], ['policecar', 'Police Car', 120, PoliceBuddy, 0x1d1d26],
  ['doubledecker', 'Double Decker Bus', 120, DoubleDeckerBuddy, 0xc8102e], ['phonebox', 'Red Phone Box', 100, PhoneBoxBuddy, 0xc8102e], ['royalguard', 'Royal Guard', 120, RoyalGuard, 0xc8102e],
  ['taxi', 'Taxi', 100, TaxiBuddy, 0xffc21a], ['statuelady', 'Statue Lady', 130, StatueLady, 0x5fb89a], ['pizzachef', 'Pizza Chef', 100, PizzaChef, 0xffffff],
  ['warthog', 'Warthog', 80, Warthog, 0x8a7868], ['flamingo', 'Flamingo', 90, Flamingo, 0xff8fb8], ['hyena', 'Hyena', 80, Hyena, 0xc9a26e], ['camel', 'Camel', 90, Camel, 0xd9b27a],
  ['reindeer', 'Reindeer', 110, ReindeerBuddy, 0x8b5a2b], ['popcorn', 'Popcorn Bucket', 80, PopcornBucket, 0xd62828], ['jellyfish', 'Jellyfish', 100, Jellyfish, 0xff8fd0],
  ['hamster', 'Hamster in a Ball', 110, HamsterBall, 0xe0a060], ['goldengoose', 'Golden Goose', 250, GoldenGoose, 0xffc81f],
  ['octopus', 'Octopus', 90, Octopus, 0x9b5de5], ['trex', 'Baby T-Rex', 120, BabyTRex, 0x8b5a2b], ['cowpoke', 'Cowboy', 100, CowboyBuddy, 0xb5793a], ['parrot', 'Parrot', 90, Parrot, 0xe63946],
  ['poodle', 'French Poodle', 100, Poodle, 0xffffff], ['horseknight', 'Knight on a Horse', 150, HorseKnight, 0x9ea7b0], ['seaturtle', 'Sea Turtle', 120, SeaTurtle, 0x3a7a5a],
  ['narwhal', 'Narwhal', 110, Narwhal, 0x8aa8c8], ['sloth', 'Sloth', 90, Sloth, 0x9a7a5a], ['bee', 'Bee', 80, Bee, 0xffd23f], ['mermaid', 'Mermaid', 130, Mermaid, 0x2ec4b6], ['mariachi', 'Mariachi', 120, Mariachi, 0x1d1d26], ['junior', 'Junior', 100, Junior, 0x1e4fc0], ['bubi', 'Bubi', 100, Bubi, 0x4a2a16],
  // secret characters: you can only win these from the prize machine or the mystery egg
  ['flea', 'Flea', 0, Flea, 0x6b4528, 1], ['wizard', 'Evil Wizard', 0, EvilWizard, 0x3b1f5c, 1], ['gingerbread', 'Gingerbread Man', 0, Gingerbread, 0xc07a3a, 1],
].map(([id, name, cost, build, col, secret]) => ({ id, en: name, get name() { return label(this.id, this.en); }, cost, build, col, secret: !!secret }));
const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

/* ================= gear (worn by whichever character is selected) ================= */
const sq = (w, d) => Math.min(w, d);
const RAINBOW = [0xe63946, 0xff9f1c, 0xffd23f, 0x3ccf6e, 0x3a86ff, 0x8e5cf7];
const BUBGEO = new THREE.SphereGeometry(1, 10, 8), BUBMAT = new THREE.MeshPhongMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.45, shininess: 120, specular: 0xffffff, depthWrite: false });
const GEAR = [
  ['tophat', 'Top Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 5, s + 5, 1, 0x1d1d26, x, y, t + 0.5); box(g, s - 1, s - 1, 9, 0x1d1d26, x, y, t + 5.5); box(g, s - 0.6, s - 0.6, 2, 0xd62828, x, y, t + 2.2); }],
  ['partyhat', 'Party Hat', 'head', 20, (g, [x, y, t, w, d]) => { const s = sq(w, d); [0.8, 0.62, 0.44, 0.26].forEach((k, i) => box(g, s * k, s * k, 3, i % 2 ? 0xffd23f : 0x8e5cf7, x, y, t + 1.5 + i * 3)); box(g, 2.6, 2.6, 2.6, 0xff5d7a, x, y, t + 13.2); }],
  ['crown', 'Crown', 'head', 80, (g, [x, y, t, w, d]) => { const s = sq(w, d) - 1, m = { m: { emissive: 0x5a4000 } }; box(g, s, s, 3, 0xffc81f, x, y, t + 1.5, m); for (const a of [-1, 0, 1]) for (const b of [-1, 1]) { box(g, 1.8, 1.8, 3, 0xffc81f, x + a * (s / 2 - 0.9), y + b * (s / 2 - 0.9), t + 4.5, m); box(g, 1.8, 1.8, 3, 0xffc81f, x + b * (s / 2 - 0.9), y + a * (s / 2 - 0.9), t + 4.5, m); } box(g, 2, 0.5, 2, 0xe63946, x, y + s / 2 + 0.1, t + 1.6, { ns: 1 }); box(g, 1.6, 0.5, 1.6, 0x3a86ff, x - s / 3, y + s / 2 + 0.1, t + 1.6, { ns: 1 }); box(g, 1.6, 0.5, 1.6, 0x3ccf6e, x + s / 3, y + s / 2 + 0.1, t + 1.6, { ns: 1 }); }],
  ['cowboy', 'Cowboy Hat', 'head', 50, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 8, s + 6, 1, 0x9c6b3c, x, y, t + 0.6); for (const k of [-1, 1]) { const e = box(g, 3, s + 6, 1, 0x9c6b3c, x + k * (s / 2 + 3.5), y, t + 1.6); e.rotation.y = k * 0.6; } box(g, s - 1, s - 2, 6, 0xb07a45, x, y, t + 4); box(g, s - 0.6, s - 1.6, 1.6, 0x4a2e20, x, y, t + 2); box(g, s - 1.2, 1, 1.4, 0x9c6b3c, x, y, t + 7.2); }],
  ['cap', 'Baseball Cap', 'head', 25, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 0.4, d + 0.4, 4, 0x3a86ff, x, y, t + 1.6); box(g, s * 0.8, 6, 1, 0x1d4fae, x, y + d / 2 + 2.6, t + 0.2); box(g, 1.6, 1.6, 1, 0xffffff, x, y, t + 4); box(g, 3, 0.4, 2, 0xffffff, x, y + d / 2 + 0.3, t + 2, { ns: 1 }); }],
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
  ['astronaut', 'Astronaut Helmet', 'head', 90, (g, [x, y, t, w, d], r) => { const s = Math.max(w, d); r.userData.hat.forEach(m => { m.visible = false; }); box(g, s + 5, s + 5, 14, 0xcfefff, x, y, t - 4, { ns: 1, m: { transparent: true, opacity: 0.28, depthWrite: false } }); box(g, s + 6, s + 6, 2.4, 0xf2f2f2, x, y, t - 11); box(g, s + 5.4, s + 5.4, 1.4, 0xf2f2f2, x, y, t + 3.4); box(g, 3, 3, 2, 0xe63946, x + s / 2, y, t + 4.6, { m: { emissive: 0x550000 } }); }],
  ['chef', 'Chef Hat', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 0.6, s + 0.6, 3, 0xffffff, x, y, t + 1.5); box(g, s - 1, s - 1, 8, 0xffffff, x, y, t + 7); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) box(g, s / 2, s / 2, 4, 0xf7f7f7, x + a * s / 5, y + b * s / 5, t + 12); }],
  ['gradcap', 'Graduation Cap', 'head', 45, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s, s, 4, 0x1d1d26, x, y, t + 2); const b = box(g, s + 8, s + 8, 1, 0x1d1d26, x, y, t + 4.6); b.rotation.z = PI / 4; box(g, 1.6, 1.6, 1, 0xffd23f, x, y, t + 5.4); box(g, 0.8, (s + 8) * 0.6, 0.8, 0xffd23f, x, y - (s + 8) * 0.3, t + 5.3, { ns: 1 }); box(g, 1.6, 1.6, 5, 0xffd23f, x, y - (s + 8) * 0.6, t + 3); }],
  ['santahat', 'Santa Hat', 'head', 30, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 1.4, s + 1.4, 3, 0xffffff, x, y, t + 1); box(g, s - 1, s - 1, 5, 0xd62828, x, y, t + 5); box(g, s * 0.6, s * 0.6, 4, 0xd62828, x + 1, y - 1, t + 9.5); box(g, s * 0.35, s * 0.35, 4, 0xd62828, x + 3, y - 2.5, t + 12.5); box(g, 3.2, 3.2, 3.2, 0xffffff, x + 4.5, y - 3.5, t + 15); }],
  ['halo', 'Angel Halo', 'head', 50, (g, [x, y, t, w, d]) => { const s = sq(w, d) * 0.8, m = { m: { emissive: 0x8a6a00 }, ns: 1 }; for (const k of [-1, 1]) { box(g, s, 1.6, 1, 0xffe066, x, y + k * s / 2, t + 6, m); box(g, 1.6, s, 1, 0xffe066, x + k * s / 2, y, t + 6, m); } }],
  ['sombrero', 'Sombrero', 'head', 55, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 16, s + 16, 1.2, 0xd9a441, x, y, t + 0.8); for (const k of [-1, 1]) { box(g, s + 17, 2, 2, 0xc28a2a, x, y + k * (s / 2 + 8), t + 1.8); box(g, 2, s + 17, 2, 0xc28a2a, x + k * (s / 2 + 8), y, t + 1.8); } box(g, s, s, 7, 0xd9a441, x, y, t + 4.8); box(g, s - 3, s - 3, 3, 0xd9a441, x, y, t + 9.6); box(g, s + 0.4, s + 0.4, 1.4, 0xe63946, x, y, t + 2.4); box(g, s + 0.6, s + 0.6, 1.2, 0x3ccf6e, x, y, t + 3.8); }],
  ['pilgrim', 'Pilgrim Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 7, s + 7, 1, 0x1d1d26, x, y, t + 0.6); box(g, s - 0.5, s - 0.5, 9, 0x26262e, x, y, t + 5.5); box(g, s - 0.2, s - 0.2, 2, 0x5a3a22, x, y, t + 2.4); box(g, 4, 0.6, 3, 0xffd23f, x, y + (s - 0.2) / 2 + 0.2, t + 2.4, { ns: 1 }); box(g, 2, 0.8, 1.4, 0x5a3a22, x, y + (s - 0.2) / 2 + 0.4, t + 2.4, { ns: 1 }); }],
  ['liberty', 'Liberty Crown', 'head', 60, (g, [x, y, t, w, d]) => { const s = sq(w, d), c = 0x5fb89a; box(g, s + 0.6, s + 0.6, 3, c, x, y, t + 1.5); for (let i = -3; i <= 3; i++) { const sp = new THREE.Group(); sp.position.set(x * Z, (y + s / 2) * Z, (t + 2.5) * Z); sp.rotation.y = i * 0.32; sp.rotation.x = 0.25; g.add(sp); box(sp, 1.8, 1.8, 9, c, 0, 0, 4.5); box(sp, 1.2, 1.2, 2, 0x8fd8b8, 0, 0, 9.5); } for (const k of [-2, 0, 2]) box(g, 1.4, 0.4, 1.4, 0x2a7a5f, x + k * 1.6, y + s / 2 + 0.4, t + 1.5, { ns: 1 }); }],
  ['gradrobe', 'Graduation Gown', 'body', 50, (g, [y, z, w, d, h]) => { box(g, w + 1, d + 1, h * 1.02, 0x1d2a6b, 0, y, z - h * 0.02); for (const k of [-1, 1]) box(g, 2, 0.6, h * 0.9, 0xffd23f, k * w * 0.22, y + d / 2 + 0.7, z, { ns: 1 }); box(g, w + 1.4, d + 1.4, 1.6, 0x2a3a8a, 0, y, z + h * 0.48); }],
  ['santasuit', 'Santa Suit', 'body', 60, (g, [y, z, w, d, h]) => { box(g, w + 0.8, d + 0.8, h * 0.9, 0xd62828, 0, y, z - h * 0.05); box(g, w + 1.2, d + 1.2, 1.8, 0xffffff, 0, y, z - h * 0.45); box(g, 2.4, 0.6, h * 0.8, 0xffffff, 0, y + d / 2 + 0.6, z, { ns: 1 }); box(g, w + 1.1, d + 1.1, 2, 0x1d1d26, 0, y, z - h * 0.15); box(g, 3, 0.8, 2.4, 0xffd23f, 0, y + d / 2 + 0.8, z - h * 0.15, { ns: 1 }); }],
  ['lederhosen', 'Lederhosen', 'body', 55, (g, [y, z, w, d, h]) => { box(g, w + 0.5, d + 0.5, h * 0.55, 0xffffff, 0, y, z + h * 0.18); box(g, w + 0.8, d + 0.8, h * 0.45, 0x7a4a22, 0, y, z - h * 0.25); box(g, w + 1, d + 1, 1, 0x3c8f33, 0, y, z - h * 0.03); for (const k of [-1, 1]) { box(g, 1.6, 0.6, h * 0.5, 0x7a4a22, k * w * 0.25, y + d / 2 + 0.6, z + h * 0.2, { ns: 1 }); box(g, 1.6, 0.6, h * 0.5, 0x7a4a22, k * w * 0.25, y - d / 2 - 0.6, z + h * 0.2, { ns: 1 }); } box(g, w * 0.5 + 1.6, 0.6, 1.6, 0x7a4a22, 0, y + d / 2 + 0.7, z + h * 0.28, { ns: 1 }); box(g, 1.6, 0.7, 1.6, 0x3c8f33, 0, y + d / 2 + 0.8, z + h * 0.28, { ns: 1 }); }],
  ['mouseears', 'Mouse Ears', 'head', 40, (g, [x, y, t, w]) => { box(g, w + 1, 2, 1.4, 0x1d1d26, x, y, t + 0.6); for (const k of [-1, 1]) { box(g, 1.4, 2, 4, 0x1d1d26, x + k * (w / 2 + 0.2), y, t - 1.4); const e = new THREE.Mesh(cyl(4.6, 1.4, 16), mat(0x1d1d26)); e.position.set((x + k * (w / 2 - 1)) * Z, y * Z, (t + 5) * Z); e.castShadow = true; g.add(e); } }],
  ['safari', 'Safari Hat', 'head', 45, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 7, s + 7, 1, 0xd9c08a, x, y, t + 0.6); box(g, s + 0.6, s + 0.6, 4, 0xe0cc95, x, y, t + 2.6); box(g, s - 2.5, s - 2.5, 3, 0xe0cc95, x, y, t + 6); box(g, s - 6, s - 6, 1.6, 0xe0cc95, x, y, t + 8.2); box(g, s + 1, s + 1, 1.4, 0x6b4a2a, x, y, t + 1.8); }],
  ['fez', 'Fez', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s * 0.8, s * 0.8, 6, 0xc0392b, x, y, t + 3); box(g, s * 0.68, s * 0.68, 1.4, 0xa82a1e, x, y, t + 6.6); box(g, 1, 1, 1, 0x1d1d26, x, y, t + 7.6); box(g, 1, 1, 6, 0x1d1d26, x + s * 0.4, y, t + 5.5); box(g, 1.6, 1.6, 1.6, 0x1d1d26, x + s * 0.4, y, t + 2.4); }],
  ['turban', 'Turban', 'head', 50, (g, [x, y, t, w, d]) => { const s = sq(w, d); [[s + 2, 0xffffff, 1.6, 0.15], [s + 1.4, 0xf1e3c6, 4.2, -0.2], [s + 0.6, 0xffffff, 6.6, 0.25], [s - 2, 0xf1e3c6, 8.8, 0]].forEach(([sz, c, z, r]) => { box(g, sz, sz, 2.8, c, x, y, t + z).rotation.z = r; }); box(g, 2.6, 0.8, 2.6, 0xe63946, x, y + s / 2 + 1, t + 4.4, { m: { emissive: 0x550000 }, ns: 1 }); box(g, 1, 0.6, 6, 0xffffff, x, y + s / 2 + 0.8, t + 8.6, { ns: 1 }); }],
  ['steampunk', 'Steampunk Goggles', 'face', 55, (g, [yf, z, w]) => { for (const k of [-1, 1]) { box(g, w * 0.4, 1.6, 3.8, 0xb8862b, k * w * 0.23, yf + 0.8, z, { ns: 1 }); box(g, w * 0.26, 1.8, 2.6, 0xd2691e, k * w * 0.23, yf + 1, z, { ns: 1, m: { emissive: 0x3a1a00 } }); box(g, 0.8, 7, 1.4, 0x5a3a22, k * (w / 2 + 0.5), yf - 3, z, { ns: 1 }); box(g, 2.4, 2.4, 0.8, 0xb8862b, k * (w / 2 + 0.6), yf - 2, z + 1.6, { ns: 1 }).rotation.x = PI / 2; } box(g, w * 0.14, 1, 1, 0xb8862b, 0, yf + 0.8, z + 0.6, { ns: 1 }); }],
  ['clownhat', 'Clown Hat', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 2, s + 2, 1.6, 0xffd23f, x, y, t + 0.6); [[0.7, 0x3a86ff], [0.55, 0xffffff], [0.4, 0x3a86ff], [0.26, 0xffffff]].forEach(([k, c], i) => box(g, s * k, s * k, 3, c, x + i * 0.4, y, t + 2.8 + i * 3)); box(g, 3, 3, 3, 0xe63946, x + 1.8, y, t + 14.6); }],
  ['clownnose', 'Clown Nose', 'face', 15, (g, [yf, z]) => { box(g, 3.2, 2.6, 3.2, 0xff2b2b, 0, yf + 1.2, z - 2.6, { m: { emissive: 0x550000 } }); box(g, 0.8, 0.4, 0.8, 0xffffff, 0.6, yf + 2.5, z - 1.8, { ns: 1 }); }],
  ['conehead', 'Traffic Cone', 'head', 30, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 3, s + 3, 1.4, 0xff6a00, x, y, t + 0.7); [[0.85, 0xff6a00, 4], [0.72, 0xffffff, 2.4], [0.6, 0xff6a00, 4], [0.48, 0xffffff, 2.4], [0.36, 0xff6a00, 3.4]].reduce((z, [k, c, h]) => { box(g, s * k, s * k, h, c, x, y, z + h / 2); return z + h; }, t + 1.4); }],
  ['redtie', 'Red Tie', 'neck', 25, (g, [y, z, w, d]) => { const f = y + d / 2 + 0.5; box(g, 2.2, 1, 2, 0xb01818, 0, f, z, { ns: 1 }); box(g, 2.8, 0.8, 7, 0xd62828, 0, f, z - 4.6, { ns: 1 }); const tip = box(g, 2, 0.8, 2, 0xd62828, 0, f, z - 8.2, { ns: 1 }); tip.rotation.y = PI / 4; }],
  ['lei', 'Flower Lei', 'neck', 30, (g, [y, z, w, d]) => { for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; box(g, 2.6, 2.6, 2.2, [0xff5d9e, 0xffd23f, 0xffffff, 0xff9f1c][i % 4], Math.cos(a) * (w / 2 + 0.6), y + Math.sin(a) * (d / 2 + 0.6) + (Math.sin(a) > 0 ? 0.6 : 0), z - (Math.sin(a) > 0 ? 1.4 : 0), { ns: 1 }); } }],
  ['hula', 'Hula Skirt', 'body', 45, (g, [y, z, w, d, h]) => { const zz = z - h * 0.18, n = 22; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, bx = Math.cos(a) * (w / 2 + 0.6), by = y + Math.sin(a) * (d / 2 + 0.6); const st = box(g, 1.4, 1.4, h * 0.55, i % 2 ? 0x8fbf4a : 0xd9c27a, bx, by, zz); st.rotation.x = -Math.sin(a) * 0.12; st.rotation.y = Math.cos(a) * 0.12; } box(g, w + 1.6, d + 1.6, 1.6, 0x3ccf6e, 0, y, zz + h * 0.28); for (const k of [-1, 1]) box(g, 2.4, 2.4, 2.4, 0xff5d9e, k * w * 0.25, y + d / 2 + 1, zz + h * 0.28, { ns: 1 }); }],
  ['windup', 'Wind-up Key', 'back', 45, (g, [y, z, w, top], r) => { const k = new THREE.Group(); g.add(k); if (top) { k.position.set(0, y * Z, z * Z); r.userData.spin.push(k); box(k, 1.6, 1.6, 6, 0xd4a017, 0, 0, 3); for (const s of [-1, 1]) { box(k, 4.6, 1.2, 4, 0xd4a017, s * 3.2, 0, 7.5); box(k, 2.2, 1.4, 1.8, 0x1d1d26, s * 3.4, 0, 7.5, { ns: 1 }); } } else { k.position.set(0, y * Z, z * Z); r.userData.twist.push(k); box(k, 1.6, 6, 1.6, 0xd4a017, 0, -3, 0); for (const s of [-1, 1]) { box(k, 4.6, 4, 1.2, 0xd4a017, s * 3.2, -6.5, 0); box(k, 2.2, 1.8, 1.4, 0x1d1d26, s * 3.4, -6.5, 0, { ns: 1 }); } } }],
  ['flowerpot', 'Flower Pot Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s * 0.7, s * 0.7, 4, 0xc0602a, x, y, t + 2); box(g, s * 0.85, s * 0.85, 3, 0xc96a32, x, y, t + 5.5); box(g, s * 0.95, s * 0.95, 1.6, 0xd97a3a, x, y, t + 7.8); box(g, s * 0.8, s * 0.8, 0.6, 0x5a3a22, x, y, t + 8.6, { ns: 1 }); for (const [a, b, h, c] of [[-1.5, 0, 6, 0xff5d9e], [1.6, 1, 5, 0xffd23f], [0, -1.6, 7, 0xb08bff]]) { box(g, 0.8, 0.8, h, 0x3c8f33, x + a, y + b, t + 8.8 + h / 2); box(g, 3, 3, 2, c, x + a, y + b, t + 9.8 + h); box(g, 1.2, 1.2, 1.2, 0xffffff, x + a, y + b, t + 10.6 + h, { ns: 1 }); } box(g, 3, 1, 0.6, 0x4caf50, x + 1, y - 1, t + 11).rotation.z = 0.6; }],
  ['gondolier', 'Gondolier Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d); box(g, s + 6, s + 6, 1, 0xe8d08a, x, y, t + 0.6); box(g, s - 0.4, s - 0.4, 4, 0xe8d08a, x, y, t + 3); box(g, s, s, 1.6, 0xd62828, x, y, t + 2); box(g, 1.2, 3, 4, 0xd62828, x + s / 2, y - s / 3, t - 0.5); }],
  ['carnival', 'Carnival Mask', 'face', 45, (g, [yf, z, w]) => { box(g, w * 0.92, 0.8, 4.2, 0xd9a520, 0, yf + 0.5, z, { ns: 1, m: { emissive: 0x3a2a00 } }); for (const k of [-1, 1]) { box(g, w * 0.22, 0.9, 1.8, 0x1d1d26, k * w * 0.22, yf + 0.7, z + 0.2, { ns: 1 }); box(g, 1.2, 0.9, 1.2, 0x8e2bd6, k * w * 0.42, yf + 0.7, z + 1.6, { ns: 1 }); } box(g, 1.6, 0.9, 1.6, 0xd62828, 0, yf + 0.7, z + 1.9, { ns: 1 }); for (const [a, h, c] of [[0.3, 9, 0x8e2bd6], [0.1, 7, 0xd9a520], [0.5, 6, 0x2b8ff0]]) { const f = box(g, 1.2, 0.8, h, c, w * 0.42, yf + 0.2, z + 2 + h / 2); f.rotation.y = -a; } }],
  ['pharaoh', 'Pharaoh Headdress', 'head', 70, (g, [x, y, t, w, d]) => { const s = sq(w, d), G = 0xd9a520, B = 0x2b5fb8; box(g, s + 1.4, s + 1.4, 3, G, x, y, t + 0.5); for (let i = 0; i < 3; i++) box(g, s + 1.6, s + 1.6, 0.8, B, x, y, t - 0.5 + i * 1.2, { ns: 1 }); box(g, s - 2, s - 2, 2.4, G, x, y, t + 2.8); for (const k of [-1, 1]) { box(g, 2, s * 0.6, 10, G, x + k * (s / 2 + 0.8), y + s * 0.15, t - 5); for (const zz of [-8, -5, -2]) box(g, 2.2, s * 0.62, 1.2, B, x + k * (s / 2 + 0.8), y + s * 0.15, t + zz, { ns: 1 }); } box(g, 1.4, 1.4, 4, G, x, y + s / 2 + 0.6, t + 2.4); box(g, 2, 1.6, 1.4, 0x3ccf6e, x, y + s / 2 + 1, t + 4.6); }],
  ['camera', 'Tourist Camera', 'neck', 40, (g, [y, z, w, d]) => { box(g, w + 0.8, d + 0.8, 0.8, 0x1d1d26, 0, y, z); const f = y + d / 2 + 1.6; box(g, 6, 2.4, 4, 0x2a2c33, 0, f, z - 4); upright(cyl(1.4, 1.6, 10), 0x1d1d26, 0, f + 1.6, z - 4, g).rotation.x = 0; box(g, 1.4, 1, 1, 0xd62828, 2, f, z - 1.6, { ns: 1 }); }],
  ['binoculars', 'Binoculars', 'neck', 35, (g, [y, z, w, d]) => { box(g, w + 0.8, d + 0.8, 0.8, 0x6b4a2e, 0, y, z); const f = y + d / 2 + 1.8; for (const k of [-1, 1]) { const b = new THREE.Mesh(cyl(1.5, 4, 10), mat(0x2f4f2a)); b.position.set(k * 1.8 * Z, f * Z, (z - 3.5) * Z); g.add(b); } box(g, 1.8, 1.4, 1.4, 0x1d1d26, 0, f, z - 3.5); }],
  ['bandana', 'Bandana', 'neck', 20, (g, [y, z, w, d]) => { box(g, w + 0.8, d + 0.8, 2.2, 0xd62828, 0, y, z); const f = y + d / 2 + 0.6; box(g, w * 0.6, 0.8, 3, 0xd62828, 0, f, z - 2.4); box(g, w * 0.3, 0.8, 2, 0xd62828, 0, f, z - 4.6); for (const [a, b] of [[-1.6, -2], [1.4, -2.6], [0, -4.4]]) box(g, 0.8, 0.9, 0.8, 0xffffff, a, f + 0.1, z + b, { ns: 1 }); }],
  ['piratehat', 'Pirate Hat', 'head', 50, (g, [x, y, t, w, d], r) => { const s = sq(w, d), K = 0x1d1d26;
    box(g, s + 4, s + 2, 3, K, x, y, t + 1.5); box(g, s - 2, s - 3, 4, 0x26262e, x, y, t + 5); box(g, s + 4.4, s + 2.4, 0.8, 0xd4a017, x, y, t + 3.2, { ns: 1 });
    for (const k of [-1, 1]) { const b = box(g, s + 6, 2, 5, K, x, y + k * (s / 2 + 1.4), t + 4); b.rotation.x = k * 0.35; }       // the brim turned up
    box(g, 2.6, 0.6, 2.4, 0xffffff, x, y + s / 2 + 2.8, t + 4.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 4, 0.5, 0.8, 0xffffff, x, y + s / 2 + 2.9, t + 3, { ns: 1 }).rotation.y = k * 0.6; // skull and bones
    const f = r.userData.A.f; if (f) { const [yf, z, fw] = f; box(g, fw * 0.3, 0.9, 3, K, fw * 0.22, yf + 0.7, z, { ns: 1 }); const st = box(g, fw + 1.4, 0.6, 0.8, K, 0, yf + 0.4, z + 1.4, { ns: 1 }); st.rotation.y = -0.3; } }], // and the eye patch
  ['knight', 'Knight Helmet', 'head', 70, (g, [x, y, t, w, d], r) => { const s = Math.max(w, d), S = 0x9ea7b0;
    box(g, s + 2, s + 2, 4, S, x, y, t + 1); box(g, s - 1, s - 1, 2, 0xb7c0c7, x, y, t + 4); box(g, 2, s * 0.7, 5, 0xd62828, x, y - 1, t + 7);
    for (const k of [-1, 1]) box(g, 1, s + 2, 9, S, x + k * (s / 2 + 1.5), y, t - 3);
    const v = new THREE.Group(); v.position.set(x * Z, (y + s / 2 + 1.6) * Z, (t + 2.4) * Z); g.add(v); box(v, s + 3, 1, 9, S, 0, 0, -4.5); // the visor flips down when you stop
    for (const z of [-3, -5.5]) box(v, s * 0.7, 1.2, 0.8, 0x1d1d26, 0, 0.2, z, { ns: 1 }); r.userData.visor = v; }],
  ['witchhat', 'Witch Hat', 'head', 45, (g, [x, y, t, w, d]) => { const s = sq(w, d), K = 0x1d1d26;
    box(g, s + 9, s + 9, 1, K, x, y, t + 0.6); box(g, s - 0.4, s - 0.4, 2.2, 0x8e2bd6, x, y, t + 2.2); box(g, 2.4, 0.6, 2, 0xffd23f, x, y + s / 2, t + 2.2, { ns: 1 });
    [[s - 1, 4], [s * 0.75, 4], [s * 0.52, 4], [s * 0.32, 4], [s * 0.16, 3]].reduce((z, [k, h], i) => { box(g, k, k, h, K, x, y - i * 1.1, z + h / 2); return z + h; }, t + 1.2); }],
  ['hardhat', 'Hard Hat', 'head', 30, (g, [x, y, t, w, d]) => { const s = sq(w, d), Y = 0xffd23f;
    box(g, s + 3, s + 3, 0.8, 0xf2c200, x, y, t + 0.4); box(g, s + 1, s + 4, 1, Y, x, y + 1.5, t + 0.6); box(g, s + 1, s + 1, 4, Y, x, y, t + 2.6); box(g, s - 2, s - 2, 2, Y, x, y, t + 5.4); box(g, 1.6, s + 1.4, 1.6, 0xf2c200, x, y, t + 5.8); }],
  ['bunnyears', 'Bunny Ears', 'head', 30, (g, [x, y, t, w]) => { box(g, w + 1, 2, 1.4, 0xff8fb3, x, y, t + 0.6);
    for (const k of [-1, 1]) { const e = new THREE.Group(); e.position.set((x + k * w * 0.25) * Z, y * Z, (t + 1) * Z); e.rotation.y = k * 0.18; g.add(e); box(e, 3, 1.6, 10, 0xffffff, 0, 0, 5); box(e, 1.6, 0.5, 7, 0xff8fb3, 0, 0.9, 5.5, { ns: 1 }); } }],
  ['icecream', 'Ice Cream Hat', 'head', 45, (g, [x, y, t, w, d], r) => { const s = sq(w, d), P = 0xff9ec8;
    box(g, s + 1, s + 1, 5, P, x, y, t + 2.5); box(g, s - 2, s - 2, 2, 0xffb3d4, x, y, t + 5.6);
    [[0.62, 3], [0.46, 3], [0.3, 3], [0.15, 3]].reduce((z, [k, h], i) => { box(g, s * k, s * k, h, i % 2 ? 0xc98a42 : 0xd9a35a, x, y, z + h / 2); return z + h; }, t + 6.6); // the cone on top
    for (const [dx, dy, c] of [[-3, 3, 0xff3d7f], [2, 4, 0x3a86ff], [4, -1, 0xffd23f], [-4, -2, 0x3ccf6e], [0, -4, 0xffffff]]) box(g, 1, 1, 0.6, c, x + dx * s / 10, y + dy * s / 10, t + 6.7, { ns: 1 }); // sprinkles
    r.userData.drips = r.userData.drips || [];
    for (const [dx, dy, o] of [[-(s + 1) / 2, 1, 0], [(s + 1) / 2, -2, 0.45], [2, (s + 1) / 2, 0.75]]) { const m = box(g, 1.6, 1.6, 4, P, x + dx, y + dy, t - 1.5, { ns: 1 }); m.userData = { z0: t + 0.5, len: 4, o }; r.userData.drips.push(m); } }], // drips that slowly melt
  ['snorkel', 'Snorkel Mask', 'face', 35, (g, [yf, z, w]) => { box(g, w * 0.86, 1, 4.6, 0x2b8ff0, 0, yf + 0.6, z, { ns: 1 }); box(g, w * 0.7, 1.2, 3.4, 0xcfefff, 0, yf + 0.9, z, { ns: 1, m: { transparent: true, opacity: 0.6 } });
    for (const k of [-1, 1]) box(g, 0.8, 6, 1.2, 0x1d4fae, k * (w / 2 + 0.4), yf - 2.5, z + 0.4, { ns: 1 });
    box(g, 1.4, 1.4, 11, 0xffd23f, w * 0.48, yf - 0.8, z + 3); box(g, 2, 1.4, 1.4, 0xff6a00, w * 0.48, yf - 0.8, z + 9); box(g, 1.4, 2.2, 1.4, 0xffd23f, w * 0.4, yf + 0.4, z - 2.4); }],
  ['glasses3d', '3D Glasses', 'face', 25, (g, [yf, z, w]) => { box(g, w * 0.94, 0.6, 3.4, 0xffffff, 0, yf + 0.4, z, { ns: 1 });
    box(g, w * 0.32, 0.8, 2.2, 0xe63946, -w * 0.22, yf + 0.6, z, { ns: 1, m: { transparent: true, opacity: 0.85 } }); box(g, w * 0.32, 0.8, 2.2, 0x2b8ff0, w * 0.22, yf + 0.6, z, { ns: 1, m: { transparent: true, opacity: 0.85 } });
    for (const k of [-1, 1]) box(g, 0.6, 6, 0.8, 0xffffff, k * (w / 2 + 0.4), yf - 2.5, z + 0.6, { ns: 1 }); }],
  ['monocle', 'Monocle', 'face', 40, (g, [yf, z, w]) => { const cx = w * 0.23, G = 0xd4a017, m = { ns: 1, m: { emissive: 0x4a3a00 } };
    for (const k of [-1, 1]) { box(g, w * 0.32, 0.6, 0.6, G, cx, yf + 0.7, z + k * 1.7, m); box(g, 0.6, 0.6, 4, G, cx + k * w * 0.16, yf + 0.7, z, m); }
    box(g, w * 0.28, 0.4, 2.8, 0xd8f0ff, cx, yf + 0.8, z, { ns: 1, m: { transparent: true, opacity: 0.5 } });
    for (let i = 0; i < 4; i++) box(g, 0.5, 0.5, 1.4, G, cx + w * 0.16 + i * 0.5, yf + 0.5, z - 2.6 - i * 1.3, m); }], // and its little chain
  ['heromask', 'Superhero Mask', 'face', 35, (g, [yf, z, w]) => { box(g, w + 0.8, 0.8, 3.4, 0xd62828, 0, yf + 0.5, z, { ns: 1 });
    for (const k of [-1, 1]) { box(g, w * 0.2, 0.9, 1.8, 0xffffff, k * w * 0.22, yf + 0.7, z, { ns: 1 }); box(g, w * 0.08, 1, 1, 0x1d1d26, k * w * 0.22, yf + 0.8, z, { ns: 1 }); const tie = box(g, 0.8, 4, 1.2, 0xd62828, k * (w / 2 + 0.4), yf - 2.2, z - 0.6, { ns: 1 }); tie.rotation.x = 0.4; } }],
  ['lifejacket', 'Life Jacket', 'body', 40, (g, [y, z, w, d, h]) => { box(g, w + 1, d + 1, h * 0.72, 0xff6a00, 0, y, z + h * 0.05);
    for (const k of [-1, 1]) box(g, w + 1.3, d + 1.3, 1.2, 0xe8e8e8, 0, y, z + h * 0.05 + k * h * 0.18); box(g, w * 0.8, d * 0.8, 2, 0xff7a1a, 0, y, z + h * 0.43);
    for (const k of [-1, 1]) box(g, 1.8, 0.6, 1.8, 0x1d1d26, 0, y + d / 2 + 0.8, z + h * 0.05 + k * h * 0.08, { ns: 1 }); }],
  ['footprints', 'Footprints Trail', 'trail', 40, (g, [y, z, w, d, h], r) => { if (!r.userData.preview) return; for (let k = 0; k < 4; k++) box(g, 3, 4, 0.4, 0x6b4a2e, k % 2 ? 2.5 : -2.5, -12 - k * 6, 0.3, { ns: 1 }); }],
  ['rainbowtrail', 'Rainbow Trail', 'trail', 90, (g, [y, z, w, d, h], r) => { if (!r.userData.preview) return; RAINBOW.forEach((c, i) => box(g, 1.8, 24, 0.5, c, -4.5 + i * 1.8, -22, 0.3, { ns: 1 })); }],
  ['bubbletrail', 'Bubble Trail', 'trail', 60, (g, [y, z, w, d, h], r) => { if (!r.userData.preview) return; for (const [x, yy, zz, s] of [[-4, -10, 8, 2.4], [3, -13, 14, 1.8], [-1, -16, 21, 2.8], [4, -9, 24, 1.4]]) { const b = new THREE.Mesh(BUBGEO, BUBMAT); b.scale.setScalar(s * Z); b.position.set(x * Z, yy * Z, zz * Z); g.add(b); } }],
  ['confettitrail', 'Confetti Trail', 'trail', 70, (g, [y, z, w, d, h], r) => { if (!r.userData.preview) return; for (let k = 0; k < 14; k++) { const p = box(g, 1.6, 1.6, 0.4, CANDY[k % CANDY.length], ((k * 37) % 13) - 6, -10 - ((k * 23) % 14), k % 3 ? 0.3 : 6 + (k % 5) * 3, { ns: 1 }); p.rotation.set(k, k * 2, k); } }],
  ['charro', 'Charro Hat', 'head', 60, (g, [x, y, t, w, d]) => charroHat(g, x, y, t, sq(w, d), (gg, ...a) => box(gg, ...a))],
  ['bearskin', 'Royal Guard Hat', 'head', 60, (g, [x, y, t, w, d]) => bearskinHat(g, x, y, t, sq(w, d))],
  ['beanie', 'Winter Beanie', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d), c = 0xe63946;            // a knitted winter beanie with a pom-pom
    box(g, s + 1.2, s + 1.2, 6, c, x, y, t + 2.6); box(g, s + 1.8, s + 1.8, 2.6, 0xf4f4f4, x, y, t + 0.6); for (let k = -2; k <= 2; k++) box(g, 0.8, s + 1.4, 5.6, 0xc42a36, x + k * s / 5, y, t + 2.8, { ns: 1 });
    const pom = new THREE.Mesh(new THREE.SphereGeometry(2.6 * Z, 10, 8), mat(0xf4f4f4)); pom.position.set(x * Z, y * Z, (t + 7.2) * Z); g.add(pom); }],
  ['snowboard', 'Snowboard', 'feet', 70, (g, [y, z, w, d], r) => { const L = Math.max(26, d * 1.7), W2 = Math.max(10, w * 0.85), bd = new THREE.Group(); bd.position.set(0, y * Z, 0); bd.rotation.z = PI / 2; g.add(bd); // on the snow under your feet: sideways when you stop, pointing ahead when you go
    box(bd, W2, L, 1.4, 0xff5d7a, 0, 0, 0.7); box(bd, W2 - 2, L - 4, 0.4, 0xffffff, 0, 0, 1.5, { ns: 1 }); for (const e of [-1, 1]) box(bd, W2 - 2, 4, 1.4, 0xff5d7a, 0, e * (L / 2 + 1.5), 1.6);
    for (const e of [-1, 1]) box(bd, W2 - 3, 3, 2.4, 0x1d1d26, 0, e * L * 0.2, 1.9); r.userData.board = { g: bd, y, side: w / 2 + 2, len: L + 8 }; }],
  ['skates', 'Ice Skates', 'feet', 60, (g, a, r) => wearShoes(r, g, a, SHOES.skates)],
  ['heels', 'High Heels', 'feet', 60, (g, a, r) => wearShoes(r, g, a, SHOES.heels)],
  ['chucks', 'Chuck Taylors', 'feet', 60, (g, a, r) => wearShoes(r, g, a, SHOES.chucks)],
  ['rainboots', 'Rain Boots', 'feet', 50, (g, a, r) => wearShoes(r, g, a, SHOES.rainboots)],
  ['headphones', 'Headphones', 'head', 45, (g, [x, y, t, w, d], r) => { const s = sq(w, d), K = 0x1d1d26, C = 0x3a86ff; box(g, s + 3, 1.8, 1.4, K, x, y, t + 1.2); /* the headband, and big ear cups; you bob along to the music */
    for (const e of [-1, 1]) { box(g, 1.4, 1.8, 4.4, K, x + e * (s / 2 + 1.6), y, t - 1); box(g, 2.6, 4.6, 4.8, C, x + e * (s / 2 + 1.5), y, t - 4.6); box(g, 0.6, 3, 3, K, x + e * (s / 2 + 2.9), y, t - 4.6, { ns: 1 }); } r.userData.phones = true; }],
  ['newsboy', 'Newsboy Cap', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d), C = 0x7a7a6a, C2 = 0x5a5a4a; box(g, s + 1, d + 1, 2.4, C, x, y, t + 1.1); box(g, s + 2, d + 2, 1.8, 0x8a8a7a, x, y + 0.6, t + 3); /* a soft, round, eight-panel cap with a button on top */
    for (let k = -1; k <= 1; k++) box(g, 0.4, d + 2.1, 1.85, C2, x + k * s / 4, y + 0.6, t + 3, { ns: 1 }); box(g, 1.6, 1.6, 0.8, C2, x, y + 0.6, t + 4.2); box(g, s * 0.8, 4, 0.8, C2, x, y + d / 2 + 1.8, t + 0.6); }],
  ['trapper', 'Trapper Hat', 'head', 45, (g, [x, y, t, w, d]) => { const s = sq(w, d), C = 0x7a4a2a, F = 0xe8dcc4; box(g, s + 1.2, d + 1.2, 5, C, x, y, t + 2.2); box(g, s + 2, 2, 3, F, x, y + d / 2 + 0.8, t + 1.6); /* a furry hat with flaps over the ears */
    box(g, s + 1.4, 2, 5, F, x, y - d / 2 - 0.8, t - 0.6); for (const e of [-1, 1]) { box(g, 2, d * 0.8, 7, F, x + e * (s / 2 + 1.2), y, t - 2.4); box(g, 0.6, 0.6, 4, C, x + e * (s / 2 + 1.2), y + 1, t - 7.6, { ns: 1 }); } }],
  ['fedora', 'Fedora', 'head', 45, (g, [x, y, t, w, d]) => { const s = sq(w, d), C = 0x6a5a4a; box(g, s + 6, d + 6, 0.8, C, x, y, t + 0.4); box(g, s, d - 1, 5.6, C, x, y, t + 3.4); /* a felt fedora with a pinched crown, a band and a little feather */
    box(g, 1.6, d - 3, 0.6, 0x4a3a2a, x, y, t + 6.3, { ns: 1 }); box(g, s + 0.3, d - 0.7, 1.4, 0x1d1d26, x, y, t + 1.6); box(g, 0.6, 1, 3, 0xd62828, x + s / 2 + 0.3, y - 1, t + 2.6, { ns: 1 }); }],
  ['bowler', 'Bowler Hat', 'head', 45, (g, [x, y, t, w, d]) => { const s = sq(w, d), R = s * 0.56; /* a round black bowler (derby) */
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R * Z, 16, 8, 0, PI * 2, 0, PI / 2), mat(0x1d1d26)); dome.rotation.x = PI / 2; dome.scale.set(1, 0.9, 1); dome.position.set(x * Z, y * Z, (t + 0.6) * Z); dome.castShadow = true; g.add(dome);
    for (const [rr, h, z, c] of [[R + 2.2, 0.7, 0.4, 0x1d1d26], [R + 0.15, 1.4, 1.2, 0x3a3a44]]) { const c1 = new THREE.Mesh(new THREE.CylinderGeometry(rr * Z, rr * Z, h * Z, 18), mat(c)); c1.rotation.x = PI / 2; c1.position.set(x * Z, y * Z, (t + z) * Z); c1.castShadow = true; g.add(c1); } }],
  ['porkpie', 'Pork Pie Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d), C = 0x3a4a5a; box(g, s + 4, d + 4, 0.7, C, x, y, t + 0.35); box(g, s, d, 3.6, C, x, y, t + 2.2); /* a short, flat-topped pork pie hat */
    box(g, s - 2, d - 2, 0.4, 0x2a3a4a, x, y, t + 4.1, { ns: 1 }); box(g, s + 0.3, d + 0.3, 1.2, 0x1d1d26, x, y, t + 1.1); }],
  ['buckethat', 'Bucket Hat', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d), C = 0xc8b88a; box(g, s + 1, d + 1, 4.4, C, x, y, t + 2.2); box(g, s, d, 0.6, 0xb8a87a, x, y, t + 4.6); /* a floppy bucket hat with a sloping brim */
    for (const e of [-1, 1]) { box(g, s + 5, 3, 0.7, C, x, y + e * (d / 2 + 1.8), t - 0.2).rotation.x = -e * 0.45; box(g, 3, d + 5, 0.7, C, x + e * (s / 2 + 1.8), y, t - 0.2).rotation.y = e * 0.45; }
    box(g, s + 1.1, d + 1.1, 0.4, 0xa89868, x, y, t + 1.2, { ns: 1 }); }],
  ['beret', 'Beret', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d), C = 0x1d1d26; /* a soft French beret, worn at a tilt */
    const bg = new THREE.Group(); bg.position.set((x + 1) * Z, y * Z, (t + 1.3) * Z); bg.rotation.y = -0.22; g.add(bg);
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.64 * Z, s * 0.56 * Z, 2.2 * Z, 18), mat(C)); disk.rotation.x = PI / 2; disk.castShadow = true; bg.add(disk); box(bg, 0.8, 0.8, 1.6, C, 0, 0, 1.8); }],
  ['yarmulke', 'Yarmulke', 'head', 30, (g, [x, y, t, w, d]) => { const s = sq(w, d), R = s * 0.5; /* a small round kippah on the crown of the head */
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * Z, 16, 6, 0, PI * 2, 0, 0.62), mat(0x1d3a8a)); cap.rotation.x = PI / 2; cap.position.set(x * Z, (y - 1) * Z, (t - R * Math.cos(0.62) + 0.5) * Z); cap.castShadow = true; g.add(cap);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * Math.sin(0.62) * Z, R * Math.sin(0.62) * Z, 0.5 * Z, 16, 1, true), mat(0xd4af37, { side: THREE.DoubleSide })); rim.rotation.x = PI / 2; rim.position.set(x * Z, (y - 1) * Z, (t + 0.7) * Z); g.add(rim); }],
  ['hijab', 'Hijab', 'head', 45, (g, [x, y, t, w, d], r) => { const s = sq(w, d), C = 0x3a8a8a, C2 = 0x2e7272, n = r.userData.A.n, nz = Math.min(n[1], t - 4), H = t - nz + 1.6, mid = (t + nz) / 2; /* a headscarf covering the head and neck, leaving the face open */
    box(g, s + 1.8, d + 1.8, 2, C, x, y, t + 0.8); box(g, s + 1.8, 2, H, C, x, y - d / 2 - 0.9, mid); for (const e of [-1, 1]) box(g, 1.6, d + 1.4, H, C, x + e * (s / 2 + 0.9), y - 0.2, mid);
    box(g, s + 2.4, 1.6, 2, C2, x, y + d / 2 + 0.4, t - 0.2); box(g, Math.max(s, n[2]) + 3, Math.max(d, n[3]) + 3, 3.4, C, x, n[0] - 0.4, nz); }],
  ['keffiyeh', 'Keffiyeh', 'head', 45, (g, [x, y, t, w, d], r) => { const s = sq(w, d), Wt = 0xf4f4f4, R = 0xc0392b, n = r.userData.A.n, nz = Math.min(n[1], t - 4) - 2, H = t - nz + 1.4, mid = (t + nz) / 2; /* a checked headdress held on by a black cord ring */
    box(g, s + 1.8, d + 1.8, 1.6, Wt, x, y, t + 0.6); box(g, s + 3, 2, H, Wt, x, y - d / 2 - 1, mid); for (const e of [-1, 1]) box(g, 1.6, d + 1.6, H, Wt, x + e * (s / 2 + 1), y - 0.3, mid);
    for (let k = 0; k < 18; k++) { const side = k % 3, u = ((k * 7) % 9) / 8 - 0.5, v = ((k * 5) % 7) / 6; if (side === 0) box(g, 1.2, 1.2, 0.4, R, x + u * s, y + (v - 0.5) * d, t + 1.5, { ns: 1 }); else if (side === 1) box(g, 1.2, 0.4, 1.2, R, x + u * (s + 2), y - d / 2 - 2.05, nz + v * H, { ns: 1 }); else box(g, 0.4, 1.2, 1.2, R, x + (k % 2 ? 1 : -1) * (s / 2 + 1.85), y + u * d, nz + v * H, { ns: 1 }); }
    for (const z of [1.9, 2.9]) { for (const e of [-1, 1]) { box(g, s * 0.8, 1, 0.8, 0x1d1d26, x, y + e * d * 0.4, t + z); box(g, 1, d * 0.8, 0.8, 0x1d1d26, x + e * s * 0.4, y, t + z); } } }],
  ['veil', 'Wedding Veil', 'head', 60, (g, [x, y, t, w, d]) => { const s = sq(w, d), vm = { m: { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide } }; /* a long, see-through bridal veil with a pearl comb */
    for (let k = 0; k < 6; k++) box(g, 1.2, 1.2, 1.2, 0xfff4f8, x + (k - 2.5) * s * 0.16, y - 0.5, t + 0.7, { m: { emissive: 0x332830 } });
    const tiers = 3, Ht = Math.max(6, t - 1); for (let k = 0; k < tiers; k++) { const h = Ht / tiers, z = t - h * (k + 0.5), wd = s + 2 + k * 4; box(g, wd, 0.6, h, 0xffffff, x, y - d / 2 - 1.2 - k * 1.6, z, vm); for (const e of [-1, 1]) box(g, 0.6, d * 0.5 + k * 1.6, h, 0xffffff, x + e * wd / 2, y - d / 2 - 1.2 - k * 0.8 + d * 0.25, z, vm); } }],
  ['conical', 'Conical Rice Hat', 'head', 40, (g, [x, y, t, w, d]) => { const s = sq(w, d), R = s * 1.05, C = 0xe0c070; /* a wide woven conical hat with a chin strap */
    const cn = new THREE.Mesh(new THREE.ConeGeometry(R * Z, 6.5 * Z, 20), mat(C)); cn.rotation.x = PI / 2; cn.position.set(x * Z, y * Z, (t + 3.25) * Z); cn.castShadow = true; g.add(cn);
    for (const h of [1.6, 3.4]) { const rr = R * (1 - h / 6.5) + 0.12, ring = new THREE.Mesh(new THREE.CylinderGeometry(rr * Z, rr * Z, 0.4 * Z, 20, 1, true), mat(0xa88a40, { side: THREE.DoubleSide })); ring.rotation.x = PI / 2; ring.position.set(x * Z, y * Z, (t + h) * Z); g.add(ring); }
    for (const e of [-1, 1]) box(g, 0.5, 0.5, 6, 0x8a6a3a, x + e * (s / 2 + 0.3), y, t - 2.6, { ns: 1 }); }],
  ['aviators', 'Aviator Glasses', 'face', 40, (g, [yf, z, w]) => { const Gd = 0xd4af37, L = { m: { shininess: 140, specular: 0xffffff } }; /* gold-framed aviators with teardrop lenses */
    for (const k of [-1, 1]) { box(g, w * 0.38, 0.6, 2.6, 0x2a4a3a, k * w * 0.24, yf + 0.5, z + 0.3, Object.assign({ ns: 1 }, L)); box(g, w * 0.3, 0.6, 1.6, 0x2a4a3a, k * w * 0.27, yf + 0.5, z - 1.4, Object.assign({ ns: 1 }, L)); box(g, w * 0.4, 0.7, 0.4, Gd, k * w * 0.24, yf + 0.55, z + 1.7, { ns: 1 }); box(g, 0.5, 6, 0.6, Gd, k * (w / 2 + 0.4), yf - 2.5, z + 1.2, { ns: 1 }); }
    box(g, w * 0.16, 0.6, 0.4, Gd, 0, yf + 0.55, z + 1.7, { ns: 1 }); box(g, w * 0.12, 0.6, 0.4, Gd, 0, yf + 0.55, z + 0.6, { ns: 1 }); }],
  ['xray', 'X-Ray Specs', 'face', 60, (g, [yf, z, w], r) => { /* novelty X-ray specs: wear them and you show up as an X-ray */
    const keep = m => { m.userData.keepLook = true; return m; };
    for (const k of [-1, 1]) { keep(box(g, w * 0.4, 0.5, 3.6, 0xf4f4f4, k * w * 0.24, yf + 0.4, z, { ns: 1 })); for (const [sz, c] of [[0.3, 0xd62828], [0.2, 0xf4f4f4], [0.1, 0x1d1d26]]) keep(box(g, w * sz, 0.6, w * sz, c, k * w * 0.24, yf + 0.5 + (0.3 - sz), z, { ns: 1 })); keep(box(g, 0.6, 6, 0.8, 0xf4f4f4, k * (w / 2 + 0.4), yf - 2.5, z + 1, { ns: 1 })); }
    keep(box(g, w * 0.14, 0.6, 0.8, 0xf4f4f4, 0, yf + 0.4, z + 0.6, { ns: 1 })); r.userData.xray = true; }],
  ['clogs', 'Wooden Clogs', 'feet', 45, (g, a, r) => wearShoes(r, g, a, SHOES.clogs)],
  ['ballet', 'Ballet Shoes', 'feet', 60, (g, a, r) => { wearShoes(r, g, a, SHOES.ballet); r.userData.ballet = true; }],
  ['kimono', 'Kimono', 'body', 60, (g, [y, z, w, d, h]) => { const C = 0xd62870; box(g, w + 0.8, d + 0.8, h * 0.95, C, 0, y, z - h * 0.02); /* a silk kimono with wide sleeves, a crossed collar and an obi sash */
    for (const e of [-1, 1]) { box(g, 1.4, 0.5, h * 0.6, 0xf4f4f4, e * w * 0.13, y + d / 2 + 0.5, z + h * 0.14, { ns: 1 }).rotation.y = e * 0.5; box(g, 2, d * 0.7, h * 0.7, C, e * (w / 2 + 1.2), y, z - h * 0.05); }
    box(g, w + 1.2, d + 1.2, h * 0.22, 0xffd23f, 0, y, z - h * 0.1); box(g, w * 0.5, 2.4, h * 0.25, 0xffd23f, 0, y - d / 2 - 1.6, z - h * 0.06);
    for (const [x, zz] of [[-0.3, -0.35], [0.28, 0.25], [0.12, -0.36], [-0.22, 0.32]]) box(g, 1.6, 0.4, 1.6, 0xffc0d8, x * w, y + d / 2 + 0.45, z + zz * h, { ns: 1 }); }],
  ['dashiki', 'Dashiki Shirt', 'body', 55, (g, [y, z, w, d, h]) => { const B = 0xf28c1a, K = 0x1d1d26, Gd = 0xffd23f; box(g, w + 0.7, d + 0.7, h * 0.85, B, 0, y, z + h * 0.02); /* a bright dashiki with an embroidered neckline */
    box(g, w * 0.6, 0.5, h * 0.45, K, 0, y + d / 2 + 0.4, z + h * 0.18, { ns: 1 }); box(g, w * 0.42, 0.6, h * 0.32, Gd, 0, y + d / 2 + 0.5, z + h * 0.2, { ns: 1 }); box(g, w * 0.16, 0.7, w * 0.16, 0xd62828, 0, y + d / 2 + 0.6, z + h * 0.22, { ns: 1 }).rotation.y = PI / 4;
    box(g, w + 0.9, d + 0.9, h * 0.1, K, 0, y, z - h * 0.36); for (let k = -2; k <= 2; k++) box(g, 1, 0.4, 1, Gd, k * w * 0.18, y + d / 2 + 0.85, z - h * 0.36, { ns: 1 }); for (const e of [-1, 1]) box(g, 0.5, d * 0.6, h * 0.3, K, e * (w / 2 + 0.55), y, z + h * 0.1, { ns: 1 }); }],
  ['poncho', 'Mexican Poncho', 'body', 50, (g, [y, z, w, d, h]) => { const cols = [0xd62828, 0xffd23f, 0x2a9d4a, 0x1d1d26, 0xf28c1a, 0x3a86ff, 0xf4f4f4], n = 7, sh = h * 0.8 / n; /* a striped serape poncho with a fringe */
    for (let k = 0; k < n; k++) box(g, w + 3, d + 3, sh, cols[k % cols.length], 0, y, z + h * 0.35 - sh * (k + 0.5));
    const zb = z + h * 0.35 - h * 0.8; for (let k = 0; k < 9; k++) for (const e of [-1, 1]) box(g, 0.5, 0.5, 2, 0xf4e8d0, (k - 4) * (w + 2) / 9, y + e * (d / 2 + 1.5), zb - 1, { ns: 1 }); }],
  ['kilt', 'Scottish Kilt', 'body', 55, (g, [y, z, w, d, h]) => { const zz = z - h * 0.3, R = 0xc0392b, Gn = 0x1d6a3a, K = 0x1d1d26; box(g, w + 1.4, d + 1.4, h * 0.5, R, 0, y, zz); /* a tartan kilt with a sporran and a kilt pin */
    for (const [c, dz] of [[Gn, 0.08], [K, -0.1]]) box(g, w + 1.5, d + 1.5, 0.8, c, 0, y, zz + dz * h, { ns: 1 });
    for (const k of [-0.25, 0.25]) { box(g, 0.8, d + 1.5, h * 0.5, Gn, k * w, y, zz, { ns: 1 }); box(g, w + 1.5, 0.8, h * 0.5, Gn, 0, y + k * d, zz, { ns: 1 }); }
    box(g, w + 1.6, d + 1.6, 1.2, K, 0, y, zz + h * 0.26); box(g, 1.6, 0.6, 1.4, 0xd4af37, 0, y + d / 2 + 0.9, zz + h * 0.26, { ns: 1 });
    box(g, w * 0.3, 1.2, h * 0.28, 0x6b4420, 0, y + d / 2 + 1.2, zz + h * 0.04); for (const e of [-1, 1]) box(g, 0.6, 0.6, 2, 0xf4f4f4, e * w * 0.07, y + d / 2 + 1.9, zz - h * 0.06, { ns: 1 }); box(g, 0.6, 0.6, h * 0.22, 0xd8dde4, w * 0.36, y + d / 2 + 0.85, zz - h * 0.08, { ns: 1 }); }],
  ['diaper', 'Diaper', 'body', 30, (g, [y, z, w, d, h]) => { const zz = z - h * 0.32; box(g, w + 1.4, d + 1.4, h * 0.4, 0xf8f8f8, 0, y, zz); box(g, w + 1.6, d + 1.6, 1, 0xd8ecff, 0, y, zz + h * 0.2); /* a puffy diaper fastened with a big safety pin */
    const yp = y + d / 2 + 1, L = Math.max(4, w * 0.45); box(g, L, 0.6, 0.6, 0xc8ccd4, 0, yp, zz + h * 0.06, { ns: 1, m: { shininess: 120, specular: 0xffffff } }); box(g, L, 0.6, 0.6, 0xc8ccd4, 0, yp, zz - h * 0.03, { ns: 1, m: { shininess: 120, specular: 0xffffff } });
    box(g, 2.4, 1.4, 2.8, 0xff8ac0, L / 2 + 1, yp, zz + h * 0.015); box(g, 1.4, 0.8, 2.4, 0xc8ccd4, -L / 2 - 0.6, yp, zz + h * 0.015, { ns: 1 }); }],
  ['weddingdress', 'Wedding Dress', 'body', 80, (g, [y, z, w, d, h]) => { const Wt = 0xffffff, top = z - h * 0.15, tot = Math.max(3, top - 0.6), hk = tot / 3; /* a white gown: lace bodice, a satin sash, a full skirt down to the ground and a train */
    box(g, w + 0.7, d + 0.7, h * 0.6, 0xfdfdfd, 0, y, z + h * 0.15); for (const [x, zz] of [[-0.25, 0.3], [0.25, 0.3], [0, 0.15], [-0.15, 0.02], [0.15, 0.02]]) box(g, 1.2, 0.4, 1.2, 0xf0e4ec, x * w, y + d / 2 + 0.4, z + zz * h, { ns: 1 });
    box(g, w + 0.9, d + 0.9, 1.2, 0xf4d8e4, 0, y, top + 0.4);
    for (let k = 0; k < 3; k++) { const zc = top - hk * (k + 0.5); box(g, w + 2 + k * 3, d + 2 + k * 3, hk, Wt, 0, y, zc); box(g, w + 2.2 + k * 3, d + 2.2 + k * 3, 0.6, 0xf0e4ec, 0, y, zc - hk / 2 + 0.3, { ns: 1 }); }
    box(g, w + 6, 10, 0.8, Wt, 0, y - (d + 8) / 2 - 5, 0.5); }],
  ['skis', 'Skis', 'feet', 70, (g, [y, z, w, d], r) => { const L = Math.max(26, d * 1.9), gap = Math.max(3, w * 0.24), skis = [];     // two skis (they make a pizza wedge when you stop)
    for (const e of [-1, 1]) { const sk = new THREE.Group(); sk.position.set(e * gap * Z, (y - 2) * Z, 0.6 * Z); g.add(sk); box(sk, 3, L, 1, 0x1d5fd8, 0, 2, 0); box(sk, 3, 3, 2, 0x1d5fd8, 0, L / 2 + 2.6, 1); box(sk, 3.6, 5, 2.6, 0x1d1d26, 0, 0, 1.4); sk.userData.side = e; sk.userData.pz = Math.atan2(gap * 0.95, L / 2 + 2); skis.push(sk); }
    r.userData.skis = (r.userData.skis || []).concat(skis); }],
  ['tiara', "Queen's Tiara", 'head', 80, (g, [x, y, t, w, d]) => tiaraCrown(g, x, y, t, sq(w, d))],
  ['flowercrown', 'Crown of Flowers', 'head', 35, (g, [x, y, t, w, d]) => { const s = sq(w, d) / 2 + 0.5, P = [0xff5d9e, 0xffffff, 0xffd23f, 0xb388ff, 0xff9f1c];
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, fx = x + Math.cos(a) * s, fy = y + Math.sin(a) * s;
      box(g, 3, 2, 1.4, 0x3a8a2a, x + Math.cos(a + 0.3) * s, y + Math.sin(a + 0.3) * s, t + 0.8, { ns: 1 });
      box(g, 3, 3, 2, P[i % 5], fx, fy, t + 1.6); box(g, 1.4, 1.4, 1, i % 5 === 2 ? 0xff9f1c : 0xffd23f, fx, fy, t + 2.8, { ns: 1 }); } }],
  ['stargl', 'Star Sunglasses', 'face', 30, (g, [yf, z, w]) => { const F = 0xff5d9e, L = { ns: 1, m: { transparent: true, opacity: 0.85 } };
    for (const k of [-1, 1]) { const cx = k * w * 0.24; for (const r of [0, PI / 4]) { const s = box(g, w * 0.3, 0.8, w * 0.3, 0xffd23f, cx, yf + 0.6, z, L); s.rotation.y = r; } box(g, w * 0.12, 1, w * 0.12, 0xfff8c8, cx - w * 0.04, yf + 0.9, z + w * 0.05, { ns: 1 }); }
    box(g, w * 0.2, 0.8, 0.8, F, 0, yf + 0.5, z + 0.6, { ns: 1 }); for (const k of [-1, 1]) box(g, 0.6, 6, 0.8, F, k * (w / 2 + 0.4), yf - 2.5, z + 0.6, { ns: 1 }); }],
  ['tutu', 'Tutu', 'body', 40, (g, [y, z, w, d, h]) => { const zz = z - h * 0.22;
    box(g, w + 0.6, d + 0.6, 1.6, 0xff5d9e, 0, y, zz + 1.6); box(g, w + 7, d + 7, 2, 0xff8fb3, 0, y, zz, { m: { transparent: true, opacity: 0.92 } });
    const b = box(g, w + 5, d + 5, 2, 0xffb3d4, 0, y, zz - 1.2, { m: { transparent: true, opacity: 0.9 } }); b.rotation.z = PI / 4;
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; box(g, 0.8, 0.8, 0.8, 0xffffff, Math.cos(a) * (w / 2 + 3), y + Math.sin(a) * (d / 2 + 3), zz + 1.1, { ns: 1, m: { emissive: 0x888888 } }); } }],
  ['notetrail', 'Musical Notes Trail', 'trail', 60, (g, a, r) => { if (!r.userData.preview) return; [[-4, -12, 10], [3, -16, 18], [-1, -20, 26]].forEach(([x, y, z], i) => { const m = trailNote(i); m.position.set(x * Z, y * Z, z * Z); g.add(m); }); }],
  ['hearttrail', 'Hearts Trail', 'trail', 60, (g, a, r) => { if (!r.userData.preview) return; [[-4, -12, 10], [3, -16, 18], [-1, -20, 26]].forEach(([x, y, z]) => { const m = trailHeart(); m.position.set(x * Z, y * Z, z * Z); g.add(m); }); }],
  ['startrail', 'Sparkle Stars Trail', 'trail', 70, (g, a, r) => { if (!r.userData.preview) return; [[-5, -11, 8], [4, -15, 16], [-1, -19, 24], [5, -9, 26]].forEach(([x, y, z]) => { const m = trailStar(); m.position.set(x * Z, y * Z, z * Z); g.add(m); }); }],
  ['petaltrail', 'Flower Petals Trail', 'trail', 50, (g, a, r) => { if (!r.userData.preview) return; for (let k = 0; k < 9; k++) { const p = box(g, 2.6, 1.8, 0.4, [0xff8fb3, 0xffb3d4, 0xffffff][k % 3], ((k * 37) % 12) - 6, -9 - ((k * 23) % 14), k % 3 ? 0.3 : 8 + k * 2, { ns: 1 }); p.rotation.set(k * 0.4, k * 0.7, k); } }],
  // secret gear: only from the prize machine or the mystery egg
  ['moneytrail', 'Money Trail', 'trail', 0, (g, [y, z, w, d, h]) => { const x = w / 2 + 2.6; box(g, 5, 5, 5, 0x3c8f3c, x, y - d * 0.15, z - h * 0.25); box(g, 3, 3, 1.6, 0x2f6f2f, x, y - d * 0.15, z - h * 0.25 + 3.2); box(g, 0.6, 2.6, 3, 0xffd23f, x + 2.6, y - d * 0.15, z - h * 0.25, { ns: 1, m: { emissive: 0x5a4000 } }); }, 1],
].map(([id, name, slot, cost, make, secret]) => ({ id, en: name, get name() { return label(this.id, this.en); }, slot, cost, make, secret: !!secret }));
const gearById = id => GEAR.find(x => x.id === id);


// Build the chosen character wearing the equipped gear (or a specific gear list for previews)
function buildCharacter(skinId, gearIds, live) {
  const r = skinById(skinId).build(), A = r.userData.A, g = r.userData.rig; r.userData.id = skinId; r.userData.preview = !!gearIds && !live; // previews show a bit of the trail
  const ids = gearIds || Object.values(save.gear).filter(Boolean);
  for (const id of ids) {
    const it = gearById(id); if (!it) continue;
    const a = { head: A.h, face: A.f, neck: A.n, body: A.b, back: A.k, trail: A.b, feet: A.b }[it.slot];
    if (it.slot === 'head') r.userData.hat.forEach(m => { m.visible = false; });
    it.make((it.slot === 'head' || it.slot === 'face') && r.userData.headG || g, a, r); // a head that moves (the rooster's) takes its hats and glasses with it
  }
  if (r.userData.xray) applyXray(r);
  snapPose(r);
  return r;
}
const XRAY_SKIN = new THREE.MeshBasicMaterial({ color: 0x5ab8ff, transparent: true, opacity: 0.26, depthWrite: false }), XRAY_BONE = new THREE.MeshBasicMaterial({ color: 0xf2fbff }), XRAY_DARK = new THREE.MeshBasicMaterial({ color: 0x0a2a44 });
function applyXray(r) { /* the X-ray specs: the body turns see-through blue and the skeleton shows */
  const ud = r.userData, A = ud.A, g = ud.rig, hg = ud.headG || g;
  r.traverse(o => { if (o.isMesh && !o.userData.keepLook) { o.material = XRAY_SKIN; o.castShadow = false; } });
  const bone = (p, w, d, h, x, y, z, m) => { const b = box(p, w, d, h, 0, x, y, z, { mat: m || XRAY_BONE, ns: 1 }); b.userData.keepLook = true; return b; };
  const [hx, hy, ht, hw, hd] = A.h, [by, bz, bw, bd, bh] = A.b, ny = A.n[0], sw = Math.max(3, Math.min(hw, hd) * 0.55);
  bone(hg, sw, sw, sw * 0.9, hx, hy, ht - sw * 0.65); for (const e of [-1, 1]) bone(hg, sw * 0.26, 0.6, sw * 0.26, hx + e * sw * 0.22, hy + sw / 2, ht - sw * 0.55, XRAY_DARK);
  bone(g, 1.4, bd * 0.85, 1.4, 0, by, bz + bh * 0.15); for (let k = 0; k < 4; k++) bone(g, bw * 0.7, 0.8, 0.8, 0, by + bd * (0.25 - k * 0.15), bz + bh * 0.05); bone(g, bw * 0.5, 1.4, 1, 0, by - bd * 0.32, bz - bh * 0.28);
  const z0 = bz + bh * 0.3, z1 = ht - sw * 1.1; if (z1 > z0 + 1) bone(g, 1.2, 1.2, z1 - z0, 0, (ny + hy) / 2, (z0 + z1) / 2);
  for (const lg of ud.legs) { const h = lg.userData.h || 5; bone(lg, 0.9, 0.9, h * 0.9, 0, 0, -h / 2); }
}
function snapPose(r) { // remember how every part of the character looks at rest
  const ud = r.userData, parts = [], mats = new Map();
  r.traverse(o => { if (o === r) return; parts.push([o, o.position.clone(), o.rotation.clone(), o.scale.clone(), o.visible]); if (o.isMesh && o.material && o.material.emissive && !mats.has(o.material)) mats.set(o.material, o.material.emissive.getHex()); });
  ud.pose = parts; ud.poseMats = mats;
}
function restorePose(ud) { // put the character back exactly as it was built: no leftover flips, floating, hidden parts or glows
  if (!ud.pose) return; for (const [o, p, q, s, v] of ud.pose) { o.position.copy(p); o.rotation.copy(q); o.scale.copy(s); o.visible = v; }
  for (const [m, e] of ud.poseMats) m.emissive.setHex(e);
}


/* ================= world pieces ================= */
const cone = (r, h, s = 12) => GEO['k' + r + '|' + h + '|' + s] || (GEO['k' + r + '|' + h + '|' + s] = new THREE.ConeGeometry(r * Z, h * Z, s));
function upright(geom, c, x, y, z, parent, o) { // a cylinder or cone standing up (+z)
  const m = new THREE.Mesh(geom, (o && o.mat) || mat(c, o && o.m)); m.rotation.x = PI / 2; m.position.set(x * Z, y * Z, z * Z);
  m.castShadow = !(o && o.ns) && !seeThru(m.material); parent.add(m); return m;
}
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
function SnowTree(kind) {
  const t = new THREE.Group(), greens = [0x2f7a4a, 0x3a8f58, 0x469e64];
  if (kind === 2) { box(t, 22, 20, 9, 0xf4f8fc, 0, 0, 4.5); box(t, 15, 14, 6, 0xffffff, 0, 0, 11); box(t, 3, 3, 3, 0xd62828, -6, -9, 6, { ns: 1 }); return t; }
  const tall = kind === 1;
  box(t, 6, 6, tall ? 10 : 7, 0x6b4a32, 0, 0, tall ? 5 : 3.5);
  let z = tall ? 10 : 7;
  const tiers = tall ? [[26, 12], [20, 11], [14, 10], [8, 8]] : [[24, 12], [17, 10], [10, 8]];
  tiers.forEach(([s, h], i) => { box(t, s, s, h, greens[i % 3], 0, 0, z + h / 2); box(t, s - 2, s - 2, 2.4, 0xffffff, 0, 0, z + h + 0.2); box(t, s + 0.4, 3, 2, 0xf4f8fc, 0, -s / 2, z + 1, { ns: 1 }); z += h; });
  box(t, 4, 4, 4, 0xffffff, 0, 0, z + 2);
  t.rotation.z = (Math.floor(rand() * 4)) * PI / 2;
  return t;
}
function SnowRock() { const r = Rock(); box(r, 14, 11, 2.5, 0xffffff, 0, 0, 8.6); box(r, 9, 8, 2, 0xffffff, 2, 1, 13.4); return r; }
function Cactus(kind) {
  const t = new THREE.Group(), g = 0x3f9b4b, g2 = 0x56b862;
  if (kind === 2) { // barrel cactus
    box(t, 14, 14, 10, g, 0, 0, 5); box(t, 14.4, 2, 10.4, g2, 0, 0, 5, { ns: 1 }); box(t, 2, 14.4, 10.4, g2, 0, 0, 5, { ns: 1 });
    box(t, 5, 5, 3, 0xff6a9a, 0, 0, 11.5); box(t, 2, 2, 1.5, 0xffd23f, 0, 0, 13.4, { ns: 1 });
    return t;
  }
  const h = kind === 1 ? 34 : 24;
  box(t, 8, 8, h, g, 0, 0, h / 2); box(t, 8.4, 1.2, h, g2, 0, 0, h / 2, { ns: 1 }); box(t, 1.2, 8.4, h, g2, 0, 0, h / 2, { ns: 1 });
  box(t, 7, 6, 5, g, -6.5, 0, h * 0.4); box(t, 5, 5, 11, g, -9, 0, h * 0.4 + 6);
  if (kind === 1) { box(t, 7, 6, 5, g, 6.5, 0, h * 0.6); box(t, 5, 5, 9, g, 9, 0, h * 0.6 + 5); }
  if (rand() < 0.5) box(t, 4, 4, 3, 0xff6a9a, 0, 0, h + 1.5);
  t.rotation.z = (Math.floor(rand() * 4)) * PI / 2;
  return t;
}
function SandRock() {
  const r = new THREE.Group();
  box(r, 18, 14, 6, 0xc9763c, 0, 0, 3); box(r, 14, 11, 5, 0xdb8a4c, 1, 0, 8.5); box(r, 9, 8, 4, 0xe8a060, 2, 1, 13);
  return r;
}
function MoonRock(kind) {
  const r = new THREE.Group();
  if (kind === 1) { // glowing crystals
    for (const [x, y, h, a] of [[0, 0, 18, 0], [-5, 2, 12, -0.35], [5, -2, 13, 0.4], [1, 5, 9, 0.25]]) { const c = box(r, 4, 4, h, 0xb57bff, x, y, h / 2, { m: { emissive: 0x4a1a8a } }); c.rotation.y = a; }
    box(r, 16, 14, 3, 0x7a7a8c, 0, 0, 1.5);
    return r;
  }
  const s = kind === 2 ? 0.7 : 1;
  box(r, 20 * s, 17 * s, 11 * s, 0x8c8c9c, 0, 0, 5.5 * s); box(r, 14 * s, 12 * s, 7 * s, 0xa6a6b4, 2, 1, 14 * s);
  box(r, 4, 0.5, 4, 0x5e5e70, -4 * s, -8.6 * s, 6 * s, { ns: 1 }); box(r, 3, 0.5, 3, 0x5e5e70, 4 * s, -8.6 * s, 3.5 * s, { ns: 1 });
  r.rotation.z = rand() * PI;
  return r;
}
function Tumbleweed() {
  const t = new THREE.Group();
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(8 * Z, 1), new THREE.MeshBasicMaterial({ color: 0xa8743c, wireframe: true }));
  t.add(m); const m2 = new THREE.Mesh(new THREE.IcosahedronGeometry(6 * Z, 0), new THREE.MeshBasicMaterial({ color: 0x8a5a2a, wireframe: true })); m2.rotation.set(0.5, 0.3, 0); t.add(m2);
  return t;
}
function Coin() {
  const c = new THREE.Group(), inner = new THREE.Group();
  const a = new THREE.Mesh(cyl(6.5, 2, 18), mat(0xffc81f, { emissive: 0x6a4a00 })); a.rotation.x = PI / 2; a.castShadow = true;
  const b = new THREE.Mesh(cyl(4.2, 2.6, 18), mat(0xfff08a, { emissive: 0x6a5a10 })); b.rotation.x = PI / 2;
  inner.add(a, b); inner.rotation.z = PI / 2; c.add(inner); c.userData.inner = inner;
  return c;
}
function Car(o = {}) {
  const c = new THREE.Group();
  const col = o.taxi ? 0xffc233 : [0xef476f, 0xffc233, 0x06d6a0, 0x2b8ff0, 0xf78c6b, 0x9b5de5, 0xf5f5f5][Math.floor(rand() * 7)];
  box(c, 50, 26, 9, col, 0, 0, 9);
  box(c, 52, 27, 2, 0x4a4f5a, 0, 0, 5);
  box(c, 27, 23, 6, 0x2e4057, -4, 0, 16.5);
  box(c, 25, 22, 3, col, -4, 0, 21);
  if (o.snow) { box(c, 23, 20, 2.4, 0xffffff, -4, 0, 23.6); box(c, 10, 24, 1.4, 0xffffff, 18, 0, 14.2, { ns: 1 }); }
  if (o.taxi) taxiBits(c, o.snow);
  box(c, 2, 20, 4, 0xbfe7ff, 9.6, 0, 16.5, { ns: 1 });
  for (const [x, y] of [[15, 12], [-15, 12], [15, -12], [-15, -12]]) {
    box(c, 9, 4, 9, 0x23252b, x, y, 4.5); box(c, 4, 4.4, 4, 0xc7ccd4, x, y, 4.5, { ns: 1 });
    if (o.chains) for (const k of [-2.6, 0, 2.6]) box(c, 1.1, 4.6, 9.4, 0xd5dce3, x + k, y, 4.5, { ns: 1, m: { emissive: 0x333333 } });
  }
  for (const k of [-1, 1]) { box(c, 1, 5, 3, 0xfff3b0, 25.3, k * 8, 10, { m: { emissive: 0xffe680 }, ns: 1 }); box(c, 1, 5, 3, 0xff3b30, -25.3, k * 8, 10, { m: { emissive: 0x991111 }, ns: 1 }); }
  c.userData.len = 52 * Z;
  return c;
}
const SIDE_TEX = {};
function sideTex(text, bg, fg, stripe) { // lettering for the side of a vehicle
  const key = text + bg + fg + stripe; if (SIDE_TEX[key]) return SIDE_TEX[key];
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const k = c.getContext('2d');
  k.fillStyle = bg; k.fillRect(0, 0, 256, 64); if (stripe) { k.fillStyle = stripe; k.fillRect(0, 40, 256, 12); }
  k.fillStyle = fg; k.font = 'bold ' + (text.length > 9 ? 26 : 34) + 'px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, 128, stripe ? 22 : 32, 236);
  return (SIDE_TEX[key] = new THREE.CanvasTexture(c));
}
const POLICE = { // how the police look in each world
  us: { body: 0x1d1d26, lower: 0xffffff, roof: 0xffffff, text: 'POLICE', bg: '#ffffff', fg: '#1d1d26', bar: [0xff2020, 0x2060ff] },
  winter: { body: 0x1d3a8a, lower: 0xffffff, roof: 0xffffff, text: 'POLICE', bg: '#ffffff', fg: '#1d3a8a', bar: [0xff2020, 0x2060ff], snow: 1, chains: 1, tall: 1 },
  desert: { body: 0x8a6a3a, lower: 0xe8dcc6, roof: 0xe8dcc6, text: 'SHERIFF', bg: '#e8dcc6', fg: '#5a3a1a', bar: [0xff2020, 0x2060ff], star: 1 },
  jungle: { body: 0x2f6a3a, lower: 0xf4f4ee, roof: 0x2f6a3a, text: 'POLICE', bg: '#f4f4ee', fg: '#1d4a2a', bar: [0xff2020, 0x2060ff], tall: 1, rack: 1 },
  venice: { body: 0x14213d, lower: 0x14213d, roof: 0x14213d, text: 'CARABINIERI', bg: '#14213d', fg: '#ffffff', stripe: '#c1121f', bar: [0x2060ff, 0x2060ff] },
  savanna: { body: 0xb5a06a, lower: 0x6b7a3a, roof: 0xb5a06a, text: 'GAME WARDEN', bg: '#b5a06a', fg: '#2a3a14', bar: [0xffa000, 0xff2020], tall: 1, rack: 1 },
  paris: { body: 0xffffff, lower: 0x1d3a8a, roof: 0xffffff, text: 'POLICE', bg: '#ffffff', fg: '#1d3a8a', stripe: '#d62828', bar: [0x2060ff, 0x2060ff] },
  london: { body: 0xffffff, lower: 0xffffff, roof: 0xffffff, text: 'POLICE', bg: '#ffffff', fg: '#1d3a8a', bar: [0x2060ff, 0x2060ff], batten: 1 },
  nyc: { body: 0xffffff, lower: 0xffffff, roof: 0xffffff, text: 'NYPD', bg: '#ffffff', fg: '#1d3a8a', stripe: '#1d3a8a', bar: [0xff2020, 0x2060ff] },
};
function PoliceCar(style) { // a police car that races down an empty road with its lights going
  const P0 = POLICE[style] || POLICE.us, c = new THREE.Group(), tall = P0.tall ? 4 : 0;
  box(c, 52, 26, 5, P0.lower, 0, 0, 7.5); box(c, 52, 26, 5, P0.body, 0, 0, 12.5 + tall / 2 + (tall ? 0 : 0));
  if (tall) box(c, 52, 26, tall, P0.body, 0, 0, 16.5);
  box(c, 54, 27, 2, 0x3a3d44, 0, 0, 5);
  box(c, 28, 23, 7, 0x2e4057, -4, 0, 18.5 + tall); box(c, 26, 22, 2.4, P0.roof, -4, 0, 23 + tall);
  box(c, 2, 20, 5, 0xbfe7ff, 10, 0, 18.5 + tall, { ns: 1 });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(40 * Z, 10 * Z), new THREE.MeshLambertMaterial({ map: sideTex(P0.text, P0.bg, P0.fg, P0.stripe) })); m.rotation.x = s * PI / 2; m.rotation.y = s < 0 ? 0 : PI; m.position.set(0, s * 13.15 * Z, (10 + tall / 2) * Z); c.add(m); }
  if (P0.batten) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) for (const r of [0, 1]) box(c, 5.6, 0.6, 2.8, (k + r) % 2 ? 0xffd400 : 0x1d3a8a, -22.4 + k * 5.6, s * 13.5, 7 + r * 2.8, { ns: 1 }); // the blue-and-yellow Battenburg checks
  if (P0.star) for (const s of [-1, 1]) box(c, 5, 0.6, 5, 0xffc233, 16, s * 13.4, 12, { ns: 1, m: { emissive: 0x5a3c00 } });
  if (P0.snow) box(c, 24, 21, 2, 0xffffff, -4, 0, 25.4 + tall, { ns: 1 });
  if (P0.rack) { for (const x of [-14, 6]) box(c, 1.4, 24, 2, 0x2a2a2a, x, 0, 25.6 + tall, { ns: 1 }); upright(cyl(5, 3, 10), 0x2a2a2a, -30, 0, 14 + tall, c, { ns: 1 }).rotation.set(0, PI / 2, 0); }
  const red = new THREE.MeshLambertMaterial({ color: P0.bar[0], emissive: 0 }), blue = new THREE.MeshLambertMaterial({ color: P0.bar[1], emissive: 0 });
  box(c, 6, 18, 2, 0x2a2a2a, -4, 0, 25 + tall + (P0.snow ? 2 : 0), { ns: 1 });
  box(c, 5, 8, 3, 0, -4, -4.6, 27.4 + tall + (P0.snow ? 2 : 0), { mat: red, ns: 1 }); box(c, 5, 8, 3, 0, -4, 4.6, 27.4 + tall + (P0.snow ? 2 : 0), { mat: blue, ns: 1 });
  for (const [x, y] of [[16, 12], [-16, 12], [16, -12], [-16, -12]]) { box(c, 10, 4, 10, 0x23252b, x, y, 5); box(c, 4.4, 4.4, 4.4, 0xc7ccd4, x, y, 5, { ns: 1 }); if (P0.chains) for (const k of [-2.6, 0, 2.6]) box(c, 1.1, 4.6, 10.4, 0xd5dce3, x + k, y, 5, { ns: 1 }); }
  for (const k of [-1, 1]) { box(c, 1, 5, 3, 0xfff3b0, 26.3, k * 8, 10, { m: { emissive: 0xffe680 }, ns: 1 }); box(c, 1, 5, 3, 0xff3b30, -26.3, k * 8, 10, { m: { emissive: 0x991111 }, ns: 1 }); }
  box(c, 3, 22, 4, 0x2a2a2a, 27, 0, 7, { ns: 1 });                                                 // push bar
  c.userData.front = 27 * Z; c.userData.back = -27 * Z; c.userData.speed = 0.85; c.userData.kind = 'police'; c.userData.flash = [red, blue];
  return c;
}
function wheels(t, xs, ys, r = 10, chains) {
  for (const x of xs) for (const y of ys) { box(t, r, 4, r, 0x23252b, x, y, r / 2); box(t, 4, 4.4, 4, 0xc7ccd4, x, y, r / 2, { ns: 1 }); if (chains) for (const k of [-2.8, 0, 2.8]) box(t, 1.1, 4.6, r + 0.4, 0xd5dce3, x + k, y, r / 2, { ns: 1, m: { emissive: 0x333333 } }); }
}
let TAXI_TEX = null;
function taxiTex() {
  if (TAXI_TEX) return TAXI_TEX;
  const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d');
  x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 64, 32); x.fillStyle = '#1d1d26'; x.font = 'bold 22px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TAXI', 32, 17);
  return (TAXI_TEX = new THREE.CanvasTexture(c));
}
function taxiBits(c, snow) { // checker stripe and roof sign
  for (let i = -10; i <= 10; i++) for (const y of [-13.2, 13.2]) box(c, 2.4, 0.4, 2.4, (i & 1) ? 0x1d1d26 : 0xffffff, i * 2.4, y, 11.2, { ns: 1 });
  const sm = new THREE.MeshLambertMaterial({ color: 0xffd23f }), tm = new THREE.MeshLambertMaterial({ map: taxiTex(), emissive: 0x332200 });
  const sign = new THREE.Mesh(geo(9, 4, 4), [sm, sm, tm, tm, sm, sm]); sign.position.set(-4 * Z, 0, (snow ? 27.2 : 24.6) * Z); sign.castShadow = true; c.add(sign);
}
function BigBuggy() { // moon buggy with huge wheels
  const c = new THREE.Group(), col = [0xff9f1c, 0x3ccf6e, 0xef476f, 0xffffff][Math.floor(rand() * 4)];
  box(c, 40, 22, 4, 0xd9dee5, 0, 0, 20);
  box(c, 16, 22, 3, col, 12, 0, 23.5); box(c, 10, 22, 8, col, -12, 0, 25);
  for (const y of [-6, 6]) { box(c, 6, 5, 2, 0x3a3d44, -1, y, 23); box(c, 2, 5, 7, 0x3a3d44, -4, y, 26.5); }
  for (const x of [-14, 12]) for (const y of [-10, 10]) box(c, 1.6, 1.6, 12, 0xb8c0cc, x, y, 28);
  box(c, 28, 22, 1.4, 0xb8c0cc, -1, 0, 34);
  for (const x of [-15, 15]) for (const y of [-15, 15]) {
    box(c, 2, 2, 10, 0x8a93a3, x * 0.85, y * 0.6, 14);
    box(c, 18, 7, 18, 0x2a2a33, x, y, 9); box(c, 7, 7.4, 7, 0xffc81f, x, y, 9, { ns: 1 });
    for (const a of [0, 1, 2, 3]) { const tr = box(c, 3, 7.6, 3, 0x1d1d26, x + Math.cos(a * PI / 2) * 8.5, y, 9 + Math.sin(a * PI / 2) * 8.5, { ns: 1 }); tr.rotation.y = a * PI / 2; }
  }
  box(c, 1.2, 1.2, 14, 0xb8c0cc, -16, 8, 41); box(c, 5, 0.4, 3, 0xe63946, -13.5, 8, 46.5, { ns: 1 });
  for (const k of [-1, 1]) box(c, 1, 4, 3, 0xbff4ff, 20.3, k * 7, 21, { m: { emissive: 0x66ddff }, ns: 1 });
  c.userData.len = 52 * Z;
  return c;
}
function SpaceStation() { // moon base behind the starting line
  const s = new THREE.Group(), mats = [];
  for (const x of [-22, 22]) for (const y of [-16, 16]) { box(s, 3, 3, 14, 0x9aa3b1, x, y, 7); box(s, 7, 7, 1.4, 0x7f8899, x, y, 0.7); }
  box(s, 56, 40, 4, 0xc9d0da, 0, 0, 16);
  upright(cyl(14, 18, 16), 0xf2f2f2, 0, 0, 27, s); upright(cyl(14.4, 3, 16), 0x3a86ff, 0, 0, 24, s);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; const m = new THREE.MeshLambertMaterial({ color: 0xfff3b0, emissive: 0x806a00 }); box(s, 3, 3, 3, 0, Math.cos(a) * 14, Math.sin(a) * 14, 30, { mat: m, ns: 1 }); mats.push(m); }
  box(s, 20, 20, 5, 0xdfe4ea, 0, 0, 38.5); box(s, 14, 14, 7, 0x8ef0ff, 0, 0, 44.5, { ns: 1, m: { transparent: true, opacity: 0.6 } });
  for (const x of [-30, 30]) { const m = new THREE.Mesh(cyl(7, 22, 14), mat(0xf2f2f2)); m.rotation.z = PI / 2; m.position.set(x * Z, 0, 22 * Z); m.castShadow = true; s.add(m); const st = new THREE.Mesh(cyl(7.3, 3, 14), mat(0xe63946)); st.rotation.z = PI / 2; st.position.copy(m.position); s.add(st); }
  box(s, 120, 2, 2, 0x9aa3b1, 0, 14, 34);
  for (const x of [-56, -36, 36, 56]) { box(s, 18, 14, 1, 0x2b4fd8, x, 14, 34, { m: { emissive: 0x0a1a5a } }); for (const k of [-4.5, 0, 4.5]) box(s, 18.2, 0.5, 1.2, 0xdfe4ea, x, 14 + k, 34, { ns: 1 }); }
  const ring = new THREE.Group(); ring.position.z = 52 * Z; s.add(ring);
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; const b = box(ring, 9, 5, 4, i % 3 ? 0xf2f2f2 : 0x3a86ff, Math.cos(a) * 24, Math.sin(a) * 24, 0); b.rotation.z = a + PI / 2; }
  for (let i = 0; i < 4; i++) { const sp = box(ring, 24, 1.4, 1.4, 0x9aa3b1, Math.cos(i * PI / 2) * 12, Math.sin(i * PI / 2) * 12, 0); sp.rotation.z = i * PI / 2; }
  box(s, 2, 2, 22, 0x9aa3b1, 0, 0, 58);
  const blink = new THREE.MeshLambertMaterial({ color: 0xff3b3b, emissive: 0 }); box(s, 3, 3, 3, 0, 0, 0, 70, { mat: blink, ns: 1 });
  box(s, 2, 2, 14, 0x9aa3b1, 20, -12, 25); const dish = upright(cyl(7, 1.2, 16), 0xdfe4ea, 20, -12, 33, s); dish.rotation.x = 1.0;
  const rk = Rocket(); rk.position.set(-40 * Z, -14 * Z, 18 * Z); rk.scale.setScalar(1.2); s.add(rk);
  s.userData.update = dt => { ring.rotation.z += dt * 0.0005; blink.emissive.setHex(Math.floor(gt / 500) % 2 ? 0xff2020 : 0x220000); mats.forEach((m, i) => m.emissive.setHex((Math.floor(gt / 300) + i) % 3 ? 0x806a00 : 0x201a00)); rk.userData.flame.visible = false; };
  return s;
}
function SchoolBus(o = {}) { // yellow school bus (front points +x)
  const t = new THREE.Group(), Y = 0xffbf1a, BK = 0x1d1d26;
  box(t, 88, 20, 4, 0x3a3d44, 0, 0, 6);
  box(t, 72, 28, 26, Y, -6, 0, 21);                      // body
  box(t, 14, 26, 12, Y, 36, 0, 14);                      // short nose
  box(t, 1, 20, 4, 0x2a2c33, 43.4, 0, 12, { ns: 1 });    // grille
  box(t, 72.4, 28.4, 1.4, BK, -6, 0, 13); box(t, 72.4, 28.4, 1.4, BK, -6, 0, 17.5); // black rub rails
  for (let k = 0; k < 7; k++) box(t, 7, 28.6, 7, 0x2e4057, 22 - k * 10, 0, 26, { ns: 1 }); // window row
  box(t, 1, 24, 10, 0xbfe7ff, 29.6, 0, 26, { ns: 1 });  // windshield
  box(t, 74, 29, 2, o.snow ? 0xffffff : 0xffd24d, -6, 0, 35); // roof
  if (o.snow) box(t, 70, 26, 2.4, 0xffffff, -6, 0, 37);
  for (const y of [-9, 9]) for (const x of [27, -40]) box(t, 2.4, 3, 2.4, x > 0 ? 0xff9a1a : 0xff2a2a, x, y, 33.5, { m: { emissive: x > 0 ? 0xaa5500 : 0xaa0000 }, ns: 1 }); // warning lights
  const sign = box(t, 1, 6, 6, 0xd62828, 24, 15.5, 20, { m: { emissive: 0x440000 } }); // stop-sign arm
  box(t, 1.2, 3, 1.2, 0xffffff, 24, 15.8, 20, { ns: 1 });
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xfff3b0, 43.3, k * 9, 15, { m: { emissive: 0xffe680 }, ns: 1 });
  box(t, 1, 22, 3, BK, 44, 0, 7);                        // bumper
  wheels(t, [30, -28], [-12, 12], 10, o.chains);
  t.userData.len = 88 * Z; t.userData.kind = 'bus';
  return t;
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
  wheels(t, [34, -4, -30], [-12, 12]);
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xfff3b0, 44.3, k * 9, 10, { m: { emissive: 0xffe680 }, ns: 1 });
  t.userData.len = 92 * Z;
  return t;
}
function SnowPlow() {
  const t = new THREE.Group();
  box(t, 76, 20, 4, 0x3a3d44, 0, 0, 6);
  box(t, 22, 26, 20, 0xff8c1a, 22, 0, 16);
  box(t, 1, 22, 8, 0xbfe7ff, 33.2, 0, 20, { ns: 1 }); box(t, 12, 26.4, 7, 0x2e4057, 23, 0, 20, { ns: 1 });
  box(t, 8, 6, 3, 0xffb020, 22, 0, 27.5, { m: { emissive: 0xaa6600 } });
  box(t, 44, 28, 14, 0xf0b000, -16, 0, 15); box(t, 44.4, 28.4, 2, 0x1d1d26, -16, 0, 9.5); box(t, 40, 24, 3, 0xffffff, -16, 0, 23.4);
  const p = box(t, 5, 38, 14, 0xffd23f, 39, 0, 9); p.rotation.z = 0.35; box(t, 5.4, 38.4, 2, 0x1d1d26, 39, 0, 3.5).rotation.z = 0.35;
  wheels(t, [22, -8, -28], [-12, 12], 10, true);
  t.userData.len = 86 * Z;
  return t;
}
function OilTanker() {
  const t = new THREE.Group();
  const col = [0xef476f, 0x2b8ff0, 0xffa62b, 0x1d1d26][Math.floor(rand() * 4)];
  box(t, 92, 18, 4, 0x3a3d44, 0, 0, 6);
  box(t, 20, 26, 20, col, 34, 0, 16);
  box(t, 1, 22, 8, 0xbfe7ff, 44.2, 0, 20, { ns: 1 }); box(t, 10, 26.4, 7, 0x2e4057, 35, 0, 20, { ns: 1 });
  box(t, 3, 3, 10, 0x9aa5b1, 25, 9, 28);
  const tank = new THREE.Mesh(cyl(13, 62, 20), mat(0xdfe4ea)); tank.rotation.z = PI / 2; tank.position.set(-10 * Z, 0, 21 * Z); tank.castShadow = true; t.add(tank);
  for (const x of [-34, 14]) { const b = new THREE.Mesh(cyl(13.4, 2, 20), mat(0xb8c0cc)); b.rotation.z = PI / 2; b.position.set(x * Z, 0, 21 * Z); t.add(b); }
  const s = new THREE.Mesh(cyl(13.3, 10, 20), mat(0xe63946)); s.rotation.z = PI / 2; s.position.set(-10 * Z, 0, 21 * Z); t.add(s);
  box(t, 8, 6, 2, 0x9aa5b1, -10, 0, 34.5);
  wheels(t, [34, -4, -30], [-12, 12]);
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xfff3b0, 44.3, k * 9, 10, { m: { emissive: 0xffe680 }, ns: 1 });
  t.userData.len = 92 * Z;
  return t;
}
function MoonBuggy() {
  const c = new THREE.Group();
  const col = [0xffc233, 0xef476f, 0x3a86ff, 0x3ccf6e][Math.floor(rand() * 4)];
  box(c, 38, 22, 3, 0xd9dee5, 0, 0, 10);
  box(c, 14, 20, 2, col, 10, 0, 12); box(c, 10, 20, 6, col, -12, 0, 14);
  for (const y of [-6, 6]) { box(c, 6, 5, 2, 0x3a3d44, -1, y, 12.5); box(c, 2, 5, 7, 0x3a3d44, -4, y, 16); }
  for (const x of [-10, 10]) for (const y of [-10, 10]) box(c, 1.6, 1.6, 12, 0xb8c0cc, x, y, 17);
  box(c, 22, 22, 1.4, 0xb8c0cc, 0, 0, 23.5);
  box(c, 1.2, 1.2, 12, 0xb8c0cc, -14, 6, 30); upright(cyl(4, 1, 12), 0xeeeeee, -14, 6, 36.5, c);
  for (const x of [-14, 14]) for (const y of [-13, 13]) { box(c, 11, 5, 11, 0x3a3a44, x, y, 5.5); box(c, 5, 5.4, 5, 0xffc81f, x, y, 5.5, { ns: 1 }); }
  for (const k of [-1, 1]) box(c, 1, 4, 3, 0xbff4ff, 19.3, k * 7, 11, { m: { emissive: 0x66ddff }, ns: 1 });
  c.userData.len = 40 * Z;
  return c;
}
function Rover() {
  const t = new THREE.Group();
  box(t, 64, 26, 16, 0xf2f2f2, 0, 0, 16); box(t, 64.4, 26.4, 4, 0xffc233, 0, 0, 11);
  box(t, 16, 22, 10, 0x8ef0ff, 24, 0, 28, { m: { transparent: true, opacity: 0.75 } });
  const sp = box(t, 30, 34, 1.4, 0x2b4fd8, -12, 0, 26); sp.rotation.x = 0.12; box(t, 2, 2, 4, 0x9aa5b1, -12, 0, 24.5);
  for (const x of [-24, 0, 24]) for (const y of [-15, 15]) { box(t, 12, 5, 12, 0x3a3a44, x, y, 6); box(t, 5, 5.4, 5, 0xffc81f, x, y, 6, { ns: 1 }); }
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xbff4ff, 32.3, k * 9, 16, { m: { emissive: 0x66ddff }, ns: 1 });
  t.userData.len = 64 * Z;
  return t;
}
function XmasTrain() { // Winter: an old black steam engine pulling glowing Christmas-night coaches
  const t = new THREE.Group(), BL = 0x1b1d22, RD = 0xc0202c, GD = 0xe0aa2a, SN = 0xffffff;
  const cylX = (r, h, c, x, z, o) => { const m = new THREE.Mesh(cyl(r, h, 18), mat(c, o)); m.rotation.z = PI / 2; m.position.set(x * Z, 0, z * Z); m.castShadow = true; t.add(m); return m; };
  box(t, 56, 24, 4, 0x2d2f36, 2, 0, 6);
  cylX(10, 34, BL, 8, 19);                                  // boiler
  for (const x of [-4, 6, 16]) cylX(10.5, 1.4, GD, x, 19);   // brass bands
  cylX(10.6, 4, 0x2a2c33, 26, 19);                           // smoke box door
  box(t, 2, 6, 6, 0xfff3b0, 28.5, 0, 22, { m: { emissive: 0xffe680 }, ns: 1 }); // headlamp
  box(t, 3, 8, 3, GD, 27.5, 0, 26.5);
  box(t, 6, 6, 8, BL, 19, 0, 32); box(t, 10, 10, 3, BL, 19, 0, 37.5); // smokestack
  box(t, 7, 7, 5, GD, 6, 0, 31); box(t, 3, 3, 3, GD, 12, 0, 31);       // steam dome + bell
  const cc = box(t, 8, 24, 8, RD, 29, 0, 8); cc.rotation.y = -0.45;  // cow catcher
  box(t, 16, 26, 22, BL, -16, 0, 20);                                // cab
  box(t, 16.4, 20, 7, 0xffc44d, -16, 0, 24, { m: { emissive: 0xc77a10 }, ns: 1 });
  box(t, 20, 30, 3, 0x2a2c33, -16, 0, 32.5); box(t, 20, 28, 2.4, SN, -16, 0, 35);
  box(t, 6, 22, 2, RD, -16, 0, 12.5);
  for (const x of [-2, 9, 20]) for (const y of [-12.5, 12.5]) { const w = new THREE.Mesh(cyl(6.5, 2.6, 16), mat(RD)); w.position.set(x * Z, y * Z, 7.5 * Z); t.add(w); box(t, 2, 3, 2, GD, x, y * 1.06, 7.5, { ns: 1 }); }
  box(t, 26, 1.2, 1.6, 0x9aa0a8, 9, 13.8, 7.5, { ns: 1 }); box(t, 26, 1.2, 1.6, 0x9aa0a8, 9, -13.8, 7.5, { ns: 1 });
  box(t, 4, 4, 3, 0x2d2f36, -26, 0, 8);
  box(t, 18, 24, 16, BL, -36, 0, 16); box(t, 16, 22, 3, 0x26262a, -36, 0, 25); box(t, 14, 18, 2, SN, -36, 0, 27); // tender with coal + snow
  box(t, 18.4, 24.4, 2, GD, -36, 0, 12);
  for (const x of [-42, -30]) for (const y of [-13, 13]) box(t, 7, 3, 7, 0x1b1c20, x, y, 5);
  t.userData.smoke = 19;
  let cx = -46 - 4;
  const n = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const mid = cx - 20;
    box(t, 4, 4, 3, 0x2d2f36, cx + 1, 0, 8);
    box(t, 40, 26, 4, 0x2d2f36, mid, 0, 6);
    box(t, 38, 26, 20, 0x6a1b24, mid, 0, 18);
    box(t, 38.4, 26.4, 1.8, GD, mid, 0, 11.5); box(t, 38.4, 26.4, 1, GD, mid, 0, 26.5);
    box(t, 40, 28, 3, 0x2a2c33, mid, 0, 29.5); box(t, 38, 24, 2.2, SN, mid, 0, 32);
    for (const k of [-14, -5, 4, 13]) box(t, 6, 26.6, 7, 0xffc44d, mid + k, 0, 20.5, { m: { emissive: 0xd98a18 }, ns: 1 });
    for (const e of [-19.5, 19.5]) box(t, 1, 10, 14, 0x3a1016, mid + e, 0, 18, { ns: 1 });
    for (const x of [-13, 13]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, mid + x, y, 5);
    cx -= 44;
  }
  t.userData.front = 31 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 1.15;
  return t;
}
function Train(o = {}) {
  const t = new THREE.Group();
  let [a, b] = [[0xe63946, 0xffd23f], [0x2b6fe0, 0xffffff], [0x1b9e5a, 0xffd23f], [0x5b3cc4, 0xff9f1c]][Math.floor(rand() * 4)];
  if (o.arctic) [a, b] = [[0x2b6fe0, 0xffffff], [0xd62828, 0xffffff], [0x1b3a6b, 0x8ef0ff]][Math.floor(rand() * 3)];
  if (o.freight) [a, b] = [[0xff8c1a, 0x1d1d26], [0xffc233, 0x1d1d26], [0x2b6fe0, 0xffc233]][Math.floor(rand() * 3)];
  // locomotive (front points +x)
  box(t, 48, 26, 4, 0x2d2f36, 0, 0, 6);
  box(t, 34, 24, 18, a, 6, 0, 17);
  box(t, 34.4, 24.4, 3, b, 6, 0, 13);
  box(t, 16, 28, 26, a, -14, 0, 21);
  box(t, 16.4, 22, 7, 0x2e4057, -14, 0, 26, { ns: 1 });
  box(t, 18, 30, 3, 0x2d2f36, -14, 0, 35.5);
  if (!o.freight) { box(t, 6, 6, 10, 0x2d2f36, 16, 0, 30); box(t, 8, 8, 2, 0x2d2f36, 16, 0, 35.5); }
  else { box(t, 30, 20, 6, a, 6, 0, 29); box(t, 4, 4, 3, 0x2d2f36, 0, 0, 33.5); }
  box(t, 4, 22, 8, b, 25, 0, 10);
  if (o.arctic) { const p = box(t, 6, 30, 10, 0xc0c8d0, 28, 0, 7); p.rotation.y = -0.3; box(t, 18, 30, 2.4, 0xffffff, -14, 0, 38.2); box(t, 20, 20, 2, 0xffffff, 6, 0, 27); }
  box(t, 1, 6, 6, 0xfff3b0, 23.3, 0, 22, { m: { emissive: 0xffe680 }, ns: 1 });
  for (const x of [-16, -5, 6, 17]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, x, y, 5);
  const n = o.freight ? 6 + Math.floor(rand() * 2) : 3 + Math.floor(rand() * 2);
  const colors = o.freight ? [0x8b3a2a, 0xb5651d, 0x6b4a3a, 0xc9a227, 0x3a6b4a, 0x9a3a2a] : o.arctic ? [0xffffff, 0xd6ecff, a] : [0xffffff, 0xf4e3c1, a, 0xd9e2ec];
  let cx = -24 - 4;
  for (let i = 0; i < n; i++) {
    const c = colors[Math.floor(rand() * colors.length)], mid = cx - 20;
    box(t, 4, 4, 3, 0x2d2f36, cx + 1, 0, 8);
    box(t, 40, 26, 4, 0x2d2f36, mid, 0, 6);
    if (o.freight && rand() < 0.25) { // tank car
      const tk = new THREE.Mesh(cyl(11, 36, 16), mat(0x1d1d26)); tk.rotation.z = PI / 2; tk.position.set(mid * Z, 0, 18 * Z); tk.castShadow = true; t.add(tk);
    } else if (o.freight) { // box car
      box(t, 38, 26, 22, c, mid, 0, 19); box(t, 12, 26.4, 16, 0x2a2a2a, mid, 0, 17, { ns: 1 }); box(t, 13, 26.6, 1.2, 0x8a8a8a, mid, 0, 25.5, { ns: 1 }); box(t, 40, 28, 2, 0x4a4a4a, mid, 0, 31);
    } else {
      box(t, 38, 26, 20, c, mid, 0, 18);
      box(t, 40, 28, 3, o.arctic ? 0xffffff : 0x6b7280, mid, 0, 29.5);
      box(t, 38.4, 26.4, 2.5, b === 0xffffff ? a : b, mid, 0, 11);
      for (const k of [-12, 0, 12]) box(t, 8, 26.6, 7, 0x2e4057, mid + k, 0, 20.5, { ns: 1 });
      if (o.arctic) for (const k of [-15, -5, 5, 15]) box(t, 1.4, 28.4, 3, 0xd6f4ff, mid + k, 0, 26.6, { ns: 1 });
    }
    for (const x of [-13, 13]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, mid + x, y, 5);
    cx -= 44;
  }
  t.userData.front = 27 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 1.15;
  return t;
}
function Shuttle() {
  const t = new THREE.Group();
  box(t, 70, 18, 16, 0xf5f5f5, 0, 0, 16);
  box(t, 14, 14, 12, 0xf5f5f5, 40, 0, 15); box(t, 8, 10, 8, 0x2a2a2a, 50, 0, 14);
  box(t, 12, 14.4, 4, 0x1d1d26, 36, 0, 22, { ns: 1 });
  box(t, 70.4, 18.4, 4, 0x2a2a2a, 0, 0, 9, { ns: 1 });
  for (const k of [-1, 1]) { const w = box(t, 34, 26, 2.4, 0xe9e9e9, -14, k * 18, 12); w.rotation.z = -k * 0.25; box(t, 10, 6, 2.6, 0x2a2a2a, -26, k * 24, 12.2, { ns: 1 }); }
  box(t, 18, 2.4, 18, 0xe9e9e9, -28, 0, 32); box(t, 6, 2.6, 6, 0xe63946, -32, 0, 34, { ns: 1 });
  for (const [y, z] of [[-5, 18], [5, 18], [0, 11]]) { const e = new THREE.Mesh(cyl(3.4, 6, 12), mat(0x5a5f6e)); e.rotation.z = PI / 2; e.position.set(-37 * Z, y * Z, z * Z); t.add(e); const f = new THREE.Mesh(cone(3, 14, 10), mat(0xffa21f, { emissive: 0xff6a00 })); f.rotation.z = PI / 2; f.position.set(-47 * Z, y * Z, z * Z); t.add(f); }
  box(t, 6, 0.4, 3, 0x3a86ff, 10, 9.2, 18, { ns: 1 }); box(t, 6, 0.4, 3, 0xe63946, 18, 9.2, 18, { ns: 1 });
  t.userData.front = 54 * Z; t.userData.back = -56 * Z; t.userData.speed = 1.7;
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
function IceChunk() {
  const p = new THREE.Group();
  const a = box(p, 32, 26, 3, 0xdff3ff, 0, 0, 0.6, { rs: 1 }); a.rotation.z = rand() * 0.4;
  const b = box(p, 22, 18, 2.4, 0xffffff, rand() * 4 - 2, rand() * 4 - 2, 2.6, { rs: 1 }); b.rotation.z = rand();
  box(p, 8, 0.6, 0.4, 0x9fd3ef, 4, -4, 3.9, { ns: 1 }).rotation.z = 0.6;
  if (rand() < 0.3) { box(p, 4, 4, 4, 0xffffff, -8, 4, 5); }
  p.userData.phase = rand() * 6;
  return p;
}
function Log() {
  const p = new THREE.Group();
  box(p, 34, 11, 8, 0x8b5a2b, 0, 0, 2.5, { rs: 1 }); box(p, 34.4, 3, 8.4, 0x7a4a22, 0, -2, 2.5, { ns: 1 });
  for (const k of [-1, 1]) box(p, 1, 9, 6, 0xd9a86a, k * 17.2, 0, 2.5, { ns: 1 });
  box(p, 3, 3, 5, 0x6b4423, 8, 4, 7); box(p, 4, 2, 1, 0x4caf50, 8, 5, 10, { ns: 1 });
  p.userData.phase = rand() * 6;
  return p;
}
function Crater() {
  const c = new THREE.Group();
  upright(cyl(15, 0.6, 16), 0x34344a, 0, 0, 0.3, c, { ns: 1 });
  upright(cyl(10, 0.8, 14), 0x1d1d2a, 0, 0, 0.4, c, { ns: 1 });
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, m = box(c, 7, 3, 2.6, 0x9a9aae, Math.cos(a) * 15, Math.sin(a) * 15, 1.3); m.rotation.z = a + PI / 2; }
  return c;
}
function Rocket() {
  const r = new THREE.Group();
  upright(cyl(4.5, 22, 14), 0xf5f5f5, 0, 0, 13, r);
  upright(cone(4.6, 9, 14), 0xe63946, 0, 0, 28.5, r);
  upright(cyl(1.8, 0.6, 12), 0x3a86ff, 0, -4.3, 18, r, { m: { emissive: 0x113388 } }).rotation.x = 0;
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2, f = box(r, 1.2, 6, 8, 0xe63946, Math.cos(a) * 5.5, Math.sin(a) * 5.5, 5); f.rotation.z = a + PI / 2; }
  const fl = upright(cone(4, 14, 10), 0xffa21f, 0, 0, -5, r, { m: { emissive: 0xff6a00 }, ns: 1 }); fl.rotation.x = -PI / 2; r.userData.flame = fl;
  return r;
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
function Ufo() { // stacked blocky saucers with a glass dome, a little pilot and a tractor beam
  const e = new THREE.Group();
  const disc = (w, h, c, z, o) => { box(e, w, w * 0.42, h, c, 0, 0, z, o); box(e, w * 0.42, w, h, c, 0, 0, z, o); const b = box(e, w * 0.74, w * 0.74, h, c, 0, 0, z, o); b.rotation.z = PI / 4; };
  disc(26, 3, 0x7f8899, -7);
  disc(52, 3, 0xb8c0cc, -3.5);
  disc(60, 2.4, 0x8a93a3, -1);
  disc(46, 3, 0xd0d6de, 1.6);
  disc(30, 3, 0xb8c0cc, 4.6);
  const lights = [];
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, m = new THREE.MeshLambertMaterial({ color: [0xff5d7a, 0xffd23f, 0x3ccf6e, 0x5ad7ff][i % 4], emissive: 0 }); box(e, 3, 3, 2.4, 0, Math.cos(a) * 27, Math.sin(a) * 27, -1, { mat: m, ns: 1 }); lights.push(m); }
  box(e, 14, 14, 9, 0x8ef0ff, 0, 0, 10.5, { ns: 1, m: { transparent: true, opacity: 0.55 } }); box(e, 9, 9, 3, 0x8ef0ff, 0, 0, 16.5, { ns: 1, m: { transparent: true, opacity: 0.55 } });
  box(e, 5, 5, 6, 0x7ed957, 0, 0, 9); for (const k of [-1, 1]) box(e, 1.6, 0.5, 2, 0x111111, k * 1.2, 2.6, 10.5, { ns: 1 });
  box(e, 1, 1, 5, 0x9aa3b1, 0, 0, 20.5); box(e, 2.4, 2.4, 2.4, 0xff3b3b, 0, 0, 24, { m: { emissive: 0xaa1111 } });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(7 * Z, 20 * Z, 130 * Z, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6a0, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.x = PI / 2; beam.position.z = -72 * Z; beam.visible = false; e.add(beam);
  e.userData = { ufo: true, w: [], lights, beam };
  e.scale.setScalar(1.15);
  e.visible = false;
  return e;
}

function PalmTree(kind) {
  const t = new THREE.Group();
  if (kind === 2) { // big fern
    for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.rotation.z = i / 7 * PI * 2; t.add(g); const l = box(g, 16, 5, 1.6, i % 2 ? 0x2e9a3a : 0x3fb34a, 8, 0, 5); l.rotation.y = -0.45; }
    box(t, 6, 6, 4, 0x2a7a30, 0, 0, 2);
    return t;
  }
  const n = kind === 1 ? 6 : 4; let x = 0;
  for (let i = 0; i < n; i++) { box(t, 6 - i * 0.3, 6 - i * 0.3, 7, i % 2 ? 0x8b6a45 : 0x7a5a38, x, 0, 3.5 + i * 7); x += 0.9; }
  const top = n * 7, crown = new THREE.Group(); crown.position.set(x * Z, 0, top * Z); t.add(crown);
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.rotation.z = i / 7 * PI * 2 + 0.3; crown.add(g); const l = box(g, 22, 6, 1.6, i % 2 ? 0x2f9e3c : 0x45b850, 10, 0, 0); l.rotation.y = 0.38; box(g, 8, 4, 1.6, 0x2a8a34, 21, 0, -4.4).rotation.y = 0.8; }
  for (const [a, b] of [[-2.2, -2], [2.2, -1.4], [0, 2.4]]) box(crown, 4, 4, 4, 0x6b4423, a, b, -3);
  box(crown, 5, 5, 3, 0x3a8a3a, 0, 0, 1);
  t.rotation.z = rand() * PI * 2;
  return t;
}
function MossRock() { const r = Rock(); box(r, 13, 10, 2.4, 0x4caf50, 0, 0, 8.7); box(r, 7, 6, 1.6, 0x66c060, 2, 1, 13.2); return r; }
function Jeep() {
  const c = new THREE.Group();
  const col = [0x6b8e3a, 0xc9a96e, 0xd9822b, 0x3a6b8e][Math.floor(rand() * 4)];
  box(c, 44, 24, 9, col, 0, 0, 11);
  box(c, 46, 25, 2, 0x3a3d44, 0, 0, 6.5);
  box(c, 14, 24.4, 3, col, 15, 0, 16.5);
  box(c, 1.6, 22, 8, 0x3a3d44, 7, 0, 20); box(c, 1, 20, 6, 0xbfe7ff, 7.8, 0, 20, { ns: 1, m: { transparent: true, opacity: 0.6 } });
  for (const y of [-6, 6]) { box(c, 7, 7, 2, 0x5a3a22, -2, y, 16.4); box(c, 2, 7, 7, 0x5a3a22, -5.5, y, 19.5); box(c, 7, 7, 2, 0x5a3a22, -14, y, 16.4); }
  for (const y of [-11, 11]) box(c, 1.6, 1.6, 12, 0x2a2a2a, -9, y, 22); box(c, 1.6, 23.6, 1.6, 0x2a2a2a, -9, 0, 28);
  const sp = new THREE.Mesh(cyl(5.5, 3, 14), mat(0x23252b)); sp.position.set(-24 * Z, 0, 14 * Z); sp.rotation.z = PI / 2; c.add(sp);
  wheels(c, [14, -14], [-12, 12], 11);
  for (const k of [-1, 1]) box(c, 1, 4, 4, 0xfff3b0, 22.3, k * 8, 13, { m: { emissive: 0xffe680 }, ns: 1 });
  c.userData.len = 50 * Z;
  return c;
}
function Truck4x4() {
  const t = new THREE.Group();
  const col = [0xe63946, 0x2b8ff0, 0xffa62b, 0x1d1d26, 0x3ccf6e][Math.floor(rand() * 5)];
  box(t, 58, 22, 4, 0x2d2f36, 0, 0, 10);
  box(t, 22, 26, 10, col, 16, 0, 17); box(t, 18, 26, 12, col, 0, 0, 22); box(t, 18.4, 22, 6, 0x2e4057, 0, 0, 24, { ns: 1 });
  box(t, 24, 26, 8, col, -18, 0, 16); box(t, 22, 22, 1, 0x2d2f36, -18, 0, 20.4, { ns: 1 });
  box(t, 2, 24, 2, 0x2a2a2a, -6, 0, 31); for (const y of [-11, 11]) box(t, 2, 2, 8, 0x2a2a2a, -6, y, 27);
  for (const y of [-6, -2, 2, 6]) box(t, 2, 2.4, 2.4, 0xfff3b0, -6, y, 33, { m: { emissive: 0xffe680 }, ns: 1 });
  box(t, 2, 2, 14, 0x2a2a2a, 20, 12, 22);
  box(t, 3, 26, 4, 0x2a2a2a, 28, 0, 11);
  wheels(t, [17, -18], [-14, 14], 14);
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xfff3b0, 27.3, k * 9, 17, { m: { emissive: 0xffe680 }, ns: 1 });
  t.userData.len = 62 * Z;
  return t;
}
function JungleTrain() {
  const t = new THREE.Group(), brass = 0xd4a017;
  box(t, 46, 24, 4, 0x2d2f36, 0, 0, 6);
  const boiler = new THREE.Mesh(cyl(10, 30, 16), mat(0x1f4a2e)); boiler.rotation.z = PI / 2; boiler.position.set(6 * Z, 0, 17 * Z); boiler.castShadow = true; t.add(boiler);
  for (const x of [-4, 6, 16]) { const b = new THREE.Mesh(cyl(10.4, 1.6, 16), mat(brass)); b.rotation.z = PI / 2; b.position.set(x * Z, 0, 17 * Z); t.add(b); }
  box(t, 4, 4, 8, 0x1d1d26, 14, 0, 30); box(t, 9, 9, 5, 0x1d1d26, 14, 0, 36.5); box(t, 6, 6, 4, brass, 4, 0, 29);
  box(t, 16, 26, 24, 0x7a4a22, -16, 0, 20); box(t, 16.4, 20, 7, 0x2e4057, -16, 0, 24, { ns: 1 }); box(t, 20, 30, 3, 0x5a3a22, -16, 0, 33.5);
  const cc = box(t, 6, 22, 8, 0xc0392b, 24, 0, 7); cc.rotation.y = -0.4;
  box(t, 1, 6, 6, 0xfff3b0, 21.3, 0, 22, { m: { emissive: 0xffe680 }, ns: 1 });
  for (const x of [-16, -4, 8, 18]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, x, y, 5);
  const n = 4 + Math.floor(rand() * 2); let cx = -28;
  for (let i = 0; i < n; i++) {
    const mid = cx - 20;
    box(t, 4, 4, 3, 0x2d2f36, cx + 1, 0, 8);
    box(t, 40, 26, 4, 0x6b4a2a, mid, 0, 8);
    for (const y of [-13, 13]) for (const x of [-16, 16]) box(t, 2, 2, 14, 0x4a3020, mid + x, y, 16);
    for (const [y, z] of [[-7, 14], [0, 14], [7, 14], [-3.5, 20.5], [3.5, 20.5]]) { const lg = new THREE.Mesh(cyl(3.6, 38, 10), mat(0x8b5a2b)); lg.rotation.z = PI / 2; lg.position.set(mid * Z, y * Z, z * Z); lg.castShadow = true; t.add(lg); const e = new THREE.Mesh(cyl(3.7, 38.4, 10), mat(0xd9a86a)); e.rotation.z = PI / 2; e.position.copy(lg.position); e.scale.set(0.7, 1, 0.7); t.add(e); }
    for (const x of [-13, 13]) for (const y of [-13, 13]) box(t, 8, 3, 8, 0x1b1c20, mid + x, y, 5);
    cx -= 44;
  }
  t.userData.front = 27 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 1.0;
  return t;
}
function Canoe() {
  const p = new THREE.Group(), col = [0xb5651d, 0xc0392b, 0x2b8ff0, 0x3ccf6e][Math.floor(rand() * 4)];
  box(p, 30, 11, 4, col, 0, 0, 1.5, { rs: 1 });
  for (const k of [-1, 1]) { const e = box(p, 8, 8, 4, col, k * 15.5, 0, 1.5); e.rotation.z = PI / 4; box(p, 2, 2, 4, col, k * 20, 0, 3); }
  box(p, 28, 8, 1, 0x5a3a22, 0, 0, 3.2, { ns: 1, rs: 1 });
  box(p, 30.4, 11.4, 1, 0xf3e7cf, 0, 0, 3.6, { ns: 1 }); box(p, 26, 8, 1.2, 0x6b4423, 0, 0, 3.7, { ns: 1, rs: 1 });
  for (const x of [-8, 8]) box(p, 2, 10, 1, 0x8b5a2b, x, 0, 4.2, { ns: 1 });
  const pd = box(p, 18, 1.4, 1, 0xd9a86a, 4, 3, 4.6, { ns: 1 }); pd.rotation.z = 0.5; box(p, 4, 3, 1, 0xd9a86a, 12, 6.8, 4.6, { ns: 1 }).rotation.z = 0.5;
  p.userData.phase = rand() * 6; p.userData.ride = 2;
  return p;
}
function Volcano() {
  const v = new THREE.Group();
  const cols = [0x3f8a46, 0x4f7a42, 0x5e4e48, 0x584844, 0x524240, 0x4c3c3a, 0x463634, 0x403030];
  for (let i = 0; i < 8; i++) { const sz = 106 - i * 10.5; box(v, sz, sz, 12, cols[i], 0, 0, 6 + i * 12); const d = box(v, sz * 0.72, sz * 0.72, 12, cols[i], 0, 0, 6 + i * 12); d.rotation.z = PI / 4; }
  box(v, 26, 26, 1.5, 0xff5a1f, 0, 0, 96.4, { m: { emissive: 0xff3300 }, ns: 1 });
  for (const [x, y, z, h] of [[-12, -17.3, 84, 18], [8, -17.3, 80, 26], [-20, -26, 60, 16], [24, -33.2, 46, 20], [-4, -42.2, 30, 22]]) box(v, 4, 1, h, 0xff7a1f, x, y, z, { m: { emissive: 0xff4400 }, ns: 1 });
  for (let i = 0; i < 6; i++) { const s = box(v, 10, 10, 10, 0x9a9aa6, 0, 0, 100, { ns: 1, mat: new THREE.MeshLambertMaterial({ color: 0x9a9aa6, transparent: true, opacity: 0.75, depthWrite: false }) }); s.userData.ph = i / 6; v.userData.smoke = (v.userData.smoke || []).concat(s); }
  v.userData.bombs = [];
  return v;
}

/* rain (rainforest) */
function makeRain() {
  const n = R1 ? 140 : 360, pos = new Float32Array(n * 6);
  for (let i = 0; i < n * 6; i += 6) { const x = rand() * 1700 - 850, y = rand() * 2000 - 800, z = rand() * 700; pos.set([x, y, z, x + 3, y + 3, z + 26], i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const r = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfe2ff, transparent: true, opacity: 0.55 }));
  r.userData.rain = true; r.frustumCulled = false; return r;
}

/* the rainforest volcano stands behind the starting line, ringed by a magma river */
const VOL = { v: null, next: 0 };
function updateVolcano(dt) {
  const v = VOL.v; if (!v) return;
  for (const s of v.userData.smoke) { const k = (s.userData.ph + gt * 0.00012) % 1; s.position.set((Math.sin(k * 6 + s.userData.ph * 9) * 8 - k * 30) * Z, k * 10 * Z, (100 + k * 90) * Z); s.scale.setScalar(0.6 + k * 2.2); s.material.opacity = 0.75 * (1 - k); }
  if (gt > VOL.next) { VOL.next = gt + 5000 + rand() * 6000; for (let i = 0; i < 10; i++) { const b = box(v, 4, 4, 4, rand() < 0.5 ? 0xff7a1f : 0xffc233, 0, 0, 98, { m: { emissive: 0xff4400 }, ns: 1 }); v.userData.bombs.push({ m: b, vx: (rand() - 0.5) * 0.25, vy: (rand() - 0.5) * 0.25, vz: 0.35 + rand() * 0.25 }); } }
  for (let i = v.userData.bombs.length - 1; i >= 0; i--) { const b = v.userData.bombs[i]; b.vz -= 0.0009 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.m.position.z < 40 * Z) { v.remove(b.m); v.userData.bombs.splice(i, 1); } }
}

/* magma texture */
let LAVA = null;
function lavaCanvas() {
  if (LAVA) return LAVA;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#ff8a1f'); g.addColorStop(0.5, '#ff4a12'); g.addColorStop(1, '#d92a0a'); x.fillStyle = g; x.fillRect(0, 0, 256, 64);
  x.lineCap = 'round';
  for (const [col, n, lw] of [['rgba(120,20,0,.55)', 16, 5], ['rgba(255,220,90,.85)', 18, 2.5], ['rgba(255,255,200,.9)', 6, 1.5]]) {
    x.strokeStyle = col; x.lineWidth = lw;
    for (let i = 0; i < n; i++) { const px = rand() * 256, py = 6 + rand() * 52, w = 14 + rand() * 30; for (const o of [0, -256, 256]) { x.beginPath(); x.moveTo(px + o, py); x.bezierCurveTo(px + o + w / 3, py - 5, px + o + w * 2 / 3, py + 5, px + o + w, py); x.stroke(); } }
  }
  return (LAVA = c);
}
let PLASMA = null;
function plasmaCanvas() { // space: glowing energy barrier in front of the station
  if (PLASMA) return PLASMA;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#6af2ff'); g.addColorStop(0.5, '#3a6bff'); g.addColorStop(1, '#6a2bd9'); x.fillStyle = g; x.fillRect(0, 0, 256, 64);
  x.lineCap = 'round';
  for (const [col, n, lw] of [['rgba(20,10,80,.5)', 14, 5], ['rgba(200,255,255,.85)', 18, 2.5], ['rgba(255,255,255,.95)', 7, 1.5]]) {
    x.strokeStyle = col; x.lineWidth = lw;
    for (let i = 0; i < n; i++) { const px = rand() * 256, py = 6 + rand() * 52, w = 14 + rand() * 30; for (const o of [0, -256, 256]) { x.beginPath(); x.moveTo(px + o, py); x.lineTo(px + o + w / 3, py - 6); x.lineTo(px + o + w * 2 / 3, py + 6); x.lineTo(px + o + w, py); x.stroke(); } }
  }
  return (PLASMA = c);
}
/* water texture, one per world */
const WATER = {};
function waterCanvas(cols) {
  const key = cols.join(); if (WATER[key]) return WATER[key];
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(1, cols[2]);
  x.fillStyle = g; x.fillRect(0, 0, 256, 64);
  const streak = (col, n, lw) => {
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = rand() * 256, py = 6 + rand() * 52, w = 12 + rand() * 26;
      for (const o of [0, -256, 256]) { x.beginPath(); x.moveTo(px + o, py); x.quadraticCurveTo(px + o + w / 2, py - 3, px + o + w, py); x.stroke(); }
    }
  };
  streak('rgba(20,90,160,.28)', 12, 3); streak('rgba(255,255,255,.55)', 14, 2); streak('rgba(255,255,255,.9)', 5, 1.5);
  return (WATER[key] = c);
}

/* ================= worlds ================= */
// Rename worlds in config.js. Prices are the last number on each line.
/* ================= Cannery world: models ================= */
const CAN_COLS = [0xe63946, 0x2b8ff0, 0x3ccf6e, 0xffc233, 0xff7a1f, 0x8e5cf7];
function canMesh(r, h, col) { // a food can: silver ends and a colored label
  const g = new THREE.Group();
  upright(cyl(r, h, 12), 0xc9ced6, 0, 0, h / 2, g);
  upright(cyl(r + 0.15, h * 0.62, 12), col, 0, 0, h / 2, g, { ns: 1 });
  return g;
}
function Crate(k) { // k 0: cardboard boxes, 1: wooden crate, 2: shrink-wrapped pallet of cans, 3: drums
  const c = new THREE.Group();
  if (k === 3) { for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { upright(cyl(7.5, 22, 14), [0x2b6fe0, 0x2b6fe0, 0xe63946, 0x3a3d44][(x + y + 32) % 4], x, y, 11, c); upright(cyl(7.7, 1.2, 14), 0x1d1d26, x, y, 15, c, { ns: 1 }); } return c; }
  box(c, 36, 36, 4, 0xb07a44, 0, 0, 2); box(c, 36, 6, 2, 0x8a5a2e, 0, -14, 1, { ns: 1 }); box(c, 36, 6, 2, 0x8a5a2e, 0, 14, 1, { ns: 1 });
  if (k === 0) {
    box(c, 34, 34, 14, 0xc99a62, 0, 0, 11); box(c, 34.4, 4, 14.2, 0xe8d3a8, 0, 0, 11, { ns: 1 });
    box(c, 26, 26, 12, 0xd2a66e, 2, -1, 24); box(c, 4, 26.4, 12.2, 0xe8d3a8, 2, -1, 24, { ns: 1 });
  } else if (k === 1) {
    box(c, 34, 34, 26, 0xc8934e, 0, 0, 17);
    for (const z of [8, 17, 26]) box(c, 34.6, 34.6, 2.4, 0x9a6a32, 0, 0, z, { ns: 1 });
    box(c, 34.8, 34.8, 1, 0x7a5228, 0, 0, 30.2, { ns: 1 });
  } else {
    for (const x of [-11, 0, 11]) for (const y of [-11, 0, 11]) for (const z of [4, 14]) { const m = canMesh(4.8, 9.4, CAN_COLS[(x + y * 3 + z) & 3 ? Math.abs(x + y + z) % 6 : 0]); m.position.set(x * Z, y * Z, z * Z); c.add(m); }
    box(c, 35, 35, 20, 0xdff3ff, 0, 0, 14, { ns: 1, m: { transparent: true, opacity: 0.28 } });
  }
  return c;
}
function WallCrate() { // stacked boxes for maze walls (kept low so you can see over them)
  const c = new THREE.Group(), k = rand();
  box(c, 40, 40, 4, 0x8a5a2e, 0, 0, 2);
  const cols = [0xc99a62, 0xb98a54, 0xd2a66e];
  box(c, 39, 39, 14, cols[Math.floor(rand() * 3)], 0, 0, 11); box(c, 39.4, 5, 14.2, 0xe8d3a8, 0, 0, 11, { ns: 1 });
  if (k < 0.3) box(c, 20, 20, 6, cols[Math.floor(rand() * 3)], (rand() - 0.5) * 10, (rand() - 0.5) * 10, 21);
  if (rand() < 0.4) box(c, 10, 0.6, 6, 0xffffff, 6, -20, 11, { ns: 1 }); // shipping label
  return c;
}
function Forklift() { // front (forks) points +x
  const t = new THREE.Group(), Y = 0xffbf1a;
  box(t, 34, 22, 12, Y, -6, 0, 10); box(t, 12, 24, 14, 0x3a3d44, -22, 0, 11); // body + counterweight
  box(t, 10, 14, 4, 0x1d1d26, -6, 0, 18); box(t, 3, 14, 10, 0x1d1d26, -11, 0, 23); // seat
  for (const x of [-16, 6]) for (const y of [-10, 10]) box(t, 2, 2, 28, 0x2a2c33, x, y, 30);
  box(t, 26, 24, 2, 0x2a2c33, -5, 0, 44.5);
  box(t, 4, 4, 3, 0xff8c1a, -12, 0, 47, { m: { emissive: 0xc05a00 }, ns: 1 });  // beacon
  for (const y of [-8, 8]) box(t, 3, 3, 40, 0x4a4f5a, 13, y, 22);                // mast
  box(t, 3, 20, 3, 0x4a4f5a, 13, 0, 40);
  for (const y of [-6, 6]) box(t, 22, 3, 1.6, 0x2a2c33, 25, y, 5);                // forks
  box(t, 22, 22, 3, 0xb07a44, 25, 0, 7.5);                                        // pallet
  box(t, 20, 20, 14, 0xc99a62, 25, 0, 16); box(t, 20.4, 4, 14.2, 0xe8d3a8, 25, 0, 16, { ns: 1 });
  wheels(t, [4, -18], [-11, 11], 9);
  t.userData.len = 60 * Z; t.userData.kind = 'forklift';
  return t;
}
function Agv(cart) { // automated guided vehicle: a low robot cart (front points +x)
  const t = new THREE.Group();
  box(t, 40, 26, 7, 0xd7dce3, 0, 0, 6.5); box(t, 40.4, 26.4, 1.6, 0x2b8ff0, 0, 0, 7, { m: { emissive: 0x0d3a80 }, ns: 1 });
  for (const x of [-21, 21]) for (let k = 0; k < 4; k++) box(t, 1.4, 6, 5, k % 2 ? 0x1d1d26 : 0xffc233, x, -9 + k * 6, 6.5, { ns: 1 }); // bumpers
  upright(cyl(3, 3, 12), 0x1d1d26, 15, 0, 11.5, t); upright(cyl(2, 1.2, 10), 0x5ad7ff, 15, 0, 13.6, t, { m: { emissive: 0x1a7aa8 }, ns: 1 }); // lidar
  box(t, 30, 22, 2, 0x8a939f, -3, 0, 11);
  for (const x of [-12, -3, 6]) for (const y of [-6, 6]) { const m = canMesh(4.2, 8, CAN_COLS[(x + y + 30) % 6]); m.position.set(x * Z, y * Z, 12 * Z); t.add(m); }
  for (const x of [-14, 14]) for (const y of [-13.5, 13.5]) box(t, 6, 2, 4, 0x23252b, x, y, 2);
  let len = 44;
  if (cart) for (let i = 0; i < cart; i++) { // carts full of cases
    const mid = -34 - i * 34;
    box(t, 6, 3, 2, 0x4a4f5a, mid + 17, 0, 5);
    box(t, 30, 24, 3, 0x6b7280, mid, 0, 6); box(t, 30, 1.5, 8, 0x6b7280, mid, -12, 11); box(t, 30, 1.5, 8, 0x6b7280, mid, 12, 11);
    for (const x of [-7, 7]) box(t, 12, 20, 10, [0xc99a62, 0xd2a66e][(i + (x > 0)) % 2], mid + x, 0, 12.5);
    for (const x of [-11, 11]) for (const y of [-12, 12]) box(t, 5, 2, 5, 0x23252b, mid + x, y, 2.5);
    len += 34;
  }
  t.userData.len = len * Z; t.userData.kind = 'agv';
  if (cart) { const off = (len / 2 - 22) * Z; t.children.forEach(c => { c.position.x += off; }); } // keep the whole train centred
  return t;
}
let HAZ_TEX = null;
function hazardTex() { // yellow and black diagonal stripes
  if (HAZ_TEX) return HAZ_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#ffc233'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#1d1d26';
  for (let k = -64; k < 128; k += 32) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 16, 0); x.lineTo(k + 16 - 64, 64); x.lineTo(k - 64, 64); x.fill(); }
  HAZ_TEX = new THREE.CanvasTexture(c); HAZ_TEX.wrapS = HAZ_TEX.wrapT = THREE.RepeatWrapping; HAZ_TEX.repeat.set(1, 1.2);
  return HAZ_TEX;
}
function PressUnit() { // side stamping press: it sits between two big blocks, and the rams slam in from the left and right
  const p = new THREE.Group(), heads = [];
  const lm = new THREE.MeshLambertMaterial({ color: 0x553300, emissive: 0 });
  for (const s of [-1, 1]) {
    const x = s * 42;
    box(p, 40, 38, 36, 0x5a6270, x, 0, 18); box(p, 40.4, 38.4, 4, 0xffc233, x, 0, 3);
    for (let k = 0; k < 5; k++) box(p, 3, 38.6, 4, 0x1d1d26, x - 14 + k * 7, 0, 3, { ns: 1 });
    box(p, 30, 30, 6, 0x4a4f5a, x, 0, 39); box(p, 6, 6, 8, 0x8a939f, x + s * 6, 0, 45);         // cylinder on top
    box(p, 6, 6, 4, 0, x, -12, 44, { mat: lm, ns: 1 }); box(p, 6, 6, 4, 0, x, 12, 44, { mat: lm, ns: 1 }); // warning lights
    box(p, 1, 20, 10, 0x2a2c33, x - s * 20.2, 0, 16, { ns: 1 });                                // slot the ram comes out of
    const h = new THREE.Group(); box(h, 21, 28, 20, 0x9aa3b1, 0, 0, 0); box(h, 1, 28.4, 20.4, 0xe63946, -s * 10.6, 0, 0, { ns: 1 }); box(h, 18, 7, 7, 0xc9ced6, s * 19.5, 0, 0); // ram + piston rod back into the housing
    h.position.set(s * 31.5 * Z, 0, 14 * Z); p.add(h); heads.push(h);
  }
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(32 * Z, 38 * Z), new THREE.MeshLambertMaterial({ map: hazardTex() })); hz.position.z = 0.3 * Z; hz.receiveShadow = true; p.add(hz); // hazard floor
  p.userData.lm = lm; p.userData.pose = v => heads.forEach((h, j) => { h.position.x = (j ? 1 : -1) * (10.5 + 21 * v) * Z; });
  return p;
}
function RollingCan() { // a giant can rolling sideways (boss area)
  const g = new THREE.Group(), col = CAN_COLS[Math.floor(rand() * 6)];
  const r = new THREE.Group(); g.add(r);
  const b = new THREE.Mesh(cyl(10, 26, 16), mat(0xc9ced6)); b.castShadow = true; r.add(b);
  const l = new THREE.Mesh(cyl(10.2, 16, 16), mat(col)); r.add(l);
  const st = new THREE.Mesh(cyl(10.3, 2, 16), mat(0xffffff)); r.add(st);
  r.position.z = 10 * Z; g.userData.roll = r; g.userData.len = 21 * Z; g.userData.kind = 'canned';
  return g;
}
let EXIT_TEX = null;
function exitTex() {
  const col = W.exitCss || '#18a84a'; EXIT_TEX = EXIT_TEX || {};
  if (EXIT_TEX[col]) return EXIT_TEX[col];
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = col; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(4, 4, 120, 56);
  x.fillStyle = '#fff'; x.font = 'bold 34px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXIT', 64, 34);
  return (EXIT_TEX[col] = new THREE.CanvasTexture(c));
}
function CanCannon() { // the boss: a can-shooting machine
  const b = new THREE.Group();
  box(b, 90, 50, 20, 0x3a3f4a, 0, 0, 10); box(b, 92, 52, 3, 0xffc233, 0, 0, 2);
  for (let k = 0; k < 10; k++) box(b, 6, 52.4, 3, 0x1d1d26, -42 + k * 9.4, 0, 2, { ns: 1 });
  box(b, 60, 36, 26, 0x5a6270, 0, 4, 33);
  box(b, 46, 30, 18, 0x8a939f, 0, 8, 55); // hopper
  for (let i = 0; i < 14; i++) { const m = canMesh(4, 8, CAN_COLS[i % 6]); m.position.set((-18 + (i % 5) * 9) * Z, (0 + Math.floor(i / 5) * 9) * Z, 62 * Z); m.rotation.x = (i % 3) * 0.6; b.add(m); }
  const eyes = new THREE.MeshLambertMaterial({ color: 0x661111, emissive: 0 });
  for (const x of [-16, 16]) box(b, 9, 2, 6, 0, x, -14.5, 38, { mat: eyes, ns: 1 });
  const tur = new THREE.Group(); tur.position.set(0, -10 * Z, 26 * Z); b.add(tur);
  const barrel = new THREE.Mesh(cyl(7, 34, 16), mat(0x2a2c33)); barrel.position.y = -17 * Z; tur.add(barrel);
  const ring = new THREE.Mesh(cyl(8, 3, 16), mat(0xe63946)); ring.position.y = -33 * Z; tur.add(ring);
  box(tur, 18, 18, 14, 0x4a4f5a, 0, 0, 0);
  for (const x of [-38, 38]) { const g = new THREE.Mesh(cyl(9, 4, 10), mat(0x9aa3b1)); g.rotation.z = PI / 2; g.position.set(x * Z, 4 * Z, 30 * Z); b.add(g); b.userData.gears = (b.userData.gears || []).concat(g); }
  b.userData.tur = tur; b.userData.eyes = eyes;
  return b;
}
function Drone() { // Cannery "too slow" grabber: flies in like the eagle
  const e = new THREE.Group();
  box(e, 18, 18, 8, 0x4a4f5a, 0, 0, 0); box(e, 18.4, 18.4, 2, 0xffc233, 0, 0, 2);
  box(e, 6, 2, 4, 0xff2a2a, 0, 9.4, 0, { m: { emissive: 0xaa0000 }, ns: 1 });
  const rot = [];
  for (const [x, y] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) { const a = box(e, 3, 3, 2, 0x2a2c33, x / 2, y / 2, 2); a.scale.set(1, 1, 1); box(e, 4, 4, 3, 0x2a2c33, x, y, 3); const r = box(e, 20, 2.4, 0.6, 0xc9ced6, x, y, 5, { ns: 1 }); rot.push(r); }
  box(e, 2, 2, 8, 0x8a939f, 0, 0, -8);
  const wl = new THREE.Group(), wr = new THREE.Group();
  box(wl, 2, 4, 12, 0x8a939f, 0, 0, -6); box(wl, 6, 4, 2, 0x8a939f, 2, 0, -12);
  box(wr, 2, 4, 12, 0x8a939f, 0, 0, -6); box(wr, 6, 4, 2, 0x8a939f, -2, 0, -12);
  wl.position.set(-5 * Z, 0, -10 * Z); wr.position.set(5 * Z, 0, -10 * Z); e.add(wl, wr); e.userData.w = [wl, wr]; e.userData.rot = rot;
  e.visible = false;
  return e;
}
let BELT_TEX = null;
function beltCanvas() {
  if (BELT_TEX) return BELT_TEX;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#2a2d35'; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#30343d' : '#262931'; x.fillRect(i * 16, 0, 16, 64); }
  x.strokeStyle = '#4a505c'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(i * 16 + 1, 0); x.lineTo(i * 16 + 1, 64); x.stroke(); }
  x.fillStyle = '#ffc233'; x.beginPath(); x.moveTo(40, 20); x.lineTo(54, 32); x.lineTo(40, 44); x.lineTo(44, 32); x.fill(); // arrow ">"
  return (BELT_TEX = c);
}

/* ================= Haunted Mansion: models ================= */
const BOOK_COLS = [0x8e2b2b, 0x2b4f8e, 0x2f7a3e, 0xb08a2a, 0x6a2f8e, 0x3a3d44];
function MansionThing(k) { // smaller furniture for decoration and cover
  const g = new THREE.Group();
  if (k === 0) { box(g, 26, 26, 16, 0xe9e4d8, 0, 0, 8); box(g, 22, 8, 18, 0xf2eee4, 0, 10, 25); }                                  // sheet-covered chair
  else if (k === 1) { box(g, 24, 24, 3, 0x4a2e1a, 0, 0, 17); for (const x of [-9, 9]) for (const y of [-9, 9]) box(g, 3, 3, 16, 0x3a2312, x, y, 8); box(g, 3, 3, 12, 0xd9b23a, 0, 0, 24); for (const x of [-6, 0, 6]) { box(g, 2, 2, 6, 0xfff3c4, x, 0, 33); box(g, 1.6, 1.6, 2, 0xffb02e, x, 0, 37, { m: { emissive: 0xc06a00 }, ns: 1 }); } box(g, 14, 2, 2, 0xd9b23a, 0, 0, 30); }
  else if (k === 2) { upright(cyl(9, 18, 10), 0x6b7280, 0, 0, 9, g); upright(cyl(11, 3, 10), 0x5a6270, 0, 0, 19, g); for (let i = 0; i < 4; i++) { const b = box(g, 1.5, 1.5, 14, 0x3a2a1a, (i - 1.5) * 4, (i % 2) * 3 - 1, 26); b.rotation.y = (i - 1.5) * 0.3; } } // urn with dead twigs
  else { box(g, 30, 22, 16, 0x5c3a22, 0, 0, 8); box(g, 30.4, 22.4, 2, 0xd9b23a, 0, 0, 4, { ns: 1 }); box(g, 30.4, 22.4, 2, 0xd9b23a, 0, 0, 13, { ns: 1 }); box(g, 4, 1, 4, 0xd9b23a, 0, -11.4, 10, { ns: 1 }); } // trunk
  return g;
}
function HallGhost(o = {}) { // Mansion: floats along a row and drifts right through you
  const g = new THREE.Group(), m = { transparent: true, opacity: 0.78 };
  const b = new THREE.Group(); g.add(b);
  box(b, 20, 18, 20, 0xf7f7ff, 0, 0, 14, { m }); box(b, 16, 14, 8, 0xf7f7ff, 0, 0, 28, { m });
  for (const x of [-7, 0, 7]) box(b, 5, 16, 5, 0xf7f7ff, x, 0, 2.5, { m });
  box(b, 4, 1, 6, 0x1d1d26, 10.5, -4, 22, { ns: 1 }); box(b, 4, 1, 6, 0x1d1d26, 10.5, 4, 22, { ns: 1 }); box(b, 1, 5, 4, 0x1d1d26, 10.5, 0, 15, { ns: 1 });
  box(b, 10, 4, 4, 0xf7f7ff, 8, -11, 18, { m }); box(b, 10, 4, 4, 0xf7f7ff, 8, 11, 18, { m });
  g.userData.len = 24 * Z; g.userData.kind = 'ghost'; g.userData.bob = 6;
  if (o.row) { for (const x of [-30, -60]) { const c = HallGhost(); c.userData = {}; c.position.x = x * Z; g.add(c); } g.userData.len = 84 * Z; g.children.forEach(c => { c.position.x += 30 * Z; }); }
  return g;
}
function TeaCart() {
  const t = new THREE.Group();
  box(t, 34, 20, 2, 0x5c3a22, 0, 0, 10); box(t, 34, 20, 2, 0x5c3a22, 0, 0, 22);
  for (const x of [-15, 15]) for (const y of [-8, 8]) box(t, 2, 2, 20, 0xd9b23a, x, y, 14);
  box(t, 2, 20, 2, 0xd9b23a, -18, 0, 28);
  upright(cyl(5, 8, 12), 0xf2eee4, 4, 0, 27, t); box(t, 5, 2, 2, 0xf2eee4, 10, 0, 28); box(t, 3, 3, 2, 0xd9b23a, 4, 0, 32);
  for (const x of [-8, -2]) { upright(cyl(2.4, 3, 10), 0xf2eee4, x, -4, 24.5, t); upright(cyl(2.4, 3, 10), 0xf2eee4, x, 4, 24.5, t); }
  for (const x of [-13, 13]) for (const y of [-10, 10]) { const w = new THREE.Mesh(cyl(4, 2, 10), mat(0x2a180c)); w.position.set(x * Z, y * Z, 4 * Z); t.add(w); }
  t.userData.len = 36 * Z; t.userData.kind = 'teacart';
  return t;
}
function FlyingRug() {
  const t = new THREE.Group();
  box(t, 40, 26, 2, 0x9b1d3a, 0, 0, 0); box(t, 34, 20, 2.2, 0xd9b23a, 0, 0, 0, { ns: 1 }); box(t, 26, 12, 2.4, 0x5b2a6e, 0, 0, 0, { ns: 1 });
  for (const x of [-21, 21]) for (let y = -11; y <= 11; y += 4) box(t, 3, 1.4, 1, 0xf2e2b0, x, y, 0, { ns: 1 });
  box(t, 6, 6, 4, 0xd9b23a, 4, 0, 3); box(t, 2, 2, 12, 0xd9b23a, 4, 0, 10); for (const y of [-5, 0, 5]) { box(t, 2, 2, 5, 0xfff3c4, 4, y, 18); box(t, 1.6, 1.6, 2, 0xffb02e, 4, y, 21.5, { m: { emissive: 0xc06a00 }, ns: 1 }); } box(t, 2, 12, 2, 0xd9b23a, 4, 0, 15);
  t.userData.len = 42 * Z; t.userData.kind = 'rug'; t.userData.bob = 9;
  return t;
}
function ArmorUnit() { // two suits of armor on pedestals; their axes chop down onto the tile between them
  const p = new THREE.Group(), pivots = [], lm = new THREE.MeshLambertMaterial({ color: 0x553300, emissive: 0 });
  for (const s of [-1, 1]) {
    const x = s * 42;
    box(p, 34, 34, 10, 0x4a4f5a, x, 0, 5); box(p, 36, 36, 2, 0xd9b23a, x, 0, 10.5, { ns: 1 });
    const S = 0xb9c0cc, D = 0x8a939f;
    box(p, 7, 6, 12, D, x - 4, 0, 17); box(p, 7, 6, 12, D, x + 4, 0, 17);                     // legs
    box(p, 18, 12, 16, S, x, 0, 31); box(p, 19, 13, 3, D, x, 0, 25, { ns: 1 });                 // body
    box(p, 12, 12, 12, S, x, 0, 45); box(p, 12.4, 2, 2, 0x1d1d26, x, -6.2, 46, { ns: 1 });       // helmet + visor
    box(p, 3, 3, 8, 0xc0202c, x, 0, 54);                                                         // plume
    box(p, 4, 4, 14, S, x - s * 10, 0, 32);                                                      // arm
    box(p, 4, 4, 3, 0, x + s * 6, -12, 13, { mat: lm, ns: 1 }); box(p, 2, 2, 5, 0xfff3c4, x + s * 6, -12, 9, { ns: 1 }); // candle
    const pv = new THREE.Group(); pv.position.set((x - s * 10) * Z, 0, 34 * Z); p.add(pv);
    box(pv, 32, 2.4, 2.4, 0x5c3a22, -s * 16, 0, 0);
    const blade = box(pv, 6, 2, 14, 0xdfe5ee, -s * 31, 0, -4); box(pv, 3, 2.4, 3, 0x8a939f, -s * 30, 0, 2);
    pivots.push([pv, s]);
  }
  for (let k = 0; k < 4; k++) box(p, 34, 7, 0.4, k % 2 ? 0x3a1f2f : 0x7a2a3a, 0, -14 + k * 9, 0.2, { ns: 1 }); // red rug under the axes
  p.userData.lm = lm; p.userData.snd = 'bump';
  p.userData.pose = v => pivots.forEach(([pv, s]) => { pv.rotation.y = lerp(-s * 0.78, s * 1.15, v); });
  return p;
}
function TrapUnit() { // a trapdoor with two candles: they flicker, then the doors slide open
  const p = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0x553300, emissive: 0 }), doors = [];
  box(p, 38, 36, 1, 0x2a180c, 0, 0, 0.2, { ns: 1 }); box(p, 34, 32, 1.2, 0x050308, 0, 0, 0.1, { ns: 1 });
  for (const s of [-1, 1]) { const d = new THREE.Group(); box(d, 17, 32, 1.6, 0x6b4429, 0, 0, 0); box(d, 17.2, 2, 1.8, 0x3a2312, 0, -6, 0, { ns: 1 }); box(d, 17.2, 2, 1.8, 0x3a2312, 0, 6, 0, { ns: 1 }); d.position.set(s * 8.5 * Z, 0, 1 * Z); p.add(d); doors.push([d, s]); }
  for (const [x, y] of [[-17, -17], [17, 17]]) { box(p, 3, 3, 8, 0xfff3c4, x, y, 4); box(p, 3, 3, 3, 0, x, y, 9.5, { mat: lm, ns: 1 }); }
  p.userData.lm = lm; p.userData.snd = 'bump';
  p.userData.T = { warn: 900, slam: 200, hold: 850, back: 300 };
  p.userData.pose = v => doors.forEach(([d, s]) => { d.position.x = s * (8.5 + 17 * (1 - v)) * Z; });
  return p;
}
function Bat() { // Mansion "too slow" grabber
  const e = new THREE.Group();
  box(e, 12, 12, 10, 0x2a2233, 0, 0, 0); box(e, 8, 8, 8, 0x2a2233, 0, 8, 4);
  box(e, 2, 1, 2, 0xff3030, -2, 12.2, 5, { m: { emissive: 0xaa0000 }, ns: 1 }); box(e, 2, 1, 2, 0xff3030, 2, 12.2, 5, { m: { emissive: 0xaa0000 }, ns: 1 });
  box(e, 2, 2, 4, 0x2a2233, -3, 8, 10); box(e, 2, 2, 4, 0x2a2233, 3, 8, 10);
  for (const x of [-3, 3]) { box(e, 1.6, 1.6, 7, 0x3a2f48, x, -1, -8); box(e, 3, 3, 1.2, 0x8a7a6a, x, -1, -11.8); box(e, 1, 3, 1, 0x8a7a6a, x, -2.6, -12.6); }
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 22, 10, 1.4, 0x3a2f48, s * 11, 0, 0); box(w, 22, 2, 2, 0x2a2233, s * 11, 5, 0.6); box(w, 8, 6, 1.4, 0x3a2f48, s * 20, -6, 0); e.add(w); }
  wl.position.x = -5 * Z; wr.position.x = 5 * Z; e.userData.w = [wl, wr];
  e.visible = false; return e;
}
function OrganBoss() { // the pipe organ fires musical notes
  const b = new THREE.Group();
  box(b, 96, 40, 22, 0x3a2312, 0, 0, 11); box(b, 98, 42, 3, 0xd9b23a, 0, 0, 2);
  box(b, 70, 14, 4, 0xf2eee4, 0, -20, 24); for (let k = 0; k < 10; k++) box(b, 2.4, 8, 4.4, 0x1d1d26, -30 + k * 6.6, -21, 25, { ns: 1 });
  const pipes = [];
  for (let k = 0; k < 11; k++) { const h = 40 + 28 * Math.sin(k / 10 * PI); const p = upright(cyl(3.6, h, 12), 0xd9b23a, -40 + k * 8, 6, 22 + h / 2, b); pipes.push(p); box(b, 4, 1, 2, 0x1d1d26, -40 + k * 8, 2.3, 28, { ns: 1 }); }
  box(b, 96, 10, 80, 0x4a2e1a, 0, 14, 40);
  const eyes = new THREE.MeshLambertMaterial({ color: 0x331144, emissive: 0 });
  for (const x of [-14, 14]) upright(cyl(6, 1, 14), 0, x, -0.6, 58, b, { mat: eyes, ns: 1 });
  const tur = new THREE.Group(); tur.position.set(0, -14 * Z, 34 * Z); b.add(tur);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(4 * Z, 9 * Z, 22 * Z, 14), mat(0xd9b23a)); horn.position.y = -11 * Z; tur.add(horn);
  b.userData.tur = tur; b.userData.eyes = eyes; b.userData.eyeCol = 0xb04dff;
  b.userData.anim = (t, on) => pipes.forEach((p, i) => { p.scale.z = 1 + (on ? 0.05 * Math.sin(t * 0.02 + i) : 0); });
  return b;
}
function LittleBat() { // what the pipe organ sends flying at you
  const g = new THREE.Group();
  box(g, 6, 7, 5, 0x2a2233, 0, 0, 0); box(g, 4, 4, 4, 0x2a2233, 4, 0, 1.5); box(g, 1, 1, 2, 0x2a2233, 4.5, -1.4, 4); box(g, 1, 1, 2, 0x2a2233, 4.5, 1.4, 4);
  box(g, 1, 1, 1, 0xff3030, 6.1, -1, 2, { m: { emissive: 0xaa0000 }, ns: 1 }); box(g, 1, 1, 1, 0xff3030, 6.1, 1, 2, { m: { emissive: 0xaa0000 }, ns: 1 });
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 8, 10, 1, 0x3a2f48, 0, s * 5, 0); box(w, 6, 4, 1, 0x3a2f48, -2, s * 11, 0); g.add(w); }
  wl.position.y = -3 * Z; wr.position.y = 3 * Z;
  g.userData.flap = [wl, wr]; g.userData.face = 1;
  return g;
}
function MusicNote() {
  const g = new THREE.Group(), r = new THREE.Group(); g.add(r);
  box(r, 9, 6, 6, 0x1d1d26, 0, 0, 0); box(r, 1.8, 1.8, 18, 0x1d1d26, 4, 0, 9); box(r, 6, 1.8, 3, 0x1d1d26, 7, 0, 16);
  const glow = box(r, 11, 1, 8, 0xb04dff, 0, 3.4, 0, { m: { emissive: 0x6a1fb0, transparent: true, opacity: 0.5 }, ns: 1 });
  return g;
}
function Pumpkin() {
  const g = new THREE.Group(), r = new THREE.Group(); g.add(r);
  const b = new THREE.Mesh(cyl(10, 18, 10), mat(0xf07a1a)); b.castShadow = true; r.add(b);
  for (let k = 0; k < 5; k++) { const rib = new THREE.Mesh(cyl(10.3, 1.2, 10), mat(0xc85e0e)); rib.position.y = (-7 + k * 3.5) * Z; r.add(rib); }
  const st = new THREE.Mesh(cyl(1.6, 4, 6), mat(0x3f6b2a)); st.position.y = 11 * Z; r.add(st);
  r.position.z = 10 * Z; g.userData.roll = r; g.userData.len = 20 * Z; g.userData.kind = 'pumpkin';
  return g;
}

/* ================= Toy Workshop: models ================= */
const TOY_COLS = [0xe63946, 0x2b8ff0, 0x3ccf6e, 0xffc233, 0xff7a1f, 0x8e5cf7];
function ToyThing(k) {
  const g = new THREE.Group(), c = TOY_COLS[Math.floor(rand() * 6)];
  if (k === 0) { box(g, 20, 20, 16, c, 0, 0, 8); box(g, 20.4, 4, 16.4, 0xffffff, 0, 0, 8, { ns: 1 }); box(g, 4, 20.4, 16.4, 0xffffff, 0, 0, 8, { ns: 1 }); box(g, 8, 4, 5, 0xffffff, 0, 0, 18); }  // present
  else if (k === 1) { box(g, 16, 16, 16, c, -6, 0, 8); box(g, 16, 16, 16, TOY_COLS[(TOY_COLS.indexOf(c) + 2) % 6], 8, 2, 8); box(g, 16, 16, 16, TOY_COLS[(TOY_COLS.indexOf(c) + 4) % 6], 1, 1, 24); } // blocks
  else if (k === 2) { const s = new THREE.Mesh(new THREE.SphereGeometry(11 * Z, 14, 10), mat(c)); s.position.z = 11 * Z; s.castShadow = true; g.add(s); const band = new THREE.Mesh(cyl(11.2, 4, 14), mat(0xffffff)); band.position.z = 11 * Z; g.add(band); } // ball
  else { upright(cyl(11, 14, 14), 0xe63946, 0, 0, 7, g); upright(cyl(11.3, 2, 14), 0xffc233, 0, 0, 1, g); upright(cyl(11.3, 2, 14), 0xffc233, 0, 0, 13, g); upright(cyl(10.6, 0.6, 14), 0xf2eee4, 0, 0, 14.3, g); const s1 = box(g, 1.2, 1.2, 18, 0xd9b23a, -3, 0, 20); s1.rotation.y = 0.6; const s2 = box(g, 1.2, 1.2, 18, 0xd9b23a, 3, 0, 20); s2.rotation.y = -0.6; } // drum
  return g;
}
function ToySoldier(o = {}) { // a wind-up soldier; o.row = a marching line
  const g = new THREE.Group(), keys = [];
  const one = x => {
    const s = new THREE.Group(); s.position.x = x * Z; g.add(s);
    box(s, 4, 4, 9, 0x2b4f8e, 0, -2.5, 4.5); box(s, 4, 4, 9, 0x2b4f8e, 0, 2.5, 4.5); box(s, 5, 5, 2, 0x1d1d26, 1, -2.5, 1); box(s, 5, 5, 2, 0x1d1d26, 1, 2.5, 1);
    box(s, 8, 11, 11, 0xd62828, 0, 0, 14); box(s, 8.4, 11.4, 2, 0xffffff, 0, 0, 10, { ns: 1 }); box(s, 1, 2, 8, 0xffc233, 4.2, 0, 15, { ns: 1 });
    box(s, 3, 3, 10, 0xd62828, 0, -7, 14); box(s, 3, 3, 10, 0xd62828, 0, 7, 14);
    box(s, 8, 8, 7, 0xf2c9a0, 0, 0, 23); box(s, 1, 1.6, 1.6, 0x1d1d26, 4.1, -2, 24, { ns: 1 }); box(s, 1, 1.6, 1.6, 0x1d1d26, 4.1, 2, 24, { ns: 1 }); box(s, 1, 3, 1.4, 0xe06060, 4.1, 0, 21.5, { ns: 1 });
    box(s, 8, 8, 10, 0x1d1d26, 0, 0, 31.5); box(s, 2, 8.4, 2, 0xffc233, 4, 0, 28, { ns: 1 });
    const k = new THREE.Group(); k.position.set(-5.5 * Z, 0, 15 * Z); box(k, 3, 1.4, 1.4, 0xd9b23a, -1.5, 0, 0); box(k, 3, 1.2, 4, 0xd9b23a, -3.5, 0, 2.6); box(k, 3, 1.2, 4, 0xd9b23a, -3.5, 0, -2.6); s.add(k); keys.push(k);
  };
  const n = o.row ? 4 : 1;
  for (let i = 0; i < n; i++) one(-i * 20 + (n - 1) * 10);
  g.userData.len = (n * 20 + 4) * Z; g.userData.kind = 'soldier'; g.userData.keys = keys; g.userData.bob = 0.5;
  return g;
}
function RcCar() {
  const t = new THREE.Group(), c = TOY_COLS[Math.floor(rand() * 6)];
  box(t, 30, 18, 7, c, 0, 0, 9); box(t, 14, 15, 7, 0x1d1d26, -2, 0, 16); box(t, 8, 20, 2, c, -14, 0, 18); box(t, 2, 2, 6, 0x1d1d26, -14, 0, 15);
  box(t, 1, 1, 18, 0x1d1d26, -8, 6, 25); box(t, 2, 2, 2, 0xe63946, -8, 6, 34, { m: { emissive: 0x880000 }, ns: 1 });
  for (const x of [-10, 10]) for (const y of [-11, 11]) { const w = new THREE.Mesh(cyl(6, 5, 12), mat(0x1d1d26)); w.position.set(x * Z, y * Z, 6 * Z); t.add(w); const h = new THREE.Mesh(cyl(3, 5.4, 8), mat(0xc9ced6)); h.position.copy(w.position); t.add(h); }
  t.userData.len = 34 * Z; t.userData.kind = 'rccar';
  return t;
}
function ToyTruck() {
  const t = new THREE.Group();
  box(t, 16, 20, 16, 0xe63946, 18, 0, 14); box(t, 8, 18, 8, 0xbfe7ff, 22, 0, 18, { ns: 1 }); box(t, 46, 20, 4, 0x2b8ff0, 0, 0, 6);
  const bed = box(t, 28, 22, 12, 0xffc233, -10, 0, 14); bed.rotation.y = 0.1;
  for (const x of [-16, 0, 18]) for (const y of [-11, 11]) { const w = new THREE.Mesh(cyl(5.5, 4, 10), mat(0x1d1d26)); w.position.set(x * Z, y * Z, 5.5 * Z); t.add(w); }
  t.userData.len = 50 * Z; t.userData.kind = 'toytruck';
  return t;
}
function ToyTrain() { // wooden toy train for the play-track rows
  const t = new THREE.Group();
  box(t, 30, 22, 10, 0xe63946, 6, 0, 10); upright(cyl(8, 22, 12), 0xe63946, 12, 0, 18, t); box(t, 14, 22, 22, 0x2b8ff0, -6, 0, 22); box(t, 16, 24, 3, 0xffc233, -6, 0, 34.5);
  box(t, 5, 5, 10, 0x1d1d26, 16, 0, 30); box(t, 7, 7, 3, 0xffc233, 16, 0, 36); box(t, 3, 10, 3, 0xffc233, 22, 0, 10);
  for (const x of [-6, 4, 14]) for (const y of [-12, 12]) { const w = new THREE.Mesh(cyl(5, 3, 12), mat(0xffc233)); w.position.set(x * Z, y * Z, 5 * Z); t.add(w); }
  let cx = -26;
  for (let i = 0; i < 4; i++) {
    const mid = cx - 14;
    box(t, 4, 3, 3, 0x8a5a2e, cx + 1, 0, 8); box(t, 26, 22, 6, 0x2f7a3e, mid, 0, 8);
    for (const [x, y, z] of [[-6, -5, 0], [6, 5, 0], [0, 0, 1]]) box(t, 9, 9, 9, TOY_COLS[(i + x + y + z * 2 + 30) % 6], mid + x, y, 15.5 + z * 9);
    for (const x of [-8, 8]) for (const y of [-12, 12]) { const w = new THREE.Mesh(cyl(4.5, 3, 10), mat(0xe63946)); w.position.set((mid + x) * Z, y * Z, 4.5 * Z); t.add(w); }
    cx -= 30;
  }
  t.userData.front = 30 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 0.95;
  return t;
}
function HammerUnit() { // a giant toy mallet between two block towers bonks the tile
  const p = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0x553300, emissive: 0 });
  for (const s of [-1, 1]) { const x = s * 42; box(p, 34, 34, 20, s < 0 ? 0x2b8ff0 : 0x3ccf6e, x, 0, 10); box(p, 30, 30, 20, s < 0 ? 0xffc233 : 0xe63946, x, 0, 30); box(p, 26, 26, 16, s < 0 ? 0x3ccf6e : 0x2b8ff0, x, 0, 48); box(p, 6, 6, 4, 0, x, -10, 58, { mat: lm, ns: 1 }); }
  box(p, 96, 6, 6, 0xffc233, 0, 0, 60); box(p, 10, 10, 10, 0xe63946, 0, 0, 60);
  const h = new THREE.Group(); p.add(h);
  box(h, 4, 4, 64, 0xd9a066, 0, 0, 40); upright(cyl(13, 26, 16), 0xe63946, 0, 0, 0, h); upright(cyl(13.3, 3, 16), 0xffc233, 0, 0, -9, h); upright(cyl(13.3, 3, 16), 0xffc233, 0, 0, 9, h);
  for (let k = 0; k < 4; k++) box(p, 34, 7, 0.4, k % 2 ? 0xffc233 : 0xe63946, 0, -14 + k * 9, 0.2, { ns: 1 });
  p.userData.lm = lm; p.userData.snd = 'bump';
  p.userData.pose = v => { h.position.z = (14 + 26 * v) * Z; };
  return p;
}
function ToyCopter() { // Workshop "too slow" grabber: a toy helicopter with a claw
  const e = Drone();
  e.traverse(o => { if (o.isMesh && o.material && o.material.color) { const c = o.material.color.getHex(); if (c === 0x4a4f5a) o.material = mat(0xe63946); else if (c === 0xffc233) o.material = mat(0x2b8ff0); } });
  return e;
}
function JackBox() { // jack-in-the-box boss: it bounces balls at you
  const b = new THREE.Group(), sides = [0xe63946, 0x2b8ff0, 0x3ccf6e, 0xffc233];
  box(b, 60, 60, 50, sides[0], 0, 0, 25); box(b, 60.4, 30, 25, sides[1], 0, -15, 12.5, { ns: 1 }); box(b, 30, 60.4, 25, sides[3], 15, 0, 37.5, { ns: 1 }); box(b, 30, 60.4, 25, sides[2], -15, 0, 12.5, { ns: 1 });
  const lid = box(b, 62, 62, 4, 0xffc233, 0, 30, 52); lid.rotation.x = -1.1; lid.position.set(0, 46 * Z, 72 * Z);
  const crank = new THREE.Group(); crank.position.set(31 * Z, 0, 28 * Z); box(crank, 3, 3, 16, 0xc9ced6, 2, 0, 6); box(crank, 6, 6, 6, 0xe63946, 2, 0, 14); b.add(crank);
  const jack = new THREE.Group(); jack.position.set(0, 0, 52 * Z); b.add(jack);
  const spring = []; for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(cyl(7, 2, 12), mat(0xc9ced6)); r.rotation.x = PI / 2; r.position.z = (2 + k * 4) * Z; jack.add(r); spring.push(r); }
  const head = new THREE.Group(); head.position.z = 30 * Z; jack.add(head);
  box(head, 20, 20, 20, 0xf6d7b0, 0, 0, 0); box(head, 4, 1, 4, 0x1d1d26, -5, -10.2, 3, { ns: 1 }); box(head, 4, 1, 4, 0x1d1d26, 5, -10.2, 3, { ns: 1 }); box(head, 4, 2, 4, 0xe63946, 0, -10.6, -1, { ns: 1 }); box(head, 12, 1, 2, 0xe63946, 0, -10.2, -6, { ns: 1 });
  const h1 = box(head, 10, 22, 12, 0x8e5cf7, -8, 0, 14); h1.rotation.y = 0.5; const h2 = box(head, 10, 22, 12, 0x3ccf6e, 8, 0, 14); h2.rotation.y = -0.5;
  box(head, 4, 4, 4, 0xffc233, -14, 0, 19); box(head, 4, 4, 4, 0xffc233, 14, 0, 19);
  const tur = new THREE.Group(); tur.position.set(0, -10 * Z, 56 * Z); b.add(tur);
  b.userData.tur = tur;
  b.userData.anim = (t, on) => { crank.rotation.x = t * 0.006; const k = on ? Math.abs(Math.sin(t * 0.008)) : 0.2; jack.scale.z = 0.7 + 0.5 * k; head.rotation.z = Math.sin(t * 0.004) * 0.3; };
  return b;
}
function BouncyBall() {
  const g = new THREE.Group(), c = TOY_COLS[Math.floor(Math.random() * 6)];
  const s = new THREE.Mesh(new THREE.SphereGeometry(7 * Z, 12, 8), mat(c)); g.add(s);
  const band = new THREE.Mesh(cyl(7.15, 3, 12), mat(0xffffff)); g.add(band);
  g.userData.bounce = 1; return g;
}
function BeachBall() { // rolls sideways across the rows in front of the EXIT
  const g = new THREE.Group(), r = new THREE.Group(); g.add(r);
  const s = new THREE.Mesh(new THREE.SphereGeometry(11 * Z, 14, 10), mat(0xffffff)); s.castShadow = true; r.add(s);
  [0xe63946, 0x2b8ff0, 0xffc233].forEach((c, i) => { const b = new THREE.Mesh(cyl(11.15, 4, 14), mat(c)); b.rotation.x = i * PI / 3; r.add(b); });
  r.position.z = 11 * Z; g.userData.roll = r; g.userData.len = 22 * Z; g.userData.kind = 'ball';
  return g;
}
function toyBeltItem() { const g = new THREE.Group(), c = TOY_COLS[Math.floor(rand() * 6)]; if (rand() < 0.5) box(g, 9, 9, 9, c, 0, 0, 4.5); else { const s = new THREE.Mesh(new THREE.SphereGeometry(5 * Z, 10, 8), mat(c)); s.position.z = 5 * Z; g.add(s); } return g; }

function MansionWall() { // a real mansion wall that fills its whole tile: dark wood panels, wallpaper, sometimes a spooky portrait
  const g = new THREE.Group(), k = rand(), F = -18.6; // F = the front face
  if (k < 0.14) { // low bookshelf full of books, open at the front
    box(g, 42, 38, 3, 0x3a2312, 0, 0, 1.5); box(g, 42, 3, 22, 0x2a180c, 0, 17.5, 11, { ns: 1 });
    for (const x of [-20, 20]) box(g, 2, 38, 22, 0x4a2e1a, x, 0, 11);
    for (const z of [3, 12]) { box(g, 38, 34, 1.4, 0x5c3a22, 0, 0, z); let x = -17; while (x < 16) { const w = 2 + Math.floor(rand() * 3), h = 5 + Math.floor(rand() * 3); box(g, w, 16, h, BOOK_COLS[Math.floor(rand() * 6)], x + w / 2, -9, z + 0.7 + h / 2, { ns: 1 }); x += w + 0.4; } }
    box(g, 44, 40, 2, 0x3a2312, 0, 0, 23);
    return g;
  }
  box(g, 42, 37, 8, 0x6b4429, 0, 0, 4); box(g, 42.4, 37.4, 1.4, 0x3a2312, 0, 0, 8.5, { ns: 1 });                    // dark wood wainscot
  box(g, 42, 35, 12, [0x7a5a96, 0x5a7a68, 0x8e4a5c][Math.floor(rand() * 3)], 0, 0.5, 15);                          // wallpaper
  for (const x of [-15, -5, 5, 15]) box(g, 1.2, 0.6, 10, 0xc9a8e0, x, F + 1.4, 15, { ns: 1, m: { transparent: true, opacity: 0.45 } }); // damask stripes
  box(g, 44, 38, 2, 0x2a180c, 0, 0, 22);                                                                           // top rail
  if (k < 0.2) { // grandfather clock standing against the wall
    box(g, 16, 8, 28, 0x5c3a22, 0, F + 2, 14); box(g, 19, 10, 4, 0x3a2312, 0, F + 2, 29.5);
    const face = new THREE.Mesh(cyl(5.5, 1, 16), mat(0xf3ead0)); face.position.set(0, (F - 2.4) * Z, 22 * Z); g.add(face); // round face standing upright, facing you
    box(g, 0.8, 0.6, 4, 0x1d1d26, 0, F - 3, 23.5, { ns: 1 }); box(g, 3, 0.6, 0.8, 0x1d1d26, 1.2, F - 3, 22, { ns: 1 });
    box(g, 9, 1, 11, 0x1d1408, 0, F - 2.2, 10, { ns: 1 }); upright(cyl(2.2, 0.6, 10), 0xd9b23a, 0, F - 2.8, 8, g);
  } else if (rand() < 0.45) { // spooky portrait with glowing eyes
    box(g, 16, 1.2, 12, 0xb8922a, 0, F - 0.2, 15, { ns: 1 }); box(g, 12, 1.4, 8.4, [0x1a2030, 0x2a1a1a, 0x1a2a1a][Math.floor(rand() * 3)], 0, F - 0.4, 15, { ns: 1 });
    box(g, 5, 1.5, 5, 0x6b5a4a, 0, F - 0.5, 15.6, { ns: 1 });
    for (const x of [-1.3, 1.3]) box(g, 1, 1.6, 1, 0xffe14a, x, F - 0.7, 16.4, { m: { emissive: 0xd0a000 }, ns: 1 });
  } else if (rand() < 0.25) { box(g, 2, 2, 6, 0xd9b23a, 0, F - 1, 14); box(g, 2, 2, 4, 0xfff3c4, 0, F - 1, 19); box(g, 1.6, 1.6, 2, 0xffb02e, 0, F - 1, 22, { m: { emissive: 0xc06a00 }, ns: 1 }); } // candle sconce
  return g;
}
function ToyWall() { // wrapped gifts (kept low so you can see over them)
  const g = new THREE.Group(), pick = () => TOY_COLS[Math.floor(rand() * 6)];
  const gift = (w, h, x, y) => {
    const c = pick(), r = c === 0xffc233 ? 0xe63946 : (rand() < 0.5 ? 0xffc233 : 0xffffff);
    box(g, w, w, h, c, x, y, h / 2); box(g, w + 0.4, 4, h + 0.4, r, x, y, h / 2, { ns: 1 }); box(g, 4, w + 0.4, h + 0.4, r, x, y, h / 2, { ns: 1 });
    const b1 = box(g, 7, 3, 5, r, x - 3, y, h + 2.5); b1.rotation.y = 0.5; const b2 = box(g, 7, 3, 5, r, x + 3, y, h + 2.5); b2.rotation.y = -0.5;
  };
  if (rand() < 0.6) gift(36, 12 + 4 * Math.floor(rand() * 2), 0, 0);
  else { gift(20, 12, -9, -8); gift(18, 8, 10, 6); gift(16, 10, -8, 11); }
  return g;
}
function Elf(o = {}) { // a busy workshop elf carrying a present; o.row = a line of elves
  const g = new THREE.Group();
  const one = x => {
    const s = new THREE.Group(); s.position.x = x * Z; g.add(s);
    for (const y of [-2.5, 2.5]) { for (let k = 0; k < 3; k++) box(s, 3, 3, 2.4, k % 2 ? 0xffffff : 0xe63946, 0, y, 1.2 + k * 2.4); box(s, 5, 3.4, 2, 0x2f7a3e, 1, y, 0.6, { ns: 1 }); box(s, 2, 2, 2, 0xffc233, 3.5, y, 1.6, { ns: 1 }); }
    box(s, 9, 10, 9, 0x2f9a4e, 0, 0, 12); box(s, 9.4, 10.4, 1.6, 0x8a2b2b, 0, 0, 10, { ns: 1 }); box(s, 2, 2, 2, 0xffc233, 4.7, 0, 10, { ns: 1 });
    box(s, 8, 8, 7, 0xf6d7b0, 0, 0, 20); box(s, 2, 1.4, 4, 0xf6d7b0, 0, -4.6, 21); box(s, 2, 1.4, 4, 0xf6d7b0, 0, 4.6, 21); // head + pointy ears
    box(s, 1, 1.4, 1.4, 0x1d1d26, 4.1, -1.6, 21, { ns: 1 }); box(s, 1, 1.4, 1.4, 0x1d1d26, 4.1, 1.6, 21, { ns: 1 }); box(s, 1, 2, 1, 0xe08080, 4.1, 0, 19, { ns: 1 });
    box(s, 9, 9, 3, 0x2f9a4e, 0, 0, 24.5); box(s, 6, 6, 4, 0x2f9a4e, -1, 0, 28); box(s, 3, 3, 3, 0x2f9a4e, -3, 0, 31); box(s, 2.4, 2.4, 2.4, 0xffc233, -4.5, 0, 33, { ns: 1 });
    box(s, 8, 8, 7, pick6(), 6, 0, 13); box(s, 8.4, 2, 7.4, 0xffffff, 6, 0, 13, { ns: 1 });   // present in its arms
  };
  const pick6 = () => TOY_COLS[Math.floor(rand() * 6)];
  const n = o.row ? 3 : 1;
  for (let i = 0; i < n; i++) one(-i * 20 + (n - 1) * 10);
  g.userData.len = (n * 20 + 4) * Z; g.userData.kind = 'elf'; g.userData.bob = 0.5;
  return g;
}
function Reindeer() {
  const r = new THREE.Group(), B = 0x8a5a2e;
  box(r, 20, 9, 9, B, 0, 0, 14); for (const x of [-7, 7]) for (const y of [-3, 3]) box(r, 2.4, 2.4, 10, 0x6b4429, x, y, 5);
  box(r, 4, 4, 8, B, 10, 0, 20); box(r, 8, 6, 6, B, 13, 0, 25); box(r, 3, 4, 3, 0x2a1a10, 17.5, 0, 24.5, { ns: 1 });
  box(r, 1, 1, 1, 0x1d1d26, 15, -3.2, 26.5, { ns: 1 }); box(r, 1, 1, 1, 0x1d1d26, 15, 3.2, 26.5, { ns: 1 });
  for (const y of [-2.5, 2.5]) { box(r, 1.4, 1.4, 8, 0xd9c29a, 11, y, 31); box(r, 4, 1.4, 1.4, 0xd9c29a, 12, y * 1.6, 33); box(r, 1.4, 1.4, 4, 0xd9c29a, 9, y * 1.8, 34); }
  box(r, 20.4, 9.4, 2, 0xc0202c, 0, 0, 17.5, { ns: 1 }); box(r, 2, 2, 2, 0xffc233, 4, -4.8, 17.5, { ns: 1 }); // harness with bell
  box(r, 3, 4, 3, 0xffffff, -10.5, 0, 16, { ns: 1 });
  return r;
}
function SleighTrain() { // Santa's sleigh pulled by reindeer (runs on the toy tracks)
  const t = new THREE.Group();
  for (const [x, y] of [[44, -7], [44, 7], [18, -7], [18, 7], [-8, -7], [-8, 7]]) { const d = Reindeer(); d.position.set(x * Z, y * Z, 2 * Z); t.add(d); }
  for (const y of [-7, 7]) box(t, 70, 1, 1, 0x5a2a10, 10, y, 18, { ns: 1 });
  const sx = -40;
  box(t, 40, 24, 3, 0xd9b23a, sx, 0, 3); for (const y of [-11, 11]) { box(t, 44, 2, 2, 0xd9b23a, sx, y, 1); const c = box(t, 6, 2, 8, 0xd9b23a, sx + 22, y, 4); c.rotation.y = -0.6; }
  box(t, 36, 24, 14, 0xc0202c, sx, 0, 11); box(t, 8, 24, 10, 0xc0202c, sx + 16, 0, 20); box(t, 36.4, 24.4, 2, 0xd9b23a, sx, 0, 16.5, { ns: 1 });
  box(t, 6, 24, 20, 0xc0202c, sx - 16, 0, 18); box(t, 6.4, 24.4, 2, 0xd9b23a, sx - 16, 0, 28, { ns: 1 });
  // Santa
  box(t, 12, 14, 12, 0xd62828, sx + 2, 0, 24); box(t, 12.4, 14.4, 2.4, 0x1d1d26, sx + 2, 0, 21, { ns: 1 }); box(t, 2, 2, 2.6, 0xffc233, sx + 8.2, 0, 21, { ns: 1 });
  box(t, 9, 9, 8, 0xf6d7b0, sx + 3, 0, 34); box(t, 4, 9.4, 6, 0xffffff, sx + 7, 0, 31); box(t, 9.4, 9.4, 2, 0xffffff, sx + 3, 0, 37.5);
  box(t, 9, 9, 4, 0xd62828, sx + 2, 0, 40); box(t, 5, 5, 4, 0xd62828, sx, 0, 43); box(t, 3, 3, 3, 0xffffff, sx - 2, 0, 45.5);
  box(t, 1, 1.2, 1.2, 0x1d1d26, sx + 7.6, -2, 35, { ns: 1 }); box(t, 1, 1.2, 1.2, 0x1d1d26, sx + 7.6, 2, 35, { ns: 1 });
  box(t, 3, 3, 10, 0xd62828, sx + 7, -8, 25); box(t, 3, 3, 10, 0xd62828, sx + 7, 8, 25);
  box(t, 16, 18, 16, 0x8a5a2e, sx - 12, 0, 26); box(t, 10, 12, 6, 0x8a5a2e, sx - 12, 0, 36); box(t, 6, 6, 4, TOY_COLS[1], sx - 10, -3, 40); box(t, 5, 5, 5, TOY_COLS[2], sx - 14, 3, 40); // gift sack
  t.userData.front = 64 * Z; t.userData.back = (sx - 22) * Z; t.userData.speed = 0.85; t.userData.kind = 'sleigh';
  return t;
}
function MansionStart() { // behind the start: a long haunted dining table and a ballroom with dancing ghosts
  const g = new THREE.Group(), bob = [], dancers = [];
  const ghost = () => { const c = HallGhost(); c.userData = {}; return c; };
  // dining table
  const T = new THREE.Group(); T.position.set(-95 * Z, 10 * Z, 0); g.add(T);
  box(T, 230, 60, 3, 0x4a2e1a, 0, 0, 22); box(T, 234, 64, 1, 0xf2eee4, 0, 0, 23.8); box(T, 240, 6, 8, 0xf2eee4, 0, -32, 20, { ns: 1 }); box(T, 240, 6, 8, 0xf2eee4, 0, 32, 20, { ns: 1 });
  for (const x of [-105, 105]) for (const y of [-24, 24]) box(T, 5, 5, 21, 0x3a2312, x, y, 10.5);
  for (const x of [-80, 0, 80]) { box(T, 8, 8, 4, 0xd9b23a, x, 0, 26); box(T, 3, 3, 14, 0xd9b23a, x, 0, 34); box(T, 22, 3, 3, 0xd9b23a, x, 0, 40); for (const dx of [-10, 0, 10]) { box(T, 2.4, 2.4, 7, 0xfff3c4, x + dx, 0, 45); box(T, 2, 2, 2.4, 0xffb02e, x + dx, 0, 49.5, { m: { emissive: 0xd07a00 }, ns: 1 }); } }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const x = -90 + i * 36;
    upright(cyl(6, 1, 12), 0xf2eee4, x, s * 20, 24.6, T); box(T, 4, 4, 5, 0x8a939f, x + 8, s * 18, 26.5);
    const ch = new THREE.Group(); ch.position.set(x * Z, s * 46 * Z, 0); T.add(ch);
    box(ch, 18, 16, 3, 0x7a1a2a, 0, 0, 14); for (const dx of [-7, 7]) for (const dy of [-6, 6]) box(ch, 2, 2, 13, 0x3a2312, dx, dy, 6.5);
    box(ch, 18, 3, 30, 0x3a2312, 0, s * 8, 28); box(ch, 14, 3.4, 22, 0x7a1a2a, 0, s * 8, 28, { ns: 1 });
    if ((i + (s > 0)) % 3 !== 2) { const h = ghost(); h.position.set(0, 0, 18 * Z); h.rotation.z = s > 0 ? -PI / 2 : PI / 2; h.scale.setScalar(0.85); ch.add(h); bob.push(h); }
  }
  // ghost couples dancing beside the table
  const B = new THREE.Group(); B.position.set(150 * Z, -20 * Z, 0); g.add(B);
  for (let k = 0; k < 4; k++) {
    const pair = new THREE.Group(), a = ghost(), b = ghost();
    a.position.set(-7 * Z, 0, 6 * Z); b.position.set(7 * Z, 0, 6 * Z); b.rotation.z = PI; b.scale.setScalar(0.9);
    pair.add(a, b); B.add(pair); dancers.push({ pair, a: k / 4 * PI * 2 });
  }
  g.userData.update = dt => {
    const t = performance.now();
    bob.forEach((h, i) => { h.position.z = (18 + Math.sin(t * 0.003 + i) * 3) * Z; });
    dancers.forEach((d, i) => { d.a += dt * 0.0006; d.pair.position.set(Math.cos(d.a) * 70 * Z, Math.sin(d.a) * 50 * Z, (4 + Math.sin(t * 0.004 + i) * 2) * Z); d.pair.rotation.z += dt * 0.003; });
  };
  return g;
}
function XmasTree() { // behind the start: a huge Christmas tree with presents underneath
  const g = new THREE.Group(), lights = [];
  upright(cyl(9, 24, 10), 0x6b4429, 0, 0, 12, g);
  const tiers = [[70, 40, 36], [58, 40, 70], [46, 38, 102], [34, 34, 132], [22, 30, 158]];
  for (const [r, h, z] of tiers) { const c = new THREE.Mesh(new THREE.ConeGeometry(r * Z, h * Z, 12), mat(0x1f7a3a)); c.rotation.x = PI / 2; c.position.z = z * Z; c.castShadow = true; g.add(c); }
  const star = new THREE.Group(); star.position.z = 180 * Z; g.add(star);
  for (let k = 0; k < 5; k++) { const p = box(star, 4, 2, 14, 0xffd700, 0, 0, 0, { m: { emissive: 0xc0a000 } }); p.rotation.y = k / 5 * PI * 2; }
  const cols = [0xe63946, 0x2b8ff0, 0xffc233, 0xd9d9e6, 0x8e5cf7];
  for (let i = 0; i < 46; i++) {
    const tier = tiers[i % 5], a = i * 2.4, rr = tier[0] * (0.55 + (i % 3) * 0.12), z = tier[2] - tier[1] * 0.25 + (i % 3) * 5;
    const o = new THREE.Mesh(new THREE.SphereGeometry(3.2 * Z, 8, 6), new THREE.MeshLambertMaterial({ color: cols[i % 5], emissive: 0 }));
    o.position.set(Math.cos(a) * rr * Z, Math.sin(a) * rr * Z, z * Z); g.add(o); lights.push(o);
  }
  const gifts = [[-70, -40, 28, 22], [-40, -60, 22, 16], [40, -62, 26, 20], [74, -34, 20, 26], [0, -74, 30, 18], [-80, 10, 22, 14], [80, 20, 24, 18], [-30, -80, 16, 12], [30, -86, 18, 14]];
  gifts.forEach(([x, y, w, h], i) => { const c = TOY_COLS[i % 6], r = c === 0xffc233 ? 0xe63946 : 0xffffff; box(g, w, w, h, c, x, y, h / 2); box(g, w + 0.4, 4, h + 0.4, r, x, y, h / 2, { ns: 1 }); box(g, 4, w + 0.4, h + 0.4, r, x, y, h / 2, { ns: 1 }); const b = box(g, 8, 3, 6, r, x, y, h + 3); b.rotation.y = 0.5; });
  // a little toy train circling the tree
  const tr = new THREE.Group(); g.add(tr); const cars = [];
  for (let k = 0; k < 4; k++) { const c = new THREE.Group(); box(c, 14, 10, 8, k ? TOY_COLS[k] : 0xe63946, 0, 0, 6); if (!k) box(c, 4, 4, 6, 0x1d1d26, 4, 0, 13); tr.add(c); cars.push(c); }
  g.userData.update = dt => {
    const t = performance.now();
    lights.forEach((o, i) => o.material.emissive.setHex((Math.floor(t / 500) + i) % 3 === 0 ? o.material.color.getHex() : 0));
    star.rotation.z = Math.sin(t * 0.001) * 0.2;
    cars.forEach((c, k) => { const a = t * 0.0005 - k * 0.2; c.position.set(Math.cos(a) * 100 * Z, Math.sin(a) * 100 * Z, 0); c.rotation.z = a + PI / 2; });
  };
  return g;
}

/* ================= people (for trains, safari trucks and crowds) ================= */
const SKIN_TONES = [0x5a3a22, 0x7a4e2e, 0x8d5a3a, 0xb07a50, 0xd9a878, 0xf0c8a0];
const CLOTHES = [0xe63946, 0x2b8ff0, 0x3ccf6e, 0xffc233, 0xff7a1f, 0x8e5cf7, 0xffffff, 0x2a2c33, 0xf06aa8];
const pickR = a => a[Math.floor(rand() * a.length)];
function person(p, type) { p.userData.person = type; return p; } // mark a rider or passenger so they move a little as they go
function peopleOf(v) { const a = []; v.traverse(o => { if (o.userData && o.userData.person) a.push(o); }); return a.length ? a : null; }
function animPeople(v) { // everyone aboard keeps moving: passengers bounce and look around, riders pedal, skiers carve, boarders twist, tubers spin
  for (const p of v.userData.people) { const u = p.userData; if (u.z0 === undefined) { u.z0 = p.position.z; u.rx = p.rotation.x; u.ry = p.rotation.y; u.rz = p.rotation.z; u.ph = Math.random() * 6; }
    const t = gt, ph = u.ph;
    switch (u.person) {
      case 'seat': p.position.z = u.z0 + Math.abs(Math.sin(t * 0.008 + ph)) * 0.9 * Z; p.rotation.z = u.rz + Math.sin(t * 0.0025 + ph) * 0.4; break;
      case 'walk': p.position.z = u.z0 + Math.abs(Math.sin(t * 0.016 + ph)) * 0.9 * Z; p.rotation.y = u.ry + Math.sin(t * 0.008 + ph) * 0.08; break;
      case 'ride': p.position.z = u.z0 + Math.abs(Math.sin(t * 0.02 + ph)) * 1.1 * Z; p.rotation.x = u.rx + Math.sin(t * 0.02 + ph) * 0.08; p.rotation.y = u.ry + Math.sin(t * 0.005 + ph) * 0.1; break;
      case 'ski': p.rotation.x = u.rx + Math.sin(t * 0.006 + ph) * 0.25; p.position.z = u.z0 + (Math.sin(t * 0.012 + ph) * 0.5 + 0.5) * 1.6 * Z; break;
      case 'board': p.rotation.z = u.rz + Math.sin(t * 0.005 + ph) * 0.35; p.rotation.x = u.rx + Math.sin(t * 0.007 + ph) * 0.15; break;
      case 'tube': p.rotation.z = u.rz + t * 0.004 + ph; break;
      case 'row': p.rotation.y = u.ry + Math.sin(t * 0.004 + ph) * 0.25; break;
    } }
}
function seated(g, x, y, z, hat) { // a passenger seen above a window or seat back
  const p = person(new THREE.Group(), 'seat'); p.position.set(x * Z, y * Z, z * Z); g.add(p);
  box(p, 6, 5, 5, pickR(CLOTHES), 0, 0, 2.5); box(p, 4.4, 4.4, 4.4, pickR(SKIN_TONES), 0, 0, 7.2);
  box(p, 4.6, 4.6, 1.4, pickR([0x1d1d26, 0x3a2a1a, 0x6b4a2e]), 0, 0, 9.6);
  if (hat) { box(p, 6.6, 6.6, 0.8, 0xd9c08a, 0, 0, 10.2); box(p, 4.6, 4.6, 2, 0xe0cc95, 0, 0, 11.4); }
  return p;
}
function walker(g, x, y, o = {}) { // a standing person; returns the group so it can sway
  const p = person(new THREE.Group(), 'walk'); p.position.set(x * Z, y * Z, 0); g.add(p);
  const c = o.shirt || pickR(CLOTHES), pants = o.pants || pickR([0x2b4f8e, 0x3a3d44, 0xc9b48a, 0x1d1d26]);
  box(p, 2.6, 3, 8, pants, 0, -1.6, 4); box(p, 2.6, 3, 8, pants, 0, 1.6, 4);
  box(p, 5, 7, 8, c, 0, 0, 12); box(p, 2.4, 2.4, 7, c, 0, -4.4, 12); box(p, 2.4, 2.4, 7, c, 0, 4.4, 12);
  box(p, 5, 5, 5, o.skin || pickR(SKIN_TONES), 0, 0, 18.5);
  box(p, 5.2, 5.2, 1.6, pickR([0x1d1d26, 0x3a2a1a, 0x6b4a2e, 0xe8c86a]), 0, 0, 21.6);
  if (o.hat) { box(p, 7.4, 7.4, 0.8, o.hat, 0, 0, 22.2); box(p, 5.2, 5.2, 2.4, o.hat, 0, 0, 23.6); }
  if (o.cam) box(p, 2.4, 3, 2.4, 0x1d1d26, 2.8, 0, 14);
  return p;
}

/* ================= Savanna ================= */
function Acacia() { // flat-topped acacia tree
  const t = new THREE.Group();
  const tr = box(t, 3, 3, 26, 0x6b4a2e, 0, 0, 13); tr.rotation.y = 0.12;
  for (const s of [-1, 1]) { const b = box(t, 2, 2, 12, 0x6b4a2e, s * 5, 0, 28); b.rotation.y = -s * 0.7; }
  box(t, 40, 30, 5, 0x6a8a2a, 0, 0, 35); box(t, 30, 24, 4, 0x7a9a32, 2, 1, 39); box(t, 18, 16, 2, 0x86a83a, -3, -2, 42);
  return t;
}
function Baobab() { // fat baobab with stubby branches
  const t = new THREE.Group(), c = 0x9a8270;
  box(t, 16, 16, 24, c, 0, 0, 12); box(t, 14, 14, 6, c, 0, 0, 27); box(t, 18.4, 2, 24.4, 0x8a7260, 0, -8, 12, { ns: 1 });
  for (const [x, y, a] of [[-6, -3, 0.6], [6, 2, -0.6], [0, 6, 0.4], [-2, -6, -0.4]]) { const b = box(t, 2.6, 2.6, 10, c, x, y, 33); b.rotation.y = a; box(t, 8, 8, 3, 0x5a7a2a, x * 1.6, y * 1.4, 38); }
  return t;
}
function GrassTuft() { const g = new THREE.Group(); for (let k = 0; k < 5; k++) { const b = box(g, 1, 1, 5 + (k % 3) * 2, k % 2 ? 0xc9b04a : 0xb39a3a, (k - 2) * 1.4, (k % 2) * 1.2, 3); b.rotation.y = (k - 2) * 0.2; } return g; }
function TallGrass() { // a thick clump of tall dry grass, about as tall as the player: you can't walk through it
  const g = new THREE.Group();
  for (const [x, y] of [[-9, -7], [-2, -9], [7, -6], [-10, 2], [0, 0], [9, 3], [-5, 9], [4, 9], [10, -1]]) for (let k = 0; k < 4; k++) {
    const h = 18 + ((x * 7 + y * 3 + k * 5) & 7) * 1.5, b = box(g, 1.6, 1.6, h, (k + x) % 3 === 0 ? 0xc9b04a : (k % 2 ? 0xb39a3a : 0xd8c36a), x + (k - 1.5) * 1.6, y + (k % 2) * 1.4, h / 2);
    b.rotation.y = (k - 1.5) * 0.12; b.rotation.x = ((y + k) % 3 - 1) * 0.1; }
  return g;
}
function SavannaThing(k) { return k === 3 ? SandRock() : k === 1 ? Acacia() : k === 2 ? (rand() < 0.5 ? Baobab() : Acacia()) : TallGrass(); }
function bigTires(t, xs, w) { for (const x of xs) for (const y of [-w, w]) { const m = new THREE.Mesh(cyl(6, 4, 12), mat(0x1d1d26)); m.position.set(x * Z, y * Z, 6 * Z); t.add(m); const h = new THREE.Mesh(cyl(2.6, 4.4, 8), mat(0x9aa0a8)); h.position.copy(m.position); t.add(h); } }
function OpenSafari() { // open-sided 4x4 with a sunshade, tiered seats and a tracker seat on the front
  const t = new THREE.Group(), K = 0x7a7a46;
  box(t, 52, 22, 6, K, 0, 0, 9); box(t, 16, 22, 8, K, 18, 0, 15); box(t, 1, 18, 6, 0xbfe7ff, 10.4, 0, 22, { ns: 1 });
  for (const [x, z] of [[2, 14], [-10, 17], [-22, 20]]) { box(t, 9, 22, z - 8, 0x5a5a32, x, 0, (z + 8) / 2 - 1); for (const y of [-6, 6]) seated(t, x, y, z, rand() < 0.5); }
  for (const x of [12, -27]) for (const y of [-10, 10]) box(t, 1.4, 1.4, 30, 0x3a3a22, x, y, 26);
  box(t, 44, 26, 2, 0xd9c08a, -7, 0, 41); box(t, 44.4, 2, 2.6, 0x8a7a4a, -7, 12, 40.6, { ns: 1 }); box(t, 44.4, 2, 2.6, 0x8a7a4a, -7, -12, 40.6, { ns: 1 });
  box(t, 6, 10, 2, 0x3a3a22, 30, 0, 14); seated(t, 30, 0, 14); // tracker seat on the front
  const sp = new THREE.Mesh(cyl(5, 3, 12), mat(0x1d1d26)); sp.rotation.z = PI / 2; sp.position.set(-28 * Z, 0, 14 * Z); t.add(sp);
  bigTires(t, [16, -16], 12);
  t.userData.len = 62 * Z; t.userData.kind = 'safari';
  return t;
}
function PopTop() { // closed 4x4 with a lift-up roof hatch
  const t = new THREE.Group(), c = pickR([0xe8e0c8, 0x9a8a5a, 0xc9a86a]);
  box(t, 50, 22, 14, c, 0, 0, 12); box(t, 36, 22, 10, c, -6, 0, 24); box(t, 1, 18, 7, 0xbfe7ff, 12.4, 0, 24, { ns: 1 });
  for (const x of [-18, -8, 2]) for (const y of [-11.2, 11.2]) box(t, 7, 1, 6, 0x2a3a4a, x, y, 24, { ns: 1 });
  box(t, 6, 22, 4, 0x3a3d44, 25, 0, 9); box(t, 2, 24, 2, 0x3a3d44, 26, 0, 15); // bull bar
  for (const x of [-20, 6]) for (const y of [-9, 9]) box(t, 1.4, 1.4, 8, 0x3a3d44, x, y, 33);
  box(t, 32, 22, 2, c, -6, 0, 38); for (const x of [-14, -2]) seated(t, x, 0, 27, true);
  box(t, 34, 1, 1, 0x3a3d44, -6, 11.5, 30, { ns: 1 });
  bigTires(t, [15, -15], 12);
  t.userData.len = 56 * Z; t.userData.kind = 'safari';
  return t;
}
function SafariVan() { // minibus with a pop-up roof, 6–10 people
  const t = new THREE.Group(), c = 0xf2ede0, s = pickR([0x2f7a3e, 0xd9a520, 0x8a3a1a]);
  box(t, 62, 22, 20, c, 0, 0, 14); box(t, 62.4, 22.4, 3, s, 0, 0, 10, { ns: 1 }); box(t, 8, 20, 8, c, 32, 0, 10);
  box(t, 1, 18, 8, 0xbfe7ff, 31, 0, 20, { ns: 1 });
  for (let k = 0; k < 5; k++) for (const y of [-11.2, 11.2]) box(t, 8, 1, 7, 0x2a3a4a, 20 - k * 11, y, 19, { ns: 1 });
  for (const x of [-22, 18]) for (const y of [-9, 9]) box(t, 1.4, 1.4, 9, 0xb9b4a6, x, y, 28.5);
  box(t, 44, 22, 2, 0xe0dccf, -2, 0, 33.5); for (const x of [-16, -4, 8]) seated(t, x, 0, 22, rand() < 0.6);
  bigTires(t, [20, -20], 12);
  t.userData.len = 70 * Z; t.userData.kind = 'safari';
  return t;
}
function OverlandTruck() { // big overland safari truck
  const t = new THREE.Group(), c = pickR([0xd9a520, 0x2f7a3e, 0xc0602a]);
  box(t, 20, 24, 22, c, 30, 0, 18); box(t, 1, 20, 8, 0xbfe7ff, 40.2, 0, 24, { ns: 1 }); box(t, 8, 24, 6, 0x3a3d44, 41, 0, 9);
  box(t, 64, 26, 24, c, -14, 0, 24); box(t, 64.4, 26.4, 3, 0x3a3d44, -14, 0, 13, { ns: 1 });
  for (let k = 0; k < 5; k++) for (const y of [-13.2, 13.2]) box(t, 9, 1, 8, 0x2a3a4a, 12 - k * 12, y, 28, { ns: 1 });
  for (let k = 0; k < 4; k++) seated(t, 8 - k * 12, 0, 26, true);
  box(t, 60, 22, 2, 0x5a4a32, -14, 0, 37); for (const x of [-30, -10, 6]) box(t, 10, 14, 6, pickR([0x3a6a8a, 0x8a3a3a, 0x4a4a4a]), x, 0, 41); // luggage
  bigTires(t, [30, -6, -30], 13);
  t.userData.len = 92 * Z; t.userData.kind = 'overland';
  return t;
}
function HerdElephant() {
  const e = new THREE.Group(), c = 0x8f949b;
  for (const [x, y] of [[8, -6], [8, 6], [-8, -6], [-8, 6]]) box(e, 6, 6, 12, c, x, y, 6);
  box(e, 30, 22, 18, c, 0, 0, 20); box(e, 14, 16, 14, c, 18, 0, 26); box(e, 6, 6, 18, c, 26, 0, 14);
  for (const y of [-1, 1]) { const ear = box(e, 3, 14, 16, 0x7a8088, 14, y * 11, 26); ear.rotation.x = y * 0.25; box(e, 10, 2, 2, 0xfffbe8, 26, y * 4, 18); }
  for (const y of [-1, 1]) box(e, 1, 2, 2, 0x1d1d26, 25.2, y * 5, 30, { ns: 1 });
  box(e, 2, 2, 10, c, -16, 0, 22);
  return e;
}
function Stampede() { // a stampede of elephants, well spaced
  const g = new THREE.Group();
  [[0, -5], [-62, 7], [-124, -4]].forEach(([x, y]) => { const e = HerdElephant(); e.position.set(x * Z, y * Z, 0); g.add(e); });
  g.children.forEach(c => { c.position.x += 60 * Z; });
  g.userData.len = 190 * Z; g.userData.kind = 'stampede'; g.userData.bob = 0.6; g.userData.giant = 0.9;
  return g;
}
function AfricaTrain() { // regional passenger train, full of people at the open windows
  const t = new THREE.Group(), L = 0x2f6a4a, Y = 0xf2c230;
  box(t, 40, 24, 22, L, 6, 0, 18); box(t, 40.4, 24.4, 3, Y, 6, 0, 12, { ns: 1 }); box(t, 12, 24, 10, L, 22, 0, 33);
  box(t, 1, 20, 8, 0xbfe7ff, 26.6, 0, 26, { ns: 1 }); box(t, 6, 22, 6, 0x2a2c33, 28, 0, 9); box(t, 3, 6, 3, 0xfff3b0, 27.4, 0, 18, { m: { emissive: 0xc0a000 }, ns: 1 });
  for (const x of [-8, 8, 18]) for (const y of [-12, 12]) box(t, 6, 3, 6, 0x1d1d26, x, y, 5);
  let cx = -20;
  const n = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const mid = cx - 22, col = i % 2 ? 0xc0602a : 0x8a3a1a;
    box(t, 4, 3, 3, 0x2a2c33, cx + 1, 0, 9);
    box(t, 42, 24, 20, col, mid, 0, 18); box(t, 42.4, 24.4, 2, 0xf2e2b0, mid, 0, 14, { ns: 1 }); box(t, 44, 26, 2, 0x5a5a5a, mid, 0, 29);
    for (let k = 0; k < 4; k++) { box(t, 7, 25, 7, 0x2a1a10, mid - 15 + k * 10, 0, 22, { ns: 1 }); for (const y of [-9, 9]) { box(t, 4.4, 4.4, 4.4, pickR(SKIN_TONES), mid - 15 + k * 10, y, 23); box(t, 6, 4, 3, pickR(CLOTHES), mid - 15 + k * 10, y, 19); } }
    for (const x of [-14, 14]) for (const y of [-12, 12]) box(t, 6, 3, 6, 0x1d1d26, mid + x, y, 5);
    cx -= 46;
  }
  t.userData.front = 30 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 0.95;
  return t;
}
function SteppingStone() { // a stone that doesn't move
  const g = new THREE.Group();
  box(g, 30, 30, 5, 0x8a8a86, 0, 0, 0.5); box(g, 24, 24, 3, 0x9a9a96, 1, -1, 3.5); box(g, 31, 31, 1, 0x6b8a6a, 0, 0, -1.6, { ns: 1 });
  g.userData.phase = 0; g.userData.still = 1;
  return g;
}
function GrabVulture() { // Savanna "too slow" grabber
  const e = new THREE.Group(), B = 0x3a2c22;
  box(e, 12, 16, 10, B, 0, 0, 0); box(e, 10, 4, 4, 0xefe6d8, 0, 7, 3); box(e, 5, 6, 5, 0xe09a8a, 0, 11, 5); box(e, 2, 3, 2, 0x6b6050, 0, 14.5, 4.4);
  for (const x of [-2, 2]) box(e, 1, 1, 1, 0x1d1d26, x, 12.5, 6.4, { ns: 1 });
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 26, 14, 1.6, 0x4a3a2e, s * 13, 0, 0); for (let k = 0; k < 4; k++) box(w, 4, 3, 1.4, 0x2a1e16, s * (24 + k), -6 + k * 3.6, 0); e.add(w); }
  wl.position.x = -5 * Z; wr.position.x = 5 * Z; e.userData.w = [wl, wr];
  for (const x of [-3, 3]) { box(e, 1.6, 1.6, 6, 0xb9a48a, x, -1, -8); box(e, 4, 3, 1, 0x6b6050, x, -1, -11.4); }
  e.visible = false; return e;
}
function WateringHole() { // behind the start: animals drinking at a watering hole
  const g = new THREE.Group(), bob = [];
  const pond = new THREE.Mesh(new THREE.CircleGeometry(130 * Z, 28), new THREE.MeshLambertMaterial({ color: 0x4a92a4 })); pond.scale.y = 0.55; pond.position.z = 0.4 * Z; g.add(pond);
  const rim = new THREE.Mesh(new THREE.CircleGeometry(142 * Z, 28), new THREE.MeshLambertMaterial({ color: 0x8a6a42 })); rim.scale.y = 0.6; rim.position.z = 0.2 * Z; g.add(rim);
  const put = (m, x, y, rz, s) => { m.position.set(x * Z, y * Z, 0); m.rotation.z = rz; m.scale.setScalar(s); g.add(m); return m; };
  bob.push(put(Elephant(), -150, 10, -PI / 2, 2.4), put(Giraffe(), 120, 55, PI * 0.8, 2.2), put(Zebra(), 60, -78, PI * 0.15, 2), put(Zebra(), 90, -70, PI * 0.25, 1.9), put(Gazelle(), -60, -74, -PI * 0.1, 1.9), put(Rhino(), 160, -20, PI * 0.6, 2), put(Hippo(), 0, 10, 0.4, 2));
  bob[6].position.z = -10 * Z; // the hippo is half in the water
  for (const [x, y] of [[-230, 60], [230, 80], [-200, -90]]) put(rand() < 0.5 ? Acacia() : Baobab(), x, y, 0, 1.6);
  g.userData.update = () => { const t = performance.now(); bob.forEach((m, i) => { m.userData.rig.rotation.x = Math.max(0, Math.sin(t * 0.0012 + i * 1.7)) * 0.22; }); };
  return g;
}

/* ================= Venice ================= */
const VEN_COLS = [0xe8a87c, 0xd9785a, 0xf2d27a, 0xc9584a, 0xe8c8a0, 0xb8d0c8, 0xf0b0a0, 0xd9a860];
function VeniceHouse(k) { // small colorful house (kept low)
  const g = new THREE.Group(), c = pickR(VEN_COLS), h = k === 1 ? 32 : 24;
  box(g, 36, 34, h, c, 0, 0, h / 2); box(g, 38, 36, 3, 0xb04a2a, 0, 0, h + 1.5); box(g, 30, 30, 3, 0xc05a3a, 0, 0, h + 4);
  for (let f = 0; f < (k === 1 ? 2 : 1); f++) for (const x of [-10, 0, 10]) { box(g, 5, 1, 7, 0xf2ede0, x, -17.2, 9 + f * 11, { ns: 1 }); box(g, 3.4, 1.2, 5.6, 0x2a3a4a, x, -17.4, 9 + f * 11, { ns: 1 }); for (const s of [-1, 1]) box(g, 1.6, 1.4, 6, 0x2f7a5a, x + s * 3.4, -17.5, 9 + f * 11, { ns: 1 }); }
  box(g, 7, 1, 10, 0x5a3a22, 0, -17.2, 5, { ns: 1 });
  box(g, 4, 4, 8, 0xb04a2a, 10, 6, h + 8); box(g, 6, 6, 2, 0x8a3a22, 10, 6, h + 12.5); // chimney
  if (rand() < 0.4) box(g, 12, 3, 2, 0x3ccf6e, -8, -18.4, 15, { ns: 1 }); // flower box
  return g;
}
function VeniceThing(k) {
  if (k === 0 && rand() < 0.08) return Landmark();
  if (k === 3) { const g = new THREE.Group(); upright(cyl(8, 10, 12), 0xe8e0d0, 0, 0, 5, g); upright(cyl(9, 2, 12), 0xd9cfbd, 0, 0, 11, g); box(g, 2, 2, 12, 0x3a3d44, -6, 0, 16); box(g, 2, 2, 12, 0x3a3d44, 6, 0, 16); box(g, 14, 2, 2, 0x3a3d44, 0, 0, 22); return g; } // well
  if (k === 2) { const g = new THREE.Group(); box(g, 18, 18, 1, 0xe8e0d0, 0, 0, 0.5); upright(cyl(1, 22, 6), 0xffffff, 0, 0, 11, g); const u = new THREE.Mesh(new THREE.ConeGeometry(16 * Z, 6 * Z, 8), mat(pickR([0xd62828, 0x2f7a5a, 0xf2c230]))); u.rotation.x = PI / 2; u.position.z = 24 * Z; g.add(u); for (const x of [-7, 7]) { box(g, 6, 6, 1, 0xf2ede0, x, 0, 9); box(g, 1, 1, 8, 0x3a3d44, x, 0, 4.5); } return g; } // café table
  return VeniceHouse(k);
}
function Landmark() { // one of a few famous buildings, kept low
  const g = new THREE.Group(), r = rand();
  if (r < 0.34) { // palace with pink-and-white arches
    box(g, 40, 36, 12, 0xf2ede0, 0, 0, 6); for (const x of [-15, -5, 5, 15]) box(g, 5, 1, 9, 0x6a5a4a, x, -18.2, 6, { ns: 1 });
    box(g, 40, 36, 16, 0xe8b8b0, 0, 0, 20); for (let x = -16; x <= 16; x += 4) box(g, 1.6, 1, 1.6, 0xf2ede0, x, -18.2, 22, { ns: 1 });
    box(g, 42, 38, 2, 0xf2ede0, 0, 0, 29);
  } else if (r < 0.67) { // domed church
    box(g, 36, 36, 16, 0xf2ede0, 0, 0, 8); box(g, 10, 1, 12, 0xd9cfbd, 0, -18.2, 8, { ns: 1 });
    const d = new THREE.Mesh(new THREE.SphereGeometry(13 * Z, 14, 8, 0, PI * 2, 0, PI / 2), mat(0xd8d4c8)); d.rotation.x = PI / 2; d.position.z = 16 * Z; g.add(d);
    upright(cyl(3, 6, 8), 0xf2ede0, 0, 0, 31, g); upright(cyl(1, 4, 6), 0xd9a520, 0, 0, 36, g);
  } else { // clock tower (short)
    box(g, 26, 26, 30, 0xe8dcc8, 0, 0, 15); upright(cyl(7, 1, 18), 0x2b4f8e, 0, -13.4, 22, g).rotation.x = 0; box(g, 10, 1.6, 1, 0xd9a520, 0, -14.2, 22, { ns: 1 });
    box(g, 28, 28, 3, 0xd9cfbd, 0, 0, 31.5); for (const x of [-7, 7]) box(g, 4, 4, 6, 0x6b5a3a, x, 0, 36);
  }
  return g;
}
function Vespa() { // a scooter with its rider
  const t = new THREE.Group(), c = pickR([0x7ac8c8, 0xd62828, 0xf2d27a, 0xf2ede0, 0x8fd08a]);
  for (const x of [-10, 10]) { const w = new THREE.Mesh(cyl(4, 2.4, 12), mat(0x1d1d26)); w.position.set(x * Z, 0, 4 * Z); t.add(w); }
  box(t, 14, 9, 8, c, -6, 0, 9); box(t, 6, 8, 3, c, 9, 0, 6); box(t, 3, 7, 12, c, 11, 0, 13); box(t, 2, 14, 1.4, 0xc9ced6, 11, 0, 19.5); box(t, 2, 3, 3, 0xfff3b0, 13, 0, 17, { m: { emissive: 0xa09000 }, ns: 1 });
  box(t, 10, 8, 2, 0x5a3a22, -5, 0, 14);
  const r = person(new THREE.Group(), 'ride'), sh = pickR(CLOTHES), pa = pickR([0x2b4f8e, 0x3a3d44, 0xc9b48a, 0x1d1d26]); r.position.set(-4 * Z, 0, 15 * Z); t.add(r); // the rider sits on the seat
  for (const sy of [-2, 2]) { box(r, 8, 3, 3, pa, 3.4, sy, 0.6); box(r, 2.8, 2.8, 6, pa, 7, sy, -2.6); box(r, 3.6, 3, 1.6, 0x3a2a1a, 7.8, sy, -5.4); } // thighs forward, feet on the floorboard
  box(r, 5, 7, 8, sh, 0.6, 0, 5.4); for (const sy of [-4, 4]) { const ar = box(r, 10, 2, 2, sh, 6, sy, 7.4); ar.rotation.y = 0.25; }
  box(r, 5, 5, 5, pickR(SKIN_TONES), 1, 0, 11.6); box(r, 5.2, 5.2, 1.6, pickR([0x1d1d26, 0x3a2a1a, 0x6b4a2e, 0xe8c86a]), 1, 0, 14.6);
  if (rand() < 0.5) box(r, 6, 6, 3, 0xf2ede0, 1, 0, 15, { ns: 1 });                                                                          // a helmet
  t.userData.len = 30 * Z; t.userData.kind = 'vespa';
  return t;
}
function Tourists(o = {}) { // a crowd of tourists, cameras out
  const g = new THREE.Group(), n = o.big ? 7 : 3, sway = [];
  for (let i = 0; i < n; i++) sway.push(walker(g, -i * 11 + (n - 1) * 5.5 + (rand() - 0.5) * 3, ((i % 3) - 1) * 10, { hat: rand() < 0.4 ? pickR([0xffffff, 0xd62828, 0x2b8ff0, 0xe8d08a]) : null, cam: rand() < 0.5 }));
  if (o.big) { box(g, 1, 1, 30, 0x3a3d44, (n - 1) * 5.5 + 4, 0, 15); box(g, 8, 1, 6, 0xffc233, (n - 1) * 5.5 + 4, 0, 30); } // guide's flag
  g.userData.len = (n * 11 + 6) * Z; g.userData.kind = 'tourists'; g.userData.bob = 0.4; g.userData.sway = sway;
  return g;
}
function VeniceTrain() { // sleek red high-speed train with a white stripe, riding a single beam
  const t = new THREE.Group(), R = 0xc8102e;
  const nose = new THREE.Group(); t.add(nose);
  box(t, 40, 22, 18, R, 4, 0, 19); box(t, 40.4, 22.4, 3, 0xffffff, 4, 0, 12, { ns: 1 }); box(t, 40.4, 22.4, 2, 0x2a2c33, 4, 0, 9.5, { ns: 1 });
  const n1 = box(t, 22, 20, 12, R, 30, 0, 16); const n2 = box(t, 12, 16, 8, R, 44, 0, 14); box(t, 10, 18, 5, 0x1d2a3a, 34, 0, 23, { ns: 1 }); box(t, 6, 14, 3, 0xffffff, 48, 0, 11, { ns: 1 });
  box(t, 2, 4, 2, 0xfff3b0, 50.4, -4, 14, { m: { emissive: 0xc0b000 }, ns: 1 }); box(t, 2, 4, 2, 0xfff3b0, 50.4, 4, 14, { m: { emissive: 0xc0b000 }, ns: 1 });
  for (let k = 0; k < 4; k++) box(t, 7, 22.6, 5, 0x1d2a3a, -12 + k * 9, 0, 21, { ns: 1 });
  let cx = -16;
  for (let i = 0; i < 4; i++) {
    const mid = cx - 22;
    box(t, 4, 18, 14, 0x2a2c33, cx + 1, 0, 18);
    box(t, 42, 22, 18, R, mid, 0, 19); box(t, 42.4, 22.4, 3, 0xffffff, mid, 0, 12, { ns: 1 }); box(t, 42.4, 22.4, 2, 0x2a2c33, mid, 0, 9.5, { ns: 1 });
    box(t, 38, 22.6, 5, 0x1d2a3a, mid, 0, 21, { ns: 1 });
    cx -= 46;
  }
  t.userData.front = 52 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 1.6;
  return t;
}
function Gondola() { // long black gondola with its gondolier (you can ride it)
  const g = new THREE.Group();
  box(g, 40, 12, 4, 0x1d1d26, 0, 0, 1); box(g, 8, 8, 4, 0x1d1d26, 22, 0, 4); box(g, 4, 6, 6, 0x1d1d26, 25, 0, 8); box(g, 2, 7, 2, 0xd9cfbd, 27, 0, 12); // the iron prow
  box(g, 8, 6, 4, 0x1d1d26, -22, 0, 4);
  box(g, 10, 10, 3, 0xa8102a, 4, 0, 3.8); box(g, 2, 10, 5, 0xd9a520, 9, 0, 5);
  const up = new THREE.Group(); g.add(up); // the gondolier and his oar: he ducks under bridges
  const gd = person(walker(up, -18, 0, { shirt: 0xffffff, pants: 0x1d1d26, hat: 0xe8d08a }), 'row'); gd.position.z = 3 * Z;
  for (let k = 0; k < 3; k++) box(up, 5.2, 7.2, 1.4, 0x1d3a8a, -18, 0, 13 + k * 3, { ns: 1 }); // striped shirt
  const oar = box(up, 1.2, 1.2, 34, 0x8a5a2e, -14, -6, 14); oar.rotation.x = 0.5;
  g.userData.phase = rand() * 6; g.userData.duck = up; g.userData.oar = oar; g.userData.noSpin = 1;
  return g;
}
const BR_TOP = 15, BR_ARCH = 10; // top of the bridge's hump and of the arch under it (above the canal)
const brDeck = y => Math.round((6 + (BR_TOP - 6) * Math.cos(PI * Math.min(Math.abs(y), 22) / 44)) * 2) / 2;
const brArch = y => Math.abs(y) >= 16 ? -6 : Math.round(BR_ARCH * Math.sqrt(1 - (y / 16) ** 2) * 2) / 2;
function Bridge() { // humped stone footbridge with an arch the gondolas pass under (stand on top of it)
  const g = new THREE.Group(), S = 0xf2ede0, E = 0xd9cfbd;
  for (let y = -21; y <= 21; y += 2) {
    const top = brDeck(y), bot = Math.max(-6, brArch(y));
    box(g, 38, 2, top - bot, S, 0, y, (top + bot) / 2);
    for (const s of [-1, 1]) box(g, 2.4, 2, 5, E, s * 18, y, top + 2.5, { ns: 1 });                    // low wall along each edge
    if (bot > -6) box(g, 38.6, 2, 1.4, E, 0, y, bot + 0.7, { ns: 1 });                                  // the arch's stone rim
  }
  return g;
}
function Gull() { // Venice "too slow" grabber
  const e = new THREE.Group();
  box(e, 10, 16, 8, 0xf6f6f6, 0, 0, 0); box(e, 7, 7, 6, 0xf6f6f6, 0, 9, 3); box(e, 2, 5, 1.6, 0xf2c230, 0, 13.5, 2);
  for (const x of [-2.4, 2.4]) box(e, 1, 1, 1, 0x1d1d26, x, 11, 4.4, { ns: 1 });
  box(e, 8, 5, 3, 0x9aa3ae, 0, -9, 1);
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 26, 10, 1.4, 0xb9c2cc, s * 13, 0, 0); box(w, 6, 10, 1.6, 0x2a2c33, s * 25, 0, 0); e.add(w); }
  wl.position.x = -4 * Z; wr.position.x = 4 * Z; e.userData.w = [wl, wr];
  for (const x of [-2.4, 2.4]) { box(e, 1.4, 1.4, 6, 0xf2a030, x, -1, -7); box(e, 3.4, 4, 1, 0xf2a030, x, 0, -10.4); }
  e.visible = false; return e;
}
function SanMarco() { // behind the start: the square with its brick bell tower
  const g = new THREE.Group(), birds = [];
  for (let i = -6; i < 6; i++) for (let j = -3; j < 3; j++) box(g, 40, 40, 1, (i + j) & 1 ? 0xd9cfbd : 0xc9bfac, i * 40 + 20, j * 40 + 20, 0.5, { ns: 1 });
  for (let x = -230; x <= 230; x += 40) for (const y of [-130]) { box(g, 36, 22, 30, 0xe8dcc8, x, y, 15); for (const z of [8, 22]) box(g, 8, 1, 9, 0x6a5a4a, x, y + 11.2, z, { ns: 1 }); } // arcades along one side
  // bell tower: brick shaft, white belfry, green pointed roof, golden angel
  const T = new THREE.Group(); T.position.set(160 * Z, 40 * Z, 0); g.add(T);
  box(T, 26, 26, 90, 0xa8442e, 0, 0, 45); for (const z of [20, 45, 70]) box(T, 27, 27, 1.2, 0x8a3422, 0, 0, z, { ns: 1 });
  for (const x of [-8, 0, 8]) box(T, 2, 27, 80, 0x9a3c28, x, 0, 44, { ns: 1 });
  box(T, 28, 28, 4, 0xf2ede0, 0, 0, 92); box(T, 24, 24, 14, 0xf2ede0, 0, 0, 101); for (const x of [-6, 0, 6]) box(T, 3.4, 24.6, 9, 0x3a3226, x, 0, 101, { ns: 1 });
  box(T, 26, 26, 3, 0xf2ede0, 0, 0, 109.5); box(T, 22, 22, 10, 0xa8442e, 0, 0, 116);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(15 * Z, 34 * Z, 4), mat(0x5a9a7a)); sp.rotation.x = PI / 2; sp.rotation.y = PI / 4; sp.position.z = 138 * Z; T.add(sp);
  box(T, 3, 3, 6, 0xd9a520, 0, 0, 158, { m: { emissive: 0x5a4000 } });
  // basilica front (low) with domes and golden arches
  const B = new THREE.Group(); B.position.set(-90 * Z, 60 * Z, 0); g.add(B);
  box(B, 110, 30, 30, 0xf2ede0, 0, 0, 15); for (let x = -40; x <= 40; x += 20) { box(B, 14, 1, 18, 0xd9a520, x, -15.2, 12, { ns: 1, m: { emissive: 0x3a2a00 } }); box(B, 10, 1.2, 14, 0x2b4f8e, x, -15.4, 12, { ns: 1 }); }
  for (const x of [-40, 0, 40]) { const d = new THREE.Mesh(new THREE.SphereGeometry(12 * Z, 12, 8, 0, PI * 2, 0, PI / 2), mat(0x9ab0a8)); d.rotation.x = PI / 2; d.position.set(x * Z, 0, 30 * Z); B.add(d); upright(cyl(1, 6, 6), 0xd9a520, x, 0, 45, B); }
  for (let k = 0; k < 10; k++) { const p = new THREE.Group(); box(p, 4, 6, 4, 0x8a939f, 0, 0, 2); box(p, 3, 3, 3, 0x6b7380, 0, 3, 5); box(p, 1, 2, 1, 0xf2a030, 0, 5, 5, { ns: 1 }); p.position.set((rand() - 0.5) * 300 * Z, (rand() - 0.5) * 120 * Z, 1 * Z); g.add(p); birds.push(p); } // pigeons
  g.userData.update = () => { const t = performance.now(); birds.forEach((b, i) => { b.position.z = (1 + Math.max(0, Math.sin(t * 0.008 + i * 2)) * 3) * Z; b.rotation.z = Math.sin(t * 0.0006 + i) * 2; }); };
  return g;
}

/* ================= Pharaoh's Pyramid (maze) ================= */
let GLYPH_TEX = null;
function glyphTex() { // sandstone with four big carved hieroglyphs (sized for the wall's front)
  if (GLYPH_TEX) return GLYPH_TEX;
  const c = document.createElement('canvas'); c.width = 256; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = '#d9b77a'; x.fillRect(0, 0, 256, 112);
  x.fillStyle = '#2b5fb8'; x.fillRect(0, 0, 256, 10); x.fillStyle = '#d9a520'; x.fillRect(0, 10, 256, 4); x.fillStyle = '#b8955a'; x.fillRect(0, 104, 256, 8);
  const ink = ['#2b5fb8', '#a83a2a', '#1d1d26', '#3a7a4a'];
  const draw = (k, cx, cy, col) => {
    x.fillStyle = x.strokeStyle = col; x.lineWidth = 6; x.lineCap = 'round';
    if (k === 0) { x.beginPath(); x.ellipse(cx, cy, 22, 11, 0, 0, PI * 2); x.stroke(); x.beginPath(); x.arc(cx, cy, 6, 0, PI * 2); x.fill(); x.beginPath(); x.moveTo(cx - 6, cy + 11); x.lineTo(cx - 12, cy + 28); x.stroke(); } // eye
    else if (k === 1) { x.beginPath(); x.arc(cx, cy - 16, 10, 0, PI * 2); x.stroke(); x.fillRect(cx - 3, cy - 6, 6, 36); x.fillRect(cx - 16, cy - 2, 32, 6); } // ankh
    else if (k === 2) { x.beginPath(); x.ellipse(cx - 2, cy + 6, 18, 10, 0, 0, PI * 2); x.fill(); x.fillRect(cx + 10, cy - 20, 7, 22); x.beginPath(); x.arc(cx + 14, cy - 22, 7, 0, PI * 2); x.fill(); x.fillRect(cx + 18, cy - 24, 10, 4); x.fillRect(cx - 18, cy + 14, 4, 14); x.fillRect(cx - 4, cy + 14, 4, 14); } // bird
    else { x.beginPath(); x.arc(cx, cy - 4, 15, 0, PI * 2); x.stroke(); x.beginPath(); x.arc(cx, cy - 4, 5, 0, PI * 2); x.fill(); for (const w of [-16, 0, 16]) { x.beginPath(); x.moveTo(cx + w - 7, cy + 24); x.lineTo(cx + w, cy + 17); x.lineTo(cx + w + 7, cy + 24); x.stroke(); } } // sun over water
  };
  [0, 1, 2, 3].forEach((k, i) => draw(k, 34 + i * 63, 58, ink[i]));
  return (GLYPH_TEX = new THREE.CanvasTexture(c));
}
function GlyphWall() { // a low sandstone wall carved with hieroglyphs (or a short column)
  const g = new THREE.Group();
  if (rand() < 0.12) { upright(cyl(9, 22, 12), 0xd9b77a, 0, 0, 13, g); box(g, 24, 24, 3, 0xc9a56a, 0, 0, 1.5); box(g, 22, 22, 3, 0xc9a56a, 0, 0, 25.5); for (const z of [8, 16]) upright(cyl(9.3, 1.4, 12), 0x2b5fb8, 0, 0, z, g, { ns: 1 }); return g; }
  box(g, 42, 38, 20, 0xd9b77a, 0, 0, 10);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(42 * Z, 18 * Z), new THREE.MeshLambertMaterial({ map: glyphTex() })); face.rotation.x = PI / 2; face.position.set(0, -19.15 * Z, 10 * Z); g.add(face);
  box(g, 44, 40, 2.4, 0xc9a56a, 0, 0, 21.2);
  return g;
}
function PyramidThing(k) {
  const g = new THREE.Group();
  if (k === 3) { if (rand() < 0.2) { for (let i = 0; i < 6; i++) { const s = box(g, 1, 1, 16 + (i % 3) * 4, 0x4a8a3a, (i - 2.5) * 2, (i % 2) * 2, 9 + (i % 3) * 2); s.rotation.y = (i - 2.5) * 0.12; box(g, 4, 4, 2, 0x6aa84a, (i - 2.5) * 2.6, (i % 2) * 2, 18 + (i % 3) * 4); } return g; } return SandRock(); } // papyrus (rare)
  if (k === 1) { upright(cyl(7, 16, 10), 0xc0703a, 0, 0, 9, g); upright(cyl(4, 4, 10), 0xc0703a, 0, 0, 19, g); upright(cyl(7.3, 2, 10), 0x2b5fb8, 0, 0, 12, g, { ns: 1 }); return g; } // urn
  if (k === 2) { box(g, 10, 10, 4, 0xc9a56a, 0, 0, 2); box(g, 6, 6, 22, 0xd9b77a, 0, 0, 15); const p = new THREE.Mesh(new THREE.ConeGeometry(4.4 * Z, 6 * Z, 4), mat(0xd9a520)); p.rotation.x = PI / 2; p.rotation.y = PI / 4; p.position.z = 29 * Z; g.add(p); return g; } // little obelisk
  box(g, 24, 20, 8, 0xe0c890, 0, 0, 4); box(g, 14, 12, 5, 0xe8d4a0, 2, 1, 10); return g; // sand pile
}
function Boulder() { // a big round stone rolling down the corridor
  const g = new THREE.Group(), r = new THREE.Group(); g.add(r);
  const s = new THREE.Mesh(new THREE.IcosahedronGeometry(14 * Z, 1), mat(0x9a8a70)); s.castShadow = true; r.add(s);
  r.position.z = 14 * Z; g.userData.roll = r; g.userData.len = 28 * Z; g.userData.kind = 'boulder';
  return g;
}
function MummyWalk(o = {}) { // shuffling mummies, arms out
  const g = new THREE.Group(), n = o.row ? 3 : 1, B = [0xe8e0c8, 0xd9cfb0, 0xcfc4a2];
  for (let i = 0; i < n; i++) {
    const m = walker(g, -i * 18 + (n - 1) * 9, ((i % 2) - 0.5) * 6, { shirt: B[0], pants: B[1], skin: B[2] });
    for (let k = 0; k < 4; k++) box(m, 5.4, 7.4, 1, B[k % 3], 0, 0, 9 + k * 3.4, { ns: 1 });
    box(m, 8, 2.4, 2.4, B[1], 4, -3, 15); box(m, 8, 2.4, 2.4, B[1], 4, 3, 15); // arms out in front
    box(m, 1, 1.4, 1, 0x7affb0, 2.6, -1.2, 19, { ns: 1, m: { emissive: 0x20a050 } });
  }
  g.userData.len = (n * 18 + 4) * Z; g.userData.kind = 'mummywalk'; g.userData.bob = 0.6;
  return g;
}
function FloatSkeleton() { // a skeleton floating on its back on the river of the dead (you can stand on it)
  const g = new THREE.Group(), Bn = 0xf2ead8;
  box(g, 30, 10, 2, 0x5a3a22, 0, 0, -0.5); // old coffin lid underneath
  box(g, 7, 7, 5, Bn, 12, 0, 2.5); box(g, 2, 1, 2, 0x1d1d26, 15.6, -1.6, 3.5, { ns: 1 }); box(g, 2, 1, 2, 0x1d1d26, 15.6, 1.6, 3.5, { ns: 1 });
  for (let k = 0; k < 4; k++) box(g, 2, 10, 1.6, Bn, 5 - k * 3, 0, 2.6); box(g, 14, 1.6, 1.6, Bn, 0, 0, 2.2);
  for (const y of [-2.4, 2.4]) { box(g, 12, 1.6, 1.4, Bn, -12, y, 2); box(g, 10, 1.4, 1.4, Bn, 3, y * 2.6, 2); }
  g.userData.phase = rand() * 6;
  return g;
}
function Scarab(o = {}) { // a black scarab beetle with flapping wing cases
  const g = new THREE.Group(), K = 0x16161c, S = 0x2e2e3a;
  box(g, 10, 9, 4, K, 0, 0, 1); box(g, 10.4, 0.6, 4.2, S, 0, 0, 1.4, { ns: 1 });                 // body with the centre seam
  box(g, 4, 7, 3, K, 6, 0, 1.2); box(g, 3, 6, 2, S, 8.4, 0, 1.4);                                   // thorax and head
  for (const s of [-1, 1]) { const p = box(g, 4, 1.2, 1.2, K, 10.6, s * 2.2, 1.2); p.rotation.z = s * 0.5; }      // little pincers
  for (const x of [-3, 1, 5]) for (const s of [-1, 1]) { const l = box(g, 1.2, 6, 1, K, x, s * 6.4, -0.4); l.rotation.x = s * 0.5; } // six legs
  box(g, 2.4, 1, 1.2, 0x4a6a8a, 3, -3.4, 3.2, { ns: 1, m: { emissive: 0x0a1a2a } });              // blue-green sheen
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 9, 5, 0.6, 0x2a2a36, -1, s * 2.5, 3.6); box(w, 8, 6, 0.4, 0x8a8aa0, -2, s * 5, 3.8, { m: { transparent: true, opacity: 0.45, depthWrite: false } }); g.add(w); }
  g.userData.flap = [wl, wr]; g.userData.face = 1;
  if (o.scale) g.scale.setScalar(o.scale);
  return g;
}
function ScarabSwarm() { // a fast swarm of scarab beetles scuttling across the floor
  const g = new THREE.Group(), legs = [];
  for (let k = 0; k < 6; k++) { const b = Scarab({ scale: 1.2 }); b.position.set((-k * 9 + 22) * Z, ((k % 3) - 1) * 9 * Z, 1 * Z); g.add(b); legs.push(b); }
  g.userData.len = 64 * Z; g.userData.kind = 'swarm'; g.userData.bob = 0.3; g.userData.scuttle = legs;
  return g;
}
function VoidUnit() { // a hidden pit: the floor looks normal, then cracks, trickles sand and falls away
  const p = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0xd0b67c, emissive: 0 }), plates = [];
  box(p, 38, 36, 1, 0x050308, 0, 0, -0.2, { ns: 1 });
  for (const [x, y] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) { const t = new THREE.Group(); box(t, 18, 17, 2, 0xd0b67c, 0, 0, 0); t.position.set(x * Z, y * Z, 0.4 * Z); p.add(t); plates.push([t, x, y]); }
  const crack = box(p, 30, 1, 0.3, 0, 0, 0, 1.6, { mat: lm, ns: 1 }); const crack2 = box(p, 1, 28, 0.3, 0, 0, 0, 1.6, { mat: lm, ns: 1 });
  p.userData.lm = lm; p.userData.snd = 'bump';
  p.userData.T = { warn: 1000, slam: 220, hold: 900, back: 350 };
  p.userData.pose = v => { crack.visible = crack2.visible = v > 0.97; plates.forEach(([t, x, y]) => { t.position.z = (0.4 - 40 * (1 - v)) * Z; t.rotation.x = (1 - v) * 0.6 * Math.sign(y); t.visible = v > 0.05; }); };
  return p;
}
/* ================= start scenes: farm, Old West town, snowy city ================= */
function signPlane(p, text, w, h, bg, fg, x, y, z) { // a painted sign facing the camera
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const k = c.getContext('2d');
  k.fillStyle = '#' + bg.toString(16).padStart(6, '0'); k.fillRect(0, 0, c.width, c.height);
  let px = Math.round(c.height * 0.62); const setF = () => { k.font = px + 'px "Lilita One", Impact, sans-serif'; }; setF();
  while (k.measureText(text).width > 232 && px > 8) { px--; setF(); } // shrink to fit, never squash
  k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#' + fg.toString(16).padStart(6, '0'); k.fillText(text, 128, c.height * 0.54);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * Z, h * Z), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c) }));
  m.rotation.x = PI / 2; m.position.set(x * Z, y * Z, z * Z); p.add(m); return m;
}
function artPlane(p, w, h, draw, x, y, z) { // a painted board facing the camera; draw(ctx, W, H) paints it
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.max(32, Math.round(256 * h / w)); draw(c.getContext('2d'), c.width, c.height);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * Z, h * Z), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  m.rotation.x = PI / 2; m.position.set(x * Z, y * Z, z * Z); p.add(m); return m;
}
function townSign(g, name, w, h, x) { // each shop in the Old West town gets its own kind of sign
  const txt = (k, s, f, col, X, Y, outline) => { k.font = f; k.textAlign = 'center'; k.textBaseline = 'middle'; if (outline) { k.lineWidth = outline[0]; k.strokeStyle = outline[1]; k.strokeText(s, X, Y); } k.fillStyle = col; k.fillText(s, X, Y); };
  const star = (k, cx, cy, r, col) => { k.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; k.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } k.closePath(); k.fillStyle = col; k.fill(); k.strokeStyle = '#7a5a10'; k.lineWidth = 3; k.stroke(); };
  if (name === 'SALOON') { // red board, gold curly letters, gold frame, a lantern each side
    artPlane(g, w - 2, 9, (k, W, H) => { k.fillStyle = '#7a1414'; k.fillRect(0, 0, W, H); k.strokeStyle = '#e8b830'; k.lineWidth = 8; k.strokeRect(6, 6, W - 12, H - 12); txt(k, 'Saloon', 'italic bold ' + Math.round(H * 0.62) + 'px Georgia, serif', '#ffd23f', W / 2, H * 0.55, [5, '#3a0a0a']); }, x, -8.4, h + 3.5);
    for (const s of [-1, 1]) { box(g, 3, 3, 4, 0xffc84a, x + s * (w / 2 - 2), -10, h - 2, { m: { emissive: 0xa06a00 }, ns: 1 }); box(g, 3.6, 3.6, 1, 0x2a1a12, x + s * (w / 2 - 2), -10, h + 0.5, { ns: 1 }); }
  } else if (name === 'GENERAL STORE') { // cream board in two lines with plain black lettering
    artPlane(g, w - 3, 10, (k, W, H) => { k.fillStyle = '#f4ead0'; k.fillRect(0, 0, W, H); k.fillStyle = '#5a3a22'; k.fillRect(0, 0, W, 5); k.fillRect(0, H - 5, W, 5); txt(k, 'GENERAL', 'bold ' + Math.round(H * 0.34) + 'px "Courier New", monospace', '#1d1d1d', W / 2, H * 0.32); txt(k, 'STORE', 'bold ' + Math.round(H * 0.34) + 'px "Courier New", monospace', '#1d1d1d', W / 2, H * 0.7); }, x, -8.4, h + 4);
  } else if (name === 'SHERIFF') { // a big gold star badge over a short dark plank
    artPlane(g, w - 8, 5, (k, W, H) => { k.fillStyle = '#2a1a10'; k.fillRect(0, 0, W, H); txt(k, 'SHERIFF', 'bold ' + Math.round(H * 0.7) + 'px Impact, sans-serif', '#f2d28a', W / 2, H * 0.55); }, x, -8.4, h + 1.5);
    artPlane(g, 9, 9, (k, W, H) => { star(k, W / 2, H / 2, W * 0.46, '#f2c230'); k.beginPath(); k.arc(W / 2, H / 2, W * 0.12, 0, PI * 2); k.fillStyle = '#c9961a'; k.fill(); }, x, -8.5, h + 7.5);
  } else if (name === 'BANK') { // carved stone with a triangular pediment above
    artPlane(g, w - 4, 6, (k, W, H) => { k.fillStyle = '#d9ccb4'; k.fillRect(0, 0, W, H); k.strokeStyle = '#8a7a5a'; k.lineWidth = 4; k.strokeRect(4, 4, W - 8, H - 8); txt(k, 'B A N K', Math.round(H * 0.6) + 'px "Times New Roman", serif', '#5a4a2a', W / 2, H * 0.56); }, x, -8.4, h + 3);
    for (let i = 0; i < 4; i++) box(g, w - 4 - i * 8, 2.2, 2, 0xd9ccb4, x, -7.4, h + 9 + i * 2);
    for (const s of [-1, 1]) box(g, 3, 2.6, h - 2, 0xe8dcc6, x + s * (w / 2 - 3), -9, (h - 2) / 2);
  } else { // HOTEL: a tall blue sign hanging off the corner, letters stacked
    artPlane(g, 7, 24, (k, W, H) => { k.fillStyle = '#1d3a6a'; k.fillRect(0, 0, W, H); k.strokeStyle = '#ffffff'; k.lineWidth = 10; k.strokeRect(8, 8, W - 16, H - 16); [...'HOTEL'].forEach((c, i) => txt(k, c, 'bold ' + Math.round(W * 0.62) + 'px Arial, sans-serif', '#ffffff', W / 2, H * (0.16 + i * 0.17))); }, x + w / 2 + 2, -12, h - 4);
    box(g, 10, 1, 1, 0x2a1a12, x + w / 2 + 2, -12, h + 8.6, { ns: 1 });
  }
}
function stepRoof(p, w, d, h, c, x, y, z, steps = 4) { for (let i = 0; i < steps; i++) box(p, w, d * (1 - i / steps), h / steps, c, x, y, z + (i + 0.5) * h / steps); } // a stepped (voxel) pitched roof, ridge along x
function FarmStart() { // a little farm behind the start
  const g = new THREE.Group(), bob = [];
  // red barn with white trim and a gambrel roof
  box(g, 44, 32, 24, 0xb3332e, -95, 0, 13);
  for (const [d, z] of [[36, 26.5], [32, 29.5], [26, 32.5], [18, 35.5], [9, 38.5]]) box(g, 46, d, 3, 0x5a2e2a, -95, 0, z); // gambrel roof
  box(g, 18, 1, 18, 0xffffff, -95, -16.4, 10); box(g, 15, 1.2, 15, 0xb3332e, -95, -16.6, 10);
  for (const s of [-1, 1]) { const b = box(g, 2, 1.4, 21, 0xffffff, -95, -16.8, 10); b.rotation.y = s * 0.78; }
  box(g, 9, 1, 7, 0xffffff, -95, -16.4, 29); box(g, 6.5, 1.2, 4.5, 0x3a1a16, -95, -16.6, 29);
  for (const x of [-117, -73]) box(g, 2, 33, 24, 0xffffff, x, 0, 13, { ns: 1 });
  // silo
  upright(cyl(8, 46, 14), 0xa8b4c2, -60, 6, 23, g); const dome = new THREE.Mesh(new THREE.SphereGeometry(8 * Z, 14, 8, 0, PI * 2, 0, PI / 2), mat(0x8a96a6)); dome.rotation.x = PI / 2; dome.position.set(-60 * Z, 6 * Z, 46 * Z); g.add(dome);
  for (let z = 8; z < 46; z += 9) upright(cyl(8.3, 1, 14), 0x7a8696, -60, 6, z, g, { ns: 1 });
  // white farmhouse with porch and chimney
  box(g, 34, 24, 18, 0xf4f1e8, 40, 6, 9); stepRoof(g, 38, 28, 12, 0x5a6270, 40, 6, 18, 4);
  box(g, 4, 4, 10, 0xa0503a, 50, 10, 30);
  box(g, 34, 8, 1.5, 0x8a6a4a, 40, -10, 1); box(g, 36, 9, 1.4, 0x5a6270, 40, -10, 14); for (const x of [25, 40, 55]) box(g, 1.4, 1.4, 13, 0xffffff, x, -13.5, 7.5);
  box(g, 6, 1, 10, 0x6a4a3a, 40, -6.4, 5); for (const x of [29, 51]) { box(g, 7, 1, 6, 0xbfe2ff, x, -6.4, 10); box(g, 8, 1.2, 1, 0xffffff, x, -6.5, 13.4, { ns: 1 }); }
  // fenced pen with animals
  for (let x = -64; x <= 16; x += 10) for (const y of [-54, -6]) box(g, 2, 2, 8, 0xe8e0d0, x, y, 4);
  for (const y of [-54, -6]) for (const z of [3.5, 7]) box(g, 82, 1.2, 1.4, 0xe8e0d0, -24, y, z);
  for (const x of [-65, 17]) for (const z of [3.5, 7]) box(g, 1.2, 48, 1.4, 0xe8e0d0, x, -30, z);
  for (const [mk, x, y, r, sc] of [[Cow, -50, -20, 0.4, 0.68], [Pig, -24, -42, -0.6, 0.58], [Sheep, 4, -22, 2.4, 0.58], [Chicken, 34, -62, 0.3, 0.5], [Chicken, -82, -44, 2.8, 0.5]]) { const a = mk(); a.position.set(x * Z, y * Z, 1 * Z); a.rotation.z = r; a.scale.setScalar(sc); g.add(a); bob.push(a); } // each animal has room of its own
  // crop field and hay bales
  for (let r = 0; r < 6; r++) { box(g, 50, 4, 1.2, 0x7a5a3a, 110, -28 + r * 10, 1.2, { ns: 1 }); for (let x = 0; x < 8; x++) box(g, 4, 4, 5 + ((x + r) % 3), r % 3 === 1 ? 0xe8c84a : 0x4caf50, 89 + x * 6, -28 + r * 10, 4); }
  for (const [x, y] of [[-140, -26], [-127, -30], [75, 28]]) { const h = new THREE.Mesh(cyl(6, 8, 12), mat(0xe8c86a)); h.rotation.z = PI / 2 + 0.3; h.position.set(x * Z, y * Z, 6 * Z); g.add(h); } // round hay bales
  // a little tractor
  const tr = new THREE.Group(); tr.position.set(72 * Z, -34 * Z, 0); g.add(tr);
  box(tr, 16, 10, 8, 0x3c9a3c, 2, 0, 9); box(tr, 8, 10, 10, 0x3c9a3c, -6, 0, 17); box(tr, 7, 9, 6, 0xbfe2ff, -6, 0, 19, { ns: 1 }); box(tr, 9, 11, 1.5, 0xffd23f, -6, 0, 23);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(cyl(7, 3, 14), mat(0x1d1d26)); w.position.set(-6 * Z, s * 7 * Z, 7 * Z); tr.add(w); const f = new THREE.Mesh(cyl(4, 2.4, 12), mat(0x1d1d26)); f.position.set(9 * Z, s * 6 * Z, 4 * Z); tr.add(f); }
  box(tr, 1.4, 1.4, 8, 0x555555, 6, -3, 17);
  for (const [x, y] of [[-150, 20], [140, 34], [-20, 30]]) { const t = Tree(1); t.position.set(x * Z, y * Z, 0); g.add(t); }
  g.userData.update = () => { const t = performance.now(); bob.forEach((m, i) => { if (m.userData.rig) m.userData.rig.rotation.x = Math.max(0, Math.sin(t * 0.0014 + i * 1.9)) * 0.25; }); };
  g.scale.setScalar(1.25); return g;
}
function WesternStart() { // an Old West town behind the start
  const g = new THREE.Group(), spin = [];
  const W = 0x8a5a32, Dk = 0x5a3a22;
  for (const [name, x, w, h, col, sgn] of [['SALOON', -120, 40, 26, 0x9a4a2a, 0xf2d28a], ['GENERAL STORE', -72, 44, 22, 0xb07a44, 0xfff3d6], ['SHERIFF', -28, 28, 20, 0x8a6a3a, 0xffd23f], ['BANK', 14, 34, 24, 0xc9b49a, 0x2a2a2a], ['HOTEL', 58, 36, 30, 0x7a5a8a, 0xfff3d6]]) {
    box(g, w, 24, h, col, x, 6, h / 2); stepRoof(g, w - 2, 24, 4, Dk, x, 6, h, 2);
    box(g, w + 2, 2, h + 9, col, x, -7, (h + 9) / 2);                                 // tall false front
    box(g, w + 2.6, 2.6, 2, Dk, x, -7, h + 9);
    townSign(g, name, w, h, x);
    box(g, w + 4, 10, 1.4, 0x9a7a52, x, -13, 1);                                      // boardwalk
    box(g, w + 4, 10, 1.4, Dk, x, -13, Math.min(h - 6, 16));                          // porch roof
    for (const px of [-w / 2 - 1, w / 2 + 1]) box(g, 1.6, 1.6, Math.min(h - 6, 16), W, x + px, -17, Math.min(h - 6, 16) / 2);
    box(g, 7, 1, 11, 0x2a1a12, x, -8.6, 6.5);
    if (name === 'SALOON') for (const s of [-1, 1]) box(g, 3.4, 1, 5, 0xc98a4a, x + s * 1.8, -9.2, 7);
    for (const s of [-1, 1]) box(g, 6, 1, 6, 0xbfe2ff, x + s * (w / 2 - 7), -8.6, 9);
  }
  // water tower
  for (const [dx, dy] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) box(g, 2, 2, 30, W, 108 + dx, 10 + dy, 15);
  upright(cyl(11, 16, 14), 0x8a5a32, 108, 10, 38, g); upright(cone(13, 8, 14), Dk, 108, 10, 50, g);
  for (const z of [33, 40]) upright(cyl(11.4, 1, 14), 0x3a3a3a, 108, 10, z, g, { ns: 1 });
  // windmill
  box(g, 3, 3, 44, 0x9aa5b1, -165, 4, 22); for (const z of [10, 26]) box(g, 10 - z / 5, 1, 1, 0x9aa5b1, -165, 4, z);
  const fan = new THREE.Group(); fan.position.set(-165 * Z, 1 * Z, 44 * Z); g.add(fan);
  for (let i = 0; i < 8; i++) { const b = box(fan, 2.4, 1, 12, 0xd9dee5, 0, 0, 6); const piv = new THREE.Group(); piv.rotation.y = i / 8 * PI * 2; piv.add(b); fan.add(piv); }
  box(g, 2, 10, 6, 0xd9dee5, -165, 8, 44); spin.push(fan);
  // wagon, barrels, hitching post, cacti, tumbleweed
  box(g, 20, 12, 6, 0x8a5a32, -55, -30, 8); const tarp = new THREE.Mesh(new THREE.CylinderGeometry(7 * Z, 7 * Z, 18 * Z, 12, 1, false, 0, PI), mat(0xf4efe2)); tarp.rotation.z = PI / 2; tarp.position.set(-55 * Z, -30 * Z, 11 * Z); g.add(tarp);
  for (const [x, y] of [[-63, -24], [-47, -24], [-63, -36], [-47, -36]]) { const w = new THREE.Mesh(cyl(4, 1.4, 10), mat(0x3a2414)); w.position.set(x * Z, y * Z, 4 * Z); g.add(w); }
  for (const [x, y] of [[-98, -20], [-95, -24], [36, -20]]) upright(cyl(3, 6, 10), 0x8a5a32, x, y, 3, g);
  box(g, 22, 1.4, 1.4, W, -10, -26, 7); for (const x of [-20, 0]) box(g, 1.6, 1.6, 8, W, x, -26, 4);
  for (const [x, y, k] of [[-145, -30, 1], [90, -30, 0], [140, 20, 1], [-180, 30, 0]]) { const c = Cactus(k); c.position.set(x * Z, y * Z, 0); g.add(c); }
  const tw = Tumbleweed(); tw.position.set(-150 * Z, -36 * Z, 5 * Z); g.add(tw);
  g.userData.update = dt => { for (const f of spin) f.rotation.y += 0.002 * (dt || 16); tw.position.x += 0.06 * (dt || 16); tw.rotation.y += 0.004 * (dt || 16); if (tw.position.x > 170 * Z) tw.position.x = -190 * Z; };
  g.scale.setScalar(1.25); return g;
}
function towerTex(wall, glass, lit, cols, rows) { // windows for a skyscraper
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d');
  k.fillStyle = '#' + wall.toString(16).padStart(6, '0'); k.fillRect(0, 0, 64, 128);
  const cw = 64 / cols, rh = 128 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { k.fillStyle = ((i * 7 + j * 3) % 5 === 0) ? lit : '#' + glass.toString(16).padStart(6, '0'); k.fillRect(i * cw + cw * 0.22, j * rh + rh * 0.2, cw * 0.56, rh * 0.6); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}
function SnowCity() { // a snowy New York–style skyline behind the start
  const g = new THREE.Group();
  const tower = (w, d, h, x, y, z, tex, col) => { const m = new THREE.Mesh(geo(w, d, h), new THREE.MeshLambertMaterial({ color: col || 0xffffff, map: tex })); m.position.set(x * Z, y * Z, (z + h / 2) * Z); g.add(m); box(g, w + 0.6, d + 0.6, 1.2, 0xffffff, x, y, z + h + 0.6, { ns: 1 }); return m; }; // with snow on top
  const lime = towerTex(0xcfc8b8, 0x4a5a6a, '#ffe9a0', 4, 10), brick = towerTex(0xa0563c, 0x3a4450, '#ffe9a0', 4, 8), glass = towerTex(0x8fb4d4, 0x5a86ad, '#e8f4ff', 5, 14), steel = towerTex(0xd9d6cf, 0x56606a, '#ffe9a0', 4, 12);
  // art-deco setback tower with a mast
  tower(30, 26, 60, -40, 10, 0, lime); tower(24, 20, 30, -40, 10, 60, lime); tower(17, 14, 18, -40, 10, 90, lime); tower(11, 9, 10, -40, 10, 108, lime);
  upright(cyl(3, 10, 10), 0xd9d6cf, -40, 10, 123, g); upright(cyl(1, 14, 8), 0xb8c0c8, -40, 10, 135, g);
  // tower with a shiny stepped crown and a needle
  tower(22, 22, 74, 20, 4, 0, steel);
  for (let i = 0; i < 5; i++) { const w = 18 - i * 3.2; box(g, w, w, 4.6, 0xdfe6ee, 20, 4, 76.3 + i * 4.6, { m: { emissive: 0x2a3038 } }); for (const s of [-1, 1]) box(g, w * 0.2, 0.6, 2.4, 0x1d2a3a, 20 + s * w * 0.22, 4 - w / 2 - 0.2, 76.3 + i * 4.6, { ns: 1 }); }
  upright(cone(2, 16, 8), 0xdfe6ee, 20, 4, 107, g);
  // tapered glass tower with a spire
  const tg = new THREE.Mesh(new THREE.CylinderGeometry(9 * Z, 17 * Z, 108 * Z, 4, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, map: glass })); tg.rotation.x = PI / 2; tg.rotation.y = PI / 4; tg.position.set(80 * Z, 14 * Z, 54 * Z); g.add(tg);
  upright(cyl(0.8, 20, 6), 0xd9dee5, 80, 14, 118, g);
  // a wedge-shaped corner building
  const wedge = new THREE.Mesh(new THREE.CylinderGeometry(16 * Z, 16 * Z, 34 * Z, 3, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, map: lime })); wedge.rotation.x = PI / 2; wedge.rotation.y = -PI / 2; wedge.position.set(-100 * Z, -10 * Z, 17 * Z); g.add(wedge);
  box(g, 26, 26, 1.2, 0xffffff, -100, -8, 34.6, { ns: 1 });
  // shorter blocks, each with a wooden water tank on the roof
  for (const [w, d, h, x, y, tx] of [[24, 20, 36, -140, 12, brick], [20, 18, 28, -10, -14, brick], [22, 20, 44, 120, 2, steel], [18, 16, 30, 50, -18, lime], [22, 20, 24, -75, 24, brick]]) {
    tower(w, d, h, x, y, 0, tx);
    for (const [dx, dy] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) box(g, 1, 1, 5, 0x3a3a3a, x + dx + 3, y + dy, h + 2.5);
    upright(cyl(4, 6, 10), 0x8a5a32, x + 3, y, h + 8, g); upright(cone(4.4, 3, 10), 0x5a3a22, x + 3, y, h + 12.5, g);
  }
  // snowy street with a yellow cab and lamp posts
  // an elevated subway line in front of the skyline, with a train running along it
  const TY = -48, TZ = 18;
  box(g, 640, 14, 3, 0x4a525c, 0, TY, TZ); box(g, 640, 14.6, 1.2, 0xffffff, 0, TY, TZ + 2.1, { ns: 1 });            // the track deck, snowy
  for (const y of [-4, 4]) box(g, 640, 1.2, 1.2, 0x8a939e, 0, TY + y, TZ + 2.4, { ns: 1 });                            // rails
  for (let x = -300; x <= 300; x += 40) { for (const y of [-6, 6]) box(g, 2.4, 2.4, TZ - 1.5, 0x3a424c, x, TY + y, (TZ - 1.5) / 2); box(g, 2.4, 14, 2, 0x3a424c, x, TY, TZ - 2); }
  const sub = new THREE.Group(); sub.position.set(40 * Z, TY * Z, (TZ + 3) * Z); g.add(sub);
  const win = towerTex(0xc9ced6, 0x2a3440, '#fff3c0', 6, 2);
  for (let k = 0; k < 4; k++) {
    const x = -k * 42, car = new THREE.Mesh(geo(40, 11, 11), new THREE.MeshLambertMaterial({ color: 0xffffff, map: win })); car.position.set(x * Z, 0, 6.5 * Z); sub.add(car);
    box(sub, 40.4, 11.4, 1.6, 0x7a3ab0, x, 0, 3.2, { ns: 1 }); box(sub, 40.4, 11.4, 1, 0xdfe4ea, x, 0, 12.4, { ns: 1 });   // purple stripe, roof
    for (const w of [-14, 14]) box(sub, 6, 11.6, 3, 0x2a2f36, x + w, 0, 1.5, { ns: 1 });                                       // wheel trucks
  }
  box(sub, 1, 8, 3, 0x1d2a3a, 20.4, 0, 9, { ns: 1 }); for (const y of [-3, 3]) box(sub, 1, 2, 2, 0xfff3b0, 20.6, y, 4.5, { m: { emissive: 0xc0b060 }, ns: 1 });
  g.userData.update = dt => { sub.position.x += 0.06 * (dt || 16); if (sub.position.x > 330 * Z) sub.position.x = -330 * Z; };
  return g;
}
function PyramidStart() { // three pyramids of different heights, far behind the start
  const g = new THREE.Group();
  for (const [x, y, h, w, col] of [[-140, 10, 110, 150, 0xf0dcae], [0, -30, 80, 115, 0xe8d2a0], [100, 20, 55, 80, 0xdcc290]]) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(w * 0.707 * Z, h * Z, 4, 1), new THREE.MeshPhongMaterial({ color: col, flatShading: true, shininess: 0 }));
    p.rotation.x = PI / 2; p.rotation.y = PI / 4; p.position.set(x * Z, y * Z, h / 2 * Z); g.add(p);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.707 * 0.09 * Z, h * 0.09 * Z, 4, 1), new THREE.MeshLambertMaterial({ color: 0xf2c230, emissive: 0x4a3200 }));
    cap.rotation.x = PI / 2; cap.rotation.y = PI / 4; cap.position.set(x * Z, y * Z, (h - h * 0.045 + 0.6) * Z); g.add(cap);
  }
  g.userData.update = () => {}; // still scenery (keeps it from being run as the volcano)
  return g;
}
function PharaohBoss() { // a giant golden pharaoh mask that spits scarabs
  const b = new THREE.Group(), G = 0xd9a520, Bl = 0x2b5fb8;
  box(b, 96, 40, 18, 0xc9a56a, 0, 0, 9); box(b, 98, 42, 3, G, 0, 0, 2);
  box(b, 44, 28, 44, G, 0, 6, 40);
  for (let k = 0; k < 6; k++) box(b, 44.4, 28.4, 2, Bl, 0, 6, 24 + k * 6, { ns: 1 });
  for (const s of [-1, 1]) { box(b, 10, 24, 40, G, s * 26, 8, 30); for (let k = 0; k < 5; k++) box(b, 10.4, 24.4, 2, Bl, s * 26, 8, 14 + k * 8, { ns: 1 }); }
  box(b, 30, 2, 26, 0xc0804a, 0, -8.6, 42); // face
  const eyes = new THREE.MeshLambertMaterial({ color: 0x331a00, emissive: 0 });
  for (const x of [-7, 7]) { box(b, 8, 1, 3, 0x1d1d26, x, -9.8, 48, { ns: 1 }); box(b, 4, 1.2, 2.4, 0, x, -10, 48, { mat: eyes, ns: 1 }); }
  box(b, 4, 2, 8, 0xb0703a, 0, -10, 41); box(b, 6, 4, 12, Bl, 0, -9, 26); // nose + beard
  box(b, 6, 4, 8, G, 0, -6, 66); box(b, 4, 4, 4, 0x3ccf6e, 0, -8, 70);   // cobra on the brow
  const tur = new THREE.Group(); tur.position.set(0, -12 * Z, 34 * Z); b.add(tur); box(tur, 8, 6, 4, 0x1d1d26, 0, -2, 0);
  b.userData.tur = tur; b.userData.eyes = eyes; b.userData.eyeCol = 0xffd23f;
  return b;
}
function Falcon() { // Pyramid "too slow" grabber
  const e = Eagle();
  e.traverse(o => { if (o.isMesh && o.material && o.material.color) { const c = o.material.color.getHex(); if (c === 0xf7f3ea || c === 0xffffff || c === 0xf2ede4) o.material = mat(0xd9a520); } });
  return e;
}

const WORLDS = [
  ['meadow', 'Meadow', 'Busy roads, train tracks and lily pad rivers', 0],
  ['winter', 'Winter Wonderland', 'Snow plows, arctic trains and floating ice', 200],
  ['desert', 'Desert', 'Cacti, oil tankers and long freight trains', 300],
  ['space', 'Outer Space', 'Moon buggies, shuttles, craters and rockets', 500],
  ['rainforest', 'Tropical Rainforest', 'Jeeps, log trains, canoes and a smoking volcano', 400],
  ['savanna', 'African Savanna', 'Safari trucks, elephant stampedes and wildfires', 250],
  ['venice', 'Venice', 'Canals, gondolas, Vespas and a high-speed train', 300],
  ['cannery', 'Crossy Cannery', 'A box maze of conveyors, presses and forklifts', 100],
  ['mansion', 'Haunted Mansion', 'A spooky maze of ghosts, trapdoors and armor', 100],
  ['pyramid', "Pharaoh's Pyramid", 'A tomb maze of boulders, mummies and scarabs', 100],
  ['workshop', 'Toy Workshop', 'A toy maze of soldiers, trains and mallets', 100],
  ['dinovalley', 'Dinosaur Valley', 'Dinosaur herds, a charging T. rex and lava rivers', 350],
  ['midway', 'Carnival', 'Bumper cars, a roller coaster and swan boats', 300],
  ['candy', 'Candy Kingdom', 'Jelly bean cars, a gummy train and a chocolate river', 300],
  ['skimountain', 'Ski Mountain', 'Skiers, snowboarders and grizzly bears', 350],
  ['london', 'London', 'From Buckingham Palace to the Tower of London', 400],
  ['paris', 'Paris', 'From the Eiffel Tower up to the Sacré-Cœur', 450],
  ['nyc', 'Escape from New York', 'From the Battery uptown, all the way to Harlem', 500],
].map(([id, name, desc, cost]) => ({ id, en: name, get name() { return label(this.id, this.en); }, de: desc, get desc() { return isEs() ? ES_DESC[this.id] || this.de : this.de; }, cost }));
const THEME = {
  meadow: {
    sky: 0x6cc6ee, hemi: [0xffffff, 0x8fa36a, 0.62], sun: [0xfff3dc, 0.72], grass: [0xa8e35f, 0x9cda55, 0x8bc94a, 0x82c044], dirt: [0x9a6a3e, 0x7d5430],
    road: [0x4b5060, 0x3d414f], rail: [0x9b8b7b, 0x887a6b], sleeper: 0x6d4c41, water: ['#46baf0', '#36a8e4', '#2b93d4'], flowers: [0xff5d7a, 0xffd23f, 0xffffff, 0xb388ff],
    police: () => PoliceCar('us'), startScene: FarmStart, obstacle: k => k === 3 ? Rock() : Tree(k), car: () => Car({ taxi: rand() < 0.25 }), truck: () => rand() < 0.4 ? SchoolBus() : Truck(), train: () => Train(), floater: LilyPad,
  },
  winter: {
    sky: 0xcfe9f7, hemi: [0xffffff, 0xb8cde0, 0.72], sun: [0xeef6ff, 0.62], grass: [0xf6f9fc, 0xebf2f8, 0xdbe6ef, 0xd2dfea], dirt: [0xc9d8e6, 0xa9bccd],
    road: [0x5a6274, 0x4a5162], rail: [0xd3dde6, 0xc0ccd6], sleeper: 0x5a4a40, water: ['#7fcbe6', '#5fb3d6', '#4a9cc4'], flowers: [0xffffff, 0xd6ecff, 0xff5d7a, 0x3ccf6e], bank: 0xffffff,
    police: () => PoliceCar('winter'), startScene: SnowCity, obstacle: k => k === 3 ? SnowRock() : SnowTree(k), car: () => Car({ snow: true, chains: true, taxi: rand() < 0.25 }), truck: () => rand() < 0.4 ? SchoolBus({ snow: true, chains: true }) : SnowPlow(), train: XmasTrain, floater: IceChunk, particles: 'snow',
    why: { truck: ['SPLAT!', 'Plowed by a snow plow'], drown: ['SPLASH!', 'You fell into the icy water'], swept: ['WHOOSH!', 'The ice chunk carried you away'], train: ['CHOO CHOO!', 'Hit by the Snowflake Express'] },
  },
  desert: {
    sky: 0xf6cf86, hemi: [0xfff3dc, 0xd9a860, 0.7], sun: [0xfff0c8, 0.82], grass: [0xf3d38f, 0xedc77e, 0xdcb26a, 0xd4a95f], dirt: [0xc98f4f, 0xa8743c],
    road: [0x5d524a, 0x4b423b], rail: [0xbfa27c, 0xa88d6a], sleeper: 0x6a4a30, water: ['#46d0c8', '#30b8b8', '#2098a6'], flowers: [0xff6a9a, 0xffd23f, 0xff9f1c, 0xffffff], bank: 0xe6c27c,
    police: () => PoliceCar('desert'), policeMsg: 'sheriffComing', startScene: WesternStart, obstacle: k => k === 3 ? SandRock() : Cactus(k), car: () => Car({ taxi: rand() < 0.25 }), truck: () => rand() < 0.4 ? SchoolBus() : OilTanker(), train: () => Train({ freight: true }), floater: Log, tumble: true,
    why: { police: ['WEE-OO!', 'Run down by the sheriff'], truck: ['SPLAT!', 'Flattened by an oil tanker'], swept: ['WHOOSH!', 'The log carried you away'], train: ['CHOO CHOO!', 'Hit by a freight train'] },
  },
  space: {
    sky: 0x0c1030, hemi: [0xd8d4ff, 0x3a3656, 0.58], sun: [0xffffff, 0.85], grass: [0xbdbdc9, 0xb1b1bf, 0x8e8ea0, 0x858598], dirt: [0x77778a, 0x5f5f72],
    road: [0x2b2f45, 0x22253a], rail: [0x3b4058, 0x2e3248], flowers: [0x8ef0ff, 0xff7af5, 0xb0ffb0, 0xffffff], glow: 0x5ad7ff,
    obstacle: k => MoonRock(k === 2 ? 2 : k === 1 && rand() < 0.5 ? 1 : 0), car: () => rand() < 0.35 ? BigBuggy() : MoonBuggy(), truck: Rover, train: Shuttle, floater: null, particles: 'dust', ufo: true, base: true,
    why: { car: ['SPLAT!', 'A moon buggy got you'], truck: ['SPLAT!', 'Run over by a moon rover'], train: ['ZOOM!', 'Hit by a space shuttle'], eagle: ['BEAMED UP!', 'Too slow! A UFO took you'] },
  },
};
THEME.rainforest = {
  sky: 0x8fbfae, hemi: [0xf2fff4, 0x5a7a4a, 0.66], sun: [0xfff2d8, 0.6], grass: [0x46b54e, 0x3fa847, 0x2f8a3a, 0x2a8034], dirt: [0x8a4a2a, 0x6b3a22],
  road: [0x8a6a48, 0x765a3c], rail: [0x7a6a52, 0x6a5c46], sleeper: 0x4a3020, water: ['#5fb39a', '#4a9c84', '#3a866e'], flowers: [0xff5d7a, 0xffd23f, 0xff9f1c, 0xb388ff], bank: 0x5a8a3a,
  police: () => PoliceCar('jungle'), obstacle: k => k === 3 ? MossRock() : PalmTree(k), car: Jeep, truck: () => rand() < 0.35 ? SchoolBus() : Truck4x4(), train: JungleTrain, floater: Canoe, particles: 'rain', volcano: true,
  why: { car: ['SPLAT!', 'A jeep got you'], truck: ['SPLAT!', 'Run over by a 4x4 truck'], train: ['CHOO CHOO!', 'Hit by the jungle train'], swept: ['WHOOSH!', 'The canoe carried you away'] },
};
THEME.cannery = {
  sky: 0x4a5160, hemi: [0xf4f6fa, 0x6a707c, 0.7], sun: [0xfff6e6, 0.62], grass: [0xb7bcc5, 0xaeb3bc, 0x7d828c, 0x747983], dirt: [0x6b7079, 0x575b63],
  road: [0x585e6c, 0x4c5260], rail: [0x5a6270, 0x4c5462], sleeper: 0x3a3d44, flowers: [0xe63946, 0x2b8ff0, 0xffc233, 0x3ccf6e],
  obstacle: k => Crate(k), car: () => rand() < 0.55 ? Forklift() : Agv(0), truck: () => Agv(1 + Math.floor(rand() * 2)), train: () => Agv(2), floater: null, claw: true, cannery: true, maze: true,
  why: { eagle: ['GRABBED!', 'Too slow! The grabber drone got you'] },
};
/* ================= Escape from New York ================= */
// The route is fixed (the same every game). One letter per row:
//  s open street   R avenue with traffic   B block of buildings with cross streets   P police chase
//  L landmark      T theater block         M Radio City block   A Little Italy arch    K skating rink
//  G park lawn     W park lake             D park drive
// The route runs south to north up Manhattan, in real order, with the real cross streets.
// One letter per row (see NYC_LMS for the landmark letters):
//  s open street/path  R street with traffic  D park drive  B block of buildings with cross streets  P police chase
//  U subway tracks     T Times Square block   W the Lake     G park woods/lawn
const NYC_ZONES = [
  ['start', 'sss', []],
  ['fidi', 'sRsYsNsxRRsVssUsBbRs', ['RECTOR ST', 'WALL ST', 'PINE ST', 'CHAMBERS ST']],
  ['china', 'sRsBsUxsRsLsPsBskRsBsRs', ['WORTH ST', 'PELL ST', 'BAYARD ST', 'CANAL ST']],
  ['italy', 'sAsRsBsUxsBsRsPsBsxRs', ['HESTER ST', 'GRAND ST', 'BROOME ST']],
  ['village', 'sRRsBsUxsGsHsRRsxBs', ['W HOUSTON ST', 'BLEECKER ST', 'WASHINGTON SQ N', 'W 8 ST']],
  ['flat', 'sRRsBsRsLssRRskUxsBsPsRs', ['E 17 ST', 'E 18 ST', 'E 22 ST', 'E 23 ST', 'E 25 ST', 'E 28 ST']],
  ['herald', 'sRRsBsEssRsLsRskUxsBsRRs', ['W 30 ST', 'W 32 ST', 'W 34 ST', 'W 35 ST', 'W 37 ST', 'W 38 ST']],
  ['times', 'sRsJsRsUxsOsRsTsxRsTsZsRs', ['W 40 ST', 'W 42 ST', 'W 43 ST', 'W 45 ST', 'W 47 ST']],
  ['rock', 'sRsBsRsLKsRsMsRsxPsRs', ['W 48 ST', 'W 49 ST', 'W 50 ST', 'W 51 ST', 'W 52 ST']],
  ['cps', 'sRsBsxRsQsRs', ['W 55 ST', 'W 58 ST', 'CENTRAL PARK S']],
  ['park', 'sDspsDsrsRszsesmmsDsFs', ['CENTER DR', 'EAST DR', '65 ST TRANSVERSE', 'TERRACE DR']],
  ['park2', 'sWsGsGscsDsRsgsosgsDs', ['EAST DR', '79 ST TRANSVERSE', 'EAST DR']],
  ['park3', 'sRsXssDsgsRsgsDsnshsRs', ['86 ST TRANSVERSE', 'WEST DR', '97 ST TRANSVERSE', 'EAST DR', 'CENTRAL PARK N']],
];
const isParkZone = z => z === 'park' || z === 'park2' || z === 'park3';
const NYC_NAME = { fidi: 'FINANCIAL DISTRICT', china: 'CHINATOWN', village: 'GREENWICH VILLAGE', flat: 'FLATIRON DISTRICT', herald: 'HERALD SQUARE', times: 'TIMES SQUARE', rock: 'ROCKEFELLER CENTER', cps: 'CENTRAL PARK SOUTH', park: 'CENTRAL PARK' };
// buildings that fill columns in a block row: [name, first column, last column, rows deep], and the cross streets left open
const NYC_LMS = {
  'fidi.Y': [[['trinity', 3, 5, 1]], [1, 8, 9, 13, 14]],      // Trinity Church, Broadway at Wall St
  'fidi.N': [[['nyse', 9, 13, 1]], [2, 3, 6, 15]],             // New York Stock Exchange, Broad & Wall St (east of Broadway)
  'fidi.V': [[['wtc', 1, 3, 2]], [6, 7, 11, 12, 15]],          // One World Trade Center, West St (far west)
  'china.L': [[['pagoda', 6, 10, 1]], [2, 3, 13, 14]],
  'flat.L': [[['flatiron', 8, 8, 3]], [1, 4, 5, 11, 12]],      // Flatiron Building at the fork of Broadway and 5th Ave
  'herald.E': [[['esb', 9, 11, 2]], [2, 3, 6, 7, 14, 15]],            // Empire State Building, 5th Ave & 34th St (east)
  'herald.L': [[['macys', 1, 7, 1]], [9, 10, 13, 14]],         // Macy's, Broadway & 34th St (west)
  'times.J': [[['bryant', 5, 8, 1], ['nypl', 10, 14, 1]], [2, 3, 9, 15]], // Bryant Park, then the Library on 5th Ave
  'times.O': [[['onets', 5, 6, 1], ['chrysler', 12, 13, 1]], [1, 2, 9, 10, 15]], // One Times Square (Broadway) and the Chrysler Building (east, at Lexington)
  'rock.L': [[['rock30', 5, 7, 3]], [2, 3, 8, 9, 10, 11, 12, 14]],       // 30 Rockefeller Plaza
  'rock.M': [[['radiocity', 1, 5, 1], ['stpat', 11, 14, 1]], [7, 8, 16]], // Radio City (6th Ave) and St. Patrick's (5th Ave)
  'cps.Q': [[['plaza', 10, 14, 1]], [2, 3, 6, 7]],             // The Plaza Hotel, 5th Ave & 59th St
};
// open-ground landmarks: the columns they block
const NYC_SPOTS = { H: [7, 9], Z: [7, 8, 9], K: [8, 9, 10, 11, 12], p: [11, 12, 13, 14, 15], r: [7, 8, 9, 10, 11], z: [12, 13, 14, 15], m: [4, 5, 11, 12], F: [8], c: [3, 4, 5], g: [3, 8, 13], o: [9, 11, 12, 13, 14, 15], X: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], n: [11, 12, 13, 14, 15], h: [10, 11, 12, 13, 14, 15] };
const NYC_SHOPS = {
  fidi: [['BANK'], ['CAFÉ'], ['DELI'], ['SHOES'], ['BAGELS'], ['PHARMACY'], ['NEWS'], ['SALADS']],
  china: [['GOLDEN DRAGON', '金龍'], ['JADE GARDEN', '玉園'], ['LUCKY NOODLE', '麵家'], ['DIM SUM', '點心'], ['TEA HOUSE', '茶樓'], ['BAKERY', '餅家'], ['HERBS', '藥材'], ['SEAFOOD', '海鮮'], ['DUMPLINGS', '餃子'], ['GIFTS', '禮品']],
  italy: [['TRATTORIA'], ['PIZZERIA'], ['CANNOLI'], ['CAFFÈ'], ['SALUMERIA'], ['RISTORANTE'], ['GELATO'], ['PASTICCERIA'], ['PASTA FRESCA'], ['ESPRESSO']],
  village: [['JAZZ CLUB'], ['CAFÉ'], ['BOOKS'], ['RECORDS'], ['PIZZA'], ['COMEDY CLUB'], ['FALAFEL'], ['VINTAGE']],
  flat: [['DELI'], ['BAGELS'], ['PHARMACY'], ['FLOWERS'], ['SHOES'], ['BOOKS'], ['COFFEE'], ['PIZZA'], ['BODEGA'], ['DINER']],
  herald: [['SHOES'], ['GIFTS'], ['DELI'], ['PIZZA'], ['TOYS'], ['CAMERAS'], ['BURGERS'], ['COFFEE']],
  times: [['SHOES'], ['GIFTS'], ['DELI'], ['PIZZA'], ['TOYS'], ['CAMERAS'], ['SOUVENIRS'], ['BURGERS']],
  rock: [['CAFÉ'], ['GALLERY'], ['CHOCOLATE'], ['BOUTIQUE'], ['GIFTS'], ['FLOWERS'], ['BAKERY']],
  cps: [['HOTEL'], ['CAFÉ'], ['GALLERY'], ['BOUTIQUE'], ['JEWELRY'], ['PIANOS']],
};
const NYC_SHOWS = ['WICKED', 'THE LION KING', 'HAMILTON', 'CHICAGO', 'ALADDIN', 'MAMMA MIA!', 'HADESTOWN', 'MOULIN ROUGE!', 'BOOK OF MORMON', 'SIX'];
const NYC_ADS = [['#ff2e63', 'SALE'], ['#08d9d6', 'NOW SHOWING'], ['#ffd23f', 'TONIGHT!'], ['#7b2cbf', 'BROADWAY'], ['#2ec4b6', 'NEW YORK'], ['#ff9f1c', 'HOT DOGS'], ['#3a86ff', 'I ♥ NY'], ['#e63946', 'SHOWTIME']];
const NYC_COURSE = (() => { // one entry per row, worked out once
  const rows = [], WALLISH = 'BLTMYNVEJOQ', PLAIN = 'sGeDRUPWbkx';
  for (const [zone, str, streets] of NYC_ZONES) { let rk = 0; [...str].forEach((ch, k) => {
    const r = { ch, zone, zstart: k === 0 && NYC_NAME[zone] !== undefined };
    if ('RD'.includes(ch)) r.street = streets[rk++] || '';
    rows.push(r);
  }); }
  rows.forEach((r, i) => {
    const p = rows[i - 1], n = rows[i + 1];
    r.type = 'RD'.includes(r.ch) ? 'road' : r.ch === 'P' ? 'chase' : r.ch === 'U' ? 'rail' : r.ch === 'W' ? 'river' : 'kx'.includes(r.ch) ? 'trap' : WALLISH.includes(r.ch) ? 'wall' : 'grass';
    r.props = 'sG'.includes(r.ch) && (!p || PLAIN.includes(p.ch)) && (!n || PLAIN.includes(n.ch)) && r.zone !== 'start' && i < rows.length - 2;
    r.spots = NYC_SPOTS[r.ch] ? NYC_SPOTS[r.ch].slice() : null;
  });
  rows.forEach((r, i) => { // landmark footprints that run more than one row deep
    const def = r.type === 'wall' && NYC_LMS[r.zone + '.' + r.ch]; if (!def) return;
    r.lms = def[0]; r.gaps = def[1]; r.span = Math.max(...def[0].map(l => l[3]));
    for (const [, a, b, span] of def[0]) for (let k = 1; k < span; k++) { const u = rows[i + k]; u.occ = (u.occ || []).concat([[a, b]]); u.props = false; u.under = r.lms; }
  });
  let fk = 0; rows.forEach((r, i) => { if (r.ch === 'g' && r.zone === 'park3') { r.field = fk++ % 2 ? 11 : 5; r.spots = null; const pr = rows[i - 1]; pr.spots = [r.field]; pr.props = false; if (rows[i + 1]) rows[i + 1].props = false; } }); // one real ball field per North Meadow row
  rows.forEach((r, i) => { if (r.ch === 'X') { rows[i + 1].spots = NYC_SPOTS.X.slice(); rows[i + 1].props = false; rows[i + 1].reservoir = 1; } }); // the Reservoir is two rows deep
  return rows;
})();
const NYC_LEN = NYC_COURSE.length;
const nycRow = i => NYC_COURSE[clamp(i, 0, NYC_LEN - 1)];
const nycZone = i => i < 0 ? 'start' : i >= NYC_LEN ? 'park3' : nycRow(i).zone;

/* ---- see-through when near: materials made here are faded by updateFade ---- */
let FADE = [];
function fmat(o) { const m = new THREE.MeshLambertMaterial(Object.assign({ transparent: true }, o)); FADE.push(m); return m; }
function fbasic(o) { const m = new THREE.MeshBasicMaterial(Object.assign({ transparent: true }, o)); FADE.push(m); return m; }
function updateFade(dt) {
  if (!W.course && !W.fades) return;
  const live = state === 'play' || state === 'paused' || state === 'dying';
  for (const L of lanes) {
    if (L && L.on && L.anim) L.anim(gt);
    if (!L || !L.on || !L.fadeMats) continue;
    const near = live && P.lane >= L.i - 2 && P.lane <= L.i + (L.span || 1) - 1 + (L.fadeAhead || 3);
    const tgt = near ? 0.28 : 1; if (L.fade === undefined) L.fade = 1;
    if (Math.abs(L.fade - tgt) < 0.005) continue;
    L.fade += (tgt - L.fade) * Math.min(1, dt * 0.009);
    for (const m of L.fadeMats) m.opacity = L.fade;
  }
}

/* ---- building fronts: one painted picture for the whole row ---- */
const PXU = 120 / 42; // pixels per unit on the painted fronts
let WIN_TEX = null;
function winTex() { // gray-white wall with dark windows, tinted by each building's color
  if (WIN_TEX) return WIN_TEX;
  const c = document.createElement('canvas'); c.width = 32; c.height = 32; const k = c.getContext('2d');
  k.fillStyle = '#ffffff'; k.fillRect(0, 0, 32, 32); k.fillStyle = '#5a6270'; k.fillRect(8, 8, 16, 18); k.fillStyle = '#dcdcdc'; k.fillRect(0, 28, 32, 4);
  WIN_TEX = new THREE.CanvasTexture(c); WIN_TEX.wrapS = WIN_TEX.wrapT = THREE.RepeatWrapping; WIN_TEX.magFilter = THREE.NearestFilter; return WIN_TEX;
}
function mergeBoxes(list) { // many boxes into one shape: walls (material 0, tinted per box) and roofs (material 1)
  const sides = { p: [], n: [], u: [], c: [] }, tops = { p: [], n: [], u: [], c: [] }, col = new THREE.Color();
  for (const b of list) {
    const g = new THREE.BoxGeometry(b.w * Z, b.d * Z, b.h * Z).toNonIndexed(); g.translate(b.x * Z, b.y * Z, b.z * Z);
    const P0 = g.attributes.position.array, N0 = g.attributes.normal.array, U0 = g.attributes.uv.array; col.setHex(b.c);
    for (let f = 0; f < 6; f++) {
      const dst = f === 4 ? tops : sides, fw = f < 2 ? b.d : b.w, fh = f < 4 ? b.h : b.d;
      for (let v = f * 6; v < f * 6 + 6; v++) {
        dst.p.push(P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]); dst.n.push(N0[v * 3], N0[v * 3 + 1], N0[v * 3 + 2]);
        dst.u.push(U0[v * 2] * fw / 12, U0[v * 2 + 1] * fh / 11); dst.c.push(col.r, col.g, col.b);
      }
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry(), cat = k => sides[k].concat(tops[k]);
  out.setAttribute('position', new THREE.Float32BufferAttribute(cat('p'), 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(cat('n'), 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(cat('u'), 2)); out.setAttribute('color', new THREE.Float32BufferAttribute(cat('c'), 3));
  out.addGroup(0, sides.p.length / 3, 0); out.addGroup(sides.p.length / 3, tops.p.length / 3, 1);
  return out;
}
const hex = c => '#' + c.toString(16).padStart(6, '0');
const WALLS = {
  china: [0xe8d9b0, 0xd9b38a, 0x9ac4b8, 0xe0c27a, 0xc96a5a, 0xd8d0c0], italy: [0xa0503a, 0xb5654a, 0x8a3e2e, 0xc98a6a, 0x9a5a44, 0xd9b89a],
  flat: [0xd9cbb0, 0xa0563c, 0xc9b49a, 0x8a4a3a, 0xe0d6c0, 0xb07a5a], herald: [0xc9c0b0, 0x8a8a92, 0xa0563c, 0xd9d0c0, 0x6a6a74, 0xb5a58a],
  rock: [0xe3dccb, 0xd9d0bc, 0xcfc6b0, 0xe8e0d0], start: [0xb5bcc5],
  ldn_white: [0xe8e0cc, 0xdcd2bc, 0xd0c6ae, 0xece6d6], ldn_south: [0x9a5a44, 0xe8e2d4, 0x8a4a3a, 0xc9b49a, 0xa8684e], // Portland stone in Whitehall; brick and stucco south of the river
  par_city: [0xeee4cc, 0xe6dcc0, 0xf0e8d4, 0xe2d6ba, 0xeadfc6], par_champs: [0xf0e8d4, 0xeee4cc, 0xe8dec8, 0xf4ecda], // Paris limestone
  ldn_bank: [0x8a4a36, 0x9a5a44, 0xd9cbb0, 0x7a4a3a, 0xb07a5a], ldn_borough: [0x7a4232, 0x9a5a44, 0xe0d6c0, 0x8a5a3a, 0x6a4a3a],
};
const PAR_SHOPS = { par_city: [['CAFÉ'], ['BOULANGERIE'], ['BRASSERIE'], ['PHARMACIE'], ['FROMAGERIE'], ['TABAC'], ['PÂTISSERIE'], ['BISTROT'], ['LIBRAIRIE'], ['CRÊPERIE'], ['FLEURISTE']],
  par_champs: [['CAFÉ'], ['PARFUMERIE'], ['CINÉMA'], ['PÂTISSERIE'], ['BRASSERIE'], ['BOUTIQUE'], ['MAISON DE THÉ']] };
const LDN_SHOPS = { ldn_white: [['MINISTRY'], ['THE RED LION'], ['TEA ROOM'], ['GIFTS'], ['BANK'], ['CAFÉ']], ldn_south: [['FISH & CHIPS'], ['THE WHITE HART'], ['BOOKS'], ['TEA ROOM'], ['NEWSAGENT'], ['BAKERY'], ['CHEMIST']],
  ldn_bank: [['THE ANCHOR'], ['GALLERY'], ['CAFÉ'], ['BOOKS'], ['PIE & MASH'], ['FLOWERS']], ldn_borough: [['THE GEORGE'], ['CHEESE'], ['BAKERY'], ['FISH & CHIPS'], ['COFFEE'], ['BUTCHER'], ['NEWSAGENT']] };
function paintBuilding(k, b, x0, H, zone) { // draws one building's front onto the row picture
  const w = 120, h = Math.round(b.h * PXU), top = H - h, S = b.seed;
  k.fillStyle = hex(b.c); k.fillRect(x0, top, w, h);
  k.fillStyle = 'rgba(0,0,0,.18)'; k.fillRect(x0, top, w, 7); k.fillRect(x0 + w - 3, top, 3, h);                        // cornice and edge
  const shopH = 34, floors = Math.max(1, Math.floor((h - shopH - 10) / 24));
  for (let f = 0; f < floors; f++) for (let wi = 0; wi < 3; wi++) {
    const wx = x0 + 14 + wi * 34, wy = top + 14 + f * 24;
    k.fillStyle = '#f4f1e8'; k.fillRect(wx - 2, wy - 2, 24, 18);
    k.fillStyle = ((S + f * 3 + wi * 7) % 6 === 0) ? '#ffe9a0' : '#3d4a5c'; k.fillRect(wx, wy, 20, 14);
    k.fillStyle = 'rgba(255,255,255,.35)'; k.fillRect(wx + 2, wy + 2, 5, 4);
    if (/^ldn_/.test(zone)) { k.fillStyle = '#f4f1e8'; k.fillRect(wx + 9, wy, 2, 14); k.fillRect(wx, wy + 6, 20, 2); } // sash windows
    if (/^par_/.test(zone)) { k.fillStyle = '#f4f1e8'; k.fillRect(wx + 9, wy, 2, 14); k.fillStyle = '#1d1d26'; k.fillRect(wx - 3, wy + 11, 26, 2); for (let bx = wx - 2; bx < wx + 22; bx += 4) k.fillRect(bx, wy + 13, 1, 4); } // French windows with iron balconies
  }
  if (zone !== 'rock' && zone !== 'herald' && !/^(ldn|par)_/.test(zone) && floors > 1 && S % 3 !== 2) { // the classic black fire escape
    k.strokeStyle = '#1d1d26'; k.fillStyle = '#1d1d26'; k.lineWidth = 2;
    for (let f = 0; f < floors - 0; f++) { const py = top + 30 + f * 24; k.fillRect(x0 + 40, py, 44, 3); k.strokeRect(x0 + 40, py - 8, 44, 8); }
    for (let f = 0; f < floors - 1; f++) { const py = top + 30 + f * 24; k.beginPath(); k.moveTo(x0 + (f % 2 ? 44 : 80), py); k.lineTo(x0 + (f % 2 ? 80 : 44), py + 24); k.stroke(); }
  }
  // shop on the ground floor
  const sy = H - shopH;
  k.fillStyle = '#2a2f38'; k.fillRect(x0 + 4, sy + 10, w - 8, shopH - 10);
  k.fillStyle = '#8fb8d8'; k.fillRect(x0 + 8, sy + 14, 40, shopH - 18); k.fillRect(x0 + 72, sy + 14, 40, shopH - 18);
  k.fillStyle = '#5a3a22'; k.fillRect(x0 + 52, sy + 14, 16, shopH - 14);
  const name = b.shop[0], cn = b.shop[1];
  const fit = (s, mx, px) => { k.font = 'bold ' + px + 'px Arial, sans-serif'; while (k.measureText(s).width > mx && px > 8) { px--; k.font = 'bold ' + px + 'px Arial, sans-serif'; } };
  k.textAlign = 'center'; k.textBaseline = 'middle';
  if (zone === 'china') {
    k.fillStyle = S % 2 ? '#c1121f' : '#d4a017'; k.fillRect(x0 + 2, sy - 6, w - 4, 16);
    k.fillStyle = S % 2 ? '#ffd23f' : '#7a0a0a'; fit(name, w - 12, 12); k.fillText(name, x0 + w / 2, sy + 2);
    k.fillStyle = '#c1121f'; k.fillRect(x0 + w - 18, top + 16, 14, Math.min(h - shopH - 20, 60));                       // hanging sign with Chinese characters
    k.fillStyle = '#ffd23f'; k.font = 'bold 12px sans-serif'; [...cn].forEach((ch, j) => k.fillText(ch, x0 + w - 11, top + 26 + j * 15));
    k.fillStyle = '#e63946'; for (const lx of [24, 60]) { k.beginPath(); k.ellipse(x0 + lx, sy - 14, 6, 8, 0, 0, PI * 2); k.fill(); }
  } else if (zone === 'italy') {
    for (let s = 0; s < 8; s++) { k.fillStyle = ['#2a9d3a', '#ffffff', '#c1121f'][s % 3]; k.fillRect(x0 + 4 + s * 14, sy - 4, 14, 14); }
    k.fillStyle = '#fff8e8'; k.fillRect(x0 + 10, sy - 20, w - 20, 14); k.fillStyle = '#2a5a2a'; fit(name, w - 24, 12); k.font = 'italic ' + k.font; k.fillText(name, x0 + w / 2, sy - 13);
  } else if (/^par_/.test(zone)) { // a Paris shopfront: a striped awning and gold letters
    const aw = [['#c8102e', '#ffffff'], ['#2a5a3a', '#f4e8c0'], ['#1d3a6a', '#ffffff'], ['#8a1a2a', '#f4e8c0']][S % 4];
    for (let ax = 0; ax < w - 4; ax += 10) { k.fillStyle = aw[(ax / 10) % 2]; k.fillRect(x0 + 2 + ax, sy - 14, Math.min(10, w - 4 - ax), 10); }
    k.fillStyle = '#1d1d26'; k.fillRect(x0 + 2, sy - 4, w - 4, 13); k.fillStyle = '#e0b84a'; fit(name, w - 14, 12); k.font = 'bold ' + k.font.split('bold ')[1].replace('Arial, sans-serif', 'Georgia, serif'); k.fillText(name, x0 + w / 2, sy + 3);
  } else if (/^ldn_/.test(zone)) { // a London shopfront: a painted fascia with gold letters, and a pub's hanging baskets
    const fc = ['#1d3a2a', '#1d1d26', '#5a1420', '#1a2a4a', '#2a4a3a'][S % 5]; k.fillStyle = fc; k.fillRect(x0 + 2, sy - 4, w - 4, 14);
    k.fillStyle = '#e0b84a'; fit(name, w - 14, 12); k.font = 'bold ' + k.font.split('bold ')[1].replace('Arial, sans-serif', 'Georgia, serif'); k.fillText(name, x0 + w / 2, sy + 3);
    if (/^THE /.test(name)) { k.fillStyle = '#3a8a3a'; for (const lx of [16, 104]) { k.beginPath(); k.arc(x0 + lx, sy - 14, 7, 0, PI * 2); k.fill(); } k.fillStyle = '#ff5d7a'; for (const lx of [13, 19, 101, 107]) k.fillRect(x0 + lx, sy - 16, 3, 3); }
  } else if (zone === 'flat' || zone === 'herald') {
    const aw = ['#c1121f', '#1d6a3a', '#1d3a8a', '#2a2a2a', '#d97706'][S % 5];
    k.fillStyle = aw; k.fillRect(x0 + 2, sy - 4, w - 4, 14); k.fillStyle = '#ffffff'; fit(name, w - 14, 12); k.fillText(name, x0 + w / 2, sy + 3);
  } else {
    k.fillStyle = '#c9a227'; k.fillRect(x0 + 2, sy + 2, w - 4, 4); k.fillStyle = '#3a3428'; fit(name, w - 14, 11); k.fillText(name, x0 + w / 2, sy - 6);
  }
}
function paintTheater(k, b, x0, H) { // Broadway theater with a lit marquee, or a wall of billboards
  const w = 120, h = Math.round(b.h * PXU), top = H - h, S = b.seed;
  k.fillStyle = hex(b.c); k.fillRect(x0, top, w, h);
  const ad = NYC_ADS[S % NYC_ADS.length];
  k.fillStyle = ad[0]; k.fillRect(x0 + 6, top + 6, w - 12, Math.max(20, h - 80));                                      // billboard
  k.fillStyle = '#ffffff'; k.font = 'bold 16px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(ad[1], x0 + w / 2, top + 6 + Math.max(20, h - 80) / 2, w - 20);
  const my = H - 60; k.fillStyle = '#1d1d26'; k.fillRect(x0 + 4, my, w - 8, 24); k.fillStyle = '#fff3c0';
  for (let d = 0; d < 14; d++) { k.fillRect(x0 + 8 + d * 8, my + 2, 3, 3); k.fillRect(x0 + 8 + d * 8, my + 19, 3, 3); }
  k.fillStyle = '#ffd23f'; k.font = 'bold 11px Arial, sans-serif'; k.fillText(NYC_SHOWS[S % NYC_SHOWS.length], x0 + w / 2, my + 12, w - 16);
  k.fillStyle = '#7a1414'; k.fillRect(x0 + 10, H - 34, w - 20, 34); k.fillStyle = '#ffd23f'; for (const dx of [30, 60, 90]) k.fillRect(x0 + dx - 8, H - 28, 16, 28);
}
function nycBlock(L, spec) { // a row of buildings with cross streets between them
  if (!spec.gaps) { // cross streets: 3 or 4 of them, 1 or 2 wide, spread across the block
    const n = 3 + (rand() < 0.5 ? 1 : 0), seg = (COLS - 2) / n, g = [];
    for (let k = 0; k < n; k++) { const c = 1 + Math.floor(k * seg + 1 + rand() * (seg - 2.5)); g.push(c); if (rand() < 0.55 && c + 1 < COLS - 1) g.push(c + 1); }
    spec = Object.assign({}, spec, { gaps: g });
  }
  const zone = spec.zone, gaps = new Set(spec.gaps), lmc = new Set(); for (const [, a, b] of spec.lms || []) for (let c = a; c <= b; c++) lmc.add(c);
  const theater = spec.ch === 'T' || zone === 'times', par = /^par_/.test(zone || ''), ldn = /^ldn_/.test(zone || '') || par, list = [], blds = [], walls = WALLS[zone] || WALLS.flat, shops = (par ? PAR_SHOPS[zone] : ldn ? LDN_SHOPS[zone] : NYC_SHOPS[zone]) || NYC_SHOPS.flat;
  let maxH = 0;
  for (let c = 0; c < COLS; c++) {
    if (gaps.has(c)) continue;
    L.occ.add(c); if (lmc.has(c)) continue;
    const h = Math.round(theater ? 50 + rand() * 12 : zone === 'china' || zone === 'italy' || ldn ? 34 + rand() * 14 : 40 + rand() * 18);
    const b = { col: c, h, c: walls[Math.floor(rand() * walls.length)], shop: shops[Math.floor(rand() * shops.length)], seed: Math.floor(rand() * 1000) };
    blds.push(b); maxH = Math.max(maxH, h);
    list.push({ w: 42, d: 32, h, x: colX(c) / Z, y: 1, z: L.top + h / 2, c: b.c });
  }
  if (list.length) {
    const sideMat = fmat({ map: winTex(), vertexColors: true }), roofMat = fmat({ color: 0x6a6e78 });
    const body = new THREE.Mesh(mergeBoxes(list), [sideMat, roofMat]); body.castShadow = true; body.receiveShadow = true; L.g.add(body); L.geos.push(body.geometry);
    // the painted fronts
    const H = Math.ceil(maxH * PXU), cv = document.createElement('canvas'); cv.width = COLS * 120; cv.height = H; const k = cv.getContext('2d');
    for (const b of blds) (theater ? paintTheater : paintBuilding)(k, b, b.col * 120, H, zone);
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 2; NYC_TEX.push(tex);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(COLS * 42 * Z, maxH * Z), (theater ? fbasic : fmat)({ map: tex, alphaTest: 0.5 }));
    front.rotation.x = PI / 2; front.position.set(0, -15.3 * Z, (L.top + maxH / 2) * Z); L.g.add(front); L.geos.push(front.geometry);
    // water tanks on a few roofs
    const wood = fmat({ color: 0x8a5a32 }), dark = fmat({ color: 0x3a2a1a });
    if (par) for (const b of blds) { const cx = colX(b.col) / Z; box(L.g, 40, 28, 10, 0, cx, 3, L.top + b.h + 5, { mat: fmat({ color: 0x6a7480 }) }); // the grey zinc mansard roofs with their dormer windows
      for (const dx of [-11, 11]) { box(L.g, 7, 3, 7, 0, cx + dx, -11.5, L.top + b.h + 5, { mat: fmat({ color: 0xe8dec8 }) }); box(L.g, 4, 0.6, 4, 0, cx + dx, -13.2, L.top + b.h + 5, { mat: fmat({ color: 0x2e4057 }), ns: 1 }); } }
    if (ldn) for (const b of blds) if (b.seed % 2 === 0) { const cx = colX(b.col) / Z + (b.seed % 3 - 1) * 10; box(L.g, 12, 6, 8, 0x8a4a3a, cx, 6, L.top + b.h + 4, { mat: fmat({ color: 0x8a4a3a }) }); for (const dx of [-4, 0, 4]) box(L.g, 2.4, 2.4, 4, 0, cx + dx, 6, L.top + b.h + 10, { mat: fmat({ color: 0xd9733a }), ns: 1 }); } // chimney pots
    for (const b of blds) if (b.seed % 4 === 0 && zone !== 'rock' && !ldn) {
      const tk = new THREE.Mesh(cyl(6, 9, 10), wood); tk.rotation.x = PI / 2; tk.position.set(colX(b.col) + 6 * Z, 4 * Z, (L.top + b.h + 9.5) * Z); L.g.add(tk);
      const rf = new THREE.Mesh(cone(6.6, 5, 10), dark); rf.rotation.x = PI / 2; rf.position.set(colX(b.col) + 6 * Z, 4 * Z, (L.top + b.h + 16.5) * Z); L.g.add(rf);
      for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(L.g, 1, 1, 5, 0x3a3a3a, colX(b.col) / Z + 6 + dx, 4 + dy, L.top + b.h + 2.5, { mat: dark, ns: 1 });
    }
    const big = new Set();
    if (spec.ch === 'T') { // big theater marquees with real show names, each one across two theaters
      let n = 0; for (let r = 0; r < L.i; r++) if (nycRow(r).ch === 'T') n += 5;
      const has = new Set(blds.map(b => b.col));
      for (let c = 0; c < COLS - 1; c++) { if (!has.has(c) || !has.has(c + 1)) continue;
        const x = (colX(c) + colX(c + 1)) / 2 / Z, show = NYC_SHOWS[n++ % NYC_SHOWS.length], dark = fbasic({ color: 0x14141c });
        box(L.g, 82, 7, 20, 0, x, -17.5, L.top + 31, { mat: dark, ns: 1 }); box(L.g, 84, 9, 2, 0, x, -18, L.top + 20, { mat: fbasic({ color: 0xfff3c0 }), ns: 1 });
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const q = cv.getContext('2d');
        q.fillStyle = '#14141c'; q.fillRect(0, 0, 512, 128); q.fillStyle = '#fff3c0'; for (let d = 8; d < 512; d += 20) { q.beginPath(); q.arc(d + 2, 9, 4.5, 0, PI * 2); q.arc(d + 2, 119, 4.5, 0, PI * 2); q.fill(); }
        q.fillStyle = ['#ffd23f', '#ff4d6d', '#ffffff', '#5ad7ff', '#7dff8a'][n % 5]; let fs = 78; q.font = 'bold ' + fs + 'px Arial, sans-serif'; while (q.measureText(show).width > 480 && fs > 30) { fs -= 2; q.font = 'bold ' + fs + 'px Arial, sans-serif'; }
        q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(show, 256, 66);
        const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; NYC_TEX.push(t); const mq = new THREE.Mesh(new THREE.PlaneGeometry(80 * Z, 20 * Z), fbasic({ map: t })); mq.rotation.x = PI / 2; mq.position.set(x * Z, -21.1 * Z, (L.top + 31) * Z); L.g.add(mq); L.geos.push(mq.geometry);
        big.add(c); big.add(c + 1); c++; }
    }
    if (theater) for (const b of blds) if (!big.has(b.col)) box(L.g, 34, 8, 2, 0xfff3c0, colX(b.col) / Z, -19, L.top + 27, { mat: fbasic({ color: 0xfff3c0 }), ns: 1 }); // marquee canopies
  }
  for (const [nm, a, b, span] of spec.lms || []) L.g.add(NYC_LM[nm](L, { cols: [a, b], span }));
  L.gaps = gaps; L.span = spec.span || 1;
}

/* ---- street furniture you have to walk around ---- */
function NycProp(zone, r) {
  const g = new THREE.Group(), k = Math.floor(r * 6);
  if (zone === 'park' || zone === 'boss') {
    if (k < 3) return Tree(k % 3);
    if (k === 3) { box(g, 26, 8, 2, 0x5a3a22, 0, 0, 8); box(g, 26, 2, 8, 0x5a3a22, 0, 4, 13); for (const x of [-11, 11]) box(g, 2, 8, 8, 0x2a2a2a, x, 0, 4); return g; } // park bench
    if (k === 4) { box(g, 22, 18, 12, 0x6b6e74, 0, 0, 6); box(g, 16, 12, 6, 0x7d8088, 3, -2, 14); return g; }                        // Manhattan schist rock
    box(g, 2, 2, 34, 0x2a3a2a, 0, 0, 17); box(g, 6, 6, 6, 0xfff3c0, 0, 0, 36, { m: { emissive: 0x8a7a30 } }); box(g, 8, 8, 2, 0x2a3a2a, 0, 0, 40); return g; // lamp
  }
  if (k === 0) { upright(cyl(3.4, 10, 10), 0xd62828, 0, 0, 5, g); box(g, 9, 2.4, 2.4, 0xd62828, 0, 0, 7); upright(cyl(2.4, 3, 8), 0xffd23f, 0, 0, 11, g); upright(cyl(4.4, 1.6, 10), 0xd62828, 0, 0, 0.8, g); g.scale.setScalar(1.8); return g; } // fire hydrant
  if (k === 1) { box(g, 12, 10, 16, 0x1d4fae, 0, 0, 9); box(g, 12, 10, 3, 0x1d4fae, 0, 0, 18); box(g, 8, 0.6, 2, 0x111111, 0, -5.2, 14, { ns: 1 }); for (const x of [-5, 5]) box(g, 2, 8, 2, 0x1d1d26, x, 0, 1); return g; } // blue mailbox
  if (k === 2) { // hot dog cart with an umbrella
    box(g, 22, 12, 12, 0xd9dde2, 0, 0, 10); box(g, 22, 12, 2, 0xffd23f, 0, 0, 16.5); for (const x of [-8, 8]) { const w = new THREE.Mesh(cyl(3, 1.6, 10), mat(0x1d1d26)); w.position.set(x * Z, -6.5 * Z, 3 * Z); g.add(w); }
    box(g, 1, 1, 18, 0x9aa5b1, 0, 0, 26); for (let s = 0; s < 4; s++) { const p = box(g, 13, 13, 1.4, s % 2 ? 0xffd23f : 0x2b8ff0, 0, 0, 35); p.rotation.z = s * PI / 8; } return g;
  }
  if (k === 3) { // newsstand
    box(g, 30, 16, 20, 0x2f6a3a, 0, 0, 10); box(g, 32, 18, 2, 0x1d4a2a, 0, 0, 21); box(g, 26, 1, 10, 0xf4f1e8, 0, -8.2, 10, { ns: 1 });
    for (let m = 0; m < 6; m++) box(g, 3.6, 0.6, 5, [0xe63946, 0x2b8ff0, 0xffd23f, 0x3ccf6e, 0xff9f1c, 0x9b5de5][m], -10 + m * 4, -8.8, 10, { ns: 1 }); return g;
  }
  if (k === 4 && zone === 'china') { // fruit stand
    box(g, 28, 14, 10, 0x8a5a32, 0, 0, 5); for (let s = 0; s < 6; s++) box(g, 8, 6, 3, [0xff9f1c, 0xe63946, 0x3ccf6e, 0xffd23f, 0x9b5de5, 0xff5d7a][s], -9 + (s % 3) * 9, (s < 3 ? -3 : 3), 11.5);
    box(g, 32, 18, 1.4, 0xd62828, 0, 0, 24); for (const x of [-14, 14]) box(g, 1.4, 1.4, 14, 0x3a3a3a, x, -8, 17); return g;
  }
  if (k === 4 && zone === 'italy') { // cafe table with a tricolor umbrella
    upright(cyl(7, 1, 12), 0xffffff, 0, 0, 9, g); box(g, 1.4, 1.4, 9, 0x3a3a3a, 0, 0, 4.5); for (const x of [-9, 9]) { box(g, 5, 5, 1, 0x3a3a3a, x, 0, 6); box(g, 5, 1, 6, 0x3a3a3a, x, x > 0 ? 2.5 : -2.5, 9); }
    box(g, 1, 1, 20, 0x9aa5b1, 0, 0, 19); for (let s = 0; s < 3; s++) { const p = box(g, 14, 14, 1.4, [0x2a9d3a, 0xffffff, 0xc1121f][s], 0, 0, 29); p.rotation.z = s * PI / 6; } return g;
  }
  if (k === 4) { box(g, 14, 14, 9, 0x8a8f98, 0, 0, 4.5); const t = Tree(1); t.scale.setScalar(0.55); t.position.z = 9 * Z; g.add(t); return g; } // tree in a planter
  box(g, 10, 10, 12, 0x2f6a3a, 0, 0, 6); box(g, 11, 11, 1.4, 0x1d4a2a, 0, 0, 12.5); return g;                                     // green litter basket
}

/* ---- landmarks (see-through when you're close) ---- */
function lmMats() { const cache = {}; return (c, o) => cache[c + JSON.stringify(o || {})] || (cache[c + JSON.stringify(o || {})] = fmat(Object.assign({ color: c }, o || {}))); }
function texMat(draw, w, h, rx, ry, basic) { // a material painted with a canvas (and remembered for clean-up)
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  NYC_TEX.push(t); return (basic ? fbasic : fmat)({ map: t });
}
let NYC_TEX = [];
const stoneWin = (wall, glass, cols, rows, lit) => (k, w, h) => { k.fillStyle = wall; k.fillRect(0, 0, w, h); const cw = w / cols, rh = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { k.fillStyle = (i * 7 + j * 5) % 9 === 0 ? (lit || '#ffe9a0') : glass; k.fillRect(i * cw + cw * 0.25, j * rh + rh * 0.18, cw * 0.5, rh * 0.62); } };
function lmBox(p, m, w, d, h, x, y, z) { const b = new THREE.Mesh(geo(w, d, h), m); b.position.set(x * Z, y * Z, z * Z); p.add(b); return b; }
const NYC_LM = {
  pagoda(L, s) { // Chinatown's pagoda-roofed bank building
    const g = new THREE.Group(), M = lmMats(), cx = (colX(s.cols[0]) + colX(s.cols[1])) / 2 / Z, W2 = (s.cols[1] - s.cols[0] + 1) * 42;
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, texMat(stoneWin('#efe6d0', '#3d4a5c', 4, 3), 64, 64, W2 / 40, 3), W2, 32, 36, 0, 1, 18);
    for (let x = -W2 / 2 + 12; x <= W2 / 2 - 12; x += 30) lmBox(g, M(0xc1121f), 4, 4, 30, x, -16, 15);                       // red pillars
    lmBox(g, M(0xd4a017, { emissive: 0x3a2a00 }), W2 + 2, 34, 3, 0, 1, 31);
    for (const [w, d, z] of [[W2 + 16, 46, 38], [W2 - 4, 38, 42], [W2 * 0.6, 30, 52], [W2 * 0.48, 22, 56], [W2 * 0.3, 14, 64], [W2 * 0.18, 10, 68]]) lmBox(g, M(0x2a7a4a), w, d, 4, 0, 1, z); // green tiled roofs
    for (const sx of [-1, 1]) for (const [x, z] of [[W2 / 2 + 8, 41], [W2 * 0.3, 55]]) lmBox(g, M(0x2a7a4a), 6, 6, 3, sx * x, -18, z + 2);              // upturned eaves
    lmBox(g, M(0xd4a017, { emissive: 0x3a2a00 }), 3, 3, 10, 0, 1, 74);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(80 * Z, 14 * Z), texMat((k, w, h) => { k.fillStyle = '#c1121f'; k.fillRect(0, 0, w, h); k.strokeStyle = '#ffd23f'; k.lineWidth = 6; k.strokeRect(4, 4, w - 8, h - 8); k.fillStyle = '#ffd23f'; k.font = 'bold 34px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('中國城  CHINATOWN', w / 2, h / 2 + 2, w - 20); }, 512, 90));
    sign.rotation.x = PI / 2; sign.position.set(0, -18.8 * Z, 24 * Z); g.add(sign); // in front of the pillars
    return g;
  },
  flatiron(L, s) { // the Flatiron Building: a tall triangle pointing at you
    const g = new THREE.Group(), M = lmMats(), cx = colX(8) / Z, r = 81, H = 122;
    g.position.set(cx * Z, 0, L.top * Z);
    const wall = texMat(stoneWin('#e8d6b8', '#4a5a6a', 6, 8), 96, 128, 10, 7);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r * Z, r * Z, H * Z, 3, 1), wall); t.rotation.x = -PI / 2; t.scale.x = 0.86; t.position.set(0, (-19 + r) * Z, (H / 2 + 6) * Z); g.add(t); L.geos.push(t.geometry);
    const base = new THREE.Mesh(new THREE.CylinderGeometry((r + 1) * Z, (r + 1) * Z, 8 * Z, 3, 1), M(0x5a4a3a)); base.rotation.x = -PI / 2; base.scale.x = 0.86; base.position.set(0, (-19 + r) * Z, 4 * Z); g.add(base); L.geos.push(base.geometry);
    for (const [z, k] of [[H + 6, 1.04], [H + 9, 1.0], [40, 1.02]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry((r * k) * Z, (r * k) * Z, 3 * Z, 3, 1), M(0xcdb894)); c.rotation.x = -PI / 2; c.scale.x = 0.86; c.position.set(0, (-19 + r) * Z, z * Z); g.add(c); L.geos.push(c.geometry); }
    return g;
  },
  macys(L, s) { // Macy's at Herald Square
    const g = new THREE.Group(), M = lmMats(), a = s.cols[0], b = s.cols[1], cx = (colX(a) + colX(b)) / 2 / Z, W2 = (b - a + 1) * 42, H = 74;
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, texMat(stoneWin('#b5654a', '#3d4a5c', 4, 6), 64, 96, W2 / 30, 6), W2, 32, H, 0, 1, H / 2);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W2 * Z, H * Z), texMat((k, w, h) => {
      k.fillStyle = '#c47a5a'; k.fillRect(0, 0, w, h); k.fillStyle = '#e8dcc6'; k.fillRect(0, 0, w, 16); k.fillRect(0, h * 0.62, w, 10);
      for (let f = 0; f < 6; f++) for (let x = 20; x < w - 20; x += 34) { k.fillStyle = '#f4efe2'; k.fillRect(x - 2, 30 + f * 40 - 2, 22, 30); k.fillStyle = (x + f) % 5 === 0 ? '#ffe9a0' : '#3d4a5c'; k.fillRect(x, 30 + f * 40, 18, 26); }
      k.fillStyle = '#e8dcc6'; k.fillRect(w / 2 - 190, 18, 380, 70); k.fillStyle = '#e21a2c';
      k.font = 'bold 64px Georgia, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText("macy's", w / 2 + 30, 56);
      const star = (x, y, r) => { k.beginPath(); for (let i = 0; i < 10; i++) { const an = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; k.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } k.closePath(); k.fill(); };
      star(w / 2 - 120, 54, 26);
      const sy = h * 0.62 + 10; k.fillStyle = '#2a2f38'; k.fillRect(0, sy, w, h - sy);
      for (let x = 10; x < w - 60; x += 92) { k.fillStyle = '#ffe9c0'; k.fillRect(x, sy + 34, 70, h - sy - 40); k.fillStyle = '#e21a2c'; k.fillRect(x - 2, sy + 10, 76, 18); k.fillStyle = '#fff'; k.font = 'bold 14px Georgia, serif'; k.fillText("macy's", x + 35, sy + 20); }
      k.fillStyle = '#e21a2c'; k.font = 'bold 22px Arial, sans-serif'; k.fillText('HERALD SQUARE', w / 2, h * 0.62 + 5);
    }, 1320, 212));
    front.rotation.x = PI / 2; front.position.set(0, -15.3 * Z, H / 2 * Z); g.add(front);
    for (const x of [-W2 / 2 + 30, -W2 / 6, W2 / 6, W2 / 2 - 30]) { lmBox(g, M(0xd9d6cf), 1, 1, 18, x, -16, H * 0.62 + 18); const f = lmBox(g, M(0xffffff), 12, 0.6, 7, x + 6, -16, H * 0.62 + 23); // flags
      for (let k2 = 0; k2 < 3; k2++) lmBox(g, M(0xc1121f), 12, 0.7, 1, x + 6, -16.1, H * 0.62 + 20.5 + k2 * 2.2); lmBox(g, M(0x1d3a8a), 5, 0.8, 3.6, x + 2.5, -16.2, H * 0.62 + 24.5); }
    return g;
  },
  rock30(L, s) { // 30 Rockefeller Plaza: a slim limestone slab stepping up to the sky
    const g = new THREE.Group(), M = lmMats(), cx = colX(8) / Z;
    g.position.set(cx * Z, 0, L.top * Z);
    const lime = texMat((k, w, h) => { k.fillStyle = '#e3dccb'; k.fillRect(0, 0, w, h); for (let x = 2; x < w; x += 8) { k.fillStyle = '#5a6270'; k.fillRect(x, 0, 4, h); } for (let y = 0; y < h; y += 8) { k.fillStyle = '#e3dccb'; k.fillRect(0, y, w, 2); } }, 64, 64, 6, 20);
    for (const [w, d, z0, z1] of [[118, 120, 0, 52], [96, 108, 52, 120], [80, 96, 120, 170], [66, 84, 170, 214]]) lmBox(g, lime, w, d, z1 - z0, 0, 41, (z0 + z1) / 2);
    lmBox(g, M(0xd9d0bc), 70, 88, 3, 0, 41, 215.5);
    lmBox(g, M(0xc9a227, { emissive: 0x4a3a00 }), 30, 1, 22, 0, -19.6, 12);                                              // gold entrance
    const p = new THREE.Mesh(new THREE.PlaneGeometry(26 * Z, 10 * Z), texMat((k, w, h) => { k.fillStyle = '#1d1d26'; k.fillRect(0, 0, w, h); k.fillStyle = '#e8c24a'; k.font = 'bold 60px Georgia, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('30', w / 2, h / 2 + 3); }, 128, 50));
    p.rotation.x = PI / 2; p.position.set(0, -19.9 * Z, 30 * Z); g.add(p);
    L.fadeAhead = 7;
    return g;
  },
  radiocity(L, s) { // Radio City Music Hall: neon marquee and the tall red sign on the corner
    const g = new THREE.Group(), M = lmMats(), a = s.cols[0], b = s.cols[1], cx = (colX(a) + colX(b)) / 2 / Z, W2 = (b - a + 1) * 42, H = 54;
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, texMat(stoneWin('#d9c9a8', '#3d4a5c', 6, 4), 96, 64, W2 / 40, 3), W2, 32, H, 0, 1, H / 2);
    const marq = new THREE.Mesh(new THREE.PlaneGeometry(W2 * Z, 12 * Z), texMat((k, w, h) => { k.fillStyle = '#1d1d26'; k.fillRect(0, 0, w, h); k.fillStyle = '#ff3355'; k.font = 'bold 52px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('RADIO CITY MUSIC HALL', w / 2, h / 2 + 3, w - 30); k.fillStyle = '#ffd23f'; for (let x = 6; x < w; x += 18) { k.fillRect(x, 4, 6, 6); k.fillRect(x, h - 10, 6, 6); } }, 1024, 80, 0, 0, true));
    marq.rotation.x = PI / 2; marq.position.set(0, -24 * Z, 24 * Z); g.add(marq);
    lmBox(g, M(0x1d1d26), W2, 8, 2, 0, -20, 17.5); lmBox(g, M(0x1d1d26), W2, 8, 2, 0, -20, 30.5);
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(9 * Z, 54 * Z), texMat((k, w, h) => { k.fillStyle = '#1d1d26'; k.fillRect(0, 0, w, h); k.fillStyle = '#ff2244'; k.font = 'bold 40px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; [...'RADIO CITY'].forEach((ch, i) => k.fillText(ch, w / 2, 26 + i * 42)); }, 64, 460, 0, 0, true));
    blade.rotation.x = PI / 2; blade.position.set((W2 / 2 - 6) * Z, -22 * Z, (H + 8) * Z); g.add(blade);
    return g;
  },
};
function ItalyArch(L) { // the lit "Welcome to Little Italy" arch over Mulberry Street
  const g = new THREE.Group(), xs = [colX(2) / Z + 21, colX(14) / Z - 21];
  for (const x of xs) { box(g, 2.4, 2.4, 50, 0x3a3d44, x, 0, L.top + 25); }
  const bulbs = [mat(0xfff3b0, { emissive: 0xc0a040 }), mat(0x3ccf6e, { emissive: 0x1a6a2a }), mat(0xff3355, { emissive: 0x7a1020 })];
  for (let k = 0; k <= 40; k++) { const f = k / 40, x = xs[0] + (xs[1] - xs[0]) * f, z = L.top + 50 + Math.sin(f * PI) * 16; box(g, 2, 2, 2, 0, x, 0, z, { mat: bulbs[k % 3], ns: 1 }); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(130 * Z, 16 * Z), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 768; c.height = 96; const k = c.getContext('2d'); k.fillStyle = '#fffaf0'; k.fillRect(0, 0, 768, 96); k.strokeStyle = '#c1121f'; k.lineWidth = 8; k.strokeRect(4, 4, 760, 88); k.textBaseline = 'middle'; k.textAlign = 'left'; let px = 52; const A1 = 'WELCOME TO ', A2 = 'LITTLE ITALY'; do { k.font = 'bold ' + px + 'px Georgia, serif'; px--; } while (k.measureText(A1 + A2).width > 720 && px > 12); const w1 = k.measureText(A1).width, x0 = (768 - k.measureText(A1 + A2).width) / 2; k.fillStyle = '#2a9d3a'; k.fillText(A1, x0, 50); k.fillStyle = '#c1121f'; k.fillText(A2, x0 + w1, 50); const t = new THREE.CanvasTexture(c); NYC_TEX.push(t); return t; })() }));
  sign.rotation.x = PI / 2; sign.position.set(0, 0, (L.top + 58) * Z); g.add(sign);
  return g;
}

/* ---- New York traffic ---- */
const SUBWAY_LINES = [['4', '#00933c'], ['N', '#fccc0a', '#1d1d26'], ['Q', '#fccc0a', '#1d1d26'], ['1', '#ee352e'], ['A', '#0039a6'], ['7', '#b933ad'], ['L', '#a7a9ac'], ['F', '#ff6319']];
function bulletTex(line) { const k0 = 'bullet' + line[0]; if (SIDE_TEX[k0]) return SIDE_TEX[k0]; const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d');
  k.fillStyle = line[1]; k.beginPath(); k.arc(32, 32, 30, 0, PI * 2); k.fill(); k.fillStyle = line[2] || '#ffffff'; k.font = 'bold 40px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(line[0], 32, 35);
  return (SIDE_TEX[k0] = new THREE.CanvasTexture(c)); }
function SubwayTrain() { // a stainless-steel New York subway train with its route sign
  const t = new THREE.Group(), line = SUBWAY_LINES[Math.floor(rand() * SUBWAY_LINES.length)], bm = new THREE.MeshBasicMaterial({ map: bulletTex(line), transparent: true }), n = 4 + Math.floor(rand() * 2);
  for (let k = 0; k < n; k++) {
    const x = -k * 62;
    box(t, 60, 26, 26, 0xc9ced6, x, 0, 17); box(t, 60.4, 26.4, 2, 0x9aa1aa, x, 0, 30.5);                                  // steel body, roof
    box(t, 52, 26.6, 7, 0x2a3440, x, 0, 21, { ns: 1 });                                                                  // window band
    for (const dx of [-18, 0, 18]) box(t, 7, 26.8, 18, 0xb0b6be, x + dx, 0, 15, { ns: 1 });                               // doors
    box(t, 60.2, 26.2, 1.4, line[1] === '#fccc0a' ? 0xfccc0a : 0x6a7078, x, 0, 9.5, { ns: 1 });
    for (const dx of [-20, 20]) for (const y of [-11, 11]) box(t, 8, 3, 6, 0x1b1c20, x + dx, y, 3);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(6 * Z, 6 * Z), bm); b.rotation.x = s * PI / 2; b.rotation.y = s < 0 ? 0 : PI; b.position.set((x + 24) * Z, s * 13.5 * Z, 21 * Z); t.add(b); }
  }
  box(t, 1, 22, 12, 0x2a3440, 30.4, 0, 21, { ns: 1 }); const f = new THREE.Mesh(new THREE.PlaneGeometry(8 * Z, 8 * Z), bm); f.rotation.x = PI / 2; f.rotation.y = -PI / 2; f.position.set(30.9 * Z, 0, 21 * Z); t.add(f);
  for (const y of [-7, 7]) box(t, 1, 4, 3, 0xfff3b0, 30.6, y, 11, { m: { emissive: 0xffe680 }, ns: 1 });
  t.userData.front = 31 * Z; t.userData.back = -((n - 1) * 62 + 31) * Z; t.userData.speed = 1.05; t.userData.kind = 'subway';
  return t;
}
function CityBus() { // a long city bus, blue stripe, route sign
  const t = new THREE.Group();
  box(t, 92, 28, 26, 0xf4f6f8, 0, 0, 17); box(t, 92.4, 28.4, 4, 0x1d4fae, 0, 0, 10); box(t, 88, 28.6, 8, 0x2a3440, -2, 0, 22, { ns: 1 });
  box(t, 2, 24, 10, 0x2a3440, 46.2, 0, 22, { ns: 1 }); box(t, 1, 14, 4, 0xffb000, 46.8, 0, 29.5, { m: { emissive: 0x7a5000 }, ns: 1 });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26 * Z, 7 * Z), new THREE.MeshLambertMaterial({ map: sideTex('MTA  M15', '#f4f6f8', '#1d4fae') })); m.rotation.x = s * PI / 2; m.rotation.y = s < 0 ? 0 : PI; m.position.set(-20 * Z, s * 14.3 * Z, 13 * Z); t.add(m); }
  box(t, 80, 24, 2, 0xd9dde2, 0, 0, 31);
  wheels(t, [-30, 30], [-13, 13], 10);
  for (const k of [-1, 1]) box(t, 1, 5, 3, 0xfff3b0, 46.3, k * 9, 9, { m: { emissive: 0xffe680 }, ns: 1 });
  t.userData.len = 94 * Z; t.userData.kind = 'citybus'; return t;
}
function IceCreamTruck() { // a white ice cream truck with a cone on top
  const t = new THREE.Group();
  box(t, 60, 26, 26, 0xf8f8f8, -4, 0, 17); box(t, 16, 26, 16, 0xf8f8f8, 30, 0, 12); box(t, 2, 22, 8, 0x2e4057, 37.5, 0, 16, { ns: 1 });
  box(t, 60.4, 26.4, 3, 0xff8fb1, -4, 0, 10); box(t, 60.4, 26.4, 2, 0x5ad7ff, -4, 0, 13);
  for (const s of [-1, 1]) { box(t, 22, 0.6, 10, 0x2a3440, -8, s * 13.3, 20, { ns: 1 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(30 * Z, 6 * Z), new THREE.MeshLambertMaterial({ map: sideTex('ICE CREAM', '#f8f8f8', '#e0457b') })); m.rotation.x = s * PI / 2; m.rotation.y = s < 0 ? 0 : PI; m.position.set(-4 * Z, s * 13.3 * Z, 27.5 * Z); t.add(m); }
  upright(cone(5, 12, 10), 0xd9a55a, -4, 0, 36, t).rotation.x = -PI / 2; box(t, 9, 9, 7, 0xffc0d8, -4, 0, 44);
  wheels(t, [-22, 24], [-12, 12], 9);
  t.userData.len = 70 * Z; t.userData.kind = 'icecream'; return t;
}
function NycCab() { const c = Car({ taxi: true }); c.userData.kind = 'taxi'; return c; }
function Bike(o = {}) { // a bike messenger, pedaling hard
  const g = new THREE.Group();
  for (const x of [-9, 9]) { const w = new THREE.Mesh(cyl(6, 1.2, 14), mat(0x1d1d26)); w.position.set(x * Z, 0, 6 * Z); g.add(w); }
  box(g, 18, 1.4, 1.4, 0x2b8ff0, 0, 0, 9); box(g, 1.4, 1.4, 8, 0x2b8ff0, -2, 0, 12); box(g, 1.4, 6, 1.4, 0x3a3a3a, 8, 0, 15);
  const rd = person(seated(g, -2, 0, 12), 'ride'); box(rd, 8, 7, 6, pickR([0xffb000, 0x3ccf6e, 0xe63946]), -5, 0, 9);             // rider with a messenger bag
  g.userData.len = 26 * Z; g.userData.kind = 'bike'; return g;
}
function Pedicab() { // a bike pulling a little two-seat cab
  const g = Bike(); g.userData.kind = 'pedicab';
  box(g, 18, 22, 10, 0xc1121f, -22, 0, 10); box(g, 18, 22, 1.4, 0x1d1d26, -22, 0, 30); for (const y of [-10, 10]) box(g, 1.4, 1.4, 16, 0x1d1d26, -14, y, 22);
  for (const y of [-11, 11]) { const w = new THREE.Mesh(cyl(6, 1.6, 14), mat(0x1d1d26)); w.position.set(-24 * Z, y * Z, 6 * Z); g.add(w); }
  seated(g, -24, -4, 12); seated(g, -24, 5, 12);
  g.userData.len = 50 * Z; return g;
}
function Carriage() { // Central Park horse carriage
  const g = new THREE.Group(), H = pickR([0xffffff, 0x6b4a2e, 0x1d1d26]);
  box(g, 22, 9, 10, H, 16, 0, 16); box(g, 7, 6, 9, H, 29, 0, 23); box(g, 6, 5, 4, H, 33, 0, 21);                          // horse
  for (const [x, y] of [[8, -3], [8, 3], [24, -3], [24, 3]]) box(g, 2.4, 2.4, 11, H, x, y, 5.5);
  box(g, 2, 5, 6, 0x3a2a1a, 27, 0, 28); box(g, 3, 1, 3, 0xd62828, 31, 4.6, 26, { ns: 1 });
  box(g, 28, 22, 12, 0x1d1d26, -16, 0, 14); box(g, 26, 20, 4, 0xc1121f, -18, 0, 19); box(g, 4, 20, 12, 0x1d1d26, -30, 0, 24);
  for (const x of [-26, -6]) for (const y of [-12, 12]) { const w = new THREE.Mesh(cyl(x < -10 ? 9 : 6, 1.4, 16), mat(0xc1121f)); w.position.set(x * Z, y * Z, (x < -10 ? 9 : 6) * Z); g.add(w); }
  seated(g, -4, 0, 20); box(g, 5, 5, 1, 0x1d1d26, -4, 0, 30.6); box(g, 3.4, 3.4, 5, 0x1d1d26, -4, 0, 33);                // driver in a top hat
  seated(g, -20, -5, 18); seated(g, -20, 5, 18);
  g.userData.len = 70 * Z; g.userData.kind = 'carriage'; return g;
}
function Rowboat() { // a rowboat on the lake in Central Park (you can stand in it)
  const g = new THREE.Group(), c = pickR([0x2b8ff0, 0x3ccf6e, 0xe63946, 0xffffff]);
  box(g, 34, 14, 4, c, 0, 0, 1); box(g, 26, 10, 2, 0x8a5a32, 0, 0, 3.4); box(g, 6, 10, 4, c, 17, 0, 2.6); box(g, 4, 8, 4, c, -17, 0, 2.6);
  for (const y of [-1, 1]) { const o = box(g, 1, 20, 1, 0x8a5a32, -4, y * 12, 4); o.rotation.x = y * 0.3; }
  g.userData.phase = rand() * 6; return g;
}
function BowBridge() { // a cream-colored cast-iron footbridge over the lake
  const g = Bridge(); g.traverse(m => { if (m.isMesh && m.material && m.material.color) m.material = mat(m.material.color.getHex() === 0xf2ede0 ? 0xefe6cc : 0xc9bfa0); });
  return g;
}
function Apple() { // what the giant ape throws
  const g = new THREE.Group();
  box(g, 14, 14, 12, 0xd62828, 0, 0, 0, { m: { emissive: 0x3a0000 } }); box(g, 12, 12, 16, 0xd62828, 0, 0, 0, { m: { emissive: 0x3a0000 } }); box(g, 16, 10, 10, 0xc11e1e, 0, 0, 0);
  box(g, 1.6, 1.6, 5, 0x5a3a22, 0, 0, 9.5); box(g, 5, 2.4, 1, 0x3ccf6e, 2.4, 0, 10.5); box(g, 3, 3, 2, 0xff8080, -3, -6, 4, { ns: 1 });
  g.userData.bounce = 1; return g;
}
function EmpireBoss() { // the Empire State Building with a giant ape on top hurling apples
  const b = new THREE.Group(), lime = new THREE.MeshLambertMaterial({ map: towerTex(0xd9d4c6, 0x4a5868, '#ffe9a0', 4, 14) });
  const tw = (w, d, z0, z1, m) => { const t = new THREE.Mesh(geo(w, d, z1 - z0), m || lime); t.position.set(0, 30 * Z, ((z0 + z1) / 2) * Z); b.add(t); return t; };
  tw(70, 60, 0, 30); tw(56, 46, 30, 150); tw(46, 38, 150, 162); tw(38, 32, 162, 172); tw(30, 26, 172, 180); tw(22, 20, 180, 192);
  for (const s of [-1, 1]) for (const z of [140, 160, 176]) box(b, 2, 2, 12, 0xffe9a0, s * (z < 150 ? 24 : z < 170 ? 20 : 12), 30 - (z < 150 ? 23 : z < 170 ? 19 : 13), z, { m: { emissive: 0xb0a040 }, ns: 1 }); // lit setbacks
  const lit = new THREE.MeshLambertMaterial({ color: 0xbfe0ff, emissive: 0x3a6aa0 });
  tw(16, 16, 192, 204, lit); upright(cyl(6, 12, 12), 0xd9d6cf, 0, 30, 210, b); upright(cyl(2.4, 26, 8), 0xc9ced6, 0, 30, 229, b); upright(cyl(0.8, 14, 6), 0xd9d6cf, 0, 30, 249, b);
  // the ape (it turns to face you and throws)
  const tur = new THREE.Group(); tur.position.set(0, 30 * Z, 204 * Z); b.add(tur);
  const ape = new THREE.Group(); ape.position.set(0, 10 * Z, 0); tur.add(ape);
  const F = 0x2a2420, F2 = 0x3a322c, Sk = 0x6b6a66, eyes = new THREE.MeshLambertMaterial({ color: 0xff3020, emissive: 0x220000 });
  for (const x of [-6, 6]) box(ape, 8, 9, 14, F, x, 0, 7);                                                              // legs
  box(ape, 26, 20, 22, F, 0, 2, 25); box(ape, 18, 6, 14, F2, 0, -8, 25);                                               // body and chest
  box(ape, 16, 15, 14, F, 0, -2, 42); box(ape, 12, 4, 8, Sk, 0, -9.6, 39); box(ape, 14, 4, 3, F2, 0, -9.4, 46);           // head, face, brow
  for (const x of [-3.4, 3.4]) box(ape, 2.6, 1, 2.2, 0, x, -11.6, 43.6, { mat: eyes, ns: 1 });
  box(ape, 6, 1, 2, 0x1d1d26, 0, -11.8, 37, { ns: 1 });
  const arms = [];
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 16 * Z, 0, 34 * Z); ape.add(a); box(a, 9, 9, 24, F, 0, 0, -10); box(a, 10, 10, 7, F2, 0, -1, -24); arms.push(a); }
  const held = Apple(); held.scale.setScalar(0.7); held.position.set(0, -2 * Z, -30 * Z); arms[1].add(held);
  b.userData.tur = tur; b.userData.eyes = eyes; b.userData.eyeCol = 0xff3020;
  b.userData.anim = (t, active) => {
    const thrown = tur.position.y > -8 * Z; // right after a throw
    arms[0].rotation.x = active ? Math.sin(t * 0.012) * 0.6 : Math.sin(t * 0.004) * 0.15;
    arms[1].rotation.x = thrown ? -2.4 : active ? -0.6 + Math.sin(t * 0.012 + 1) * 0.4 : Math.sin(t * 0.004 + 1) * 0.15;
    held.visible = !thrown; ape.position.z = active ? Math.abs(Math.sin(t * 0.01)) * 2 * Z : 0;
  };
  b.traverse(m => { if (m.isMesh) m.castShadow = false; });
  return b;
}
function LowerManhattan() { // behind the start: One World Trade Center, the skyline and the Brooklyn Bridge
  const g = new THREE.Group();
  const glass = new THREE.MeshPhongMaterial({ map: towerTex(0x9cc4e4, 0x6a94bc, '#e8f4ff', 5, 18), shininess: 60, specular: 0x557799 });
  const wtc = new THREE.Mesh(new THREE.CylinderGeometry(9 * Z, 26 * Z, 170 * Z, 4, 1), glass); wtc.rotation.x = PI / 2; wtc.rotation.y = PI / 4; wtc.position.set(-40 * Z, 20 * Z, 85 * Z); g.add(wtc);
  box(g, 40, 40, 12, 0xc9ced6, -40, 20, 6); upright(cyl(3, 6, 10), 0xc9ced6, -40, 20, 173, g); upright(cyl(1, 46, 8), 0xe8ecf0, -40, 20, 199, g);
  const st = towerTex(0xc9c4b8, 0x4a5a6a, '#ffe9a0', 4, 10), br = towerTex(0xa0563c, 0x3a4450, '#ffe9a0', 4, 8), gl = towerTex(0x7fa0b8, 0x4a6a86, '#e8f4ff', 5, 12);
  for (const [w, d, h, x, y, tx] of [[30, 30, 110, -95, 34, gl], [26, 24, 80, 10, 40, st], [22, 22, 64, -140, 0, br], [28, 26, 96, 40, 10, gl], [20, 20, 50, -10, -12, br], [24, 22, 70, -175, 30, st]]) {
    const m = new THREE.Mesh(geo(w, d, h), new THREE.MeshLambertMaterial({ map: tx })); m.position.set(x * Z, y * Z, (h / 2) * Z); g.add(m); box(g, w + 1, d + 1, 2, 0x8a8f98, x, y, h + 1);
  }
  // the Brooklyn Bridge heading off to the right over the East River
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420 * Z, 90 * Z), new THREE.MeshLambertMaterial({ color: 0x3f6f8a })); water.position.set(250 * Z, 10 * Z, 0.4 * Z); g.add(water);
  const S = 0xb8a47e, Sd = 0x5a4a3a;
  for (const tx of [130, 330]) {
    box(g, 30, 20, 26, S, tx, 10, 13); box(g, 24, 18, 64, S, tx, 10, 58); box(g, 26, 20, 4, S, tx, 10, 92);
    for (const s of [-1, 1]) { box(g, 6, 1, 26, Sd, tx + s * 6, 0.6, 60); box(g, 4, 1, 4, Sd, tx + s * 6, 0.6, 75); }               // the two pointed arches
  }
  box(g, 420, 16, 4, 0x6b5a4a, 250, 10, 30); box(g, 420, 17, 1.4, 0x8a7a6a, 250, 10, 32.6);
  for (const y of [3, 17]) {
    for (let k = 0; k <= 20; k++) { const f = k / 20, x = 130 + 200 * f, z = 90 - Math.sin(f * PI) * 54; box(g, 10.4, 1, 1, 0x3a3a3a, x, y, z, { ns: 1 }); if (k % 2 === 0 && z > 36) box(g, 0.6, 0.6, z - 32, 0x5a5a5a, x, y, 32 + (z - 32) / 2, { ns: 1 }); }
    for (let k = 0; k <= 8; k++) { const f = k / 8, x = 130 - 60 * f, z = 90 - 58 * f; box(g, 8, 1, 1, 0x3a3a3a, x, y, z, { ns: 1 }); }
    for (let k = 0; k <= 8; k++) { const f = k / 8, x = 330 + 60 * f, z = 90 - 58 * f; box(g, 8, 1, 1, 0x3a3a3a, x, y, z, { ns: 1 }); }
  }
  g.userData.update = () => {};
  return g;
}

/* ---- dressing each row of the course ---- */
/* ---- more New York landmarks ---- */
const lmCenter = s => (colX(s.cols[0]) + colX(s.cols[1])) / 2 / Z, lmWidth = s => (s.cols[1] - s.cols[0] + 1) * 42;
function towerMat(wall, glass, lit, cols, rows) { const t = towerTex(wall, glass, lit, cols, rows); NYC_TEX.push(t); return fmat({ map: t }); }
function usFlagTex() { const c = document.createElement('canvas'); c.width = 190; c.height = 100; const k = c.getContext('2d');
  for (let i = 0; i < 13; i++) { k.fillStyle = i % 2 ? '#ffffff' : '#b22234'; k.fillRect(0, i * 100 / 13, 190, 100 / 13 + 0.5); }
  k.fillStyle = '#3c3b6e'; k.fillRect(0, 0, 76, 54); k.fillStyle = '#ffffff'; for (let r = 0; r < 9; r++) for (let q = 0; q < (r % 2 ? 5 : 6); q++) k.fillRect(5 + q * 12 + (r % 2 ? 6 : 0), 4 + r * 5.6, 2.4, 2.4);
  const t = new THREE.CanvasTexture(c); NYC_TEX.push(t); return t; }
function frontPlane(g, mat, w, h, x, y, z) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * Z, h * Z), mat); m.rotation.x = PI / 2; m.position.set(x * Z, y * Z, z * Z); g.add(m); NYC_TEX.push(m.geometry); return m; }
function stepped(g, m, w, d, h, x, y, z, n = 5) { for (let k = 0; k < n; k++) lmBox(g, m, w * (1 - k / n), d, h / n, x, y, z + (k + 0.5) * h / n); } // a pediment or gable, ridge along y
function GiantApe() { // the giant ape: just scenery on top of the Empire State Building (it beats its chest and looks around)
  const ape = new THREE.Group(), F = 0x2a2420, F2 = 0x3a322c, Sk = 0x6b6a66;
  for (const x of [-6, 6]) box(ape, 8, 9, 14, F, x, 0, 7);
  box(ape, 26, 20, 22, F, 0, 2, 25); box(ape, 18, 6, 14, F2, 0, -8, 25);
  const head = new THREE.Group(); head.position.z = 42 * Z; ape.add(head);
  box(head, 16, 15, 14, F, 0, -2, 0); box(head, 12, 4, 8, Sk, 0, -9.6, -3); box(head, 14, 4, 3, F2, 0, -9.4, 4);
  for (const x of [-3.4, 3.4]) { box(head, 2.6, 1, 2.2, 0xffffff, x, -11.6, 1.6, { ns: 1 }); box(head, 1.2, 1.2, 1.2, 0x1d1d26, x, -12, 1.6, { ns: 1 }); }
  box(head, 6, 1, 2, 0x1d1d26, 0, -11.8, -5, { ns: 1 });
  const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 16 * Z, 0, 34 * Z); ape.add(a); box(a, 9, 9, 24, F, 0, 0, -10); box(a, 10, 10, 7, F2, 0, -1, -24); arms.push(a); }
  ape.userData.anim = t => { const beat = Math.floor(t / 2600) % 3 === 0; // every so often it beats its chest
    arms.forEach((a, k) => { a.rotation.x = beat ? -1.3 + Math.sin(t * 0.03 + k * PI) * 0.35 : Math.sin(t * 0.002 + k) * 0.12; a.rotation.y = beat ? (k ? -0.5 : 0.5) : 0; });
    head.rotation.z = Math.sin(t * 0.0011) * 0.6; ape.position.z = beat ? Math.abs(Math.sin(t * 0.02)) * 1.2 * Z : 0; };
  return ape;
}
Object.assign(NYC_LM, {
  trinity(L, s) { // Trinity Church: brownstone Gothic church with its tall spire, at the head of Wall Street
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), B = M(0x5e463a), B2 = M(0x4a362c);
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, B, 56, 30, 34, 0, 6, 17); stepped(g, B2, 56, 30, 14, 0, 6, 34);
    lmBox(g, B, 20, 20, 64, 0, -8, 32); lmBox(g, B2, 22, 22, 3, 0, -8, 64);
    for (const x of [-9, 9]) for (const y of [-17, 1]) lmBox(g, B2, 3, 3, 8, x, y, 68);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(11 * Z, 62 * Z, 4), B2); sp.rotation.x = PI / 2; sp.rotation.y = PI / 4; sp.position.set(0, -8 * Z, 95 * Z); g.add(sp); L.geos.push(sp.geometry);
    lmBox(g, M(0xd4a017, { emissive: 0x4a3a00 }), 2, 2, 8, 0, -8, 130);
    lmBox(g, M(0xf4efe2), 8, 1, 8, 0, -18.4, 50); lmBox(g, M(0x1d1d26), 1, 1.2, 3.4, 0, -18.8, 51);                                // clock
    lmBox(g, M(0x3a2a20), 8, 1, 14, 0, -18.4, 8); for (const x of [-20, 20]) lmBox(g, M(0x5a7aa8, { emissive: 0x101a2a }), 6, 1, 14, x, -9, 20); // door, windows
    for (const [x, y] of [[-48, -10], [-42, 8], [-36, -4], [38, -12], [46, 4], [40, 12]]) lmBox(g, M(0x9a9a9a), 4, 2, 6, x, y, 3); // old gravestones
    L.fadeAhead = 6; return g;
  },
  nyse(L, s) { // the New York Stock Exchange: marble columns, a pediment and a huge flag
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), W2 = lmWidth(s), Mb = M(0xe8e2d4), Mb2 = M(0xd9d2c2);
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, towerMat(0xd9d2c2, 0x4a5868, '#ffe9a0', 4, 8), W2, 30, 70, 0, 2, 35);
    lmBox(g, Mb2, W2 * 0.8, 10, 10, 0, -14, 5);                                                                           // podium
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(cyl(3.6, 40, 12), Mb); c.rotation.x = PI / 2; c.position.set((-W2 * 0.3 + k * W2 * 0.12) * Z, -16 * Z, 30 * Z); g.add(c); }
    lmBox(g, Mb, W2 * 0.82, 12, 8, 0, -14, 54); stepped(g, Mb2, W2 * 0.82, 12, 14, 0, -14, 58, 6);
    frontPlane(g, fmat({ map: usFlagTex(), side: THREE.DoubleSide }), W2 * 0.62, 34, 0, -20.5, 31);
    const tx = document.createElement('canvas'); tx.width = 512; tx.height = 48; const k = tx.getContext('2d'); k.fillStyle = '#e8e2d4'; k.fillRect(0, 0, 512, 48); k.fillStyle = '#3a3428'; k.font = 'bold 30px Georgia, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('NEW YORK STOCK EXCHANGE', 256, 26, 500);
    const t = new THREE.CanvasTexture(tx); NYC_TEX.push(t); frontPlane(g, fmat({ map: t }), W2 * 0.7, 6, 0, -20.2, 54);
    return g;
  },
  wtc(L, s) { // One World Trade Center: the tall tapering glass tower and its spire
    const g = new THREE.Group(), cx = lmCenter(s), glass = towerMat(0x9cc4e4, 0x6a94bc, '#e8f4ff', 5, 30);
    g.position.set(cx * Z, 21 * Z, L.top * Z);
    lmBox(g, fmat({ color: 0xc9ced6 }), 76, 76, 20, 0, 0, 10);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(16 * Z, 50 * Z, 230 * Z, 4, 1), glass); t.rotation.x = PI / 2; t.rotation.y = PI / 4; t.position.z = 135 * Z; g.add(t); L.geos.push(t.geometry);
    lmBox(g, fmat({ color: 0xd9dee5 }), 22, 22, 6, 0, 0, 253); const sp = new THREE.Mesh(cyl(1.4, 70, 8), fmat({ color: 0xeef2f6 })); sp.rotation.x = PI / 2; sp.position.z = 291 * Z; g.add(sp);
    L.fadeAhead = 9; return g;
  },
  flatiron(L, s) { // the Flatiron Building: a long thin wedge, square corner on 5th Ave, Broadway on the slant, rounded tip pointing north
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), H = 118;
    g.position.set(cx * Z, -19 * Z, L.top * Z);
    const sh = new THREE.Shape(); [[-19, 0], [19, 0], [19, 110], [17.6, 115], [15, 118], [12.6, 117]].forEach(([x, y], k) => k ? sh.lineTo(x * Z, y * Z) : sh.moveTo(x * Z, y * Z)); sh.closePath();
    const tex = towerTex(0xe8d6b8, 0x4a5a6a, '#ffe9a0', 4, 6); NYC_TEX.push(tex); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1 / (16 * Z), 1 / (14 * Z));
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: H * Z, bevelEnabled: false }), [M(0xcdb894), fmat({ map: tex })]); g.add(body); L.geos.push(body.geometry);
    const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 4 * Z, bevelEnabled: false }), M(0xbfa880)); cap.scale.set(1.05, 1.01, 1); cap.position.z = H * Z; g.add(cap); L.geos.push(cap.geometry);
    const base = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 10 * Z, bevelEnabled: false }), M(0x6a5a48)); base.scale.set(1.02, 1.005, 1); g.add(base); L.geos.push(base.geometry);
    L.fadeAhead = 6; return g;
  },
  esb(L, s) { // the Empire State Building, with the giant ape sitting on top (it doesn't throw anything)
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), lime = towerMat(0xd9d4c6, 0x4a5868, '#ffe9a0', 4, 24), k = 1.15;
    g.position.set(cx * Z, 23 * Z, L.top * Z);
    for (const [w, d, z0, z1] of [[70, 60, 0, 30], [56, 46, 30, 150], [46, 38, 150, 162], [38, 32, 162, 172], [30, 26, 172, 180], [22, 20, 180, 192]]) lmBox(g, lime, w * k, d * k, (z1 - z0) * k, 0, 0, (z0 + z1) / 2 * k);
    lmBox(g, M(0xbfe0ff, { emissive: 0x3a6aa0 }), 16 * k, 16 * k, 12 * k, 0, 0, 198 * k);
    const mast = new THREE.Mesh(cyl(2.4 * k, 40 * k, 8), M(0xc9ced6)); mast.rotation.x = PI / 2; mast.position.z = 224 * k * Z; g.add(mast);
    const perch = new THREE.Group(); perch.position.set(9 * Z, -2 * Z, 204 * k * Z); perch.rotation.z = 0.5; g.add(perch); // on the very top, clinging beside the mast
    const ape = GiantApe(); ape.scale.setScalar(0.42); perch.add(ape);
    L.anim = t => ape.userData.anim(t); L.fadeAhead = 10; return g;
  },
  bryant(L, s) { // Bryant Park: lawn and a grid of plane trees behind the Library
    const g = new THREE.Group(), cx = lmCenter(s), W2 = lmWidth(s);
    g.position.set(cx * Z, 0, L.top * Z);
    box(g, W2 - 4, 34, 1, 0x7cc25a, 0, 0, 0.5, { ns: 1 });
    for (let k = 0; k < 4; k++) { const t = Tree(k % 2); t.position.set((-W2 / 2 + 21 + k * 42) * Z, (k % 2 ? 8 : -6) * Z, 0); g.add(t); }
    return g;
  },
  nypl(L, s) { // the New York Public Library: white marble, arches and columns, and the two stone lions
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), W2 = lmWidth(s), Mb = M(0xf0ebdf), Mb2 = M(0xe2dccc);
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, towerMat(0xf0ebdf, 0x4a5868, '#ffe9a0', 6, 4), W2, 30, 46, 0, 4, 23);
    lmBox(g, Mb2, W2 * 0.46, 8, 44, 0, -14, 22);                                                                           // central portico
    for (let k = 0; k < 3; k++) lmBox(g, M(0x3a3428), 12, 1, 20, (-28 + k * 28), -18.4, 14);                              // three arches
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(cyl(2.4, 30, 10), Mb); c.rotation.x = PI / 2; c.position.set((-40 + k * 16) * Z, -19 * Z, 19 * Z); g.add(c); }
    lmBox(g, Mb, W2 * 0.48, 10, 6, 0, -15, 47); for (let k = 0; k < 4; k++) lmBox(g, Mb2, W2 * 0.6, 8, 1.4, 0, -20 - k * 2, 0.7 + k * 1.4); // steps
    const tx = document.createElement('canvas'); tx.width = 512; tx.height = 40; const k2 = tx.getContext('2d'); k2.fillStyle = '#f0ebdf'; k2.fillRect(0, 0, 512, 40); k2.fillStyle = '#4a4438'; k2.font = 'bold 24px Georgia, serif'; k2.textAlign = 'center'; k2.textBaseline = 'middle'; k2.fillText('THE NEW YORK PUBLIC LIBRARY', 256, 22, 500);
    const t = new THREE.CanvasTexture(tx); NYC_TEX.push(t); frontPlane(g, fmat({ map: t }), W2 * 0.46, 4, 0, -20.4, 47);
    for (const x of [-W2 * 0.38, W2 * 0.38]) { // a lion on a pedestal each side of the steps
      lmBox(g, Mb2, 18, 12, 8, x, -22, 4); const ln = M(0xd8d0bc);
      lmBox(g, ln, 14, 7, 6, x + 1, -22, 11); lmBox(g, ln, 7, 8, 9, x - 6, -22, 14); lmBox(g, M(0xc8bfa8), 9, 9, 8, x - 6, -22, 15); lmBox(g, ln, 3, 3, 2, x + 9, -22, 9);
    }
    return g;
  },
  onets(L, s) { // One Times Square: a narrow tower covered in giant screens, with the New Year's Eve ball on top
    const g = new THREE.Group(), cx = lmCenter(s);
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, fmat({ color: 0x3a3d44 }), 60, 30, 112, 0, 2, 56);
    const ads = [['#e63946', 'BROADWAY'], ['#08d9d6', 'TIMES SQ'], ['#ffd23f', 'NEW YEAR\'S EVE'], ['#7b2cbf', 'SHOWTIME'], ['#2ec4b6', 'NEW YORK']];
    ads.forEach(([c, txt], k) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 256, 96); x.fillStyle = '#fff'; x.font = 'bold 40px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 50, 240);
      const t = new THREE.CanvasTexture(cv); NYC_TEX.push(t); frontPlane(g, fbasic({ map: t }), 58, 20, 0, -13.3, 14 + k * 21); });
    const pole = new THREE.Mesh(cyl(1.2, 20, 8), fmat({ color: 0xc9ced6 })); pole.rotation.x = PI / 2; pole.position.z = 122 * Z; g.add(pole);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(8 * Z, 1), fbasic({ color: 0xcfe8ff })); ball.position.z = 134 * Z; g.add(ball); L.geos.push(ball.geometry);
    L.anim = t => { ball.rotation.z = t * 0.001; ball.material.color.setHSL((t * 0.0002) % 1, 0.6, 0.8); }; L.fadeAhead = 5;
    return g;
  },
  chrysler(L, s) { // the Chrysler Building: art-deco tower with its stainless-steel sunburst crown and needle spire
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), brick = towerMat(0xd9d6cf, 0x3a4450, '#ffe9a0', 4, 26);
    g.position.set(cx * Z, 4 * Z, L.top * Z);
    lmBox(g, brick, 72, 30, 50, 0, 0, 25); lmBox(g, brick, 46, 26, 80, 0, 0, 90); lmBox(g, M(0x6a6e78), 48, 28, 2, 0, 0, 51);
    const steel = texMat((k, w, h) => { k.fillStyle = '#d9e0e8'; k.fillRect(0, 0, w, h); k.fillStyle = '#1d2a3a'; for (let x = 4; x < w; x += 16) { k.beginPath(); k.moveTo(x, h - 4); k.lineTo(x + 6, 6); k.lineTo(x + 12, h - 4); k.fill(); } }, 128, 48, 2, 1);
    steel.emissive = new THREE.Color(0x2a3038);
    for (let k = 0; k < 6; k++) { const w = 40 - k * 6; lmBox(g, steel, w, w * 0.6, 7, 0, 0, 133.5 + k * 7); }
    const sp = new THREE.Mesh(new THREE.ConeGeometry(4 * Z, 36 * Z, 8), M(0xe8eef4, { emissive: 0x3a4048 })); sp.rotation.x = PI / 2; sp.position.z = 192 * Z; g.add(sp); L.geos.push(sp.geometry);
    for (const x of [-23, 23]) lmBox(g, M(0xc9ced6), 4, 6, 3, x, -13, 125);                                                // the steel eagles at the corners
    L.fadeAhead = 8; return g;
  },
  stpat(L, s) { // St. Patrick's Cathedral: white marble Gothic front with twin spires and a rose window
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), W2 = lmWidth(s), Mb = M(0xece6d8), Mb2 = M(0xd9d2c2);
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, Mb, W2 * 0.6, 32, 44, 0, 2, 22); stepped(g, Mb2, W2 * 0.6, 32, 18, 0, 2, 44, 6);
    for (const x of [-W2 * 0.3, W2 * 0.3]) { lmBox(g, Mb, 22, 22, 70, x, -4, 35); const sp = new THREE.Mesh(new THREE.ConeGeometry(12 * Z, 60 * Z, 8), Mb2); sp.rotation.x = PI / 2; sp.position.set(x * Z, -4 * Z, 100 * Z); g.add(sp); L.geos.push(sp.geometry); }
    const rose = new THREE.Mesh(new THREE.CircleGeometry(9 * Z, 16), fbasic({ color: 0x5a7ad8 })); rose.rotation.x = PI / 2; rose.position.set(0, -14.3 * Z, 34 * Z); g.add(rose); L.geos.push(rose.geometry);
    lmBox(g, M(0x4a3a2a), 12, 1, 18, 0, -14.4, 9);
    L.fadeAhead = 6; return g;
  },
  plaza(L, s) { // The Plaza Hotel: white French château with a green copper roof and flags
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s), W2 = lmWidth(s);
    g.position.set(cx * Z, 0, L.top * Z);
    lmBox(g, towerMat(0xf2ede2, 0x4a5868, '#ffe9a0', 4, 10), W2, 30, 78, 0, 2, 39);
    for (const [w, z] of [[W2, 80], [W2 * 0.94, 86], [W2 * 0.84, 92]]) lmBox(g, M(0x6aa88a), w, 28, 6, 0, 2, z);
    for (const x of [-W2 * 0.36, 0, W2 * 0.36]) stepped(g, M(0x5a9a7a), 22, 10, 16, x, -12, 92, 4);
    lmBox(g, M(0xb22234), 50, 8, 2, 0, -20, 12);
    const tx = document.createElement('canvas'); tx.width = 256; tx.height = 40; const k = tx.getContext('2d'); k.fillStyle = '#b22234'; k.fillRect(0, 0, 256, 40); k.fillStyle = '#fff'; k.font = 'bold 26px Georgia, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('THE PLAZA', 128, 22);
    const t = new THREE.CanvasTexture(tx); NYC_TEX.push(t); frontPlane(g, fmat({ map: t }), 40, 6, 0, -24.2, 12);
    for (const x of [-30, 0, 30]) { lmBox(g, M(0xd9d6cf), 1, 1, 14, x, -16, 103); frontPlane(g, fmat({ map: usFlagTex(), side: THREE.DoubleSide }), 10, 6, x + 5, -16, 107); }
    return g;
  },
  rock30(L, s) { // 30 Rockefeller Plaza: a slim limestone slab stepping up to the sky
    const g = new THREE.Group(), M = lmMats(), cx = lmCenter(s);
    g.position.set(cx * Z, 0, L.top * Z);
    const lime = texMat((k, w, h) => { k.fillStyle = '#e3dccb'; k.fillRect(0, 0, w, h); for (let x = 2; x < w; x += 8) { k.fillStyle = '#5a6270'; k.fillRect(x, 0, 4, h); } for (let y = 0; y < h; y += 8) { k.fillStyle = '#e3dccb'; k.fillRect(0, y, w, 2); } }, 64, 64, 6, 20);
    for (const [w, d, z0, z1] of [[118, 120, 0, 52], [96, 108, 52, 120], [80, 96, 120, 170], [66, 84, 170, 214]]) lmBox(g, lime, w, d, z1 - z0, 0, 41, (z0 + z1) / 2);
    lmBox(g, M(0xd9d0bc), 70, 88, 3, 0, 41, 215.5);
    lmBox(g, M(0xc9a227, { emissive: 0x4a3a00 }), 30, 1, 22, 0, -19.6, 12);
    const p30 = texMat((k, w, h) => { k.fillStyle = '#1d1d26'; k.fillRect(0, 0, w, h); k.fillStyle = '#e8c24a'; k.font = 'bold 60px Georgia, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('30', w / 2, h / 2 + 3); }, 128, 50);
    frontPlane(g, p30, 26, 10, 0, -20, 30);
    const rc = texMat((k, w, h) => { k.fillStyle = '#e3dccb'; k.fillRect(0, 0, w, h); k.fillStyle = '#b8901a'; k.font = 'bold 36px Georgia, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('ROCKEFELLER CENTER', w / 2, h / 2 + 2, w - 16); }, 512, 56, 0, 0, true);
    frontPlane(g, rc, 90, 10, 0, -19.8, 44);
    L.fadeAhead = 7; return g;
  },
});
/* ---- open-ground landmarks (streets, squares and Central Park) ---- */
function WashArch() { // Washington Square Arch: white marble, you walk through the middle
  const g = new THREE.Group(), Mb = mat(0xf2eee6), Mb2 = mat(0xe2dccf);
  for (const c of [7, 9]) { box(g, 34, 20, 52, 0, colX(c) / Z, 0, 26, { mat: Mb }); box(g, 6, 2, 22, 0, colX(c) / Z, -10.4, 30, { mat: Mb2, ns: 1 }); }
  box(g, 126, 22, 22, 0, colX(8) / Z, 0, 63, { mat: Mb }); box(g, 130, 24, 3, 0, colX(8) / Z, 0, 75, { mat: Mb2 });
  box(g, 50, 2, 6, 0, colX(8) / Z, -11.2, 58, { mat: Mb2, ns: 1 });
  for (let k = 0; k <= 8; k++) { const a = k / 8 * PI, x = colX(8) / Z - Math.cos(a) * 19, z = 34 + Math.sin(a) * 16; box(g, 5, 21, 5, 0, x, 0, z + 2, { mat: Mb }); } // the arch's curve
  return g;
}
function Fountain(r = 16, statue) { // round stone fountain with a spray
  const g = new THREE.Group();
  upright(cyl(r, 5, 20), 0xd9d2c2, 0, 0, 2.5, g); upright(cyl(r - 2, 1, 20), 0x6ab0d8, 0, 0, 5.2, g, { m: { emissive: 0x10304a }, ns: 1 });
  upright(cyl(4, 12, 10), 0xd9d2c2, 0, 0, 10, g); upright(cyl(7, 2, 12), 0xd9d2c2, 0, 0, 16, g);
  for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; box(g, 1.4, 1.4, 6, 0xd8f0ff, Math.cos(a) * 5, Math.sin(a) * 5, 20, { m: { transparent: true, opacity: 0.7 }, ns: 1 }); }
  if (statue) { const B = 0x4a7a6a; box(g, 5, 4, 10, B, 0, 0, 23); box(g, 4, 4, 4, B, 0, 0, 30); for (const s of [-1, 1]) { const w = box(g, 1.4, 8, 9, B, s * 3.6, 2, 27); w.rotation.y = s * 0.4; } box(g, 1.4, 1.4, 8, B, 3, -2, 31); } // the Angel of the Waters
  return g;
}
function RedSteps() { // the glowing red steps in Duffy Square, Times Square
  const g = new THREE.Group(), red = mat(0xe63946, { emissive: 0x7a1020 });
  for (let k = 0; k < 8; k++) box(g, 120, 4, 3 + k * 3, 0, colX(8) / Z, -16 + k * 4, (3 + k * 3) / 2, { mat: red });
  box(g, 120, 2, 1.4, 0xffffff, colX(8) / Z, -17.4, 1.5, { ns: 1 });
  return g;
}
function RinkScene(L) { // Rockefeller Center's rink and Christmas tree, east of 30 Rock
  const g = new THREE.Group(), cx = colX(10);
  g.position.set(cx, 0, 0);
  box(g, 208, 38, 1.6, 0x8a8478, 0, 0, 0.8); box(g, 196, 30, 1, 0xdff4ff, 0, 0, 1.9, { m: { emissive: 0x30506a } }); // the sunken plaza and the ice
  const sk = []; for (let k = 0; k < 6; k++) { const p = new THREE.Group(); g.add(p); box(p, 4, 3, 6, [0xe63946, 0x2b8ff0, 0xffd23f, 0x3ccf6e, 0x9b5de5, 0xff9f1c][k], 0, 0, 6); box(p, 3.4, 3.4, 3.4, 0xf2c9a0, 0, 0, 10.8); box(p, 3.6, 3.6, 1.4, 0x3a2a20, 0, 0, 13); for (const x of [-1.2, 1.2]) box(p, 1.4, 1.4, 4, 0x1d1d26, x, 0, 2.4); sk.push(p); }
  L.anim = t => sk.forEach((p, k) => { const a = t * 0.0007 + k * 1.05; p.position.set(Math.cos(a) * 62 * Z + 14 * Z, Math.sin(a) * 9 * Z, 0); p.rotation.z = a + PI; }); // skaters going round
  const pr = new THREE.Group(); pr.position.set(-62 * Z, 6 * Z, 0); g.add(pr); const gold = fmat({ color: 0xe0a82a, emissive: 0x5a3a00 }); // Prometheus: the gold statue over the rink
  lmBox(pr, fmat({ color: 0x3a3d44 }), 26, 14, 8, 0, 4, 4); lmBox(pr, fmat({ color: 0x5aa8d8, emissive: 0x10304a }), 30, 6, 1, 0, -6, 1);
  lmBox(pr, gold, 18, 7, 6, 0, 4, 11); lmBox(pr, gold, 6, 6, 6, -9, 4, 16); lmBox(pr, gold, 4, 4, 12, 6, 4, 18); lmBox(pr, gold, 10, 7, 4, 7, 4, 9);
  lmBox(pr, fbasic({ color: 0xff8a1a }), 4, 4, 4, 6, 4, 26); upright(cyl(8, 1.6, 16), 0xe0a82a, 0, 7, 22, pr).rotation.set(PI / 2, 0, 0); // the flame and the zodiac ring
  for (const y of [-17, 17]) box(g, 204, 1.4, 5, 0xc9a227, 0, y, 1.5, { m: { emissive: 0x3a2a00 } });
  for (const x of [-101, 101]) box(g, 1.4, 34, 5, 0xc9a227, x, 0, 1.5, { m: { emissive: 0x3a2a00 } });
  for (let x = -96; x <= 96; x += 24) { box(g, 1, 1, 30, 0xd9d6cf, x, -20, 15); box(g, 9, 0.6, 6, [0xe63946, 0x2b8ff0, 0xffd23f, 0x3ccf6e, 0xffffff, 0x9b5de5, 0xff9f1c][((x + 96) / 24) % 7], x + 4.5, -20, 27, { ns: 1 }); }
  const T = new THREE.Group(); T.position.set(-86 * Z, 14 * Z, 0); g.add(T); const tm = fmat({ color: 0x1f6a34 }), tb = fmat({ color: 0x5a3a22 });
  lmBox(T, tb, 6, 6, 10, 0, 0, 5);
  for (let k = 0; k < 7; k++) { const w = 40 - k * 5; lmBox(T, tm, w, w, 12, 0, 0, 14 + k * 11); }
  const lm = fbasic({ color: 0xffe066 }), lm2 = fbasic({ color: 0xff5d7a }), lm3 = fbasic({ color: 0x5ad7ff });
  for (let k = 0; k < 36; k++) { const lv = k % 7, w = 40 - lv * 5, a = k * 2.4; lmBox(T, [lm, lm2, lm3][k % 3], 2, 2, 2, Math.cos(a) * w / 2, Math.sin(a) * w / 2, 12 + lv * 11 + (k % 3) * 3); }
  lmBox(T, fbasic({ color: 0xfff3a0 }), 8, 8, 8, 0, 0, 96);
  return g;
}
function Water(g, w, d, x, y, z = 0.3) { box(g, w, d, 1, 0x4a8ab0, x, y, z, { m: { emissive: 0x0a2030 }, ns: 1 }); }
function PondScene() { // the Pond and Gapstow Bridge (southeast corner of the park)
  const g = new THREE.Group(), cx = colX(13) / Z;
  Water(g, 200, 34, cx, 0); for (const [x, y] of [[-90, -12], [80, 10], [-60, 14], [94, -10]]) box(g, 14, 10, 6, 0x7a7d84, cx + x, y, 3);
  for (let k = 0; k <= 10; k++) { const a = k / 10 * PI; box(g, 8, 18, 4, 0x8a7a6a, cx + Math.cos(a) * -36, 0, 2 + Math.sin(a) * 14); } // stone arch bridge
  box(g, 76, 20, 3, 0x8a7a6a, cx, 0, 17.5); for (const x of [-34, 34]) box(g, 4, 20, 8, 0x7a6a5a, cx + x, 0, 21);
  return g;
}
function WollmanRink() { const g = new THREE.Group(), cx = colX(9) / Z; box(g, 196, 32, 1, 0xe8f6ff, cx, 0, 0.6, { m: { emissive: 0x203040 } }); for (const y of [-16, 16]) box(g, 200, 1.4, 4, 0xffffff, cx, y, 2); for (const x of [-99, 99]) box(g, 1.4, 32, 4, 0xffffff, cx + x, 0, 2); return g; }
function ZooScene() { // Central Park Zoo: brick arcade, the musical clock and the sea lion pool
  const g = new THREE.Group(), cx = colX(13.5) / Z, Br = 0xa0563c;
  box(g, 160, 20, 26, Br, cx, 8, 13); for (let k = 0; k < 6; k++) box(g, 12, 1, 16, 0x3a2a20, cx - 65 + k * 26, -2.4, 9, { ns: 1 });
  box(g, 20, 12, 36, Br, cx - 60, -6, 18); box(g, 22, 14, 3, 0x6b4a3a, cx - 60, -6, 37.5); upright(cyl(5, 1, 14), 0xf4efe2, cx - 60, -12.6, 28, g).rotation.set(0, 0, 0);
  const cl = box(g, 10, 1, 10, 0xf4efe2, cx - 60, -12.4, 28, { ns: 1 }); box(g, 1, 1.2, 4, 0x1d1d26, cx - 60, -13, 29, { ns: 1 });
  upright(cyl(24, 4, 20), 0xd9d2c2, cx + 30, -6, 2, g); upright(cyl(22, 1, 20), 0x4a8ab0, cx + 30, -6, 4.2, g, { ns: 1 });
  for (const [x, y] of [[-8, -4], [6, 6]]) { box(g, 10, 4, 4, 0x3a3a3a, cx + 30 + x, -6 + y, 5); box(g, 4, 4, 4, 0x3a3a3a, cx + 34 + x, -6 + y, 7.5); } // sea lions
  return g;
}
function Elm() { // a tall American elm, like the ones lining the Mall
  const g = new THREE.Group(); box(g, 5, 5, 34, 0x5a4030, 0, 0, 17);
  for (const [w, z, c] of [[40, 38, 0x3f8a3a], [46, 46, 0x4a9a42], [36, 54, 0x55a84a]]) box(g, w, w * 0.8, 10, c, 0, 0, z);
  return g;
}
function BelvedereCastle() { // Belvedere Castle on Vista Rock
  const g = new THREE.Group(), cx = colX(4) / Z, S = 0x8a8478, S2 = 0x6b665c;
  box(g, 120, 34, 12, 0x6b6e74, cx, 0, 6); box(g, 70, 24, 24, S, cx + 10, 2, 24); for (let x = -22; x <= 42; x += 8) box(g, 4, 24, 4, S, cx + x, 2, 38);
  box(g, 18, 18, 52, S, cx - 30, 0, 26); for (const [x, y] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) box(g, 4, 4, 5, S, cx - 30 + x, y, 54.5);
  box(g, 1, 1, 14, 0xd9d6cf, cx - 30, 0, 64); box(g, 10, 0.6, 6, 0x2b8ff0, cx - 25, 0, 68, { ns: 1 });
  box(g, 6, 1, 10, S2, cx - 30, -9.4, 32, { ns: 1 });
  return g;
}
function BallField(x) { // a North Meadow ball field: the diamond runs back from home plate, with a backstop behind it
  const g = new THREE.Group(), y0 = -50, h = 50, dirt = 0xc9935a; // home plate one row in front, second base one row back
  const dm = box(g, 76, 76, 0.5, dirt, x, y0 + h, 0.35, { ns: 1 }); dm.rotation.z = PI / 4;                      // the infield dirt
  const gr = box(g, 56, 56, 0.5, 0x6fb84e, x, y0 + h, 0.6, { ns: 1 }); gr.rotation.z = PI / 4;                    // the infield grass
  upright(cyl(7, 0.8, 14), dirt, x, y0 + h, 0.9, g, { ns: 1 }); box(g, 3, 1, 0.6, 0xffffff, x, y0 + h, 1.4, { ns: 1 }); // pitcher's mound and rubber
  upright(cyl(10, 0.6, 14), dirt, x, y0, 0.7, g, { ns: 1 });
  for (const [bx, by] of [[0, 0], [h, h], [0, 2 * h], [-h, h]]) { const b = box(g, 4.4, 4.4, 1, 0xffffff, x + bx, y0 + by, 1.4, { ns: 1 }); b.rotation.z = PI / 4; } // home and the bases
  for (const sd of [-1, 1]) { const l = box(g, 1.4, 112, 0.4, 0xffffff, x + sd * 39.6, y0 + 39.6, 0.8, { ns: 1 }); l.rotation.z = -sd * PI / 4; } // the foul lines
  const m = mat(0x7a8088, { transparent: true, opacity: 0.5 });
  for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.45; box(g, 11, 0.8, 18, 0, x + Math.sin(a) * 14, y0 - 2 - Math.cos(a) * 14, 9, { mat: m, ns: 1 }).rotation.z = -a; }
  for (let k = 0; k < 6; k++) { const a = (k - 2.5) * 0.45; box(g, 1, 1, 19, 0x5a5f68, x + Math.sin(a) * 14, y0 - 2 - Math.cos(a) * 14, 9.5, { ns: 1 }); }
  for (const sd of [-1, 1]) { box(g, 18, 4, 4, 0x2a6a3a, x + sd * 28, y0 - 6, 2); box(g, 18, 1, 4, 0x2a6a3a, x + sd * 28, y0 - 4, 5); } // the benches
  return g;
}
function Backstop(x) { // a baseball backstop on the Great Lawn
  const g = new THREE.Group(), m = mat(0x7a8088, { transparent: true, opacity: 0.55 });
  for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.4; box(g, 12, 1, 22, 0, x + Math.sin(a) * 14, 10 - Math.cos(a) * 14, 11, { mat: m, ns: 1 }).rotation.z = -a; }
  for (let k = 0; k < 6; k++) { const a = (k - 2.5) * 0.4; box(g, 1.2, 1.2, 24, 0x5a5f68, x + Math.sin(a) * 14, 10 - Math.cos(a) * 14, 12); }
  box(g, 30, 30, 0.6, 0xc9a06a, x, -4, 0.4, { ns: 1 });
  return g;
}
function Needle() { // Cleopatra's Needle, the ancient obelisk just west of the Met
  const g = new THREE.Group(), cx = colX(9) / Z;
  box(g, 22, 22, 6, 0x8a8478, cx, 0, 3); box(g, 16, 16, 6, 0x9a948a, cx, 0, 9);
  const ob = new THREE.Mesh(new THREE.CylinderGeometry(4.6 * Z, 7 * Z, 64 * Z, 4), mat(0xc9a07a)); ob.rotation.x = PI / 2; ob.rotation.y = PI / 4; ob.position.set(cx * Z, 0, 44 * Z); g.add(ob);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(4.6 * Z, 7 * Z, 4), mat(0xb89070)); tip.rotation.x = PI / 2; tip.rotation.y = PI / 4; tip.position.set(cx * Z, 0, 79.5 * Z); g.add(tip);
  return g;
}
function MetMuseum() { // the Metropolitan Museum of Art on the park's east edge (5th Ave)
  const g = new THREE.Group(), cx = colX(13) / Z, W2 = 206, Mb = mat(0xe8e2d4), Mb2 = mat(0xd9d2c2);
  box(g, W2, 34, 44, 0, cx, 4, 22, { mat: Mb }); box(g, W2 + 4, 36, 4, 0, cx, 4, 46, { mat: Mb2 });
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const c = new THREE.Mesh(cyl(2.6, 34, 10), Mb); c.rotation.x = PI / 2; c.position.set((cx + s * (12 + k * 9)) * Z, -14 * Z, 19 * Z); g.add(c); }
  for (const x of [-24, 0, 24]) box(g, 14, 1, 22, 0x4a4438, cx + x, -12.6, 13, { ns: 1 });                          // three arched doors
  for (const [x, c] of [[-60, 0xc1121f], [-40, 0x1d3a8a], [40, 0xd4a017], [60, 0x2a7a4a]]) box(g, 9, 1, 22, c, cx + x, -13.2, 26, { ns: 1 }); // banners
  for (let k = 0; k < 5; k++) box(g, 120, 6, 1.4, 0, cx, -17 - k * 3, 0.7 + k * 1.4, { mat: Mb2 });             // the famous steps
  const m = signPlane(g, 'THE METROPOLITAN MUSEUM OF ART', 110, 6, 0xe8e2d4, 0x4a4438, cx, -13, 40); NYC_TEX.push(m.material.map, m.material, m.geometry);
  return g;
}
function NaturalHistory() { // the American Museum of Natural History, across the park on Central Park West
  const g = new THREE.Group(), cx = colX(0) / Z - 36, W2 = 150, Gr = mat(0xc9b896), Gr2 = mat(0xb5a47e);
  box(g, W2, 34, 46, 0, cx, 4, 23, { mat: Gr }); box(g, 40, 36, 52, 0, cx, 4, 26, { mat: Gr2 });                       // granite front and the tall entrance block
  for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(cyl(2.8, 40, 10), Gr); c.rotation.x = PI / 2; c.position.set((cx - 15 + k * 10) * Z, -14 * Z, 22 * Z); g.add(c); }
  box(g, 16, 1, 20, 0x3a3428, cx, -12.6, 11, { ns: 1 });
  for (const x of [-70, 70]) { box(g, 14, 30, 58, 0, cx + x, 4, 29, { mat: Gr2 }); const r = new THREE.Mesh(new THREE.ConeGeometry(9 * Z, 12 * Z, 4), mat(0x5a7a6a)); r.rotation.x = PI / 2; r.rotation.y = PI / 4; r.position.set((cx + x) * Z, 4 * Z, 64 * Z); g.add(r); } // corner towers
  const m = signPlane(g, 'AMERICAN MUSEUM OF NATURAL HISTORY', 100, 6, 0xc9b896, 0x3a3428, cx, -13.4, 44); NYC_TEX.push(m.material.map, m.material, m.geometry);
  const wx = colX(1) / Z + 22; box(g, 84, 42, 0.6, 0x9a978f, colX(0.5) / Z, 0, 0.3, { ns: 1 }); box(g, 4, 42, 6, 0x8a8478, wx, 0, 3); // Central Park West's sidewalk, then the park wall for (let y = -18; y <= 18; y += 12) box(g, 5, 5, 8, 0x7a746a, wx, y, 4); // the park's stone wall: the museum is outside it, on Central Park West
  box(g, 1.4, 1.4, 30, 0x3a4a3a, wx - 6, -19, 15, { ns: 1 }); const st = signPlane(g, 'CENTRAL PARK W', 34, 6, 0x1f6a3a, 0xffffff, wx - 6, -20, 31); NYC_TEX.push(st.material.map, st.material, st.geometry);
  return g;
}
function Reservoir(first) { // the Reservoir: a big fenced lake with the running track around it
  const g = new THREE.Group(), cx = colX(8) / Z;
  Water(g, 460, 44, cx, 0, 0.4);
  box(g, 470, 1, 1, 0x1d1d26, cx, first ? -19 : 19, 8, { ns: 1 }); for (let x = -232; x <= 232; x += 16) box(g, 1, 1, 9, 0x1d1d26, cx + x, first ? -19 : 19, 4.5, { ns: 1 });
  for (const x of [-235, 235]) { box(g, 1, 44, 1, 0x1d1d26, cx + x, 0, 8, { ns: 1 }); for (let y = -20; y <= 20; y += 10) box(g, 1, 1, 9, 0x1d1d26, cx + x, y, 4.5, { ns: 1 }); }
  return g;
}
function ConservatoryGarden() { // the formal Conservatory Garden and its wrought-iron gate
  const g = new THREE.Group(), cx = colX(13) / Z;
  for (const [x, y] of [[-80, -10], [-80, 10], [-40, -10], [-40, 10], [40, -10], [40, 10], [80, -10], [80, 10]]) box(g, 26, 10, 8, 0x2f7a3a, cx + x, y, 4);
  const f = Fountain(12); f.position.set(cx * Z, 0, 0); g.add(f);
  for (const x of [-12, 12]) box(g, 4, 4, 36, 0x1d1d26, colX(15) / Z + 14 + x, 0, 18); box(g, 28, 2, 6, 0xc9a227, colX(15) / Z + 14, 0, 34, { m: { emissive: 0x3a2a00 }, ns: 1 });
  for (let x = -10; x <= 10; x += 4) box(g, 1, 1, 30, 0x1d1d26, colX(15) / Z + 14 + x, 0, 15, { ns: 1 });
  return g;
}
function HarlemMeer() { // Harlem Meer and the Dana Discovery Center at the top of the park
  const g = new THREE.Group(), cx = colX(12.5) / Z;
  Water(g, 250, 36, cx, 0); for (const [x, y] of [[-110, 12], [100, -12], [-40, -14]]) box(g, 12, 10, 5, 0x7a7d84, cx + x, y, 2.5);
  box(g, 40, 22, 18, 0xe8dcc6, cx + 60, 6, 9); stepped(g, mat(0x6b4a3a), 44, 24, 10, cx + 60, 6, 18, 4); box(g, 8, 8, 14, 0xe8dcc6, cx + 74, 6, 32);
  return g;
}
/* ---- big landmarks just past the edges of the route (you can see them, not reach them) ---- */
function SideLandmark(kind) {
  const g = new THREE.Group();
  if (kind === 'brooklyn') { // the Brooklyn Bridge heading east toward Brooklyn
    const S = 0xb8a47e, Sd = 0x5a4a3a;
    box(g, 420, 16, 4, 0x6b5a4a, 210, 0, 30); for (const tx of [120, 330]) { box(g, 30, 20, 26, S, tx, 0, 13); box(g, 24, 18, 64, S, tx, 0, 58); box(g, 26, 20, 4, S, tx, 0, 92); for (const s of [-1, 1]) box(g, 6, 1, 26, Sd, tx + s * 6, -9.6, 60); }
    for (const y of [-7, 7]) { for (let k = 0; k <= 20; k++) { const f = k / 20, x = 120 + 210 * f, z = 90 - Math.sin(f * PI) * 54; box(g, 11, 1, 1, 0x3a3a3a, x, y, z, { ns: 1 }); if (k % 2 === 0 && z > 36) box(g, 0.6, 0.6, z - 32, 0x5a5a5a, x, y, 32 + (z - 32) / 2, { ns: 1 }); }
      for (let k = 0; k <= 8; k++) { const f = k / 8; box(g, 13, 1, 1, 0x3a3a3a, 120 - 110 * f, y, 90 - 58 * f, { ns: 1 }); } }
  } else if (kind === 'grandcentral') { // Grand Central Terminal: three tall arched windows and the clock
    box(g, 170, 40, 56, 0xe2d9c4, 85, 0, 28); for (let k = 0; k < 3; k++) box(g, 30, 1, 36, 0x5a7aa8, 40 + k * 45, -20.4, 30, { m: { emissive: 0x101a2a }, ns: 1 });
    stepped(g, mat(0xd9cfb8), 140, 30, 16, 85, 0, 56, 4); upright(cyl(7, 1, 16), 0xf4efe2, 85, -21, 62, g).rotation.set(0, 0, 0); box(g, 12, 1, 12, 0xd4a017, 85, -20.6, 62, { m: { emissive: 0x4a3a00 }, ns: 1 });
  } else if (kind === 'met') { // the Metropolitan Museum of Art on 5th Avenue
    box(g, 200, 40, 40, 0xe8e2d4, 100, 0, 20); for (let k = 0; k < 8; k++) { const c = new THREE.Mesh(cyl(3, 30, 10), mat(0xf0ebdf)); c.rotation.x = PI / 2; c.position.set((40 + k * 18) * Z, -22 * Z, 17 * Z); g.add(c); }
    box(g, 160, 6, 8, 0xe8e2d4, 100, -21, 36); for (const x of [60, 100, 140]) box(g, 10, 1, 20, [0xc1121f, 0x1d3a8a, 0xd4a017][(x - 60) / 40], x, -24.5, 22, { ns: 1 });
    for (let k = 0; k < 5; k++) box(g, 120, 6, 1.4, 0xd9d2c2, 100, -24 - k * 3, 0.7 + k * 1.4);
  } else if (kind === 'guggenheim') { // the Guggenheim's white spiral
    for (let k = 0; k < 5; k++) upright(cyl(34 + k * 6, 9, 24), 0xf4f1e8, 80, 0, 5 + k * 9, g);
    for (let k = 0; k < 5; k++) upright(cyl(34.4 + k * 6, 2, 24), 0xbcc4cc, 80, 0, 9 + k * 9, g, { ns: 1 });
    box(g, 50, 40, 60, 0xe8e4da, 150, 10, 30);
  } else if (kind === 'boathouse') { // the Loeb Boathouse on the Lake
    box(g, 120, 34, 16, 0xe8dcc6, 70, 0, 8); stepped(g, mat(0x3a6a4a), 126, 38, 10, 70, 0, 16, 4); for (let k = 0; k < 5; k++) box(g, 14, 1, 10, 0x5a7aa8, 25 + k * 22, -17.4, 8, { ns: 1 });
  } else if (kind === 'dakota') { // the Dakota on Central Park West
    box(g, 160, 40, 70, 0xd9c8a0, -80, 0, 35); for (const x of [-140, -80, -20]) stepped(g, mat(0x5a6a5a), 24, 30, 24, x, 0, 70, 4); box(g, 164, 44, 3, 0x7a6a4a, -80, 0, 70);
  }
  return g;
}
function HarbourStart() { // behind the start: New York Harbor, the Statue of Liberty, the Staten Island Ferry and Battery Park
  const g = new THREE.Group();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900 * Z, 220 * Z), new THREE.MeshLambertMaterial({ color: 0x3f6f8a })); water.position.set(0, -80 * Z, 0.4 * Z); g.add(water);
  box(g, 900, 12, 4, 0x8a8478, 0, 30, 2); for (let x = -420; x <= 420; x += 70) { const t = Tree(x % 3 ? 0 : 1); t.position.set(x * Z, 46 * Z, 0); g.add(t); }
  // Castle Clinton, the round old fort in Battery Park
  upright(cyl(26, 16, 18), 0xc9a07a, 90, 50, 8, g); upright(cyl(26.4, 2, 18), 0xa8805a, 90, 50, 17, g); box(g, 10, 1, 10, 0x3a2a20, 90, 23.6, 6);
  // Liberty Island and the Statue of Liberty, out in the harbor to the southwest
  const L = new THREE.Group(); L.position.set(-56 * Z, -40 * Z, 0); g.add(L); const Cu = 0x5fb89a, Cu2 = 0x4fa88a;
  box(L, 90, 60, 4, 0x7cc25a, 0, 0, 2); for (const r of [0, PI / 4]) { const f = box(L, 44, 44, 8, 0xb5ad9a, 0, 0, 8); f.rotation.z = r; }
  box(L, 22, 22, 30, 0xc9bfa6, 0, 0, 27); box(L, 18, 18, 8, 0xb5ad9a, 0, 0, 45);                                   // pedestal
  box(L, 14, 12, 26, Cu, 0, 0, 62); box(L, 11, 10, 12, Cu2, 0, 0, 80);                                              // robes
  box(L, 7, 7, 8, Cu, 0, 0, 90); for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.42; const sp = box(L, 1.2, 1.2, 7, Cu, Math.sin(a) * 4, -Math.cos(a) * 0.6, 97); sp.rotation.y = a; } // head and crown
  box(L, 4, 4, 24, Cu, 7, 0, 92); box(L, 3, 3, 8, Cu2, 7, 0, 107); box(L, 4, 4, 5, 0xffc233, 7, 0, 113, { m: { emissive: 0xc07000 } }); // raised arm with the torch
  const tab = box(L, 3, 7, 10, Cu2, -8, -3, 70); tab.rotation.y = 0.3;
  // the Staten Island Ferry
  const fer = new THREE.Group(); fer.position.set(-400 * Z, -60 * Z, 1 * Z); g.add(fer);
  box(fer, 80, 24, 10, 0xff8c1a, 0, 0, 5); box(fer, 64, 20, 10, 0xff8c1a, 0, 0, 15); box(fer, 66, 21, 4, 0x2a3440, 0, 0, 15, { ns: 1 }); box(fer, 20, 14, 6, 0xffffff, 0, 0, 23);
  g.userData.update = dt => { fer.position.x += 0.03 * (dt || 16); if (fer.position.x > 420 * Z) fer.position.x = -420 * Z; };
  return g;
}
function PileDriver() { // a working construction site: the pile driver's hammer slams down
  const p = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0xffa21f, emissive: 0 });
  box(p, 40, 40, 0.6, 0x8a6a4a, 0, 0, 0.3, { ns: 1 });                                                          // dug-up dirt
  for (const x of [-16, 16]) { box(p, 3, 3, 46, 0xffc233, x, 8, 23); for (let z = 6; z < 44; z += 8) { const b = box(p, 1, 1, 9, 0x1d1d26, x, 9.6, z + 4, { ns: 1 }); b.rotation.y = 0.7; } }
  box(p, 38, 5, 4, 0xffc233, 0, 8, 47); box(p, 6, 3, 3, 0, 0, 5, 50, { mat: lm, ns: 1 });
  const ham = new THREE.Group(); p.add(ham); box(ham, 22, 18, 12, 0x3a3d44, 0, 0, 6); box(ham, 23, 19, 2, 0xffc233, 0, 0, 12); box(ham, 2, 2, 30, 0x2a2a2a, 0, 0, 28, { ns: 1 });
  for (const x of [-19, 19]) { upright(cone(3, 8, 8), 0xff6a00, x, -18, 4, p); box(p, 6, 6, 1, 0xff6a00, x, -18, 0.5); }
  box(p, 40, 1, 4, 0xff6a00, 0, -20, 10, { ns: 1 }); for (let x = -16; x <= 16; x += 8) box(p, 4, 1.2, 4, 0xffffff, x, -20.2, 10, { ns: 1 }); // striped barrier
  p.userData.lm = lm; p.userData.snd = 'bump'; p.userData.T = { warn: 900, slam: 140, hold: 500, back: 700 };
  p.userData.pose = v => { ham.position.z = (1 + 30 * v) * Z; };
  return p;
}
function SubwayGrate() { // a sidewalk subway grate: steam puffs out, then it drops open under you
  const p = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0x5a5f68, emissive: 0 }), plates = [];
  box(p, 38, 36, 1, 0x050308, 0, 0, -0.2, { ns: 1 });
  for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(s * 19 * Z, 0, 0.6 * Z); p.add(h); box(h, 19, 34, 1.4, 0x4a4f58, -s * 9.5, 0, 0);
    for (let y = -14; y <= 14; y += 4) box(h, 15, 1.2, 0.4, 0x1d1d22, -s * 9.5, y, 0.8, { ns: 1 }); plates.push([h, s]); }
  box(p, 40, 2, 1, 0, 0, -17.5, 0.8, { mat: lm, ns: 1 }); box(p, 40, 2, 1, 0, 0, 17.5, 0.8, { mat: lm, ns: 1 });
  p.userData.lm = lm; p.userData.snd = 'bump'; p.userData.T = { warn: 1100, slam: 220, hold: 900, back: 400 };
  p.userData.pose = v => plates.forEach(([h, s]) => { h.rotation.y = s * (1 - v) * 1.45; });
  const w = new THREE.Vector3();
  p.userData.step = (warn, open) => { if (!warn || open < 1 || Math.random() > 0.45) return; p.getWorldPosition(w); // steam only while it's warning, before it drops open
    particle(w.x + (Math.random() - 0.5) * 28 * Z, w.y + (Math.random() - 0.5) * 24 * Z, w.z + 3 * Z, 0xf2f2f2, 0.02, 0.12 + Math.random() * 0.08, 1100, 1.8 + Math.random()); }; // subway steam
  return p;
}
function HarlemBoss() { // the end: a Harlem apartment building on Central Park North; people lean out of its windows and throw apples
  const b = new THREE.Group(), W2 = 640, H = 176, FY = -10;                       // FY: the front face
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const q = cv.getContext('2d'); // brick
  q.fillStyle = '#9a4a32'; q.fillRect(0, 0, 64, 32); q.fillStyle = '#7e3a26'; for (let y = 0; y < 32; y += 8) { q.fillRect(0, y, 64, 1.5); for (let x = (y / 8) % 2 ? 0 : 8; x < 64; x += 16) q.fillRect(x, y, 1.5, 8); }
  const bt = new THREE.CanvasTexture(cv); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(W2 / 24, H / 12);
  box(b, W2, 40, H, 0, 0, 10, H / 2, { mat: new THREE.MeshLambertMaterial({ map: bt }) });
  const stone = mat(0xe2d8c4), stone2 = mat(0xcfc3aa), iron = mat(0x1d1f24);
  // the ground floor: a limestone base with shops and their awnings
  box(b, W2 + 2, 42, 38, 0, 0, 10, 19, { mat: stone }); box(b, W2 + 6, 44, 4, 0, 0, 10, 40, { mat: stone2 });
  const SH = [['SOUL FOOD', 0xc1121f], ['BARBER SHOP', 0x1d3a8a], ['BODEGA', 0x2a7a4a], ['JAZZ CLUB', 0x7b2cbf], ['BAKERY', 0xd97706], ['RECORDS', 0x1d1d26]];
  SH.forEach(([nm, c], k) => { const x = -W2 / 2 + 55 + k * 106;
    box(b, 76, 1, 22, 0x2a3a4a, x, FY - 11.2, 13, { ns: 1, m: { emissive: 0x1a2430 } }); box(b, 14, 1.2, 24, 0x3a2a20, x + 40, FY - 11.4, 12, { ns: 1 });
    const aw = box(b, 80, 10, 2, c, x, FY - 16, 28); aw.rotation.x = -0.35;
    const m = signPlane(b, nm, 70, 7, c, 0xffffff, x, FY - 11.6, 33.5); m.material.side = THREE.FrontSide; });
  // upper floors: big framed windows
  const COLSW = 10, ROWS = 5, SP = 62, WW = 36, WH = 24, F0 = 50, FH = 25, wins = [], esc = new Set([2, 7]);
  const frame = mat(0xf2ead8), glass = new THREE.MeshLambertMaterial({ color: 0x1d2a3a, emissive: 0x0a1018 });
  for (let c = 0; c < COLSW; c++) for (let r = 0; r < ROWS; r++) {
    const x = -((COLSW - 1) * SP) / 2 + c * SP, z = F0 + r * FH;
    box(b, WW + 6, 2, WH + 6, 0, x, FY - 1, z + WH / 2, { mat: frame, ns: 1 });
    const gm = glass.clone(); box(b, WW, 2, WH, 0, x, FY - 1.6, z + WH / 2, { mat: gm, ns: 1 });
    box(b, 2, 2.4, WH, 0, x, FY - 2.2, z + WH / 2, { mat: frame, ns: 1 });                          // the middle mullion
    box(b, WW + 10, 5, 2.4, 0, x, FY - 2.4, z - 2, { mat: stone2, ns: 1 }); box(b, WW + 10, 3, 3, 0, x, FY - 1.6, z + WH + 4, { mat: stone2, ns: 1 }); // sill and lintel
    wins.push({ x, z, gm, c, r });
  }
  for (const c of esc) { const x = -((COLSW - 1) * SP) / 2 + c * SP; // black iron fire escapes
    for (let r = 0; r < ROWS; r++) { const z = F0 + r * FH - 3; box(b, WW + 22, 12, 1.4, 0, x, FY - 6, z, { mat: iron }); box(b, WW + 22, 1, 1, 0, x, FY - 12, z + 9, { mat: iron, ns: 1 });
      for (let k = -3; k <= 3; k++) box(b, 0.8, 0.8, 9, 0, x + k * 9, FY - 12, z + 4.5, { mat: iron, ns: 1 });
      if (r < ROWS - 1) { const l = box(b, 2, 2, 30, 0, x + (r % 2 ? 14 : -14), FY - 9, z + 13, { mat: iron, ns: 1 }); l.rotation.y = r % 2 ? 0.6 : -0.6; } } }
  // the cornice, a name over the door and the roof
  box(b, W2 + 10, 50, 6, 0, 0, 8, H + 1, { mat: stone2 }); for (let x = -W2 / 2 + 10; x <= W2 / 2 - 10; x += 26) box(b, 5, 4, 6, 0, x, FY - 14, H - 5, { mat: stone2, ns: 1 });
  const nm = signPlane(b, 'THE CENTRAL PARK NORTH', 120, 7, 0xe2d8c4, 0x5a3a22, 0, FY - 11.5, 46.5); nm.material.side = THREE.FrontSide;
  for (const x of [-220, 40, 230]) { upright(cyl(9, 14, 10), 0x8a5a32, x, 14, H + 12, b); upright(cyl(10, 7, 10), 0x5a3a22, x, 14, H + 22, b); for (const [dx, dy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) box(b, 1.4, 1.4, 6, 0x3a3a3a, x + dx, 14 + dy, H + 4, { ns: 1 }); }
  // the throwers: one per window when it's their turn, sized to the window
  const people = [], tur = new THREE.Group(); b.add(tur); b.userData.tur = tur;
  for (let k = 0; k < 3; k++) { const p = new THREE.Group(), lean = new THREE.Group(); p.visible = false; b.add(p); p.add(lean);
    box(lean, 13, 6, 9, pickR([0xe63946, 0x2b8ff0, 0x3ccf6e, 0xffd23f, 0x9b5de5, 0xff9f1c]), 0, 0, 4.5);
    box(lean, 8, 7, 7.5, pickR([0xf2c9a0, 0xc68a5e, 0x8a5a3a, 0x5a3a28]), 0, -0.5, 12.7); box(lean, 8.6, 7.6, 2.4, pickR([0x1d1d26, 0x6b4a2e, 0xd9c08a, 0x8a8a8a]), 0, 0, 17.4);
    for (const x of [-2, 2]) box(lean, 1.4, 0.6, 1.4, 0x1d1d26, x, -4.1, 13.6, { ns: 1 });
    const arm = new THREE.Group(); arm.position.set(7 * Z, 0, 8 * Z); lean.add(arm); box(arm, 3, 3, 10, 0xf2c9a0, 0, 0, 5);
    const ap = Apple(); ap.scale.setScalar(0.32); ap.position.set(0, -1 * Z, 11 * Z); arm.add(ap);
    p.userData = { lean, arm, ap }; people.push(p); }
  let pn = 0, last = -1;
  b.userData.pick = () => { let w; do { w = wins[Math.floor(Math.random() * wins.length)]; } while (esc.has(w.c) || wins.indexOf(w) === last || w.r > (Math.random() < 0.7 ? 0 : 1)); // the floors you can see last = wins.indexOf(w);
    const p = people[pn++ % people.length]; if (p.userData.w) p.userData.w.gm.emissive.setHex(0x0a1018);
    p.position.set(w.x * Z, (FY - 1) * Z, (w.z + 1) * Z); p.visible = true; p.userData.t = performance.now(); p.userData.w = w; w.gm.emissive.setHex(0xc8a040); // their room light comes on
    return { x: w.x * Z + 7 * Z, z: (TOP.backwall + w.z + 22) * Z }; };
  b.userData.anim = () => { const t = performance.now(); for (const p of people) { if (!p.visible) continue; const u = p.userData, a = t - u.t;
    if (a > 1800) { p.visible = false; u.w.gm.emissive.setHex(0x0a1018); u.w = null; continue; }
    const out = a < 300 ? a / 300 : a > 1450 ? Math.max(0, 1 - (a - 1450) / 300) : 1;                              // lean out of the window, then back in
    u.lean.position.y = -6 * out * Z; u.lean.rotation.x = -0.25 * out;
    u.arm.rotation.x = a < 350 ? 0 : a < 600 ? -(a - 350) / 250 * 2.2 : a < 700 ? -2.2 + (a - 600) / 100 * 3.2 : 1.0; // wind up, then throw
    u.ap.visible = a < 640; } };
  b.userData.rate = () => 1900 + Math.random() * 1000; b.userData.single = true; b.userData.range = 7;                                  // one apple at a time
  b.traverse(m => { if (m.isMesh) m.castShadow = false; });
  return b;
}
function nycGround(i) {
  const z = nycZone(i);
  if (isParkZone(z)) return [0x7cc25a, 0x74ba52, 0x5f9e44, 0x58953e];
  return { china: [0xcfc4b8, 0xc8bdb1, 0xa09488, 0x958a7e], italy: [0xc9b8a8, 0xc2b1a1, 0x9a8a7a, 0x8f7f70], village: [0xc9b8a8, 0xc2b1a1, 0x9a8a7a, 0x8f7f70], rock: [0xd9d2c4, 0xd2cbbd, 0xaaa398, 0x9f988d], times: [0xc9a0a0, 0xc29898, 0x9a7878, 0x8f6e6e] }[z] || [0xc9c6c0, 0xc2bfb9, 0x9a978f, 0x8f8c85];
}
const NYC_AVE = { fidi: 'BROADWAY', china: 'MOTT ST', italy: 'MULBERRY ST', village: '5 AV', flat: 'BROADWAY', herald: 'BROADWAY', times: 'BROADWAY', rock: '5 AV', cps: '5 AV' };
function streetSign(L, text, x, ave) { // green corner sign on a pole: the cross street, and the avenue under it
  box(L.g, 1.6, 1.6, 30, 0x3a4a3a, x, -19, L.top + 15, { ns: 1 });
  if (ave) { const a = signPlane(L.g, ave, 30, 6, 0x1f6a3a, 0xffffff, x, -20, L.top + 24); NYC_TEX.push(a.material.map, a.material, a.geometry); }
  const m = signPlane(L.g, text, 30, 6, 0x1f6a3a, 0xffffff, x, -20, L.top + 31); NYC_TEX.push(m.material.map, m.material, m.geometry);
}
function zoneBanner(L, name) { // tells you which part of Manhattan you've reached
  for (const x of [colX(1) / Z + 21, colX(15) / Z - 21]) { box(L.g, 2, 2, 46, 0x2a2f36, x, 18, L.top + 23, { ns: 1 }); const m = signPlane(L.g, name, 56, 9, 0x1d3a8a, 0xffffff, x, 17, L.top + 40); NYC_TEX.push(m.material.map, m.material, m.geometry); }
}
function placeLabel(L, name, at) { // a small brown park sign naming the spot
  const x = at !== undefined ? at : colX(1) / Z + 21; box(L.g, 1.6, 1.6, 22, 0x5a3a22, x, 16, L.top + 11, { ns: 1 });
  const m = signPlane(L.g, name, 40, 7, 0x5a3a22, 0xfff3d6, x, 15, L.top + 24); NYC_TEX.push(m.material.map, m.material, m.geometry);
}
function nycDress(L) {
  const i = L.i, s = nycRow(i), zone = s.zone, park = isParkZone(zone); L.geos = L.geos || []; L.texs = L.texs || [];
  NYC_TEX = []; FADE = [];
  if (L.type === 'wall') nycBlock(L, s);
  else if (L.type === 'grass') {
    if (s.occ) for (const [a, b] of s.occ) for (let c = a; c <= b; c++) L.occ.add(c);
    if (s.spots) for (const c of s.spots) L.occ.add(c);
    const add = m => { m.position.z += L.top * Z; L.g.add(m); return m; }; // set on top of the ground
    const LBL = { p: 'THE POND', r: 'WOLLMAN RINK', z: 'CENTRAL PARK ZOO', e: 'SHEEP MEADOW', m: 'THE MALL', F: 'BETHESDA FOUNTAIN', c: 'BELVEDERE CASTLE', g: i > NYC_LEN - 20 ? 'NORTH MEADOW' : 'GREAT LAWN', o: "CLEOPATRA'S NEEDLE", X: 'THE RESERVOIR', n: 'CONSERVATORY GARDEN', h: 'HARLEM MEER' };
    switch (s.ch) {
      case 'A': L.g.add(ItalyArch(L)); break;
      case 'H': add(WashArch()); break;
      case 'Z': add(RedSteps()); break;
      case 'K': add(RinkScene(L)); L.fadeAhead = 4; break;
      case 'p': add(PondScene()); break;
      case 'r': add(WollmanRink()); break;
      case 'z': add(ZooScene()); break;
      case 'm': for (const c of [4, 5, 11, 12]) { const e = Elm(); e.position.x = colX(c); add(e); } break;
      case 'F': { const f = Fountain(18, true); f.position.x = colX(8); add(f); break; }
      case 'c': add(BelvedereCastle()); break;
      case 'g': if (s.field !== undefined) add(BallField(colX(s.field) / Z)); else for (const c of [3, 8, 13]) { const t = Tree(c % 2); t.position.x = colX(c); add(t); } break;
      case 'o': add(Needle()); add(MetMuseum()); break;
      case 'X': add(Reservoir(true)); break;
      case 'n': add(ConservatoryGarden()); break;
      case 'h': add(HarlemMeer()); break;
    }
    if (s.reservoir) add(Reservoir(false));
    if (zone === 'village' && s.ch === 'G') { const f = Fountain(17); f.position.x = colX(8); add(f); L.occ.add(8); } // Washington Square's fountain
    if (LBL[s.ch]) placeLabel(L, LBL[s.ch], s.ch === 'o' ? colX(9) / Z - 30 : s.ch === 'g' ? colX(6) / Z : undefined); // the Needle's sign by the Needle; the lawn's sign out on the lawn
    if (zone === 'flat' && s.under) for (const c of [13, 15]) { const t = Tree(1); t.position.x = colX(c); add(t); L.occ.add(c); } // Madison Square Park, east of the Flatiron
    if (s.props) { const n = (s.ch === 'G' ? 3 : 2) + Math.floor(rand() * 3), pz = park || s.ch === 'G' ? 'park' : zone;
      for (let k = 0, tries = 0; k < n && tries < 40; tries++) { const c = Math.floor(rand() * COLS); if (blocked(L, c) || (i < 4 && Math.abs(c - MID) < 2) || ((nycRow(i + 1).type === 'river' || nycRow(i - 1).type === 'river') && (W.bridgeCols || []).includes(c))) continue; L.occ.add(c); k++; const o = NycProp(pz, rand()); o.position.set(colX(c), 0, L.top * Z); L.g.add(o); } }
    if (s.zstart) zoneBanner(L, NYC_NAME[zone]);
    if (zone === 'times' && nycRow(i + 1).ch === 'T' && !NYC_COURSE.slice(0, i).some(r => r.zone === 'times' && r.ch === 'T')) zoneBanner(L, 'BROADWAY');
  } else if (L.type === 'rail') { // subway entrances with their green globe lamps
    const glow = mat(0x3ccf6e, { emissive: 0x1a7a3a });
    for (const c of [1, 15]) { const x = colX(c) / Z + (c < MID ? 21 : -21);
      for (const dx of [-8, 8]) { box(L.g, 1.6, 1.6, 26, 0x2a3a2a, x + dx, 19, L.top + 13, { ns: 1 }); box(L.g, 5, 5, 5, 0, x + dx, 19, L.top + 28, { mat: glow, ns: 1 }); }
      const m = signPlane(L.g, 'SUBWAY', 20, 5, 0x1d1d26, 0xffffff, x, 18, L.top + 20); NYC_TEX.push(m.material.map, m.material, m.geometry); }
  } else if (L.type === 'road') {
    if (s.street) for (const c of [3, 12]) streetSign(L, s.street, colX(c) / Z + 21, !park && c === 3 ? NYC_AVE[zone] : null);
    if (!park || s.ch === 'R') for (const c of [Math.floor(rand() * 6) + 2, Math.floor(rand() * 6) + 9]) for (let y = -16; y <= 16; y += 6) box(L.g, 30, 3, 0.3, 0xf4f4f4, colX(c) / Z, y, 0.3, { ns: 1 }); // crosswalks
  }
  // what's past the edges: more city, the park's trees, or a landmark you can see but not reach
  const SIDE = { b: ['brooklyn', 1], J: ['grandcentral', 1], W: ['boathouse', 1], X: ['guggenheim', 1], F: ['dakota', -1] }[s.ch];
  if (SIDE && (s.ch !== 'W' || zone === 'park2')) { const lm = SideLandmark(SIDE[0]); lm.position.set(SIDE[1] * (HALF_U + 30) * Z, 0, L.top * Z); L.g.add(lm); }
  if (park && (L.type === 'grass' || L.type === 'wall')) for (const sd of [-1, 1]) if (!SIDE || SIDE[1] !== sd) for (let k = 0; k < 3; k++) { const t = Tree(k % 3); t.position.set(sd * (HALF_U + 30 + 50 * k) * Z, 0, L.top * Z); L.g.add(t); }
  if (!park && L.type !== 'road' && L.type !== 'river' && L.type !== 'chase' && zone !== 'start') {
    const sideMat = fmat({ map: winTex(), vertexColors: true }), roofMat = fmat({ color: 0x6a6e78 }), wc = WALLS[zone] || WALLS.flat;
    const sides = [-1, 1].filter(sd => !SIDE || SIDE[1] !== sd);
    if (sides.length) { const body = new THREE.Mesh(mergeBoxes(sides.map(sd => ({ w: 200, d: 38, h: 46 + (i % 3) * 8, x: sd * (HALF_U + 104), y: 0, z: L.top + (46 + (i % 3) * 8) / 2, c: wc[(i + (sd > 0 ? 2 : 0)) % wc.length] }))), [sideMat, roofMat]); L.g.add(body); L.geos.push(body.geometry); }
  }
  L.fadeMats = FADE.splice(0); L.texs.push(...NYC_TEX); NYC_TEX = [];
  if (!L.fadeMats.length) L.fadeMats = null;
}
function nycBackRow(L) { // past the exit: the street and the boss building's sidewalk
  ground(L, 0xc9c6c0, 0x9a978f);
}
function nycCar(L) { const s = L ? nycRow(L.i) : { ch: 'R' }; if (s.ch === 'D') { const r = rand(); return r < 0.4 ? Carriage() : r < 0.7 ? Bike() : r < 0.85 ? Pedicab() : NycCab(); } const r = rand(); return r < 0.55 ? NycCab() : r < 0.88 ? Car() : Bike(); }
function nycTruck(L) { const s = L ? nycRow(L.i) : { ch: 'R' }; if (s.ch === 'D') return Carriage(); return rand() < 0.6 ? CityBus() : Truck(); }

const MAZE_IDS = ['cannery', 'mansion', 'workshop', 'pyramid', 'nyc', 'london', 'paris'], isMaze = id => MAZE_IDS.includes(id);
const CAN_LEN = id => { if (THEME[id] && THEME[id].courseLen) return THEME[id].courseLen; const q = TEST && /[?&]canrows=(\d+)/.exec(location.search); return q ? +q[1] : clamp((CFG[id + 'Rows'] | 0) || 150, 40, 600); }; // rows from the start to the EXIT // rows from the start to the EXIT
THEME.mansion = {
  sky: 0x1e1530, hemi: [0xc9b8ff, 0x2a1f3a, 0.62], sun: [0xe2d6ff, 0.5], grass: [0x6b4429, 0x63402a, 0x3e2717, 0x382313], dirt: [0x3e2717, 0x2a180c],
  road: [0x5b2a6e, 0x4e245f], rail: [0x4a2e1a, 0x3e2717], sleeper: 0x2a180c, flowers: [0xfff3c4, 0x8a939f, 0x5b2a6e],
  obstacle: k => MansionThing(k), car: () => rand() < 0.5 ? TeaCart() : rand() < 0.5 ? FlyingRug() : HallGhost(), truck: () => HallGhost({ row: true }), train: () => HallGhost({ row: true }), floater: null,
  maze: true, claw: true, batty: true, grabber: Bat, startScene: MansionStart, wall: MansionWall, press: ArmorUnit, pressKind: 'axe', roller: Pumpkin, boss: OrganBoss, shot: LittleBat, shotKind: 'batbite', glow: 0xd9b23a,
  mix: { wall: 28, grass: 10, road: 22, trap: 15, press: 16 }, gapCol: 0x9b1d3a, exitCss: '#6a1fb0', exitGlow: [0x2a0a4a, 0x5a1aa0, 0x8a3ad8],
  exitBlock: [0x4a2e1a, 0x3e2717, 0xd9b23a], back: [0x2a180c, 0x24140a, 0x3a2312, 0x2a180c],
  why: { eagle: ['GOTCHA!', 'Too slow! A giant bat grabbed you'] },
};
THEME.workshop = {
  sky: 0xf6d9b8, hemi: [0xfff6e6, 0x9a7a5a, 0.72], sun: [0xfff2dc, 0.6], grass: [0xd9a066, 0xcf975e, 0xa87445, 0x9c6b3f], dirt: [0xa87445, 0x8a5a2e],
  road: [0x4d7fd1, 0x4573c2], rail: [0xb98a54, 0xa97c4a], sleeper: 0x7a5228, flowers: [0xe63946, 0x2b8ff0, 0xffc233, 0x3ccf6e, 0x8e5cf7],
  obstacle: k => ToyThing(k), car: () => { const r = rand(); return r < 0.33 ? RcCar() : r < 0.58 ? ToyTruck() : r < 0.9 ? Elf() : ToySoldier(); }, truck: () => rand() < 0.72 ? Elf({ row: true }) : ToySoldier({ row: true }), train: () => rand() < 0.5 ? SleighTrain() : ToyTrain(), startScene: XmasTree, floater: null,
  maze: true, claw: true, grabber: ToyCopter, wall: ToyWall, press: HammerUnit, pressKind: 'hammer', roller: BeachBall, boss: JackBox, shot: BouncyBall, shotKind: 'ball', beltItem: toyBeltItem,
  mix: { wall: 28, grass: 9, road: 18, rail: 8, belt: 9, press: 15 }, gapCol: 0x3ccf6e, exitCss: '#d62828', exitGlow: [0x5a0a0a, 0xa01a1a, 0xe03030],
  exitBlock: [0x3ccf6e, 0x2b8ff0, 0xffc233], back: [0xa87445, 0x9c6b3f, 0xe9c9a0, 0xd9b48a],
  why: { eagle: ['GOTCHA!', 'Too slow! A toy helicopter grabbed you'], train: ['CHOO CHOO!', 'Run over by a toy train'] },
};
/* ================= Dinosaur Valley ================= */
function giantShake(L, v) { // big creatures make the screen shake when they're near you
  if (state !== 'play' || !P.mesh) return; const dl = Math.abs(L.i - P.lane); if (dl > 3) return;
  const dx = Math.abs(v.position.x - P.x) / Z; if (dx > 260) return;
  const near = (1 - dl / 4) * (1 - dx / 300), step = 0.6 + 0.4 * Math.abs(Math.sin(gt * (v.userData.strideSp || 0.012) * 2));
  camShake = Math.max(camShake, v.userData.giant * near * step);
}
function stride(u) { const sp = u.strideSp || 0.012, a = u.strideA || 0.55; for (const l of u.stride) { const ph = gt * sp + l.userData.ph; l.rotation.y = Math.sin(ph) * a; l.position.z = l.userData.z0 + Math.max(0, -Math.cos(ph)) * (u.lift || 2.4) * Z; } }
function TRex() { // a charging T. rex: the "train" of Dinosaur Valley. Legs pumping, body steady, jaws snapping
  const t = new THREE.Group(), C = 0x6b7a3a, C2 = 0xb8b878, D = 0x3e4a22;
  const legs = [dLeg(t, -4, -8, 30, 10, 8, C, 0x3a3226, 0), dLeg(t, -4, 8, 30, 10, 8, C, 0x3a3226, PI)];
  for (const k of [-1, 1]) box(t, 16, 4, 18, C, -4, k * 8.6, 34);                                                       // big thighs
  box(t, 38, 20, 20, C, 0, 0, 40); box(t, 30, 16, 4, C2, 2, 0, 29.5); for (const x of [-10, -2, 6, 14]) box(t, 3, 20.4, 8, D, x, 0, 46, { ns: 1 }); // body, belly, stripes
  for (const [x, w, h, z] of [[-26, 18, 14, 41], [-40, 14, 10, 42], [-52, 10, 7, 42], [-62, 8, 5, 41]]) box(t, x === -26 ? 16 : 14, w * 0.8, h, C, x, 0, z); // the tail, held straight out
  box(t, 14, 14, 16, C, 22, 0, 48); for (const k of [-1, 1]) { const a = box(t, 6, 2, 2, C, 22, k * 7, 38); a.rotation.y = 0.6; box(t, 2, 2, 1.4, 0xfff3d6, 25.5, k * 7, 35.5, { ns: 1 }); } // neck and tiny arms
  const head = new THREE.Group(); head.position.set(26 * Z, 0, 54 * Z); t.add(head);
  box(head, 26, 15, 12, C, 10, 0, 4); box(head, 10, 15.4, 3, D, 4, 0, 10); for (const k of [-1, 1]) { box(head, 3, 1, 3, 0xffd23f, 6, k * 7.6, 6, { ns: 1 }); box(head, 1.4, 1.1, 1.4, 0x1d1d26, 6.6, k * 7.9, 6, { ns: 1 }); box(head, 4, 1, 1.6, D, 4, k * 7.8, 8.4, { ns: 1 }); }
  for (let x = 2; x <= 20; x += 3) for (const k of [-1, 1]) box(head, 1.4, 1, 2.4, 0xfff3d6, x, k * 6.6, -2.6, { ns: 1 });   // upper teeth
  box(head, 1.4, 1.4, 1, 0x1d1d26, 22, 3, 6, { ns: 1 }); box(head, 1.4, 1.4, 1, 0x1d1d26, 22, -3, 6, { ns: 1 });
  const jaw = new THREE.Group(); jaw.position.set(0, 0, -2 * Z); head.add(jaw); box(jaw, 22, 13, 4, C, 10, 0, -2); box(jaw, 20, 11, 1, 0xc04a4a, 10, 0, 0.2, { ns: 1 });
  for (let x = 4; x <= 20; x += 3) for (const k of [-1, 1]) box(jaw, 1.4, 1, 2.2, 0xfff3d6, x, k * 5.6, 1.4, { ns: 1 });  // lower teeth
  t.userData = { giant: 1.2, front: 50 * Z, back: -68 * Z, speed: 0.9, stride: legs, strideSp: 0.021, strideA: 0.6, lift: 3.5, jaw, head };
  return t;
}
function dLeg(g, x, y, top, w, d, col, foot, ph = 0) { // a dinosaur leg that swings from the hip and lifts its foot as it steps
  const l = new THREE.Group(); l.position.set(x * Z, y * Z, top * Z); l.userData.ph = ph; l.userData.z0 = top * Z; g.add(l);
  box(l, w, d, top * 0.55, col, 0, 0, -top * 0.27); box(l, w * 0.8, d * 0.8, top * 0.5, col, 0.6, 0, -top * 0.72); box(l, w + 3, d + 1, 2, foot || 0x3a3226, 1.6, 0, -top + 1); for (const t of [-1, 0, 1]) box(l, 1.6, 1.4, 1.4, 0xfff3d6, w / 2 + 3, t * d * 0.3, -top + 1, { ns: 1 }); return l;
}
function Triceratops() {
  const g = new THREE.Group(), pal = [[0x7a9a4a, 0x9ab86a, 0xd9823a], [0xc9823a, 0xe0a860, 0x5a8a3a], [0x5a8a7a, 0x7aaa98, 0xe0c040]][Math.floor(rand() * 3)], [C, C2, F] = pal, I = 0xfff3d6;
  const legs = [[13, -7, 0], [13, 7, PI], [-13, -7, PI], [-13, 7, 0]].map(([x, y, ph]) => dLeg(g, x, y, 11, 7, 7, C, 0, ph));
  box(g, 40, 20, 17, C, 0, 0, 18); box(g, 34, 16, 3, C2, 0, 0, 9.5); box(g, 30, 14, 3, C2, -2, 0, 27.4);
  for (const x of [-12, -2, 8]) for (const k of [-1, 1]) box(g, 5, 0.6, 4, 0x3a5a2a, x, k * 10.1, 21, { ns: 1 }); // stripes
  box(g, 15, 14, 12, C, 25, 0, 20); box(g, 5, 9, 7, 0x5a4a3a, 33.5, 0, 16);
  const fr = box(g, 4, 28, 22, F, 17, 0, 29); fr.rotation.y = -0.35;                                                       // the big frill
  for (const y of [-10, -4, 4, 10]) box(g, 4.6, 2.6, 2.6, C, 15.6, y, 39.5 - Math.abs(y) * 0.6, { ns: 1 });
  for (const k of [-1, 1]) { const h = box(g, 12, 2.2, 2.2, I, 34, k * 4.5, 27); h.rotation.y = -0.45; box(g, 1.8, 1, 1.8, 0x1d1d26, 29, k * 7.1, 23, { ns: 1 }); }
  const nh = box(g, 5, 2, 2, I, 34, 0, 21); nh.rotation.y = -0.6;
  const t1 = box(g, 16, 9, 9, C, -26, 0, 17); t1.rotation.y = 0.15; const t2 = box(g, 10, 5, 5, C, -37, 0, 13); t2.rotation.y = 0.3;
  g.userData.giant = 0.7; g.userData.len = 80 * Z; g.userData.kind = 'trike'; g.userData.bob = 0.5; g.userData.stride = legs; g.userData.strideSp = 0.011;
  return g;
}
function Ankylosaurus() {
  const g = new THREE.Group(), C = 0x9a8a5a, D = 0x6a5a3a;
  const legs = [[11, -8, 0], [11, 8, PI], [-11, -8, PI], [-11, 8, 0]].map(([x, y, ph]) => dLeg(g, x, y, 8, 6, 6, C, 0, ph));
  box(g, 38, 22, 11, C, 0, 0, 13); box(g, 34, 24, 4, D, 0, 0, 20);
  for (let x = -14; x <= 14; x += 7) for (const y of [-8, 0, 8]) upright(cone(2.4, 4, 6), 0xd9c890, x, y, 23.5, g);         // armor spikes
  for (const k of [-1, 1]) for (let x = -12; x <= 12; x += 8) { const s = box(g, 2, 6, 2, 0xd9c890, x, k * 13.5, 15); s.rotation.x = k * 0.5; }
  box(g, 10, 12, 8, C, 23, 0, 13); for (const k of [-1, 1]) box(g, 1.6, 1, 1.6, 0x1d1d26, 26, k * 6.1, 15, { ns: 1 });
  const t = box(g, 22, 6, 5, C, -28, 0, 12); t.rotation.y = 0.1; box(g, 9, 11, 7, D, -41, 0, 10); // the tail club
  g.userData.giant = 0.6; g.userData.len = 74 * Z; g.userData.kind = 'ankylo'; g.userData.bob = 0.3; g.userData.stride = legs; g.userData.strideSp = 0.009;
  return g;
}
function RaptorPack() { // a pack of little raptors running together
  const g = new THREE.Group(), n = 3 + Math.floor(rand() * 2), legs = [];
  for (let i = 0; i < n; i++) {
    const r = new THREE.Group(), C = [0x6a8a3a, 0xb5793a, 0x4a7a8a][i % 3]; r.position.set(-i * 30 * Z, ((i % 2) * 2 - 1) * 4 * Z, 0); g.add(r);
    legs.push(dLeg(r, 0, -2.5, 9, 2.6, 2.6, C, 0, i * 1.3), dLeg(r, 0, 2.5, 9, 2.6, 2.6, C, 0, i * 1.3 + PI));
    const b = box(r, 14, 7, 8, C, 0, 0, 13); b.rotation.y = -0.15; for (const x of [-3, 1, 5]) box(r, 1.4, 7.4, 3, 0x3a2a1a, x, 0, 16, { ns: 1 });
    const nk = box(r, 4, 4, 7, C, 7, 0, 18); nk.rotation.y = -0.4; box(r, 9, 5, 5, C, 11, 0, 22); box(r, 4, 4, 2, 0x5a3a2a, 14, 0, 19.6);
    for (const k of [-1, 1]) { box(r, 1.2, 0.6, 1.2, 0xffd23f, 12, k * 2.6, 23.4, { ns: 1 }); box(r, 4, 1.4, 1.4, C, 6, k * 3, 12).rotation.y = 0.6; }
    const tl = box(r, 16, 3, 3, C, -12, 0, 15); tl.rotation.y = -0.1;
  }
  g.children.forEach(c => { c.position.x += (n - 1) * 15 * Z; });
  g.userData.len = (n * 30 + 6) * Z; g.userData.kind = 'raptors'; g.userData.bob = 1.2; g.userData.stride = legs; g.userData.strideSp = 0.03;
  return g;
}
function Brachio() { // a long-necked giant (with a baby) crossing: the "train" of Dinosaur Valley
  const t = new THREE.Group(), legs = [];
  const one = (x0, s, C, Sp) => { const g = new THREE.Group(); g.position.x = x0 * Z; g.scale.setScalar(s); t.add(g);
    for (const [x, y] of [[18, -9], [18, 9], [-16, -9], [-16, 9]]) legs.push(dLeg(g, x, y, 26, 10, 10, C));
    box(g, 56, 26, 28, C, 0, 0, 38); box(g, 48, 22, 4, 0xc9d8c0, 0, 0, 23);
    for (const [x, y] of [[-14, -6], [-2, 7], [10, -5], [-20, 6], [4, 0]]) box(g, 7, 6, 1, Sp, x, y, 52.4, { ns: 1 });
    for (let i = 0; i <= 9; i++) { const q = i / 9, x = 22 + 30 * Math.sin(q * 1.2) / Math.sin(1.2), z = 44 + 44 * q, w = 12 - 4 * q; box(g, w + 2, w, 9, C, x, 0, z); } // one smooth neck from the shoulders up
    box(g, 18, 11, 10, C, 58, 0, 91); box(g, 6, 9, 3, C, 64, 0, 87);
    for (const k of [-1, 1]) box(g, 2, 1, 2, 0x1d1d26, 61, k * 5.6, 93, { ns: 1 });
    for (let i = 0; i <= 9; i++) { const q = i / 9, w = 14 - 10 * q; box(g, 10, w, w, C, -26 - 48 * q, 0, 40 - 14 * q * q); } }; // a smooth tail
  one(0, 1, 0x6b8aa0, 0x4a6a80); one(-120, 0.55, 0x8aa8b8, 0x6a8aa0);
  t.userData.front = 64 * Z; t.userData.back = -165 * Z; t.userData.speed = 0.65; t.userData.stride = legs;
  return t;
}
function LavaRock() { // a cooled rock raft floating on the lava
  const p = new THREE.Group();
  box(p, 38, 16, 5, 0x5a5258, 0, 0, 1.5, { rs: 1 }); box(p, 30, 12, 2.4, 0x6e666c, -1, 1, 4.6, { rs: 1 }); box(p, 12, 8, 2, 0x7e767c, 6, -2, 6.6, { rs: 1 });
  for (const [x, y, r] of [[-10, -4, 0.4], [3, 4, -0.3], [12, -5, 0.8], [-4, 2, 1.2]]) { const c = box(p, 8, 1, 0.4, 0xffa040, x, y, 6, { ns: 1, m: { emissive: 0xff6a00 } }); c.rotation.z = r; }
  p.userData.phase = rand() * 6;
  return p;
}
function Fern(k) { // giant prehistoric plants
  const g = new THREE.Group();
  if (k === 0) { for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, f = new THREE.Group(); f.rotation.z = a; g.add(f); const l = box(f, 20, 4, 1.2, i % 2 ? 0x3f8a2f : 0x4a9a36, 9, 0, 7); l.rotation.y = -0.6; box(f, 8, 3, 1, 0x5aaa42, 17, 0, 12.5).rotation.y = -0.2; } box(g, 4, 4, 6, 0x5a3a22, 0, 0, 3); return g; }
  // a tree fern: a shaggy trunk with a crown of fronds
  for (let z = 2; z < 30; z += 5) box(g, 6 - (z % 10 ? 0 : 1), 6, 5, z % 10 ? 0x6b4a2a : 0x5a3a22, 0, 0, z);
  for (let i = 0; i < 8; i++) { const f = new THREE.Group(); f.position.z = 32 * Z; f.rotation.z = i / 8 * PI * 2; g.add(f); const l = box(f, 22, 4.4, 1.2, i % 2 ? 0x2f7a2a : 0x3f8a2f, 10, 0, 0); l.rotation.y = 0.35; box(f, 6, 3, 1, 0x4f9a3a, 21, 0, -4).rotation.y = 0.6; }
  return g;
}
function DinoNest() { // a nest of speckled eggs
  const g = new THREE.Group();
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; const s = box(g, 8, 4, 5, i % 2 ? 0x8a6a3a : 0x7a5a2a, Math.cos(a) * 13, Math.sin(a) * 13, 2.5); s.rotation.z = a; }
  box(g, 22, 22, 2, 0x9a7a4a, 0, 0, 1.4);
  for (const [x, y, c] of [[-4, -3, 0xf3ead2], [4, -2, 0xd9e8c8], [0, 5, 0xf3d9c8]]) { box(g, 7, 7, 10, c, x, y, 7); box(g, 5, 5, 2, c, x, y, 13); for (const [dx, dz] of [[2, 8], [-2, 5], [1, 11]]) box(g, 1.4, 7.4, 1.4, 0x8a6a4a, x + dx, y, dz, { ns: 1 }); }
  return g;
}
function Bones() { // a big old ribcage half buried in the ground
  const g = new THREE.Group(), B = 0xf3ead2;
  box(g, 34, 3, 3, B, 0, 0, 12);
  for (let x = -12; x <= 12; x += 6) for (const k of [-1, 1]) { const r = box(g, 2.4, 2.4, 14, B, x, k * 5, 7); r.rotation.x = k * 0.5; }
  box(g, 10, 6, 6, B, 20, 0, 5); box(g, 3, 2, 2, 0x1d1d26, 22, 3, 6, { ns: 1 });
  return g;
}
function DinoThing(k) { return k === 3 ? (rand() < 0.35 ? Bones() : MossRock()) : k === 1 ? Fern(1) : k === 2 ? (rand() < 0.3 ? DinoNest() : Fern(1)) : Fern(0); }
function Pterodactyl() { // Dinosaur Valley "too slow" grabber
  const e = new THREE.Group(), C = 0xb5653a;
  box(e, 10, 18, 8, C, 0, 0, 0); box(e, 7, 10, 6, C, 0, 12, 3); box(e, 3, 12, 3, 0xd9a860, 0, 22, 2); box(e, 4, 9, 3, C, 0, 9, 8).rotation.x = -0.6; // body, head, beak, crest
  for (const x of [-2.4, 2.4]) box(e, 1.2, 1, 1.2, 0x1d1d26, x, 14, 5, { ns: 1 });
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 30, 14, 1.2, 0xc9784a, s * 15, -2, 0); box(w, 2, 2, 2, C, s * 30, 4, 0); e.add(w); }
  wl.position.x = -4 * Z; wr.position.x = 4 * Z; e.userData.w = [wl, wr];
  for (const x of [-3, 3]) { box(e, 1.6, 1.6, 6, 0x5a3a22, x, -3, -7); box(e, 4, 3, 1, 0x3a2a1a, x, -3, -10); }
  e.visible = false; return e;
}
function DinoStart() { // behind the start: a nest that's hatching, ferns and a dozing long-neck
  const g = new THREE.Group(), bob = [];
  const pond = new THREE.Mesh(new THREE.CircleGeometry(110 * Z, 28), new THREE.MeshLambertMaterial({ color: 0x4a9aa8 })); pond.scale.y = 0.5; pond.position.set(150 * Z, 10 * Z, 0.4 * Z); g.add(pond);
  const n = DinoNest(); n.scale.setScalar(2.4); n.position.set(-120 * Z, -10 * Z, 0); g.add(n);
  const hatch = new THREE.Group(); hatch.position.set(-120 * Z, -10 * Z, 22 * Z); g.add(hatch); // a baby peeking out of an egg
  box(hatch, 16, 16, 12, 0xf3ead2, 0, 0, 0); const head = new THREE.Group(); hatch.add(head); box(head, 10, 10, 9, 0x8ac85a, 0, 0, 9); for (const k of [-1, 1]) box(head, 2, 1, 2, 0x1d1d26, k * 2.6, 5.1, 11, { ns: 1 }); box(head, 12, 12, 3, 0xf3ead2, 0, 0, 15).rotation.z = 0.3;
  const v = Volcano(); v.scale.setScalar(1.1); v.position.set(-260 * Z, 70 * Z, 0); g.add(v);
  const b = Brachio(); b.scale.setScalar(1.3); b.position.set(170 * Z, 80 * Z, 0); b.rotation.z = PI * 0.96; g.add(b);
  for (const [x, y, k] of [[-240, 50, 1], [-30, 80, 1], [240, -60, 0], [-200, -80, 0], [60, -90, 0], [280, 60, 1]]) { const f = Fern(k); f.scale.setScalar(1.6); f.position.set(x * Z, y * Z, 0); g.add(f); }
  g.userData.update = () => { const t = performance.now(); head.position.z = Math.max(0, Math.sin(t * 0.002)) * 6 * Z; head.rotation.z = Math.sin(t * 0.0013) * 0.4; b.children.forEach((c, i) => { c.rotation.y = Math.sin(t * 0.0008 + i) * 0.03; }); };
  return g;
}
/* ================= Carnival ================= */
const BULBS = [0xffe066, 0xff5d7a, 0x5ad7ff, 0x7dff8a, 0xffffff];
const bulb = (g, x, y, z, c, s = 1.6) => box(g, s, s, s, c, x, y, z, { ns: 1, m: { emissive: c } });
function BumperCar() {
  const g = new THREE.Group(), C = [0xe63946, 0x2b8ff0, 0xffc233, 0x3ccf6e, 0x9b5de5, 0xff7ac8][Math.floor(rand() * 6)];
  box(g, 30, 22, 4, 0x2a2a30, 0, 0, 3); box(g, 26, 20, 8, C, 0, 0, 9); box(g, 10, 18, 6, C, 9, 0, 15); box(g, 8, 16, 1, 0xffffff, 10, 0, 18.2, { ns: 1 });
  box(g, 6, 12, 6, 0x1d1d26, -4, 0, 15); const d = person(new THREE.Group(), 'seat'); d.position.set(-2 * Z, 0, 17 * Z); g.add(d); // the rider
  box(d, 7, 8, 7, [0xf2c9a0, 0xc68a5e, 0x8a5a3a][Math.floor(rand() * 3)], 0, 0, 4); box(d, 7.4, 8.4, 2, [0x1d1d26, 0x6b4a2e, 0xffd23f][Math.floor(rand() * 3)], 0, 0, 8); for (const k of [-1, 1]) box(d, 1, 1, 1, 0x1d1d26, 3.6, k * 1.6, 5, { ns: 1 });
  box(g, 1.2, 1.2, 26, 0x9aa0a8, -12, 0, 22); bulb(g, -12, 0, 35.5, 0xffe066, 2.4);                                    // the pole with its spark
  for (const k of [-1, 1]) bulb(g, 15.2, k * 6, 9, 0xfff3b0, 2);
  g.userData.len = 32 * Z; g.userData.kind = 'bumper'; g.userData.bob = 0.4;
  return g;
}
function CarnivalTram() { // a striped tram pulling two open carts of riders
  const g = new THREE.Group();
  box(g, 22, 22, 14, 0xe63946, 22, 0, 10); box(g, 22.4, 22.4, 3, 0xffffff, 22, 0, 12, { ns: 1 }); box(g, 2, 18, 8, 0xbfe7ff, 33.2, 0, 20, { ns: 1 });
  box(g, 26, 26, 2, 0xffd23f, 20, 0, 30); for (const x of [10, 32]) for (const y of [-11, 11]) box(g, 1.4, 1.4, 14, 0xd4a017, x, y, 23);
  for (let k = 0; k < 2; k++) { const x = -6 - k * 30;
    box(g, 26, 22, 8, [0x2b8ff0, 0x3ccf6e][k], x, 0, 7); for (const y of [-5, 5]) seated(g, x, y, 11, rand() < 0.5);
    box(g, 28, 24, 2, k ? 0xff7ac8 : 0x9b5de5, x, 0, 30); for (const xx of [-12, 12]) for (const y of [-11, 11]) box(g, 1.2, 1.2, 18, 0xffffff, x + xx, y, 21);
    for (let b = -12; b <= 12; b += 4) bulb(g, x + b, 12.4, 29, BULBS[(b / 4 + 3 + k) % 5], 1.2); }
  wheels(g, [26, 16, -2, -10, -32, -40], [-11, 11], 7);
  g.userData.len = 82 * Z; g.userData.kind = 'tram';
  return g;
}
function Coaster() { // the roller coaster: little cars full of riders with their arms up
  const t = new THREE.Group(), n = 5;
  for (let i = 0; i < n; i++) { const x = -i * 26, C = [0xe63946, 0xffc233][i % 2];
    box(t, 24, 22, 9, C, x, 0, 10); box(t, 24.4, 22.4, 2, 0xffffff, x, 0, 13.6, { ns: 1 }); box(t, 4, 20, 8, C, x - 9, 0, 16);
    for (const y of [-5.5, 5.5]) { seated(t, x + 2, y, 14, rand() < 0.5); box(t, 1.6, 1.6, 8, 0xf2c9a0, x + 2, y - 2.4, 27); box(t, 1.6, 1.6, 8, 0xf2c9a0, x + 2, y + 2.4, 27); } // arms up!
    for (const xx of [-8, 8]) for (const y of [-9, 9]) box(t, 4, 3, 4, 0x2a2a30, x + xx, y, 4); }
  box(t, 6, 22, 10, 0xe63946, 14, 0, 9); for (const k of [-1, 1]) bulb(t, 17.2, k * 6, 10, 0xffe066, 2.4);   // the nose of the first car
  t.userData.front = 18 * Z; t.userData.back = (-(n - 1) * 26 - 13) * Z; t.userData.speed = 1.35;
  return t;
}
function SwanBoat() { // a swan boat on the lazy river
  const p = new THREE.Group(), W2 = 0xffffff;
  box(p, 30, 14, 6, W2, 0, 0, 2, { rs: 1 }); box(p, 26, 10, 1.5, 0xff8fb3, -1, 0, 5.4, { ns: 1, rs: 1 });
  for (const k of [-1, 1]) { const w = box(p, 18, 3, 7, 0xf3f3f8, -4, k * 7, 6); w.rotation.x = -k * 0.35; }
  box(p, 4, 4, 14, W2, 14, 0, 11); box(p, 8, 4, 4, W2, 16, 0, 19); box(p, 4, 2.6, 2.4, 0xff9f1c, 21, 0, 18.4); for (const k of [-1, 1]) box(p, 1, 0.5, 1, 0x1d1d26, 17, k * 2.1, 20, { ns: 1 });
  box(p, 6, 6, 4, W2, -14, 0, 8).rotation.y = 0.5;
  p.userData.phase = rand() * 6;
  return p;
}
function GameBooth() { // a striped game booth
  const g = new THREE.Group(), C = [0xe63946, 0x2b8ff0, 0x9b5de5, 0x3ccf6e][Math.floor(rand() * 4)];
  box(g, 30, 26, 16, 0xfff3e0, 0, 0, 8); box(g, 31, 27, 3, C, 0, 0, 3); box(g, 26, 1, 8, 0x3a2a20, 0, 13.2, 11, { ns: 1 });
  for (let x = -12; x <= 12; x += 6) { const s = box(g, 6, 30, 2, (x / 6) % 2 ? C : 0xffffff, x, 0, 19); s.rotation.x = 0.12; }
  box(g, 32, 2, 4, C, 0, 15, 17); for (let x = -12; x <= 12; x += 4) bulb(g, x, 16.2, 18.5, BULBS[(x / 4 + 3) % 5], 1.2);
  for (const [x, c] of [[-8, 0xffc233], [0, 0xff7ac8], [8, 0x5ad7ff]]) { box(g, 5, 5, 6, c, x, 9, 14); box(g, 2, 2, 2, 0x1d1d26, x, 11.6, 15, { ns: 1 }); } // prizes on the shelf
  return g;
}
function CottonCandyCart() {
  const g = new THREE.Group();
  box(g, 18, 12, 12, 0xff8fb3, 0, 0, 8); box(g, 18.4, 12.4, 2, 0xffffff, 0, 0, 12, { ns: 1 }); wheels(g, [-6, 6], [-6.5, 6.5], 5);
  for (const y of [-4, 4]) box(g, 1, 1, 18, 0xffffff, 6, y, 23); const um = box(g, 24, 18, 2, 0x5ad7ff, 0, 0, 32); for (let x = -9; x <= 9; x += 6) box(g, 3, 18.4, 2.2, 0xffffff, x, 0, 32, { ns: 1 });
  for (const [x, c] of [[-4, 0xffb3d4], [0, 0xb3e6ff], [4, 0xffb3d4]]) { box(g, 1, 1, 6, 0xffffff, x, 0, 16); box(g, 5, 5, 6, c, x, 0, 21); }
  return g;
}
function BalloonCart() {
  const g = new THREE.Group();
  box(g, 14, 10, 10, 0xffd23f, 0, 0, 6); wheels(g, [-5, 5], [-5.5, 5.5], 5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, x = Math.cos(a) * 7, y = Math.sin(a) * 6, z = 32 + (i % 3) * 5, c = BULBS[i % 5] === 0xffffff ? 0xff9f1c : BULBS[i % 5];
    const s = box(g, 0.4, 0.4, z - 11, 0xffffff, x / 2, y / 2, (z + 11) / 2, { ns: 1 }); s.rotation.x = -y * 0.02; s.rotation.y = x * 0.02;
    box(g, 6, 6, 7, c, x, y, z, { m: { emissive: new THREE.Color(c).multiplyScalar(0.25).getHex() } }); }
  return g;
}
function LampPost() {
  const g = new THREE.Group();
  box(g, 5, 5, 3, 0x2a2a30, 0, 0, 1.5); box(g, 2, 2, 36, 0x2a2a30, 0, 0, 20); box(g, 14, 2, 2, 0x2a2a30, 0, 0, 37);
  for (const k of [-1, 1]) { box(g, 1, 1, 3, 0x2a2a30, k * 6, 0, 35); bulb(g, k * 6, 0, 32.5, 0xfff3b0, 4); }
  return g;
}
function CarnivalThing(k) { return k === 3 ? LampPost() : k === 1 ? GameBooth() : k === 2 ? (rand() < 0.5 ? CottonCandyCart() : BalloonCart()) : (rand() < 0.5 ? BalloonCart() : CottonCandyCart()); }
function BalloonBunch() { // Carnival "too slow" grabber: a huge bunch of balloons floats you away
  const e = new THREE.Group(), wl = new THREE.Group(), wr = new THREE.Group(); e.add(wl); e.add(wr);
  [[0, 0, 26, 0xe63946], [-9, 3, 22, 0x2b8ff0], [9, -2, 22, 0xffd23f], [-5, -7, 31, 0x3ccf6e], [6, 7, 31, 0xff7ac8], [-12, -4, 32, 0x9b5de5], [12, 4, 30, 0xff9f1c]].forEach(([x, y, z, c], i) => {
    const w = i % 2 ? wl : wr; box(w, 9, 9, 11, c, x, y, z, { m: { emissive: new THREE.Color(c).multiplyScalar(0.2).getHex() } }); box(w, 2, 2, 2, c, x, y, z - 6.5); const s = box(w, 0.4, 0.4, z - 7, 0xffffff, x / 2, y / 2, (z - 7) / 2, { ns: 1 }); s.rotation.y = x * 0.02; s.rotation.x = -y * 0.02; });
  e.userData.w = [wl, wr]; e.visible = false; return e;
}
function CarnivalStart() { // behind the start: the entrance arch, a turning Ferris wheel and a carousel
  const g = new THREE.Group();
  for (const k of [-1, 1]) { box(g, 12, 12, 50, 0xe63946, k * 70, -20, 25); for (let z = 6; z < 50; z += 10) box(g, 12.4, 12.4, 3, 0xffffff, k * 70, -20, z, { ns: 1 }); upright(cone(9, 14, 8), 0xffd23f, k * 70, -20, 57, g); }
  box(g, 152, 8, 14, 0x9b5de5, 0, -20, 52); const sg = signPlane(g, 'CARNIVAL', 120, 11, 0x9b5de5, 0xffe066, 0, -24.2, 52);
  for (let x = -72; x <= 72; x += 6) { bulb(g, x, -24.4, 60, BULBS[(x / 6 + 30) % 5], 1.6); bulb(g, x, -24.4, 44, BULBS[(x / 6 + 32) % 5], 1.6); }
  const fw = new THREE.Group(); fw.position.set(-170 * Z, 60 * Z, 78 * Z); g.add(fw); const wheel = new THREE.Group(); fw.add(wheel); // the Ferris wheel
  for (const k of [-1, 1]) { const l = box(g, 4, 4, 84, 0xffffff, -170 + k * 26, 60, 40); l.rotation.y = k * 0.33; }
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; const sp = box(wheel, 1.6, 1.6, 60, 0xffffff, Math.cos(a) * 30, 0, Math.sin(a) * 30); sp.rotation.y = -a + PI / 2;
    bulb(wheel, Math.cos(a) * 60, -1, Math.sin(a) * 60, BULBS[i % 5], 3); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(60 * Z, 1.4 * Z, 6, 40), mat(0xff5d7a)); ring.rotation.x = PI / 2; wheel.add(ring);
  const cabs = []; for (let i = 0; i < 8; i++) { const c = new THREE.Group(); wheel.add(c); box(c, 12, 10, 10, BULBS[i % 4] === 0xffffff ? 0xff9f1c : [0xe63946, 0x2b8ff0, 0xffc233, 0x3ccf6e][i % 4], 0, 0, -8); box(c, 14, 12, 2, 0xffffff, 0, 0, -2); cabs.push([c, i / 8 * PI * 2]); }
  const car = new THREE.Group(); car.position.set(170 * Z, 50 * Z, 0); g.add(car); upright(cyl(46, 4, 24), 0xf3d9c8, 0, 0, 2, car); upright(cyl(4, 40, 10), 0xffd23f, 0, 0, 22, car); // the carousel
  const top = new THREE.Group(); top.position.z = 42 * Z; car.add(top); upright(cone(52, 18, 16), 0xe63946, 0, 0, 9, top); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; bulb(top, Math.cos(a) * 50, Math.sin(a) * 50, 0, BULBS[i % 5], 2.4); }
  const horses = []; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, h = new THREE.Group(); h.position.set(Math.cos(a) * 34 * Z, Math.sin(a) * 34 * Z, 14 * Z); h.rotation.z = a + PI / 2; car.add(h);
    box(h, 16, 6, 8, [0xffffff, 0xf3d9c8, 0xd9b27a][i % 3], 0, 0, 0); box(h, 5, 5, 9, 0xffffff, 8, 0, 6); box(h, 1, 1, 34, 0xffd23f, 0, 0, 12); box(h, 6, 6.4, 1, [0xe63946, 0x2b8ff0, 0x9b5de5][i % 3], -1, 0, 4.4); horses.push(h); }
  g.userData.update = () => { const t = performance.now(); wheel.rotation.y = t * 0.00025; cabs.forEach(([c, a]) => { const b = a + wheel.rotation.y; c.position.set(Math.cos(b) * 60 * Z, 0, Math.sin(-b) * 60 * Z); c.rotation.y = -wheel.rotation.y; });
    car.rotation.z = t * 0.0006; horses.forEach((h, i) => { h.position.z = (14 + Math.sin(t * 0.004 + i * 1.3) * 5) * Z; }); };
  return g;
}
function carnivalDecor(L) { // strings of colored lights over some of the lawns
  if (L.type !== 'grass' || L.i < 0 || L.i % 3) return;
  const w = HALF_U + 40; for (const k of [-1, 1]) box(L.g, 2, 2, 46, 0x2a2a30, k * w, 18, L.top + 23);
  for (let x = -w; x <= w; x += 9) { const sag = 44 - 9 * (1 - (x / w) * (x / w)); bulb(L.g, x, 18, L.top + sag, BULBS[Math.abs(Math.round(x / 9)) % 5], 1.8); }
}
/* ================= Candy Kingdom ================= */
const CANDYC = [0xff5d9e, 0x5ad7ff, 0xffe066, 0xb388ff, 0x7dff8a, 0xff9f1c];
function JellyCar() { // a jelly bean racer on donut wheels
  const g = new THREE.Group(), C = CANDYC[Math.floor(rand() * CANDYC.length)], jm = new THREE.MeshPhongMaterial({ color: C, shininess: 90, specular: 0xffffff, transparent: true, opacity: 0.92 });
  box(g, 40, 20, 10, 0, 0, 0, 12, { mat: jm }); box(g, 32, 18, 6, 0, -2, 0, 20, { mat: jm }); box(g, 20, 14, 4, 0, -4, 0, 25, { mat: jm }); box(g, 4, 16, 6, 0, 18, 0, 11, { mat: jm });
  box(g, 1, 14, 5, 0xffffff, 12.6, 0, 21, { ns: 1, m: { transparent: true, opacity: 0.6 } });
  for (const x of [13, -13]) for (const y of [-10.5, 10.5]) { const d = new THREE.Mesh(new THREE.TorusGeometry(4.4 * Z, 2.2 * Z, 6, 14), mat(0xff8fb3)); d.position.set(x * Z, y * Z, 6 * Z); g.add(d); for (let k = 0; k < 4; k++) box(g, 1, 0.6, 1, CANDYC[k], x + Math.cos(k * 1.6) * 4, y + Math.sign(y) * 2, 6 + Math.sin(k * 1.6) * 4, { ns: 1 }); }
  for (const k of [-1, 1]) bulb(g, 20.2, k * 6, 12, 0xfff3b0, 2.4);
  g.userData.len = 46 * Z; g.userData.kind = 'jellycar';
  return g;
}
function CakeTruck() { // a delivery truck carrying a giant layer cake
  const g = new THREE.Group();
  box(g, 18, 22, 18, 0xff8fb3, 28, 0, 13); box(g, 2, 18, 8, 0xbfe7ff, 37.2, 0, 17, { ns: 1 }); box(g, 18.4, 22.4, 2, 0xffffff, 28, 0, 22, { ns: 1 });
  box(g, 54, 24, 4, 0x8a5a3a, -10, 0, 6);
  [[40, 0x7a4426], [32, 0xffd9e8], [24, 0x7a4426]].forEach(([w, c], i) => { box(g, w, 20, 9, c, -10, 0, 12.5 + i * 9); box(g, w + 1, 21, 1.6, 0xffffff, -10, 0, 17.5 + i * 9, { ns: 1 }); for (let x = -w / 2 + 3; x < w / 2; x += 6) box(g, 2, 21.4, 3, 0xffffff, -10 + x, 0, 15.5 + i * 9, { ns: 1 }); });
  box(g, 5, 5, 5, 0xe63946, -10, 0, 41.5); box(g, 0.8, 0.8, 4, 0x3a8a2a, -10, 0, 45.5);
  wheels(g, [28, 4, -26], [-11, 11], 9);
  g.userData.len = 74 * Z; g.userData.kind = 'caketruck';
  return g;
}
function GummyTrain() { // a chocolate engine pulling cars of gummy bears
  const t = new THREE.Group();
  box(t, 40, 24, 4, 0x3a2216, 0, 0, 6); const bo = new THREE.Mesh(cyl(10, 28, 16), mat(0x6b3a22)); bo.rotation.z = PI / 2; bo.position.set(6 * Z, 0, 17 * Z); t.add(bo);
  for (const x of [-2, 8, 18]) { const b = new THREE.Mesh(cyl(10.4, 1.8, 16), mat(0xffffff)); b.rotation.z = PI / 2; b.position.set(x * Z, 0, 17 * Z); t.add(b); }
  for (let z = 27; z < 41; z += 3.5) box(t, 5, 5, 3.5, (z / 3.5) % 2 < 1 ? 0xe63946 : 0xffffff, 14, 0, z);              // a candy-cane smokestack
  box(t, 16, 26, 22, 0xff8fb3, -14, 0, 19); box(t, 16.4, 20, 7, 0xffe066, -14, 0, 23, { ns: 1 }); box(t, 20, 30, 3, 0x6b3a22, -14, 0, 31.5);
  upright(cyl(4, 1.4, 12), 0x5ad7ff, 21, 0, 21, t).rotation.set(0, PI / 2, 0); bulb(t, 21.5, 0, 21, 0xfff3b0, 3);
  for (const x of [-14, -2, 10]) for (const y of [-13, 13]) { const d = new THREE.Mesh(new THREE.TorusGeometry(3 * Z, 1.4 * Z, 6, 12), mat(0xffd9e8)); d.rotation.x = PI / 2; d.position.set(x * Z, y * Z, 5 * Z); t.add(d); }
  const n = 4 + Math.floor(rand() * 2); let cx = -26;
  for (let i = 0; i < n; i++) { const mid = cx - 20, gm = new THREE.MeshPhongMaterial({ color: CANDYC[i % CANDYC.length], shininess: 80, specular: 0xffffff, transparent: true, opacity: 0.85 });
    box(t, 40, 26, 4, 0x3a2216, mid, 0, 8); box(t, 40.4, 26.4, 1.6, 0xffffff, mid, 0, 10.6, { ns: 1 });
    for (const y of [-6, 6]) { box(t, 10, 10, 10, 0, mid - 6, y, 16, { mat: gm }); box(t, 8, 8, 7, 0, mid - 6, y, 24.5, { mat: gm }); for (const k of [-1, 1]) box(t, 2.6, 2.6, 2.6, 0, mid - 6, y + k * 3.4, 28.6, { mat: gm }); box(t, 1, 1, 1, 0x1d1d26, mid - 1.6, y + 1.6, 25.6, { ns: 1 }); box(t, 1, 1, 1, 0x1d1d26, mid - 1.6, y - 1.6, 25.6, { ns: 1 }); box(t, 10, 10, 10, 0, mid + 8, y, 16, { mat: gm }); box(t, 8, 8, 7, 0, mid + 8, y, 24.5, { mat: gm }); }
    for (const x of [-13, 13]) for (const y of [-13, 13]) { const d = new THREE.Mesh(new THREE.TorusGeometry(3 * Z, 1.4 * Z, 6, 12), mat(0xffd9e8)); d.rotation.x = PI / 2; d.position.set((mid + x) * Z, y * Z, 5 * Z); t.add(d); }
    cx -= 44; }
  t.userData.front = 25 * Z; t.userData.back = (cx + 2) * Z; t.userData.speed = 1.0;
  return t;
}
function CookieRaft() { // a big chocolate chip cookie (or a wafer) floating on the chocolate river
  const p = new THREE.Group();
  if (rand() < 0.6) { upright(cyl(15, 4, 18), 0xd9a35a, 0, 0, 2, p); for (const [x, y] of [[-6, -4], [3, 6], [7, -5], [-2, 1], [-8, 6], [9, 2]]) box(p, 3, 3, 1.6, 0x4a2a16, x, y, 4.4, { ns: 1 }); }
  else { box(p, 32, 12, 5, 0xf3c98a, 0, 0, 2, { rs: 1 }); for (let x = -13; x <= 13; x += 4.4) box(p, 1, 12.4, 5.4, 0xd9a35a, x, 0, 2, { ns: 1 }); for (let y = -4; y <= 4; y += 4) box(p, 32.4, 1, 5.4, 0xd9a35a, 0, y, 2, { ns: 1 }); }
  p.userData.phase = rand() * 6;
  return p;
}
function Gumdrop() { const g = new THREE.Group(), C = CANDYC[Math.floor(rand() * CANDYC.length)], m = { m: { emissive: new THREE.Color(C).multiplyScalar(0.15).getHex() } };
  box(g, 22, 22, 8, C, 0, 0, 4, m); box(g, 18, 18, 6, C, 0, 0, 11, m); box(g, 12, 12, 5, C, 0, 0, 16.5, m); box(g, 6, 6, 3, C, 0, 0, 20.5, m);
  for (let k = 0; k < 10; k++) box(g, 1.2, 1.2, 1.2, 0xffffff, ((k * 37) % 18) - 9, ((k * 53) % 18) - 9, 6 + (k % 4) * 4, { ns: 1 }); return g; }
function Lollipop() { const g = new THREE.Group(), C = CANDYC[Math.floor(rand() * CANDYC.length)];
  box(g, 2.4, 2.4, 30, 0xffffff, 0, 0, 15); box(g, 5, 2, 4, 0xff7ac8, 0, 0, 29);
  const d = new THREE.Mesh(cyl(13, 3, 24), mat(C, { emissive: new THREE.Color(C).multiplyScalar(0.12).getHex() })); d.position.z = 42 * Z; d.castShadow = true; g.add(d); // the disc faces you
  for (let r = 3.5; r <= 12; r += 3) for (const sd of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r * Z, 0.8 * Z, 6, 24), mat(0xffffff)); ring.rotation.x = PI / 2; ring.position.set(0, sd * 1.6 * Z, 42 * Z); g.add(ring); }
  return g; }
function CandyCane() { const g = new THREE.Group();
  for (let z = 0; z < 34; z += 4) box(g, 5, 5, 4, (z / 4) % 2 ? 0xffffff : 0xe63946, 0, 0, z + 2);
  for (let i = 0; i < 6; i++) { const a = i / 5 * PI; box(g, 5, 5, 5, i % 2 ? 0xffffff : 0xe63946, -Math.cos(a) * 6 + 6 - 0, 0, 36 + Math.sin(a) * 6); } return g; }
function Cupcake() { const g = new THREE.Group(), C = [0xff8fb3, 0xb3e6ff, 0xfff3b0, 0xd9b3ff][Math.floor(rand() * 4)];
  for (let i = 0; i < 4; i++) box(g, 18 + i * 0.8, 18 + i * 0.8, 3, i % 2 ? 0xffffff : 0xff5d9e, 0, 0, 1.5 + i * 3);
  box(g, 22, 22, 6, C, 0, 0, 15); box(g, 16, 16, 5, C, 0, 0, 20.5); box(g, 9, 9, 4, C, 0, 0, 25);
  upright(cyl(3, 4, 10), 0xe63946, 0, 0, 29, g); box(g, 0.8, 0.8, 4, 0x3a8a2a, 1, 0, 33);
  for (let k = 0; k < 12; k++) box(g, 1.6, 0.6, 0.6, CANDYC[k % CANDYC.length], ((k * 41) % 18) - 9, ((k * 29) % 18) - 9, 18.5 + (k % 3) * 2.5, { ns: 1 }); return g; }
function CandyThing(k) { return k === 3 ? Cupcake() : k === 1 ? Lollipop() : k === 2 ? CandyCane() : Gumdrop(); }
function CottonCloud() { // Candy Kingdom "too slow" grabber: a cotton candy cloud scoops you up
  const e = new THREE.Group(), wl = new THREE.Group(), wr = new THREE.Group();
  for (const [x, y, z, s, c] of [[0, 0, 0, 18, 0xffb3d4], [-10, 2, -2, 13, 0xb3e6ff], [10, -2, -1, 14, 0xffb3d4], [4, 6, 6, 12, 0xd9b3ff], [-4, -6, 5, 12, 0xb3e6ff]]) box(e, s, s, s * 0.8, c, x, y, z);
  for (const k of [-1, 1]) box(e, 2.6, 1, 2.6, 0x1d1d26, k * 4, -9.4, 2, { ns: 1 }); box(e, 6, 1, 1.4, 0xff5d9e, 0, -9.4, -2.4, { ns: 1 });
  box(wl, 10, 10, 8, 0xffd9e8, -16, 0, 0); box(wr, 10, 10, 8, 0xffd9e8, 16, 0, 0); e.add(wl); e.add(wr); e.userData.w = [wl, wr];
  e.visible = false; return e;
}
function CandyStart() { // behind the start: a gingerbread castle with gumdrop towers and lollipops
  const g = new THREE.Group(), GB = 0xb5703a, ic = 0xffffff;
  box(g, 150, 50, 46, GB, 0, 60, 23); box(g, 152, 52, 4, ic, 0, 60, 47);
  for (let x = -70; x <= 70; x += 10) box(g, 5, 5, 6, CANDYC[Math.abs(x / 10) % CANDYC.length], x, 34, 49);              // gumdrops along the top
  for (let x = -60; x <= 60; x += 30) { box(g, 12, 1, 14, 0xffe066, x, 34.4, 30, { ns: 1, m: { emissive: 0x6a5a10 } }); box(g, 14, 1.4, 2, ic, x, 34.2, 38, { ns: 1 }); }
  box(g, 28, 1, 30, 0x6b3a22, 0, 34.4, 15, { ns: 1 }); for (let z = 2; z < 30; z += 6) box(g, 28.4, 1.4, 1.4, ic, 0, 34.2, z, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 34, 34, 70, GB, k * 92, 60, 35); for (let z = 10; z < 70; z += 15) box(g, 35, 35, 2.4, ic, k * 92, 60, z, { ns: 1 });
    upright(cone(24, 30, 4), [0xff5d9e, 0x5ad7ff][k > 0 ? 1 : 0], k * 92, 60, 85, g).rotation.set(PI / 2, PI / 4, 0); box(g, 8, 8, 8, 0xffe066, k * 92, 60, 104); }
  for (const k of [-1, 1]) { const c = CandyCane(); c.scale.setScalar(1.6); c.position.set(k * 34 * Z, 10 * Z, 0); c.rotation.z = k > 0 ? PI : 0; g.add(c); }
  const pops = []; for (const [x, y] of [[-200, 20], [200, 10], [-150, -60], [160, -70], [-260, 90], [260, 80]]) { const l = rand() < 0.5 ? Lollipop() : Gumdrop(); l.scale.setScalar(1.7); l.position.set(x * Z, y * Z, 0); g.add(l); pops.push(l); }
  const ch = new THREE.Group(); ch.position.set(0, -60 * Z, 0); g.add(ch); upright(cyl(30, 6, 20), 0x6b3a22, 0, 0, 3, ch); upright(cyl(26, 1, 20), 0x8a5230, 0, 0, 6.2, ch, { ns: 1 }); // a chocolate fountain
  upright(cyl(4, 26, 10), 0xffd9e8, 0, 0, 19, ch); const tiers = [18, 12, 7].map((r, i) => { const m = upright(cyl(r, 3, 18), 0x7a4426, 0, 0, 14 + i * 9, ch); return m; });
  g.userData.update = () => { const t = performance.now(); tiers.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 0.004 + i) * 0.04, 1, 1 + Math.sin(t * 0.004 + i) * 0.04); }); pops.forEach((p, i) => { p.rotation.z = Math.sin(t * 0.001 + i) * 0.08; }); };
  return g;
}
function candyDecor(L) { // sprinkles scattered on the frosting
  if (L.type !== 'grass' || L.i < -3) return;
  for (let k = 0; k < 16; k++) { const x = (rand() - 0.5) * (HALF_U * 2 + 200), y = (rand() - 0.5) * 36; if (Math.abs(x) < HALF_U && blocked(L, colOf(x * Z))) continue;
    const s = box(L.g, 3, 1, 0.8, CANDYC[Math.floor(rand() * CANDYC.length)], x, y, L.top + 0.5, { ns: 1 }); s.rotation.z = rand() * PI; }
}

THEME.dinovalley = {
  sky: 0xf4c58e, hemi: [0xfff4e0, 0x6a8a4a, 0.66], sun: [0xffe8c0, 0.8], grass: [0x74c24c, 0x6ab844, 0x4f9a36, 0x479030], dirt: [0x8a5a34, 0x6e4628],
  road: [0xb89464, 0xaa875a], rail: [0x7a5a3a, 0x6e5034], sleeper: 0x6b4a2a, water: ['#ff8a1a', '#ff6a00', '#e84a00'], flowers: [0xff7a3a, 0xffd23f, 0xff5d9e, 0xffffff], bank: 0x4a3e38,
  obstacle: k => DinoThing(k), car: () => rand() < 0.6 ? Triceratops() : Ankylosaurus(), truck: RaptorPack, train: TRex, floater: LavaRock,
  noLines: true, tufts: true, railStyle: 'trail', grabber: Pterodactyl, startScene: DinoStart, particles: 'ash', trainMsg: 'dinoComing',
  why: { car: ['STOMP!', 'Trampled by a dinosaur'], trike: ['STOMP!', 'Trampled by a triceratops'], ankylo: ['WHACK!', 'Bonked by an ankylosaurus'], raptors: ['SCRAMBLE!', 'Run over by a pack of raptors'], train: ['CHOMP!', 'A T. rex got you'], drown: ['SIZZLE!', 'You fell into the lava'], swept: ['SIZZLE!', 'The rock raft drifted into the lava'], eagle: ['GOTCHA!', 'Too slow! A pterodactyl grabbed you'] },
};
THEME.midway = {
  sky: 0x2e2458, hemi: [0xffe0ec, 0x4a3a7a, 0.6], sun: [0xffc890, 0.62], grass: [0x5cae46, 0x54a440, 0x3e8a32, 0x38802c], dirt: [0xc9a06a, 0xa8804a],
  road: [0xb5804e, 0xa87446], rail: [0x5a4a6a, 0x4e4060], sleeper: 0xffffff, water: ['#4ad0e0', '#36bcd0', '#2aa6bc'], flowers: [0xff5d7a, 0xffe066, 0x5ad7ff, 0xffffff], bank: 0xf3d9c8,
  obstacle: k => CarnivalThing(k), car: BumperCar, truck: CarnivalTram, train: Coaster, floater: SwanBoat,
  noLines: true, railStyle: 'coaster', grabber: BalloonBunch, startScene: CarnivalStart, decor: carnivalDecor, trainMsg: 'coasterComing',
  why: { car: ['BONK!', 'Bumped by a bumper car'], bumper: ['BONK!', 'Bumped by a bumper car'], tram: ['SPLAT!', 'Run over by the carnival tram'], train: ['WHEEE!', 'The roller coaster got you'], drown: ['SPLASH!', 'You fell into the lazy river'], swept: ['WHOOSH!', 'The swan boat carried you away'], eagle: ['UP, UP, AWAY!', 'Too slow! The balloons carried you off'] },
};
THEME.candy = {
  sky: 0xffcfe6, hemi: [0xffffff, 0xf0a0c8, 0.72], sun: [0xfff4f8, 0.72], grass: [0xa8ecc4, 0xffc6de, 0x86d6aa, 0xf0a6c6], dirt: [0x7a4426, 0x5e321c],
  road: [0x4a2616, 0x3e2012], rail: [0xffd9e8, 0xf5c8dc], sleeper: 0xffffff, sleeper2: 0xff8fb3, railTop: 0xd62828, water: ['#b8784a', '#a86a40', '#965c36'], flowers: [0xff5d9e, 0x5ad7ff, 0xffe066, 0xb388ff], bank: 0xffffff,
  obstacle: k => CandyThing(k), car: JellyCar, truck: CakeTruck, train: GummyTrain, floater: CookieRaft,
  noLines: true, grabber: CottonCloud, startScene: CandyStart, particles: 'sprinkles', decor: candyDecor, trainMsg: 'gummyComing',
  why: { car: ['SQUISH!', 'Run over by a jelly bean car'], jellycar: ['SQUISH!', 'Run over by a jelly bean car'], caketruck: ['SPLAT!', 'Flattened by the cake truck'], train: ['CHOO CHOO!', 'Hit by the gummy train'], drown: ['GLOOP!', 'You fell into the chocolate river'], swept: ['WHOOSH!', 'The cookie carried you away'], eagle: ['GOTCHA!', 'Too slow! A cotton candy cloud scooped you up'] },
};
/* ================= Paris ================= */
// A fixed route like London: from the Eiffel Tower over the Seine to the Trocadéro, up Avenue Kléber to the Arc de Triomphe, down the Champs-Élysées
// to Place de la Concorde, through the Tuileries to the Louvre, over the Pont Neuf to Notre-Dame on the Île de la Cité, over to the Hôtel de Ville,
// north through the city to the Moulin Rouge and Montmartre, and the EXIT below the Sacré-Cœur.
// s pavement · p park · R road · B a block of buildings · U the Métro · W the Seine · P a road where police cars race through
// landmarks: I Trocadéro fountains · Q Arc de Triomphe · O the Obelisk · J the Tuileries basin · L the Louvre · N Notre-Dame (n: the rest of it) · H Hôtel de Ville · M Moulin Rouge · T Place du Tertre
const PAR_ZONES = [
  ['start', 'ss', []],
  ['iena', 'sRsWWW', ['QUAI BRANLY']],
  ['troca', 'sIspRsBsRs', ['AV. DU PRÉSIDENT WILSON', 'AV. KLÉBER']],
  ['kleber', 'BsRsBsRRsBsPsBsR', ['RUE DE LONGCHAMP', 'RUE LAURISTON', 'RUE LAURISTON', 'AV. KLÉBER', 'RUE DE PRESBOURG']],
  ['etoile', 'sRRsQqsRRs', ["PLACE DE L'ÉTOILE", "PLACE DE L'ÉTOILE", "PLACE DE L'ÉTOILE", "PLACE DE L'ÉTOILE"]],
  ['champs', 'pRRpBpRRpBpPpBpRRpBpRRpBpRRp', ['CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'AV. GEORGE V', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES', 'CHAMPS-ÉLYSÉES']],
  ['concorde', 'sRsOsRRs', ['RUE ROYALE', 'PLACE DE LA CONCORDE', 'PLACE DE LA CONCORDE']],
  ['tuileries', 'pspJpspRs', ['AV. DU GÉNÉRAL LEMONNIER']],
  ['louvre', 'sLsRsBsRs', ["RUE DE L'AMIRAL DE COLIGNY", 'QUAI DU LOUVRE']],
  ['neuf', 'WW', []],
  ['cite', 'sNnnnsRsBsRs', ['RUE DE LA CITÉ', 'QUAI DE CORSE']],
  ['arcole', 'WW', []],
  ['marais', 'sHsRsBsUsBsRRsBsPsBsR', ['RUE DE RIVOLI', 'HÔTEL DE VILLE', 'RUE RAMBUTEAU', 'RUE RAMBUTEAU', 'BD DE SÉBASTOPOL', 'RUE RÉAUMUR']],
  ['nord', 'sBsRRsBsRsBsUsBsPsBsRRs', ['BD DE MAGENTA', 'BD DE MAGENTA', 'RUE LA FAYETTE', 'PIGALLE', 'RUE DE DOUAI', 'BD DE CLICHY', 'BD DE CLICHY']],
  ['montmartre', 'MsRsBsTsRsBsRs', ['RUE LEPIC', 'RUE NORVINS', 'RUE DU CHEVALIER DE LA BARRE']],
];
const PAR_NAME = { iena: "PONT D'IÉNA", troca: 'TROCADÉRO', kleber: 'AVENUE KLÉBER', etoile: 'ÉTOILE', champs: 'CHAMPS-ÉLYSÉES', concorde: 'CONCORDE', tuileries: 'JARDIN DES TUILERIES', louvre: 'LOUVRE', cite: 'ÎLE DE LA CITÉ', marais: 'LE MARAIS', nord: 'PIGALLE', montmartre: 'MONTMARTRE' };
const PAR_COURSE = (() => {
  const rows = [], T = { s: 'grass', p: 'grass', R: 'road', B: 'wall', U: 'rail', W: 'river', P: 'chase' };
  for (const [zone, str, streets] of PAR_ZONES) { let rk = 0, wk = 0; [...str].forEach((ch, k) => {
    const r = { ch, zone, type: T[ch] || 'grass', zstart: k === 0 && !!PAR_NAME[zone] };
    if ('RUP'.includes(ch)) r.street = streets[rk++] || '';
    if (ch === 'W') r.wk = wk++;
    rows.push(r); }); }
  const rg = mulberry(seedOf(1789, 14));
  rows.forEach(r => { if (r.type !== 'wall') return; const n = 3 + (rg() < 0.5 ? 1 : 0), seg = (COLS - 2) / n, g = [];
    for (let k = 0; k < n; k++) { const c = 1 + Math.floor(k * seg + 1 + rg() * (seg - 2.5)); g.push(c); if (rg() < 0.55 && c + 1 < COLS - 1) g.push(c + 1); } r.gaps = g; });
  const zs = {}; rows.forEach(r => { if (r.ch !== 's' && r.ch !== 'p') return; zs[r.zone] = (zs[r.zone] || 0) + 1;
    if (zs[r.zone] === 2 && ['kleber', 'champs', 'marais', 'nord'].includes(r.zone)) r.kiosk = true; });                   // a few green newspaper kiosks
  return rows;
})();
const PAR_LEN = PAR_COURSE.length;
const parRow = i => PAR_COURSE[clamp(i, 0, PAR_LEN - 1)];
const parCh = i => (i < 0 || i >= PAR_LEN) ? '' : parRow(i).ch;
function deuxChevaux() { // a little Citroën-style 2CV with its roll-back canvas roof
  const g = new THREE.Group(), c = pickOne([0xf2d16b, 0x9ad0c8, 0xd94a3a, 0xbfc8d0, 0xf4efe0, 0x4a6a9a]);
  box(g, 30, 16, 7, c, 0, 0, 7); box(g, 20, 15, 8, c, -2, 0, 14.5); box(g, 18, 13, 1.4, 0x3a3a3a, -2, 0, 19, { ns: 1 }); box(g, 20.4, 15.4, 3.6, 0x2e4057, -2, 0, 15.4, { ns: 1 });
  box(g, 8, 14, 5, c, 12, 0, 11); for (const s of [-1, 1]) { box(g, 3, 1, 3, 0xfff3b0, 16, s * 5, 12, { m: { emissive: 0xffe680 }, ns: 1 }); box(g, 10, 2, 4, c, 9, s * 8.4, 6.5); box(g, 10, 2, 4, c, -10, s * 8.4, 6.5); }
  for (let y = -4; y <= 4; y += 2) box(g, 0.6, 0.6, 3, 0x8a8a8a, 16.3, y, 11, { ns: 1 }); wheels(g, [10, -10], [-7.6, 7.6], 6);
  g.userData.len = 32 * Z; return g;
}
function ParisTaxi() { // a dark Paris taxi with its TAXI PARISIEN roof light
  const g = new THREE.Group(), K = 0x2a2e36; box(g, 36, 18, 7, K, 0, 0, 7); box(g, 22, 16, 8, K, -2, 0, 14.5); box(g, 22.4, 16.4, 4, 0x4a6a8a, -2, 0, 15.4, { ns: 1 });
  box(g, 10, 6, 3, 0xffffff, -2, 0, 20.4, { m: { emissive: 0x4a6a4a } }); box(g, 10.2, 6.2, 0.8, 0x3ccf6e, -2, 0, 19.2, { ns: 1 }); for (const s of [-1, 1]) box(g, 1, 3, 2, 0xfff3b0, 18, s * 6, 8.6, { m: { emissive: 0xfff0a0 }, ns: 1 });
  wheels(g, [11, -11], [-8.6, 8.6], 4.5); g.userData.len = 38 * Z; g.userData.kind = 'taxi'; return g;
}
function RatpBus() { // a green-and-white Paris bus
  const g = new THREE.Group(); box(g, 84, 22, 20, 0xf0f2ee, 0, 0, 14); box(g, 84.4, 22.4, 6, 0x2a9a6a, 0, 0, 7); box(g, 84.4, 22.4, 2, 0x2a9a6a, 0, 0, 24.4);
  for (let x = -34; x <= 30; x += 12) box(g, 9, 22.6, 7, 0x2e4057, x, 0, 17, { ns: 1 }); box(g, 0.6, 18, 9, 0xbfe7ff, 42.2, 0, 16, { ns: 1 }); box(g, 0.6, 12, 3, 0x1d1d26, 42.3, 0, 23, { ns: 1 });
  wheels(g, [28, -28], [-10, 10], 9); g.userData.len = 88 * Z; g.userData.kind = 'ratp'; return g;
}
function PosteVan() { // a yellow La Poste van
  const g = new THREE.Group(), Y = 0xf6c90e; box(g, 36, 18, 18, Y, -2, 0, 12); box(g, 10, 18, 10, Y, 19, 0, 8); box(g, 0.6, 15, 6, 0xbfe7ff, 24.2, 0, 11, { ns: 1 });
  box(g, 20, 18.4, 5, 0x1d3a8a, -4, 0, 13, { ns: 1 }); const s = signPlane(g, 'LA POSTE', 18, 4, 0x1d3a8a, 0xf6c90e, -4, -9.4, 13); wheels(g, [12, -12], [-8, 8], 5.5);
  g.userData.len = 42 * Z; g.userData.kind = 'poste'; return g;
}
function VelibBike() { // someone on a grey-green city bike, both tyres sitting on the road
  const g = new THREE.Group(), j = pickOne(SKI_JACKET), R = 5, H = R + 0.9;                                                                // wheel centre high enough that the tyre just touches the ground
  for (const x of [-9, 9]) { const w = new THREE.Mesh(new THREE.TorusGeometry(R * Z, 0.9 * Z, 6, 14), mat(0x2a2a2a)); w.rotation.x = PI / 2; w.position.set(x * Z, 0, H * Z); g.add(w);
    box(g, 1.2, 1.4, 1.2, 0x9aa0a8, x, 0, H, { ns: 1 }); }
  box(g, 18, 1.6, 1.6, 0x8a9a8a, 0, 0, H + 3); box(g, 1.6, 1.6, 8, 0x8a9a8a, -3, 0, H + 5); box(g, 6, 5, 4, 0x8a9a8a, 9, 0, H + 7);
  box(g, 6, 4, 1.4, 0x1d1d26, -3, 0, H + 9.4); box(g, 1.4, 12, 1.4, 0x3a3a3a, 9, 0, H + 9);                                                // the saddle and the handlebar
  const rd = person(new THREE.Group(), 'ride'); rd.position.set(-3 * Z, 0, (H + 10.4) * Z); g.add(rd);                                      // the rider sits on the saddle: hips here
  for (const sy of [-1.8, 1.8]) { const th = box(rd, 7, 2.8, 2.8, 0x2e4057, 3.2, sy, 0.6); th.rotation.y = 0.35; box(rd, 2.6, 2.6, 7, 0x2e4057, 6.4, sy, -3.2); box(rd, 3.4, 2.6, 1.6, 0x1d1d26, 7.2, sy, -6.8); } // thighs forward, shins down to the pedals
  const tor = box(rd, 5, 6.4, 8, j, 2.6, 0, 5); tor.rotation.y = 0.45;                                                                     // leaning forward over the bars
  for (const sy of [-3.6, 3.6]) { const ar = box(rd, 9, 1.8, 1.8, j, 7.6, sy, 4.4); ar.rotation.y = 0.55; }
  box(rd, 5, 5, 5, 0xf2c9a0, 5.6, 0, 11); box(rd, 5.4, 5.4, 1.6, pickOne([0x1d1d26, 0x6b4a2e, 0xe8c86a]), 5.6, 0, 14);
  g.userData = { len: 26 * Z, kind: 'bike' }; return g;
}
function MetroTrain() { // a Paris Métro train
  const t = new THREE.Group(), n = 5;
  for (let i = 0; i < n; i++) { const x = -i * 46; box(t, 44, 22, 18, 0xf4f4f0, x, 0, 13); box(t, 44.4, 22.4, 3, 0x2a9a6a, x, 0, 5.5); box(t, 44.4, 22.4, 1.4, 0x1d3a8a, x, 0, 21.6);
    for (const dx of [-12, 12]) box(t, 6, 22.6, 12, 0x1d3a8a, x + dx, 0, 13, { ns: 1 }); for (const dx of [-17, 0, 17]) box(t, 7, 22.8, 5, 0x2e4057, x + dx, 0, 16, { ns: 1 }); box(t, 40, 18, 3, 0xd8d8d8, x, 0, 23.2); }
  box(t, 1, 18, 8, 0xbfe7ff, 22.2, 0, 16, { ns: 1 }); t.userData = { len: n * 46 * Z, kind: 'train', front: 23 * Z, back: (-(n - 1) * 46 - 23) * Z, speed: 1.15 }; return t;
}
function BateauMouche() { // a long, low tour boat with a glass roof (low enough to pass under the bridges)
  const g = new THREE.Group(), L2 = 100; box(g, L2, 26, 5, 0xf4f4f4, 0, 0, 1.5); box(g, L2 + 2, 27, 1.4, 0x1d3a8a, 0, 0, 3.6, { ns: 1 }); box(g, 12, 18, 4, 0xf4f4f4, L2 / 2 + 2, 0, 1.5);
  box(g, L2 - 24, 22, 4, 0xbfe7ff, -4, 0, 7, { m: { transparent: true, opacity: 0.75 } }); for (let x = -38; x <= 30; x += 12) box(g, 1, 22.4, 4.2, 0x3a3a3a, x, 0, 7, { ns: 1 });
  for (let x = -36; x <= 28; x += 9) { const sp = seated(g, x, pickOne([-6, 0, 6]), 2); sp.scale.setScalar(0.6); } box(g, 3, 1, 6, 0x1d3a8a, -L2 / 2 + 3, 0, 9);
  g.userData = { len: (L2 + 14) * Z, phase: rand() * 6, noSpin: 1, rideHalf: 40 * Z, rideTop: 9.4 }; return g;
}
function ParBridgeSeg() { // one span of a stone Seine bridge: solid down to the water, a deck on top, stone parapets and old lamps
  const b = new THREE.Group(), top = BR_TOP, St = 0xe0d2b0, St2 = 0xc8b890;
  box(b, 40, 42, top - 3, St, 0, 0, (top - 3) / 2); for (const k of [-1, 1]) { box(b, 1, 30, top - 7, 0x8a7a5a, k * 20.2, 0, (top - 7) / 2, { ns: 1 }); box(b, 1.2, 36, 2, St2, k * 20.4, 0, top - 4.5, { ns: 1 }); }
  box(b, 42, 42, 3, 0x6a6a70, 0, 0, top - 1.5); box(b, 34, 42, 0.4, 0x5a5a60, 0, 0, top + 0.2, { ns: 1 });
  for (const k of [-1, 1]) { box(b, 3, 42, 5, St2, k * 20, 0, top + 2.5); box(b, 1.2, 1.2, 14, 0x1d2a1d, k * 20, 0, top + 12); box(b, 4, 4, 4, 0xfff3b0, k * 20, 0, top + 20, { m: { emissive: 0xd8c070 } }); box(b, 5, 5, 1.4, 0x1d2a1d, k * 20, 0, top + 22.6); }
  return b;
}
function frFlag(p, x, y, z, w, h) { for (let k = 0; k < 3; k++) box(p, w / 3, 0.6, h, [0x1d3a8a, 0xffffff, 0xd62828][k], x - w / 3 + k * w / 3, y, z, { ns: 1 }); }
let LATTICE = null;
function latticeMat() { // riveted wrought-iron lattice: a see-through criss-cross, painted Eiffel bronze
  if (LATTICE) return LATTICE; const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d');
  k.strokeStyle = '#ffffff'; k.lineWidth = 8; k.strokeRect(4, 4, 56, 56); k.lineWidth = 3.5; k.beginPath(); k.moveTo(0, 0); k.lineTo(64, 64); k.moveTo(64, 0); k.lineTo(0, 64); k.moveTo(0, 32); k.lineTo(64, 32); k.moveTo(32, 0); k.lineTo(32, 64); k.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  LATTICE = new THREE.MeshLambertMaterial({ color: 0x7e5c3e, map: t, alphaTest: 0.5, side: THREE.DoubleSide }); return LATTICE;
}
function EiffelStart() { // behind the start, on the Champ de Mars: the Eiffel Tower, with lattice legs that curve inward, great arches, two floors with pavilions, lifts that ride up the legs, and the slender top
  const g = new THREE.Group(), I = 0x7e5c3e, I2 = 0x5e4430, T = new THREE.Group(); T.position.set(190 * Z, 10 * Z, 0); g.add(T);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x3e2a1a });
  const frust = (x0, y0, z0, x1, y1, z1, r0, r1, rep) => { // a square lattice girder from one point to another, wider at the bottom, with its corner members picked out
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz), geo = new THREE.CylinderGeometry(r1 * Z, r0 * Z, l * Z, 4, 1, true);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * (rep || l / 10)); geo.rotateY(PI / 4);
    const m = new THREE.Mesh(geo, latticeMat()); m.position.set((x0 + x1) / 2 * Z, (y0 + y1) / 2 * Z, (z0 + z1) / 2 * Z); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()); T.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat); e.position.copy(m.position); e.quaternion.copy(m.quaternion); T.add(e); return m; };
  const legPath = [[96, 0, 20, 18], [80, 36, 18, 16], [64, 72, 16, 14], [50, 110, 14, 12], [44, 124, 12, 11], [30, 184, 11, 9], [20, 236, 9, 7]];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { box(T, 40, 40, 10, 0xd8cfb8, sx * 96, sy * 96, 5); box(T, 44, 44, 2, 0xc8bea6, sx * 96, sy * 96, 1);   // the stone footings
    for (let k = 0; k < legPath.length - 1; k++) { const [a, az, r0] = legPath[k], [b, bz, , r1] = legPath[k + 1]; if (k === 3) continue; frust(sx * a, sy * a, az, sx * b, sy * b, bz, r0, r1 || legPath[k + 1][2]); } }
  for (const s of [-1, 1]) for (const rot of [0, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(58 * Z, 4 * Z, 6, 24, PI), latticeMat()); a.scale.set(1, 0.78, 1); // the great decorative arches between the legs
    if (rot) { a.rotation.set(PI / 2, PI / 2, 0); a.position.set(s * 76 * Z, 0, 42 * Z); } else { a.rotation.x = PI / 2; a.position.set(0, s * 76 * Z, 42 * Z); } T.add(a);
    const a2 = new THREE.Mesh(new THREE.TorusGeometry(58 * Z, 1.4 * Z, 4, 24, PI), mat(I2)); a2.scale.copy(a.scale); a2.rotation.copy(a.rotation); a2.position.copy(a.position); T.add(a2); }
  box(T, 124, 124, 7, I2, 0, 0, 114); for (const s of [-1, 1]) for (const rot of [0, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(124 * Z, 14 * Z), latticeMat()); f.rotation.set(PI / 2, rot ? PI / 2 : 0, 0);
    if (rot) f.position.set(s * 62 * Z, 0, 124 * Z); else f.position.set(0, s * 62 * Z, 124 * Z); T.add(f); }                                         // the first floor and its frieze
  for (const s of [-1, 1]) { box(T, 54, 22, 12, 0xd8dde2, s * 30, -36, 137, { m: { emissive: 0x202830 } }); box(T, 56, 24, 2, I2, s * 30, -36, 144); } // the glass pavilions on the first floor
  box(T, 58, 58, 6, I2, 0, 0, 238); box(T, 40, 40, 12, 0xd8dde2, 0, 0, 247, { m: { emissive: 0x202830 } }); box(T, 44, 44, 2, I2, 0, 0, 254);           // the second floor and its pavilion
  for (const s of [-1, 1]) { box(T, 60, 1, 6, I2, 0, s * 29, 243); box(T, 1, 60, 6, I2, s * 29, 0, 243); }
  frust(0, 0, 255, 0, 0, 330, 20, 11, 9); box(T, 26, 26, 3, I2, 0, 0, 330); frust(0, 0, 332, 0, 0, 366, 11, 8, 4);                             // the slender top, with a little platform part way up
  box(T, 20, 20, 14, 0xd8dde2, 0, 0, 373, { m: { emissive: 0x303840 } }); box(T, 22, 22, 2, I2, 0, 0, 380); box(T, 14, 14, 6, I2, 0, 0, 384);       // the top observation deck
  upright(cyl(2.4, 3, 8), 0xd8d8d8, 0, 0, 392, T); box(T, 1.4, 1.4, 26, 0xd8d8d8, 0, 0, 409);
  const beacon = box(T, 4, 4, 4, 0xfff6c8, 0, 0, 394, { m: { emissive: 0 } });
  const lifts = []; for (const [sx, sy] of [[1, -1], [-1, -1]]) { const c = box(T, 8, 8, 10, 0xf2b70a, 0, 0, 0, { m: { emissive: 0x3a2a00 } }); lifts.push([c, sx, sy]); } // the yellow lifts riding the legs
  const lights = []; for (let k = 0; k < 60; k++) { const z = 10 + Math.random() * 370, r = z < 114 ? 96 - z * 0.42 : z < 238 ? 46 - (z - 114) * 0.21 : 20 - (z - 238) * 0.09; const m = new THREE.MeshLambertMaterial({ color: 0xfff6c8, emissive: 0 });
    lights.push(box(T, 2, 2, 2, 0, (Math.random() - 0.5) * 2 * r, -r - 1, z, { mat: m, ns: 1 })); }
  box(g, 300, 320, 0.6, 0x7ab85a, 190, 10, 0.3, { ns: 1 }); for (const dx of [-60, 60]) box(g, 14, 320, 0.8, 0xd8ccb0, 190 + dx, 10, 0.5, { ns: 1 });   // the lawn and paths of the Champ de Mars
  const sg = signPlane(g, 'TOUR EIFFEL', 50, 8, 0x1d3a8a, 0xffffff, -40, 150, 20); box(g, 1.6, 1.6, 20, 0x1d1d26, -40, 151, 10);
  g.userData.update = () => { const t = performance.now(), on = (t % 20000) < 5000; lights.forEach(m => m.material.emissive.setHex(on && Math.random() < 0.35 ? 0xffffff : 0));
    beacon.material.emissive.setHex(Math.floor(t / 600) % 2 ? 0xffffff : 0x332a10);
    lifts.forEach(([c, sx, sy], k) => { const u = (Math.sin(t * 0.0004 + k * 2) + 1) / 2, z = 12 + u * 98, r = 96 - z * 0.42; c.position.set(sx * r * Z, sy * r * Z, (z + 5) * Z); }); }; // it sparkles every so often; the lifts go up and down
  return g;
}
function ditherFade(m) { // fade by leaving out a fine screen pattern of pixels instead of blending: big see-through buildings then never flicker when their many parts overlap
  m.transparent = false; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('void main() {', `void main() {
    float dx = mod(floor(gl_FragCoord.x), 4.0), dy = mod(floor(gl_FragCoord.y), 4.0);
    float b4 = 4.0 * mod(2.0 * mod(dx, 2.0) + 3.0 * mod(dy, 2.0), 4.0) + mod(2.0 * floor(dx / 2.0) + 3.0 * floor(dy / 2.0), 4.0);
    if (opacity < 0.995 && (b4 + 0.5) / 16.0 >= opacity) discard;`); }; m.needsUpdate = true; return m;
}
const GLASS = {};
function glassTex(kind) { // stained glass: a pointed lancet window, or a round rose window
  if (GLASS[kind]) return GLASS[kind];
  const c = document.createElement('canvas'), k = c.getContext('2d'), cols = ['#1e4fc8', '#c8102e', '#f2b70a', '#2a9a4a', '#7a2ac8', '#1e8ac8', '#e85a1a'];
  if (kind === 'rose') { c.width = c.height = 128; const R = 62; k.translate(64, 64);
    k.fillStyle = '#1d1a16'; k.beginPath(); k.arc(0, 0, R, 0, PI * 2); k.fill();
    for (let ring = 0; ring < 4; ring++) { const r0 = 8 + ring * 13, r1 = r0 + 12, n = 8 + ring * 8; for (let s = 0; s < n; s++) { k.fillStyle = cols[(s + ring * 3) % cols.length];
      k.beginPath(); k.arc(0, 0, r1, s / n * PI * 2 + 0.04, (s + 1) / n * PI * 2 - 0.04); k.arc(0, 0, r0, (s + 1) / n * PI * 2 - 0.04, s / n * PI * 2 + 0.04, true); k.fill(); } }
    k.fillStyle = '#f2b70a'; k.beginPath(); k.arc(0, 0, 6, 0, PI * 2); k.fill();
  } else { c.width = 32; c.height = 96; k.beginPath(); k.moveTo(1, 95); k.lineTo(1, 30); k.quadraticCurveTo(1, 4, 16, 1); k.quadraticCurveTo(31, 4, 31, 30); k.lineTo(31, 95); k.closePath(); k.save(); k.clip();
    k.fillStyle = '#1d1a16'; k.fillRect(0, 0, 32, 96); for (let y = 2; y < 96; y += 8) for (let x = 2; x < 32; x += 7) { k.fillStyle = cols[(x * 3 + y) % cols.length]; k.fillRect(x, y, 5, 6); } k.restore(); }
  const t = new THREE.CanvasTexture(c); GLASS[kind] = t; return t;
}
function glassPane(L, kind, w, h, x, y, z, ry) { // a glowing stained-glass window that fades with the rest of the cathedral
  const m = new THREE.MeshLambertMaterial({ map: glassTex(kind), emissive: 0x777777, emissiveMap: glassTex(kind), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  (L.fadeMats = L.fadeMats || []).push(m); const p = new THREE.Mesh(new THREE.PlaneGeometry(w * Z, h * Z), m); p.rotation.x = PI / 2; p.rotation.y = ry || 0; p.position.set(x * Z, y * Z, z * Z); L.g.add(p); L.geos.push(p.geometry); return p;
}
function NotreDame(L) { // Notre-Dame de Paris, four rows long: the west front with its towers and rose window, the nave with flying buttresses and stained glass, the transepts, the spire and the round east end
  const x = colX(12) / Z, St = 0xd8cca8, St2 = 0xc4b88e, St3 = 0xb8ac84, Rf = 0x6a7a84, T0 = L.top, FY = -20;
  const ang = (o, x0, y0, z0, x1, y1, z1, t, c) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, m = lbox(L, L.g, t, t, Math.hypot(dx, dy, dz), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx, dy, dz).normalize()); return m; };
  const pin = (px, py, pz, r, h) => { const p = new THREE.Mesh(new THREE.ConeGeometry(r * Z, h * Z, 4), lmat(L, St2)); p.rotation.set(PI / 2, PI / 4, 0); p.position.set(px * Z, py * Z, (pz + h / 2) * Z); L.g.add(p); L.geos.push(p.geometry); };
  // the west front
  lbox(L, L.g, 136, 22, 96, St, x, FY + 11, T0 + 48);
  for (const s of [-1, 1]) { const tx = x + s * 45; lbox(L, L.g, 46, 24, 150, St, tx, FY + 12, T0 + 75); lbox(L, L.g, 50, 26, 4, St2, tx, FY + 12, T0 + 152);
    for (let k = -2; k <= 2; k++) lbox(L, L.g, 3, 3, 6, St2, tx + k * 10, FY - 0.5, T0 + 157);                                              // the balustrade on top
    for (const dx of [-9, 9]) { lbox(L, L.g, 9, 1, 40, 0x2a2622, tx + dx, FY - 0.6, T0 + 118); lbox(L, L.g, 11, 1.4, 2, St3, tx + dx, FY - 1, T0 + 140); } // tall bell openings
    for (const cx of [-21, 21]) { lbox(L, L.g, 4, 4, 6, 0x6a645a, tx + cx, FY + 1, T0 + 150); }                                          // chimeras at the corners
    lbox(L, L.g, 4, 2, 150, St2, tx - 23, FY - 0.6, T0 + 75); lbox(L, L.g, 4, 2, 150, St2, tx + 23, FY - 0.6, T0 + 75); }
  for (const [px, w, h] of [[-45, 26, 34], [0, 30, 40], [45, 26, 34]]) { lbox(L, L.g, w, 2, h, 0x3a2c1c, x + px, FY - 0.4, T0 + h / 2);    // the three portals, pointed and deep
    const a1 = lbox(L, L.g, w * 0.72, 2.6, 4, St3, x + px - w * 0.2, FY - 0.8, T0 + h + 4); a1.rotation.y = 0.6; const a2 = lbox(L, L.g, w * 0.72, 2.6, 4, St3, x + px + w * 0.2, FY - 0.8, T0 + h + 4); a2.rotation.y = -0.6;
    for (let k = 0; k < 3; k++) lbox(L, L.g, w + 4 + k * 4, 1.2, 2, St2, x + px, FY - 1 - k * 0.4, T0 + h - 6 - k * 6); }
  for (let dx = -64; dx <= 64; dx += 8) { lbox(L, L.g, 4, 3, 8, 0xb0a47c, x + dx, FY - 1.2, T0 + 56); } lbox(L, L.g, 136, 4, 2, St2, x, FY - 1, T0 + 51); lbox(L, L.g, 136, 4, 2, St2, x, FY - 1, T0 + 61); // the gallery of kings
  glassPane(L, 'rose', 38, 38, x, FY - 1.2, T0 + 80); const rr = new THREE.Mesh(new THREE.TorusGeometry(20 * Z, 2 * Z, 6, 24), lmat(L, St2)); rr.rotation.x = PI / 2; rr.position.set(x * Z, (FY - 1.4) * Z, (T0 + 80) * Z); L.g.add(rr); L.geos.push(rr.geometry);
  for (const s of [-1, 1]) glassPane(L, 'lancet', 10, 26, x + s * 45, FY - 1, T0 + 80);
  for (let dx = -40; dx <= 40; dx += 8) lbox(L, L.g, 2, 2, 22, St2, x + dx, FY - 0.8, T0 + 106); lbox(L, L.g, 90, 4, 3, St2, x, FY - 1, T0 + 118); // the grand gallery
  // the nave and choir: high walls, a steep lead roof, stained glass, side aisles
  const NY0 = FY + 22, NY1 = 128, NL = NY1 - NY0, NC = (NY0 + NY1) / 2;
  lbox(L, L.g, 64, NL, 86, St, x, NC, T0 + 43); for (const s of [-1, 1]) { const r = lbox(L, L.g, 40, NL, 3, Rf, x + s * 15, NC, T0 + 98); r.rotation.y = s * 0.85; }
  lbox(L, L.g, 4, NL, 4, 0x8a9aa4, x, NC, T0 + 112);
  for (const s of [-1, 1]) { lbox(L, L.g, 26, NL, 44, St2, x + s * 45, NC, T0 + 22); const ar = lbox(L, L.g, 30, NL, 2, Rf, x + s * 45, NC, T0 + 46); ar.rotation.y = s * 0.3; }
  for (let y = NY0 + 12; y < NY1 - 4; y += 16) { if (Math.abs(y - 72) < 12) continue; for (const s of [-1, 1]) {
    glassPane(L, 'lancet', 9, 24, x + s * 32.2, y, T0 + 66, PI / 2); glassPane(L, 'lancet', 8, 18, x + s * 58.2, y, T0 + 22, PI / 2);    // clerestory and aisle windows
    lbox(L, L.g, 8, 8, 64, St2, x + s * 86, y, T0 + 32); pin(x + s * 86, y, T0 + 64, 5, 16);                                              // the buttress pier and its pinnacle
    ang(L, x + s * 84, y, T0 + 58, x + s * 34, y, T0 + 76, 3.4, St2); ang(L, x + s * 84, y, T0 + 44, x + s * 60, y, T0 + 46, 3, St2); } }    // two flying arches
  // the transepts with their rose windows, and the spire over the crossing
  lbox(L, L.g, 190, 34, 84, St, x, 72, T0 + 42); for (const s of [-1, 1]) { const r = lbox(L, L.g, 26, 34, 3, Rf, x, 72, T0 + 96); r.position.x = (x + s * 0) * Z;
    glassPane(L, 'rose', 26, 26, x + s * 95.4, 72, T0 + 58, PI / 2); lbox(L, L.g, 2, 30, 40, St2, x + s * 95.2, 72, T0 + 80); pin(x + s * 95, 58, T0 + 84, 4, 16); pin(x + s * 95, 86, T0 + 84, 4, 16); }
  { const tr = lbox(L, L.g, 190, 30, 3, Rf, x, 64, T0 + 96); tr.rotation.x = -0.8; const tr2 = lbox(L, L.g, 190, 30, 3, Rf, x, 80, T0 + 96); tr2.rotation.x = 0.8; }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(9 * Z, 11 * Z, 26 * Z, 8), lmat(L, 0x5a6a74)); base.rotation.x = PI / 2; base.position.set(x * Z, 72 * Z, (T0 + 120) * Z); L.g.add(base); L.geos.push(base.geometry);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(9 * Z, 92 * Z, 8), lmat(L, 0x5a6a74)); sp.rotation.x = PI / 2; sp.position.set(x * Z, 72 * Z, (T0 + 179) * Z); L.g.add(sp); L.geos.push(sp.geometry);
  for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; pin(x + Math.cos(a) * 13, 72 + Math.sin(a) * 13, T0 + 128, 2.4, 14); }
  lbox(L, L.g, 2, 2, 4, 0xffc233, x, 72, T0 + 227, { emissive: 0x5a3a00 }); lbox(L, L.g, 5, 1, 1, 0xffc233, x, 72, T0 + 225, { emissive: 0x5a3a00 }); // the golden rooster on its cross
  // the round east end, ringed by flying buttresses
  const ap = new THREE.Mesh(new THREE.CylinderGeometry(32 * Z, 32 * Z, 86 * Z, 14, 1, false, PI / 2, PI), lmat(L, St)); ap.rotation.x = PI / 2; ap.rotation.y = 0; ap.position.set(x * Z, NY1 * Z, (T0 + 43) * Z); L.g.add(ap); L.geos.push(ap.geometry);
  const apr = new THREE.Mesh(new THREE.ConeGeometry(36 * Z, 30 * Z, 14, 1, true, PI / 2, PI), lmat(L, Rf, { side: THREE.DoubleSide })); apr.rotation.x = PI / 2; apr.position.set(x * Z, NY1 * Z, (T0 + 101) * Z); L.g.add(apr); L.geos.push(apr.geometry);
  for (let k = 0; k <= 4; k++) { const a = k / 4 * PI, cx = Math.cos(a), cy = Math.sin(a); lbox(L, L.g, 8, 8, 58, St2, x + cx * 70, NY1 + cy * 70, T0 + 29); pin(x + cx * 70, NY1 + cy * 70, T0 + 58, 5, 16);
    ang(L, x + cx * 68, NY1 + cy * 68, T0 + 54, x + cx * 32, NY1 + cy * 32, T0 + 76, 3.4, St2); glassPane(L, 'lancet', 9, 24, x + Math.cos(a + 0.3) * 32.4, NY1 + Math.sin(a + 0.3) * 32.4, T0 + 62, a + 0.3 + PI / 2); }
  parPlate(L, 'NOTRE-DAME DE PARIS', colX(6) / Z, -15);
  L.fadeMats.forEach(ditherFade);
  L.span = 4; L.fadeAhead = 4;
}
function parLandmark(i) {
  const pave = L => box(L.g, HALF_U * 2, 40, 0.6, 0xd8ccb0, 0, 0, L.top + 0.3, { ns: 1 });
  switch (parCh(i)) {
    case 'I': return { n: 0, build: L => { // the Trocadéro fountains: long pools of water jets, with a dry path down the middle
      const jets = [];
      for (const [c0, c1] of [[2, 6], [10, 14]]) { for (let c = c0; c <= c1; c++) L.occ.add(c); const x = (colX(c0) + colX(c1)) / 2 / Z, w = (c1 - c0 + 1) * 42 - 6;
        lbox(L, L.g, w, 34, 4, 0xe8dcc0, x, 0, L.top + 2); lbox(L, L.g, w - 6, 28, 1, 0x5ab4e0, x, 0, L.top + 4.2, { emissive: 0x103040 });
        for (let k = 0; k < 8; k++) jets.push(lbox(L, L.g, 2.4, 2.4, 20, 0xeaf6ff, x - w / 2 + 16 + k * (w - 32) / 7, 0, L.top + 14, { emissive: 0x6a8aa0 })); }
      L.anim = t => jets.forEach((j, k) => { const s = 0.6 + 0.4 * Math.abs(Math.sin(t * 0.002 + k)); j.scale.z = s; j.position.z = (L.top + 4 + 10 * s) * Z; });
      ldnPlate(L, 'TROCADÉRO', colX(8) / Z, -15); } };
    case 'Q': return { n: 0, build: L => { // the Arc de Triomphe, two rows deep: piers covered in sculpture, the great vault, the frieze, the shields and the viewing terrace on top
      pave(L); for (const c of [5, 6, 10, 11]) L.occ.add(c); const x = colX(8) / Z, St = 0xe8dcc0, St2 = 0xd8ccb0, St3 = 0xc4b48e, D = 84, YC = 21, FY = YC - D / 2, BY = YC + D / 2, T0 = L.top;
      for (const s of [-1, 1]) { const px = x + s * 105;                                                                                             // the two piers
        lbox(L, L.g, 84, D, 92, St, px, YC, T0 + 46); lbox(L, L.g, 90, D + 6, 6, St2, px, YC, T0 + 3);                                              // pier and plinth
        for (const fy of [FY - 0.6, BY + 0.6]) { const sg = fy < YC ? -1 : 1;
          for (const ex of [-38, 38]) lbox(L, L.g, 6, 1.4, 90, St2, px + ex, fy + sg * 0.4, T0 + 46);                                                // pilasters at the corners
          lbox(L, L.g, 50, 1.6, 22, St3, px, fy + sg * 0.6, T0 + 74);                                                                                // the upper relief panel
          for (let k = -2; k <= 2; k++) lbox(L, L.g, 5, 2.4, 14, 0xb8a882, px + k * 9, fy + sg * 1.4, T0 + 74);                                     // figures in it
          lbox(L, L.g, 44, 6, 6, St2, px, fy + sg * 3, T0 + 9);                                                                                      // the base of the sculpture group
          for (const [dx, dz, w, h] of [[0, 30, 10, 26], [-10, 22, 8, 18], [10, 22, 8, 18], [0, 46, 14, 8], [-6, 50, 4, 10]]) lbox(L, L.g, w, 6, h, 0xc8b890, px + dx, fy + sg * 4, T0 + 12 + dz - h / 2); // the great sculpture group, figures climbing toward a winged figure
        }
        lbox(L, L.g, 1.4, 34, 54, 0x3a3226, px + s * 42.4, YC, T0 + 27); for (const yy of [YC - 20, YC + 20]) lbox(L, L.g, 2, 6, 54, St2, px + s * 42.6, yy, T0 + 27); // the side arch through each pier
      }
      lbox(L, L.g, 294, D, 22, St, x, YC, T0 + 103); lbox(L, L.g, 126, D, 10, St, x, YC, T0 + 87);                                                    // over the vault
      const v = new THREE.Mesh(new THREE.TorusGeometry(63 * Z, 6 * Z, 6, 22, PI), lmat(L, St2)); v.rotation.x = PI / 2; v.position.set(x * Z, (FY - 1) * Z, (T0 + 82) * Z); v.scale.set(1, 0.42, 1); L.g.add(v); L.geos.push(v.geometry);
      for (let k = 1; k < 8; k++) { const a = k / 8 * PI; lbox(L, L.g, 8, D - 4, 3, St2, x + Math.cos(a) * 60, YC, T0 + 82 + Math.sin(a) * 26 - 4); }   // the coffered underside of the vault
      for (const fy of [FY - 1.2, BY + 1.2]) { lbox(L, L.g, 300, 2, 10, St3, x, fy, T0 + 112);                                                         // the frieze of marching figures
        for (let dx = -140; dx <= 140; dx += 7) lbox(L, L.g, 3, 3, 7, 0xb8a882, x + dx, fy + (fy < YC ? -1 : 1), T0 + 112); }
      lbox(L, L.g, 302, D + 8, 5, St2, x, YC, T0 + 119.5); lbox(L, L.g, 294, D, 22, St, x, YC, T0 + 133);                                              // the cornice and the attic
      for (const fy of [FY - 0.8, BY + 0.8]) for (let dx = -133; dx <= 133; dx += 9.5) { const sh = lbox(L, L.g, 5, 2, 7, 0xd4c49c, x + dx, fy, T0 + 133); sh.rotation.y = PI / 4; } // the shields
      lbox(L, L.g, 300, D + 6, 3, St2, x, YC, T0 + 145.5);
      for (const fy of [FY - 2, BY + 2]) for (let dx = -146; dx <= 146; dx += 6) lbox(L, L.g, 1, 1, 6, 0x3a3a3a, x + dx, fy, T0 + 150, { emissive: 0 }); // the viewing terrace and its railing
      for (const xx of [-146, 146]) lbox(L, L.g, 1, D + 4, 6, 0x3a3a3a, x + xx, YC, T0 + 150);
      for (let k = 0; k < 9; k++) { const vx = x - 120 + k * 30 + (k % 2) * 6, vy = FY + 6 + (k % 3) * 12; lbox(L, L.g, 3, 3, 5, pickOne(SKI_JACKET), vx, vy, T0 + 150); lbox(L, L.g, 2.4, 2.4, 2.4, 0xf2c9a0, vx, vy, T0 + 154); } // visitors on top
      lbox(L, L.g, 20, 14, 8, St2, x + 100, YC + 20, T0 + 151);                                                                                     // the stair kiosk on the roof
      const fl = new THREE.Group(); fl.position.set(x * Z, YC * Z, (T0 + 64) * Z); L.g.add(fl); frFlag(fl, 0, 0, 0, 40, 30);                      // the huge flag under the arch
      box(L.g, 16, 16, 1, 0x6a6a6a, x, YC, T0 + 0.8, { ns: 1 }); box(L.g, 3, 3, 3, 0xff7a1a, x, YC, T0 + 2.5, { m: { emissive: 0xaa4400 }, ns: 1 }); // the eternal flame
      ldnPlate(L, 'ARC DE TRIOMPHE', colX(14) / Z, -15); L.fadeMats.forEach(ditherFade); L.span = 2; L.fadeAhead = 5; } };
    case 'O': return { n: 1, build: L => { // Place de la Concorde: the gold-tipped Obelisk and two fountains
      pave(L); for (const c of [3, 8, 13]) L.occ.add(c); const x = colX(8) / Z;
      lbox(L, L.g, 24, 24, 16, 0x9a8a7a, x, 0, L.top + 8); lbox(L, L.g, 14, 14, 80, 0xd8b890, x, 0, L.top + 56); for (let z = 30; z < 92; z += 12) lbox(L, L.g, 8, 1, 6, 0x8a6a4a, x, -7.4, L.top + z);
      const pt = new THREE.Mesh(new THREE.ConeGeometry(10 * Z, 12 * Z, 4), lmat(L, 0xffc233, { emissive: 0x6a4a00 })); pt.rotation.set(PI / 2, PI / 4, 0); pt.position.set(x * Z, 0, (L.top + 102) * Z); L.g.add(pt);
      for (const c of [3, 13]) { const f = Fountain(16); f.position.x = colX(c); L.g.add(f); }
      ldnPlate(L, 'PLACE DE LA CONCORDE', colX(5) / Z + 21, -15); L.fadeAhead = 3; } };
    case 'J': return { n: 0, build: L => { // the Tuileries round basin, with toy sailboats
      for (const c of [7, 8, 9]) L.occ.add(c); const x = colX(8) / Z; const bs = new THREE.Mesh(new THREE.CylinderGeometry(56 * Z, 56 * Z, 3 * Z, 24), lmat(L, 0xe8dcc0)); bs.rotation.x = PI / 2; bs.scale.z = 0.38; bs.position.set(x * Z, 0, (L.top + 1.5) * Z); L.g.add(bs);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(52 * Z, 52 * Z, 1 * Z, 24), lmat(L, 0x5ab4e0, { emissive: 0x103040 })); w.rotation.x = PI / 2; w.scale.z = 0.36; w.position.set(x * Z, 0, (L.top + 3.2) * Z); L.g.add(w);
      const boats = []; for (let k = 0; k < 3; k++) { const b = new THREE.Group(); box(b, 8, 3, 2, pickOne([0xd62828, 0x1d3a8a, 0xffd23f]), 0, 0, 1); box(b, 0.6, 0.6, 8, 0x5a3a22, 0, 0, 6); box(b, 4, 0.4, 6, 0xffffff, 1.6, 0, 6); b.position.z = (L.top + 3) * Z; L.g.add(b); boats.push(b); }
      L.anim = t => boats.forEach((b, k) => { const a = t * 0.0004 + k * 2.1; b.position.x = (x + Math.cos(a) * 36) * Z; b.position.y = Math.sin(a) * 12 * Z; b.rotation.z = a + PI / 2; });
      ldnPlate(L, 'JARDIN DES TUILERIES', colX(13) / Z, -15); } };
    case 'L': return { n: 0, build: L => { // the Louvre: the glass pyramid in the courtyard and the palace wings on either side
      pave(L); for (const c of [7, 8, 9, 0, 1, 2, 3, 13, 14, 15, 16]) L.occ.add(c); const x = colX(8) / Z;
      const py = new THREE.Mesh(new THREE.ConeGeometry(70 * Z, 70 * Z, 4, 1, true), lmat(L, 0x9ac0d8, { emissive: 0x16242e, side: THREE.DoubleSide })); py.rotation.set(PI / 2, PI / 4, 0); py.position.set(x * Z, 0, (L.top + 35) * Z); L.g.add(py);
      for (const h of [18, 36, 54]) { const r = 70 * (1 - h / 70) * 0.71; lbox(L, L.g, r * 2, 0.6, 0.8, 0xe8f0f8, x, -r, L.top + h); }
      for (const s of [-1, 1]) { const wx = s * (colX(1.5) / Z) * -1, cx = s < 0 ? colX(1.5) / Z : colX(14.5) / Z; lbox(L, L.g, 170, 40, 52, 0xe8dcc0, cx, 0, L.top + 26); lbox(L, L.g, 166, 34, 14, 0x6a7480, cx, 0, L.top + 59);
        for (let dx = -70; dx <= 70; dx += 20) { lbox(L, L.g, 8, 1, 14, 0x3a4a5a, cx + dx, -20.4, L.top + 36); lbox(L, L.g, 8, 1, 14, 0x3a4a5a, cx + dx, -20.4, L.top + 14); } }
      ldnPlate(L, 'MUSÉE DU LOUVRE', colX(5) / Z, -15); L.fadeAhead = 3; } };
    case 'N': return { n: 0, build: L => { for (let c = 10; c <= 14; c++) L.occ.add(c); NotreDame(L); } };
    case 'H': return { n: 0, build: L => { // the Hôtel de Ville, with its clock and the flags
      for (let c = 11; c <= 16; c++) L.occ.add(c); const x = colX(13.5) / Z;
      lbox(L, L.g, 250, 38, 60, 0xe8dcc0, x, 2, L.top + 30); lbox(L, L.g, 246, 34, 16, 0x6a7480, x, 2, L.top + 68); lbox(L, L.g, 40, 36, 40, 0xe8dcc0, x, 2, L.top + 90); lbox(L, L.g, 34, 30, 14, 0x6a7480, x, 2, L.top + 117);
      const ck = new THREE.Mesh(new THREE.CylinderGeometry(8 * Z, 8 * Z, 1 * Z, 16), lmat(L, 0xf8f4e8)); ck.position.set(x * Z, -16.6 * Z, (L.top + 92) * Z); L.g.add(ck);
      for (let dx = -110; dx <= 110; dx += 18) for (const z of [18, 40]) lbox(L, L.g, 8, 1, 14, 0x3a4a5a, x + dx, -17.4, L.top + z);
      for (const dx of [-10, 10]) { lbox(L, L.g, 1, 1, 20, 0x5a5a5a, x + dx, -18, L.top + 120); const f = new THREE.Group(); f.position.set((x + dx + 8) * Z, -18 * Z, (L.top + 126) * Z); L.g.add(f); frFlag(f, 0, 0, 0, 14, 9); }
      ldnPlate(L, 'HÔTEL DE VILLE', colX(7) / Z, -15); L.fadeAhead = 4; } };
    case 'M': return { n: 1, build: L => { // the Moulin Rouge: the red windmill with its turning sails
      for (const c of [2, 3, 4, 5]) L.occ.add(c); const x = colX(3.5) / Z, R = 0xc8102e;
      lbox(L, L.g, 170, 36, 34, R, x, 2, L.top + 17); const s = signPlane(L.g, 'MOULIN ROUGE', 90, 10, 0xc8102e, 0xffe680, x, -16.4, L.top + 28); L.texs.push(s.material.map, s.material);
      lbox(L, L.g, 30, 30, 60, R, x + 40, 2, L.top + 64); const rf = new THREE.Mesh(new THREE.ConeGeometry(22 * Z, 22 * Z, 4), lmat(L, 0x5a3a2a)); rf.rotation.set(PI / 2, PI / 4, 0); rf.position.set((x + 40) * Z, 2 * Z, (L.top + 105) * Z); L.g.add(rf);
      const hub = new THREE.Group(); hub.position.set((x + 40) * Z, -14 * Z, (L.top + 76) * Z); L.g.add(hub);
      for (let k = 0; k < 4; k++) { const a = new THREE.Group(); a.rotation.y = k * PI / 2; hub.add(a); box(a, 2, 1, 46, 0x3a2a1a, 0, 0, 23); box(a, 10, 0.6, 36, 0xf4e8d0, 6, 0, 26); for (let z = 12; z < 44; z += 6) box(a, 10, 0.8, 0.6, 0xffd23f, 6, -0.4, z, { m: { emissive: 0x806010 }, ns: 1 }); }
      L.anim = t => { hub.rotation.y = t * 0.0008; };
      for (let dx = -70; dx <= 30; dx += 10) box(L.g, 3, 1, 3, 0xffe680, x + dx, -18.4, L.top + 33, { m: { emissive: 0xc0a030 }, ns: 1 }); L.fadeAhead = 4; } };
    case 'T': return { n: 0, build: L => { // Place du Tertre: painters at their easels under red umbrellas
      pave(L); for (const c of [3, 6, 11, 14]) { L.occ.add(c); const e = new THREE.Group(); e.position.set(colX(c), 0, L.top * Z); L.g.add(e);
        for (const s of [-1, 1]) { const l = box(e, 1, 1, 24, 0x6a4a2a, s * 4, 0, 12); l.rotation.y = s * 0.15; } box(e, 14, 1, 12, 0xf4efe0, 0, -1, 20); box(e, 10, 0.4, 8, pickOne([0x5ab4e0, 0xffb020, 0x3ccf6e, 0xd94a3a]), 0, -1.6, 20, { ns: 1 });
        box(e, 6, 6, 9, pickOne(SKI_JACKET), 10, 4, 9); box(e, 5, 5, 5, 0xf2c9a0, 10, 4, 16); box(e, 6, 6, 1.6, 0x1d1d26, 10, 4, 19.4);          // the painter in a beret
        upright(cyl(1, 30, 6), 0x6a6a6a, 6, 10, 15, e); const um = new THREE.Mesh(new THREE.ConeGeometry(16 * Z, 6 * Z, 8), mat(0xc8102e)); um.rotation.x = PI / 2; um.position.set(6 * Z, 10 * Z, 32 * Z); e.add(um); }
      ldnPlate(L, 'PLACE DU TERTRE', colX(8) / Z, -15); } };
  }
  return null;
}
function Boule() { const m = new THREE.Mesh(new THREE.SphereGeometry(4 * Z, 10, 8), new THREE.MeshLambertMaterial({ color: 0xb8bec6, emissive: 0x202428 })); const g = new THREE.Group(); g.add(m); return g; }
function SacreCoeur() { // the end: the white Sacré-Cœur on its hill, with old men playing pétanque on the terrace (and their boules fly your way)
  const b = new THREE.Group(), Wt = 0xf4f0e6, Wt2 = 0xe4ded0, FY = -14;
  box(b, 700, 30, 22, 0xd8ccb0, 0, 2, 11); for (let k = 0; k < 6; k++) box(b, 160 - k * 16, 8, 4, 0xe8dcc0, 0, -14 + k * 6, 22 + k * 4);      // the terrace and steps
  box(b, 300, 120, 70, Wt, 0, 120, 70); for (let dx = -120; dx <= 120; dx += 30) box(b, 10, 1, 26, 0x3a3a4a, dx, 59.4, 70, { ns: 1 });
  box(b, 90, 30, 60, Wt, 0, 52, 70); for (const dx of [-30, 0, 30]) box(b, 22, 1, 34, 0x3a2a1a, dx, 36.4, 58);                              // the porch with three arches
  for (const dx of [-30, 0, 30]) { const a = new THREE.Mesh(new THREE.TorusGeometry(11 * Z, 2 * Z, 5, 12, PI), mat(Wt2)); a.rotation.x = PI / 2; a.position.set(dx * Z, 36 * Z, 75 * Z); b.add(a); }
  const dome = (x, y, z, r) => { upright(cyl(r * 0.8, r * 0.8, 14), Wt, x, y, z, b); const d = new THREE.Mesh(new THREE.SphereGeometry(r * Z, 14, 10, 0, PI * 2, 0, PI / 2), mat(Wt)); d.scale.z = 1.35; d.rotation.x = PI / 2; d.position.set(x * Z, y * Z, (z + r * 0.4) * Z); b.add(d);
    upright(cyl(r * 0.16, r * 0.5, 8), Wt2, x, y, z + r * 1.75, b); upright(cone(r * 0.1, r * 0.3, 8), Wt2, x, y, z + r * 2.15, b); };
  dome(0, 110, 120, 50); for (const s of [-1, 1]) dome(s * 100, 90, 104, 22); for (const s of [-1, 1]) dome(s * 60, 60, 110, 14);
  box(b, 36, 36, 160, Wt, 0, 200, 80); dome(0, 200, 160, 18);                                                                              // the bell tower behind
  const nm = signPlane(b, 'SACRÉ-CŒUR', 60, 7, 0xf4f0e6, 0x3a2a1a, 0, 36, 96);
  const players = [], tur = new THREE.Group(); b.add(tur); b.userData.tur = tur;
  for (let k = 0; k < 6; k++) { const x = -250 + k * 100 + (k % 2 ? 14 : -10), p = new THREE.Group(); p.position.set(x * Z, (FY + 4) * Z, 22 * Z); b.add(p);
    for (const s of [-1, 1]) box(p, 3, 3, 9, 0x2e4057, s * 2, 0, 4.5); box(p, 9, 7, 10, pickOne([0xffffff, 0xd8e6f4, 0xf4e6c8]), 0, 0, 14); for (let z = 11; z <= 17; z += 3) box(p, 9.4, 7.4, 1, 0x1d3a8a, 0, 0, z, { ns: 1 });
    box(p, 7, 6, 6, 0xf2c9a0, 0, 0, 22); box(p, 8, 7, 2, 0x1d1d26, 0.6, 0, 25.6); box(p, 5, 1, 1, 0xd8d8d8, 0, -3.2, 20.6, { ns: 1 });          // a beret and a moustache
    const arm = box(p, 2.6, 2.6, 9, 0xf2c9a0, 6, 0, 15); p.userData = { x, arm, t: -1e9 }; players.push(p); }
  let last = -1;
  b.userData.pick = () => { let k; do { k = Math.floor(Math.random() * players.length); } while (k === last && Math.random() < 0.9); last = k; const p = players[k]; p.userData.t = performance.now();
    return { x: p.userData.x * Z, z: (TOP.backwall + 50) * Z }; };
  b.userData.anim = () => { const t = performance.now(); for (const p of players) { const a = Math.max(0, 1 - (t - p.userData.t) / 700); p.userData.arm.rotation.x = -a * 2; } };
  b.userData.rate = () => 1500 + Math.random() * 900; b.userData.single = true; b.userData.range = 6;
  b.traverse(m => { if (m.isMesh) m.castShadow = false; });
  return b;
}
function parBanner(L, name) { // a big Paris street plate (navy with a green border) at each side, naming the quarter
  for (const x of [colX(1) / Z + 21, colX(15) / Z - 21]) { box(L.g, 2, 2, 40, 0x1d1d26, x, 18, L.top + 20, { ns: 1 });
    box(L.g, 62, 0.8, 12, 0x2a7a4a, x, 17.4, L.top + 38, { ns: 1 }); const m = signPlane(L.g, name, 58, 9, 0x1d3a6a, 0xffffff, x, 16.9, L.top + 38); L.texs.push(m.material.map, m.material); L.geos.push(m.geometry); }
}
function parPlate(L, text, x, y) { // a navy Paris street plate on a post
  box(L.g, 1.4, 1.4, 22, 0x1d1d26, x, y, L.top + 11, { ns: 1 }); const w = Math.max(22, text.length * 2.3 + 6);
  box(L.g, w + 1.6, 0.6, 7.2, 0x2a7a4a, x, y - 0.6, L.top + 23, { ns: 1 }); const m = signPlane(L.g, text, w, 5.8, 0x1d3a6a, 0xffffff, x, y - 1.1, L.top + 23); L.texs.push(m.material.map, m.material); L.geos.push(m.geometry);
}
function metroSign(L, name, x) { // the green Art Nouveau Métro entrance: two curling posts, red lamps, and the METROPOLITAIN sign
  for (const dx of [-12, 12]) { box(L.g, 1.6, 1.6, 30, 0x2a5a3a, x + dx, 18, L.top + 15, { ns: 1 }); box(L.g, 3, 3, 4, 0xd62828, x + dx, 16, L.top + 31, { m: { emissive: 0x801010 }, ns: 1 }); }
  const m = signPlane(L.g, 'METROPOLITAIN', 26, 4.4, 0xf4e8c0, 0x2a5a3a, x, 16.8, L.top + 26); L.texs.push(m.material.map, m.material); L.geos.push(m.geometry);
  const m2 = signPlane(L.g, name, 26, 3.6, 0x1d3a6a, 0xffffff, x, 16.6, L.top + 20); L.texs.push(m2.material.map, m2.material); L.geos.push(m2.geometry);
}
function Kiosk() { const g = new THREE.Group(); box(g, 18, 18, 20, 0x2a5a3a, 0, 0, 10); box(g, 14, 1, 10, 0xf4e8c0, 0, -9.2, 12); const d = new THREE.Mesh(new THREE.SphereGeometry(11 * Z, 8, 6, 0, PI * 2, 0, PI / 2), mat(0x2a5a3a)); d.rotation.x = PI / 2; d.position.z = 20 * Z; g.add(d); box(g, 1, 1, 6, 0x2a5a3a, 0, 0, 33); return g; }
function GreenChair() { const g = new THREE.Group(), G = 0x3a7a4a; box(g, 8, 8, 1, G, 0, 0, 7); box(g, 8, 1, 8, G, 0, 4, 11); for (const x of [-3.4, 3.4]) for (const y of [-3.4, 3.4]) box(g, 0.8, 0.8, 7, G, x, y, 3.5); return g; }
function Bouquiniste() { const g = new THREE.Group(); box(g, 30, 12, 10, 0x2a5a3a, 0, 0, 9); const l = box(g, 30, 1, 12, 0x2a5a3a, 0, -8, 18); l.rotation.x = -0.9; for (let x = -12; x <= 12; x += 4) box(g, 3, 6, 1, pickOne([0xd94a3a, 0xf4e8c0, 0x5ab4e0, 0xffd23f]), x, -2, 14.6, { ns: 1 }); return g; }
function ParLamp() { const g = new THREE.Group(); box(g, 2, 2, 34, 0x1d2a1d, 0, 0, 17); box(g, 5, 5, 6, 0xfff3b0, 0, 0, 36, { m: { emissive: 0xd8c070 } }); box(g, 6.4, 6.4, 1.6, 0x1d2a1d, 0, 0, 39.6); box(g, 4, 4, 2, 0x1d2a1d, 0, 0, 2); return g; }
function parProp(park, r) {
  if (park) return r < 0.4 ? PlaneTree() : r < 0.6 ? GreenChair() : r < 0.75 ? Bench() : r < 0.88 ? ParLamp() : Tree(Math.floor(r * 9) % 3);
  return r < 0.4 ? PlaneTree() : r < 0.65 ? ParLamp() : r < 0.82 ? Bench() : (() => { const g = new THREE.Group(); box(g, 4, 4, 12, 0x1d2a1d, 0, 0, 6); box(g, 5, 5, 2, 0x1d2a1d, 0, 0, 12.5); return g; })(); // a Paris bollard
}
function parGround(i) {
  const z = i < 0 ? 'start' : parRow(i).zone;
  if (['start', 'troca', 'tuileries'].includes(z)) return [0x8ac46a, 0x82bc62, 0x6aa44c, 0x629a46];
  if (z === 'champs') return [0xdccfb4, 0xd4c8ac, 0xb0a48a, 0xa89c82];
  return [0xd2c8b4, 0xcac0ac, 0xa8a090, 0x9d9585];
}
function parDress(L) {
  const i = L.i, s = parRow(i), zone = s.zone, park = ['troca', 'tuileries', 'start'].includes(zone) || s.ch === 'p'; L.geos = L.geos || []; L.texs = L.texs || [];
  NYC_TEX = []; FADE = [];
  const riverCols = k => { const r = PAR_COURSE[k]; return r && r.type === 'river' ? THEME.paris.bridgeColsFor(k) : []; };
  if (L.type === 'wall') nycBlock(L, { zone: 'par_' + (zone === 'champs' ? 'champs' : 'city'), ch: 'B', gaps: s.gaps });
  else if (L.type === 'grass') {
    const lm = parLandmark(i); if (lm) lm.build(L);
    if (s.ch === 'n') for (let c = 10; c <= 14; c++) L.occ.add(c);
    if (s.ch === 'q') for (const c of [5, 6, 10, 11]) L.occ.add(c); // the back half of the Arc de Triomphe // the nave of Notre-Dame stands here
    const skip = new Set([...riverCols(i - 1), ...riverCols(i + 1), ...((PAR_COURSE[i + 1] || {}).gaps || []), ...((PAR_COURSE[i - 1] || {}).gaps || [])]);
    if (lanes[i - 1] && lanes[i - 1].gaps) for (const c of lanes[i - 1].gaps) skip.add(c);
    if (parCh(i + 1) === 'Q' || parCh(i - 1) === 'q') for (const c of [7, 8, 9]) skip.add(c);
    if (parCh(i + 1) === 'L' || parCh(i - 1) === 'L') for (const c of [4, 5, 6, 10, 11, 12]) skip.add(c);
    const free = c => !blocked(L, c) && !skip.has(c) && !(i < 3 && Math.abs(c - MID) < 2);
    const put = (o, c) => { L.occ.add(c); o.position.set(colX(c), 0, L.top * Z); L.g.add(o); };
    if (s.ch === 's' || s.ch === 'p') {
      const nearSeine = parCh(i - 1) === 'W' || parCh(i + 1) === 'W';
      if (nearSeine) for (const c of [1, 4, 12, 15]) if (free(c)) put(Bouquiniste(), c);                                           // the booksellers' green boxes along the quays
      const n = park ? 2 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
      for (let k = 0, tries = 0; k < n && tries < 40; tries++) { const c = Math.floor(rand() * COLS); if (!free(c)) continue; put(parProp(park, rand()), c); k++; }
      if (s.kiosk) for (let tries = 0; tries < 30; tries++) { const c = Math.floor(rand() * COLS); if (free(c)) { put(Kiosk(), c); break; } }
    }
    if (s.zstart) parBanner(L, PAR_NAME[zone]);
    if (parCh(i + 1) === 'W' && !(parRow(i + 1).wk)) parPlate(L, { iena: "PONT D'IÉNA", louvre: 'PONT NEUF', cite: "PONT D'ARCOLE" }[zone] || 'PONT', colX(11) / Z + 2, 15);
  } else if (L.type === 'rail') { metroSign(L, s.street, colX(1) / Z + 21); metroSign(L, s.street, colX(15) / Z - 21); }
  else if (L.type === 'road' || L.type === 'chase') {
    if (s.street) for (const c of [3, 12]) parPlate(L, s.street, colX(c) / Z + 21, -19);
    if (L.type === 'road' && i % 2 === 0) { const c = 4 + Math.floor(rand() * 9); for (let y = -16; y <= 16; y += 6) box(L.g, 30, 3, 0.3, 0xf4f4f4, colX(c) / Z, y, 0.3, { ns: 1 }); }
  } else if (L.type === 'river') for (const y of [-1, 1]) if (parCh(i + y) !== 'W') box(L.g, HALF_U * 2 + 1640, 4, 10, 0xd8ccb0, 0, y * 20, L.top + 1, { ns: 1 }); // stone quay walls along the banks only
  const sideOK = sd => L.type === 'grass' || L.type === 'wall';
  if (park && L.type === 'grass') for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const t = PlaneTree(); t.position.set(sd * (HALF_U + 30 + 50 * k) * Z, 0, L.top * Z); L.g.add(t); }
  else if (sideOK()) { const sideMat = fmat({ map: winTex(), vertexColors: true }), roofMat = fmat({ color: 0x6a7480 }), wc = WALLS.par_city;
    const body = new THREE.Mesh(mergeBoxes([-1, 1].map(sd => ({ w: 200, d: 38, h: 46 + (i % 3) * 6, x: sd * (HALF_U + 104), y: 0, z: L.top + (46 + (i % 3) * 6) / 2, c: wc[(i + (sd > 0 ? 2 : 0)) % wc.length] }))), [sideMat, roofMat]); L.g.add(body); L.geos.push(body.geometry); }
  L.fadeMats = (L.fadeMats || []).concat(FADE.splice(0)); L.texs.push(...NYC_TEX); NYC_TEX = [];
  if (!L.fadeMats.length) L.fadeMats = null;
}
THEME.paris = {
  sky: 0xa8cce8, hemi: [0xfff8f0, 0x7a8a6a, 0.68], sun: [0xfff2dc, 0.72], grass: [0x8ac46a, 0x82bc62, 0x6aa44c, 0x629a46], dirt: [0x9a8a72, 0x7e6e58],
  road: [0x5a5a62, 0x50505a], rail: [0x7a6a5a, 0x6e604f], sleeper: 0x5a4a3a, water: ['#5a8a9a', '#4e7e8e', '#447482'], flowers: [0xd62828, 0xffffff, 0x1d3a8a, 0xffd23f],
  obstacle: k => k === 3 ? ParLamp() : k === 1 ? PlaneTree() : Tree(k % 3), car: () => { const r = rand(); return r < 0.3 ? deuxChevaux() : r < 0.5 ? ParisTaxi() : r < 0.7 ? Vespa() : r < 0.85 ? VelibBike() : Car(); },
  truck: () => rand() < 0.55 ? RatpBus() : PosteVan(), train: MetroTrain, floater: BateauMouche, floaterCount: () => 1, /* just one tour boat on each row of the Seine; you can ride them or use the bridges */ roller: () => ParisTaxi(), police: () => PoliceCar('paris'), policeMsg: 'laPoliceComing',
  maze: true, course: i => parRow(i).type, courseLen: PAR_LEN, dress: parDress, groundCols: parGround, backRow: L => ground(L, 0x8ac46a, 0x6aa44c), busy: 1.4, extraCars: i => i < 20 ? 0 : i < 90 ? 1 : 2,
  bridges: true, bridgeModel: ParBridgeSeg, bridgeColsFor: i => { const r = PAR_COURSE[i]; return !r || r.type !== 'river' ? [] : r.zone === 'iena' ? [7, 8, 9] : r.zone === 'neuf' ? [7, 8] : [6, 7]; },
  grabber: GiantPigeon, startScene: EiffelStart, trainMsg: 'metroComing', boss: SacreCoeur, bossScale: 1, shot: Boule, shotArc: true, shotKind: 'boule', exitOpen: true,
  gapCol: 0xffffff, exitCss: '#1d3a8a', exitGlow: [0x0a1440, 0x1d3a8a, 0x4a6ad8], exitBlock: [0xd8ccb0, 0xc4b88e, 0x8ac46a], back: [0x8ac46a, 0x6aa44c, 0xd8ccb0, 0xc4b88e],
  why: { car: ['TUT TUT!', 'Run over by a little Paris car'], taxi: ['TUT TUT!', 'Run over by a Paris taxi'], vespa: ['VROOM!', 'Run over by a scooter'], bike: ['DRING DRING!', 'Run over by a bike'], ratp: ['SPLAT!', 'Flattened by a Paris bus'],
    poste: ['SPLAT!', 'Run over by the La Poste van'], train: ['ATTENTION!', 'Hit by the Métro'], police: ['PIN-PON!', 'Run down by a police car'], drown: ['PLOUF!', 'You fell into the Seine'], swept: ['WHOOSH!', 'The tour boat carried you away'],
    eagle: ['GOTCHA!', 'Too slow! A Paris pigeon grabbed you'], boule: ['BONK!', 'Hit by a pétanque boule'] },
};

/* ================= Ski Mountain ================= */
// An endless run down a ski mountain. The rows run diagonally across the screen (the camera is tilted), and everything on the runs heads downhill the same way.
const SKI_JACKET = [0xe63946, 0x1d6fd8, 0xffd23f, 0x2ec4b6, 0xff6fb5, 0x7a3cff, 0xff8c1a, 0x1d1d26, 0x3ccf6e];
const pickOne = a => a[Math.floor(rand() * a.length)];
function skiRider(g, jacket, pants, x, crouch, type) { // a little rider: legs, jacket, helmet and goggles (a group, so it can move)
  const p = person(new THREE.Group(), type || 'ride'), sk = 0xf2c9a0; p.position.set(x * Z, 0, crouch * Z); g.add(p);
  for (const s of [-1, 1]) box(p, 3.2, 3.2, 8, pants, 0, s * 2.2, 5);
  box(p, 7, 8.4, 9, jacket, 1, 0, 13); box(p, 5.4, 5.4, 5, sk, 2, 0, 20); box(p, 6, 6, 3, pickOne([0xffffff, 0x1d1d26, jacket]), 2, 0, 23.4);
  box(p, 1, 5.6, 1.8, 0xff9f1c, 4.9, 0, 21, { ns: 1, m: { emissive: 0x553300 } }); return p;
}
function Skier() { // a skier tucked down the slope: two skis, two poles tucked back
  const g = new THREE.Group(), j = pickOne(SKI_JACKET);
  for (const s of [-1, 1]) { box(g, 32, 2.4, 1, pickOne([0x1d1d26, 0xe63946, 0xffffff]), 0, s * 2.6, 1); box(g, 3, 2.4, 1, 0x1d1d26, 16, s * 2.6, 2.2); }
  const sr = skiRider(g, j, pickOne([0x1d1d26, 0x2e4057, 0x5a5a5a]), -2, -1, 'ski');
  for (const s of [-1, 1]) { const p = box(sr, 20, 0.8, 0.8, 0x9aa0a8, -6, s * 5.6, 13); p.rotation.y = -0.35; }
  g.userData = { len: 34 * Z, kind: 'skier' }; return g;
}
function Snowboarder() { // a snowboarder riding sideways on the board, arms out
  const g = new THREE.Group(), j = pickOne(SKI_JACKET), rig = person(new THREE.Group(), 'board'); g.add(rig);
  box(g, 30, 9, 1.4, pickOne([0x5ad7ff, 0xff5d7a, 0xffd23f, 0x1d1d26]), 0, 0, 1); box(g, 26, 7, 0.4, 0xffffff, 0, 0, 1.9, { ns: 1 });
  for (const x of [-6, 6]) box(rig, 3.4, 3.4, 8, 0x3a3a44, x, 0, 6.5); box(rig, 14, 7, 9, j, 0, 0, 14); box(rig, 5.4, 5.4, 5, 0xf2c9a0, 0, -0.5, 21);
  box(rig, 6, 6.2, 3.4, pickOne([0x1d1d26, 0xff6fb5, 0x2ec4b6]), 0, -0.5, 24.4); box(rig, 5.6, 1, 1.8, 0xff9f1c, 0, -3.2, 22, { ns: 1, m: { emissive: 0x553300 } });
  for (const s of [-1, 1]) { const a = box(rig, 9, 2.6, 2.6, j, s * 11, 0, 16); a.rotation.y = s * -0.35; }
  g.userData = { len: 32 * Z, kind: 'boarder' }; return g;
}
function Snowmobile(patrol) { // a snowmobile: front skis, a track at the back, a rider in the saddle
  const g = new THREE.Group(), c = patrol ? 0xd62828 : pickOne([0x1d6fd8, 0xffd23f, 0x1d1d26, 0x3ccf6e, 0xff8c1a]);
  box(g, 26, 14, 6, 0x23252b, -6, 0, 3.5); for (let x = -18; x <= 6; x += 4) box(g, 1.4, 14.4, 6.4, 0x3a3d44, x, 0, 3.5, { ns: 1 });  // the track
  for (const s of [-1, 1]) { box(g, 16, 2, 1.2, 0x9aa0a8, 14, s * 6, 0.8); box(g, 2, 2, 5, 0x3a3d44, 14, s * 6, 3.5); }                 // the skis
  box(g, 22, 14, 7, c, 6, 0, 9); box(g, 12, 12, 4, c, 14, 0, 12); box(g, 2, 10, 6, 0xbfe7ff, 15, 0, 17, { ns: 1, m: { transparent: true, opacity: 0.7 } });
  box(g, 18, 10, 3, 0x1d1d26, -6, 0, 12.5); box(g, 1, 4, 2, 0xfff3b0, 20.2, 0, 10, { m: { emissive: 0xffe680 }, ns: 1 });
  skiRider(g, patrol ? 0xd62828 : pickOne(SKI_JACKET), 0x1d1d26, -4, 6);
  if (patrol) { for (const s of [-1, 1]) { box(g, 6, 0.6, 2, 0xffffff, 6, s * 7.2, 9, { ns: 1 }); box(g, 2, 0.6, 6, 0xffffff, 6, s * 7.2, 9, { ns: 1 }); } // white crosses
    box(g, 28, 12, 4, 0xff8c1a, -38, 0, 3); box(g, 28, 12, 1, 0xd62828, -38, 0, 5.4, { ns: 1 }); box(g, 10, 1, 1, 0x3a3a3a, -21, 0, 3, { ns: 1 });  // the rescue toboggan
    const red = new THREE.MeshLambertMaterial({ color: 0xff3030, emissive: 0 }), blue = new THREE.MeshLambertMaterial({ color: 0xffb020, emissive: 0 });
    box(g, 3, 3, 3, 0, 10, -3, 17, { mat: red, ns: 1 }); box(g, 3, 3, 3, 0, 10, 3, 17, { mat: blue, ns: 1 });
    g.userData = { len: 70 * Z, front: 22 * Z, back: -52 * Z, speed: 0.85, kind: 'police', flash: [red, blue] }; return g; }
  g.userData = { len: 44 * Z, kind: 'snowmobile' }; return g;
}
function BearWalk() { // a grizzly lumbering across the run
  const g = new THREE.Group(), B = 0x7a4e2c, B2 = 0x5e3a20, legs = [];
  for (const [x, ph] of [[12, 0], [-12, PI]]) for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(x * Z, s * 6 * Z, 10 * Z); l.userData.ph = ph + (s > 0 ? PI : 0); l.userData.z0 = 10 * Z; g.add(l); box(l, 6, 6, 10, B2, 0, 0, -5); box(l, 7, 7, 2, 0x3a2414, 1, 0, -9.4); legs.push(l); }
  box(g, 34, 18, 15, B, 0, 0, 16); box(g, 12, 16, 8, B2, 6, 0, 24); box(g, 12, 12, 11, B, 20, 0, 19); box(g, 6, 7, 5, 0xa8784a, 27, 0, 17); box(g, 2, 3, 2, 0x1d1d26, 30.2, 0, 18.6, { ns: 1 });
  for (const s of [-1, 1]) { box(g, 3, 3, 3, B2, 17, s * 5, 25.5); box(g, 1, 1, 1.2, 0x1d1d26, 25.7, s * 3, 21, { ns: 1 }); }
  g.userData = { len: 40 * Z, kind: 'bear', stride: legs, strideSp: 0.012, strideA: 0.5, lift: 1.2 }; return g;
}
function SnowGroomer() { // the big piste groomer: a red cab on wide tracks, a blade in front and a tiller combing the snow behind
  const g = new THREE.Group(), R = 0xd62828;
  for (const s of [-1, 1]) { box(g, 56, 10, 12, 0x23252b, 0, s * 12, 6); for (let x = -26; x <= 26; x += 6) box(g, 2, 10.4, 12.4, 0x3a3d44, x, s * 12, 6, { ns: 1 }); }
  box(g, 46, 20, 8, R, 0, 0, 15); box(g, 22, 18, 16, R, 8, 0, 27); box(g, 20, 18.4, 8, 0x2e4057, 9, 0, 29, { ns: 1 }); box(g, 0.6, 16, 7, 0xbfe7ff, 19.4, 0, 29, { ns: 1 });
  box(g, 5, 36, 14, 0xffd23f, 36, 0, 8); box(g, 5.4, 36.4, 2, 0x1d1d26, 36, 0, 2);                                                            // the blade
  box(g, 14, 32, 8, 0x5a5a5a, -36, 0, 5); for (let y = -14; y <= 14; y += 3) box(g, 1, 1.2, 0.4, 0xffffff, -45, y, 0.4, { ns: 1 });                   // the tiller
  box(g, 8, 4, 3, 0xffb020, 4, 0, 36.5, { m: { emissive: 0xaa6600 } });
  g.userData = { len: 92 * Z, kind: 'groomer' }; return g;
}
function TubeTrainSnow() { // a chain of snow tubers whooshing down the tubing lane
  const g = new THREE.Group(), n = 6;
  for (let i = 0; i < n; i++) { const x = -i * 24, tg = person(new THREE.Group(), 'tube'); tg.position.set(x * Z, 0, 0); g.add(tg);
    const t = new THREE.Mesh(new THREE.TorusGeometry(9 * Z, 3.6 * Z, 8, 16), mat(pickOne([0xe63946, 0x1d6fd8, 0xffd23f, 0x2ec4b6, 0xff6fb5]))); t.position.set(0, 0, 4 * Z); tg.add(t);
    box(tg, 7, 8, 7, pickOne(SKI_JACKET), 0, 0, 9); box(tg, 5, 5, 5, 0xf2c9a0, 1, 0, 15); box(tg, 5.6, 5.6, 2.4, pickOne(SKI_JACKET), 1, 0, 18.4);
    for (const s of [-1, 1]) { const a = box(tg, 6, 2, 2, pickOne(SKI_JACKET), -1, s * 5, 15); a.rotation.x = s * 0.8; }
    if (i) box(g, 12, 1, 1, 0x3a3a3a, x + 12, 0, 4, { ns: 1 }); }
  g.userData = { len: (n * 24 + 4) * Z, kind: 'train', front: 14 * Z, back: (-(n - 1) * 24 - 14) * Z, speed: 0.72 }; return g;
}
function TrailSign(k) { // a trail-difficulty sign on a post: green circle, blue square, black diamond
  const g = new THREE.Group(), t = k === undefined ? Math.floor(rand() * 4) : k;
  box(g, 1.6, 1.6, 26, 0x6a4a2a, 0, 0, 13); box(g, 18, 1, 12, 0xffffff, 0, -1, 26); box(g, 18.4, 0.6, 12.4, 0x1d1d26, 0, -0.6, 26, { ns: 1 });
  if (t === 0) { const c = new THREE.Mesh(new THREE.CylinderGeometry(4 * Z, 4 * Z, 0.6 * Z, 16), mat(0x2a9a4a)); c.position.set(0, -1.8 * Z, 26 * Z); g.add(c); }
  else if (t === 1) box(g, 7, 0.6, 7, 0x1d5fd8, 0, -1.8, 26, { ns: 1 });
  else for (let d = 0; d < (t === 2 ? 1 : 2); d++) { const b = box(g, 5.4, 0.6, 5.4, 0x1d1d26, (t === 2 ? 0 : -3.6 + d * 7.2), -1.8, 26, { ns: 1 }); b.rotation.y = PI / 4; }
  return g;
}
function BoundaryPole() { // a red-and-black bamboo boundary pole with an orange flag
  const g = new THREE.Group(); for (let z = 0; z < 30; z += 6) box(g, 1.8, 1.8, 6, (z / 6) % 2 ? 0x1d1d26 : 0xff7a1a, 0, 0, z + 3); box(g, 8, 0.6, 5, 0xff8c1a, 4, 0, 27, { m: { emissive: 0x552000 } }); return g;
}
function SnowFence() { // an orange plastic safety fence
  const g = new THREE.Group(); for (const x of [-16, 0, 16]) box(g, 1.6, 1.6, 16, 0x6a6a6a, x, 0, 8); box(g, 34, 0.6, 10, 0xff7a1a, 0, 0, 9, { m: { emissive: 0x331000 } }); for (let x = -14; x <= 14; x += 4) box(g, 1.4, 0.8, 8, 0xd85a10, x, 0, 9, { ns: 1 }); return g;
}
function Moguls() { // a few snowy bumps
  const g = new THREE.Group(); for (const [x, y, s] of [[-8, -4, 9], [6, 5, 8], [10, -6, 6]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(s * Z, 10, 6), mat(0xf4f8fc)); m.scale.z = 0.45; m.position.set(x * Z, y * Z, 0); g.add(m); } return g;
}
function SkiThing(k) { const r = rand(); return k === 3 ? (r < 0.6 ? TrailSign() : SnowFence()) : k === 2 ? (r < 0.6 ? SnowRock() : SnowFence()) : SnowTree(k); }
const SKI_X0 = HALF_U + 30, SKI_X1 = HALF_U + 330, SKI_TOP = 220, SKI_TH = Math.atan(SKI_TOP / (SKI_X1 - SKI_X0)); // the uphill (left) side: the mountain rises from the tree line to a crest
const skiSlope = xu => xu >= -SKI_X0 ? 0 : Math.min(SKI_TOP, (-xu - SKI_X0) * SKI_TOP / (SKI_X1 - SKI_X0));                 // ground height at x, in units
function skiRide(o, L, xu, hl) { // something coming down the mountain on the left: it follows the slope, nose down, and is only seen between the crest and the trees on the right
  const h = Math.max(hl * 0.85, 4), zf = skiSlope(xu + h), zb = skiSlope(xu - h); o.position.z = (L.top + (zf + zb) / 2) * Z; o.rotation.y = Math.atan2(zb - zf, 2 * h); // rests on its front and back ends, so it levels out smoothly at the bottom
  return xu - hl > -SKI_X1 && xu + hl < HALF_U + 95; }
let CORD = null;
function corduroyMat() { if (CORD) return CORD; const c = document.createElement('canvas'); c.width = 64; c.height = 4; const k = c.getContext('2d'); k.fillStyle = '#d6e4f0'; k.fillRect(0, 0, 64, 4);
  k.fillStyle = '#f4f8fc'; for (let x = 0; x < 64; x += 8) k.fillRect(x, 0, 4, 4); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(260, 1); CORD = new THREE.MeshLambertMaterial({ map: t }); return CORD; }
const LIFT_X = 6 * U + 4, LIFT_C = 14;                                                           // the chairlift runs up the mountain high over column 14, out of reach
function SkiStart() { // behind the start: the lodge, and the bottom station of the chairlift with its chairs heading up the mountain
  const g = new THREE.Group(), Wd = 0x7a4e2c, Wd2 = 0x5e3a20;
  const lodge = new THREE.Group(); lodge.position.set(-120 * Z, -36 * Z, 0); g.add(lodge);                          // an A-frame lodge with a snowy roof
  box(lodge, 120, 60, 40, Wd, 0, 0, 20); for (const s of [-1, 1]) { const r = box(lodge, 128, 46, 4, 0xffffff, 0, s * 16, 52); r.rotation.x = s * 0.75; const r2 = box(lodge, 128, 44, 3, Wd2, 0, s * 15.5, 50.5); r2.rotation.x = s * 0.75; }
  for (const x of [-40, -14, 14, 40]) box(lodge, 14, 1, 16, 0xffd890, x, -30.6, 22, { m: { emissive: 0x6a4a10 } }); box(lodge, 20, 1, 26, 0x3a2414, 0, -30.6, 13);
  const sg = signPlane(lodge, 'SKI LODGE', 50, 8, 0x3a2414, 0xffffff, 0, -31, 38); box(lodge, 6, 6, 70, 0x8a8a8a, 44, 10, 55); box(lodge, 8, 8, 4, 0x6a6a6a, 44, 10, 92);
  const st = new THREE.Group(); st.position.set(LIFT_X * Z, -10 * Z, 0); g.add(st);                                // the bottom station: a shed, the bullwheel and the first tower
  box(st, 70, 60, 36, 0xd9dde2, 0, 0, 18); box(st, 76, 66, 4, 0x2e4057, 0, 0, 38); const s2 = signPlane(st, 'SUMMIT EXPRESS', 50, 7, 0x2e4057, 0xffffff, 0, -30.6, 26);
  const bw = new THREE.Mesh(new THREE.TorusGeometry(26 * Z, 2 * Z, 6, 24), mat(0x5a5a5a)); bw.position.set(0, 0, 52 * Z); st.add(bw); box(st, 6, 6, 14, 0x5a5a5a, 0, 0, 44);
  const chairs = [], N = 16, SP = 2.2 * LW, H = 64 * Z;
  for (let k = 0; k < N; k++) { const c = new THREE.Group(); g.add(c); box(c, 1.4, 1.4, 22, 0x3a3a3a, 0, 0, -11); box(c, 18, 10, 2, 0x2e4057, 0, 0, -22); box(c, 18, 2, 10, 0x2e4057, 0, 5, -17); box(c, 20, 1.2, 1.2, 0x3a3a3a, 0, -5, -15);
    if (k % 3) for (const x of [-4.5, 4.5]) { box(c, 5, 6, 7, pickOne(SKI_JACKET), x, 1, -16); box(c, 4, 4, 4, 0xf2c9a0, x, 1, -10); box(c, 4.6, 4.6, 2, pickOne(SKI_JACKET), x, 1, -7.4); for (const s of [-1, 1]) box(c, 1.2, 12, 1, 0x9aa0a8, x + s * 0.8, -6, -24); }
    chairs.push(c); }
  const cable = box(g, 1, 1, 1, 0x3a3a3a, LIFT_X, 0, 64);
  g.userData.update = () => { // the chairs keep heading up the mountain, wherever you are on it
    const t = performance.now() * 0.06 * Z, cy = camT.y - g.position.y, base = -10 * Z, len = N * SP;
    chairs.forEach((c, k) => { let y = base + ((t + k * SP) % len); const m = Math.max(0, Math.floor((cy - 6 * LW - y) / len) + 1); y += m * len; c.position.set(LIFT_X * Z, y, H); c.rotation.x = Math.sin(t * 0.02 + k) * 0.05; });
    cable.position.set(LIFT_X * Z, (base + cy + 14 * LW) / 2, H); cable.scale.set(1, (cy + 14 * LW - base) / Z, 1); bw.rotation.z = t * 0.03; };
  return g;
}
function skiTower(i) { // every fourth meadow of snow carries a chairlift tower
  return i % 4 === 0 && i > 0 ? { n: 1 + Math.floor(rand() * 3), build: L => { L.occ.add(LIFT_C); box(L.g, 7, 7, 4, 0x5a6068, LIFT_X, 0, L.top + 2); box(L.g, 5, 5, 66, 0x7a8088, LIFT_X, 0, L.top + 33); box(L.g, 24, 4, 3, 0x7a8088, LIFT_X, 0, L.top + 66); for (const s of [-1, 1]) box(L.g, 3, 3, 4, 0x3a3a3a, LIFT_X + s * 10, 0, L.top + 63.5, { ns: 1 });  } } : null;
}
function skiDecor(L) { // lift towers, boundary poles at the edges, mountains rising beyond the right side, and the occasional big sign
  const i = L.i; L.geos = L.geos || []; L.texs = L.texs || [];
  if (L.type === 'grass' || L.type === 'road') for (const sx of [-1, 1]) { const p = BoundaryPole(); p.position.set(sx * (HALF_U + 8) * Z, (i % 2 ? 10 : -10) * Z, L.top * Z); L.g.add(p); }
  if (L.type === 'grass' && i > 3 && i % 7 === 3) { for (const sx of [-1, 1]) { const x = sx * (HALF_U + 26); box(L.g, 1.6, 1.6, 24, 0x1d1d26, x, 0, L.top + 12, { ns: 1 }); const s = signPlane(L.g, 'SKI AREA BOUNDARY', 34, 9, 0xff7a1a, 0x1d1d26, x, -1, L.top + 28); L.texs.push(s.material.map, s.material); L.geos.push(s.geometry); } }
  if (L.type === 'road' && i % 4 === 1) { const x = colX(2) / Z + 21; for (const dx of [-12, 12]) box(L.g, 1.6, 1.6, 30, 0x1d1d26, x + dx, -19, L.top + 15, { ns: 1 }); const s = signPlane(L.g, rand() < 0.5 ? 'SLOW ZONE' : 'MERGE', 30, 7, 0xffd23f, 0x1d1d26, x, -19.6, L.top + 28); L.texs.push(s.material.map, s.material); L.geos.push(s.geometry); }
  if (L.type === 'road') { const m = new THREE.Mesh(new THREE.PlaneGeometry((HALF_U * 2 + 1640) * Z, (U - 4) * Z), corduroyMat()); m.position.z = (L.top + 0.12) * Z; m.receiveShadow = true; L.g.add(m); L.geos.push(m.geometry); } // the groomer's corduroy
  { // a thick pine forest on both sides of the slope, with gaps where the runs come through; the mountains rise far beyond it, past where anything travels
    const list = [], tree = (x, y, s) => { const e = L.top + skiSlope(x) - 1; list.push({ w: 4 * s, d: 4 * s, h: 8 * s, x, y, z: e + 4 * s, c: 0x5a3a22 });
      for (const [w, z, h] of [[22, 11, 9], [16, 19, 8], [10, 26, 8], [4, 32, 5]]) { list.push({ w: w * s, d: w * s, h: h * s, x, y, z: e + z * s, c: 0x2e6a3e }); if (w > 4) list.push({ w: w * s * 0.86, d: w * s * 0.86, h: 1.6 * s, x, y, z: e + (z + h / 2 + 0.6) * s, c: 0xf4f8fc }); } };
    const lane = L.type !== 'grass';
    for (const sd of [-1, 1]) for (let x = HALF_U + 24, k = 0; x < (sd < 0 ? HALF_U + 250 : HALF_U + 105); x += (lane ? 30 : 19) + (sd < 0 && x > HALF_U + 120 ? 14 : 0), k++) { const jx = ((i * 7 + k * 13) % 9) - 4; // on the left the trees climb partway up the mountain
      if (lane) { for (const y of [-21, 21]) tree(sd * (x + jx), y, 0.55 + ((k + i) % 3) * 0.05); }                                    // trees line the run: it looks like a trail cut through the forest
      else tree(sd * (x + jx), k % 2 ? 10 : -10, 1 + ((k * 5 + i) % 4) * 0.12); }
    const geo = mergeBoxes(list), vc = new THREE.MeshLambertMaterial({ vertexColors: true }); const f = new THREE.Mesh(geo, [vc, vc]); f.castShadow = !!save.fancy; L.g.add(f); L.geos.push(geo);
    { const snowM = new THREE.MeshLambertMaterial({ color: 0xf2f6fa }), rockM = new THREE.MeshLambertMaterial({ color: 0x6e7884, flatShading: true });   // the left mountainside, rising from the trees to the crest (runs come down it)
      const len = Math.hypot(SKI_X1 - SKI_X0, SKI_TOP), sl = new THREE.Mesh(new THREE.BoxGeometry(len * Z, 42 * Z, 6 * Z), snowM); sl.rotation.y = SKI_TH; sl.position.set(-(SKI_X0 + SKI_X1) / 2 * Z, 0, (L.top + SKI_TOP / 2 - 3 / Math.cos(SKI_TH)) * Z); L.g.add(sl);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(480 * Z, 42 * Z, SKI_TOP * Z), snowM); pl.position.set(-(SKI_X1 + 240) * Z, 0, (L.top + SKI_TOP / 2 - 0.5) * Z); L.g.add(pl); L.geos.push(sl.geometry, pl.geometry);
      if (L.type === 'grass') for (let k = 0; k < 3; k++) { const xu = SKI_X0 + 150 + ((i * 53 + k * 71) % 140), r = new THREE.Mesh(new THREE.ConeGeometry((8 + k * 3) * Z, (10 + k * 4) * Z, 5), rockM);
        r.rotation.set(PI / 2, k, 0); r.position.set(-xu * Z, ((k - 1) * 12) * Z, (L.top + skiSlope(-xu) + 2) * Z); L.g.add(r); L.geos.push(r.geometry); } }
    if (i % 2 === 0) for (const sd of [-1, 1]) { // snow-covered mountains rising behind the trees on both sides, with grey rock peeking through; skiers and tubers disappear into the trees before they could reach them
      const R = 110 + (i * 41 % 60), h = (sd < 0 ? 300 : 260) + (i * 37 % 140), x = sd < 0 ? -(SKI_X1 + 40 + R) : HALF_U + 100 + R, y = ((i * 29) % 50) - 25, base = sd < 0 ? SKI_TOP : 0;
      const snow = new THREE.MeshLambertMaterial({ color: 0xf4f8fc, flatShading: true }), rockM = new THREE.MeshLambertMaterial({ color: 0x6e7884, flatShading: true });
      const peak = (px, py, r, hh, seed) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r * Z, hh * Z, 7), snow); m.rotation.x = PI / 2; m.rotation.y = seed; m.position.set(px * Z, py * Z, (L.top + base + hh / 2 - 4) * Z); L.g.add(m); L.geos.push(m.geometry);
        for (let k = 0; k < 6; k++) { const a = seed * 1.7 + k * 1.05, zf = 0.15 + ((k * 37 + seed * 11) % 60) / 100, zz = hh * zf, rr = r * (1 - zf), s2 = r * (0.1 + (k % 3) * 0.04);   // rocky patches showing through the snow
          const rk = new THREE.Mesh(new THREE.ConeGeometry(s2 * Z, s2 * 2.2 * Z, 4), rockM); rk.rotation.set(PI / 2 - 0.5 * Math.cos(a), a, 0.5 * Math.sin(a)); rk.position.set((px + Math.cos(a) * rr * 0.93) * Z, (py + Math.sin(a) * rr * 0.93) * Z, (L.top + base + zz - 4) * Z); L.g.add(rk); L.geos.push(rk.geometry); }
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(r * 0.16 * Z, hh * 0.5 * Z, 4), rockM); ridge.rotation.set(PI / 2 - 0.35, 0, -0.35 * sd); ridge.position.set((px - sd * r * 0.3) * Z, (py - r * 0.35) * Z, (L.top + base + hh * 0.42) * Z); L.g.add(ridge); L.geos.push(ridge.geometry); };
      peak(x, y, R, h, i); peak(x - sd * R * 0.15, y + 60, R * 0.6, h * 0.6, i + 3); } }
  if (L.type === 'grass' && rand() < 0.35) { const mg = Moguls(); let c = Math.floor(rand() * COLS); if (!blocked(L, c)) { mg.position.set(colX(c), 0, L.top * Z); L.g.add(mg); } }
}
THEME.skimountain = {
  sky: 0x9fd4f4, hemi: [0xffffff, 0xb8cde0, 0.74], sun: [0xfff8ee, 0.7], grass: [0xf6f9fc, 0xeef4f9, 0xdbe6ef, 0xd2dfea], dirt: [0xc9d8e6, 0xa9bccd],
  road: [0xe6eef6, 0xdde7f0], rail: [0xd0e2f0, 0xc4d8e8], sleeper: 0x5a4a40, water: ['#7fcbe6', '#5fb3d6', '#4a9cc4'], flowers: [0xffffff, 0xeef4fa, 0xffffff, 0xdde8f2], bank: 0xffffff,
  obstacle: k => SkiThing(k), car: () => { const r = rand(); return r < 0.38 ? Skier() : r < 0.7 ? Snowboarder() : r < 0.86 ? Snowmobile() : BearWalk(); },
  truck: () => rand() < 0.6 ? SnowGroomer() : SnowPlow(), train: TubeTrainSnow, floater: IceChunk, police: () => Snowmobile(true), policeMsg: 'patrolComing', noRiver: true, // no rivers on the mountain
  noLines: true, railStyle: 'tubing', startScene: SkiStart, decor: skiDecor, landmark: skiTower, particles: 'snow', trainMsg: 'tubersComing', camRoll: 30, oneWay: 1, policeRate: 0.4, trainEdge: HALF_U + 340, roadWrap: HALF_U + 340, forest: true,
  why: { car: ['WIPEOUT!', 'A skier ran you over'], skier: ['WIPEOUT!', 'A skier ran you over'], boarder: ['WIPEOUT!', 'A snowboarder ran you over'], snowmobile: ['VROOM!', 'Run over by a snowmobile'], bear: ['ROAR!', 'Flattened by a bear'],
    groomer: ['CRUNCH!', 'Groomed by the piste groomer'], truck: ['SPLAT!', 'Plowed by a snow plow'], train: ['WHEEE!', 'The snow tubers bowled you over'], police: ['WHOOP WHOOP!', 'Run down by the ski patrol'],
    drown: ['SPLASH!', 'You fell into the icy creek'], swept: ['WHOOSH!', 'The ice floe carried you away'] },
};

/* ================= London ================= */
// A walk from Buckingham Palace along The Mall, through Admiralty Arch to Trafalgar Square, down Whitehall past Horse Guards,
// Downing Street and the Cenotaph to Big Ben, over Westminster Bridge to the London Eye, along the South Bank to Tower Bridge and the Tower of London.
// London is a fixed route, like New York: from Buckingham Palace up The Mall, through Trafalgar Square, down Whitehall to Big Ben,
// over Westminster Bridge, east along the South Bank, and over Tower Bridge to the EXIT at the Tower of London.
// s pavement · p park · R road · D The Mall · B a block of buildings · U a railway with its station · W water (St James's Park lake, then the Thames)
// P a road where police cars race through · landmarks: V Westminster Abbey · A Admiralty Arch · F Trafalgar fountains · N Nelson's Column · H Horse Guards · G Downing Street · C Cenotaph · M Big Ben & Parliament
//            E London Eye · T Tate Modern · O Shakespeare's Globe · K Borough Market · X The Shard · Y City Hall
const LDN_ZONES = [
  ['start', 'ss', []],
  ['park', 'DpsspWpsDppsRpspDpsBsDpsA', ['THE MALL', 'THE MALL', 'HORSE GUARDS RD', 'THE MALL', 'THE MALL']],
  ['traf', 'sRsFNsRsBsPsR', ['COCKSPUR ST', 'NORTHUMBERLAND AV', 'STRAND', 'WHITEHALL']],
  ['white', 'sBsHsRsBsRRsBsGsRsCsBsPsBsRR', ['HORSE GUARDS AV', 'WHITEHALL', 'WHITEHALL', 'KING CHARLES ST', 'PARLIAMENT ST', 'BRIDGE ST', 'PARLIAMENT ST']],
  ['west', 'sRsVsUsMWWW', ['GREAT GEORGE ST', 'WESTMINSTER']],
  ['south', 'EsRsBsUsRRsBsPsBsRsBsRR', ['BELVEDERE RD', 'WATERLOO', 'STAMFORD ST', 'STAMFORD ST', 'THE CUT', 'UPPER GROUND', 'BLACKFRIARS RD', 'BLACKFRIARS RD']],
  ['bank', 'sTsRsBsOsRRsBsPsBsRRsBsR', ['HOPTON ST', 'SUMNER ST', 'SUMNER ST', 'PARK ST', 'SOUTHWARK BRIDGE RD', 'SOUTHWARK BRIDGE RD', 'SOUTHWARK ST']],
  ['borough', 'sKsRRsUsBsRsBsXsRRsBsPsBsRR', ['BOROUGH HIGH ST', 'BOROUGH HIGH ST', 'LONDON BRIDGE', 'ST THOMAS ST', 'TOOLEY ST', 'TOOLEY ST', 'DUKE ST HILL', 'TOOLEY ST', 'TOOLEY ST']],
  ['potters', 'sYsRRsBsPsRRssWWWWW', ['QUEEN ELIZABETH ST', 'QUEEN ELIZABETH ST', 'TOOLEY ST', 'TOWER BRIDGE RD', 'TOWER BRIDGE RD']],
  ['tower', 'sRRsBsRs', ['TOWER BRIDGE APPROACH', 'TOWER BRIDGE APPROACH', 'TOWER HILL']],
];
const LDN_NAME = { park: "ST JAMES'S PARK", traf: 'TRAFALGAR SQUARE', white: 'WHITEHALL', west: 'WESTMINSTER', south: 'SOUTH BANK', bank: 'BANKSIDE', borough: 'BOROUGH', potters: 'TOWER BRIDGE', tower: 'TOWER OF LONDON' };
const LDN_COURSE = (() => {
  const rows = [], T = { s: 'grass', p: 'grass', R: 'road', D: 'road', B: 'wall', U: 'rail', W: 'river', P: 'chase' };
  for (const [zone, str, streets] of LDN_ZONES) { let rk = 0, firstW = true; [...str].forEach((ch, k) => {
    const r = { ch, zone, type: T[ch] || 'grass', zstart: k === 0 && !!LDN_NAME[zone] };
    if ('RDUP'.includes(ch)) r.street = streets[rk++] || '';
    if (ch === 'W') { r.wk = zone === 'park' ? -1 : firstW ? 0 : (rows[rows.length - 1].wk + 1); firstW = false; r.tower = zone === 'potters'; }
    rows.push(r); }); }
  const rg = mulberry(seedOf(20251, 7));
  rows.forEach((r, i) => { // each block's cross streets: 3 or 4, 1 or 2 tiles wide, never at the very edges
    if (r.type !== 'wall') return; const n = 3 + (rg() < 0.5 ? 1 : 0), seg = (COLS - 2) / n, g = [];
    for (let k = 0; k < n; k++) { const c = 1 + Math.floor(k * seg + 1 + rg() * (seg - 2.5)); g.push(c); if (rg() < 0.55 && c + 1 < COLS - 1) g.push(c + 1); }
    r.gaps = g; });
  const zs = {}; rows.forEach((r, i) => { if (r.ch !== 's' && r.ch !== 'p') return; zs[r.zone] = (zs[r.zone] || 0) + 1; // a few phone boxes and post boxes, not a forest of them
    if (zs[r.zone] === 2 && ['traf', 'white', 'south', 'borough'].includes(r.zone)) r.phone = true;
    if (zs[r.zone] === 4 && ['white', 'bank', 'borough'].includes(r.zone)) r.post = true; });
  return rows;
})();
const LDN_LEN = LDN_COURSE.length;
const ldnRow = i => LDN_COURSE[clamp(i, 0, LDN_LEN - 1)];
const ldnCh = i => (i < 0 || i >= LDN_LEN) ? '' : ldnRow(i).ch;
function lmat(L, c, o) { const m = new THREE.MeshLambertMaterial(Object.assign({ color: c, transparent: true }, o)); (L.fadeMats = L.fadeMats || []).push(m); return m; }
function lbox(L, p, w, d, h, c, x, y, z, o) { return box(p, w, d, h, 0, x, y, z, { mat: lmat(L, c, o) }); }
function ldnSign(L, text, x, y = -14) { // a London street sign: black letters on white with a red border, on a post
  box(L.g, 1.4, 1.4, 16, 0x1d1d26, x, y, L.top + 8);
  box(L.g, text.length * 2.2 + 8, 0.6, 7.6, 0xd62828, x, y - 0.6, L.top + 18, { ns: 1 });
  const s = signPlane(L.g, text, text.length * 2.2 + 6, 6, 0xffffff, 0x1d1d26, x, y - 1.1, L.top + 18); (L.texs = L.texs || []).push(s.material.map, s.material); (L.geos = L.geos || []).push(s.geometry);
}
function ukFlag(p, x, y, z, w = 18, h = 10) { // a little Union flag
  box(p, w, 0.6, h, 0x1a3a8a, x, y, z, { ns: 1 });
  for (const r of [0.5, -0.5]) { const d = box(p, w * 1.12, 0.7, 1.6, 0xffffff, x, y - 0.1, z, { ns: 1 }); d.rotation.y = r; const e = box(p, w * 1.12, 0.8, 0.6, 0xc8102e, x, y - 0.2, z, { ns: 1 }); e.rotation.y = r; }
  box(p, w, 0.8, 3, 0xffffff, x, y - 0.3, z, { ns: 1 }); box(p, 3.4, 0.8, h, 0xffffff, x, y - 0.3, z, { ns: 1 });
  box(p, w, 0.9, 1.8, 0xc8102e, x, y - 0.4, z, { ns: 1 }); box(p, 2, 0.9, h, 0xc8102e, x, y - 0.4, z, { ns: 1 });
}
function guardFig(p, x, y, z, s = 1) { // a tiny Royal Guard standing to attention
  const g = new THREE.Group(); g.position.set(x * Z, y * Z, z * Z); g.scale.setScalar(s); p.add(g);
  for (const k of [-1, 1]) box(g, 2, 2, 6, 0x1d1d26, k * 1.3, 0, 3); box(g, 5, 3.4, 6, 0xc8102e, 0, 0, 9); box(g, 5.2, 3.6, 0.8, 0xffffff, 0, 0, 7.4, { ns: 1 });
  box(g, 3.4, 3, 3, 0xf2c9a0, 0, 0, 13.4); box(g, 4, 3.6, 7, 0x14141a, 0, 0, 18.4); box(g, 1, 1, 10, 0x5a3a22, 3.2, 0.6, 11);
  return g;
}
/* ---- traffic ---- */
function BlackCab() {
  const g = new THREE.Group(), K = 0x16161c;
  box(g, 34, 18, 7, K, 0, 0, 7); box(g, 22, 16, 9, K, -2, 0, 15); box(g, 22.4, 16.4, 4, 0x2e4057, -2, 0, 15.6, { ns: 1 }); box(g, 0.6, 14, 4, 0xbfe7ff, 9.2, 0, 15.4, { ns: 1 });
  box(g, 6, 3, 2, 0xffc233, -2, 0, 20.4, { m: { emissive: 0x806010 } }); box(g, 4, 14, 2.4, 0x8a8a8a, 16.4, 0, 6, { ns: 1 });
  for (const k of [-1, 1]) box(g, 1, 3, 2, 0xfff3b0, 17, k * 6, 8.6, { m: { emissive: 0xfff0a0 }, ns: 1 });
  wheels(g, [11, -11], [-8.6, 8.6], 4.5);
  g.userData.len = 36 * Z; g.userData.kind = 'cab'; return g;
}
function MailVan() {
  const g = new THREE.Group(), R = 0xd62828;
  box(g, 36, 18, 18, R, -2, 0, 12); box(g, 10, 18, 10, R, 19, 0, 8); box(g, 0.6, 15, 6, 0xbfe7ff, 24.2, 0, 11, { ns: 1 });
  box(g, 6, 18.4, 5, 0xffc233, -6, 0, 14, { ns: 1 }); const s = signPlane(g, 'ROYAL MAIL', 20, 4, 0xd62828, 0xffc233, -4, -9.4, 18); s.rotation.y = 0;
  wheels(g, [16, -14], [-8.6, 8.6], 4.5);
  g.userData.len = 46 * Z; g.userData.kind = 'mail'; return g;
}
function DoubleDecker() { // a red double-decker bus
  const g = new THREE.Group(), R = 0xd62828;
  box(g, 70, 22, 16, R, 0, 0, 12); box(g, 70, 22, 16, R, 0, 0, 29); box(g, 70.4, 22.4, 1.6, 0xf3e6c8, 0, 0, 20.4, { ns: 1 });
  for (const z of [14, 31]) box(g, 62, 22.6, 6, 0x2e4057, -1, 0, z, { ns: 1 });
  box(g, 1, 18, 8, 0xbfe7ff, 35.3, 0, 30, { ns: 1 }); box(g, 1, 18, 7, 0xbfe7ff, 35.3, 0, 14, { ns: 1 });
  box(g, 1.4, 14, 3, 0x1d1d26, 35.6, 0, 36, { ns: 1 }); const n = signPlane(g, '24', 4, 2.6, 0x1d1d26, 0xffc233, 36.4, 0, 36); n.rotation.z = -PI / 2;
  for (const k of [-1, 1]) box(g, 1, 3, 2, 0xfff3b0, 35.6, k * 8, 8, { m: { emissive: 0xfff0a0 }, ns: 1 });
  box(g, 71, 23, 1.6, 0xb01818, 0, 0, 37.6);
  wheels(g, [24, -22], [-10.6, 10.6], 5);
  g.userData.len = 72 * Z; g.userData.kind = 'bus'; return g;
}
function GuardsMarch() { // the Royal Guards marching down The Mall
  const g = new THREE.Group(), legs = [], n = 5;
  for (let i = 0; i < n; i++) { const p = new THREE.Group(); p.position.x = (14 - i * 14) * Z; g.add(p);
    for (const k of [-1, 1]) { const l = new THREE.Group(); l.position.set(0, k * 1.6 * Z, 8 * Z); l.userData.ph = (k > 0 ? PI : 0); l.userData.z0 = 8 * Z; p.add(l); box(l, 2.4, 2.4, 8, 0x1d1d26, 0, 0, -4); box(l, 3.4, 2.6, 1.4, 0x0d0d12, 0.6, 0, -7.4); legs.push(l); }
    box(p, 5, 6, 8, 0xc8102e, 0, 0, 12); box(p, 5.2, 6.2, 1, 0xffffff, 0, 0, 9.4, { ns: 1 }); for (const z of [11, 13, 15]) box(p, 0.6, 1, 0.6, 0xffd23f, 2.6, 0, z, { ns: 1 });
    box(p, 4, 4, 4, 0xf2c9a0, 0, 0, 18); box(p, 5, 5, 9, 0x14141a, 0, 0, 24.4); const r = box(p, 1, 1, 13, 0x5a3a22, 1, 3.8, 15); r.rotation.x = 0.15; }
  g.userData = { len: (n * 14 + 6) * Z, kind: 'guards', stride: legs, strideSp: 0.018, strideA: 0.5, lift: 1.5 };
  return g;
}
function TubeTrain() { // a London Underground train
  const t = new THREE.Group(), n = 5;
  for (let i = 0; i < n; i++) { const x = -i * 46;
    box(t, 44, 22, 18, 0xf0f0f0, x, 0, 13); box(t, 44.4, 22.4, 3, 0x1a3a8a, x, 0, 5.5); box(t, 44.4, 22.4, 1.4, 0xc8102e, x, 0, 21.6);
    for (const dx of [-12, 12]) box(t, 6, 22.6, 12, 0xc8102e, x + dx, 0, 13, { ns: 1 }); for (const dx of [-17, 0, 17]) box(t, 7, 22.8, 5, 0x2e4057, x + dx, 0, 16, { ns: 1 });
    box(t, 40, 18, 3, 0xd8d8d8, x, 0, 23.2); }
  box(t, 4, 22, 16, 0xc8102e, 23, 0, 13); for (const k of [-1, 1]) box(t, 1, 3, 2, 0xfff3b0, 25.2, k * 7, 9, { m: { emissive: 0xfff0a0 }, ns: 1 }); box(t, 1, 14, 5, 0x2e4057, 25.2, 0, 17, { ns: 1 });
  t.userData = { front: 26 * Z, back: (-(n - 1) * 46 - 23) * Z, speed: 1.15 }; return t;
}
function Riverboat() { // a Thames tour boat (or a rowing boat on the park lake)
  const p = new THREE.Group();
  if (ldnRow(W.curLane).wk === -1) { box(p, 24, 11, 4, 0x8a5a2a, 0, 0, 1.5, { rs: 1 }); box(p, 20, 8, 1, 0xb5793a, 0, 0, 3.6, { ns: 1, rs: 1 }); for (const k of [-1, 1]) box(p, 2, 9, 1.6, 0x6b4422, k * 5, 0, 4.4, { ns: 1 }); p.userData.phase = rand() * 6; return p; }
  box(p, 40, 14, 5, 0xffffff, 0, 0, 1.5, { rs: 1 }); box(p, 40.4, 14.4, 1.4, 0x1a3a8a, 0, 0, 3.4, { ns: 1, rs: 1 }); box(p, 30, 12, 1.6, 0xc8c8c8, -2, 0, 4.8, { ns: 1, rs: 1 });
  box(p, 4, 8, 4, 0x2e4057, 14, 0, 7.6); for (const x of [-12, -4, 4]) box(p, 1, 1, 4, 0xd8d8d8, x, -5.5, 7.6, { ns: 1 }); // low enough to pass under the bridges
  p.userData.phase = rand() * 6; return p;
}
function DoubleDeckerBuddy() { // a little red London double-decker bus: two decks of windows, a route board and a back platform
  const r = rigged(), g = r.userData.rig, R = 0xc8102e, Gl = 0x2e4057;
  box(g, 13, 22, 9, R, 0, 0, 7.5); box(g, 13, 22, 9, R, 0, 0, 17); box(g, 13.4, 22.4, 1, 0xf2e8d0, 0, 0, 12.3); box(g, 12.4, 21.4, 1.2, R, 0, 0, 22.1); // the two decks, the cream band, the roof
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) for (const z of [9, 18]) box(g, 0.5, 4, 3.6, Gl, k * 6.6, -7.5 + i * 5, z, { ns: 1 });           // side windows, both decks
  box(g, 11, 0.5, 4, 0xbfe7ff, 0, 11.1, 18, { ns: 1 }); box(g, 11, 0.5, 3.6, 0xbfe7ff, 0, 11.1, 9.2, { ns: 1 });                                       // the front windscreens
  const rb = signPlane(g, '24 VICTORIA', 9, 1.8, 0x1d1d26, 0xffd23f, 0, 11.3, 14.4);                                                                 // the route board
  for (const k of [-1, 1]) box(g, 2.4, 0.5, 1.8, 0xfff3b0, k * 4.4, 11.2, 5, { m: { emissive: 0xffe680 }, ns: 1 });
  box(g, 10, 0.6, 1.6, 0x2a2a2a, 0, 11.3, 3.2, { ns: 1 });
  for (const x of [-6.6, 6.6]) for (const y of [-7, 7]) { box(g, 2.4, 5.4, 5.4, 0x23252b, x, y, 2.9); box(g, 2.6, 2.4, 2.4, 0xc7ccd4, x, y, 2.9, { ns: 1 }); }
  const ps = box(g, 3, 3, 3, 0xf2c9a0, -3, 2, 24.6); r.userData.busHead = ps; ps.visible = false;                                                    // a passenger who pops up through the roof hatch
  return A(r, [0, 0, 22.7, 12, 21], [11.2, 18, 11], [0, 11, 13, 22], [0, 10, 13, 22, 18], [-11, 14, 12, 1]);
}
function PhoneBoxBuddy() { // a red telephone box on little feet: domed roof, glowing TELEPHONE signs, a grid of window panes
  const r = rigged(), g = r.userData.rig, R = 0xc8102e, R2 = 0xa80d26;
  leg(r, -3, 0, 2.5, 0x1d1d26, 0x1d1d26, 3, 4); leg(r, 3, 0, 2.5, 0x1d1d26, 0x1d1d26, 3, 4);
  box(g, 13, 13, 2, R2, 0, 0, 4); box(g, 12, 12, 26, R, 0, 0, 18); for (const x of [-1, 1]) for (const y of [-1, 1]) box(g, 1.4, 1.4, 27, R2, x * 6, y * 6, 18.5);
  for (const [nx, ny] of [[0, 1], [1, 0], [-1, 0]]) for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {                                          // window panes on three sides
    const off = -3.4 + i * 3.4, z = 9 + j * 2.8; box(g, nx ? 0.5 : 2.6, ny ? 0.5 : 2.6, 2.2, 0xd8eef8, nx * 6.05 + (ny ? off : 0), ny * 6.05 + (nx ? off : 0), z, { ns: 1 }); }
  box(g, 12.8, 12.8, 3.4, R2, 0, 0, 32.4);
  const sm = new THREE.MeshLambertMaterial({ color: 0xfafafa, emissive: 0x333333 }); r.userData.boxLight = [sm];
  for (const [rx, x, y] of [[0, 0, 6.5], [PI, 0, -6.5]]) { const s = signPlane(g, 'TELEPHONE', 9, 1.8, 0xfafafa, 0x1d1d26, x, y, 32.4); s.rotation.y = rx; r.userData.boxLight.push(s.material); }
  box(g, 13.6, 13.6, 1.4, R, 0, 0, 34.8); box(g, 11, 11, 1.4, R, 0, 0, 36.2); box(g, 7, 7, 1.4, R, 0, 0, 37.6);                                      // the stepped dome
  box(g, 2.2, 0.4, 1.6, 0xd4a017, 0, 6.9, 35.2, { ns: 1, m: { emissive: 0x4a3a00 } });                                                              // the little gold crown
  frontEyes(g, 2.4, 6.4, 25.5, 0.85);
  return A(r, [0, 0, 38.3, 12, 12], [6.3, 25.5, 12], [0, 31, 12, 12], [0, 17, 12, 12, 24], [-6, 18, 12]);
}
function RoyalGuard() { // a Royal Guard in a red tunic, gold buttons, white belt and a tall black bearskin hat
  const r = rigged(), g = r.userData.rig, R = 0xc8102e, K = 0x1d1d26, Sk = 0xf2c9a0, Gd = 0xd4a017;
  leg(r, -3, 0, 7, K, K, 3.6, 5); leg(r, 3, 0, 7, K, K, 3.6, 5); for (const k of [-1, 1]) box(g, 0.6, 4, 6, R, k * 4.9, 0, 3.6, { ns: 1 });       // black trousers with a red stripe
  box(g, 12, 9, 12, R, 0, 0, 13); box(g, 12.4, 9.4, 1.6, 0xffffff, 0, 0, 9.6); box(g, 2.4, 0.5, 2, Gd, 0, 4.8, 9.6, { ns: 1, m: { emissive: 0x4a3a00 } }); // the tunic and white belt
  for (const z of [11.6, 13.8, 16, 18.2]) box(g, 1.2, 0.5, 1.2, Gd, 0, 4.75, z, { ns: 1, m: { emissive: 0x4a3a00 } });                            // gold buttons
  box(g, 12.4, 9.4, 1.4, 0x1d2a5a, 0, 0, 19.4); for (const k of [-1, 1]) box(g, 3.4, 5, 1, Gd, k * 6.4, 0, 19.9, { m: { emissive: 0x4a3a00 } });   // collar and epaulettes
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 10, R, k * 7.5, 0, 13.5); box(g, 3.2, 4.2, 2.4, 0xffffff, k * 7.5, 0, 7.6); }                         // arms and white gloves
  box(g, 9, 8, 8, Sk, 0, 0, 24); frontEyes(g, 2, 4.1, 25.4, 0.65); box(g, 3, 0.4, 0.6, 0x9a5a4a, 0, 4.1, 22.8, { ns: 1 });                            // a very serious face
  for (const [w, z] of [[10.4, 32], [10, 36], [9, 39.6], [7, 42]]) hatBox(r, w, w * 0.9, 4, K, 0, -0.4, z);                                         // the tall bearskin
  hatBox(r, 1, 9.4, 0.6, Gd, 0, -0.4, 22.4, { m: { emissive: 0x4a3a00 } }); for (const k of [-1, 1]) hatBox(r, 0.6, 0.6, 6, Gd, k * 4.9, 0, 25, { ns: 1, m: { emissive: 0x4a3a00 } }); // the gold chin strap
  hatBox(r, 1.4, 2.4, 6, 0xf4f4f4, 5.4, 0, 35);                                                                                                       // the white plume on the side
  return A(r, [0, 0, 28, 9, 8], [4.1, 25.4, 9], [0, 19.4, 12, 9], [0, 13, 12, 9, 12], [-4.5, 13, 12]);
}
function bearskinHat(g, x, y, t, s) { // the Royal Guard's tall black bearskin, with a gold chin strap and a white plume
  const K = 0x16161c, Gd = 0xd4a017, m = { m: { emissive: 0x4a3a00 } };
  for (const [w, z, h] of [[s + 1.4, 2.4, 4.8], [s + 1, 6.8, 4.4], [s - 0.2, 10.8, 4], [s - 2.4, 14, 3]]) { box(g, w, w * 0.92, h, K, x, y - 0.3, t + z);
    for (let i = 0; i < 6; i++) box(g, 1.2, 1.2, h * 0.6, 0x26262e, x + (i - 2.5) * w / 6.5, y - 0.3 + w * 0.46, t + z, { ns: 1 }); }              // fuzzy ridges
  box(g, 1.4, 2.2, 6, 0xf4f4f4, x + s / 2 + 0.9, y, t + 7);
  for (const k of [-1, 1]) box(g, 0.6, 0.6, 5, Gd, x + k * (s / 2 + 0.8), y, t - 1.6, Object.assign({ ns: 1 }, m));
}
function tiaraCrown(g, x, y, t, s) { // a queen's diamond tiara: a gold-and-silver band rising to a tall peak at the front, set with sapphires, rubies and diamonds
  const S = 0xc9d2dc, Gd = 0xd4a017, m = { m: { emissive: 0x3a4048, shininess: 120 } }, gm = { m: { emissive: 0x4a3a00 } }, D = { m: { emissive: 0x9ab8d8 } }, w = s * 0.95, f = y + s * 0.3;
  box(g, w, 1.4, 1.8, Gd, x, f, t + 1, gm); for (const k of [-1, 1]) box(g, 1.4, s * 0.55, 1.8, Gd, x + k * w / 2, f - s * 0.27, t + 1, gm);
  for (let i = -4; i <= 4; i++) { const h = 7.5 - Math.abs(i) * 1.5, px = x + i * w / 9; box(g, 1, 1, h, S, px, f, t + 1.9 + h / 2, m);
    if (i % 2 === 0) for (const k of [-1, 1]) { const sw = box(g, 0.7, 0.7, h * 0.7, S, px + k * w / 18, f, t + 1.9 + h * 0.45, m); sw.rotation.y = -k * 0.5; } // little arches between the spires
    box(g, 1.8, 1.4, 1.8, i ? (i % 2 ? 0xff2d55 : 0xf2fbff) : 0x1f4fe0, px, f + 0.2, t + 2.2 + h, i ? (i % 2 ? { m: { emissive: 0x661020 } } : D) : { m: { emissive: 0x16389a } }); }
  for (let i = -3; i <= 3; i++) box(g, 1, 0.6, 1, 0xf2fbff, x + i * w / 7, f + 0.8, t + 1, Object.assign({ ns: 1 }, D));                              // diamonds along the band
}
function PhoneBox() {
  const g = new THREE.Group(), R = 0xc8102e;
  box(g, 12, 12, 2, R, 0, 0, 1); box(g, 11, 11, 26, R, 0, 0, 15); box(g, 12, 12, 3, R, 0, 0, 29.5); box(g, 9, 9, 2, R, 0, 0, 32);
  for (const k of [-1, 1]) { box(g, 9, 11.4, 2.4, 0x1d1d26, 0, 0, 26.4, { ns: 1 }); box(g, 11.4, 9, 2.4, 0x1d1d26, 0, 0, 26.4, { ns: 1 }); }
  for (const z of [8, 13, 18, 23]) { box(g, 8, 11.4, 4, 0xbfe7ff, 0, 0, z, { ns: 1, m: { transparent: true, opacity: 0.7 } }); box(g, 11.4, 8, 4, 0xbfe7ff, 0, 0, z, { ns: 1, m: { transparent: true, opacity: 0.7 } }); }
  box(g, 3, 11.6, 2, 0xffd23f, 0, 0, 31.4, { ns: 1 }); return g;
}
function PostBox() { const g = new THREE.Group(), R = 0xc8102e; box(g, 9, 9, 18, R, 0, 0, 9); box(g, 10, 10, 3, R, 0, 0, 19.5); box(g, 7, 7, 2, R, 0, 0, 22); box(g, 9.2, 9.2, 2, 0x1d1d26, 0, 0, 1); box(g, 5, 9.4, 1, 0x1d1d26, 0, 0, 14, { ns: 1 }); box(g, 3, 9.4, 3, 0xffd23f, 0, 0, 10, { ns: 1 }); return g; }
function PlaneTree() { const g = new THREE.Group(); for (let z = 2; z < 22; z += 5) box(g, 5, 5, 5, z % 10 ? 0x9a8a6a : 0xb8a888, 0, 0, z); box(g, 26, 26, 12, 0x4a8a3a, 0, 0, 28); box(g, 20, 20, 8, 0x5a9a44, 2, -1, 37); box(g, 14, 18, 8, 0x3e7a32, -6, 4, 31); return g; }
function LdnLamp() { const g = new THREE.Group(); box(g, 5, 5, 3, 0x1d1d26, 0, 0, 1.5); box(g, 2, 2, 28, 0x1d1d26, 0, 0, 16); box(g, 6, 6, 6, 0xfff3b0, 0, 0, 33, { m: { emissive: 0xd0b060 } }); box(g, 7, 7, 1.6, 0x1d1d26, 0, 0, 36.6); return g; }
function LondonThing(k) { return k === 3 ? (rand() < 0.5 ? LdnLamp() : PostBox()) : k === 1 ? PlaneTree() : k === 2 ? PhoneBox() : (rand() < 0.6 ? PlaneTree() : PostBox()); }
function GiantPigeon() { // London "too slow" grabber: a giant Trafalgar pigeon
  const e = new THREE.Group(), C = 0x8a8f9a;
  box(e, 12, 18, 10, C, 0, 0, 0); box(e, 9, 8, 9, C, 0, 10, 5); box(e, 9.4, 4, 9.4, 0x4a8a6a, 0, 8, 2, { m: { emissive: 0x1a3a2a } }); box(e, 3, 4, 2.6, 0xd8a080, 0, 15.6, 4.6);
  for (const k of [-1, 1]) box(e, 1.6, 1, 1.6, 0xff7a1a, k * 3, 13, 7, { ns: 1 });
  const wl = new THREE.Group(), wr = new THREE.Group(); for (const [w, k] of [[wl, -1], [wr, 1]]) { box(w, 26, 14, 1.4, 0x9aa0aa, k * 13, -2, 0); box(w, 8, 12, 1.6, 0x5a5f68, k * 25, -3, 0); e.add(w); }
  e.userData.w = [wl, wr]; for (const x of [-3, 3]) box(e, 1.4, 1.4, 6, 0xd87a6a, x, -2, -7); e.visible = false; return e;
}
/* ---- the landmarks ---- */
function BuckinghamPalace() { // behind the start: the palace, its railings and gates, guards in their sentry boxes, and the Victoria Memorial in front, toward The Mall
  const g = new THREE.Group(), S = 0xe8e0cc, S2 = 0xd8cfb8, Y = -50, F = Y - 30.6;                                   // F: the face the camera sees
  box(g, 440, 60, 66, S, 0, Y, 33); box(g, 444, 64, 4, S2, 0, Y, 68);
  for (let x = -200; x <= 200; x += 20) for (const z of [16, 34, 52]) box(g, 9, 1, 12, 0x2e4057, x, F, z, { ns: 1 });
  box(g, 110, 8, 64, S2, 0, F - 3, 32); for (let x = -45; x <= 45; x += 18) box(g, 6, 6, 50, 0xf3ead8, x, F - 9, 33);       // the portico and its columns
  box(g, 116, 10, 10, S2, 0, F - 4, 69); box(g, 40, 6, 6, 0xc8102e, 0, F - 9, 44, { ns: 1 }); box(g, 46, 10, 2, S2, 0, F - 9, 40); // the balcony
  box(g, 2, 2, 40, 0x6a6a6a, 0, Y, 90); const fl = new THREE.Group(); fl.position.set(10 * Z, (Y - 2) * Z, 104 * Z); g.add(fl); ukFlag(fl, 0, 0, 0, 20, 12);
  for (let x = -210; x <= 210; x += 6) { box(g, 1.2, 1.2, 22, 0x1d1d26, x, 6, 11, { ns: 1 }); box(g, 1.6, 1.6, 2, 0xd4a017, x, 6, 23, { ns: 1 }); } // the black and gold railings
  box(g, 420, 2, 2, 0x1d1d26, 0, 6, 6, { ns: 1 }); box(g, 420, 2, 2, 0x1d1d26, 0, 6, 18, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 10, 10, 30, S2, k * 40, 6, 15); box(g, 12, 12, 4, 0xd4a017, k * 40, 6, 32); }
  for (const k of [-1, 1]) { box(g, 12, 2, 26, 0x1d1d26, k * 120, -14, 13); box(g, 14, 14, 3, 0xc8102e, k * 120, -8, 27.5); for (const e of [-1, 1]) box(g, 2, 12, 26, 0x1d1d26, k * 120 + e * 6, -8, 13); guardFig(g, k * 120, -7, 0, 1); } // sentry boxes with guards
  const vm = new THREE.Group(); vm.position.set(0, 80 * Z, 0); g.add(vm);                                                  // the Victoria Memorial
  upright(cyl(40, 4, 20), 0xf0ead8, 0, 0, 2, vm); upright(cyl(30, 4, 16), 0xf0ead8, 0, 0, 6, vm); box(vm, 22, 22, 30, 0xf3ece0, 0, 0, 23); box(vm, 14, 14, 16, 0xf3ece0, 0, 0, 46);
  box(vm, 6, 6, 10, 0xe0a82a, 0, 0, 59, { m: { emissive: 0x5a3a00 } }); for (const k of [-1, 1]) { const w = box(vm, 8, 2, 8, 0xe0a82a, k * 5, 0, 64, { m: { emissive: 0x5a3a00 } }); w.rotation.y = k * 0.4; }
  g.userData.update = () => { fl.rotation.z = Math.sin(performance.now() * 0.003) * 0.12; };                          // the flag flutters
  return g;
}
function ldnLandmark(i) { // landmark rows: what stands there and which tiles it takes
  switch (ldnCh(i)) {
    case 'A': return { n: 0, build: L => { // Admiralty Arch, with its three arches to walk through
      const gaps = new Set([3, 8, 13]); L.gaps = gaps; for (let c = 0; c < COLS; c++) if (!gaps.has(c)) L.occ.add(c);
      const S = 0xe8e0cc; lbox(L, L.g, HALF_U * 2 + 40, 30, 46, S, 0, 2, L.top + 23); lbox(L, L.g, HALF_U * 2 + 46, 34, 5, 0xd8cfb8, 0, 2, L.top + 48);
      for (const c of gaps) { lbox(L, L.g, 30, 32, 30, 0x2a2a30, colX(c) / Z, 2, L.top + 15); lbox(L, L.g, 34, 33, 3, 0xd8cfb8, colX(c) / Z, 2, L.top + 31.5); }
      for (let x = -HALF_U; x <= HALF_U; x += 28) lbox(L, L.g, 4, 1, 12, 0x2e4057, x, -13.4, L.top + 38);
      const s = signPlane(L.g, 'ADMIRALTY ARCH', 70, 5, 0xe8e0cc, 0x5a4a3a, 0, -13.6, L.top + 44); (L.texs = L.texs || []).push(s.material.map, s.material); L.fadeAhead = 2; } };
    case 'F': return { n: 1, build: L => { // Trafalgar Square: stone paving and the two fountains
      box(L.g, HALF_U * 2, 40, 0.6, 0xcfc8b8, 0, 0, L.top + 0.3, { ns: 1 }); for (const c of [3, 13]) { L.occ.add(c);
        const f = Fountain(16); f.position.x = colX(c); L.g.add(f); }
      ldnSign(L, 'TRAFALGAR SQUARE', colX(6) / Z); } };
    case 'N': return { n: 0, build: L => { // Nelson's Column and its four lions
      box(L.g, HALF_U * 2, 42, 0.6, 0xcfc8b8, 0, 0, L.top + 0.3, { ns: 1 }); for (const c of [7, 8, 9]) L.occ.add(c);
      const x = colX(8) / Z; lbox(L, L.g, 100, 36, 10, 0xb8b0a0, x, 0, L.top + 5); lbox(L, L.g, 30, 30, 24, 0xd8cfb8, x, 0, L.top + 22);
      upright(cyl(7, 120, 14), 0xe8e0cc, x, 0, L.top + 94, L.g).material = lmat(L, 0xe8e0cc); lbox(L, L.g, 18, 18, 8, 0xd8cfb8, x, 0, L.top + 158);
      lbox(L, L.g, 6, 6, 14, 0x6a6a5a, x, 0, L.top + 169); lbox(L, L.g, 4, 4, 4, 0x6a6a5a, x, 0, L.top + 178);
      for (const k of [-1, 1]) for (const y of [-11, 11]) { const lx = x + k * 38; lbox(L, L.g, 18, 9, 7, 0x3a3a3a, lx, y, L.top + 13.5); lbox(L, L.g, 7, 8, 8, 0x3a3a3a, lx + k * -6, y, L.top + 19); }
      L.fadeAhead = 7; } };
    case 'H': return { n: 1, build: L => { // Horse Guards, with a mounted guard on each side of the arch
      for (const c of [13, 14, 15, 16]) L.occ.add(c); const x = colX(14.5) / Z;
      lbox(L, L.g, 170, 34, 34, 0xe8e0cc, x, 2, L.top + 17); lbox(L, L.g, 30, 30, 26, 0xe8e0cc, x, 2, L.top + 47); lbox(L, L.g, 14, 14, 12, 0x6a6a6a, x, 2, L.top + 66);
      lbox(L, L.g, 24, 35, 22, 0x2a2a30, x, 2, L.top + 11); box(L.g, 10, 1, 10, 0xffffff, x, -15.4, L.top + 48, { ns: 1 }); box(L.g, 1, 1.4, 4, 0x1d1d26, x, -16, L.top + 49, { ns: 1 });
      for (const k of [-1, 1]) { const hx = x + k * 24; box(L.g, 14, 14, 24, 0xf3ece0, hx, -10, L.top + 12); const h = new THREE.Group(); h.position.set(hx * Z, -12 * Z, L.top * Z); L.g.add(h);
        box(h, 6, 12, 8, 0x1d1d26, 0, 0, 10); box(h, 5, 5, 6, 0x1d1d26, 0, 7, 14); box(h, 4, 4, 6, 0x1a1a3a, 0, -1, 17); box(h, 3, 3, 3, 0xf2c9a0, 0, -1, 21.5); box(h, 3.4, 3.4, 4, 0xd8d8d8, 0, -1, 24.6); for (const lx of [-2, 2]) box(h, 1.6, 1.6, 6, 0x1d1d26, lx, 4, 3); }
      ldnSign(L, 'WHITEHALL', colX(10) / Z); } };
    case 'G': return { n: 1, build: L => { // the black gates at the end of Downing Street
      for (const c of [14, 15, 16]) L.occ.add(c); const x = colX(15) / Z;
      for (let dx = -60; dx <= 60; dx += 4) { box(L.g, 1.2, 1.2, 26, 0x1d1d26, x + dx, 0, L.top + 13, { ns: 1 }); box(L.g, 1.6, 1.6, 2, 0xd4a017, x + dx, 0, L.top + 27, { ns: 1 }); }
      for (const dx of [-62, 62]) box(L.g, 6, 6, 32, 0x1d1d26, x + dx, 0, L.top + 16);
      box(L.g, 124, 2, 2, 0x1d1d26, x, 0, L.top + 8, { ns: 1 }); box(L.g, 124, 2, 2, 0x1d1d26, x, 0, L.top + 22, { ns: 1 });
      box(L.g, 120, 8, 30, 0x2a2420, x, 18, L.top + 15); box(L.g, 10, 1, 16, 0x0d0d12, x, 13.6, L.top + 8, { ns: 1 }); const n = signPlane(L.g, '10', 4, 2.4, 0x0d0d12, 0xffffff, x, 13.2, L.top + 13); (L.texs = L.texs || []).push(n.material.map, n.material);
      ldnSign(L, 'DOWNING STREET', colX(11) / Z); } };
    case 'C': return { n: 2, build: L => { // the Cenotaph, in the middle of Whitehall
      L.occ.add(8); const x = colX(8) / Z;
      lbox(L, L.g, 24, 18, 4, 0xe8e2d4, x, 0, L.top + 2); lbox(L, L.g, 16, 12, 44, 0xf0ead8, x, 0, L.top + 26); lbox(L, L.g, 12, 9, 6, 0xf0ead8, x, 0, L.top + 51); box(L.g, 7, 1, 7, 0x2f6a3a, x, -6.4, L.top + 40, { ns: 1 });
      for (const k of [-1, 1]) { box(L.g, 1, 1, 30, 0x8a8a8a, x + k * 10, 4, L.top + 30); ukFlag(L.g, x + k * 10 + k * 6, 3, L.top + 40, 12, 7); }
      L.fadeAhead = 2; } };
    case 'M': return { n: 0, build: L => { // Big Ben (the Elizabeth Tower) beside the Houses of Parliament, at the end of Westminster Bridge
      for (const c of [3, 4]) L.occ.add(c); const x = colX(3.5) / Z, St = 0xd9c08a, St2 = 0xc9ae78;
      lbox(L, L.g, 34, 34, 120, St, x, 0, L.top + 60); for (let dx = -12; dx <= 12; dx += 6) lbox(L, L.g, 1.6, 34.4, 116, St2, x + dx, 0, L.top + 60);
      lbox(L, L.g, 40, 40, 34, St, x, 0, L.top + 137);
      const fs = new THREE.Mesh(cyl(13, 1.4, 24), lmat(L, 0xfaf4e0, { emissive: 0x3a3420 })); fs.position.set(x * Z, -20.4 * Z, (L.top + 137) * Z); L.g.add(fs);           // the clock face you see
      const fe = new THREE.Mesh(cyl(13, 1.4, 24), lmat(L, 0xfaf4e0, { emissive: 0x3a3420 })); fe.rotation.z = PI / 2; fe.position.set((x + 20.4) * Z, 0, (L.top + 137) * Z); L.g.add(fe);
      lbox(L, L.g, 1.2, 0.8, 9, 0x1d1d26, x, -21.4, L.top + 140.5); lbox(L, L.g, 7, 0.8, 1.2, 0x1d1d26, x + 3, -21.4, L.top + 137);
      lbox(L, L.g, 0.8, 1.2, 9, 0x1d1d26, x + 21.4, 0, L.top + 140.5); lbox(L, L.g, 0.8, 7, 1.2, 0x1d1d26, x + 21.4, -3, L.top + 137);
      lbox(L, L.g, 30, 30, 16, 0xc9a24a, x, 0, L.top + 162); lbox(L, L.g, 24, 24, 10, 0x2a3a30, x, 0, L.top + 175);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(16 * Z, 46 * Z, 4), lmat(L, 0x2a3a30)); sp.rotation.set(PI / 2, PI / 4, 0); sp.position.set(x * Z, 0, (L.top + 203) * Z); L.g.add(sp);
      lbox(L, L.g, 3, 3, 12, 0xd4a017, x, 0, L.top + 230);
      const px = colX(3) / Z - 150; lbox(L, L.g, 240, 36, 50, St, px, 4, L.top + 25); for (let dx = -110; dx <= 110; dx += 10) { lbox(L, L.g, 3, 37, 54, St2, px + dx, 4, L.top + 27); lbox(L, L.g, 2, 2, 8, St2, px + dx, -14, L.top + 56); } // the Houses of Parliament
      ldnSign(L, 'WESTMINSTER BRIDGE', colX(8.6) / Z); L.fadeAhead = 6; } };
    case 'E': return { n: 0, build: L => { // the London Eye on the South Bank, slowly turning
      for (const c of [2, 3]) L.occ.add(c); const x = colX(2.5) / Z, hub = 92, R = 78;
      const eye = new THREE.Group(); eye.position.set(x * Z, 6 * Z, (L.top + hub) * Z); L.g.add(eye);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * Z, 2 * Z, 6, 48), mat(0xe8eef4)); ring.rotation.x = PI / 2; eye.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry((R - 6) * Z, 1 * Z, 6, 48), mat(0xc8d0d8)); ring2.rotation.x = PI / 2; eye.add(ring2);
      for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; const sp = box(eye, 0.7, 0.7, R * 2, 0xd8dee4, 0, 0, 0, { ns: 1 }); sp.rotation.y = a; }
      const pods = []; for (let k = 0; k < 16; k++) { const p = new THREE.Group(), a = k / 16 * PI * 2; p.position.set(Math.cos(a) * R * Z, 0, -Math.sin(a) * R * Z); eye.add(p); box(p, 9, 6, 6, 0xf4f8fc, 0, 0, -3); box(p, 9.4, 6.4, 3.4, 0x8ad0f0, 0, 0, -3, { ns: 1, m: { transparent: true, opacity: 0.8 } }); pods.push(p); }
      box(eye, 10, 10, 10, 0x9aa6b0, 0, 0, 0);
      for (const k of [-1, 1]) { const leg = box(L.g, 4, 4, hub * 1.1, 0xd8dee4, x + k * 30, 22, L.top + hub * 0.5); leg.rotation.y = -k * 0.32; leg.rotation.x = 0.2; }
      L.anim = t => { const r = t * 0.00008; eye.rotation.y = r; pods.forEach(p => { p.rotation.y = -r; }); }; // the pods stay level as it turns
      ldnSign(L, 'SOUTH BANK', colX(8) / Z); } };
    case 'T': return { n: 0, build: L => { // Tate Modern: the old brick power station with its tall chimney
      for (let c = 10; c <= 16; c++) L.occ.add(c); const x = colX(13) / Z, Br = 0x8a5a44, Br2 = 0x7a4a36;
      lbox(L, L.g, 300, 34, 50, Br, x + 30, 2, L.top + 25); for (let dx = -110; dx <= 170; dx += 20) lbox(L, L.g, 4, 1, 40, Br2, x + dx, -15.4, L.top + 24);
      lbox(L, L.g, 300, 30, 6, 0x9aa8b0, x + 30, 4, L.top + 53, { emissive: 0x1a2430 });                                                    // the glass light-box on the roof
      lbox(L, L.g, 30, 30, 150, Br, x - 40, 0, L.top + 75); lbox(L, L.g, 32, 32, 6, Br2, x - 40, 0, L.top + 150); for (let z = 30; z < 140; z += 20) lbox(L, L.g, 2, 1, 14, Br2, x - 40, -15.4, L.top + z);
      const s = signPlane(L.g, 'TATE MODERN', 40, 5, 0x1d1d26, 0xffffff, x - 40, -15.6, L.top + 40); L.texs.push(s.material.map, s.material); L.fadeAhead = 5; } };
    case 'O': return { n: 1, build: L => { // Shakespeare's Globe: a round, white, timber-framed theatre with a thatched roof and an open yard (it fills this row and half of each row beside it)
      for (const c of [3, 4, 5, 6]) L.occ.add(c); const x = colX(4.5) / Z, R = 46, N = 20, seg = 2 * PI * R / N + 1;
      for (let k = 0; k < N; k++) { const a = k / N * PI * 2, cx = x + Math.cos(a) * R, cy = Math.sin(a) * R;
        const w = lbox(L, L.g, seg, 6, 34, 0xf3ecdc, cx, cy, L.top + 17); w.rotation.z = a + PI / 2;                                         // plaster walls
        const p = lbox(L, L.g, 2, 7, 34, 0x4a3020, x + Math.cos(a + PI / N) * R, Math.sin(a + PI / N) * R, L.top + 17); p.rotation.z = a + PI / 2; // timber posts
        for (const z of [12, 23]) { const bm = lbox(L, L.g, seg, 7, 1.6, 0x4a3020, cx, cy, L.top + z); bm.rotation.z = a + PI / 2; }
        for (const [rr, z, ww] of [[R + 1, 35, 14], [R - 4, 39, 10], [R - 8, 42, 6]]) { const t = lbox(L, L.g, 2 * PI * rr / N + 1.5, ww, 3.4, z === 42 ? 0xb08a40 : 0xc8a050, x + Math.cos(a) * rr, Math.sin(a) * rr, L.top + z); t.rotation.z = a + PI / 2; } } // the thatch, stepping in
      lbox(L, L.g, 40, 14, 20, 0x8a5a32, x, 30, L.top + 10); for (const e of [-1, 1]) lbox(L, L.g, 3, 3, 28, 0xc8102e, x + e * 14, 24, L.top + 14); lbox(L, L.g, 44, 18, 3, 0x6a4422, x, 28, L.top + 29.5); // the stage
      lbox(L, L.g, 1.2, 1.2, 30, 0x4a3020, x, 40, L.top + 55); lbox(L, L.g, 14, 0.8, 8, 0xffffff, x + 7, 40, L.top + 66);                          // its flag
      ldnPlate(L, "SHAKESPEARE'S GLOBE", colX(9) / Z, -15); L.fadeAhead = 3; } };
    case 'K': return { n: 0, build: L => { // Borough Market: a green iron-and-glass roof over the stalls
      const x = colX(11.5) / Z; for (const c of [9, 11, 13]) L.occ.add(c);
      for (const dx of [-110, -40, 40, 110]) for (const y of [-16, 16]) lbox(L, L.g, 3, 3, 54, 0x2f5a3a, x + dx, y, L.top + 27);
      const rf = lbox(L, L.g, 240, 44, 3, 0x2f5a3a, x, 0, L.top + 56); const gl = lbox(L, L.g, 236, 40, 4, 0x6a8a84, x, 0, L.top + 58.5, { emissive: 0x0e1a18 });
      for (const c of [9, 11, 13]) { const sx = colX(c) / Z; box(L.g, 34, 22, 12, 0x8a5a32, sx, 0, L.top + 6); for (let k = 0; k < 6; k++) box(L.g, 9, 7, 3, [0xff9f1c, 0xe63946, 0x3ccf6e, 0xffd23f, 0x9b5de5, 0xd9a066][k], sx - 11 + (k % 3) * 11, k < 3 ? -4 : 4, L.top + 13.5);
        box(L.g, 38, 26, 1.4, [0xc8102e, 0x2a7a3a, 0x1a3a8a][c % 3], sx, 0, L.top + 26); for (const e of [-1, 1]) box(L.g, 1.4, 1.4, 14, 0x3a3a3a, sx + e * 17, -11, L.top + 19, { ns: 1 }); }
      const s = signPlane(L.g, 'BOROUGH MARKET', 60, 6, 0x2f5a3a, 0xfff3d6, x, -22.6, L.top + 50); L.texs.push(s.material.map, s.material); L.fadeAhead = 2; } };
    case 'X': return { n: 1, build: L => { // The Shard: a tall glass pyramid, broken open at the very top
      for (const c of [12, 13, 14]) L.occ.add(c); const x = colX(13) / Z;
      const sh = new THREE.Mesh(new THREE.ConeGeometry(56 * Z, 230 * Z, 4, 1, true), lmat(L, 0xa8c4d8, { emissive: 0x18242e, side: THREE.DoubleSide })); sh.rotation.set(PI / 2, PI / 4, 0); sh.position.set(x * Z, 0, (L.top + 115) * Z); L.g.add(sh);
      for (const h of [50, 110, 170]) { const r = 56 * (1 - h / 230); lbox(L, L.g, r * 1.42, 1, 1.4, 0xe8f0f8, x, -r * 0.71, L.top + h); }
      lbox(L, L.g, 120, 40, 14, 0x6a7078, x, 0, L.top + 7); ldnPlate(L, 'THE SHARD', colX(9) / Z, -15); L.fadeAhead = 11; } };
    case 'Y': return { n: 1, build: L => { // City Hall: a leaning glass egg, floor upon floor, tipped back toward the south (it fills this row and half of each row beside it)
      for (const c of [3, 4, 5]) L.occ.add(c); const x = colX(4) / Z;
      lbox(L, L.g, 90, 70, 4, 0x8a8a8a, x, 0, L.top + 2);
      for (let f = 0; f < 11; f++) { const z = 6 + f * 8, u = (f + 0.6) / 11.2, r = 38 * Math.sqrt(Math.sin(PI * u)) * (1 - 0.25 * u), lean = -f * 2.2;
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(r * Z, r * Z, 7.2 * Z, 20), lmat(L, 0x9ab8cc, { emissive: 0x16222c })); fl.rotation.x = PI / 2; fl.position.set(x * Z, lean * Z, (L.top + z + 3.6) * Z); L.g.add(fl);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry((r + 0.6) * Z, (r + 0.6) * Z, 0.8 * Z, 20), lmat(L, 0x3a4652)); rim.rotation.x = PI / 2; rim.position.set(x * Z, lean * Z, (L.top + z + 7.4) * Z); L.g.add(rim); }
      ldnPlate(L, 'CITY HALL', colX(8) / Z, -15); L.fadeAhead = 3; } };
    case 'V': return { n: 1, build: L => { // Westminster Abbey: the two great west towers and the big arched window between them
      for (let c = 11; c <= 15; c++) L.occ.add(c); const x = colX(13) / Z, St = 0xd8c8a0, St2 = 0xc4b48a;
      lbox(L, L.g, 210, 36, 64, St, x, 4, L.top + 32); for (let dx = -100; dx <= 100; dx += 16) lbox(L, L.g, 3, 37, 70, St2, x + dx, 4, L.top + 35);
      for (const s of [-1, 1]) { const tx = x + s * 46; lbox(L, L.g, 36, 36, 130, St, tx, 0, L.top + 65); for (const z of [40, 75, 105]) lbox(L, L.g, 8, 1, 18, 0x2a2a30, tx, -18.4, L.top + z);
        for (const px of [-1, 1]) for (const py of [-1, 1]) { const p = new THREE.Mesh(new THREE.ConeGeometry(4 * Z, 18 * Z, 4), lmat(L, St2)); p.rotation.set(PI / 2, PI / 4, 0); p.position.set((tx + px * 15) * Z, py * 15 * Z, (L.top + 139) * Z); L.g.add(p); } }
      lbox(L, L.g, 30, 1, 40, 0x3a4a6a, x, -14.6, L.top + 40, { emissive: 0x101828 }); lbox(L, L.g, 18, 1, 24, 0x1d1a16, x, -14.6, L.top + 12);  // the great window and the door
      ldnPlate(L, 'WESTMINSTER ABBEY', colX(8) / Z, -15); L.fadeAhead = 5; } };
  }
  return null;
}
function LdnBridgeSeg() { // one span of a bridge: a solid stone-and-iron body down to the water (boats pass under it), a road deck on top, parapets and lamps
  const b = new THREE.Group(), r = ldnRow(W.curLane);
  if (r.tower) return b;                                                                    // Tower Bridge is built as one piece by the route
  const lake = r.wk === -1, P = lake ? 0x4a7ab8 : 0x2f6a4a, body = lake ? 0xe8e2d4 : 0x3c6a50, top = BR_TOP;
  box(b, 40, 42, top - 3, body, 0, 0, (top - 3) / 2);                                       // the body, right down to the water
  for (const k of [-1, 1]) { box(b, 1, 30, top - 7, lake ? 0x9ab0c0 : 0x24443a, k * 20.2, 0, (top - 7) / 2, { ns: 1 }); box(b, 1.2, 34, 2, P, k * 20.4, 0, top - 4.5, { ns: 1 }); } // arches and the cornice on each side
  box(b, 42, 42, 3, 0x6a6a70, 0, 0, top - 1.5); box(b, 34, 42, 0.4, 0x5a5a60, 0, 0, top + 0.2, { ns: 1 });                   // the deck
  for (const k of [-1, 1]) { box(b, 3, 42, 5, P, k * 20, 0, top + 2.5); for (const y of [-14, 0, 14]) box(b, 3.4, 1, 3, lake ? 0xffffff : 0x1d3a2a, k * 20, y, top + 2.5, { ns: 1 }); }
  if (!lake) for (const k of [-1, 1]) { box(b, 1.4, 1.4, 14, 0x1d3a2a, k * 20, 0, top + 12); box(b, 4, 4, 4, 0xfff3b0, k * 20, 0, top + 20, { m: { emissive: 0xd8c070 } }); box(b, 5, 5, 1.2, 0x1d3a2a, k * 20, 0, top + 22.6); }
  return b;
}
function Raven() { // a Tower raven, sent swooping down at you
  const g = new THREE.Group(), K = 0x16161e;
  box(g, 12, 7, 6, K, 0, 0, 0); box(g, 6, 6, 6, K, 6.5, 0, 2.5); box(g, 4, 2.4, 2.4, 0x3a3a44, 10.5, 0, 2, { ns: 1 }); box(g, 6, 5, 1.4, K, -8, 0, 0.6);
  for (const s of [-1, 1]) box(g, 1, 1, 1, 0xffffff, 8, s * 3.1, 4, { ns: 1, m: { emissive: 0x666666 } });
  const wl = new THREE.Group(), wr = new THREE.Group();
  for (const [w, s] of [[wl, -1], [wr, 1]]) { box(w, 10, 12, 1.2, 0x22222c, 0, s * 6, 0); box(w, 7, 6, 1.2, 0x22222c, -2, s * 14, 0); g.add(w); }
  wl.position.y = -3 * Z; wr.position.y = 3 * Z; g.userData.flap = [wl, wr]; g.userData.face = 1; g.scale.setScalar(1.3);
  return g;
}
function TowerBoss() { // the end: the Tower of London behind its curtain wall; the ravens on the battlements swoop at you
  const b = new THREE.Group(), W2 = 660, FY = -14, S = 0xcfc4a8, S2 = 0xbdb194, WT = 0xe8e2d0;
  box(b, W2, 30, 42, S, 0, 2, 21); for (let x = -W2 / 2 + 6; x <= W2 / 2 - 6; x += 16) box(b, 8, 8, 7, S, x, FY + 2, 45.5);   // the curtain wall and its battlements
  for (let x = -W2 / 2 + 20; x < W2 / 2; x += 40) box(b, 3, 1, 9, 0x2a2a30, x, FY - 1.2, 28, { ns: 1 });                         // arrow slits
  for (const x of [-290, -150, 150, 290]) { upright(cyl(24, 60, 16), S2, x, 0, 30, b); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; box(b, 7, 7, 7, S2, x + Math.cos(a) * 22, Math.sin(a) * 22, 63.5); } } // round towers
  box(b, 90, 40, 64, S2, 0, -2, 32); for (let x = -40; x <= 40; x += 16) box(b, 8, 8, 7, S2, x, -18, 67.5);                         // the gatehouse
  box(b, 30, 1, 34, 0x1d1a16, 0, -22.4, 17, { ns: 1 }); for (let x = -12; x <= 12; x += 6) box(b, 1.2, 1.4, 32, 0x3a3a3a, x, -23, 17, { ns: 1 }); box(b, 30, 1.4, 1.2, 0x3a3a3a, 0, -23, 24, { ns: 1 }); // portcullis
  const nm = signPlane(b, 'TOWER OF LONDON', 70, 7, 0xe8e2d0, 0x3a2a1a, 0, -22.8, 48); nm.material.side = THREE.FrontSide;
  box(b, 190, 120, 118, WT, 0, 110, 59); for (let x = -70; x <= 70; x += 28) for (const z of [40, 70, 98]) box(b, 6, 1, 10, 0x2a2a30, x, 49.4, z, { ns: 1 }); // the White Tower
  for (const kx of [-1, 1]) for (const ky of [-1, 1]) { const tx = kx * 88, ty = 110 + ky * 54; box(b, 22, 22, 140, WT, tx, ty, 70);
    upright(new THREE.SphereGeometry(13 * Z, 10, 8), 0x5a6a70, tx, ty, 150, b); upright(cone(4, 14, 8), 0x5a6a70, tx, ty, 166, b); box(b, 1, 1, 10, 0xd4a017, tx, ty, 177, { m: { emissive: 0x4a3a00 } }); }
  box(b, 1.4, 1.4, 40, 0x6a6a6a, 0, 110, 138); const fl = new THREE.Group(); fl.position.set(12 * Z, 108 * Z, 150 * Z); b.add(fl); ukFlag(fl, 0, 0, 0, 24, 14);
  for (const x of [-30, 30]) { const y = FY - 14; box(b, 6, 4, 7, 0x1d1d26, x - 2, y, 3.5); box(b, 6, 4, 7, 0x1d1d26, x + 2, y, 3.5);                     // two Yeoman Warders by the gate
    box(b, 13, 8, 14, 0xb0161e, x, y, 14); box(b, 13.4, 8.4, 1.4, 0xffd23f, x, y, 9); box(b, 1.4, 8.4, 14, 0xffd23f, x, y - 0.1, 14, { ns: 1 }); box(b, 8, 7, 8, 0xf2c9a0, x, y, 25);
    box(b, 14, 12, 2, 0x1d1d26, x, y, 30); box(b, 8, 8, 4, 0x1d1d26, x, y, 32.5); for (const e of [-1.8, 1.8]) box(b, 1, 0.6, 1, 0x1d1d26, x + e, y - 3.8, 26, { ns: 1 }); }
  const ravens = [], tur = new THREE.Group(); b.add(tur); b.userData.tur = tur;
  for (let k = 0; k < 9; k++) { const x = -260 + k * 65 + (k % 2 ? 10 : -6), r = new THREE.Group(); r.position.set(x * Z, (FY + 2) * Z, 49 * Z); b.add(r);
    box(r, 10, 6, 7, 0x16161e, 0, 0, 3.5); box(r, 5, 5, 5, 0x16161e, 0, -3.5, 8.5); box(r, 2, 3.6, 2, 0x3a3a44, 0, -7, 8, { ns: 1 }); for (const s of [-1, 1]) box(r, 0.8, 0.8, 0.8, 0xffffff, s * 2.6, -5.2, 9.6, { ns: 1 });
    r.userData = { x, t: -1e9 }; ravens.push(r); }
  let last = -1;
  b.userData.pick = () => { let k; do { k = Math.floor(Math.random() * ravens.length); } while ((k === last || !ravens[k].visible) && Math.random() < 0.95); last = k;
    const r = ravens[k]; r.visible = false; r.userData.t = performance.now(); return { x: r.userData.x * Z, z: (TOP.backwall + 56) * Z }; };
  b.userData.anim = () => { const t = performance.now(); fl.rotation.z = Math.sin(t * 0.003) * 0.12;
    for (const r of ravens) { if (!r.visible && t - r.userData.t > 3200) r.visible = true; r.rotation.z = Math.sin(t * 0.002 + r.userData.x) * 0.3; } }; // they come back to their perches
  b.userData.rate = () => 1500 + Math.random() * 900; b.userData.single = true; b.userData.range = 6;
  b.traverse(m => { if (m.isMesh) m.castShadow = false; });
  return b;
}
function ldnBanner(L, name) { // tells you which part of London you've reached: a big street-name plate on posts at each side
  for (const x of [colX(1) / Z + 21, colX(15) / Z - 21]) { box(L.g, 2, 2, 40, 0x1d1d26, x, 18, L.top + 20, { ns: 1 });
    box(L.g, 60, 0.8, 11, 0xc8102e, x, 17.4, L.top + 38, { ns: 1 }); const m = signPlane(L.g, name, 57, 8.6, 0xffffff, 0x1d1d26, x, 16.9, L.top + 38); L.texs.push(m.material.map, m.material); L.geos.push(m.geometry); }
}
function ldnPlate(L, text, x, y) { // a street-name plate on a post at the kerb
  box(L.g, 1.4, 1.4, 22, 0x1d1d26, x, y, L.top + 11, { ns: 1 }); const w = Math.max(22, text.length * 2.3 + 6);
  box(L.g, w + 1.6, 0.6, 7.2, 0xc8102e, x, y - 0.6, L.top + 23, { ns: 1 }); const m = signPlane(L.g, text, w, 5.8, 0xffffff, 0x1d1d26, x, y - 1.1, L.top + 23); L.texs.push(m.material.map, m.material); L.geos.push(m.geometry);
}
function ldnRoundel(L, name, x) { // the Underground sign: a red ring with a blue bar
  box(L.g, 1.6, 1.6, 30, 0x1d1d26, x, 19, L.top + 15, { ns: 1 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(7 * Z, 1.8 * Z, 6, 20), mat(0xdc241f)); ring.rotation.x = PI / 2; ring.position.set(x * Z, 18 * Z, (L.top + 33) * Z); L.g.add(ring);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(5.4 * Z, 5.4 * Z, 0.6 * Z, 20), mat(0xffffff)); disc.position.set(x * Z, 18.4 * Z, (L.top + 33) * Z); L.g.add(disc); const m = signPlane(L.g, name, 24, 4.4, 0x0019a8, 0xffffff, x, 16.6, L.top + 33); L.texs.push(m.material.map, m.material); L.geos.push(m.geometry);
}
function Bench() { const g = new THREE.Group(); box(g, 26, 8, 2, 0x3a5a3a, 0, 0, 8); box(g, 26, 2, 8, 0x3a5a3a, 0, 4, 13); for (const x of [-11, 11]) box(g, 2, 8, 8, 0x1d1d26, x, 0, 4); return g; }
function Deckchair() { const g = new THREE.Group(), c = rand() < 0.5 ? 0x2a7a3a : 0xffffff; for (const x of [-6, 6]) { const l = box(g, 1.4, 16, 1.4, 0x8a5a32, x, 0, 7); l.rotation.x = 0.7; }
  const s = box(g, 12, 14, 0.8, c, 0, 1, 8); s.rotation.x = 0.7; for (let k = 0; k < 3; k++) { const st = box(g, 3, 14.2, 0.9, 0x2a7a3a, -4 + k * 4, 1, 8.05, { ns: 1 }); st.rotation.x = 0.7; } return g; }
function ldnProp(park, r) { // something to walk around on the pavement or in the park
  if (park) return r < 0.5 ? Tree(Math.floor(r * 6) % 3) : r < 0.65 ? PlaneTree() : r < 0.8 ? Deckchair() : r < 0.92 ? Bench() : LdnLamp();
  return r < 0.45 ? PlaneTree() : r < 0.7 ? LdnLamp() : r < 0.88 ? Bench() : (() => { const g = new THREE.Group(); for (const x of [-8, 8]) { box(g, 4, 4, 12, 0x1d1d26, x, 0, 6); box(g, 5, 5, 2, 0xd4a017, x, 0, 12.5); } return g; })(); // a pair of black bollards
}
function ldnGround(i) {
  const z = i < 0 ? 'start' : ldnRow(i).zone;
  if (z === 'park' || z === 'start') return [0x6aae4a, 0x62a444, 0x4c8a36, 0x447f30];
  return { traf: [0xd8d0c0, 0xd0c8b8, 0xa8a090, 0x9d9585], south: [0xc4c0b8, 0xbcb8b0, 0x9a968e, 0x8f8b83], bank: [0xc4c0b8, 0xbcb8b0, 0x9a968e, 0x8f8b83] }[z] || [0xcac6be, 0xc2beb6, 0x9e9a92, 0x939087];
}
function ldnDress(L) {
  const i = L.i, s = ldnRow(i), zone = s.zone, park = zone === 'park'; L.geos = L.geos || []; L.texs = L.texs || [];
  NYC_TEX = []; FADE = [];
  const riverCols = k => { const r = LDN_COURSE[k]; return r && r.type === 'river' ? THEME.london.bridgeColsFor(k) : []; };
  if (L.type === 'wall') nycBlock(L, { zone: 'ldn_' + zone, ch: 'B', gaps: s.gaps });
  else if (L.type === 'grass') {
    const lm = ldnLandmark(i); if (lm) lm.build(L);
    for (const d of [-1, 1]) { const nc = ldnCh(i + d); if (nc === 'O') for (const c of [3, 4, 5, 6]) L.occ.add(c); if (nc === 'Y') for (const c of [3, 4, 5]) L.occ.add(c); } // the Globe and City Hall spill over into the rows beside them
    const skip = new Set([...riverCols(i - 1), ...riverCols(i + 1), ...((LDN_COURSE[i + 1] || {}).gaps || []), ...((LDN_COURSE[i - 1] || {}).gaps || [])]);
    if (lanes[i - 1] && lanes[i - 1].gaps) for (const c of lanes[i - 1].gaps) skip.add(c);
    if (ldnCh(i + 1) === 'A') for (const c of [3, 8, 13]) skip.add(c);
    const free = c => !blocked(L, c) && !skip.has(c) && !(i < 3 && Math.abs(c - MID) < 2);
    const put = (o, c) => { L.occ.add(c); o.position.set(colX(c), 0, L.top * Z); L.g.add(o); };
    if (s.ch === 's' || s.ch === 'p') {
      const n = park || s.ch === 'p' ? 2 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
      for (let k = 0, tries = 0; k < n && tries < 40; tries++) { const c = Math.floor(rand() * COLS); if (!free(c)) continue; put(ldnProp(park || s.ch === 'p', rand()), c); k++; }
      if (s.phone) for (let tries = 0; tries < 30; tries++) { const c = Math.floor(rand() * COLS); if (free(c)) { put(PhoneBox(), c); break; } }
      if (s.post) for (let tries = 0; tries < 30; tries++) { const c = Math.floor(rand() * COLS); if (free(c)) { put(PostBox(), c); break; } }
    }
    if (s.zstart) ldnBanner(L, LDN_NAME[zone]);
    if (i === 0) ldnPlate(L, 'THE MALL', colX(5) / Z + 21, -15);
    if (s.ch === 'p' && ldnCh(i - 1) === 'W') ldnPlate(L, 'BLUE BRIDGE', colX(9) / Z + 2, -15);
    if (ldnCh(i + 1) === 'W' && LDN_COURSE[i + 1].tower) ldnPlate(L, 'TOWER BRIDGE', colX(5) / Z + 21, 15);
    if (ldnCh(i + 1) === 'W' && zone === 'west') ldnPlate(L, 'WESTMINSTER BRIDGE', colX(8) / Z + 2, 15);
  } else if (L.type === 'rail') { ldnRoundel(L, s.street, colX(1) / Z + 21); ldnRoundel(L, s.street, colX(15) / Z - 21); }
  else if (L.type === 'road' || L.type === 'chase') {
    if (s.street) for (const c of [3, 12]) ldnPlate(L, s.street, colX(c) / Z + 21, -19);
    if (!park && L.type === 'road' && i % 2 === 0) { const c = 4 + Math.floor(rand() * 9); for (let y = -16; y <= 16; y += 6) box(L.g, 30, 3, 0.3, 0xf4f4f4, colX(c) / Z, y, 0.3, { ns: 1 }); // a zebra crossing with its Belisha beacons
      for (const y of [-19, 19]) { const x = colX(c) / Z + (y < 0 ? -18 : 18); for (let z = 0; z < 24; z += 4) box(L.g, 1.6, 1.6, 4, z % 8 ? 0xffffff : 0x1d1d26, x, y, L.top + z + 2, { ns: 1 }); box(L.g, 4, 4, 4, 0xffb020, x, y, L.top + 26, { m: { emissive: 0xa06000 }, ns: 1 }); } }
  } else if (L.type === 'river' && s.tower) towerBridgeDecor(L, s.wk);
  if (L.type === 'river' && s.tower && s.wk < 2) { const hb = HmsBelfast(s.wk); hb.position.set(-(HALF_U + 150) * Z, 0, L.top * Z); L.g.add(hb); } // HMS Belfast, moored upstream of Tower Bridge
  // what's past the edges: more of London, or the park's trees
  const sideOK = sd => !(s.ch === 'M' && sd < 0) && !(s.ch === 'E' && sd < 0) && L.type !== 'river' && L.type !== 'road' && L.type !== 'rail' && L.type !== 'chase';
  if (park || zone === 'start') { if (L.type === 'grass' || L.type === 'wall') for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const t = Tree(k % 3); t.position.set(sd * (HALF_U + 30 + 50 * k) * Z, 0, L.top * Z); L.g.add(t); } }
  else { const sides = [-1, 1].filter(sideOK);
    if (sides.length) { const sideMat = fmat({ map: winTex(), vertexColors: true }), roofMat = fmat({ color: 0x6a6e78 }), wc = WALLS['ldn_' + zone] || WALLS.ldn_white;
      const body = new THREE.Mesh(mergeBoxes(sides.map(sd => ({ w: 200, d: 38, h: 40 + (i % 3) * 8, x: sd * (HALF_U + 104), y: 0, z: L.top + (40 + (i % 3) * 8) / 2, c: wc[(i + (sd > 0 ? 2 : 0)) % wc.length] }))), [sideMat, roofMat]); L.g.add(body); L.geos.push(body.geometry); } }
  L.fadeMats = (L.fadeMats || []).concat(FADE.splice(0)); L.texs.push(...NYC_TEX); NYC_TEX = [];
  if (!L.fadeMats.length) L.fadeMats = null;
}
function HmsBelfast(k) { // the grey cruiser moored in the Thames: bow in one row, stern in the next
  const g = new THREE.Group(), Gr = 0x7a8088, D = 0x4a5058;
  box(g, 300, 36, 14, Gr, 0, 0, 4); box(g, 300, 37, 2, D, 0, 0, 0.5); box(g, 296, 34, 1, 0x9a8a70, 0, 0, 11.6, { ns: 1 });
  if (k === 0) { box(g, 80, 24, 20, Gr, 20, 0, 22); box(g, 30, 18, 16, Gr, 30, 0, 40); box(g, 6, 6, 50, D, 30, 0, 60); for (const x of [-80, 100]) { box(g, 30, 20, 10, Gr, x, 0, 17); for (const s of [-4, 4]) box(g, 30, 2, 2, D, x + 24, s, 18, { ns: 1 }); } }
  else { box(g, 70, 22, 18, Gr, -10, 0, 21); for (const x of [-60, 50]) { upright(cyl(8, 26, 10), D, x, 0, 30, g); } box(g, 4, 4, 40, D, 0, 0, 50); }
  return g;
}
function towerBridgeDecor(L, k) { // Tower Bridge over five rows of the Thames: a span from each bank, a tall tower on each side, and the middle that lifts
  const x = colX(8) / Z, S = 0xd8cfb8, S2 = 0xc8bea6, Bl = 0x4a8ac8, deck = 0x5a5a62, top = BR_TOP, G = new THREE.Group(); G.position.z = L.top * Z; L.g.add(G); // everything sits on the water
  const TH = 190, WK = 150;                                                                   // tower height above the deck, and the high walkways
  if (k !== 2) { // a solid road span, down to the water
    box(G, 126, 42, top - 3, 0x6a7078, x, 0, (top - 3) / 2); box(G, 128, 42, 3, deck, x, 0, top - 1.5); box(G, 120, 42, 0.4, 0x4e4e56, x, 0, top + 0.2, { ns: 1 });
    for (const s of [-1, 1]) { box(G, 3, 42, 6, Bl, x + s * 63, 0, top + 3); box(G, 1, 34, top - 6, 0x3a3e46, x + s * 63.2, 0, (top - 6) / 2, { ns: 1 }); } }
  if (k === 1 || k === 3) { // a tower: two stone legs either side of the road, joined high up, with turrets and pointed roofs
    for (const s of [-1, 1]) { const lx = x + s * 84;
      lbox(L, G, 34, 34, 22, S2, lx, 0, 11); lbox(L, G, 30, 30, TH + top, S, lx, 0, (TH + top) / 2);                                // pier and leg
      for (let z = 40; z < TH; z += 30) for (const sy of [-1, 0, 1]) lbox(L, G, 5, 1, 12, 0x2a2a30, lx + sy * 9, -15.4, top + z);      // windows
      for (const tx of [-1, 1]) for (const ty of [-1, 1]) { lbox(L, G, 7, 7, 26, S, lx + tx * 13, ty * 13, top + TH + 13); const p = new THREE.Mesh(new THREE.ConeGeometry(5 * Z, 14 * Z, 4), lmat(L, 0x4a5a64)); p.rotation.set(PI / 2, PI / 4, 0); p.position.set((lx + tx * 13) * Z, ty * 13 * Z, (top + TH + 33) * Z); G.add(p); }
      const c = new THREE.Mesh(new THREE.ConeGeometry(17 * Z, 36 * Z, 4), lmat(L, 0x4a5a64)); c.rotation.set(PI / 2, PI / 4, 0); c.position.set(lx * Z, 0, (top + TH + 18) * Z); G.add(c);
      lbox(L, G, 1.4, 1.4, 14, 0xd4a017, lx, 0, top + TH + 42, { emissive: 0x4a3a00 }); }
    lbox(L, G, 138, 30, 34, S, x, 0, top + 92); lbox(L, G, 138, 31, 24, 0x2a2a30, x, 0, top + 68);                                      // the arch over the road
    for (const s of [-1, 1]) lbox(L, G, 138, 4, 4, Bl, x, s * 13, top + WK - 2);
    L.fadeAhead = 6; return; }
  if (k === 0 || k === 4) { // the blue suspension chains, swooping down from the tower to the bank
    const d = k === 0 ? 1 : -1; for (const s of [-1, 1]) { const ch = lbox(L, G, 4, 50, 4, Bl, x + s * 84, d * 4, top + 60); ch.rotation.x = d * 1.0; const hn = lbox(L, G, 2, 2, 40, Bl, x + s * 84, -d * 6, top + 22); }
    L.fadeAhead = 4; return; }
  // the middle row: high walkways overhead, and the two leaves that lift
  for (const z of [WK, WK + 10]) lbox(L, G, 150, 44, 5, Bl, x, 0, top + z); for (let dx = -70; dx <= 70; dx += 14) lbox(L, G, 1.4, 44, 10, Bl, x + dx, 0, top + WK + 5);
  const leaves = [-1, 1].map(s => { const h = new THREE.Group(); h.position.set(x * Z, s * 21 * Z, (top - 2) * Z); G.add(h);
    box(h, 126, 21, 4, deck, 0, -s * 10.5, 0); box(h, 120, 21, 0.4, 0x4e4e56, 0, -s * 10.5, 2.2, { ns: 1 }); for (const e of [-1, 1]) box(h, 3, 21, 6, Bl, e * 62, -s * 10.5, 3); box(h, 126, 1, 0.6, 0xffffff, 0, -s * 20.4, 2.5, { ns: 1 }); return [h, s]; });
  const bell = []; for (const s of [-1, 1]) bell.push(box(G, 4, 4, 4, 0x3a0a0a, x + s * 66, 0, top + 10, { m: { emissive: 0 } }));
  const full = new Set([7, 8, 9]); L.bridges = new Set(full); L.fadeAhead = 6;
  L.anim = t => { const c = (t % 16500) / 1000; // 0-9 s down, 9-10.5 bell, 10.5-12 lift, 12-15 up, 15-16.5 lower
    const up = c < 10.5 ? 0 : c < 12 ? (c - 10.5) / 1.5 : c < 15 ? 1 : 1 - (c - 15) / 1.5;
    leaves.forEach(([h, s]) => { h.rotation.x = -s * up * 1.2; });
    const warn = c >= 9 && Math.floor(t / 250) % 2 === 0; bell.forEach(b => b.material.emissive.setHex(warn ? 0xff2020 : 0));
    if (c >= 9 && c < 9.05 && state === 'play' && Math.abs(P.lane - L.i) < 6) sfx('chime');
    const open = up < 0.02; if (open && L.bridges.size !== 3) L.bridges = new Set(full); else if (!open && L.bridges.size) L.bridges = new Set(); }; // while lifted, the middle can't be crossed
}

THEME.london = {
  sky: 0xb8c4d0, hemi: [0xf0f4ff, 0x6a7a6a, 0.7], sun: [0xfff4e0, 0.66], grass: [0x6aae4a, 0x62a444, 0x4c8a36, 0x447f30], dirt: [0x8a7a6a, 0x6e6052],
  road: [0x55555c, 0x4e4e55], rail: [0x7a6a5a, 0x6e604f], sleeper: 0x5a4a3a, water: ['#5a7a8a', '#4e6e7e', '#446472'], flowers: [0xc8102e, 0xffffff, 0x1a3a8a, 0xffd23f],
  obstacle: k => k === 3 ? LdnLamp() : k === 1 ? PlaneTree() : Tree(k % 3), car: () => { const r = rand(); return r < 0.55 ? BlackCab() : r < 0.75 ? MailVan() : Car(); },
  police: () => PoliceCar('london'), truck: L => L && ldnCh(L.i) === 'D' && rand() < 0.5 ? GuardsMarch() : DoubleDecker(), train: TubeTrain, floater: Riverboat, roller: () => BlackCab(),
  maze: true, course: i => ldnRow(i).type, courseLen: LDN_LEN, dress: ldnDress, groundCols: ldnGround, backRow: L => ground(L, 0x7cb85a, 0x5f9e44), busy: 1.4, extraCars: i => i < 20 ? 0 : i < 80 ? 1 : 2, // London traffic builds up the further you go
  bridges: true, bridgeModel: LdnBridgeSeg, bridgeColsFor: i => { const r = LDN_COURSE[i]; return !r || r.type !== 'river' ? [] : r.wk === -1 ? [8] : r.tower ? [7, 8, 9] : [5, 6]; },
  grabber: GiantPigeon, startScene: BuckinghamPalace, trainMsg: 'tubeComing', boss: TowerBoss, bossScale: 1, shot: Raven, shotKind: 'raven', exitOpen: true,
  gapCol: 0xffffff, exitCss: '#c8102e', exitGlow: [0x4a0a10, 0x9a1020, 0xe0304a], exitBlock: [0xcfc4a8, 0xbdb194, 0x7cb85a], back: [0x7cb85a, 0x5f9e44, 0xcfc4a8, 0xbdb194],
  why: { car: ['BEEP BEEP!', 'Run over by a black cab'], cab: ['BEEP BEEP!', 'Run over by a black cab'], mail: ['SPLAT!', 'Run over by a Royal Mail van'], bus: ['SPLAT!', 'Flattened by a double-decker bus'], guards: ['LEFT, RIGHT!', 'Trampled by the Royal Guards'], train: ['MIND THE GAP!', 'Hit by a train'], drown: ['SPLASH!', 'You fell into the Thames'], swept: ['WHOOSH!', 'The riverboat carried you away'], police: ['NEE-NAW!', 'Run down by a police car'], eagle: ['GOTCHA!', 'Too slow! A Trafalgar pigeon grabbed you'], raven: ['CAW!', 'A Tower raven swooped on you'] },
};
THEME.savanna = {
  sky: 0xf3c98a, hemi: [0xfff3dc, 0xb39a5a, 0.68], sun: [0xfff0c8, 0.8], grass: [0xd9c25a, 0xd0b852, 0xb39a40, 0xa8903a], dirt: [0xa0703a, 0x86602f],
  road: [0xb98a52, 0xae8049], rail: [0x9a8060, 0x8a7254], sleeper: 0x5a3a22, water: ['#5aa6b8', '#4a92a4', '#3a7e90'], flowers: [0xc9b04a, 0xe0c860, 0xffffff, 0xd96a2a], bank: 0xb98a52,
  obstacle: k => SavannaThing(k), car: () => { const r = rand(); return r < 0.4 ? OpenSafari() : r < 0.7 ? PopTop() : SafariVan(); }, truck: () => rand() < 0.5 ? OverlandTruck() : Stampede(), train: AfricaTrain, floater: Log,
  police: () => PoliceCar('savanna'), policeMsg: 'wardenComing', noLines: true, tufts: true, riverPairs: true, stones: SteppingStone, waterfall: true, lightning: true, grabber: GrabVulture, startScene: WateringHole,
  why: { police: ['WEE-OO!', 'Run down by the game wardens'], train: ['CHOO CHOO!', 'Hit by the passenger train'], swept: ['WHOOSH!', 'The log carried you over the waterfall'], drown: ['SPLASH!', 'You fell into the river'], eagle: ['GOTCHA!', 'Too slow! A vulture grabbed you'] },
};
THEME.venice = {
  sky: 0x9fd0f0, hemi: [0xffffff, 0xc9b8a0, 0.66], sun: [0xfff3dc, 0.74], grass: [0xd9cfbd, 0xd0c6b3, 0xb8ae9a, 0xaea490], dirt: [0x9a8e7a, 0x847a68],
  road: [0x8e8a84, 0x847f79], rail: [0x9aa0a8, 0x8a9098], sleeper: 0x6b7078, water: ['#3aa39a', '#2f8e88', '#257a76'], flowers: [0xd62828, 0xffffff, 0x3ccf6e, 0xf2c230], bank: 0xe8e0d0,
  obstacle: k => VeniceThing(k), car: () => rand() < 0.88 ? Vespa() : Tourists(), truck: () => rand() < 0.25 ? Tourists({ big: true }) : Vespa(), train: VeniceTrain, floater: Gondola,
  police: () => PoliceCar('venice'), policeMsg: 'carabinieriComing', noLines: true, bridges: true, monorail: true, grabber: Gull, startScene: SanMarco,
  why: { police: ['NEE-NAW!', 'Run down by the Carabinieri'], swept: ['WHOOSH!', 'The gondola carried you away'], drown: ['SPLASH!', 'You fell into the canal'], train: ['WHOOSH!', 'Hit by the high-speed train'], eagle: ['GOTCHA!', 'Too slow! A seagull grabbed you'] },
};
THEME.pyramid = {
  sky: 0x2a1e14, hemi: [0xffe6b8, 0x5a4026, 0.7], sun: [0xffd89a, 0.62], grass: [0xd9bf86, 0xd0b67c, 0xb39a62, 0xa8905a], dirt: [0xa8905a, 0x8a7448],
  road: [0xc9ac72, 0xbfa268], rail: [0xb39a62, 0xa8905a], sleeper: 0x6b5030, water: ['#8a1020', '#a0182a', '#6a0a18'], flowers: [0xe0c890, 0xc9a56a], bank: 0xc9a56a,
  startScene: PyramidStart, obstacle: k => PyramidThing(k), car: L => L && L.speed > W.walkCap ? (rand() < 0.5 ? Boulder() : ScarabSwarm()) : rand() < 0.5 ? Boulder() : MummyWalk(), truck: () => MummyWalk({ row: true }), train: () => MummyWalk({ row: true }), floater: FloatSkeleton, walkCap: 0.085, trap: VoidUnit, trapKind: 'void', trapChance: 0.3,
  maze: true, claw: false, grabber: Falcon, wall: GlyphWall, roller: Boulder, boss: PharaohBoss, shot: Scarab, shotKind: 'scarab', noLines: true,
  mix: { wall: 30, grass: 10, road: 24, river: 6, trap: 12 }, gapCol: 0xe8d4a0, exitCss: '#b8860b', exitGlow: [0x4a3000, 0x8a6000, 0xd0a020],
  exitBlock: [0xd9b77a, 0xc9a56a, 0x2b5fb8], back: [0xa8905a, 0x9a8450, 0xd9b77a, 0xc9a56a],
  why: { swept: ['WHOOSH!', 'The river of the dead carried you away'], drown: ['SPLASH!', 'You fell into the river of the dead'], eagle: ['GOTCHA!', 'Too slow! A falcon grabbed you'] },
};
THEME.nyc = {
  sky: 0x8fc4e8, hemi: [0xffffff, 0x9a9a9a, 0.66], sun: [0xfff6e6, 0.72], grass: [0xc9c6c0, 0xc2bfb9, 0x9a978f, 0x8f8c85], dirt: [0x6b6e74, 0x5a5d63],
  road: [0x3d4048, 0x34373e], rail: [0x5a5f68, 0x4c5058], sleeper: 0x3a3d44, water: ['#4a8a8a', '#3f7a7a', '#356a6a'], flowers: [0xe63946, 0xffd23f, 0xffffff, 0x2b8ff0],
  police: () => PoliceCar('nyc'), policeMsg: 'nypdComing', obstacle: k => NycProp('park', rand()), car: L => nycCar(L), truck: L => nycTruck(L), train: SubwayTrain, trainMsg: 'subwayComing', floater: Rowboat,
  roller: () => { const r = rand(); return r < 0.45 ? Carriage() : r < 0.75 ? Pedicab() : Bike(); },
  maze: true, course: i => nycRow(i).type, courseLen: NYC_LEN, dress: nycDress, groundCols: nycGround, backRow: nycBackRow, bridges: true, bridgeModel: BowBridge,
  busy: 1.3, trap: L => nycRow(L.i).ch === 'k' ? PileDriver() : SubwayGrate(), trapKind: L => nycRow(L.i).ch === 'k' ? 'pile' : 'grate', trapChance: 0.38,
  grabber: Falcon, boss: HarlemBoss, bossScale: 1, shot: Apple, shotKind: 'apple', shotArc: true, startScene: HarbourStart, exitOpen: true, bridgeCols: [5],
  gapCol: 0xffffff, exitCss: '#2a9d3a', exitGlow: [0x0a4a20, 0x16803a, 0x3ccf6e], exitBlock: [0x8a8478, 0x7d776c, 0x3c8f3c], back: [0x74ba52, 0x5f9e44, 0x8a8478, 0x7d776c],
  why: { eagle: ['SNATCHED!', 'Too slow! A red-tailed hawk grabbed you'], police: ['WEE-OO!', 'Run down by the NYPD'], drown: ['SPLASH!', 'You fell into the lake'], swept: ['WHOOSH!', 'The rowboat carried you away'] },
};
let BOSS = null;
let WID = 'meadow', W = THEME.meadow;

/* falling snow (winter) and floating space dust */
let flakes = null;
function setParticles(kind) {
  if (flakes) { scene.remove(flakes); flakes.geometry.dispose(); flakes.material.dispose(); flakes = null; }
  if (!kind) return;
  if (kind === 'rain') { flakes = makeRain(); scene.add(flakes); return; }
  const n = R1 ? 160 : 420, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) { pos[i] = rand() * 1700 - 850; pos[i + 1] = rand() * 2000 - 800; pos[i + 2] = rand() * 700; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snow = kind === 'snow', pal = { confetti: [0xff5d7a, 0xffe066, 0x5ad7ff, 0x7dff8a, 0xff9f1c, 0xffffff], sprinkles: [0xff5d9e, 0x5ad7ff, 0xffe066, 0xb388ff, 0xffffff], ash: [0x8a8a8a, 0x5a5a5a, 0xff7a1a] }[kind];
  if (pal) { const cs = new Float32Array(n * 3), c = new THREE.Color(); for (let i = 0; i < n * 3; i += 3) { c.setHex(pal[Math.floor(rand() * pal.length)]); cs[i] = c.r; cs[i + 1] = c.g; cs[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); }
  flakes = new THREE.Points(g, new THREE.PointsMaterial(pal ? { vertexColors: true, size: R1 ? 3 : 4.5, sizeAttenuation: false, transparent: true, opacity: 0.9 } : { color: snow ? 0xffffff : 0xcfe6ff, size: snow ? (R1 ? 3 : 5) : 2.5, sizeAttenuation: false, transparent: true, opacity: snow ? 0.95 : 0.75 }));
  if (pal) snow || (flakes.userData.snow = true);
  flakes.userData.snow = snow; flakes.frustumCulled = false; scene.add(flakes);
}
function updateParticles(dt) {
  if (!flakes) return;
  const p = flakes.geometry.attributes.position, a = p.array, snow = flakes.userData.snow;
  if (flakes.userData.rain) { for (let i = 0; i < a.length; i += 6) { a[i + 2] -= 1.1 * dt; a[i + 5] -= 1.1 * dt; if (a[i + 2] < 0) { a[i + 2] += 700; a[i + 5] += 700; } } p.needsUpdate = true; flakes.position.set(camT.x, camT.y, 0); return; }
  for (let i = 0; i < a.length; i += 3) {
    if (snow) { a[i + 2] -= 0.09 * dt; a[i] += Math.sin(gt * 0.001 + i) * 0.03 * dt; if (a[i + 2] < 0) a[i + 2] += 700; }
    else { a[i + 2] += 0.012 * dt; if (a[i + 2] > 700) a[i + 2] -= 700; }
  }
  p.needsUpdate = true; flakes.position.set(camT.x, camT.y, 0);
}

/* ================= lanes ================= */
let lanes = [], deco = [], maxLane = 0;
function canType(i) { // Cannery rows. A box wall is never next to another wall, and every other row is open from side to side, so the maze can always be solved.
  if (W.course) return W.course(i); // a fixed, hand-made route
  if (i < 3) return 'grass';
  if (SPD && SPD.exit && i >= SPD.goal - 10) return ['grass', 'road', 'grass', 'road', 'road', 'grass', 'road', 'grass', 'road', 'grass'][i - (SPD.goal - 10)]; // boss area: rolling cans between open rows
  const p = lanes[i - 1] && lanes[i - 1].type, p2 = lanes[i - 2] && lanes[i - 2].type, block = p === 'wall' || p === 'press', block2 = p2 === 'wall' || p2 === 'press';
  const mix = W.mix || { wall: 28, grass: 9, road: 20, belt: 13, press: 16 };
  const w = Object.entries(mix).map(([k, v]) => [k, k === 'wall' ? (block ? 0 : block2 ? v * 0.57 : v) : k === 'press' ? (i > 5 && !block ? (block2 ? v * 0.56 : v) : 0) : k === 'grass' ? v : p === k ? v * 0.3 : v]);
  let s = w.reduce((a, b) => a + b[1], 0) * rand(), t = 'grass';
  for (const [k, v] of w) { if ((s -= v) < 0) { t = k; break; } }
  if (t === 'road' && p === 'road' && p2 === 'road') t = 'grass';
  if (SPD && SPD.exit && i === SPD.goal - 11 && (t === 'wall' || t === 'press')) t = 'grass';
  return t;
}
function pickType(i) {
  if (i < 3) return 'grass';
  if (W.fixedType) { const f = W.fixedType(i); if (f) return f; } // London's landmarks and the Thames sit on fixed rows
  const d = Math.min(i / 120, 1), p = lanes[i - 1] && lanes[i - 1].type, p2 = lanes[i - 2] && lanes[i - 2].type;
  if (p === 'road' && p2 !== 'road' && rand() < 0.45) return 'road';
  const w = [['grass', (30 - 10 * d) * (W.bridges ? 1.5 : 1)], ['road', (33 + 6 * d) * (W.bridges ? 0.6 : 1)], ['rail', i > 6 ? 12 : 0]];
  if (WID === 'space') w.push(['crater', i > 4 ? 13 : 0], ['rocket', i > 6 ? 11 : 0]); else w.push(['river', i > 4 && !W.noRiver ? (W.bridges ? 18 : 14) : 0]);
  let s = w.reduce((a, b) => a + b[1], 0) * rand(), t = 'grass';
  for (const [k, v] of w) { if ((s -= v) < 0) { t = k; break; } }
  if (W.police && i > 8 && t === 'rail' && rand() < (W.policeRate || 0.15)) t = 'chase'; // some of the 'empty lane' rows are police chases instead of trains
  if (W.riverPairs && p === 'river' && p2 !== 'river' && rand() < 0.5) return 'river'; // a wide river: two rows side by side
  if ((t === 'river' || t === 'crater' || t === 'rocket' || t === 'chase') && p === t) t = 'grass';
  if (t === 'rail' && p === 'rail' && rand() < 0.6) t = 'grass';
  return t;
}
function ground(L, cMid, cSide, depth = 14) {
  const top = L.top;
  const m = new THREE.Mesh(geo(HALF_U * 2, U, depth), mat(cMid)); m.position.z = (top - depth / 2) * Z; m.receiveShadow = true; L.g.add(m);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(geo(820, U, depth), mat(cSide)); sd.position.set(s * (HALF_U + 410) * Z, 0, (top - depth / 2) * Z); sd.receiveShadow = true; L.g.add(sd); }
}
function blocked(L, c) { return L.occ.has(c) || (L.holes && L.holes.has(c)); }
function addCoin(L, avoid) {
  if (rand() > 0.17) return;
  let c, n = 0;
  do { c = mode === 'arcade' ? MID + Math.floor(rand() * 7) - 3 : 1 + Math.floor(rand() * (COLS - 2)); n++; } while ((blocked(L, c) || c === avoid) && n < 20);
  if (blocked(L, c)) return;
  const coin = Coin(); coin.position.set(colX(c), 0, (L.top + 10) * Z); L.g.add(coin); L.coins.set(c, coin);
}
function obstacleKind() { const r = rand(); return r < 0.15 ? 3 : r < 0.45 ? 1 : r < 0.62 ? 2 : 0; }
function makeLane(i) {
  W.curLane = i;
  rnd = MPG ? mulberry(seedOf(MPG.seed, i + 5000)) : W.course ? mulberry(seedOf(4242, i + 77)) : Math.random; // a fixed route is the same every game
  const ex = SPD && SPD.exit;
  const type = i < 0 && W.volcano && i >= -2 ? 'lava' : ex && i === SPD.goal ? 'exit' : ex && i > SPD.goal ? 'backwall' : i < 0 || TUT || (SPD && i >= SPD.goal) ? 'grass' : W.maze ? canType(i) : pickType(i);
  const L = { i, type, top: TOP[type], g: new THREE.Group(), occ: new Set(), coins: new Map(), items: [], on: true };
  L.g.position.y = i * LW;
  const d = Math.min(Math.max(i, 0) / 120, 1), G = W.groundCols ? W.groundCols(i) : W.grass;
  if (type === 'grass' || type === 'crater' || type === 'wall') {
    ground(L, i & 1 ? G[0] : G[1], i & 1 ? G[2] : G[3]);
    let n, allowed = c => true;
    if (i < 0) { n = 6 + Math.floor(rand() * 5); if (W.volcano || W.base) { n = 4; allowed = c => Math.abs(c - MID) > 5; } if (W.startScene) n = i > -3 ? 3 : 0; }
    else if (i === 0) { n = 3; allowed = c => c < 5 || c > 11; }
    else if (i < 3) { n = Math.floor(rand() * 3); allowed = c => c !== MID; }
    else n = mode === 'arcade' ? 1 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * (3 + 2 * d));
    if (TUT && i >= 0) allowed = c => c < MID - 3 || c > MID + 3;
    if (SPD && i >= SPD.goal) { n = i === SPD.goal ? 0 : 3; allowed = c => Math.abs(c - MID) > 4; }
    if (W.maze && i >= 0 && !TUT && W.course) { n = 0; W.dress(L); } // the city streets are dressed by the route
    else if (W.maze && i >= 0 && !TUT) {
      n = 0; // open factory floor: nothing in the way
      if (SPD && SPD.exit && i >= SPD.goal - 9 && i <= SPD.goal - 2) { n = 3 + Math.floor(rand() * 2); allowed = c => c > 0 && c < COLS - 1; } // crates to hide behind (rows are never closed off)
      if (type === 'wall') { // a row of stacked boxes with 1 to 3 gaps; gaps tend to be far from the last wall's gaps so you zig-zag
        let prev = null; for (let k = 1; k <= 5; k++) { const q = lanes[i - k]; if (q && q.gaps) { prev = q.gaps; break; } }
        // every wall has at least two separate ways through, far enough apart that one hazard can't block both
        const gaps = new Set(), starts = [], ng = 2 + (rand() < 0.3 ? 1 : 0);
        for (let tries = 0; starts.length < ng && tries < 80; tries++) {
          const c = 1 + Math.floor(rand() * (COLS - 2));
          if (starts.some(x => Math.abs(x - c) < 4) || (prev && tries < 40 && [...prev].some(x => Math.abs(x - c) < 4))) continue;
          starts.push(c); gaps.add(c); if (rand() < 0.35 && c + 1 < COLS - 1) gaps.add(c + 1);
        }
        for (const c of [3, 13, MID]) if (starts.length < 2 && !starts.some(x => Math.abs(x - c) < 4)) { starts.push(c); gaps.add(c); }
        L.gaps = gaps;
        for (let c = 0; c < COLS; c++) if (!gaps.has(c)) { L.occ.add(c); const o = (W.wall || WallCrate)(); o.position.set(colX(c), 0, L.top * Z); L.g.add(o); }
        for (const c of gaps) box(L.g, 30, 30, 0.4, W.gapCol || 0xffc233, colX(c) / Z, 0, L.top + 0.2, { ns: 1, m: { transparent: true, opacity: 0.35 } });
      }
    }
    if (type === 'crater') { // space: holes you can fall into
      L.holes = new Set(); const nh = 2 + Math.floor(rand() * (2 + 2 * d));
      for (let k = 0, tries = 0; k < nh && tries < 40; tries++) { const c = 1 + Math.floor(rand() * (COLS - 2)); if (L.holes.has(c)) continue; L.holes.add(c); k++; const cr = Crater(); cr.position.set(colX(c), 0, L.top * Z); L.g.add(cr); }
      n = Math.floor(rand() * 2);
    }
    if (W.landmark && i >= 0 && !TUT) { const lm = W.landmark(i); if (lm) { lm.build(L); n = lm.n; } } // a landmark takes its tiles first
    for (let k = 0, tries = 0; k < n && tries < 60; tries++) {
      const c = Math.floor(rand() * COLS);
      if (blocked(L, c) || !allowed(c)) continue;
      if (lanes[i - 1] && lanes[i - 1].still && lanes[i - 1].stoneCols.includes(c)) continue; // keep the spot past each stepping stone clear
      if (lanes[i - 1] && lanes[i - 1].bridges && lanes[i - 1].bridges.has(c)) continue; // and the end of every bridge
      if (lanes[i - 1] && lanes[i - 1].gaps && lanes[i - 1].gaps.has(c) && !W.maze) continue; // and the way out of an arch
      if (W.keepClear && W.keepClear(i).includes(c)) continue;                          // and the way into the next row's arch
      L.occ.add(c); k++;
      const o = W.obstacle(obstacleKind());
      o.position.set(colX(c), 0, L.top * Z); L.g.add(o);
    }
    if ((!W.course || i < 0) && !W.forest) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) if (rand() < 0.75) { const t = W.obstacle(rand() < 0.5 ? 1 : 0); t.position.set(s * (HALF_U + 21 + 42 * k) * Z, (rand() - 0.5) * 8, L.top * Z); L.g.add(t); }
    if (save.fancy) for (let k = 0; k < 4; k++) { const fx = (Math.random() - 0.5) * HALF_U * 2, c = colOf(fx * Z); if (blocked(L, c)) continue; box(L.g, 2, 2, 2.4, W.flowers[k], fx, (Math.random() - 0.5) * 30, L.top + 1.2, { ns: 1, m: WID === 'space' ? { emissive: 0x335566 } : undefined }); }
    if (W.tufts) for (let k = 0; k < 9; k++) { const tx = (rand() - 0.5) * HALF_U * 2, c = colOf(tx * Z); if (blocked(L, c)) continue; const tf = GrassTuft(); tf.position.set(tx * Z, (rand() - 0.5) * 30 * Z, L.top * Z); L.g.add(tf); }
    if (W.tumble && i > 2 && rand() < 0.3) { L.tumble = Tumbleweed(); L.tdir = rand() < 0.5 ? 1 : -1; L.tumble.position.set((rand() - 0.5) * 1400, (rand() - 0.5) * 20, (L.top + 8) * Z); L.g.add(L.tumble); }
    if (i >= 0) addCoin(L);
    if (SPD && i === SPD.goal) { L.banner = FinishBanner(); L.banner.position.z = L.top * Z; L.g.add(L.banner); }
  } else if (type === 'road') {
    ground(L, W.road[0], W.road[1]);
    if (W.noLines) { for (let k = 0; k < 10; k++) box(L.g, 6 + Math.floor(rand() * 8), 3 + Math.floor(rand() * 3), 0.3, W.road[1], (rand() - 0.5) * 1400, (rand() - 0.5) * 28, 0.15, { ns: 1 }); } // ruts and stones instead of lines
    else if (lanes[i - 1] && lanes[i - 1].type === 'road') for (let x = -740; x <= 740; x += 56) box(L.g, 24, 1.6, 0.4, W.glow || 0xf3f3f3, x, -U / 2, 0.2, { ns: 1, rs: 1, m: W.glow ? { emissive: 0x1a6a88 } : undefined });
    else if (!W.noLines) box(L.g, HALF_U * 2 + 1640, 1.4, 0.4, W.glow || 0x6b7080, 0, -(U / 2 - 1), 0.2, { ns: 1, m: W.glow ? { emissive: 0x1a6a88 } : undefined });
    if (W.bank) for (const y of [-1, 1]) if (!lanes[i + y] || lanes[i + y].type !== 'road') { for (let x = -760; x <= 760; x += 38) box(L.g, 30 + Math.floor(rand() * 7), 3, 2 + Math.floor(rand() * 2), W.bank, x, y * (U / 2 - 1.5), 0.8, { ns: 1, rs: 1 }); }
    L.dir = W.oneWay || (rand() < 0.5 ? 1 : -1);
    const truck = rand() < 0.3, n = (truck ? 2 : 2 + (rand() < 0.4 + 0.3 * d ? 1 : 0)) + (W.busy ? 1 + (!truck && rand() < 0.5 ? 1 : 0) : 0) + (W.extraCars ? W.extraCars(i) : 0);
    L.speed = (truck ? 0.09 : 0.11 + rand() * 0.09) * (1 + 0.7 * d) * (W.busy || 1);
    const bossRow = W.maze && !W.course && SPD && SPD.exit && i >= SPD.goal - 10;
    if (bossRow) L.speed = 0.13 + rand() * 0.06;
    if (W.walkCap && truck) L.speed = Math.min(L.speed, W.walkCap); // walkers never sprint
    const proto = bossRow ? (W.roller || RollingCan) : truck ? W.truck : W.car, items = [];
    for (let k = 0; k < n; k++) { const v = proto(L); if (L.dir < 0) v.rotation.z = PI; v.userData.people = peopleOf(v); items.push(v); L.g.add(v); }
    L.wrap = (W.roadWrap || HALF_U + 160) * Z + items[0].userData.len / 2;
    const span = 2 * L.wrap / n, off = rand() * span;
    items.forEach((v, k) => { v.position.set(-L.wrap + off + k * span + (rand() - 0.5) * span * 0.35, 0, L.top * Z); if (MPG) v.position.x = wrapX(v.position.x + L.dir * L.speed * gt, L.wrap); });
    L.items = items; L.kind = truck ? 'truck' : 'car';
    addCoin(L);
  } else if (type === 'rail' || type === 'chase') {
    const chase = type === 'chase';
    ground(L, chase ? W.road[0] : W.rail[0], chase ? W.road[1] : W.rail[1]);
    L.lightMat = new THREE.MeshLambertMaterial({ color: 0x5a1010, emissive: 0x000000 });
    if (chase) { // an empty road with flashing beacons: a police car is about to race through
      L.lightMat2 = new THREE.MeshLambertMaterial({ color: 0x10205a, emissive: 0x000000 });
      for (const y of [-1, 1]) for (let x = -760; x <= 760; x += 20) box(L.g, 10, 2, 0.4, (x / 20) & 1 ? 0xffc233 : 0x1d1d26, x, y * (U / 2 - 1.5), 0.2, { ns: 1 });
      for (let x = -740; x <= 740; x += 56) box(L.g, 24, 1.6, 0.4, 0xffffff, x, 0, 0.2, { ns: 1 });
      for (const c of [2, 8, 14]) { const bx = (colX(c) + LW / 2) / Z;
        box(L.g, 2, 2, 22, 0x6b7a88, bx, 19, L.top + 11); box(L.g, 9, 4, 3, 0x2a2a2a, bx, 19, L.top + 23);
        box(L.g, 4, 1, 3.4, 0, bx - 2.4, 16.8, L.top + 25, { mat: L.lightMat, ns: 1 }); box(L.g, 4, 1, 3.4, 0, bx + 2.4, 16.8, L.top + 25, { mat: L.lightMat2, ns: 1 }); }
    } else if (WID === 'space') { // shuttle runway
      for (let x = -740; x <= 740; x += 46) box(L.g, 18, 2, 0.5, 0xffffff, x, 0, L.top + 0.25, { ns: 1, m: { emissive: 0x666666 } });
      for (const y of [-1, 1]) for (let x = -760; x <= 760; x += 64) box(L.g, 3, 3, 1.2, 0x5ad7ff, x, y * 18, L.top + 0.6, { ns: 1, m: { emissive: 0x1a7aa8 } });
    } else if (W.monorail) { // one sleek concrete beam on pillars
      box(L.g, HALF_U * 2 + 1640, 12, 8, 0xd9dde2, 0, 0, L.top + 4); box(L.g, HALF_U * 2 + 1640, 12.4, 1.4, 0x8a9098, 0, 0, L.top + 1, { ns: 1 }); L.stand = 8;
    } else if (W.railStyle === 'tubing') { // a snow-tubing lane: packed snow between two berms, with marker poles
      box(L.g, HALF_U * 2 + 1640, 30, 0.3, 0xc9dcec, 0, 0, L.top + 0.15, { ns: 1 }); for (const y of [-1, 1]) { box(L.g, HALF_U * 2 + 1640, 4, 4, 0xffffff, 0, y * 17, L.top + 2, { rs: 1 });
        for (let x = -740; x <= 740; x += 56) box(L.g, 1.4, 1.4, 12, (x / 56) % 2 ? 0x1d5fd8 : 0xe63946, x, y * 17, L.top + 8, { ns: 1 }); }
      L.stand = 0;
    } else if (W.railStyle === 'trail') { // a trampled path with giant footprints
      for (let x = -520; x <= 520; x += 80) for (const y of [-8, 8]) { const fx = x + (y > 0 ? 40 : 0); box(L.g, 16, 12, 0.5, 0x3e2a18, fx, y, L.top + 0.3, { ns: 1 }); for (const tt of [-4.5, 0, 4.5]) box(L.g, 6, 3, 0.5, 0x3e2a18, fx + 11, y + tt * 1.1, L.top + 0.3, { ns: 1 }); }
      L.stand = 0;
    } else if (W.railStyle === 'coaster') { // a coaster track on white trestles
      for (let x = -620; x <= 620; x += 18) box(L.g, 4, 26, 2, 0xffffff, x, 0, L.top + 7, { ns: 1, rs: 1 });
      for (let x = -620; x <= 620; x += 54) for (const y of [-11, 11]) box(L.g, 2.4, 2.4, 7, 0xffffff, x, y, L.top + 3.5, { rs: 1 });
      for (const y of [-9, 9]) box(L.g, HALF_U * 2 + 1640, 3, 3, 0xe63946, 0, y, L.top + 9, { rs: 1 }); L.stand = 10;
    } else {
      for (let x = -620; x <= 620; x += 26) box(L.g, 5, 34, 1.2, W.sleeper2 && (x / 26) & 1 ? W.sleeper2 : W.sleeper, x, 0, L.top + 0.6, { ns: 1, rs: 1 });
      for (const y of [-9, 9]) box(L.g, HALF_U * 2 + 1640, 2, 2, W.railTop || 0xb8c4cc, 0, y, L.top + 2, { rs: 1 }); L.stand = 2;
    }
    if (!chase) for (const c of [2, 8, 14]) {
      box(L.g, 2, 2, 22, 0x6b7a88, colX(c) / Z, 19, L.top + 11);
      box(L.g, 6, 4, 7, 0x2f3740, colX(c) / Z, 19, L.top + 24);
      box(L.g, 3.4, 1, 3.4, 0, colX(c) / Z, 16.7, L.top + 24, { mat: L.lightMat, ns: 1 });
    }
    L.dir = W.oneWay || (rand() < 0.5 ? 1 : -1);
    L.train = chase ? W.police() : W.train(); L.train.userData.people = peopleOf(L.train); L.train.visible = false; if (L.dir < 0) L.train.rotation.z = PI;
    L.train.position.z = L.top * Z; L.g.add(L.train);
    L.rng = MPG ? mulberry(seedOf(MPG.seed, i, 7)) : Math.random;
    L.next = (MPG ? 0 : gt) + 1500 + L.rng() * 5000; L.warn = false; L.active = false;
    if (MPG) while (trainEnd(L) < gt) L.next = trainEnd(L) + (chase ? 1800 + L.rng() * 3200 : 2500 + L.rng() * 5500);
    addCoin(L);
  } else if (type === 'lava') { // rainforest: glowing magma river in front of the volcano (can't be crossed)
    const tex = new THREE.CanvasTexture(W.base ? plasmaCanvas() : lavaCanvas()); tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(10, 1);
    L.tex = tex; L.waterMat = new THREE.MeshBasicMaterial({ map: tex });
    const w = new THREE.Mesh(new THREE.PlaneGeometry((HALF_U * 2 + 1640) * Z, LW), L.waterMat); w.position.z = L.top * Z; L.g.add(w); L.water = w;
    L.dir = i % 2 ? 1 : -1; L.speed = 0.02;
    for (let k = 0; k < 9; k++) { const c = box(L.g, 10 + rand() * 12, 6 + rand() * 8, 2, W.base ? 0x8a8a9c : 0x3a2420, (rand() - 0.5) * 1500, (rand() - 0.5) * 24, L.top + 0.6, { ns: 1 }); c.rotation.z = rand(); L.items.push(c); }
  } else if (type === 'rocket') { // space: launch pads
    ground(L, 0x4a4f66, 0x3a3e52);
    for (const y of [-1, 1]) for (let x = -760; x <= 760; x += 16) box(L.g, 8, 2, 0.4, (x / 16) & 1 ? 0xffc233 : 0x1d1d26, x, y * (U / 2 - 1.5), 0.2, { ns: 1 });
    L.pads = []; // every column is a launch pad: time your crossing!
    for (let c = 0; c < COLS; c++) {
      const ring = new THREE.MeshLambertMaterial({ color: 0x552222, emissive: 0 });
      upright(cyl(17, 1.2, 14), 0x6b7088, colX(c) / Z, 0, L.top + 0.6, L.g);
      upright(cyl(13, 1.4, 14), 0, colX(c) / Z, 0, L.top + 0.7, L.g, { mat: ring, ns: 1 });
      upright(cyl(8, 1.6, 12), 0x1d1f2a, colX(c) / Z, 0, L.top + 0.8, L.g, { ns: 1 });
      const rk = Rocket(); rk.visible = false; rk.position.set(colX(c), 0, L.top * Z); L.g.add(rk);
      const prng = MPG ? mulberry(seedOf(MPG.seed, i, c, 9)) : Math.random, pd = { c, ring, rk, phase: 'idle', rng: prng, t: (MPG ? 0 : gt) + 900 + prng() * 6500 };
      if (MPG) while (pd.t + 2900 < gt) pd.t += 2900 + 2500 + pd.rng() * 6500;
      L.pads.push(pd);
    }
    addCoin(L);
  } else if (type === 'belt') { // conveyor belt: you can stand on it, but it carries you sideways
    ground(L, 0x5a6270, 0x4c5462);
    const tex = new THREE.CanvasTexture(beltCanvas()); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(24, 1);
    L.tex = tex; L.waterMat = new THREE.MeshLambertMaterial({ map: tex });
    const w = new THREE.Mesh(new THREE.PlaneGeometry((HALF_U * 2 + 1640) * Z, (U - 8) * Z), L.waterMat); w.position.z = (L.top + 0.3) * Z; w.receiveShadow = true; L.g.add(w); L.water = w;
    for (const y of [-1, 1]) { box(L.g, HALF_U * 2 + 1640, 3, 3, 0xffc233, 0, y * (U / 2 - 2.5), L.top + 1.5, { rs: 1 }); for (let x = -740; x <= 740; x += 60) box(L.g, 4, 4, 6, 0x3a3d44, x, y * (U / 2 - 2.5), L.top - 1, { ns: 1 }); }
    L.dir = W.oneWay || (rand() < 0.5 ? 1 : -1); L.speed = (0.035 + rand() * 0.03) * (1 + 0.3 * d);
    tex.repeat.x = L.dir > 0 ? 24 : -24;
    for (let k = 0; k < 7; k++) { const m = W.beltItem ? W.beltItem() : canMesh(5, 10, CAN_COLS[Math.floor(rand() * 6)]); m.position.set((rand() - 0.5) * 1600, (rand() - 0.5) * 18 * Z, (L.top + 0.4) * Z); L.g.add(m); L.items.push(m); }
    addCoin(L);
  } else if (type === 'press') { // a wall of machines; the only ways through are stamping presses you have to time
    ground(L, 0x9aa0aa, 0x7d828c);
    L.pads = [];
    let prev = null; for (let k = 1; k <= 5; k++) { const q = lanes[i - k]; if (q && q.gaps) { prev = q.gaps; break; } }
    const cols = [], np = 2 + (rand() < 0.3 ? 1 : 0); // at least two presses to choose from
    for (let tries = 0; cols.length < np && tries < 80; tries++) {
      const c = 1 + Math.floor(rand() * (COLS - 2));
      if (cols.some(x => Math.abs(x - c) < 4) || (prev && tries < 40 && [...prev].some(x => Math.abs(x - c) < 4))) continue;
      cols.push(c);
    }
    for (const c of [3, 13, MID]) if (cols.length < 2 && !cols.some(x => Math.abs(x - c) < 4)) cols.push(c);
    L.gaps = new Set(cols);
    L.kill = W.pressKind || 'stamp';
    const housing = new Set(); cols.forEach(c => { housing.add(c - 1); housing.add(c + 1); });
    for (let c = 0; c < COLS; c++) {
      if (L.gaps.has(c)) continue;
      L.occ.add(c);
      if (!housing.has(c)) { if (W.wall) { const o = W.wall(); o.position.set(colX(c), 0, L.top * Z); L.g.add(o); } else { box(L.g, 42, 38, 16, c % 2 ? 0x646c7a : 0x5a6270, colX(c) / Z, 0, L.top + 8); box(L.g, 42.4, 38.4, 4, 0xffc233, colX(c) / Z, 0, L.top + 3); box(L.g, 16, 1, 6, 0x2a2c33, colX(c) / Z, -19.2, L.top + 10, { ns: 1 }); } }
    }
    for (const c of cols) {
      const u = (W.press || PressUnit)(); u.position.set(colX(c), 0, L.top * Z); L.g.add(u);
      const prng = MPG ? mulberry(seedOf(MPG.seed, i, c, 11)) : Math.random;
      L.pads.push({ c, u, rng: prng, t: 600 + prng() * 4000, bt: 0 });
    }
  } else if (type === 'trap') { // an open row with trapdoors: the candles flicker, then the doors open under you
    ground(L, i & 1 ? G[0] : G[1], i & 1 ? G[2] : G[3]);
    L.pads = []; L.kill = typeof W.trapKind === 'function' ? W.trapKind(L) : W.trapKind || 'trap';
    for (let c = 0; c < COLS; c++) {
      if (rand() > (W.trapChance || 0.45)) continue;
      const u = (W.trap || TrapUnit)(L); u.position.set(colX(c), 0, L.top * Z); L.g.add(u);
      const prng = MPG ? mulberry(seedOf(MPG.seed, i, c, 13)) : Math.random;
      L.pads.push({ c, u, rng: prng, t: 500 + prng() * 4500, bt: 0 });
    }
    addCoin(L);
  } else if (type === 'exit' && W.exitOpen) { // a wide-open gate: the whole row is EXIT, nothing in the way
    ground(L, 0x7cc25a, 0x5f9e44);
    L.exits = new Set(); for (let c = 1; c < COLS - 1; c++) L.exits.add(c);
    for (const c of L.exits) { const tl = new THREE.Mesh(new THREE.PlaneGeometry(36 * Z, 30 * Z), new THREE.MeshLambertMaterial({ map: exitTex(), emissive: W.exitGlow ? W.exitGlow[0] : 0x0a4a20 })); tl.position.set(colX(c), 0, (L.top + 0.3) * Z); L.g.add(tl); }
    for (const c of [0, COLS - 1]) { L.occ.add(c); box(L.g, 30, 30, 34, 0x8a8478, colX(c) / Z, 0, L.top + 17); box(L.g, 34, 34, 4, 0x6b665c, colX(c) / Z, 0, L.top + 36); upright(cyl(5, 8, 12), 0xfff3c0, colX(c) / Z, 0, L.top + 42, L.g, { m: { emissive: 0x8a7a30 }, ns: 1 }); }
    const signMat = new THREE.MeshLambertMaterial({ map: exitTex(), emissive: W.exitGlow ? W.exitGlow[1] : 0x16803a, side: THREE.DoubleSide });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(120 * Z, 36 * Z), signMat); sign.rotation.x = PI / 2; sign.position.set(0, 14 * Z, (L.top + 66) * Z); L.g.add(sign); L.sign = sign;
    for (const x of [-64, 64]) box(L.g, 4, 4, 82, 0x2a2c33, x, 14, L.top + 41, { ns: 1 });
  } else if (type === 'exit') { // the end: machines all along the row, and a doorway of green EXIT tiles
    ground(L, 0x8d929b, 0x747983);
    const a = 1 + Math.floor(rand() * 4), b = COLS - 3 - Math.floor(rand() * 4); // two EXIT doorways, one on each side
    L.exits = new Set([a, a + 1, b, b + 1]);
    for (let c = 0; c < COLS; c++) {
      if (L.exits.has(c)) { const tl = new THREE.Mesh(new THREE.PlaneGeometry(36 * Z, 30 * Z), new THREE.MeshLambertMaterial({ map: exitTex(), emissive: W.exitGlow ? W.exitGlow[0] : 0x0a4a20 })); tl.position.set(colX(c), 0, (L.top + 0.3) * Z); L.g.add(tl); continue; }
      L.occ.add(c);
      const eb = W.exitBlock || [0x5a6270, 0x646c7a, 0xffc233];
      box(L.g, 42, 36, 18, c % 2 ? eb[0] : eb[1], colX(c) / Z, 0, L.top + 9); box(L.g, 42.4, 36.4, 4, eb[2], colX(c) / Z, 0, L.top + 3);
      box(L.g, 14, 1, 6, 0x1d1d26, colX(c) / Z, -18.2, L.top + 12, { ns: 1 }); box(L.g, 4, 1.2, 4, c % 3 ? 0x3ccf6e : 0xff2a2a, colX(c) / Z + 4, -18.4, L.top + 12, { ns: 1, m: { emissive: c % 3 ? 0x0a5a20 : 0x5a0000 } });
    }
    const signMat = new THREE.MeshLambertMaterial({ map: exitTex(), emissive: W.exitGlow ? W.exitGlow[1] : 0x16803a, side: THREE.DoubleSide });
    for (const dc of [a, b]) { // a sign over each doorway
      const mx = (colX(dc) + LW / 2) / Z;
      for (const x of [mx - 44, mx + 44]) box(L.g, 4, 4, 50, 0x2a2c33, x, 6, L.top + 25);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(80 * Z, 28 * Z), signMat);
      sign.rotation.x = PI / 2; sign.position.set(mx * Z, 6 * Z, (L.top + 62) * Z); L.g.add(sign); L.sign = sign;
      for (const x of [mx - 44, mx + 44]) box(L.g, 6, 6, 4, 0x3ccf6e, x, 6, L.top + 52, { m: { emissive: 0x16803a }, ns: 1 });
    }
  } else if (type === 'backwall' && W.backRow) { W.backRow(L);
  } else if (type === 'backwall') { // the boss's floor, then the factory wall behind it
    const bw = W.back || [0x5a5f6a, 0x4c5260, 0x6b7280, 0x5a6270];
    ground(L, bw[0], bw[1]);
    if (i >= SPD.goal + 4) { box(L.g, HALF_U * 2 + 200, 30, 70, bw[2], 0, 4, L.top + 35); for (let x = -HALF_U; x <= HALF_U; x += 84) box(L.g, 8, 31, 70, bw[3], x, 4, L.top + 35, { ns: 1 }); }
    else for (let x = -HALF_U + 20; x <= HALF_U; x += 70) box(L.g, 30, 4, 0.4, 0xffc233, x, 0, L.top + 0.2, { ns: 1 });
  } else { // river
    const tex = new THREE.CanvasTexture(waterCanvas(W.water));
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(12, 1);
    L.tex = tex; L.waterMat = new THREE.MeshLambertMaterial({ map: tex });
    const w = new THREE.Mesh(new THREE.PlaneGeometry((HALF_U * 2 + 1640) * Z, LW), L.waterMat);
    w.position.z = L.top * Z; w.receiveShadow = true; L.g.add(w); L.water = w;
    for (const y of [-1, 1]) box(L.g, HALF_U * 2 + 1640, 1.5, 0.3, 0xffffff, 0, y * (U / 2 - 1.2), L.top + 0.2, { ns: 1, m: { transparent: true, opacity: 0.6 } });
    L.dir = W.oneWay || (rand() < 0.5 ? 1 : -1);
    L.speed = (0.05 + rand() * 0.045) * (1 + 0.4 * d);
    const prevR = lanes[i - 1] && lanes[i - 1].type === 'river' ? lanes[i - 1] : null;
    if (W.riverPairs && prevR) L.dir = prevR.dir; // both rows of a wide river flow the same way
    L.flow = L.speed;
    if (W.stones && (prevR ? !prevR.still : rand() < 0.55)) { // stepping stones that stay put; a wide river is one row of stones and one of logs
      L.still = true; L.speed = 0; L.wrap = (HALF_U + 90) * Z;
      let cols = []; for (let c = 1; c < COLS - 1; c++) if (rand() < 0.3) cols.push(c);
      if (prevR && prevR.still) { const keep = prevR.stoneCols.filter(() => rand() < 0.6); while (keep.length < 2) keep.push(prevR.stoneCols[Math.floor(rand() * prevR.stoneCols.length)]); cols = [...new Set(cols.concat(keep))]; } // always at least 2 stones lined up with the row before
      if (cols.length < 3) cols = [...new Set(cols.concat([3, 8, 13]))];
      for (let c = 1; c < COLS - 1; c++) if (![c - 1, c, c + 1].some(x => cols.includes(x))) { cols.push(c); } // never a stretch of 3 without a stone
      const pv = lanes[i - 1]; if (pv) { let run = []; for (let c = 0; c <= COLS; c++) { if (c < COLS && !blocked(pv, c)) { run.push(c); continue; } // every walkable stretch of the row before gets a stone
        if (run.length && !run.some(x => cols.includes(x))) cols.push(run[Math.floor(rand() * run.length)]); run = []; } }
      cols = cols.filter(c => !pv || !blocked(pv, c) || cols.length < 4); L.stoneCols = [...new Set(cols)];
      for (const c of L.stoneCols) { const p = W.stones(); p.position.set(colX(c), 0, L.top * Z); L.g.add(p); L.items.push(p); }
    } else {
    const n = W.floaterCount ? W.floaterCount(i) : 3 + (rand() < 0.5 ? 1 : 0);
    L.wrap = (HALF_U + 90) * Z;
    const span = 2 * L.wrap / n, off = rand() * span;
    for (let k = 0; k < n; k++) { const p = W.floater(); p.userData.people = peopleOf(p); p.position.set(-L.wrap + off + k * span + (rand() - 0.5) * span * 0.3, 0, L.top * Z); if (MPG) p.position.x = wrapX(p.position.x + L.dir * L.speed * gt, L.wrap); L.g.add(p); L.items.push(p); }
    }
    const BC = W.bridgeColsFor ? W.bridgeColsFor(i) : W.bridgeCols;
    if (W.bridges && (BC ? BC.length : rand() < 0.7)) { // stone footbridges: walk across like the street
      L.bridges = new Set(); const nb = BC ? BC.length : 1 + (rand() < 0.35 ? 1 : 0);
      const pvb = lanes[i - 1]; for (let k = 0; k < nb; k++) { let c = BC ? BC[k] : 2 + Math.floor(rand() * (COLS - 4));
        if (!BC && pvb) for (let t = 0; t < 30 && blocked(pvb, c); t++) c = 2 + Math.floor(rand() * (COLS - 4)); /* land where the row before is clear */ if (!W.bridgeColsFor && [...L.bridges].some(x => Math.abs(x - c) < 3)) continue; L.bridges.add(c); const b = (W.bridgeModel || Bridge)(); b.position.set(colX(c), 0, L.top * Z); L.g.add(b); }
    }
    if (W.waterfall) { // the river pours over a waterfall at the end it flows toward
      const ex = L.dir * (HALF_U + 12), far = HALF_U + 820;
      L.water.geometry.dispose(); L.water.geometry = new THREE.PlaneGeometry((far + HALF_U + 12) * Z, LW); L.water.position.x = (L.dir > 0 ? (-far + HALF_U + 12) / 2 : (far - HALF_U - 12) / 2) * Z;
      if (!L.still) L.wrap = (HALF_U + 24) * Z;
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(40 * Z, LW), L.waterMat); fall.rotation.y = L.dir * 1.25; fall.position.set((ex + L.dir * 8) * Z, 0, (L.top - 18) * Z); L.g.add(fall);
      for (let k = 0; k < 6; k++) box(L.g, 4, 6, 2, 0xffffff, ex, -17 + k * 7, L.top + 0.6, { ns: 1, m: { transparent: true, opacity: 0.8 } });
      for (const y of [-1, 1]) box(L.g, 14, 6, 10, 0x8a8a86, ex, y * 21, L.top + 2);
      L.fallX = (ex + L.dir * 16) * Z;
    }
  }
  if (W.course && i >= 0 && !TUT && (type === 'road' || type === 'river' || type === 'chase' || type === 'rail' || type === 'trap')) W.dress(L);
  if (W.decor && !TUT) W.decor(L);
  for (const c of L.g.children) if (c.isGroup) fixZ(c);
  scene.add(L.g); rnd = Math.random;
  return L;
}
const trainEdge = () => (W.trainEdge || HALF_U + 430) * Z; // where trains appear and vanish (Ski Mountain's are hidden in the forest)
function trainEnd(L) { const tr = L.train.userData; return L.next + WARN_MS + (2 * trainEdge() + tr.front - tr.back) / tr.speed; }
function dropLane(L) {
  if (!L.on) return;
  L.on = false; scene.remove(L.g);
  if (L.tex) { L.tex.dispose(); L.waterMat.dispose(); L.water.geometry.dispose(); }
  if (L.lightMat) L.lightMat.dispose(); if (L.lightMat2) L.lightMat2.dispose();
  for (const x of (L.fadeMats || []).concat(L.geos || [], L.texs || [])) if (x && x !== WIN_TEX) x.dispose();
  if (L.pads) for (const p of L.pads) { if (p.ring) p.ring.dispose(); if (p.u) p.u.userData.lm.dispose(); }
}
function ensureLanes() {
  while (lanes.length <= maxLane + AHEAD) lanes.push(makeLane(lanes.length));
  for (const L of lanes) if (L.on && L.i < maxLane - BEHIND) dropLane(L);
  if (maxLane > BEHIND - 4) for (const L of deco) if (L.on && L.i < maxLane - BEHIND) dropLane(L);
}
function applyWorld() {
  WID = MPG && THEME[MPG.world] ? MPG.world : THEME[save.world] ? save.world : 'meadow'; W = THEME[WID];
  scene.background.setHex(W.sky);
  hemi.color.setHex(W.hemi[0]); hemi.groundColor.setHex(W.hemi[1]); hemi.intensity = W.hemi[2];
  sun.color.setHex(W.sun[0]); sun.intensity = W.sun[1];
  setParticles(W.particles);
  if (eagle) scene.remove(eagle);
  camera.rotation.z = (W.camRoll || 10) * PI / 180; camera.updateMatrixWorld(true); fitShadow(); // Ski Mountain tilts the view so the rows run diagonally
  eagle = W.ufo ? Ufo() : W.grabber ? W.grabber() : W.claw ? Drone() : Eagle(); scene.add(eagle);
  document.documentElement.dataset.world = WID;
}
let eagle = null;

/* ================= game state ================= */
let state = 'title', mode = 'classic', gt = 0, score = 0, runCoins = 0, newBest = false, laneEnter = 0, queued = null, death = null, bonusReady = false, warnShown = false;
const P = { lane: 0, col: MID, x: 0, y: 0, z: TOP.grass * Z, face: 0, faceT: 0, hop: null, pad: null, padOff: 0, landT: -1e9, mesh: null };

function setCharacter() {
  if (P.mesh) scene.remove(P.mesh);
  P.mesh = buildCharacter(save.skin);
  scene.add(P.mesh);
}
function resetGame() {
  MET.next = 0; if (MET.m) { scene.remove(MET.m); MET.m = null; }
  GG.n = 0; GG.shell = false; GG.shellT = -1e9;
  for (const sl of SLIME) { scene.remove(sl.m); sl.m.material.dispose(); } SLIME.length = 0;
  for (const L of lanes.concat(deco)) dropLane(L);
  lanes = []; deco = []; maxLane = 0; gt = 0;
  for (let i = -1; i >= -16; i--) deco.push(makeLane(i));
  if (VOL.v) { scene.remove(VOL.v); VOL.v = null; }
  if (W.startScene) { VOL.v = W.startScene(); fixZ(VOL.v); VOL.v.traverse(m => { if (m.isMesh) m.castShadow = false; }); const SP = { workshop: [2.6, -6.4], mansion: [0, -4.6], savanna: [0.6, -6.2], venice: [-0.6, -7.2], pyramid: [2.4, -5.5], nyc: [1.4, -6.4], london: [0, -6.5], skimountain: [0, -5.6], paris: [0, -6.2], meadow: [2.4, -5.5], desert: [3.1, -5.5], winter: [2.4, -6.2] }[WID] || [0, -6]; VOL.v.position.set(SP[0] * LW, SP[1] * LW, TOP.grass * Z); scene.add(VOL.v); }
  if (W.base) { VOL.v = SpaceStation(); VOL.v.traverse(m => { if (m.isMesh) m.castShadow = false; }); VOL.v.scale.setScalar(1.3); VOL.v.position.set(2.5 * LW, -6.2 * LW, TOP.grass * Z); scene.add(VOL.v); }
  if (W.volcano) { VOL.v = Volcano(); VOL.v.traverse(m => { if (m.isMesh) m.castShadow = false; }); VOL.v.scale.setScalar(1.5); VOL.v.position.set(2.5 * LW, -6.2 * LW, TOP.grass * Z); scene.add(VOL.v); VOL.next = gt + 2500; }
  resetFire();
  if (BOSS) { scene.remove(BOSS.m); for (const sh of BOSS.shots) { scene.remove(sh.m); if (sh.mk) scene.remove(sh.mk); } BOSS = null; }
  if (SPD && SPD.exit) { BOSS = { m: (W.boss || CanCannon)(), next: 0, shots: [] }; BOSS.m.position.set(0, (SPD.goal + 2.2) * LW, TOP.backwall * Z); BOSS.m.scale.setScalar(W.bossScale || 1.35); scene.add(BOSS.m); }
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
  if (!save.tutDone && !TUT && !MPG) { startTutorial(m); return; }
  initAudio(); sfx('start');
  const secs = MPG ? MPG.secs : save.speedSecs;
  const wid = MPG ? MPG.world : save.world, can = isMaze(wid);
  if (can && m === 'arcade') m = 'classic'; // a maze needs sideways moves
  mode = m;
  SPD = m === 'speed' ? { secs, goal: speedGoal(secs), start: 3000, go: false, cd: 0, tick: 0 } : null;
  if (can) SPD = { secs: m === 'speed' ? secs : 0, clock: m === 'speed', exit: true, goal: CAN_LEN(wid), start: m === 'speed' || MPG ? 3000 : 0, go: !(m === 'speed' || MPG), cd: 0, tick: 0 };
  const gq = TEST && /[?&]goal=(\d+)/.exec(location.search); if (SPD && gq) SPD.goal = +gq[1]; // test only: short course
  applyWorld(); resetGame();
  $('timer').hidden = !SPD || SPD.clock === false;
  save.runs++; persist();
  state = 'play';
  $('title').hidden = true; $('hud').hidden = false; closeOv();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  stopMusic(); startMusic();
  if (!MPG && (save.hints < 3 || mode === 'arcade')) showHint();
  if (MPG) mpGameStarted();
  if (mode === 'arcade') arcadeCoins();
  resize();
}

/* ================= how each character moves =================
   Every move takes exactly the same time (HOP_MS); only the motion is different. */
const MOVE = {
  chicken: 'fly', pigeon: 'fly', owl: 'fly', dragon: 'fly', mallard: 'fly', goose: 'fly',
  duck: 'waddle', penguin: 'waddle', turkey: 'waddle', panda: 'waddle', rainduck: 'waddle',
  pig: 'gallop', goat: 'gallop', sheep: 'gallop', llama: 'gallop', dog: 'gallop', unicorn: 'gallop', racehorse: 'gallop', giraffe: 'gallop', moose: 'gallop',
  zebra: 'gallop', gazelle: 'pronk', hippo: 'stomp', buffalo: 'charge', rhino: 'charge', ostrich: 'sprint', baboon: 'scurry', vulture: 'fly',
  werewolf: 'pounce', lagoon: 'walk', dracula: 'glide', mummy: 'hobble', toaster: 'pop',
  cow: 'stomp', bull: 'stomp', dino: 'stomp', polarbear: 'stomp', yeti: 'stomp', elephant: 'stomp',
  bunny: 'bounce', frog: 'bounce', kangaroo: 'bounce', flea: 'bounce',
  santa: 'walk', frankenstein: 'walk', leprechaun: 'walk', clown: 'walk', gingerbread: 'walk', captain: 'walk', elf: 'walk', koala: 'walk',
  nutcracker: 'march', robot: 'hobble', car: 'roll', policecar: 'roll', kiwi: 'sprint', balloondog: 'bounce', taxi: 'roll', snowboarder: 'walk', emu: 'sprint', sabretooth: 'gallop', longrooster: 'hop', platypus: 'scurry', friedchicken: 'hop', roastturkey: 'walk', skunk: 'scurry', armadillo: 'scurry', pufferfish: 'flop', chameleon: 'plod', aardvark: 'plod', alpaca: 'pronk', dodo: 'waddle', komodo: 'slither', spider: 'scurry', scorpion: 'scurry', lobster: 'scurry', orangutan: 'hobble', gorilla: 'stomp', raccoon: 'scurry', snowleopard: 'pounce', cheetah: 'gallop', lemur: 'bounce', porcupine: 'scurry', thimble: 'bounce', iron: 'glide', battleship: 'sway', racecar: 'roll', wheelbarrow: 'roll', boot: 'stomp', scottie: 'scurry', skier: 'roll', grizzly: 'gallop', salamander: 'scurry', minieiffel: 'bounce', mime: 'walk', doubledecker: 'roll', phonebox: 'hobble', royalguard: 'march', hamster: 'roll', statuelady: 'walk', pizzachef: 'walk', warthog: 'gallop', camel: 'gallop', reindeer: 'gallop', flamingo: 'strut', hyena: 'scurry', popcorn: 'bounce', jellyfish: 'float', goldengoose: 'fly', octopus: 'jiggle', trex: 'stomp', cowpoke: 'walk', parrot: 'fly', poodle: 'strut', horseknight: 'gallop', seaturtle: 'waddle', narwhal: 'flop', sloth: 'crawl', bee: 'fly', mermaid: 'flop', mariachi: 'walk', junior: 'walk', bubi: 'walk', snail: 'crawl', turtle: 'plod',
  fox: 'pounce', cat: 'pounce', tiger: 'pounce',
  capybara: 'scurry', beaver: 'scurry', monkey: 'scurry', squirrel: 'scurry', meerkat: 'scurry', chipmunk: 'scurry', crab: 'scuttle',
  alligator: 'slither', axolotl: 'slither', fish: 'flop', whale: 'flop',
  ghost: 'float', wizard: 'float', alien: 'float', spaceman: 'lowgrav',
  gummy: 'jiggle', pinata: 'sway', peacock: 'strut', snowman: 'glide', gifty: 'spin', piggybank: 'spin',
};
const moveStyle = id => MOVE[id || save.skin] || 'hop';
// t goes 0 -> 1 over one move. Returns the height (z) and how far along the ground the move is (p).
function moveAnim(style, t, ud) {
  const rig = ud.rig, legs = ud.legs, s = Math.sin(t * PI), w2 = Math.sin(t * PI * 2);
  let z = 0, p = t;
  rig.rotation.set(0, 0, 0); rig.scale.set(1, 1, 1);
  const flap = a => ud.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * a; });
  const stride = a => legs.forEach((l, i) => { l.rotation.x = (i % 2 ? -a : a); });
  switch (style) {
    case 'fly': z = 34 * s; flap(0.9 * Math.sin(t * PI * 5)); legs.forEach(l => { l.rotation.x = -1 * s; }); rig.rotation.x = -0.15 * s; break;
    case 'walk': case 'march': { const a = (style === 'march' ? 1.15 : 0.8) * w2; z = (style === 'march' ? 7 : 5) * Math.abs(w2); stride(a); ud.wings.forEach((w, i) => { w.rotation.x = (i % 2 ? a : -a) * 0.6; }); rig.rotation.y = 0.07 * w2; break; }
    case 'hobble': { const a = 0.6 * w2; z = 7 * Math.abs(Math.round(w2 * 3) / 3); stride(a); rig.rotation.y = 0.24 * w2; rig.rotation.x = 0.07 * Math.sin(t * PI * 4); ud.wings.forEach((w, i) => { w.rotation.x = (i % 2 ? 0.5 : -0.5) * Math.abs(w2); }); break; }
    case 'roll': z = 1.5 * s; rig.rotation.x = -0.1 * s; break;
    case 'crawl': z = 0.4 * s; rig.scale.set(1, 1 + 0.38 * s, 1 - 0.14 * s); break;
    case 'plod': z = 1 * s; rig.scale.set(1, 1 + 0.08 * s, 1); stride(0.5 * w2); rig.rotation.y = 0.06 * w2; break;
    case 'pounce': {
      if (t < 0.28) { const c = Math.sin(t / 0.28 * PI / 2); p = 0; rig.scale.set(1 + 0.1 * c, 1 - 0.05 * c, 1 - 0.26 * c); rig.rotation.x = 0.15 * c; }
      else { const k = (t - 0.28) / 0.72, sk = Math.sin(k * PI); p = k; z = 26 * sk; rig.scale.set(1 - 0.08 * sk, 1 + 0.32 * sk, 1 - 0.1 * sk); rig.rotation.x = -0.3 * Math.cos(k * PI); legs.forEach((l, i) => { l.rotation.x = (i < 2 ? -1.2 : 1.2) * sk; }); }
      break;
    }
    case 'gallop': z = 14 * s; rig.rotation.x = 0.22 * w2; legs.forEach((l, i) => { l.rotation.x = (i < 2 ? -0.9 : 0.9) * w2; }); break;
    case 'charge': z = 7 * s; rig.rotation.x = 0.16 * s; legs.forEach((l, i) => { l.rotation.x = (i < 2 ? -0.8 : 0.8) * w2; }); break; // head down, running at you
    case 'sprint': z = 8 * Math.abs(w2); stride(1.3 * w2); rig.rotation.x = -0.14; flap(0.4 * w2); break; // long fast strides
    case 'pronk': z = 46 * s; legs.forEach(l => { l.rotation.x = 0; }); rig.rotation.x = -0.12 * w2; break; // stiff-legged spring
    case 'pop': z = 20 * s; rig.scale.set(1 + 0.08 * s, 1 + 0.08 * s, 1 - 0.12 * s); (ud.pop || []).forEach(p => { p.position.z = p.userData.z0 + 9 * Z * Math.sin(Math.min(1, t * 1.6) * PI); }); break; // toast pops up mid-hop
    case 'stomp': z = 9 * s; rig.rotation.x = -0.08 * s; stride(0.5 * s); flap(0.3 * s); break;
    case 'slither': z = 1.5 * s; rig.rotation.z = 0.38 * w2; rig.scale.y = 1 + 0.12 * s; stride(0.7 * w2); break;
    case 'flop': z = 26 * s; rig.rotation.x = 0.75 * w2; flap(0.8 * Math.sin(t * PI * 4)); break;
    case 'float': z = 12 * s; rig.rotation.x = -0.12 * s; flap(0.3 * s); break;
    case 'bounce': z = 42 * s; rig.scale.set(1 - 0.12 * s, 1 - 0.12 * s, 1 + 0.3 * s); legs.forEach(l => { l.rotation.x = 0.7 * s; }); flap(0.5 * s); break;
    case 'waddle': z = 6 * Math.abs(w2); rig.rotation.y = 0.32 * w2; flap(0.5 * Math.abs(w2)); stride(0.4 * w2); break;
    case 'scurry': z = 9 * Math.abs(Math.sin(t * PI * 3)); stride(0.9 * Math.sin(t * PI * 6)); rig.rotation.x = -0.1 * s; break;
    case 'scuttle': z = 4 * Math.abs(Math.sin(t * PI * 3)); rig.rotation.z = (PI / 2) * Math.min(1, s * 2.2); stride(0.9 * Math.sin(t * PI * 6)); flap(0.4 * Math.sin(t * PI * 6)); break;
    case 'lowgrav': z = 50 * Math.pow(s, 0.55); rig.rotation.x = 0.12 * w2; flap(1.1 * s); stride(0.5 * s); break;
    case 'jiggle': { z = 18 * s; const j = Math.sin(t * PI * 4) * (1 - t * 0.6) * 0.25; rig.scale.set(1 - j, 1 - j, 1 + j); break; }
    case 'sway': z = 16 * s; rig.rotation.y = 0.45 * w2; break;
    case 'strut': { const a = 0.7 * w2; z = 4 * Math.abs(w2); stride(a); rig.rotation.x = 0.08 * Math.sin(t * PI * 4); break; }
    case 'glide': rig.rotation.y = 0.18 * Math.sin(t * PI * 4); flap(0.3 * Math.sin(t * PI * 4)); break;
    case 'spin': z = 22 * s; rig.rotation.z = t * PI * 2; rig.scale.set(1 - 0.06 * s, 1 - 0.06 * s, 1 + 0.12 * s); break;
    default: z = 20 * s; rig.scale.set(1 - 0.08 * s, 1 - 0.08 * s, 1 + 0.16 * s); legs.forEach(l => { l.rotation.x = -0.7 * s; }); flap(0.7 * s);
  }
  if (ud.fan) ud.fan.rotation.x = -0.25 - (style === 'strut' ? 0.75 * s : 0);
  if (ud.ballet) { const sb = Math.sin(t * PI); /* in ballet shoes every hop is a dance step: a pirouette, then a grand jete */
    if ((ud.bN || 0) % 2) { z = Math.max(z, 26 * sb); rig.rotation.set(-0.12 * sb, 0, 0); rig.scale.set(1, 1, 1); legs.forEach((l, i) => { l.rotation.x = (i % 2 ? -1.3 : 1.3) * sb; }); flap(2 * sb); }
    else { z = Math.max(z, 14 * sb); rig.rotation.set(0, 0, t * PI * 2); rig.scale.set(1, 1, 1 + 0.08 * sb); legs.forEach((l, i) => { l.rotation.x = i ? 0 : -0.9 * sb; }); flap(1.6 * sb); } }
  return { z, p };
}
function settle(ud) { // ease the body back to rest between moves
  const r = ud.rig.rotation; r.x *= 0.7; r.y *= 0.7; r.z *= 0.7;
  for (const l of ud.legs) l.rotation.x *= 0.7;
  ud.wings.forEach(w => { w.rotation.y *= 0.7; w.rotation.x *= 0.7; });
  if (ud.fan) ud.fan.rotation.x = -0.25 + (ud.fan.rotation.x + 0.25) * 0.85;
  if (ud.pop) ud.pop.forEach(p => { p.position.z += (p.userData.z0 - p.position.z) * 0.3; });
}
/* snail slime trail */
const SLIME = [];
function slime(x0, y0, x1, y1, z) {
  const len = Math.hypot(x1 - x0, y1 - y0) + 10 * Z;
  const m = new THREE.Mesh(geo(8, 1, 0.3), new THREE.MeshBasicMaterial({ color: 0xc8ff9a, transparent: true, opacity: 0.55, depthWrite: false }));
  m.scale.y = len / Z; m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z + 0.4 * Z); m.rotation.z = Math.atan2(x1 - x0, y1 - y0) * -1;
  scene.add(m); SLIME.push({ m, t: 0 });
}
const CTRAIL = [], GG = { n: 0 };
function gooseCoin(lane, col) {
  if (mode === 'arcade') { // Arcade: straight into your total, with a little celebration
    const c = Coin(); c.position.set(P.x, P.y, P.z + 16 * Z); scene.add(c); FX.push({ m: c, vx: 0, vy: 0, vz: 0.55, g: 0.0016, t: 0, life: 650, spin: 1 });
    for (let k = 0; k < 14; k++) particle(P.x, P.y, P.z + 18 * Z, [0xffd23f, 0xffffff, 0xff5d7a, 0x5ad7ff][k % 4], 0.25, 0.35, 900, 0.9);
    save.coins++; runCoins++; sfx('gift'); vib(20); updateHUD(); return; }
  // every other mode: the coin drops on the ground behind you, so go back for it
  const back = lanes.find(L => L.i === lane - 1); if (!back) return;
  const ok = c => c >= 0 && c < COLS && back.type !== 'river' && !blocked(back, c) && !back.coins.has(c);
  const c = [col, col - 1, col + 1, col - 2, col + 2].find(ok); if (c === undefined) return;
  const coin = Coin(); coin.position.set(colX(c), 0, (back.top + 10) * Z); back.g.add(coin); back.coins.set(c, coin);
  const w = new THREE.Vector3(); coin.getWorldPosition(w); for (let k = 0; k < 8; k++) particle(w.x, w.y, w.z, 0xffd23f, 0.15, 0.25, 600, 0.8);
  sfx('coin');
}
function trailNote(i) { const g = new THREE.Group(), c = [0x9b5de5, 0x2b8ff0, 0xff5d9e, 0x1d1d26][i % 4]; box(g, 2.6, 1.2, 2, c, 0, 0, 0, { ns: 1 }); box(g, 0.6, 0.6, 5, c, 1.1, 0, 2.6, { ns: 1 }); if (i % 2) box(g, 2, 0.6, 0.6, c, 2, 0, 4.8, { ns: 1 }); return g; }
function trailHeart() { const g = new THREE.Group(), m = { ns: 1, m: { emissive: 0x6a1020 } }; for (const k of [-1, 1]) box(g, 2.2, 1, 2.2, 0xff3d6e, k * 1, 0, 1, m); const b = box(g, 2.6, 1, 2.6, 0xff3d6e, 0, 0, -0.4, m); b.rotation.y = PI / 4; return g; }
function trailStar() { const g = new THREE.Group(), m = { ns: 1, m: { emissive: 0xaa8800 } }; box(g, 11, 1, 2, 0xffe066, 0, 0, 0, m); box(g, 2, 1, 11, 0xffe066, 0, 0, 0, m); const d = box(g, 4.4, 1.2, 4.4, 0xffffff, 0, 0, 0, { ns: 1, m: { emissive: 0xffffff } }); d.rotation.y = PI / 4; return g; }
function feetFx() { // footwear makes itself heard (and seen) as you hop
  const f = save.gear.feet; if (!f) return; const v = { heels: 'clack', chucks: 'sneaker', rainboots: 'splash', skates: 'swish', skis: 'swish', snowboard: 'whoosh', clogs: 'clop', ballet: 'twinkle' }[f]; if (v) voice(v); if (f === 'ballet') P.mesh.userData.bN = (P.mesh.userData.bN || 0) + 1;
  if (save.fancy) { const col = { rainboots: 0x8ad0f0, skates: 0xeaf6ff, skis: 0xffffff, snowboard: 0xffffff }[f]; if (col) for (let i = 0; i < 6; i++) particle(P.x, P.y, P.z + 1, col, 0.16, 0.14, 500, 0.8); }
}
function trailFx(kind, x0, y0, x1, y1, z) { // the trails you can wear: footprints, a rainbow, bubbles or confetti
  const flat = (w, len, col, x, y, rz, op = 0.55) => { const m = new THREE.Mesh(geo(w, 1, 0.3), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); m.scale.y = len; m.position.set(x, y, z + 0.4 * Z); m.rotation.z = rz; scene.add(m); SLIME.push({ m, t: 0 }); };
  const rz = -Math.atan2(x1 - x0, y1 - y0), px = Math.cos(rz), py = Math.sin(rz);
  if (kind === 'footprints') { const col = { winter: 0xb8c8d8, desert: 0xa8783c, savanna: 0xa8783c, pyramid: 0xa8783c, space: 0x55556a, nyc: 0x4a4a52, cannery: 0x4a4a52, workshop: 0x6a4a3a, venice: 0x4a5a6a, mansion: 0x3a2a3a }[WID] || 0x5a3a20;
    const feet = save.gear.feet, len = Math.hypot(x1 - x0, y1 - y0) / Z + 6, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;            // the trail fits what's on your feet
    if (feet === 'skis') for (const s of [-1, 1]) flat(1.4, len, col, mx + px * s * 3.4 * Z, my + py * s * 3.4 * Z, rz, 0.6);      // two parallel ski tracks
    else if (feet === 'snowboard') flat(9, len, col, mx, my, rz, 0.45);                                                              // one wide board track
    else if (feet === 'skates') { flat(0.8, len, col, mx + px * 2.4 * Z, my + py * 2.4 * Z, rz, 0.7); flat(0.8, len, col, mx - px * 2.4 * Z, my - py * 2.4 * Z, rz, 0.7); } // thin blade lines
    else for (const [f, s] of [[0.15, -1], [0.55, 1]]) { const fx = x0 + (x1 - x0) * f + px * s * 3 * Z, fy = y0 + (y1 - y0) * f + py * s * 3 * Z, fw = Math.sin(rz) * -1, fh = Math.cos(rz);
      if (feet === 'heels') { flat(3.6, 3, col, fx - fw * 2 * Z, fy + fh * 2 * Z, rz, 0.75); flat(1.4, 1.4, col, fx + fw * 2.6 * Z, fy - fh * 2.6 * Z, rz, 0.75); }        // a pointed toe and a tiny heel dot
      else if (feet === 'chucks') { flat(4.4, 6.6, col, fx, fy, rz, 0.7); for (let k = -2; k <= 2; k++) flat(4.2, 0.5, 0xffffff, fx - fw * k * 1.2 * Z, fy + fh * k * 1.2 * Z, rz, 0.35); } // sneaker tread
      else if (feet === 'rainboots') { flat(5.2, 7.4, col, fx, fy, rz, 0.8); flat(5.6, 1, 0x8ad0f0, fx - fw * 4.4 * Z, fy + fh * 4.4 * Z, rz, 0.6); }                       // big wet boot prints
      else { flat(4, 5, col, fx, fy, rz, 0.75); flat(4.6, 2, col, fx - Math.sin(rz) * -4 * Z, fy + Math.cos(rz) * 4 * Z, rz, 0.75); } } } // a print with its toes
  else if (kind === 'rainbowtrail') { const len = Math.hypot(x1 - x0, y1 - y0) / Z + 10; RAINBOW.forEach((c, i) => { const o = (i - 2.5) * 1.7 * Z; flat(1.7, len, c, (x0 + x1) / 2 + px * o, (y0 + y1) / 2 + py * o, rz, 0.7); }); }
  else if (kind === 'bubbletrail') for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(BUBGEO, BUBMAT); b.scale.setScalar((1.4 + Math.random() * 1.6) * Z); b.position.set(x0 + (Math.random() - 0.5) * 12 * Z, y0 + (Math.random() - 0.5) * 8 * Z, z + (6 + Math.random() * 10) * Z); scene.add(b); FXS.push({ m: b, t: 0, life: 1400 + Math.random() * 800, vz: 0.012 + Math.random() * 0.01, vx: (Math.random() - 0.5) * 0.01 }); }
  else if (kind === 'notetrail' || kind === 'hearttrail' || kind === 'startrail') for (let k = 0; k < (kind === 'startrail' ? 3 : 2); k++) { const m = kind === 'notetrail' ? trailNote(k) : kind === 'hearttrail' ? trailHeart() : trailStar(); if (kind !== 'startrail') m.scale.setScalar(2.2); m.position.set(x0 + (Math.random() - 0.5) * 14 * Z, y0 + (Math.random() - 0.5) * 8 * Z, z + (10 + Math.random() * 12) * Z); scene.add(m); FXS.push({ m, t: 0, life: 1100 + Math.random() * 500, vz: 0.02, vx: (Math.random() - 0.5) * 0.02, grow: kind === 'startrail' }); }
  else if (kind === 'petaltrail') { for (let k = 0; k < 3; k++) flat(4.4, 3, [0xff3d7f, 0xffffff, 0xe0508a][Math.floor(Math.random() * 3)], x0 + (Math.random() - 0.5) * 16 * Z, y0 + (Math.random() - 0.5) * 12 * Z, Math.random() * PI, 0.9); for (let k = 0; k < 6; k++) particle(x0, y0, z + 16 * Z, [0xff3d7f, 0xffffff, 0xff8fb3][k % 3], 0.14, 0.12, 1400, 1.4, 0.0006); }
  else if (kind === 'confettitrail') for (let k = 0; k < 12; k++) particle(x0, y0, z + 12 * Z, CANDY[Math.floor(Math.random() * CANDY.length)], 0.22, 0.32, 1300, 1.1, 0.0012);
}
function coinTrail(x0, y0, x1, y1, z) { // money trail: coins drop behind you (just for show, you can't pick them up)
  for (let k = 0; k < 2; k++) { const f = (k + 0.5) / 2, c = Coin(); c.position.set(x0 + (x1 - x0) * f * 0.6, y0 + (y1 - y0) * f * 0.6, z + 2 * Z); c.userData.inner.children.forEach(m => { m.castShadow = false; });
    c.userData.inner.rotation.y = Math.random() * PI; scene.add(c); CTRAIL.push({ m: c, t: 0, vz: 0.05 + Math.random() * 0.03, z0: z + 2 * Z, sp: (Math.random() < 0.5 ? -1 : 1) * 0.012 }); }
}
function updateSlime(dt) {
  for (let i = CTRAIL.length - 1; i >= 0; i--) { const c = CTRAIL[i]; c.t += dt; c.m.userData.inner.rotation.y += c.sp * dt;
    c.m.position.z = c.z0 + Math.max(0, Math.sin(Math.min(c.t, 380) / 380 * PI)) * 8 * Z; c.m.scale.setScalar(Math.max(0.01, 1 - Math.max(0, c.t - 2200) / 800));
    if (c.t > 3000) { scene.remove(c.m); CTRAIL.splice(i, 1); } }
  for (let i = SLIME.length - 1; i >= 0; i--) { const s = SLIME[i]; s.t += dt; s.m.material.opacity = 0.55 * Math.max(0, 1 - s.t / 6000); if (s.t > 6000) { scene.remove(s.m); s.m.material.dispose(); SLIME.splice(i, 1); } }
}
let camShake = 0;

/* ================= movement ================= */
function laneAt(i) { return i < 0 ? deco[-i - 1] : lanes[i]; }
function arcadeCoins() { // Arcade: move the coins ahead onto the path you will actually take (you only go forward)
  let col = P.col;
  for (let li = P.lane + 1; li < lanes.length; li++) {
    const L = lanes[li]; if (!L || !L.on) continue;
    if (L.type !== 'river') col = findClear(li, col);
    if (!L.coins.size || L.type === 'river' || blocked(L, col)) continue;
    const coins = [...L.coins.values()]; L.coins.clear();
    const c0 = coins[0]; c0.position.x = colX(col); L.coins.set(col, c0);
    for (const extra of coins.slice(1)) L.g.remove(extra);
  }
}
function findClear(li, from) { // arcade: auto step around trees
  const L = lanes[li]; if (!L || !blocked(L, from)) return from;
  const cand = [];
  for (let o = 1; o < COLS; o++) for (const c of [from - o, from + o]) if (c >= 0 && c < COLS && !blocked(L, c) && !cand.includes(c)) cand.push(c);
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
  if (SPD && !SPD.go) return; // wait for GO!
  if (MPG && !SPD && gt < 3000) return;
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
    } else if (L.bridges && L.bridges.has(colOf(P.x))) { tcol = colOf(P.x); tx = colX(tcol); }
    else if (L.still && L.stoneCols && mode === 'arcade' && (dir === 'up' || dir === 'down')) { const c0 = colOf(P.x); tcol = L.stoneCols.reduce((a, c) => Math.abs(c - c0) < Math.abs(a - c0) ? c : a, L.stoneCols[0]); tx = colX(tcol); } // Arcade only: hopping into a stone river steps onto the nearest stone, like stepping around a tree
  } else {
    const s = dir === 'left' ? -1 : 1;
    if (onRiver) { tx = P.x + s * LW; if (Math.abs(tx) > HALF - LW * 0.3) { bump(dir); return; } }
    else { tcol = P.col + s; if (tcol < 0 || tcol >= COLS || cur.occ.has(tcol)) { bump(dir); return; } tx = colX(tcol); }
  }
  P.faceT = FACE[dir];
  const toBr = lanes[tl].bridges && lanes[tl].bridges.has(colOf(tx)) && Math.abs(tx - colX(colOf(tx))) < LW * 0.4;
  P.hop = { t0: gt, fx: P.x, fy: P.y, fz: P.z, tx, ty: tl * LW, tz: (lanes[tl].top + (toBr ? BR_TOP : lanes[tl].stand || 0)) * Z, fl: P.lane, tl, tcol, dir, style: moveStyle() };
  if (P.hop.style === 'crawl') slime(P.x, P.y, tx, tl * LW, Math.min(P.z, P.hop.tz));
  if (save.gear.trail === 'moneytrail') coinTrail(P.x, P.y, tx, tl * LW, Math.min(P.z, P.hop.tz));
  else if (save.gear.trail) trailFx(save.gear.trail, P.x, P.y, tx, tl * LW, Math.min(P.z, P.hop.tz));
  if (save.skin === 'policecar') sfx('chirp');
  P.pad = null;
  if (dir === 'up') { maxLane = Math.max(maxLane, tl); ensureLanes(); }
  if (MPG) mpSend({ l: tl, x: Math.round(tx), d: dir });
  sfx('hop'); vib(6); feetFx();
  if (TUT) tutMove(dir);
  if (save.fancy) for (let i = 0; i < 3; i++) particle(P.x, P.y, P.z + 2, 0xe9edf2, 0.12, 0.08, 380, 0.6);
}
function rideTop(p) { // height of the deck you stand on: the highest low part under the middle of a log, boat, raft…
  const ud = p.userData; if (ud.rideTop !== undefined) return ud.rideTop;
  p.updateMatrixWorld(true); const inv = p.matrixWorld.clone().invert(), M = new THREE.Matrix4(); let top = 0;
  p.traverse(o => { if (!o.isMesh || !o.geometry || seeThru(o.material)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld));
    if (b.max.x > -6 * Z && b.min.x < 6 * Z && b.max.y > -4 * Z && b.min.y < 4 * Z && b.max.z < 12 * Z) top = Math.max(top, b.max.z / Z); });
  return (ud.rideTop = Math.max(ud.ride || 1.5, top));
}
function land() {
  const h = P.hop; P.hop = null;
  P.lane = h.tl; P.x = h.tx; P.y = h.ty; P.z = h.tz; P.landT = gt;
  if (h.style === 'spin' || h.style === 'scuttle') P.mesh.userData.rig.rotation.z = 0;
  if (h.style === 'stomp') { camShake = 1; if (save.fancy) for (let i = 0; i < 6; i++) particle(P.x, P.y, P.z + 2, 0xd9cdb8, 0.25, 0.1, 400, 0.7); }
  const L = lanes[P.lane];
  const onBridge = L.type === 'river' && L.bridges && L.bridges.has(colOf(P.x)) && Math.abs(P.x - colX(colOf(P.x))) < LW * 0.4;
  if (onBridge) { P.pad = null; P.col = colOf(P.x); P.x = colX(P.col); }
  else if (L.type === 'river') {
    let best = null, bd = 1e9;
    for (const p of L.items) { const dd = Math.abs(p.position.x - P.x) - (p.userData.rideHalf || 0); if (dd < bd) { bd = dd; best = p; } } // a long boat can be landed on anywhere along its deck
    if (!best || bd > 17 * Z + 12) { die('drown'); return; }
    const reach = best.userData.rideHalf ? best.userData.rideHalf + 4 * Z : 7 * Z;
    P.pad = best; P.padOff = clamp(P.x - best.position.x, -reach, reach); sfx('pad');
  } else { P.col = h.tcol; if (L.holes && L.holes.has(P.col)) { die('crater'); if (state !== 'play') return; } }
  if (SPD && !SPD.done && P.lane >= SPD.goal) { score = Math.max(score, P.lane); $('score').textContent = score; speedFinish(); return; }
  if (h.dir === 'up' || h.dir === 'down' || W.maze) { laneEnter = gt; setDanger(false); warnShown = false; } // in the Cannery maze, sideways moves count as moving too
  if (MPG) mpSend({ l: P.lane, x: Math.round(P.x), sc: Math.max(score, P.lane) });
  if (P.lane > score) {
    if (save.skin === 'goldengoose' && state === 'play') { GG.n += P.lane - score; if (GG.n >= 22) { GG.n -= 22; gooseCoin(P.lane, P.col); } } // the Golden Goose lays a coin every 22 new rows forward (going back and forth earns nothing)
    score = P.lane;
    const el = $('score'); el.textContent = score; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    if (score > save.best[mode]) {
      if (!newBest && save.best[mode] > 0) { toast(t('newBest')); sfx('best'); }
      newBest = true; save.best[mode] = score;
    }
    if (score % 25 === 0) { save.coins += 5; runCoins += 5; toast(t('plus5')); sfx('gift'); updateHUD(); }
    updateHUD();
  }
  const coin = L.coins.get(P.col);
  if (coin && L.type !== 'river') {
    L.coins.delete(P.col);
    const wp = new THREE.Vector3(); coin.getWorldPosition(wp); L.g.remove(coin); coin.position.copy(wp); scene.add(coin);
    FX.push({ m: coin, vx: 0, vy: 0, vz: 0.55, g: 0.0016, t: 0, life: 420, spin: 1 });
    save.coins++; runCoins++; sfx('coin'); vib(12); updateHUD(); if (MPG) mpSend({ cn: runCoins });
  }
  if (mode === 'arcade') arcadeCoins();
  if (queued) { const q = queued; queued = null; tryMove(q); }
}


/* ================= tutorial (first game, or "Play the tutorial" in How to play) ================= */
let TUT = null;
function tutKey(step) { const dev = R1 ? 'R1' : TOUCH ? 'T' : 'K'; return 'tut' + step + dev; }
function startTutorial(next) {
  TUT = { step: 0, n: 0, l: 0, r: 0, next: next || 'classic' };
  mode = 'classic'; applyWorld(); resetGame(); state = 'play';
  $('title').hidden = true; $('hud').hidden = false; closeAll(); $('hint').classList.remove('on');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  stopMusic(); startMusic(); resize();
  $('tutUI').hidden = false; tutShow();
}
function tutShow() {
  const st = TUT.step, need = [3, 2, 1][st];
  $('tutT').textContent = t(tutKey(st));
  $('tutStep').textContent = t('tutStep', st + 1, 3) + '  ·  ' + Math.min(st === 1 ? TUT.l + TUT.r : TUT.n, need) + '/' + need;
  const h = $('tutHand'); h.hidden = false;
  h.className = R1 || TOUCH ? ['tap', 'side', 'down'][st] : 'keys k' + st;
}
function tutMove(dir) {
  if (!TUT || TUT.done) return;
  const st = TUT.step;
  if (st === 0 && dir === 'up') TUT.n++;
  if (st === 1 && dir === 'left') TUT.l = 1;
  if (st === 1 && dir === 'right') TUT.r = 1;
  if (st === 2 && dir === 'down') TUT.n++;
  const ok = st === 0 ? TUT.n >= 3 : st === 1 ? TUT.l && TUT.r : TUT.n >= 1;
  if (ok) {
    sfx('coin'); vib(20);
    if (st === 2) { tutFinish(true); return; }
    TUT.step++; TUT.n = 0; toast(t('tutGood'));
  }
  tutShow();
}
function tutFinish(done) {
  if (!TUT) return;
  const next = TUT.next; TUT.done = true;
  $('tutHand').hidden = true;
  if (done) { $('tutT').textContent = t('tutDone'); $('tutStep').textContent = ''; sfx('best'); }
  save.tutDone = true; persist();
  setTimeout(() => { $('tutUI').hidden = true; TUT = null; if (next === 'menu') goMenu(); else startGame(next); }, done ? 1600 : 0);
}
$('tutSkip').onclick = () => { sfx('ui'); tutFinish(false); };

/* ================= Speed Run: reach the finish banner before the clock runs out ================= */
let SPD = null;
const fmtTime = ms => { const s = Math.max(0, ms) / 1000; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); };
const speedGoal = secs => Math.round(secs * 0.8); // rows to reach: about one row every 1.25 seconds
function bannerTex(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 32; i++) for (const y of [0, 56]) { x.fillStyle = (i + y / 8) % 2 ? '#1d1d26' : '#ffffff'; x.fillRect(i * 8, y, 8, 8); }
  x.fillStyle = '#e63946'; x.fillRect(0, 8, 256, 48);
  x.fillStyle = '#ffffff'; x.font = 'bold 34px "Lilita One", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}
function checkerTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#1d1d26' : '#ffffff'; x.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}
function FinishBanner() {
  const b = new THREE.Group(), X = HALF_U + 8;
  for (const s of [-1, 1]) { // striped truss posts at both edges of the play area
    box(b, 12, 12, 3, 0x5a5f6a, s * X, 0, 1.5);
    for (let k = 0; k < 12; k++) box(b, 6, 6, 5, k % 2 ? 0xffffff : 0xe63946, s * X, 0, 5.5 + k * 5);
    for (const d of [-1, 1]) for (let k = 0; k < 6; k++) { const br = box(b, 1, 1, 7, 0x2a2a33, s * X + d * 3.4, 0, 8 + k * 10, { ns: 1 }); br.rotation.y = d * 0.6; }
    box(b, 8, 8, 3, 0xffd23f, s * X, 0, 64.5);
    box(b, 0.8, 0.8, 10, 0x2a2a33, s * X, 0, 71); box(b, 7, 0.4, 4, 0x3ccf6e, s * X + 3.6, 0, 74, { ns: 1 });
  }
  const W2 = X * 2 * Z, tex = bannerTex(t('finishBanner')); tex.repeat.x = 6;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(W2, 14 * Z), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  cloth.rotation.x = PI / 2; cloth.position.set(0, 0, 54 * Z); b.add(cloth);
  box(b, X * 2, 1.2, 1.2, 0x2a2a33, 0, 0, 61.5, { ns: 1 }); box(b, X * 2, 1.2, 1.2, 0x2a2a33, 0, 0, 46.5, { ns: 1 });
  const ct = checkerTex(); ct.repeat.x = 60;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(W2, 8 * Z), new THREE.MeshLambertMaterial({ map: ct })); line.position.set(0, -10 * Z, 0.25 * Z); line.receiveShadow = true; b.add(line);
  b.userData.cloth = cloth;
  return b;
}
function speedTick() { // countdown, clock and time-out
  if (!SPD || state !== 'play') return;
  if (!SPD.go) {
    laneEnter = gt;
    const left = Math.ceil((SPD.start - gt) / 1000);
    if (left !== SPD.cd && left > 0) { SPD.cd = left; toast(String(left)); sfx('beep'); }
    if (gt >= SPD.start) { SPD.go = true; toast(t('go')); sfx('start'); vib(40); }
  }
  if (SPD.clock === false) return; // the Cannery has no clock
  const rem = SPD.secs * 1000 - Math.max(0, gt - SPD.start), el = $('timer');
  el.textContent = fmtTime(rem); el.classList.toggle('low', SPD.go && rem < 10000);
  if (SPD.go && rem < 10000 && Math.ceil(rem / 1000) !== SPD.tick) { SPD.tick = Math.ceil(rem / 1000); sfx('warn'); }
  if (SPD.go && rem <= 0) die('timeout');
}
function speedFinish() {
  SPD.done = true; SPD.time = gt - SPD.start;
  const key = WID + '_' + SPD.secs, prev = save.speedBest[key];
  SPD.newRec = !prev || SPD.time < prev; if (SPD.newRec) save.speedBest[key] = SPD.time;
  if (MPG) mpSend({ st: 'fin', sc: Math.max(score, P.lane), ft: Math.round(SPD.time), l: P.lane, cn: runCoins });
  state = 'dying'; death = { kind: 'finish', t: 0 }; P.hop = null; queued = null; setDanger(false);
  stopMusic(); sfx('best'); setTimeout(() => sfx('gift'), 350); vib([30, 40, 30, 40, 80]);
  for (let i = 0; i < 40; i++) particle(P.x + (rand() - 0.5) * 200, P.y + (rand() - 0.5) * 60, P.z + 60, [0xef476f, 0xffd23f, 0x3ccf6e, 0x3a86ff, 0x8e5cf7][i % 5], 0.35, 0.6, 1400, 0.6);
  persist();
}

/* ================= death ================= */
const WHY = {
  subway: ['DING DONG!', 'Hit by a subway train'], pile: ['THUD!', 'Flattened by a pile driver'], grate: ['WHOOSH!', 'You fell through a subway grate'], taxi: ['HONK!', 'A yellow cab got you'], citybus: ['SPLAT!', 'Run over by a city bus'], icecream: ['DING DING!', 'Flattened by an ice cream truck'], bike: ['RING RING!', 'A bike messenger ran into you'], pedicab: ['RING RING!', 'A pedicab ran into you'], carriage: ['NEIGH!', 'Trampled by a horse carriage'], apple: ['BONK!', 'Hit by a giant flying apple'],
  car: ['SPLAT!', 'A car got you'], truck: ['SPLAT!', 'Flattened by a truck'], train: ['CHOO CHOO!', 'Hit by a train'], police: ['WEE-OO!', 'Run down by a speeding police car'],
  drown: ['SPLASH!', 'You fell in the river'], swept: ['WHOOSH!', 'The lily pad carried you away'], eagle: ['SNATCHED!', 'Too slow! The eagle got you'],
  crater: ['THUD!', 'You fell into a crater'], rocket: ['BLAST OFF!', 'A rocket launched right under you'], beaten: ['BEATEN!', 'Your friend crossed the finish first'], bus: ['SPLAT!', 'The wheels on the bus ran over you'],
  safari: ['SPLAT!', 'Run over by a safari truck'], overland: ['SPLAT!', 'Run over by an overland truck'], stampede: ['STAMPEDE!', 'Trampled by stampeding elephants'], fire: ['FWOOSH!', 'Caught in a wildfire'],
  vespa: ['BEEP BEEP!', 'A Vespa ran into you'], tourists: ['STOMP!', 'Trampled by Tourists'], boulder: ['CRUNCH!', 'Flattened by a rolling boulder'], mummywalk: ['GRRR!', 'Caught by a walking mummy'], void: ['AAAAH!', 'You fell into a hidden pit'], swarm: ['CRUNCH!', 'Overrun by scarab beetles'], scarab: ['CRUNCH!', 'A flying scarab hit you'],
  ghost: ['BOO!', 'A ghost spooked you'], teacart: ['CRASH!', 'The runaway tea cart got you'], rug: ['WHOOSH!', 'A flying rug knocked you over'], axe: ['CHOP!', 'A suit of armor got you'], trap: ['AAAH!', 'You fell through a trapdoor'], note: ['BWAAA!', 'Hit by a musical note'], pumpkin: ['SPLAT!', 'Squashed by a rolling pumpkin'], batbite: ['EEK!', 'A bat from the organ flew into you'],
  soldier: ['MARCH!', 'Trampled by toy soldiers'], elf: ['OOPS!', 'Bumped by a busy elf'], sleigh: ['HO HO HO!', 'You got run over by a reindeer!'], rccar: ['ZOOM!', 'An RC car ran into you'], toytruck: ['BEEP!', 'A toy truck ran you over'], hammer: ['BONK!', 'Bonked by a toy mallet'], ball: ['BOING!', 'Bopped by a bouncy ball'],
  forklift: ['SPLAT!', 'A forklift got you'], agv: ['BONK!', 'A robot cart ran into you'], stamp: ['STAMPED!', 'Flattened by a stamping press'], belt: ['WHOOSH!', 'The conveyor belt carried you away'], canned: ['CLONK!', 'Hit by a flying can'],
};
const WHY_ES = {
  subway: ['¡DING DONG!', 'Te arrolló el metro'], pile: ['¡PUM!', 'Te aplastó un martinete'], grate: ['¡FIUU!', 'Caíste por una rejilla del metro'], taxi: ['¡PIIIP!', 'Te atropelló un taxi amarillo'], citybus: ['¡PLAF!', 'Te atropelló un autobús'], icecream: ['¡DIN DIN!', 'Te aplastó el camión de helados'], bike: ['¡RIN RIN!', 'Te chocó un mensajero en bici'], pedicab: ['¡RIN RIN!', 'Te chocó un bicitaxi'], carriage: ['¡IIIIH!', 'Te pisoteó un carruaje de caballos'], apple: ['¡BONK!', 'Te golpeó una manzana gigante'],
  car: ['¡PLAF!', 'Te atropelló un coche'], truck: ['¡PLAF!', 'Te aplastó un camión'], train: ['¡CHUU CHUU!', 'Te arrolló un tren'], police: ['¡UIU UIU!', 'Te arrolló una patrulla de policía'],
  drown: ['¡SPLASH!', 'Te caíste al río'], swept: ['¡FIUU!', 'El nenúfar te llevó lejos'], eagle: ['¡ATRAPADO!', '¡Muy lento! El águila te atrapó'],
  crater: ['¡PUM!', 'Te caíste en un cráter'], rocket: ['¡DESPEGUE!', 'Un cohete despegó justo debajo de ti'], beaten: ['¡TE GANARON!', 'Tu amigo cruzó la meta primero'], bus: ['¡PLAF!', 'Las ruedas del autobús te pasaron por encima'],
  safari: ['¡PLAF!', 'Te atropelló un camión de safari'], overland: ['¡PLAF!', 'Te atropelló un camión de expedición'], stampede: ['¡ESTAMPIDA!', 'Te pisoteó una estampida de elefantes'], fire: ['¡FUUSH!', 'Te atrapó un incendio'],
  vespa: ['¡BIP BIP!', 'Una Vespa chocó contigo'], tourists: ['¡PISOTÓN!', 'Te pisotearon los turistas'], boulder: ['¡CRAC!', 'Te aplastó una roca rodante'], mummywalk: ['¡GRRR!', 'Te atrapó una momia'], void: ['¡AAAAH!', 'Caíste en un pozo escondido'], swarm: ['¡CRAC!', 'Te arrollaron los escarabajos'], scarab: ['¡CRAC!', 'Te golpeó un escarabajo volador'],
  ghost: ['¡BU!', 'Un fantasma te asustó'], teacart: ['¡CRASH!', 'El carrito de té desbocado te atropelló'], rug: ['¡FIUU!', 'Una alfombra voladora te derribó'], axe: ['¡ZAS!', 'Una armadura te alcanzó'], trap: ['¡AAAH!', 'Caíste por una trampilla'], note: ['¡BWAAA!', 'Te golpeó una nota musical'], pumpkin: ['¡PLAF!', 'Te aplastó una calabaza rodante'], batbite: ['¡IIH!', 'Un murciélago del órgano chocó contigo'],
  soldier: ['¡MARCHEN!', 'Te pisotearon los soldaditos'], elf: ['¡UY!', 'Un elfo apurado chocó contigo'], sleigh: ['¡JO JO JO!', '¡Te atropelló un reno!'], rccar: ['¡ZUM!', 'Un carrito a control remoto chocó contigo'], toytruck: ['¡BIP!', 'Un camión de juguete te atropelló'], hammer: ['¡BONK!', 'Te golpeó un mazo de juguete'], ball: ['¡BOING!', 'Te golpeó una pelota saltarina'],
  forklift: ['¡PLAF!', 'Te atropelló un montacargas'], agv: ['¡BONK!', 'Un carrito robot chocó contigo'], stamp: ['¡PRENSADO!', 'Te aplastó una prensa'], belt: ['¡FIUU!', 'La banda transportadora te llevó lejos'], canned: ['¡CLONK!', 'Te golpeó una lata voladora'],
};
const WORLD_WHY_ES = {
  paris: { car: ['¡PIP PIP!', 'Te atropelló un cochecito parisino'], taxi: ['¡PIP PIP!', 'Te atropelló un taxi de París'], vespa: ['¡BRUUM!', 'Te atropelló una moto'], bike: ['¡RING RING!', 'Te atropelló una bici'], ratp: ['¡PLAF!', 'Te aplastó un autobús de París'],
    poste: ['¡PLAF!', 'Te atropelló la furgoneta de Correos'], train: ['¡ATENCIÓN!', 'Te arrolló el metro'], police: ['¡PIN-PON!', 'Te arrolló un coche de policía'], drown: ['¡PLOF!', 'Te caíste al Sena'], swept: ['¡FIUU!', 'El barco turístico te llevó lejos'],
    eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Una paloma de París te atrapó'], boule: ['¡BONK!', 'Te golpeó una bola de petanca'] },
  skimountain: { car: ['¡PATAPUM!', 'Te arrolló un esquiador'], skier: ['¡PATAPUM!', 'Te arrolló un esquiador'], boarder: ['¡PATAPUM!', 'Te arrolló un snowboarder'], snowmobile: ['¡BRUUM!', 'Te atropelló una moto de nieve'], bear: ['¡GRRR!', 'Te aplastó un oso'],
    groomer: ['¡CRAC!', 'Te pisó la máquina pisanieves'], truck: ['¡PLAF!', 'Te arrolló una quitanieves'], train: ['¡YUJUU!', 'Te derribaron los tubos de nieve'], police: ['¡UIU UIU!', 'Te arrolló la patrulla de esquí'],
    drown: ['¡SPLASH!', 'Te caíste al arroyo helado'], swept: ['¡FIUU!', 'El bloque de hielo te llevó lejos'] },
  winter: { truck: ['¡PLAF!', 'Te arrolló una quitanieves'], drown: ['¡SPLASH!', 'Te caíste al agua helada'], swept: ['¡FIUU!', 'El bloque de hielo te llevó lejos'], train: ['¡CHUU CHUU!', 'Te arrolló el Expreso Copo de Nieve'] },
  desert: { police: ['¡UIU UIU!', 'Te arrolló el sheriff'], truck: ['¡PLAF!', 'Te aplastó un camión cisterna'], swept: ['¡FIUU!', 'El tronco te llevó lejos'], train: ['¡CHUU CHUU!', 'Te arrolló un tren de carga'] },
  cannery: { eagle: ['¡ATRAPADO!', '¡Muy lento! El dron con garra te atrapó'] },
  savanna: { police: ['¡UIU UIU!', 'Te arrollaron los guardas de caza'], train: ['¡CHUU CHUU!', 'Te arrolló el tren de pasajeros'], swept: ['¡FIUU!', 'El tronco te llevó a la cascada'], drown: ['¡SPLASH!', 'Caíste al río'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un buitre te atrapó'] },
  venice: { police: ['¡NI-NO!', 'Te arrollaron los Carabinieri'], swept: ['¡FIUU!', 'La góndola te llevó lejos'], drown: ['¡SPLASH!', 'Caíste al canal'], train: ['¡FIUU!', 'Te arrolló el tren de alta velocidad'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Una gaviota te atrapó'] },
  nyc: { eagle: ['¡ATRAPADO!', '¡Muy lento! Un halcón de cola roja te atrapó'], police: ['¡UIU UIU!', 'Te arrolló la policía de Nueva York'], drown: ['¡SPLASH!', 'Caíste al lago'], swept: ['¡FIUU!', 'El bote te llevó lejos'] },
  pyramid: { swept: ['¡FIUU!', 'El río de los muertos te llevó'], drown: ['¡SPLASH!', 'Caíste al río de los muertos'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un halcón te atrapó'] },
  mansion: { eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un murciélago gigante te atrapó'] },
  workshop: { eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un helicóptero de juguete te atrapó'], train: ['¡CHUU CHUU!', 'Te arrolló un tren de juguete'] },
  london: { car: ['¡PIP PIP!', 'Te atropelló un taxi negro'], cab: ['¡PIP PIP!', 'Te atropelló un taxi negro'], mail: ['¡PLAF!', 'Te atropelló una camioneta del correo real'], bus: ['¡PLAF!', 'Te aplastó un autobús de dos pisos'], guards: ['¡IZQUIERDA, DERECHA!', 'Te pisotearon los guardias reales'], train: ['¡CUIDADO CON EL HUECO!', 'Te arrolló el metro'], drown: ['¡SPLASH!', 'Caíste al Támesis'], swept: ['¡FIUU!', 'El barco te llevó lejos'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Una paloma de Trafalgar te atrapó'], raven: ['¡CRAAA!', 'Un cuervo de la Torre se lanzó sobre ti'], police: ['¡NII-NOO!', 'Te atropelló un coche de policía'] },
  dinovalley: { car: ['¡PISOTÓN!', 'Te pisoteó un dinosaurio'], trike: ['¡PISOTÓN!', 'Te pisoteó un triceratops'], ankylo: ['¡ZAS!', 'Te golpeó un anquilosaurio'], raptors: ['¡CORRE!', 'Te atropelló una manada de raptores'], train: ['¡ÑAM!', 'Te atrapó un T. rex'], drown: ['¡FSSS!', 'Caíste en la lava'], swept: ['¡FSSS!', 'La balsa de roca se fue a la lava'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un pterodáctilo te atrapó'] },
  midway: { car: ['¡BONK!', 'Te chocó un carrito chocón'], bumper: ['¡BONK!', 'Te chocó un carrito chocón'], tram: ['¡PLAF!', 'Te atropelló el tranvía de la feria'], train: ['¡IUJUU!', 'Te arrolló la montaña rusa'], drown: ['¡SPLASH!', 'Caíste al río lento'], swept: ['¡FIUU!', 'El bote de cisne te llevó lejos'], eagle: ['¡ARRIBA!', '¡Muy lento! Los globos se te llevaron'] },
  candy: { car: ['¡SQUISH!', 'Te atropelló un auto de gominola'], jellycar: ['¡SQUISH!', 'Te atropelló un auto de gominola'], caketruck: ['¡PLAF!', 'Te aplastó el camión de pasteles'], train: ['¡CHUU CHUU!', 'Te arrolló el tren de ositos de goma'], drown: ['¡GLUP!', 'Caíste al río de chocolate'], swept: ['¡FIUU!', 'La galleta te llevó lejos'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Una nube de algodón de azúcar te atrapó'] },
  rainforest: { car: ['¡PLAF!', 'Te atropelló un jeep'], truck: ['¡PLAF!', 'Te aplastó una camioneta 4x4'], train: ['¡CHUU CHUU!', 'Te arrolló el tren de la selva'], swept: ['¡FIUU!', 'La canoa te llevó lejos'] },
  space: { car: ['¡PLAF!', 'Te atropelló un buggy lunar'], truck: ['¡PLAF!', 'Te aplastó un rover lunar'], train: ['¡ZUUM!', 'Te golpeó un transbordador espacial'], eagle: ['¡ABDUCIDO!', '¡Muy lento! Un OVNI te llevó'] },
};
const SPLAT_KINDS = new Set(['ratp', 'poste', 'boule', 'skier', 'boarder', 'snowmobile', 'bear', 'groomer', 'cab', 'mail', 'guards', 'trike', 'ankylo', 'raptors', 'bumper', 'tram', 'jellycar', 'caketruck', 'pile', 'taxi', 'citybus', 'icecream', 'bike', 'pedicab', 'carriage', 'apple', 'safari', 'overland', 'stampede', 'vespa', 'tourists', 'boulder', 'mummywalk', 'scarab', 'swarm', 'fire', 'car', 'truck', 'bus', 'forklift', 'agv', 'canned', 'ghost', 'teacart', 'rug', 'axe', 'note', 'batbite', 'pumpkin', 'soldier', 'elf', 'rccar', 'toytruck', 'hammer', 'ball']);
const why = k => isEs() ? ((WORLD_WHY_ES[WID] && WORLD_WHY_ES[WID][k]) || WHY_ES[k] || WHY_ES.car) : ((W.why && W.why[k]) || WHY[k] || WHY.car);
function die(kind, o = {}) {
  if (state !== 'play') return;
  if ((TUT || (TEST && save.god)) && kind !== 'timeout' && kind !== 'beaten') { if (kind === 'eagle') laneEnter = gt; return; } // test mode: can't get hit
  if (save.skin === 'seaturtle' && SPLAT_KINDS.has(kind)) { if (gt - GG.shellT < 900) return; if (!GG.shell) { GG.shell = true; GG.shellT = gt; sfx('bump'); vib(40); toast(isEs() ? '¡El caparazón te salvó!' : 'Your shell saved you!'); return; } } // the sea turtle's shell saves it from one vehicle per run
  state = 'dying'; death = Object.assign({ kind, t: 0 }, o); traitDie(kind);
  if (MPG) mpSend({ st: 'out', sc: score, k: kind });
  P.hop = null; queued = null; setDanger(false); $('trainBanner').classList.remove('on');
  stopMusic(); persist();
  const col = skinById(save.skin).col;
  if (SPLAT_KINDS.has(kind) || kind === 'train' || kind === 'subway' || kind === 'sleigh' || kind === 'police' || kind === 'stamp') {
    sfx('splat'); vib([40, 30, 100]);
    for (let i = 0; i < 16; i++) particle(P.x, P.y, P.z + 20, i % 3 ? col : 0xff5d7a, 0.35, 0.5, 900, 0.7);
    if (kind === 'train' || kind === 'subway' || kind === 'sleigh' || kind === 'police') { death.vx = o.dir * 1.2; death.vz = 0.9; sfx(kind === 'police' ? 'siren' : 'horn'); }
  } else if (kind === 'void' || kind === 'grate') {
    sfx('bump'); vib([30, 30, 80]);
    for (let i = 0; i < 14; i++) particle(P.x, P.y, P.z + 2, i % 2 ? 0xd0b67c : 0xb39a5a, 0.25, 0.25, 600, 0.7);
  } else if (kind === 'drown' || kind === 'swept' || kind === 'belt' || kind === 'trap') {
    sfx('splash'); vib([30, 40, 30]);
    for (let i = 0; i < 18; i++) particle(P.x, P.y, P.z + 4, i % 2 ? 0xffffff : 0x8fd8ff, 0.25, 0.6, 800, 0.8);
  } else if (kind === 'beaten') {
    sfx('bump'); vib([60, 40, 60]);
  } else if (kind === 'crater') {
    sfx('bump'); sfx('splat'); vib([30, 30, 60]);
    for (let i = 0; i < 14; i++) particle(P.x, P.y, P.z + 4, 0x9a9aae, 0.25, 0.4, 700, 0.7);
  } else if (kind === 'rocket') {
    sfx('zoom'); vib([60, 30, 120]);
  } else if (kind === 'eagle') {
    vib([80, 60, 80]); eagle.visible = true; death.pz = P.z;
    if (W.ufo) { sfx('ufoArrive'); death.sx = P.x - 520; death.sy = P.y + 420; death.sz = 520; }
    else { sfx(W.claw && !W.batty ? 'zoom' : 'screech'); death.sx = P.x + 300; death.sy = P.y + 820; death.sz = 560; }
  }
}
function updateDeath(dt) {
  const d = death; if (!d) return;
  d.t += dt;
  const rig = P.mesh.userData.rig;
  if (d.kind === 'stamp') {
    rig.scale.x = Math.max(0.15, 1 - d.t / 60); rig.scale.y = rig.scale.z = Math.min(1.35, 1 + d.t / 160);
    P.z = lanes[P.lane].top * Z + 0.5;
  } else if (SPLAT_KINDS.has(d.kind)) {
    rig.scale.z = Math.max(0.12, 1 - d.t / 70); rig.scale.x = rig.scale.y = Math.min(1.4, 1 + d.t / 160);
    P.z = lanes[P.lane].top * Z + 0.5;
  } else if (d.kind === 'train' || d.kind === 'subway' || d.kind === 'sleigh' || d.kind === 'police') {
    P.x += d.vx * dt; P.z += d.vz * dt; d.vz -= 0.0018 * dt; P.mesh.rotation.x += 0.02 * dt; P.mesh.rotation.y += 0.013 * dt;
  } else if (d.kind === 'void' || d.kind === 'grate') { // drops straight down the pit, fast
    P.z -= (0.35 + d.t * 0.004) * dt; P.mesh.visible = d.t < 380;
  } else if (d.kind === 'drown' || d.kind === 'swept' || d.kind === 'belt' || d.kind === 'trap') {
    P.z -= 0.07 * dt; P.mesh.visible = d.t < 450;
  } else if (d.kind === 'finish') {
    P.z = lanes[P.lane].top * Z + Math.abs(Math.sin(d.t * 0.012)) * 22; P.mesh.rotation.z = P.face + d.t * 0.006;
  } else if (d.kind === 'crater') {
    P.z -= 0.05 * dt; rig.scale.setScalar(Math.max(0.05, 1 - d.t / 600));
  } else if (d.kind === 'rocket') {
    P.z += 1.1 * dt; P.mesh.rotation.y += 0.02 * dt;
    if (rand() < 0.6) particle(P.x, P.y, P.z - 10, rand() < 0.5 ? 0xffa21f : 0xffe066, 0.15, -0.2, 400, 0.8);
  } else if (d.kind === 'eagle' && eagle.userData.ufo) {
    // the UFO glides in, hovers, beams you up, then flies away
    const T1 = 1600, T2 = T1 + 1900, hx = P.x, hy = P.y, hz = d.pz + 250, ud = eagle.userData;
    ud.lights.forEach((m, i) => m.emissive.setHex((Math.floor(gt / 120) + i) % 4 === 0 ? 0xffffff : 0x333333));
    eagle.rotation.z += dt * 0.004;
    if (d.t < T1) {
      const k = d.t / T1, e = 1 - (1 - k) * (1 - k);
      if (!d.hx) { d.hx = P.x; d.hy = P.y; }
      eagle.position.set(lerp(d.sx, d.hx, e), lerp(d.sy, d.hy, e), lerp(d.sz, hz, e) + Math.sin(gt * 0.004) * 6);
    } else if (d.t < T2) {
      const k = (d.t - T1) / (T2 - T1);
      if (!d.beam) { d.beam = 1; sfx('beam'); vib([20, 40, 20, 40, 20]); }
      ud.beam.visible = true; ud.beam.material.opacity = 0.25 + Math.sin(gt * 0.03) * 0.12;
      eagle.position.set(d.hx, d.hy, hz + Math.sin(gt * 0.004) * 6);
      P.x = d.hx; P.y = d.hy; P.z = lerp(d.pz, hz - 40, k * k);
      P.mesh.rotation.z += dt * 0.008; const sc = 1 - k * 0.5; P.mesh.userData.rig.scale.setScalar(sc);
      if (k > 0.97) P.mesh.visible = false;
    } else {
      const k = Math.min((d.t - T2) / 1300, 1), e = k * k;
      if (!d.away) { d.away = 1; ud.beam.visible = false; P.mesh.visible = false; sfx('ufoAway'); }
      eagle.rotation.z += dt * 0.01 * k;
      eagle.position.set(d.hx + 900 * e, d.hy + 600 * e, hz + 380 * e);
    }
  } else if (d.kind === 'eagle') {
    // slower swoop so you can see the eagle; it screeches as it grabs you and keeps flying off the other side
    const hang = d.hang || (d.hang = grabHang()); // how high to hover so the feet or claws close on the head
    const T1 = 3000, ty = P.y, tz = P.z + hang;
    if (d.t < T1) {
      const k = d.t / T1, e = k * k * (3 - 2 * k);
      eagle.position.set(lerp(d.sx, P.x, e), lerp(d.sy, ty, e), lerp(d.sz, tz, e)); eagle.rotation.z = PI;
      d.gx = P.x;
    } else {
      if (!d.grab) { d.grab = 1; sfx(W.claw && !W.batty ? 'bump' : 'screech'); vib([60, 30, 60]); }
      const k = Math.min((d.t - T1) / 2600, 1);
      eagle.rotation.z = PI;
      eagle.position.set(d.gx + (d.gx - d.sx) * 1.6 * k, ty + (ty - d.sy) * 1.6 * k, tz + 120 * k);
      P.x = eagle.position.x; P.y = eagle.position.y; P.z = eagle.position.z - (hang + 2);
    }
    const f = Math.sin(gt / 150) * 0.55; eagle.userData.w[0].rotation.y = f; eagle.userData.w[1].rotation.y = -f;
  }
  if (!d.done && d.t > (d.kind === 'eagle' ? (eagle.userData.ufo ? 4800 : 5400) : d.kind === 'finish' ? 1800 : 1050)) { d.done = true; eagle.visible = d.kind !== 'eagle' && eagle.visible; showOver(); }
}

/* ================= particles ================= */
const FX = [], PGEO = new THREE.BoxGeometry(3 * Z, 3 * Z, 3 * Z);
const MET = { done: false, m: null, t: 0, trail: [] }, METGEO = new THREE.BoxGeometry(1, 1, 1);
function updateMeteor(dt) { // Dinosaur Valley: now and then a meteor streaks across the sky (just to look at). Each one is different
  if (WID === 'dinovalley' && state === 'play') {
    if (!MET.next) MET.next = gt + 9000 + Math.random() * 18000;
    if (!MET.m && gt > MET.next) {
      MET.next = gt + 14000 + Math.random() * 30000; MET.t = 0; MET.dur = 1800 + Math.random() * 1600;
      const m = new THREE.Group(), rock = new THREE.Group(); MET.m = m; MET.rock = rock; m.add(rock); scene.add(m);
      const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const w = 7 + Math.random() * 6; box(rock, w, w * (0.8 + Math.random() * 0.4), w * (0.8 + Math.random() * 0.4), [0x3a3230, 0x4a3e38, 0x2e2826][i % 3], (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, { ns: 1 }); } // a lumpy charred rock
      for (let i = 0; i < 4; i++) box(rock, 3, 3, 3, 0xff6a1a, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, { ns: 1, m: { emissive: 0xff4a00 } }); // glowing cracks
      const glow = new THREE.Mesh(new THREE.SphereGeometry(12 * Z, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffb84a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); m.add(glow); MET.glow = glow; // the white-hot head
      m.add(new THREE.Mesh(new THREE.SphereGeometry(7 * Z, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfffbe8, transparent: true, opacity: 0.8, depthWrite: false })));
      m.scale.setScalar(0.9 + Math.random() * 1.1); const d = Math.random() < 0.5 ? 1 : -1;
      MET.a = new THREE.Vector3(P.x - d * 480 * Z, P.y + (4 + Math.random() * 2.5) * LW, (120 + Math.random() * 50) * Z);
      MET.b = new THREE.Vector3(P.x + d * 480 * Z, P.y + (0.5 + Math.random() * 2) * LW, (50 + Math.random() * 40) * Z); } }
  if (MET.m) { MET.t += dt; const k = MET.t / MET.dur, m = MET.m;
    if (k >= 1 || state !== 'play' && state !== 'dying') { scene.remove(m); MET.m = null; }
    else { m.position.lerpVectors(MET.a, MET.b, k); MET.rock.rotation.set(MET.t * 0.004, MET.t * 0.003, 0); MET.glow.scale.setScalar(1 + Math.sin(MET.t * 0.03) * 0.12);
      for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(METGEO, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }));
        t.position.copy(m.position).add(new THREE.Vector3((Math.random() - 0.5) * 6 * Z, (Math.random() - 0.5) * 6 * Z, (Math.random() - 0.5) * 6 * Z)); t.scale.setScalar((7 + Math.random() * 6) * Z * m.scale.x); scene.add(t); MET.trail.push({ t, life: 1100 + Math.random() * 600, age: 0, s0: t.scale.x }); } } }
  for (let i = MET.trail.length - 1; i >= 0; i--) { const q = MET.trail[i]; q.age += dt; const f = 1 - q.age / q.life;
    if (f <= 0) { scene.remove(q.t); q.t.material.dispose(); MET.trail.splice(i, 1); continue; } const a = q.age / q.life; // the tail cools: white, yellow, orange, red, then grey smoke that spreads out
    q.t.material.color.setHex(a < 0.1 ? 0xffffff : a < 0.25 ? 0xffe066 : a < 0.42 ? 0xff9f1c : a < 0.6 ? 0xe04a1a : 0x6a625e); q.t.material.opacity = (a < 0.6 ? 0.95 : 0.55) * f; q.t.scale.setScalar(q.s0 * (a < 0.6 ? 1 - a * 0.6 : 0.64 + (a - 0.6) * 2)); q.t.position.z += (a > 0.6 ? 0.004 : -0.002) * dt; }
}
function particle(x, y, z, color, spd, up, life, size, g = 0.0018) {
  const m = new THREE.Mesh(PGEO, mat(color)); m.position.set(x, y, z); m.scale.setScalar(size * (0.6 + rand() * 0.6));
  scene.add(m); FX.push({ m, vx: (rand() - 0.5) * spd, vy: (rand() - 0.5) * spd, vz: up * (0.4 + rand() * 0.6), g, t: 0, life: life * (0.7 + rand() * 0.6) });
}
function updateFx(dt) {
  updateSlime(dt); updateTraitFx(dt);
  for (let i = FX.length - 1; i >= 0; i--) {
    const f = FX[i]; f.t += dt; f.vz -= f.g * dt;
    f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
    if (f.spin) { f.m.rotation.z += dt * 0.03; f.m.scale.setScalar(Math.max(0.01, 1 - f.t / f.life)); }
    else { f.m.rotation.x += dt * 0.012; f.m.rotation.y += dt * 0.008; }
    if (f.t > f.life) { scene.remove(f.m); FX.splice(i, 1); }
  }
}

/* Cannery: press timing. One cycle: warning 1000 ms, slam 250, closed 300, open again 400, then a pause. */
const PRESS_DEF = { warn: 1000, slam: 250, hold: 300, back: 400 };
function pressStep(L, pd) { // timed hazard on one tile: warning lights, then it slams (or opens), then resets
  const u = pd.u.userData, PRESS = u.T || PRESS_DEF, PRESS_T = PRESS.warn + PRESS.slam + PRESS.hold + PRESS.back;
  while (gt > pd.t + PRESS_T) pd.t += PRESS_T + 1400 + pd.rng() * 4200;
  const k = gt - pd.t;
  let open = 1; // 1 = rams pulled back, 0 = closed
  if (k >= PRESS.warn && k < PRESS.warn + PRESS.slam) open = 1 - (k - PRESS.warn) / PRESS.slam;
  else if (k >= PRESS.warn + PRESS.slam && k < PRESS.warn + PRESS.slam + PRESS.hold) open = 0;
  else if (k >= PRESS.warn + PRESS.slam + PRESS.hold && k < PRESS_T) open = (k - PRESS.warn - PRESS.slam - PRESS.hold) / PRESS.back;
  u.pose(open);
  const warn = k >= 0 && k < PRESS.warn;
  if (u.step) u.step(warn, open, pd);
  u.lm.emissive.setHex(warn ? (Math.floor(k / 120) % 2 ? 0xffa21f : 0x552200) : open < 1 ? 0xff2020 : 0x000000);
  if (warn && state === 'play' && Math.abs(L.i - P.lane) <= 1 && gt - pd.bt > 330) { pd.bt = gt; sfx('beep'); }
  if (k >= PRESS.warn + PRESS.slam - 40 && k < PRESS.warn + PRESS.slam && !pd.thud) { pd.thud = 1; if (Math.abs(L.i - P.lane) <= 3 && state === 'play') { sfx(u.snd || 'bump'); if (Math.abs(L.i - P.lane) <= 1) camShake = Math.max(camShake, 0.5); } }
  if (k < PRESS.warn) pd.thud = 0;
  pd.deadly = k >= PRESS.warn && open < 0.5; // deadly whenever it is (mostly) shut / open
}
function updateBoss(dt) { // the can cannon at the EXIT aims at you and fires
  if (!BOSS) return;
  const b = BOSS.m, ud = b.userData, active = state === 'play' && SPD && P.lane >= SPD.goal - (ud.range || 12);
  for (const g of ud.gears || []) g.rotation.y += dt * 0.004;
  if (ud.anim) ud.anim(gt, active);
  const bx = b.position.x, by = b.position.y - 22 * Z;
  if (active && gt > BOSS.next) {
    BOSS.next = gt + (ud.rate ? ud.rate() : 650 + Math.random() * 450);
    const mk = new THREE.Mesh(new THREE.RingGeometry(9 * Z, 13 * Z, 20), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.8, depthWrite: false }));
    mk.position.set(P.x, P.y, P.z + 0.6 * Z); scene.add(mk);
    BOSS.shots.push({ ph: 'aim', t: gt, tx: P.x, ty: P.y, mk, o: ud.pick ? ud.pick() : null });
    sfx('beep');
  }
  let aimX = P.x, aimY = P.y;
  for (let i = BOSS.shots.length - 1; i >= 0; i--) {
    const sh = BOSS.shots[i];
    if (sh.ph === 'aim') {
      aimX = sh.tx; aimY = sh.ty;
      sh.mk.material.opacity = 0.35 + 0.5 * (Math.floor((gt - sh.t) / 90) % 2);
      if (gt - sh.t > 600) {
        sh.ph = 'fly'; scene.remove(sh.mk); sh.mk = null;
        const o = sh.o, sx = o ? bx + o.x : bx, sz = o ? o.z : (TOP.grass + (W.shotZ || 26)) * Z; // where it's thrown from
        const dx = sh.tx - sx, dy = sh.ty - by, l = Math.hypot(dx, dy) || 1, a0 = Math.atan2(dy, dx);
        const fan = !ud.single && Math.random() < 0.35 ? [-0.13, 0, 0.13] : [0];
        sh.vx = Math.cos(a0 + fan[0]) * 0.4; sh.vy = Math.sin(a0 + fan[0]) * 0.4; sh.d = 0; sh.l = l;
        const shot = () => W.shot ? W.shot() : canMesh(5, 10, CAN_COLS[Math.floor(Math.random() * 6)]);
        sh.m = shot(); sh.m.position.set(sx, by, sz); scene.add(sh.m); sh.z0 = sz;
        for (const f of fan.slice(1)) { const m = shot(); m.position.set(sx, by, sz); scene.add(m); BOSS.shots.push({ ph: 'fly', vx: Math.cos(a0 + f) * 0.4, vy: Math.sin(a0 + f) * 0.4, d: 0, m, l, z0: sz }); }
        sfx('zoom'); ud.tur.position.y = -6 * Z;
      }
    } else {
      sh.m.position.x += sh.vx * dt; sh.m.position.y += sh.vy * dt; sh.d += 0.4 * dt;
      if (sh.z0 !== undefined && W.shotArc) { // thrown from high up: it falls in an arc to where you were standing, then bounces on
        const zg = (TOP.grass + 8) * Z, z0 = sh.z0, f = Math.min(1, sh.d / (sh.l || 1));
        sh.m.position.z = f < 1 ? z0 + (zg - z0) * f * f : zg + Math.abs(Math.sin((sh.d - sh.l) / (1.1 * LW) * PI)) * 16 * Z;
      } else sh.m.position.z = Math.max((TOP.grass + 8) * Z, (TOP.grass + 26) * Z - sh.d * 0.12) + (sh.m.userData.bounce ? Math.abs(Math.sin(sh.d / (1.1 * LW) * PI)) * 22 * Z : 0);
      if (sh.m.userData.flap) { const f = Math.sin(gt * 0.03) * 0.8; sh.m.userData.flap[0].rotation.x = f; sh.m.userData.flap[1].rotation.x = -f; sh.m.rotation.z = Math.atan2(sh.vy, sh.vx); }
      else if (sh.m.userData.bounce) { const sq = 1 - 0.25 * Math.max(0, 1 - Math.abs(Math.sin(sh.d / (1.1 * LW) * PI)) * 6); sh.m.scale.set(1 / sq, 1 / sq, sq); } else { sh.m.rotation.x += dt * 0.02; sh.m.rotation.y += dt * 0.013; }
      if (state === 'play' && Math.abs(sh.m.position.x - P.x) < 13 * Z && Math.abs(sh.m.position.y - P.y) < 15 * Z && P.z < sh.m.position.z + 20 * Z && sh.m.position.z < P.z + 26 * Z) { die(W.shotKind || 'canned'); }
      if (sh.d > 18 * LW || (ud.single && sh.l && sh.d > sh.l + 3 * LW)) { scene.remove(sh.m); BOSS.shots.splice(i, 1); }
    }
  }
  ud.tur.position.y += (-10 * Z - ud.tur.position.y) * Math.min(1, dt * 0.01);
  ud.tur.rotation.z += (Math.atan2(aimX - bx, -(aimY - by)) * -1 - ud.tur.rotation.z) * Math.min(1, dt * 0.012);
  if (ud.eyes) ud.eyes.emissive.setHex(active ? (Math.floor(gt / 200) % 2 ? (ud.eyeCol || 0xff2020) : 0x660000) : 0x220000);
}

const GB = new THREE.Box3();
function grabHang() { // character height + how far the grabber's feet hang below its middle, minus a little grip
  const wasE = eagle.visible; eagle.visible = true; eagle.updateMatrixWorld(true);
  GB.setFromObject(eagle); const feet = eagle.position.z - GB.min.z; eagle.visible = wasE;
  P.mesh.updateMatrixWorld(true); GB.setFromObject(P.mesh.userData.rig || P.mesh); const head = GB.max.z - P.mesh.position.z;
  return clamp(head + feet - 6 * Z, 30, 220);
}
/* Two faces lying in exactly the same plane flicker ("z-fighting"). After a model is built,
   find such pairs and lift the smaller face a hair outward so the picture is steady. */
const ZF_M = new THREE.Matrix4(), ZF_I = new THREE.Matrix4(), ZF_D = new THREE.Vector3(), ZF_Q = new THREE.Matrix4();
function fixZ(root) { root.traverse(o => { if (o.isMesh && o.castShadow && seeThru(o.material)) o.castShadow = false; }); let all = 0; for (let pass = 0; pass < 5; pass++) { const n = fixZPass(root); all += n; if (!n) break; } return all; }
function fixZPass(root) {
  root.updateMatrixWorld(true); ZF_I.copy(root.matrixWorld).invert();
  const it = [];
  root.traverse(o => { if (!o.isMesh || !o.geometry || o.isSprite) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); ZF_M.multiplyMatrices(ZF_I, o.matrixWorld); const col = o.material && o.material.color ? o.material.color.getHex() : -1; it.push({ o, b: o.geometry.boundingBox.clone().applyMatrix4(ZF_M), col }); });
  let n = 0; const ax = ['x', 'y', 'z'];
  for (let i = 0; i < it.length; i++) for (let j = i + 1; j < it.length; j++) {
    const A = it[i], B = it[j]; if (A.col === B.col) continue;
    for (let k = 0; k < 3; k++) for (const sd of ['max', 'min']) {
      if (k === 2 && sd === 'min') continue; // undersides face the floor and are never seen
      if (Math.abs(A.b[sd][ax[k]] - B.b[sd][ax[k]]) > 0.05) continue;
      const u = ax[(k + 1) % 3], v = ax[(k + 2) % 3];
      const ou = Math.min(A.b.max[u], B.b.max[u]) - Math.max(A.b.min[u], B.b.min[u]), ov = Math.min(A.b.max[v], B.b.max[v]) - Math.max(A.b.min[v], B.b.min[v]);
      if (ou < 0.05 || ov < 0.05) continue;
      const aa = (A.b.max[u] - A.b.min[u]) * (A.b.max[v] - A.b.min[v]), ba = (B.b.max[u] - B.b.min[u]) * (B.b.max[v] - B.b.min[v]);
      const S = aa <= ba ? A : B, d = (sd === 'max' ? 1 : -1) * 0.18;
      ZF_D.set(0, 0, 0); ZF_D[ax[k]] = d; ZF_D.transformDirection(root.matrixWorld).multiplyScalar(Math.abs(d));
      if (S.o.parent) { ZF_Q.copy(S.o.parent.matrixWorld).invert(); ZF_D.transformDirection(ZF_Q).multiplyScalar(Math.abs(d)); }
      S.o.position.add(ZF_D); S.o.updateMatrixWorld(true);
      S.b.min[ax[k]] += d; S.b.max[ax[k]] += d; n++;
    }
  }
  return n;
}

/* Savanna: lightning strikes the dry grass and starts small wildfires */
const FIRE = { next: 0, list: [] };
function resetFire() { for (const f of FIRE.list) scene.remove(f.g); FIRE.list = []; FIRE.next = gt + 7000; }
function flashScreen() { let el = $('flash'); if (!el) { el = document.createElement('div'); el.id = 'flash'; document.body.appendChild(el); } el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
function updateFire(dt) {
  if (!W.lightning) return;
  if (state === 'play' && gt > FIRE.next && P.lane > 2) {
    FIRE.next = gt + 5500 + Math.random() * 5000;
    for (let tries = 0; tries < 12; tries++) {
      const li = P.lane + 1 + Math.floor(Math.random() * 7), L = lanes[li]; if (!L || L.type !== 'grass') continue;
      const c = clamp(colOf(P.x) + Math.floor(Math.random() * 7) - 3, 1, COLS - 2); if (L.occ.has(c)) continue;
      const g = new THREE.Group(); g.position.set(colX(c), li * LW, L.top * Z); scene.add(g);
      const ring = new THREE.Mesh(new THREE.RingGeometry(10 * Z, 15 * Z, 20), new THREE.MeshBasicMaterial({ color: 0xff3a1f, transparent: true, opacity: 0.85, depthWrite: false })); ring.position.z = 0.6 * Z; g.add(ring);
      FIRE.list.push({ g, ring, L, li, c, t: gt, ph: 'warn', burn: new Map() });
      sfx('beep'); break;
    }
  }
  for (let i = FIRE.list.length - 1; i >= 0; i--) {
    const f = FIRE.list[i], k = gt - f.t;
    if (f.ph === 'warn') {
      f.ring.material.opacity = 0.3 + 0.6 * (Math.floor(k / 120) % 2); f.ring.scale.setScalar(1 + 0.15 * Math.sin(k * 0.02));
      if (k > 1200) { // strike!
        f.ph = 'burn'; f.g.remove(f.ring); f.ring.material.dispose();
        const bolt = new THREE.Group(); let x = 0;
        for (let z = 300; z > 0; z -= 30) { const nx = (Math.random() - 0.5) * 24; const b = box(bolt, 3, 3, 34, 0xfff6a0, (x + nx) / 2, 0, z - 15, { m: { emissive: 0xfff6a0 }, ns: 1 }); b.rotation.y = (nx - x) / 60; x = nx; }
        f.g.add(bolt); f.bolt = bolt; flashScreen(); sfx('bump'); camShake = Math.max(camShake, 0.7); vib(60);
        f.plan = [[f.c, 0]]; for (const s of [-1, 1]) { f.plan.push([f.c + s, 350]); if (Math.random() < 0.5) f.plan.push([f.c + 2 * s, 800]); }
      }
    } else if (f.ph === 'burn') {
      if (f.bolt && k > 1400) { f.g.remove(f.bolt); f.bolt = null; }
      for (const [c, at] of f.plan) if (!f.burn.has(c) && k > 1200 + at && c > 0 && c < COLS - 1 && !f.L.occ.has(c)) {
        const fl = new THREE.Group(); fl.position.x = colX(c) - colX(f.c); f.g.add(fl);
        box(fl, 36, 36, 0.5, 0x2a1a10, 0, 0, 0.3, { ns: 1 }); // burnt ground under the flames
        for (let n = 0; n < 9; n++) { const a = n * 2.4, r = n ? 6 + (n % 3) * 4 : 0, h = 26 - r * 0.9;
          for (const [col, em, sc, op] of [[0xd81e05, 0x901000, 1, 0.92], [0xff7a00, 0xd05000, 0.7, 0.95], [0xffd23f, 0xffb000, 0.38, 1]]) { // red outside, orange, then a yellow core
            const m = new THREE.Mesh(new THREE.ConeGeometry(5 * sc * Z, h * (0.6 + sc * 0.4) * Z, 7), new THREE.MeshLambertMaterial({ color: col, emissive: em, transparent: op < 1, opacity: op, depthWrite: op === 1 }));
            m.rotation.x = PI / 2; m.position.set(Math.cos(a) * r * Z, Math.sin(a) * r * Z, h * (0.6 + sc * 0.4) / 2 * Z); m.userData.h = m.position.z; m.userData.ph = Math.random() * 6; fl.add(m); } }
        f.burn.set(c, fl);
      }
      for (const fl of f.burn.values()) {
        fl.children.forEach(m => { if (m.userData.h === undefined) return; const q = gt * 0.018 + m.userData.ph; const k2 = 0.75 + 0.35 * Math.abs(Math.sin(q)) + 0.15 * Math.sin(q * 2.7); m.scale.set(1 + 0.12 * Math.sin(q * 1.9), k2, 1 + 0.12 * Math.cos(q * 1.7)); m.position.z = m.userData.h * k2; m.rotation.y = 0.12 * Math.sin(q * 1.3); });
        const fx = f.g.position.x + fl.position.x, fy = f.g.position.y, fz = f.g.position.z;
        if (Math.random() < 0.3) particle(fx + (Math.random() - 0.5) * 40, fy + (Math.random() - 0.5) * 40, fz + 20 * Z, Math.random() < 0.5 ? 0xffb000 : 0xff5a00, 0.03, 0.32, 700, 0.5); // embers
        if (Math.random() < 0.1) particle(fx, fy, fz + 40 * Z, 0x4a4a4a, 0.05, 0.2, 1500, 2);                                                    // smoke
      }
      if (state === 'play' && P.lane === f.li && !P.hop && f.burn.has(colOf(P.x))) die('fire');
      if (k > 1200 + 4800) { f.ph = 'out'; f.out = gt; }
    } else {
      const o = 1 - (gt - f.out) / 800;
      for (const fl of f.burn.values()) fl.scale.setScalar(Math.max(0.01, o));
      if (o <= 0) { for (const c of f.burn.keys()) box(f.L.g, 34, 34, 0.4, 0x3a2e22, colX(c) / Z, 0, f.L.top + 0.25, { ns: 1 }); f.g.traverse(m => { if (m.isMesh && m.geometry && m.geometry.type === 'ConeGeometry') { m.geometry.dispose(); m.material.dispose(); } }); scene.remove(f.g); FIRE.list.splice(i, 1); } // scorched ground stays
    }
  }
}

/* ================= per-frame world update ================= */
function updateWorld(dt) {
  let banner = '';
  for (const L of deco) if (L.on && L.type === 'lava') { L.tex.offset.x -= L.dir * 0.00012 * dt; L.tex.offset.y = Math.sin(gt * 0.001 + L.i) * 0.05; for (const c of L.items) { c.position.x += L.dir * L.speed * dt; if (Math.abs(c.position.x) > 760 * Z) c.position.x = -c.position.x * 0.98; } if (rand() < 0.04) particle((rand() - 0.5) * 900, L.i * LW + (rand() - 0.5) * 60, (L.top + 1) * Z, W.base ? (rand() < 0.5 ? 0x7af0ff : 0xffffff) : rand() < 0.5 ? 0xff7a1f : 0xffd23f, 0.05, 0.25, 600, 0.5); }
  updateParticles(dt); updateBoss(dt); updateFire(dt); updateFade(dt); updateMeteor(dt);
  for (const L of lanes) {
    if (!L.on) continue;
    if (L.type === 'road') {
      for (const v of L.items) { v.position.x += L.dir * L.speed * dt; if (v.userData.people) animPeople(v); if (W.forest) v.visible = skiRide(v, L, v.position.x / Z, (v.userData.len || 0) / Z / 2); if (v.userData.roll) v.userData.roll.rotation.y += L.speed * dt / (10 * Z); if (v.userData.bob) v.position.z = L.top * Z + (v.userData.bob + Math.sin(gt * 0.004 + v.id) * 2.5) * Z; if (v.userData.keys) for (const k of v.userData.keys) k.rotation.x += dt * 0.008; if (v.userData.stride) stride(v.userData); if (v.userData.giant) giantShake(L, v); if (v.userData.sway) v.userData.sway.forEach((p, k) => { p.rotation.x = Math.sin(gt * 0.012 + k * 1.3) * 0.1; }); if (v.userData.scuttle) v.userData.scuttle.forEach((b, k) => { b.rotation.z = Math.sin(gt * 0.03 + k) * 0.25; b.position.z = (1 + Math.abs(Math.sin(gt * 0.04 + k)) * 0.8) * Z; }); if (L.dir > 0 && v.position.x > L.wrap) v.position.x -= 2 * L.wrap; else if (L.dir < 0 && v.position.x < -L.wrap) v.position.x += 2 * L.wrap; }
    } else if (L.type === 'river') {
      if (L.fallX !== undefined && Math.random() < 0.12) particle(L.fallX, L.i * LW + (Math.random() - 0.5) * LW, (L.top - 10) * Z, 0xffffff, 0.05, 0.12, 700, 1.4);
      if (!L.still) for (const p of L.items) {
        p.position.x += L.dir * L.speed * dt; if (p.userData.people) animPeople(p);
        if (L.dir > 0 && p.position.x > L.wrap) p.position.x -= 2 * L.wrap; else if (L.dir < 0 && p.position.x < -L.wrap) p.position.x += 2 * L.wrap;
        p.position.z = L.top * Z + Math.sin(gt * 0.004 + p.userData.phase) * 0.7;
        if (!p.userData.noSpin) p.rotation.z += 0.0004 * dt * L.dir;
        if (p.userData.duck) { // gondolier crouches low while passing under a bridge
          let near = false; if (L.bridges) for (const c of L.bridges) if (Math.abs(p.position.x - colX(c)) < 50 * Z) near = true;
          const u = p.userData.duck, k = u.scale.z + ((near ? 0.34 : 1) - u.scale.z) * Math.min(1, dt * 0.012);
          u.scale.set(1, 1, k);
        }
      }
      L.tex.offset.x -= L.dir * (L.flow || L.speed) * dt / ((HALF_U * 2 + 1640) * Z / 12);
      L.tex.offset.y = Math.sin(gt * 0.0015 + L.i) * 0.04;
    } else if (L.type === 'rail' || L.type === 'chase') {
      const near = Math.abs(L.i - P.lane) <= 3 && state === 'play', chase = L.type === 'chase';
      if (!L.warn && !L.active && gt > L.next) { L.warn = true; L.warnT = MPG ? L.next : gt; L.bellT = 0; }
      if (L.warn) {
        const on = Math.floor((gt - L.warnT) / 180) % 2 === 0;
        L.lightMat.emissive.setHex(on ? 0xff2020 : 0x220000); if (chase) L.lightMat2.emissive.setHex(on ? 0x001040 : 0x2060ff);
        if (near && gt - L.bellT > (chase ? 640 : 360)) { L.bellT = gt; sfx(chase ? 'siren' : W.trainMsg ? 'chime' : WID === 'space' ? 'beep' : 'bell'); }
        if (state === 'play' && (L.i === P.lane || L.i === P.lane + 1 || (P.hop && L.i === P.hop.tl))) banner = t(chase ? (W.policeMsg || 'policeComing') : W.trainMsg || (WID === 'space' ? 'shuttleComing' : 'trainComing'));
        if (gt - L.warnT > WARN_MS) {
          L.warn = false; L.active = true; L.train.visible = true;
          const edge = trainEdge();
          L.train.position.x = (L.dir > 0 ? -edge - L.train.userData.front : edge + L.train.userData.front) + (MPG ? L.dir * L.train.userData.speed * (gt - L.warnT - WARN_MS) : 0);
          if (near) { if (WID === 'dinovalley') voice('roar'); else sfx(chase ? 'zoom' : WID === 'space' ? 'zoom' : 'horn'); vib(30); }
        }
      }
      if (L.active) {
        const edge = trainEdge(), t = L.train;
        t.position.x += L.dir * t.userData.speed * dt; if (t.userData.people) animPeople(t);
        if (W.forest) { if (t.userData.people && t.userData.people[0].userData.person === 'tube') for (const p of t.userData.people) { const xu = (t.position.x + p.position.x) / Z; p.visible = skiRide(p, { top: 0 }, xu, 12); p.position.z -= 0; }
          else { const fx = (t.position.x + t.userData.front) / Z, bx = (t.position.x + t.userData.back) / Z; t.visible = skiRide(t, L, (fx + bx) / 2, (fx - bx) / 2); } } // trains come over the crest, slide down the mountain and slip into the trees
        if (t.userData.stride) stride(t.userData);
        if (t.userData.giant) giantShake(L, t);
        if (t.userData.jaw) { t.userData.jaw.rotation.y = 0.12 + Math.abs(Math.sin(gt * 0.012)) * 0.45; t.userData.head.rotation.z = Math.sin(gt * 0.02) * 0.12; t.userData.head.rotation.y = -Math.abs(Math.sin(gt * 0.012)) * 0.08; } // the head gnashes
        if (t.userData.smoke && Math.random() < 0.3 && Math.abs(t.position.x) < (HALF_U + 300) * Z) particle(t.position.x + L.dir * t.userData.smoke * Z, L.i * LW, (L.top + 42) * Z, Math.random() < 0.5 ? 0xf2f5f8 : 0xc9d1da, 0.06, 0.22, 1300, 1.8);
        L.lightMat.emissive.setHex(Math.floor(gt / 180) % 2 ? 0xff2020 : 0x220000); if (chase) L.lightMat2.emissive.setHex(Math.floor(gt / 180) % 2 ? 0x001040 : 0x2060ff);
        if (t.userData.flash) { const f = Math.floor(gt / 110) % 2; t.userData.flash[0].emissive.setHex(f ? t.userData.flash[0].color.getHex() : 0); t.userData.flash[1].emissive.setHex(f ? 0 : t.userData.flash[1].color.getHex()); }
        if ((L.dir > 0 && t.position.x + t.userData.back > edge) || (L.dir < 0 && t.position.x - t.userData.back < -edge)) {
          L.active = false; t.visible = false; L.next = (MPG ? trainEnd(L) : gt) + (chase ? 1800 + L.rng() * 3200 : 2500 + L.rng() * 5500); L.lightMat.emissive.setHex(0); if (chase) L.lightMat2.emissive.setHex(0);
        }
      }
    }
    if (L.type === 'rocket') {
      const here = state === 'play' && (L.i === P.lane || L.i === P.lane + 1 || (P.hop && L.i === P.hop.tl));
      for (const pd of L.pads) {
        if (pd.phase === 'idle' && gt > pd.t) { pd.phase = 'warn'; pd.wt = MPG ? pd.t : gt; pd.bt = 0; }
        if (pd.phase === 'warn') {
          pd.ring.emissive.setHex(Math.floor((gt - pd.wt) / 150) % 2 ? 0xff2020 : 0x330000);
          if (here) banner = t('rocketLaunch');
          if (Math.abs(L.i - P.lane) <= 2 && gt - pd.bt > 300 && state === 'play') { pd.bt = gt; sfx('beep'); }
          if (rand() < 0.07) particle(L.g.position.x + colX(pd.c) + (rand() - 0.5) * 40, L.i * LW + (rand() - 0.5) * 30, (L.top + 2) * Z, 0xdfe4ea, 0.05, 0.12, 500, 0.9);
          if (gt - pd.wt > 1400) { pd.phase = 'launch'; pd.lt = MPG ? pd.wt + 1400 : gt; pd.rk.visible = true; pd.rk.position.z = L.top * Z; if (Math.abs(L.i - P.lane) <= 4 && state === 'play') sfx('zoom'); }
        }
        if (pd.phase === 'launch') {
          const k = gt - pd.lt; pd.rk.position.z = L.top * Z + k * k * 0.0012 + k * 0.05;
          pd.rk.userData.flame.scale.set(1, 1 + Math.random() * 0.6, 1); pd.ring.emissive.setHex(0xff6a00);
          if (rand() < 0.2) particle(colX(pd.c) + (rand() - 0.5) * 20, L.i * LW + (rand() - 0.5) * 20, pd.rk.position.z, rand() < 0.5 ? 0xffa21f : 0xdfe4ea, 0.2, 0.05, 600, 1);
          if (k > 1500) { pd.phase = 'idle'; pd.rk.visible = false; pd.ring.emissive.setHex(0); pd.t = (MPG ? pd.lt + 1500 : gt) + 2500 + pd.rng() * 6500; }
        }
      }
    }
    if (L.banner) L.banner.userData.cloth.rotation.y = Math.sin(gt * 0.003) * 0.03;
    if (L.type === 'belt') { L.tex.offset.x -= L.speed * dt / ((HALF_U * 2 + 1640) * Z / 24); for (const m of L.items) { m.position.x += L.dir * L.speed * dt; if (Math.abs(m.position.x) > 800 * Z) m.position.x = -Math.sign(m.position.x) * 790 * Z; } }
    if (L.type === 'press' || L.type === 'trap') for (const pd of L.pads) pressStep(L, pd);
    if (L.sign) L.sign.material.emissive.setHex(Math.floor(gt / 400) % 2 ? (W.exitGlow ? W.exitGlow[2] : 0x22b04e) : (W.exitGlow ? W.exitGlow[1] : 0x0e6a2e));
    if (L.tumble) { const t = L.tumble; t.position.x += L.tdir * 0.07 * dt; if (Math.abs(t.position.x) > HALF + 500) t.position.x = -L.tdir * (HALF + 480); t.rotation.y += L.tdir * 0.006 * dt; t.position.z = (L.top + 8) * Z + Math.abs(Math.sin(gt * 0.006 + L.i)) * 10; }
    for (const c of L.coins.values()) { c.rotation.z += dt * 0.004; c.position.z = (L.top + 10) * Z + Math.sin(gt * 0.005 + L.i) * 2; }
  }
  if (banner) $('trainBanner').textContent = banner;
  $('trainBanner').classList.toggle('on', !!banner);
}

/* propellers spin, jetpack flames flicker, ghosts float */
function animExtras(ud, t) {
  for (const p of ud.spin) p.rotation.z = t * 0.02;
  for (const p of ud.twist || []) p.rotation.y = t * 0.004;
  for (const f of ud.flame) f.scale.set(1, 1, 0.7 + Math.abs(Math.sin(t * 0.03)) * 0.7);
  if (ud.float) ud.rig.position.z = (3 + Math.sin(t * 0.005) * 1.2) * Z;
  if (ud.siren) { const go = P.mesh && P.mesh.userData === ud && (P.hop || t - P.landT < 450), f = Math.floor(t / 120) % 2; ud.siren[0].emissive.setHex(go && f ? 0xff2020 : 0); ud.siren[1].emissive.setHex(go && !f ? 0x2060ff : 0); }
}

/* ================= character traits: everyone does something they're known for ================= */
const GLYPHS = {};
function glyphTex(ch, col) {
  const key = ch + col; if (GLYPHS[key]) return GLYPHS[key];
  const c = document.createElement('canvas'), k0 = c.getContext('2d'); k0.font = 'bold 46px Arial, sans-serif'; c.width = Math.max(64, Math.ceil(k0.measureText(ch).width) + 16); c.height = 64;
  const k = c.getContext('2d'); k.font = 'bold 46px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
  k.lineWidth = 6; k.strokeStyle = 'rgba(0,0,0,.55)'; k.strokeText(ch, c.width / 2, 35); k.fillStyle = col; k.fillText(ch, c.width / 2, 35);
  const t = new THREE.CanvasTexture(c); t.userData = { aspect: c.width / 64 }; return (GLYPHS[key] = t);
}
const FXS = []; // floating symbols and little things that drift off
function symbol(p, ch, col, size = 10) { // a floating symbol (♥ ♪ Z ★ ! …) that rises and fades
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTex(ch, col), transparent: true, depthWrite: false }));
  const tx = glyphTex(ch, col); m.scale.set(size * Z * tx.userData.aspect * (ch.length > 2 ? 0.6 : 1), size * Z * (ch.length > 2 ? 0.6 : 1), 1); m.position.copy(p); scene.add(m);
  FXS.push({ m, t: 0, life: 1500, vz: 0.035, vx: (Math.random() - 0.5) * 0.03, sprite: 1 });
}
function floatAway(obj, p, life = 2600) { obj.position.copy(p); scene.add(obj); FXS.push({ m: obj, t: 0, life, vz: 0.03, vx: (Math.random() - 0.5) * 0.02, grow: 1 }); }
function updateTraitFx(dt) {
  for (let i = FXS.length - 1; i >= 0; i--) {
    const f = FXS[i]; f.t += dt; f.m.position.z += f.vz * dt; f.m.position.x += f.vx * dt;
    const a = 1 - f.t / f.life;
    if (f.sprite) f.m.material.opacity = Math.min(1, a * 2);
    else if (f.grow) { f.m.scale.setScalar(Math.min(1, f.t / 300) * Math.max(0.01, Math.min(1, a * 3))); f.m.rotation.z += dt * 0.0015; }
    if (f.t >= f.life) { scene.remove(f.m); if (f.sprite) f.m.material.dispose(); FXS.splice(i, 1); }
  }
}
// little voices (simple tones)
function voice(n) {
  const T = (f, d, o) => tone(f, d, Object.assign({ v: 0.07 }, o));
  const V = {
    cluck: () => { T(620, 0.07, { type: 'square', to: 480 }); T(640, 0.07, { type: 'square', to: 500, when: 0.12 }); },
    oink: () => { T(260, 0.18, { type: 'sawtooth', to: 200 }); T(240, 0.14, { type: 'sawtooth', to: 190, when: 0.2 }); },
    quack: () => { T(420, 0.12, { type: 'sawtooth', to: 300 }); T(400, 0.12, { type: 'sawtooth', to: 280, when: 0.16 }); },
    coo: () => { T(380, 0.22, { to: 320 }); T(360, 0.3, { to: 300, when: 0.25 }); },
    honk: () => T(330, 0.25, { type: 'square', to: 280 }),
    baa: () => T(380, 0.45, { type: 'sawtooth', to: 330 }),
    moo: () => T(170, 0.6, { type: 'sawtooth', to: 130 }),
    neigh: () => { T(700, 0.15, { type: 'sawtooth', to: 900 }); T(850, 0.35, { type: 'sawtooth', to: 500, when: 0.15 }); },
    ribbit: () => { T(260, 0.08, { type: 'square' }); T(330, 0.12, { type: 'square', when: 0.1 }); },
    hoot: () => { T(420, 0.25); T(400, 0.35, { when: 0.35 }); },
    meow: () => T(600, 0.35, { to: 750, type: 'triangle' }),
    woof: () => { T(220, 0.1, { type: 'square', to: 160 }); T(230, 0.1, { type: 'square', to: 170, when: 0.18 }); },
    roar: () => T(140, 0.6, { type: 'sawtooth', to: 70, v: 0.09 }),
    gobble: () => { for (let k = 0; k < 6; k++) T(500 - k * 20, 0.06, { type: 'square', to: 380, when: k * 0.07 }); },
    beep: () => { T(880, 0.08, { type: 'square' }); T(660, 0.08, { type: 'square', when: 0.12 }); T(990, 0.1, { type: 'square', when: 0.24 }); },
    hoho: () => { for (let k = 0; k < 3; k++) T(200, 0.16, { type: 'triangle', to: 170, when: k * 0.22 }); },
    boo: () => T(300, 0.6, { to: 200, type: 'triangle' }),
    jingle: () => { for (let k = 0; k < 4; k++) T(1300 + (k % 2) * 300, 0.08, { type: 'triangle', when: k * 0.08 }); },
    squeak: () => { T(1200, 0.12, { to: 1600 }); T(1500, 0.1, { to: 1100, when: 0.13 }); },
    trumpet: () => T(380, 0.55, { type: 'sawtooth', to: 620, v: 0.08 }),
    howl: () => T(400, 0.9, { to: 650, type: 'triangle' }),
    whistle: () => { T(1500, 0.15, { to: 1900 }); T(1800, 0.2, { to: 1300, when: 0.17 }); },
    chirp: () => { T(2200, 0.05); T(2600, 0.05, { when: 0.07 }); },
    zap: () => T(1400, 0.15, { type: 'square', to: 300 }),
    ding: () => T(1600, 0.35, { type: 'triangle' }),
    peck: () => { for (let k = 0; k < 10; k++) T(1700, 0.025, { type: 'square', v: 0.05, when: k * 0.06 }); },
    hum: () => { T(196, 0.7, { type: 'sine', to: 220, v: 0.09 }); T(220, 0.6, { type: 'sine', to: 196, v: 0.08, when: 0.7 }); },
    hiss: () => T(3200, 0.5, { type: 'sawtooth', to: 2600, v: 0.025 }),
    thump: () => { for (let k = 0; k < 6; k++) T(90, 0.1, { type: 'sine', to: 60, v: 0.14, when: k * 0.16 }); },
    vroom: () => { T(90, 0.35, { type: 'sawtooth', to: 220, v: 0.07 }); T(220, 0.4, { type: 'sawtooth', to: 120, v: 0.06, when: 0.35 }); },
    clop: () => { T(420, 0.05, { type: 'square', to: 300, v: 0.07 }); T(360, 0.05, { type: 'square', to: 260, v: 0.06, when: 0.09 }); },
    zip: () => T(500, 0.45, { type: 'triangle', to: 1500 }),
    boom: () => { for (let i = 0; i < 3; i++) T(70, 0.18, { type: 'sine', to: 55, v: 0.12, when: i * 0.22 }); },
    crow: () => { T(520, 0.12, { type: 'square', to: 700 }); T(700, 0.12, { type: 'square', to: 760, when: 0.14 }); T(760, 0.12, { type: 'square', to: 820, when: 0.28 }); T(820, 0.4, { type: 'square', to: 560, when: 0.42 }); },
    slap: () => { T(160, 0.05, { type: 'square', v: 0.1 }); T(90, 0.08, { type: 'triangle', when: 0.04 }); },
    sizzle: () => { for (let i = 0; i < 14; i++) T(2000 + Math.random() * 3000, 0.02, { type: 'square', v: 0.02, when: i * 0.05 }); },
    clack: () => { T(2600, 0.025, { type: 'square', v: 0.05 }); T(2400, 0.025, { type: 'square', v: 0.05, when: 0.11 }); },
    sneaker: () => T(1800, 0.06, { type: 'triangle', to: 2400, v: 0.04 }),
    splash: () => { for (let i = 0; i < 6; i++) T(900 + Math.random() * 900, 0.04, { type: 'sine', v: 0.04, when: i * 0.03 }); },
    swish: () => T(1400, 0.18, { type: 'sawtooth', to: 600, v: 0.025 }),
    whoosh: () => T(500, 0.35, { type: 'sawtooth', to: 140, v: 0.05 }),
    twinkle: () => { for (let i = 0; i < 7; i++) T(1700 + (i % 3) * 450, 0.08, { type: 'triangle', v: 0.05, when: i * 0.07 }); },
    dingding: () => { T(1500, 0.18, { type: 'triangle' }); T(1500, 0.3, { type: 'triangle', when: 0.22 }); },
    ring: () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) T(i % 2 ? 900 : 1100, 0.04, { type: 'square', v: 0.04, when: k * 0.6 + i * 0.045 }); },
    stamp: () => { T(90, 0.12, { type: 'square', to: 50, v: 0.1 }); T(90, 0.12, { type: 'square', to: 50, v: 0.1, when: 0.45 }); },
    snort: () => T(120, 0.2, { type: 'sawtooth', to: 90 }),
    chomp: () => { T(160, 0.05, { type: 'square' }); T(150, 0.05, { type: 'square', when: 0.1 }); },
    laugh: () => { for (let k = 0; k < 4; k++) T(420 + (k % 2) * 60, 0.09, { type: 'triangle', when: k * 0.11 }); },
    groan: () => T(140, 0.7, { type: 'sawtooth', to: 110 }),
    bubble: () => { T(500, 0.06, { to: 900 }); T(600, 0.06, { to: 1000, when: 0.09 }); },
    spit: () => T(900, 0.12, { type: 'square', to: 200 }),
    mariachi: () => { [0, 4, 7, 12, 7, 12].forEach((n, k) => T(392 * Math.pow(2, n / 12), 0.12, { type: 'square', when: k * 0.13, v: 0.05 })); },
    kaching: () => { T(1318, 0.08, { type: 'square', v: 0.05 }); T(1760, 0.22, { type: 'square', v: 0.05, when: 0.09 }); T(2637, 0.12, { type: 'triangle', v: 0.04, when: 0.1 }); },
    fart: () => { [0, 0.07, 0.15, 0.26].forEach((w, k) => T(92 - k * 9, 0.09 + k * 0.02, { type: 'sawtooth', to: 62, v: 0.08, when: w })); },
    poof: () => T(320, 0.18, { type: 'sawtooth', to: 70, v: 0.05 }),
    buzz: () => T(200, 0.7, { type: 'sawtooth', to: 240, v: 0.035 }),
    pop: () => { for (let k = 0; k < 4; k++) T(700 + k * 90, 0.04, { type: 'square', to: 260, when: k * 0.09 }); },
    siren: () => tone(620, 0.25, { type: 'square', to: 980, v: 0.03 }),
  };
  if (V[n]) V[n]();
}
// small helpers for the effects
function tctx(root, ud, t, k, start, local) {
  const v = new THREE.Vector3();
  return { root, ud, rig: ud.rig, t, k, start, local,
    at: (x, y, z) => root.localToWorld(v.set(x * Z, y * Z, z * Z)).clone(), // a point on the character (its own units)
    fwd: () => { const a = root.rotation.z; return [-Math.sin(a), Math.cos(a)]; } };
}
const puff = (c, x, y, z, col, n, spd = 0.12, up = 0.18, life = 700, size = 1, g) => { const p = c.at(x, y, z); for (let i = 0; i < n; i++) particle(p.x, p.y, p.z, col, spd, up, life, size, g); };
const sym = (c, ch, col, z = 34) => { if (c.local) symbol(c.at(0, 0, z), ch, col); };
const say = (c, v) => { if (c.local && state === 'play') voice(v); };
const ACT = { // whole-body moves; k runs 0 → 1 over the action
  peck: (c, a = 0.6, n = 2) => { c.rig.rotation.x = -Math.abs(Math.sin(c.k * PI * n)) * a; },
  graze: c => { c.rig.rotation.x = -Math.sin(c.k * PI) * 0.45; },
  hop: (c, h = 10) => { c.rig.position.z = Math.abs(Math.sin(c.k * PI * 2)) * h * Z; },
  spin: c => { c.rig.rotation.z = c.k * PI * 2; },
  roll: c => { c.rig.rotation.y = c.k * PI * 2; },
  shake: (c, a = 0.25, f = 0.05) => { c.rig.rotation.y = Math.sin(c.t * f) * a * Math.sin(c.k * PI); },
  look: c => { c.rig.rotation.z = Math.sin(c.k * PI * 2) * 0.8; },
  rear: (c, a = 0.5) => { c.rig.rotation.x = Math.sin(c.k * PI) * a; },
  tall: (c, s = 0.2) => { c.rig.scale.z = 1 + Math.sin(c.k * PI) * s; },
  squat: (c, s = 0.25) => { c.rig.scale.z = 1 - Math.sin(c.k * PI) * s; c.rig.scale.x = c.rig.scale.y = 1 + Math.sin(c.k * PI) * s * 0.5; },
  sway: c => { c.rig.rotation.y = Math.sin(c.k * PI * 4) * 0.25; },
  flap: c => { c.ud.wings.forEach((w, i) => { w.rotation.y = Math.sin(c.t * 0.05) * 0.7 * (i % 2 ? 1 : -1) * Math.sin(c.k * PI); }); },
  wiggle: c => { const s = Math.sin(c.t * 0.04) * 0.12 * Math.sin(c.k * PI); c.rig.scale.set(1 + s, 1 - s, 1 + s * 0.5); },
};
// one line per character: what they do when you stand still (act), plus a sound and/or something that appears
const TR = (act, opt = {}) => Object.assign({ act }, opt);
const BALLET_TR = TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 1.4), L = c.ud.legs; c.rig.position.z = 2.5 * s * Z; c.rig.rotation.z = c.k * PI * 2; if (L.length) L[L.length > 2 ? 2 : 0].rotation.x = -1.4 * s; c.ud.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * 2.3 * s; }); }, { say: 'twinkle', sym: ['BRAVO!', '#ff8ac0'], dur: 2000 }); /* in ballet shoes: an arabesque and a pirouette on tiptoe */
const TRAITS = {
  chicken: TR(c => ACT.peck(c), { say: 'cluck' }),
  pig: TR(c => { const a = Math.sin(c.k * PI * 4) * 0.9 * Math.sin(c.k * PI); c.rig.rotation.y = a; c.rig.position.z = Math.abs(Math.sin(a)) * 6 * Z; /* rolls from side to side in the mud, never under it */ if (c.k > 0.3 && Math.random() < 0.3) puff(c, 0, 0, 2, 0x6b4a2e, 1, 0.15, 0.1); }, { say: 'oink', dur: 1300 }),
  gifty: TR(c => { ACT.spin(c); if (Math.random() < 0.35) puff(c, 0, 0, 20, [0xff5d9e, 0xffd23f, 0x3a86ff, 0x3ccf6e][Math.floor(Math.random() * 4)], 1, 0.2, 0.25); }, { say: 'jingle' }),
  duck: TR(c => ACT.peck(c, 0.4, 3), { say: 'quack' }),
  pigeon: TR(c => ACT.peck(c, 0.35, 5), { say: 'coo' }),
  bunny: TR(c => { ACT.hop(c, 6); }, { sym: ['♥', '#ff8fb3'] }),
  penguin: TR(c => { c.rig.rotation.x = -Math.min(1, Math.sin(c.k * PI) * 2) * 1.2; }, { say: 'honk', dur: 1500 }),       // belly flop
  goat: TR(c => { c.rig.rotation.x = c.k < 0.5 ? c.k * 0.8 : -(c.k - 0.5) * 1.2; }, { say: 'baa' }),                      // rears back and headbutts
  sheep: TR(c => ACT.graze(c), { say: 'baa' }),
  cow: TR(c => ACT.graze(c), { say: 'moo', dur: 1500 }),
  bull: TR(c => { ACT.shake(c, 0.15, 0.08); if (Math.random() < 0.3) puff(c, 0, 12, 14, 0xffffff, 1, 0.05, 0.08, 500, 0.8); }, { say: 'snort' }), // paws the ground and snorts steam
  robot: TR(c => { c.rig.rotation.z = Math.round(Math.sin(c.k * PI * 2) * 2) * 0.4; if (Math.random() < 0.2) puff(c, 0, 0, 26, 0x5ad7ff, 1, 0.2, 0.2, 400, 0.6); }, { say: 'beep' }),
  llama: TR(c => { if (c.k > 0.4 && c.k < 0.6) puff(c, 0, 16, 22, 0xe8f6e8, 1, 0.05, 0.12, 600, 0.7); ACT.rear(c, 0.2); }, { say: 'spit' }), // spits
  capybara: TR(c => ACT.squat(c, 0.15), { sym: ['Z', '#9ad0ff'], dur: 2000 }),                                          // the chillest animal there is
  beaver: TR(c => { ACT.peck(c, 0.3, 6); if (Math.random() < 0.4) puff(c, 0, 10, 6, 0xc9a06a, 1, 0.12, 0.12, 500, 0.6); }, { say: 'chomp' }), // gnaws wood
  frog: TR(c => ACT.hop(c, 12), { say: 'ribbit' }),
  snail: TR(c => { c.rig.scale.z = 1 - Math.sin(c.k * PI) * 0.35; }, { dur: 1800 }),                                    // tucks into its shell
  kangaroo: TR(c => ACT.hop(c, 16)),
  crab: TR(c => { c.rig.position.x = Math.sin(c.k * PI * 2) * 6 * Z; }, { say: 'chomp' }),                              // scuttles side to side
  monkey: TR(c => { ACT.hop(c, 10); ACT.spin(c); }, { say: 'laugh' }),
  squirrel: TR(c => { ACT.tall(c, 0.2); ACT.wiggle(c); }, { say: 'chirp' }),
  santa: TR(c => ACT.shake(c, 0.2, 0.03), { say: 'hoho', sym: ['★', '#ffd23f'] }),
  ghost: TR(c => { c.rig.position.z = Math.sin(c.k * PI) * 8 * Z; ACT.spin(c); }, { say: 'boo', sym: ['BOO', '#ffffff'] }),
  car: TR(c => { if (Math.random() < 0.35) puff(c, 0, -12, 5, 0x8a8f98, 1, 0.05, 0.08, 600, 0.9); ACT.shake(c, 0.05, 0.2); }, { say: 'honk' }),
  snowman: TR(c => { ACT.sway(c); if (Math.random() < 0.4) puff(c, 0, 0, 34, 0xffffff, 1, 0.2, 0.15, 900, 0.5); }),
  leprechaun: TR(c => { ACT.sway(c); ACT.hop(c, 5); if (Math.random() < 0.25) puff(c, 0, 0, 20, 0xffd23f, 1, 0.2, 0.25, 700, 0.7); }, { sym: ['★', '#3ccf6e'] }), // dances a jig, drops gold
  turkey: TR(c => ACT.shake(c, 0.3, 0.09), { say: 'gobble', sym: ['GOBBLE!', '#d62828'] }),
  fox: TR(c => { c.rig.position.z = Math.sin(c.k * PI) * 10 * Z; c.rig.rotation.x = -Math.sin(c.k * PI) * 0.6; }),   // pounces nose-first
  panda: TR(c => { ACT.roll(c); if (Math.random() < 0.2) puff(c, 0, 8, 10, 0x3ccf6e, 1, 0.1, 0.12, 500, 0.6); }, { dur: 1500 }), // rolls and munches bamboo
  cat: TR(c => ACT.tall(c, 0.12), { say: 'meow', sym: ['♥', '#ff5d9e'] }),
  dog: TR(c => ACT.shake(c, 0.2, 0.12), { say: 'woof', sym: ['♥', '#ff5d9e'] }),                                         // wags all over
  owl: TR(c => { c.rig.rotation.z = Math.sin(c.k * PI) * PI; }, { say: 'hoot', dur: 1600 }),                             // turns all the way round
  koala: TR(c => ACT.squat(c, 0.12), { sym: ['Z', '#9ad0ff'], dur: 2200 }),                                            // dozes off
  unicorn: TR(c => { ACT.rear(c, 0.45); if (Math.random() < 0.5) puff(c, 0, 0, 30, [0xff5d9e, 0xffd23f, 0x3ccf6e, 0x3a86ff, 0xb08bff][Math.floor(Math.random() * 5)], 1, 0.15, 0.2, 800, 0.6); }, { say: 'neigh' }), // rainbow sparkles
  dragon: TR(c => { if (c.k > 0.2 && c.k < 0.8) { const [fx, fy] = c.fwd(); const p = c.at(0, 14, 22); for (let i = 0; i < 2; i++) particle(p.x, p.y, p.z, Math.random() < 0.5 ? 0xff7a00 : 0xffd23f, 0.08, 0.05, 450, 1.2); } ACT.rear(c, 0.15); }, { say: 'roar' }), // breathes fire
  alien: TR(c => { c.rig.position.z = Math.sin(c.k * PI) * 10 * Z; if (Math.random() < 0.3) puff(c, 0, 0, 0, 0x7cff6a, 1, 0.1, 0.05, 600, 0.6); }, { say: 'zap', sym: ['?', '#7cff6a'] }),
  dino: TR(c => { ACT.rear(c, 0.4); if (c.start && c.local) camShake = Math.max(camShake, 0.5); }, { say: 'roar' }),
  piggybank: TR(c => { ACT.shake(c, 0.3, 0.1); if (Math.random() < 0.3) puff(c, 0, 0, 22, 0xffd23f, 1, 0.15, 0.2, 700, 0.8); }, { say: 'jingle' }), // rattles out coins
  frankenstein: TR(c => { ACT.shake(c, 0.08, 0.3); if (Math.random() < 0.45) puff(c, Math.random() < 0.5 ? -6 : 6, 0, 26, 0xbfe7ff, 1, 0.2, 0.15, 300, 0.5); }, { say: 'groan' }), // sparks from the bolts
  mallard: TR(c => { c.rig.rotation.x = -Math.sin(c.k * PI) * 1.3; }, { say: 'quack' }),                                 // dabbles, tail up
  goose: TR(c => { ACT.flap(c); ACT.rear(c, 0.2); }, { say: 'honk' }),
  racehorse: TR(c => ACT.rear(c, 0.55), { say: 'neigh' }),
  fish: TR(c => { ACT.shake(c, 0.4, 0.1); if (Math.random() < 0.3) puff(c, 0, 6, 10, 0xbfe7ff, 1, 0.03, 0.12, 900, 0.6, -0.0001); }, { say: 'bubble' }),
  giraffe: TR(c => { ACT.graze(c); if (Math.random() < 0.15) puff(c, 0, 14, 30, 0x3ccf6e, 1, 0.1, 0.05, 500, 0.6); }),
  clown: TR(c => { if (c.start) { const b = BalloonAnimal(); const p = c.at(10, 6, 18); floatAway(b, p, 2800); } ACT.sway(c); }, { say: 'honk', dur: 1400 }), // twists up a balloon animal
  polarbear: TR(c => { ACT.rear(c, 0.4); ACT.tall(c, 0.15); }, { say: 'roar' }),
  alligator: TR(c => ACT.shake(c, 0.15, 0.3), { say: 'chomp' }),
  yeti: TR(c => { ACT.shake(c, 0.12, 0.2); if (Math.random() < 0.4) puff(c, 0, 0, 30, 0xffffff, 1, 0.2, 0.15, 900, 0.5); }, { say: 'roar' }), // beats its chest
  tiger: TR(c => { c.rig.scale.y = 1 + Math.sin(c.k * PI) * 0.2; c.rig.rotation.x = Math.sin(c.k * PI) * 0.2; }, { say: 'roar' }), // a long stretch
  elephant: TR(c => { if (c.k > 0.3 && c.k < 0.7) puff(c, 0, 14, 22, 0x6ab0d8, 2, 0.06, 0.35, 900, 0.7); ACT.rear(c, 0.15); }, { say: 'trumpet' }), // sprays water from its trunk
  axolotl: TR(c => { ACT.wiggle(c); if (Math.random() < 0.25) puff(c, 0, 6, 10, 0xbfe7ff, 1, 0.03, 0.12, 900, 0.6, -0.0001); }, { sym: ['♥', '#ff8fb3'] }),
  whale: TR(c => { if (c.k > 0.2 && c.k < 0.6) puff(c, 0, 2, 22, 0xbfe7ff, 2, 0.05, 0.45, 900, 0.8); }, { say: 'whistle' }), // blows a spout
  moose: TR(c => ACT.shake(c, 0.25, 0.06), { say: 'moo' }),
  nutcracker: TR(c => { ACT.hop(c, 3); c.rig.rotation.z = 0; }, { say: 'chomp', sym: ['♪', '#ffd23f'] }),                 // marches in place, cracks a nut
  gummy: TR(c => ACT.wiggle(c), { say: 'squeak' }),
  pinata: TR(c => { ACT.sway(c); if (c.k > 0.35 && c.k < 0.6) { const p = c.at(0, 16, 24); particle(p.x, p.y, p.z, CANDY[Math.floor(Math.random() * CANDY.length)], 0.12, 0.25, 900, 1); } }, { say: 'squeak' }), // spits out candy
  meerkat: TR(c => { ACT.tall(c, 0.25); c.rig.rotation.z = Math.sin(c.k * PI * 3) * 0.5; }, { sym: ['!', '#ffd23f'], dur: 1800,
    move: c => { c.rig.rotation.x = -1.05; c.rig.position.z = -4 * Z; } }),                                               // runs on all fours, pops up to look around
  riverboatmouse: TR(c => ACT.hop(c, 3), { say: 'whistle', sym: ['♪', '#ffffff'] }),                                      // whistles a tune
  elf: TR(c => ACT.hop(c, 6), { say: 'jingle', sym: ['♪', '#3ccf6e'] }),
  spaceman: TR(c => { c.rig.position.z = Math.sin(c.k * PI) * 14 * Z; c.rig.rotation.y = Math.sin(c.k * PI) * 0.6; }, { sym: ['★', '#ffffff'], dur: 2000 }), // floats in low gravity
  ronaldduck: TR(c => ACT.shake(c, 0.35, 0.15), { say: 'quack', sym: ['!', '#ff3b30'] }),                                 // has a little tantrum
  chipmunk: TR(c => { c.rig.scale.x = 1 + Math.sin(c.k * PI) * 0.25; ACT.peck(c, 0.2, 4); }, { say: 'chirp' }),           // stuffs its cheeks
  turtle: TR(c => { c.rig.scale.z = 1 - Math.sin(c.k * PI) * 0.35; }, { dur: 1800 }),                                    // pulls into its shell
  peacock: TR(c => { if (c.ud.fan) c.ud.fan.rotation.y = Math.sin(c.t * 0.02) * 0.08; }, { say: 'honk',
    move: c => { if (c.ud.fan) { c.ud.fan.scale.set(0.3, 1, 0.45); } },
    still: c => { if (c.ud.fan) { const s = c.ud.fan.scale; s.x += (1 - s.x) * 0.1; s.z += (1 - s.z) * 0.1; } } }), // tail shut while walking, fanned out when stopped
  zebra: TR(c => ACT.graze(c), { say: 'neigh' }),
  hippo: TR(c => { ACT.rear(c, 0.4); ACT.tall(c, 0.1); }, { say: 'snort', dur: 1500 }),                                 // a huge yawn
  buffalo: TR(c => { ACT.shake(c, 0.12, 0.1); if (Math.random() < 0.35) puff(c, 0, 8, 1, 0xc9a06a, 1, 0.15, 0.08, 500, 0.8); }, { say: 'snort' }), // paws up dust
  rhino: TR(c => { c.rig.position.y = Math.sin(c.k * PI * 2) * 3 * Z; if (Math.random() < 0.35) puff(c, 0, 0, 1, 0xc9a06a, 1, 0.15, 0.08, 500, 0.8); }, { say: 'snort' }),
  ostrich: TR(c => { const nk = c.ud.neck; if (nk) nk.rotation.x = -Math.min(1, Math.sin(c.k * PI) * 1.6) * 2.1; c.rig.rotation.x = -Math.min(1, Math.sin(c.k * PI) * 1.6) * 0.45; if (c.ud.sand) c.ud.sand.visible = c.k > 0.15 && c.k < 0.85; }, { dur: 2600 }), // hides its head in the sand
  baboon: TR(c => { ACT.shake(c, 0.15, 0.12); ACT.hop(c, 3); }, { say: 'laugh' }),
  vulture: TR(c => { c.ud.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? 1 : -1) * Math.sin(c.k * PI) * 1.2; }); }, { dur: 1600 }), // spreads its wings
  gazelle: TR(c => ACT.hop(c, 14)),
  werewolf: TR(c => ACT.rear(c, 0.6), { say: 'howl', sym: ['☾', '#fff3b0'], dur: 1600 }),
  lagoon: TR(c => { if (Math.random() < 0.4) puff(c, 0, 0, 20, 0x6ab0d8, 1, 0.08, 0.02, 700, 0.6); ACT.sway(c); }, { say: 'bubble' }), // drips
  dracula: TR(() => {}, { noAct: true, still: c => batForm(c, true), move: c => batForm(c, false) }), // POOF: a vampire bat while standing still, Dracula again when he moves
  mummy: TR(c => { ACT.shake(c, 0.1, 0.05); if (Math.random() < 0.3) puff(c, 0, 0, 14, 0xd9c8a0, 1, 0.1, 0.05, 700, 0.6); }, { say: 'groan' }), // shakes off dust
  toaster: TR(c => { if (c.ud.pop) c.ud.pop.forEach(p => { p.position.z = p.userData.z0 + Math.sin(c.k * PI) * 9 * Z; }); if (c.k > 0.4 && Math.random() < 0.3) puff(c, 0, 0, 22, 0x8a8f98, 1, 0.05, 0.1, 700, 0.7); }, { say: 'ding' }), // pops the toast
  kiwi: TR(c => ACT.peck(c, 0.7, 3), { say: 'whistle' }),                                                               // probes the ground with its long beak
  policecar: TR(c => { if (c.ud.siren) { const f = Math.floor(c.t / 120) % 2; c.ud.siren[0].emissive.setHex(f ? 0xff2020 : 0); c.ud.siren[1].emissive.setHex(f ? 0 : 0x2060ff); } }, { say: 'siren', dur: 900 }),
  flea: TR(c => ACT.hop(c, 22)),
  wizard: TR(c => { ACT.spin(c); if (Math.random() < 0.5) puff(c, 0, 0, 30, Math.random() < 0.5 ? 0xb08bff : 0xffd23f, 1, 0.2, 0.2, 700, 0.6); }, { sym: ['★', '#b08bff'] }), // casts a spell
  gingerbread: TR(c => { ACT.hop(c, 5); if (Math.random() < 0.25) puff(c, 0, 0, 10, 0xc98a4a, 1, 0.12, 0.1, 500, 0.5); }),   // "can't catch me!" — leaves crumbs
  balloondog: TR(c => { c.rig.position.z = Math.sin(c.k * PI * 2) * 4 * Z; ACT.wiggle(c); }, { say: 'squeak' }),           // bobs and squeaks
  emu: TR(c => { const nk = c.ud.neck; if (nk) nk.rotation.x = Math.sin(c.k * PI * 6) * 0.35 * Math.sin(c.k * PI); ACT.squat(c, 0.08); }, { say: 'boom', sym: ['BOOM BOOM!', '#7a5a3a'], dur: 1500 }), // the emu's deep drumming call
  sabretooth: TR(c => ACT.rear(c, 0.55), { say: 'roar', sym: ['RAWR!', '#c89a5a'], dur: 1300 }),
  longrooster: TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 1.6), nk = c.ud.neck, hd = c.ud.headG; if (nk && hd) { nk.scale.z = 1 + 4.2 * s; hd.position.z = 4.2 * 7.5 * s * Z; hd.position.y = -0.4 * s * Z; } }, { say: 'crow', sym: ['COCK-A-DOODLE-DOO!', '#d62828'], dur: 1600 }), // stretches that neck even higher to crow
  platypus: TR(c => { const tl = c.ud.tail; if (tl) tl.rotation.x = Math.max(0, Math.sin(c.k * PI * 3)) * 0.9; if (c.k > 0.3 && c.k < 0.36) puff(c, 0, -14, 2, 0x8ad0f0, 6, 0.14, 0.2, 600, 1.2); }, { say: 'slap', sym: ['SLAP!', '#7a5232'], dur: 1300 }), // slaps its tail
  friedchicken: TR(c => { ACT.shake(c, 0.05, 0.25); if (Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 10, 0, 22, 0xf4f4f4, 1, 0.04, 0.08, 1200, 2); if (Math.random() < 0.2) puff(c, 0, 4, 10, 0xc8861e, 1, 0.12, 0.1, 600, 0.8); }, { say: 'sizzle', sym: ['SIZZLE!', '#c8861e'], dur: 1600 }), // still sizzling: steam and crumbs
  roastturkey: TR(c => { ACT.wiggle(c); if (Math.random() < 0.6) puff(c, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, 26, 0xf4f4f4, 1, 0.04, 0.09, 1300, 2.2); }, { say: 'sizzle', sym: ['STEAMING HOT!', '#b8661e'], dur: 1700 }), // wobbles like jelly, steaming
  skunk: TR(c => { const tl = c.ud.tail, s = Math.sin(c.k * PI); if (tl) tl.rotation.x = -0.35 + 0.35 * s + Math.sin(c.t * 0.05) * 0.1 * s; if (c.k > 0.3 && Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 10, -12, 18, 0x9acd32, 1, 0.05, 0.05, 1500, 2.4); }, { say: 'fart', sym: ['P-U!', '#7cb342'], dur: 1800 }), // raises its tail and lets off a green stink cloud
  armadillo: TR(c => { const b = Math.min(1, Math.sin(c.k * PI) * 4), th = (c.k < 0.5 ? c.k * 2 : 2 - c.k * 2) * PI * 2 * Math.min(1, Math.max(0, (Math.sin(c.k * PI) - 0.15) * 1.6)), hc = 7.5; c.ud.legs.forEach(l => { l.scale.z = 1 - 0.9 * b; }); c.rig.scale.set(1, 1 - 0.3 * b, 1 + 0.12 * b); c.rig.rotation.x = -th; c.rig.position.y = (3 * th - hc * Math.sin(th)) * Z; c.rig.position.z = (hc - hc * Math.cos(th)) * Z; }, { say: 'squeak', sym: ['ROLL UP!', '#a89478'], dur: 2000 }), // tucks its legs in, rolls forward like a ball and rolls back
  pufferfish: TR(c => { const p = c.ud.puff, s = Math.min(1, Math.sin(c.k * PI) * 1.5); if (p) { p.scale.setScalar(1 + 0.55 * s); p.position.z = (9 + 4 * s) * Z; } if (Math.random() < 0.2) puff(c, 0, 10, 12, 0xbfe8ff, 1, 0.05, 0.12, 700, 1); }, { say: 'bubble', sym: ['PUFF!', '#e8c860'], dur: 1700 }), // blows itself up like a spiky balloon
  chameleon: TR(c => { const s = Math.sin(c.k * PI); for (const m of c.ud.chamMats || []) { if (s > 0.08 && c.k < 0.8) m.color.setHSL((c.k * 1.8 + m.userData.o) % 1, 0.7, 0.52); else m.color.setHex(m.userData.c0); } const tg = c.ud.tongue; if (tg) { const f = c.k > 0.78 && c.k < 0.98 ? Math.sin((c.k - 0.78) / 0.2 * PI) : 0; tg.scale.y = 1 + 22 * f; tg.position.y = (14.5 + 11 * f) * Z; } }, { say: 'twinkle', sym: ['NOW YOU SEE ME!', '#5cb85c'], dur: 2400, move: c => (c.ud.chamMats || []).forEach(m => m.color.setHex(m.userData.c0)) }), // cycles through the colours, then shoots out its tongue
  woodpecker: TR(c => { const env = Math.min(1, Math.sin(c.k * PI) * 2.2), dr = Math.abs(Math.sin(c.k * PI * 14)); const ph = -(0.95 + 0.22 * dr) * env, hip = 5; c.rig.rotation.x = ph; c.rig.position.y = hip * Math.sin(ph) * Z; c.rig.position.z = (hip - hip * Math.cos(ph)) * Z; c.ud.legs.forEach(l => { l.rotation.x = -ph; }); /* bends at the hips: feet stay planted, only the body tips down */ if (env > 0.9 && dr > 0.9 && Math.random() < 0.6) puff(c, (Math.random() - 0.5) * 4, 15, 1, 0xa8784a, 2, 0.14, 0.12, 500, 0.8); }, { say: 'peck', sym: ['RAT-A-TAT!', '#d62828'], dur: 1800 }), // bends right down and drills the ground with its beak, chips flying
  aardvark: TR(c => { ACT.graze(c); const tg = c.ud.tongue; if (tg) { const f = Math.max(0, Math.sin(c.k * PI * 5)) * Math.sin(c.k * PI); tg.scale.y = 1 + 9 * f; tg.position.y = (23.4 + 4.5 * f) * Z; } if (Math.random() < 0.25) puff(c, (Math.random() - 0.5) * 8, 26, 1, 0x1d1d26, 1, 0.05, 0.03, 600, 0.5); }, { say: 'snort', sym: ['SLURP!', '#c8a898'], dur: 1800 }), // snuffles the ground, licking up ants
  alpaca: TR(c => { ACT.sway(c); ACT.wiggle(c); }, { say: 'hum', sym: ['HMMMM ♪', '#c8b48a'], dur: 1800 }), // hums to itself, fluff wobbling
  dodo: TR(c => { ACT.look(c); ACT.flap(c); }, { say: 'honk', sym: ['NOT EXTINCT!', '#6a7688'], dur: 1600 }),
  kookaburra: TR(c => { ACT.rear(c, 0.25); c.rig.rotation.y = Math.sin(c.t * 0.06) * 0.1 * Math.sin(c.k * PI); ACT.flap(c); }, { say: 'laugh', sym: ['HA-HA-HA-HA!', '#7a5a3a'], dur: 1800 }), // throws its head back and laughs
  komodo: TR(c => { const s = Math.sin(c.k * PI), tg = c.ud.tongue, tl = c.ud.tail; if (tg) tg.scale.y = 0.01 + Math.max(0, Math.sin(c.k * PI * 6)) * 1.4 * s; if (tl) tl.rotation.z = Math.sin(c.t * 0.01) * 0.35 * s; }, { say: 'hiss', sym: ['HISSS!', '#7a6a4a'], dur: 1600 }), // flicks its forked tongue and swishes its tail
  spider: TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 3); for (const m of c.ud.web || []) m.visible = c.k > m.userData.at && c.k < 0.97; c.ud.legs.forEach((l, i) => { const back = i >= 4, ph = c.t * (back ? 0.025 : 0.012) + i * 1.7; l.rotation.x = Math.sin(ph) * (back ? 0.55 : 0.12) * s; l.rotation.y = Math.cos(ph) * (back ? 0.35 : 0.05) * s; }); c.rig.position.z = Math.abs(Math.sin(c.t * 0.012)) * 0.6 * s * Z; }, { say: 'twinkle', sym: ['SPIN SPIN!', '#5a3a2a'], dur: 3200 }), // stays put, working its back legs as a web grows on the ground around it
  scorpion: TR(c => { const tl = c.ud.tail, f = Math.max(0, Math.sin(c.k * PI * 2)); if (tl) tl.rotation.x = -0.7 * f; for (const cl of c.ud.claws || []) cl.rotation.z = cl.userData.s * 0.4 * Math.sin(c.k * PI); }, { say: 'zap', sym: ['STING!', '#b8742a'], dur: 1300 }), // strikes with its stinger
  lobster: TR(c => { const s = Math.sin(c.k * PI); for (const cl of c.ud.claws || []) { cl.rotation.x = 0.6 * s; cl.rotation.z = cl.userData.s * Math.abs(Math.sin(c.k * PI * 4)) * 0.5; } }, { say: 'chomp', sym: ['SNAP SNAP!', '#d8342a'], dur: 1500 }), // raises and snaps its big claws
  orangutan: TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 1.5); c.ud.wings.forEach(w => { w.rotation.y = -w.userData.s * 2.6 * s; w.rotation.x = Math.sin(c.t * 0.02) * 0.3 * s; }); ACT.sway(c); }, { say: 'squeak', sym: ['OOK OOK!', '#c8581e'], dur: 1800 }), // stretches its long arms way up over its head
  gorilla: TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 1.6); c.ud.wings.forEach(w => { const beat = Math.max(0, Math.sin(c.t * 0.03 + (w.userData.s > 0 ? 0 : PI))); w.rotation.x = (1.2 + 0.5 * beat) * s; w.rotation.y = w.userData.s * 0.6 * s; }); ACT.rear(c, 0.12); }, { say: 'thump', sym: ['THUMP THUMP!', '#3a3a44'], dur: 1700 }), // beats its chest
  toucan: TR(c => { const be = c.ud.berry; if (be) { be.visible = c.k > 0.1 && c.k < 0.85; const q = Math.min(1, Math.max(0, (c.k - 0.1) / 0.75)); be.position.z = (23 + 20 * Math.sin(q * PI)) * Z; be.position.y = (16 - 4 * q) * Z; } c.rig.rotation.x = 0.25 * Math.sin(c.k * PI); }, { say: 'chirp', sym: ['GULP!', '#ff9f1c'], dur: 1600 }), // tosses a berry up and catches it
  raccoon: TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 1.6), L = c.ud.legs; c.rig.rotation.x = 0.5 * s; c.rig.position.z = 3 * s * Z; if (L[0] && L[1]) { L[0].rotation.x = (1.3 + Math.sin(c.t * 0.05) * 0.3) * s; L[1].rotation.x = (1.3 - Math.sin(c.t * 0.05) * 0.3) * s; } if (Math.random() < 0.25) puff(c, 0, 14, 12, 0x7ac8f0, 1, 0.08, 0.08, 500, 0.7); }, { say: 'squeak', sym: ['SCRUB SCRUB!', '#6a6a72'], dur: 1700 }), // sits up and washes its hands
  snowleopard: TR(c => { const tl = c.ud.tail, s = Math.sin(c.k * PI); if (tl) { tl.rotation.z = 1.6 * s; tl.rotation.x = 0.3 * s; } ACT.squat(c, 0.12); if (Math.random() < 0.25) puff(c, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20, 34, 0xffffff, 1, 0.02, -0.04, 1400, 0.9); }, { say: 'meow', sym: ['PURRR...', '#8a8a92'], dur: 1900 }), // curls its huge tail around itself as snow falls
  cheetah: TR(c => { const s = Math.sin(c.k * PI); c.ud.legs.forEach((l, i) => { l.rotation.x = (i < 2 ? -1 : 1) * Math.sin(c.t * 0.07) * 0.9 * s; }); c.rig.rotation.x = Math.sin(c.t * 0.07) * 0.1 * s; if (Math.random() < 0.4) puff(c, (Math.random() - 0.5) * 8, -12, 2, 0xc8a878, 1, 0.1, 0.06, 500, 1.2); }, { say: 'whoosh', sym: ['ZOOM!', '#e0b050'], dur: 1300 }), // sprints on the spot in a cloud of dust
  lemur: TR(c => { const s = Math.min(1, Math.sin(c.k * PI) * 1.6), L = c.ud.legs; c.rig.rotation.x = 0.85 * s; c.rig.position.z = 5 * s * Z; if (L[0] && L[1]) { L[0].rotation.y = 1.3 * s; L[1].rotation.y = -1.3 * s; } }, { say: 'chirp', sym: ['AHH, SUN!', '#ffb000'], dur: 2000 }), // sits up with its arms out to sunbathe
  porcupine: TR(c => { const q = c.ud.quills, s = Math.min(1, Math.sin(c.k * PI) * 1.6); if (q) { q.scale.set(1 + 0.15 * s, 1 + 0.15 * s, 1 + 0.35 * s); q.children.forEach(m => { m.rotation.x = m.userData.rx * (1 - s); }); } ACT.shake(c, 0.15, 0.08); }, { say: 'snort', sym: ['BACK OFF!', '#6a4a32'], dur: 1500 }), // its quills stand on end
  thimble: TR(c => { const nd = c.ud.needle, q = Math.abs(Math.sin(c.k * PI * 3)), hit = q < 0.12; if (nd) { nd.visible = c.k > 0.04 && c.k < 0.96; nd.position.z = (21.5 + 14 * q) * Z; } c.rig.scale.set(1 + (hit ? 0.06 : 0), 1 + (hit ? 0.06 : 0), 1 - (hit ? 0.1 : 0)); if (hit && Math.random() < 0.5) puff(c, 0, 0, 21, 0xfff4a0, 2, 0.15, 0.1, 300, 0.6); }, { say: 'clack', sym: ['TINK TINK!', '#e84a8a'], dur: 1800 }), // a needle jabs down and bounces off its dimpled top
  iron: TR(c => { c.rig.position.y = Math.sin(c.k * PI * 4) * 4 * Z; if (Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 6, 6, 2, 0xf4f4f4, 1, 0.06, 0.14, 900, 1.6); }, { say: 'sizzle', sym: ['PSSSHH!', '#3a86ff'], dur: 1600 }), // irons back and forth in clouds of steam
  battleship: TR(c => { const s = Math.sin(c.k * PI); for (const tr of c.ud.turrets || []) tr.rotation.z = 0.7 * s * tr.userData.d; if (c.k > 0.45 && c.k < 0.52) for (const y of [14, -15]) puff(c, 0, y, 9, 0x8a8a8a, 4, 0.12, 0.14, 800, 1.6); }, { say: 'boom', sym: ['BOOM!', '#c0392b'], dur: 1500 }), // swings its turrets round and fires
  racecar: TR(c => { c.rig.rotation.y = Math.sin(c.t * 0.12) * 0.04 * Math.sin(c.k * PI); c.rig.rotation.x = -0.05 * Math.sin(c.k * PI); if (Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 6, -14, 5, 0x9a9a9a, 1, 0.08, 0.06, 600, 1.2); }, { say: 'vroom', sym: ['VROOM!', '#d62828'], dur: 1400 }), // revs its engine
  wheelbarrow: TR(c => { const s = Math.sin(c.k * PI); c.rig.rotation.x = -0.35 * s; c.rig.position.z = 4 * s * Z; if (s > 0.6 && Math.random() < 0.6) puff(c, (Math.random() - 0.5) * 8, 12, 10, 0x6b4a2e, 1, 0.1, 0.05, 700, 1.2); }, { say: 'whoosh', sym: ['DUMP!', '#6b4a2e'], dur: 1500 }), // tips forward and dumps its dirt
  tophatpiece: TR(c => { const bn = c.ud.bunny, s = Math.min(1, Math.sin(c.k * PI) * 1.4); if (bn) { bn.visible = s > 0.05; bn.position.z = (14 + 10 * s) * Z; } if (c.k > 0.2 && c.k < 0.3) puff(c, 0, 0, 24, 0xffd23f, 3, 0.15, 0.2, 700, 1); }, { say: 'twinkle', sym: ['TA-DA!', '#d62828'], dur: 1800 }), // a rabbit pops out of the hat
  boot: TR(c => { ACT.hop(c, 8); if (Math.abs(Math.sin(c.k * PI * 2)) < 0.08 && c.k > 0.2) puff(c, 0, 0, 1, 0xc8b08a, 3, 0.15, 0.06, 500, 1.4); }, { say: 'stamp', sym: ['STOMP!', '#8b5a2b'], dur: 1300 }),
  scottie: TR(c => { const s = Math.sin(c.k * PI), L = c.ud.legs; c.rig.rotation.x = -0.25 * s; if (L[0] && L[1]) { L[0].rotation.x = Math.sin(c.t * 0.06) * s; L[1].rotation.x = -Math.sin(c.t * 0.06) * s; } if (Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 6, -6, 2, 0x6b4a2e, 1, 0.14, 0.14, 600, 1); }, { say: 'woof', sym: ['DIG DIG!', '#6b4a2e'], dur: 1500 }), // digs, sending dirt flying
  snowboarder: TR(c => { ACT.hop(c, 12); c.rig.rotation.z = Math.sin(c.k * PI) > 0.2 ? Math.min(1, (c.k - 0.1) / 0.8) * PI * 2 : 0; }, { say: 'whoosh', sym: ['OLLIE!', '#2ec4b6'], dur: 1300 }), // an ollie with a spin
  skier: TR(c => { ACT.wiggle(c); (c.ud.wings || []).forEach((w, k) => { w.rotation.x = -Math.abs(Math.sin(c.k * PI * 3 + k)) * 0.8; }); }, { say: 'whoosh', sym: ['SWOOSH!', '#e63946'], dur: 1400 }), // plants the poles
  grizzly: TR(c => ACT.rear(c, 0.6), { say: 'roar', sym: ['ROAR!', '#7a4e2c'], dur: 1300 }),
  salamander: TR(c => { if (c.ud.tongue) c.ud.tongue.visible = c.k < 0.9 && Math.sin(c.t * 0.03) > 0.2; ACT.look(c); }, { say: 'squeak', sym: ['FLICK!', '#ffd23f'], dur: 1500, move: c => { if (c.ud.tongue) c.ud.tongue.visible = false; } }),
  minieiffel: TR(c => { (c.ud.sparkle || []).forEach(m => m.material.emissive.setHex(c.k < 0.95 && Math.random() < 0.45 ? 0xffffff : 0)); }, { say: 'twinkle', sym: ['SPARKLE!', '#ffd23f'], dur: 1800, move: c => (c.ud.sparkle || []).forEach(m => m.material.emissive.setHex(0)) }), // the hourly sparkle
  mime: TR(c => { const s = Math.sin(c.k * PI); (c.ud.wings || []).forEach((w, k) => { w.rotation.x = -1.3 * s; w.rotation.y = (k ? 1 : -1) * 0.25 * Math.sin(c.t * 0.012 + k) * s; }); c.rig.rotation.z = Math.sin(c.t * 0.006) * 0.15 * s; }, { sym: ['. . .', '#ffffff'], dur: 2200 }), // trapped in an invisible box, without a sound
  doubledecker: TR(c => { const h = c.ud.busHead; if (h) { h.visible = c.k > 0.15 && c.k < 0.85; h.position.z = (24.6 + Math.sin(Math.min(1, Math.max(0, (c.k - 0.15) / 0.7)) * PI) * 1.4) * Z; } ACT.shake(c, 0.04, 0.15); }, { say: 'dingding', sym: ['DING DING!', '#c8102e'], dur: 1700, move: c => { if (c.ud.busHead) c.ud.busHead.visible = false; } }), // rings the bell; a passenger peeks out
  phonebox: TR(c => { const on = Math.floor(c.t / 120) % 2 && c.k < 0.95; (c.ud.boxLight || []).forEach(m => m.emissive.setHex(on ? 0xffffff : 0x333333)); ACT.shake(c, 0.07, 0.35); }, { say: 'ring', sym: ['RING RING!', '#c8102e'], dur: 1500, move: c => (c.ud.boxLight || []).forEach(m => m.emissive.setHex(0x333333)) }), // rings and rattles; the TELEPHONE signs flash
  royalguard: TR(c => { const lg = c.ud.legs || []; const s = Math.max(0, Math.sin(c.k * PI * 2)); if (lg[0]) lg[0].rotation.x = -s * 1.2 * (c.k < 0.5 ? 1 : 0); if (lg[1]) lg[1].rotation.x = -s * 1.2 * (c.k >= 0.5 ? 1 : 0); }, { say: 'stamp', sym: ['ATTEN-SHUN!', '#c8102e'], dur: 1500 }), // stamps to attention
  taxi: TR(c => { const L = c.ud.taxiLight; if (L) { const on = Math.floor(c.t / 260) % 2 && c.k < 0.95; L.forEach(m => m.emissive.setHex(on ? 0xa08a20 : 0)); } ACT.shake(c, 0.05, 0.2); }, { say: 'honk', sym: ['HONK!', '#ffc21a'], dur: 1600 }), // honks; the roof light blinks ON and OFF
  statuelady: TR(c => { const f = c.ud.torch; if (f) { const s = 1 + Math.sin(c.k * PI) * (0.45 + Math.sin(c.t * 0.04) * 0.25); f.scale.set(s, s, s); } if (Math.random() < 0.5) puff(c, 7, 1, 40, Math.random() < 0.5 ? 0xff7a00 : 0xffd23f, 1, 0.05, 0.12, 500, 0.8); }, { sym: ['★', '#5fb89a'], dur: 1700 }), // the torch flares up
  pizzachef: TR(c => { const d = c.ud.dough; if (d) { d.visible = c.k > 0.04 && c.k < 0.94; d.position.z = (40 + Math.abs(Math.sin(c.k * PI * 3)) * 6) * Z; d.rotation.z = c.t * 0.03; } }, { sym: ['MAMMA MIA!', '#2a9d3a'], dur: 1900, move: c => { if (c.ud.dough) c.ud.dough.visible = false; } }), // spins pizza dough overhead
  warthog: TR(c => { c.rig.rotation.x = -Math.min(1, Math.sin(c.k * PI) * 2) * 0.35; if (Math.random() < 0.3) puff(c, 0, 15, 2, 0x8a6a40, 1, 0.1, 0.1, 500, 0.7); }, { say: 'snort', dur: 1800 }), // kneels down and munches
  flamingo: TR(c => { const lg = c.ud.legs[1]; if (lg) lg.rotation.x = Math.min(1, Math.sin(c.k * PI) * 2) * 2.3; }, { dur: 2600 }), // stands on one leg
  hyena: TR(c => { ACT.shake(c, 0.25, 0.12); c.rig.position.z = Math.abs(Math.sin(c.k * PI * 4)) * 2 * Z; }, { say: 'laugh', sym: ['HA HA!', '#c9a26e'] }), // giggles
  camel: TR(c => { if (c.k > 0.4 && c.k < 0.6) puff(c, 0, 20, 27, 0xe8f6e8, 1, 0.05, 0.12, 600, 0.7); ACT.rear(c, 0.2); }, { say: 'spit', sym: ['PTOO!', '#8fd0ff'] }), // spits
  reindeer: TR(c => { const n = c.ud.nose; if (n) n.emissive.setRGB(0.33 + 0.67 * (Math.sin(c.t * 0.014) * 0.5 + 0.5) * Math.sin(c.k * PI), 0.02, 0.02); ACT.look(c); }, { sym: ['★', '#ff2020'], dur: 1800 }), // its nose glows
  popcorn: TR(c => { ACT.hop(c, 4); if (Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 24, Math.random() < 0.7 ? 0xfff6dc : 0xffe066, 1, 0.15, 0.3, 900, 0.9); }, { say: 'pop' }), // kernels pop out
  jellyfish: TR(c => { const s = Math.sin(c.k * PI * 3); c.rig.scale.set(1 + s * 0.12, 1 + s * 0.12, 1 - s * 0.15); const g = c.ud.glow; if (g) { const a = Math.abs(s); g.emissive.setRGB(0.31 + 0.5 * a, 0.06 + 0.25 * a, 0.25 + 0.45 * a); } }, { say: 'bubble', dur: 2000,
    still: c => jellyWave(c), move: c => jellyWave(c) }), // glows and pulses
  hamster: TR(c => { if (c.ud.ball) c.ud.ball.rotation.x = -c.t * 0.03; if (c.ud.ham) c.ud.ham.position.z = Math.abs(Math.sin(c.t * 0.03)) * 1.5 * Z; }, { say: 'squeak', dur: 1600, move: c => { if (c.ud.ball) c.ud.ball.rotation.x = -c.t * 0.02; } }), // runs in its ball
  octopus: TR(c => { if (c.k > 0.3 && c.k < 0.5 && Math.random() < 0.6) puff(c, 0, -8, 10, 0x2a1a3a, 1, 0.05, 0.12, 900, 1.3); ACT.squat(c, 0.15); }, { say: 'bubble', sym: ['SPLOT!', '#9b5de5'], still: c => jellyWave(c), move: c => jellyWave(c) }), // squirts ink
  trex: TR(c => { ACT.shake(c, 0.12, 0.15); c.rig.position.z = Math.abs(Math.sin(c.k * PI * 3)) * 2 * Z; }, { say: 'roar', sym: ['ROAR!', '#8b5a2b'] }), // a tiny roar
  cowpoke: TR(c => { const l = c.ud.lasso; if (l) { l.visible = c.k > 0.03 && c.k < 0.95; l.rotation.z = c.t * 0.02; } }, { say: 'whistle', sym: ['YEE-HAW!', '#b5793a'], dur: 2000, move: c => { if (c.ud.lasso) c.ud.lasso.visible = false; } }), // twirls a lasso
  parrot: TR(c => { ACT.flap(c); ACT.hop(c, 2); }, { say: 'chirp', sym: ['HELLO!', '#e63946'] }), // says hello
  poodle: TR(c => { const s = 1 + Math.sin(c.k * PI) * 0.15; c.rig.scale.set(s, s, s); ACT.hop(c, 3); }, { say: 'woof', sym: ['♥', '#ff8fb3'] }), // fluffs up and prances
  horseknight: TR(c => ACT.rear(c, 0.5), { say: 'neigh', sym: ['HUZZAH!', '#d4a017'] }), // the horse rears up
  seaturtle: TR(c => { const k = Math.min(1, Math.sin(c.k * PI) * 2); if (c.ud.head) c.ud.head.position.y = -9 * k * Z; if (c.ud.flips) c.ud.flips.scale.setScalar(1 - 0.6 * k); }, { dur: 2200 }), // pulls into its shell
  narwhal: TR(c => { const h = c.ud.hornTip; if (h && Math.random() < 0.5) puff(c, (Math.random() - 0.5) * 4, h[1], h[2] + (Math.random() - 0.5) * 4, Math.random() < 0.5 ? 0xffffff : 0xffe066, 1, 0.05, 0.1, 500, 0.6); if (c.ud.tail) c.ud.tail.rotation.x = Math.sin(c.t * 0.01) * 0.4; }, { say: 'ding', sym: ['✦', '#ffe066'] }), // horn sparkles
  sloth: TR(c => { const k = Math.min(1, Math.sin(c.k * PI) * 2.2); c.rig.rotation.y = PI * k; c.rig.position.z = 30 * k * Z; if (c.ud.branch) c.ud.branch.visible = k > 0.6; }, { sym: ['Zzz', '#9a7a5a'], dur: 3200, move: c => { if (c.ud.branch) c.ud.branch.visible = false; } }), // falls asleep hanging upside down
  bee: TR(c => { const a = c.k * PI * 4; c.rig.position.x = Math.sin(a) * 5 * Z; c.rig.position.y = (1 - Math.cos(a)) * 3 * Z; ACT.flap(c); }, { say: 'buzz', dur: 1800 }), // buzzes in a loop
  mariachi: TR(c => { if (c.ud.strum) c.ud.strum.rotation.y = Math.sin(c.t * 0.05) * 0.6; ACT.hop(c, 1.5); if (Math.random() < 0.12) { const m = trailNote(Math.floor(Math.random() * 4)); m.scale.setScalar(1.6); c.root.updateMatrixWorld(); const w = new THREE.Vector3(0, 6 * Z, 16 * Z); c.rig.localToWorld(w); m.position.copy(w); scene.add(m); FXS.push({ m, t: 0, life: 1200, vz: 0.025, vx: (Math.random() - 0.5) * 0.02 }); } }, { say: 'mariachi', sym: ['¡AY, AY, AY!', '#d62828'], dur: 2200 }), // strums the guitar and sings
  bubi: TR(c => { const b = c.ud.bags; if (b) { b.visible = c.k > 0.05 && c.k < 0.95; b.position.z = Math.abs(Math.sin(c.k * PI * 4)) * 1.6 * Z; b.rotation.z = Math.sin(c.t * 0.012) * 0.08; } ACT.hop(c, 2); if (c.k > 0.3 && c.k < 0.34) puff(c, 0, 0, 30, 0xffd23f, 6, 0.2, 0.25, 700, 0.8); }, { say: 'kaching', sym: ['SHOP!', '#ff5d9e'], dur: 1900 }), // pulls out her shopping bags
  junior: TR(c => { ACT.squat(c, 0.12); if (c.k > 0.2 && c.k < 0.6 && Math.random() < 0.7) puff(c, (Math.random() - 0.5) * 6, -8, 8, Math.random() < 0.6 ? 0x9ab84a : 0xc8d870, 2, 0.1, 0.06, 1400, 2.6); }, { say: 'fart', sym: ['PFFT!', '#7da24a'], dur: 1500 }), // he's gassy
  mermaid: TR(c => { if (c.ud.tail) c.ud.tail.rotation.x = Math.sin(c.k * PI * 4) * 0.5; if (c.k > 0.45 && c.k < 0.6) puff(c, 0, -6, 4, Math.random() < 0.5 ? 0xffffff : 0x8fd8ff, 1, 0.15, 0.3, 700, 0.8); }, { say: 'bubble', sym: ['SPLASH!', '#2ec4b6'] }), // flips her tail
  goldengoose: TR(c => { ACT.flap(c); if (Math.random() < 0.4) puff(c, 0, 0, 20, 0xffd23f, 1, 0.2, 0.2, 700, 0.7); }, { say: 'honk', sym: ['★', '#ffc81f'] }), // golden sparkles
};
const CANDY = [0xff5d9e, 0xffd23f, 0x3a86ff, 0x3ccf6e, 0xff9f1c, 0xb08bff, 0xffffff];
function batForm(c, still) { // Dracula's vampire bat
  const u = c.ud, b = u.bat; if (!b) return;
  const poof = () => { for (const col of [0x5a4a6a, 0x8a7a9a, 0x2a2234]) puff(c, 0, 0, 16, col, 6, 0.22, 0.12, 700, 1.4); say(c, 'poof'); };
  if (!still) { if (u.isBat) { u.isBat = false; c.rig.visible = true; b.visible = false; poof(); } return; }
  if (!u.isBat && c.t - u.still > 700) { u.isBat = true; c.rig.visible = false; b.visible = true; poof(); }
  if (u.isBat) { b.position.z = (16 + Math.sin(c.t * 0.006) * 3) * Z; const f = Math.sin(c.t * 0.03) * 0.7; b.userData.wl.rotation.y = f; b.userData.wr.rotation.y = -f; }
}
function jellyWave(c) { const tn = c.ud.tent; if (tn) tn.children.forEach(t => { t.rotation.x = Math.sin(c.t * 0.006 + t.userData.p) * 0.3; t.rotation.y = Math.cos(c.t * 0.005 + t.userData.p) * 0.2; }); }
function gearAnim(ud, t, moving) { // gear that moves: the knight's visor, the melting ice cream, the snowboard and the skis
  if (moving) ud.lastMove = t; const going = moving || t - (ud.lastMove || -1e9) < 450; // still counts as on the move between quick hops
  if (ud.board) { const b = ud.board; b.k = (b.k || 0) + ((going ? 1 : 0) - (b.k || 0)) * 0.25; b.g.rotation.z = (1 - b.k) * PI / 2; } // the snowboard stays on the snow: turned sideways to stop, pointing the way you go when moving
  if (ud.skis) { ud.skiA = (ud.skiA || 0) + ((going ? 0 : 1) - (ud.skiA || 0)) * 0.2; for (const sk of ud.skis) sk.rotation.z = sk.userData.side * ud.skiA * sk.userData.pz; } // stopped: the skis make a pizza wedge, tips together
  if (ud.phones && !going && (ud.tAct === null || ud.tAct === undefined)) ud.rig.rotation.x = Math.sin(t * 0.012) * 0.07; // headphones on: nodding along to the beat
  if (ud.visor) ud.visor.rotation.x += ((moving ? 2.3 : 0) - ud.visor.rotation.x) * 0.15;
  if (ud.drips) for (const d of ud.drips) { const f = 0.3 + ((t * 0.00025 + d.userData.o) % 1) * 1.3; d.scale.z = f; d.position.z = (d.userData.z0 - d.userData.len * f / 2) * Z; }
}
function runTrait(root, ud, t, moving, local) {
  if (root) gearAnim(ud, t, moving);
  const own = TRAITS[ud.id], pick = () => ud.ballet && (!own || (ud.bTurn || 0) % 2 === 0 && ud.bTurn) ? BALLET_TR : own; /* ballet shoes ADD a dance: the character's own move first, then a ballet move, taking turns */
  let T = pick(); if (!T || !root) return;
  if (moving) { if (ud.tAct !== null && ud.tAct !== undefined) restorePose(ud); ud.still = t; ud.tAct = null; if (T.move) T.move(tctx(root, ud, t, 0, false, local)); return; } // cut short by moving: back to normal first
  if (ud.still === undefined) ud.still = t;
  if (ud.tAct === null || ud.tAct === undefined) {
    if (T.still) T.still(tctx(root, ud, t, 0, false, local));
    if (!T.noAct && t - ud.still > 900 && (!ud.nextAct || t > ud.nextAct)) { if (ud.ballet && own) { ud.bTurn = (ud.bTurn || 0) + 1; T = pick(); } ud.tAct = t; ud.nextAct = t + (T.dur || 1200) + 2400 + Math.random() * 1600; const c = tctx(root, ud, t, 0, true, local); if (T.say) say(c, T.say); if (T.sym) sym(c, T.sym[0], T.sym[1]); T.act(c); }
    else if (!ud.float && ud.rig.position.z !== 0) ud.rig.position.z *= 0.7;
    return;
  }
  const k = (t - ud.tAct) / (T.dur || 1200);
  if (k >= 1) { ud.tAct = null; restorePose(ud); return; } // finished: back to normal
  if (T.still) T.still(tctx(root, ud, t, k, false, local));
  T.act(tctx(root, ud, t, k, false, local));
}
function traitDie(kind) { // special ends when a vehicle hits you
  if (save.skin === 'hyena') voice('laugh'); // the hyena laughs when you go
  const id = save.skin, hit = SPLAT_KINDS.has(kind) || ['car', 'truck', 'train', 'subway', 'police', 'sleigh', 'bus', 'schoolbus'].includes(kind);
  if (!hit || !P.mesh) return;
  const p = P.mesh.position, burst = (cols, n, spd = 0.35, up = 0.5, size = 1.2) => { for (let i = 0; i < n; i++) particle(p.x, p.y, p.z + 14 * Z, cols[Math.floor(Math.random() * cols.length)], spd, up, 1400, size); };
  if (id === 'pinata') { burst(CANDY, 60); voice('squeak'); P.mesh.visible = false; }                                         // explodes into candy
  else if (id === 'balloondog') { burst([0xff5d9e, 0xff8fb3], 24, 0.4, 0.4, 0.8); tone(120, 0.12, { type: 'square', v: 0.2 }); P.mesh.visible = false; } // POP!
  else if (id === 'piggybank') burst([0xffd23f, 0xe8b830], 30);
  else if (id === 'gifty') burst(CANDY, 40);
  else if (id === 'gummy') burst([0x3ccf6e, 0x7cff6a], 20, 0.3, 0.3);
  else if (id === 'snowman') burst([0xffffff, 0xe8f4ff], 30);
  else if (id === 'popcorn') { burst([0xfff6dc, 0xffe9a0, 0xffffff], 50); voice('pop'); P.mesh.visible = false; } // bursts into popcorn
  else if (id === 'goldengoose') burst([0xffd23f, 0xe8b830], 30);
}
function BalloonAnimal() { // a little balloon dog the clown twists up; it floats away
  const g = new THREE.Group(), c = [0xff5d9e, 0x3a86ff, 0xffd23f, 0x3ccf6e, 0xb08bff][Math.floor(Math.random() * 5)], m = new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0xffffff });
  const s = (w, d, h, x, y, z) => { const b = new THREE.Mesh(geo(w, d, h), m); b.position.set(x * Z, y * Z, z * Z); g.add(b); };
  s(3, 8, 3, 0, 0, 6); s(3, 3, 5, 0, 4, 10); s(3, 5, 3, 0, 6.5, 12); for (const x of [-1.6, 1.6]) { s(1.6, 1.6, 4, x, 3, 2); s(1.6, 1.6, 4, x, -3, 2); s(1.6, 1.6, 3, x, 4, 14); } s(1.4, 1.4, 4, 0, -4, 9);
  const str = new THREE.Mesh(geo(0.3, 0.3, 12), mat(0xffffff)); str.position.set(0, 0, -2 * Z); g.add(str);
  return g;
}

/* ================= player update ================= */
function updatePlayer(dt) {
  if (!P.mesh) return;
  speedTick(); mpTick();
  const rig = P.mesh.userData.rig, ud = P.mesh.userData;
  if (state === 'play') {
    if (P.hop) {
      const h = P.hop, t = Math.min((gt - h.t0) / HOP_MS, 1), m = moveAnim(h.style, t, ud);
      P.x = lerp(h.fx, h.tx, m.p); P.y = lerp(h.fy, h.ty, m.p); P.z = lerp(h.fz, h.tz, m.p) + m.z;
      if (t >= 1) land();
    } else {
      const k = (gt - P.landT) / 130;
      const sq = k >= 0 && k < 1 ? Math.sin(k * PI) * 0.2 : 0;
      rig.scale.set(1 + sq * 0.4, 1 + sq * 0.4, 1 - sq);
      settle(ud);
      if (P.pad) {
        const L = lanes[P.lane];
        P.x = P.pad.position.x + P.padOff; P.z = P.pad.position.z + rideTop(P.pad) * Z;
        if (Math.abs(P.x) > HALF + LW * 0.4) die('swept');
        else P.col = colOf(P.x);
        if (!L) P.pad = null;
        else if (L.bridges) for (const c of L.bridges) if (Math.abs(P.x - colX(c)) < 30 * Z && Math.sign(colX(c) - P.x) === L.dir) { // reaching a bridge: hop up onto it
          P.pad = null; P.hop = { t0: gt, fx: P.x, fy: P.y, fz: P.z, tx: colX(c), ty: P.y, tz: (L.top + BR_TOP) * Z, fl: P.lane, tl: P.lane, tcol: c, dir: L.dir > 0 ? 'right' : 'left', style: moveStyle() }; break; }
      } else if (lanes[P.lane] && lanes[P.lane].type === 'belt' && state === 'play') { // the conveyor carries you
        const L = lanes[P.lane]; P.x += L.dir * L.speed * dt;
        if (Math.abs(P.x) > HALF + LW * 0.2) die('belt'); else P.col = clamp(colOf(P.x), 0, COLS - 1);
      }
    }
    // collisions: the lane the body is in right now
    const li = P.hop ? ((gt - P.hop.t0) / HOP_MS < 0.5 ? P.hop.fl : P.hop.tl) : P.lane;
    const L = laneAt(li);
    if (L && state === 'play') {
      const half = 7 * Z;
      if (L.type === 'road') for (const v of L.items) { if (Math.abs(v.position.x - P.x) < v.userData.len / 2 + half - 4) { die(v.userData.kind || L.kind); break; } }
      if (L.type === 'press' || L.type === 'trap') for (const pd of L.pads) if (pd.deadly && Math.abs(P.x - colX(pd.c)) < LW * 0.42) { die(L.kill); break; }
      if (L.type === 'rocket') for (const pd of L.pads) if (pd.phase === 'launch' && gt - pd.lt < 500 && Math.abs(P.x - colX(pd.c)) < LW * 0.55) die('rocket');
      if ((L.type === 'rail' || L.type === 'chase') && L.active) {
        const t = L.train, a = L.dir > 0 ? t.position.x + t.userData.back : t.position.x - t.userData.front, b = L.dir > 0 ? t.position.x + t.userData.front : t.position.x - t.userData.back;
        if (P.x + half > a && P.x - half < b) die(L.train.userData.kind || 'train', { dir: L.dir });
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
  if (state !== 'dying' || (death.kind !== 'train' && death.kind !== 'subway' && death.kind !== 'police' && death.kind !== 'finish')) P.mesh.rotation.z = P.face;
  if (state !== 'paused') animExtras(ud, gt);
  if (state === 'play') runTrait(P.mesh, ud, gt, !!P.hop, true); // what this character is known for
  P.mesh.position.set(P.x, P.y, P.z);
}
function updateCamera(dt) {
  if (state === 'play' || state === 'paused') {
    const k = 1 - Math.exp(-dt / 110);
    camT.x += (clamp(P.x, -HALF + 260, HALF - 260) - camT.x) * k;
    camT.y += (P.y + LW * 1.1 - camT.y) * k;
  }
  camShake *= Math.exp(-dt / 90);
  const sh = camShake > 0.02 ? camShake * 5 : 0;
  camera.position.set(CAM_X0 + camT.x + (rand() - 0.5) * sh, CAM_Y0 + camT.y + (rand() - 0.5) * sh, CAM_D);
  snapSun(camT.x, camT.y);
}

/* ================= title screen hero ================= */
function makeIsland(T) {
  const island = new THREE.Group();
  box(island, 60, 52, 6, T.grass[0], 0, 0, -3); box(island, 60, 52, 10, T.dirt[0], 0, 0, -11); box(island, 60, 52, 6, T.dirt[1], 0, 0, -19);
  const onIsland = (o, x, y) => { o.scale.setScalar(0.6); o.position.set(x * Z, y * Z, 0); o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), mx = 29 * Z, my = 25 * Z; if (bb.max.x > mx) o.position.x -= bb.max.x - mx; if (bb.min.x < -mx) o.position.x += -mx - bb.min.x; if (bb.max.y > my) o.position.y -= bb.max.y - my; if (bb.min.y < -my) o.position.y += -my - bb.min.y; island.add(o); }; // keep it inside the island's edges
  onIsland(T.obstacle(1), -23, 19);
  onIsland(T.obstacle(2), 22, 18);
  for (let i = 0; i < 5; i++) box(island, 2, 2, 2.4, T.flowers[i % 4], -24 + i * 11, -20 + (i % 2) * 6, 1.2, { ns: 1 });
  return island;
}
const heroCv = $('hero');
let hero = null;
function initHero() {
  const r = new THREE.WebGLRenderer({ canvas: heroCv, antialias: true, alpha: true });
  r.setPixelRatio(R1 ? 1 : Math.min(devicePixelRatio || 1, 2));
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x9bb070, 0.7));
  const dl = new THREE.DirectionalLight(0xfff3dc, 0.6); dl.position.set(-120, -160, 300); s.add(dl);
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); c.rotation.copy(CAM_ROT);
  c.position.set(CAM_X0 * 0.6, CAM_Y0 * 0.6, CAM_D * 0.6 + 30);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(9 * Z, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  sh.position.z = 0.3; s.add(sh);
  const coins = [0, 1, 2].map(i => { const k = Coin(); s.add(k); return k; });
  hero = { r, s, c, ch: null, sh, coins, skin: null, island: null, world: null };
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
  if (hero.world !== save.world) { if (hero.island) hero.s.remove(hero.island); hero.island = makeIsland(THEME[save.world] || THEME.meadow); hero.s.add(hero.island); hero.world = save.world; }
  const key = save.skin + JSON.stringify(save.gear);
  if (hero.skin !== key) { if (hero.ch) hero.s.remove(hero.ch); hero.ch = buildCharacter(save.skin); hero.s.add(hero.ch); hero.skin = key; }
  const ch = hero.ch, ud = ch.userData, cyc = (now % 1100) / 1100;
  let z = 0, s = 0;
  if (cyc < 0.5) { const m = moveAnim(moveStyle(), cyc / 0.5, ud); z = m.z * 1.1; s = Math.min(1, z / 30); }
  else { settle(ud); ud.rig.scale.set(1, 1, 1); }
  ch.position.z = z;
  animExtras(ud, now);
  ch.rotation.z = PI - 0.3 + Math.sin(now / 1700) * 0.6;
  hero.sh.scale.setScalar(1 - s * 0.35);
  hero.coins.forEach((k, i) => { const a = now / 1300 + i * 2.1; k.position.set(Math.cos(a) * 34, Math.sin(a) * 28, 34 + Math.sin(now / 300 + i) * 6); k.rotation.z = now / 250; k.scale.setScalar(0.6); });
  hero.r.render(hero.s, hero.c);
}

/* pictures of characters and gear for the shop (drawn once, then cached) */
const THUMBS = {};
function thumbRenderer() { // draws with the game's own renderer into an off-screen picture (phones allow only a few 3D canvases)
  const N = R1 ? 120 : 160, S = N * 2;
  const rt = new THREE.WebGLRenderTarget(S, S), buf = new Uint8Array(S * S * 4);
  const big = document.createElement('canvas'); big.width = big.height = S; const bx = big.getContext('2d'), img = bx.createImageData(S, S);
  const out = document.createElement('canvas'); out.width = out.height = N; const ox = out.getContext('2d');
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x9bb070, 0.75));
  const dl = new THREE.DirectionalLight(0xfff3dc, 0.55); dl.position.set(-120, -160, 300); s.add(dl);
  const c = new THREE.OrthographicCamera(-44, 44, 44, -44, 0.1, 5000); c.rotation.copy(CAM_ROT);
  c.position.set(CAM_X0 * 0.6, CAM_Y0 * 0.6 + 8, CAM_D * 0.6 + 34);
  const oldClear = renderer.getClearColor(new THREE.Color()), oldAlpha = renderer.getClearAlpha(), oldShadow = renderer.shadowMap.enabled;
  return {
    shot(model, key, rot) {
      model.rotation.z = rot === undefined ? PI - 0.5 : rot; animExtras(model.userData, 400); fixZ(model); s.add(model);
      renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(s, c);
      renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf); renderer.setRenderTarget(null);
      for (let y = 0; y < S; y++) img.data.set(buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); // flip upside-down rows
      bx.putImageData(img, 0, 0); ox.clearRect(0, 0, N, N); ox.drawImage(big, 0, 0, N, N);
      let seen = 0; for (let k = 3; k < buf.length; k += 400) if (buf[k]) { seen = 1; break; }
      if (seen) THUMBS[key] = out.toDataURL(); // a blank picture is not kept, so it is drawn again next time
      s.remove(model);
    },
    done() { rt.dispose(); renderer.setClearColor(oldClear, oldAlpha); renderer.shadowMap.enabled = oldShadow; },
  };
}
const THUMB_Q = [], THUMB_TRIED = new Set(); let thumbBusy = false;
function makeThumbs(list, front = true) { // queue the pictures; they are drawn a few at a time so the screen opens at once
  const todo = list.filter(([key]) => !THUMBS[key] && !THUMB_TRIED.has(key) && !THUMB_Q.some(q => q[0] === key));
  if (front) THUMB_Q.unshift(...todo); else THUMB_Q.push(...todo);
  if (!thumbBusy && THUMB_Q.length) { thumbBusy = true; requestAnimationFrame(thumbStep); }
}
function thumbStep() {
  if (state === 'play' && !THUMB_Q.some(q => q.front)) { setTimeout(() => requestAnimationFrame(thumbStep), 1500); return; } // never slow down a game
  let t = null; const t0 = performance.now();
  try {
    t = thumbRenderer();
    while (THUMB_Q.length && performance.now() - t0 < 14) {
      const [key, build, rot] = THUMB_Q.shift(); THUMB_TRIED.add(key);
      try { t.shot(build(), key, rot); } catch (e) {}
      if (THUMBS[key]) document.querySelectorAll('img[data-k]').forEach(im => { if (im.dataset.k === key) im.src = THUMBS[key]; });
    }
  } catch (e) {}
  if (t) t.done();
  if (THUMB_Q.length) requestAnimationFrame(thumbStep); else { thumbBusy = false; THUMB_TRIED.clear(); }
}
setTimeout(() => { try { makeThumbs(SKINS.map(s => [s.id, () => buildCharacter(s.id, [])]), false); makeThumbs(GEAR.map(gr => ['g:' + save.skin + ':' + gr.id, () => buildCharacter(save.skin, [gr.id]), gr.slot === 'back' ? 0.6 : undefined]), false); } catch (e) {} }, 2500); // warm up the shop pictures quietly on the main menu
const pic = key => `<img src="${THUMBS[key] || NO_PIC}" data-k="${key}" alt="">`;
const NO_PIC = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; // see-through placeholder instead of a broken picture

/* ================= UI ================= */
function buildName() {
  $('gameName').innerHTML = '';
  if (CFG.logo) { // your own logo picture (set it in config.js)
    const img = $('logo'); img.src = CFG.logo; img.hidden = false;
    img.onerror = () => { img.hidden = true; $('gameName').hidden = false; };
    if (!CFG.showNameWithLogo) $('gameName').hidden = true;
  }
  let i = 0;
  document.title = gameName();
  for (const word of gameName().split(/\s+/)) {
    const w = document.createElement('span'); w.className = 'w';
    for (const ch of word) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.style.setProperty('--i', i++); w.appendChild(s); }
    $('gameName').appendChild(w);
  }
}
function updateHUD() { $('coins').textContent = save.coins; $('best').textContent = SPD && SPD.exit ? t('exitLine', Math.max(0, SPD.goal - score)) : SPD ? t('goalLine', SPD.goal, Math.max(0, SPD.goal - score)) : t('best') + ' ' + save.best[mode]; }
function refreshTitle() {
  $('tCoins').textContent = save.coins;
  { const cw = isMaze(save.world), sb = save.speedBest[save.world + '_' + (cw ? 0 : save.speedSecs)];
    $('bests').innerHTML = '<span>' + t('bestLine', save.best.classic, save.best.arcade) + '</span><span class="spd">' + (cw ? t('escapeLine', sb ? fmtTime(sb) : '—') : t('speedLine', fmtTime(save.speedSecs * 1000).replace('.0', ''), sb ? fmtTime(sb) : '—')) + '</span>';
    $('arcadeBtn').hidden = cw; }
  $('giftBadge').hidden = save.gift === today() && !TEST;
  const wd = WORLDS.find(x => x.id === save.world); $('worldName').textContent = wd ? wd.name : '';
  document.documentElement.dataset.world = save.world;
}
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
function setDanger(on) { $('danger').classList.toggle('on', on); }
function hintText() {
  const A = mode === 'arcade';
  return t(R1 ? (A ? 'hintR1A' : 'hintR1') : TOUCH ? (A ? 'hintTA' : 'hintT') : (A ? 'hintKA' : 'hintK'));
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
function focusables() { const r = menuRoot(); return r ? [...r.querySelectorAll('button,#machineCv')].filter(b => !b.disabled && !b.hidden && b.offsetParent !== null) : []; }
function focusStep(d) {
  const f = focusables(); if (!f.length) return;
  let i = f.indexOf(document.activeElement); i = i < 0 ? 0 : (i + d + f.length) % f.length;
  f[i].focus({ preventScroll: true }); f[i].scrollIntoView({ block: 'nearest' }); sfx('ui');
}

function toggles(el) {
  const T = ['music', 'sfx', 'vib', 'fancy'].concat(TEST ? ['god'] : []).map(k => [k, t(k)]);
  el.innerHTML = T.filter(([k]) => k !== 'vib' || navigator.vibrate).map(([k, n]) => `<button class="tog ${save[k] ? 'on' : ''}" data-k="${k}"><span>${n}</span><i></i></button>`).join('');
}
document.addEventListener('click', e => {
  const t = e.target.closest('.tog'); if (!t) return;
  const k = t.dataset.k; save[k] = !save[k]; t.classList.toggle('on', save[k]); persist(); initAudio(); sfx('ui');
  if (k === 'music') { if (save.music && (state === 'play' || state === 'title')) startMusic(); else stopMusic(); }
  if (k === 'fancy') { renderer.shadowMap.enabled = save.fancy; scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; }); }
});

function pause() { if (MPG && state === 'play') { if (activeOv !== 'pauseOv') { toggles($('pauseOv').querySelector('.toggles')); openOv('pauseOv'); } return; }
  if (state !== 'play') return; state = 'paused'; stopMusic(); toggles($('pauseOv').querySelector('.toggles')); openOv('pauseOv'); }
function resume() { if (MPG && activeOv === 'pauseOv') { closeAll(); return; }
  if (state !== 'paused') return; closeAll(); state = 'play'; startMusic(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
function goMenu(keepRoom) {
  if (MPG || MPL) mpEndGame(keepRoom === true);
  SPD = null; $('timer').hidden = true;
  if (TUT) { TUT = null; $('tutUI').hidden = true; $('tutHand').hidden = true; }
  closeAll(); stopMusic(); state = 'title';
  $('hud').hidden = true; $('title').hidden = false; setDanger(false); $('trainBanner').classList.remove('on');
  refreshTitle(); stopMusic(); startMusic(); resize();
  if (R1 || !TOUCH) $('classicBtn').focus({ preventScroll: true });
}
function fillOver() {
  $('lScore').textContent = t(SPD ? 'time' : 'score'); $('lBest').textContent = t('best');
  if (SPD) {
    const fin = SPD.done, best = save.speedBest[WID + '_' + SPD.secs];
    const dk = death ? death.kind : 'timeout';
    $('overTitle').textContent = fin ? t(SPD.exit ? 'escaped' : 'finish') : dk === 'timeout' ? t('timesUp') : why(dk)[0];
    $('overWhy').textContent = fin ? t('yourTime', fmtTime(SPD.time)) + (SPD.exit ? ' · ' + t('coinsGot', runCoins) : '') : dk !== 'timeout' ? why(dk)[1] + ' · ' + t('reachedOf', score, SPD.goal) : t('reachedOf', score, SPD.goal);
    $('oScore').textContent = fin ? fmtTime(SPD.time) : '—'; $('oBest').textContent = best ? fmtTime(best) : '—';
    $('newBest').textContent = t('newRecord'); $('newBest').hidden = !(fin && SPD.newRec);
    $('speedRecs').hidden = !!SPD.exit;
    $('speedRecs').innerHTML = '<b>' + t('records', fmtTime(SPD.secs * 1000).replace('.0', '')) + '</b>' + WORLDS.map(w => { const v = save.speedBest[w.id + '_' + SPD.secs]; return `<span class="${w.id === WID ? 'cur' : ''}"><i>${w.name}</i><em>${v ? fmtTime(v) : '—'}</em></span>`; }).join('');
  } else {
    const [a, b] = why(death ? death.kind : 'car');
    $('overTitle').textContent = a; $('overWhy').textContent = b;
    $('oScore').textContent = score; $('oBest').textContent = save.best[mode];
    $('newBest').textContent = t('newBest'); $('newBest').hidden = !newBest; $('speedRecs').hidden = true;
  }
  $('oCoins').textContent = '+' + runCoins; $('bonusBtn').hidden = !bonusReady;
  fillMpOver();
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
const abc = list => list.slice().sort((a, b) => (a.secret ? 1 : 0) - (b.secret ? 1 : 0) || String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' })); // the shop lists go A to Z
function renderChars() {
  $('cCoins').textContent = save.coins;
  $('eggBtn').disabled = !lockedPrizes().length || save.coins < 100;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === shopTab));
  const focusId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
  const coinLbl = c => `<span style="display:flex;align-items:center;gap:5px"><i class="coin"></i>${c}</span>`;
  if (shopTab === 'chars') {
    $('gearPrev').hidden = true;
    makeThumbs(SKINS.map(s => [s.id, () => buildCharacter(s.id, [])]));
    $('charGrid').innerHTML = abc(SKINS).map(s => {
      const own = save.owned.includes(s.id), sel = save.skin === s.id;
      if (s.secret && !own) return `<div class="char locked">${pic(s.id)}<b>???</b><span class="secret">${t('secret')}</span></div>`;
      return `<div class="char ${sel ? 'sel' : ''} ${own ? '' : 'locked'}">${pic(s.id)}<b>${s.name}</b><button class="btn sm ${sel ? 'gray' : own ? 'green' : 'orange'}" data-id="${s.id}" ${(!own && save.coins < s.cost) || sel ? 'disabled' : ''}>${sel ? t('selected') : own ? t('select') : coinLbl(s.cost)}</button></div>`;
    }).join('');
  } else {
    const look = 'look:' + save.skin + JSON.stringify(save.gear);
    makeThumbs([[look, () => buildCharacter(save.skin)]].concat(GEAR.map(gr => ['g:' + save.skin + ':' + gr.id, () => buildCharacter(save.skin, [gr.id]), gr.slot === 'back' ? 0.6 : undefined])));
    $('gearPrev').hidden = false; $('gearPrevImg').src = THUMBS[look] || NO_PIC; $('gearPrevImg').dataset.k = look;
    $('gearPrevTxt').textContent = t('wears', skinById(save.skin).name);
    $('charGrid').innerHTML = abc(GEAR).map(gr => {
      const own = save.gearOwned.includes(gr.id), on = save.gear[gr.slot] === gr.id;
      if (gr.secret && !own) return `<div class="char locked">${pic('g:' + save.skin + ':' + gr.id)}<b>???</b><span class="secret">${t('secret')}</span></div>`;
      return `<div class="char ${on ? 'sel' : ''} ${own ? '' : 'locked dim'}">${pic('g:' + save.skin + ':' + gr.id)}<b>${gr.name}</b><small class="slot">${t('slot_' + gr.slot)}</small><button class="btn sm ${on ? 'blue' : own ? 'green' : 'orange'}" data-gear="${gr.id}" data-id="g-${gr.id}" ${!own && save.coins < gr.cost ? 'disabled' : ''}>${on ? t('takeOff') : own ? t('wear') : coinLbl(gr.cost)}</button></div>`;
    }).join('');
  }
  if (focusId) { const b = $('charGrid').querySelector(`[data-id="${focusId}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); }
}
function afterLookChange() { persist(); renderChars(); refreshTitle(); updateHUD(); if (state === 'over' || state === 'title') setCharacter(); }
$('charGrid').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]'); if (!b) return;
  if (b.dataset.gear) {
    const gr = gearById(b.dataset.gear);
    if (!save.gearOwned.includes(gr.id)) { if (gr.secret || save.coins < gr.cost) return; save.coins -= gr.cost; save.gearOwned.push(gr.id); save.gear[gr.slot] = gr.id; sfx('gift'); vib(20); }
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
  save.coins -= 100; grantPrize(p); persist(); shopTab = p.kind === 'char' ? 'chars' : 'gear'; // yours right away, even if the window is closed early
  openEgg(p);
};
function GoldenEgg() { // a big shiny golden egg; the top half lifts off like a lid when it hatches
  const g = new THREE.Group(), lid = new THREE.Group(), G = { emissive: 0x5a3c00 }, prof = [[0, 6], [3, 9.5], [6, 11.5], [9, 12.5], [12, 13], [15, 13], [18, 12.5], [21, 11.5], [24, 10.5], [27, 9], [30, 7.5], [33, 5.5], [36, 3]];
  for (const [z, r] of prof) { const p = z < 18 ? g : lid, zz = z < 18 ? z : z - 18;
    box(p, r * 1.7, r * 1.7, 3.2, 0xffc933, 0, 0, zz + 1.6, { m: G }); const d = box(p, r * 1.7, r * 1.7, 3.2, 0xffd75a, 0, 0, zz + 1.6, { m: G }); d.rotation.z = PI / 4; }
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; box(g, 3, 3, i % 2 ? 2 : 3.5, 0xffe07a, Math.cos(a) * 11.6, Math.sin(a) * 11.6, 18.6, { m: G, ns: 1 }); } // jagged crack line
  for (const [x, z] of [[-6, 9], [5, 24], [-3, 30], [7, 5]]) box(z > 18 ? lid : g, 2.4, 1, 2.4, 0xfff6c0, x, -11.6 + Math.abs(x) * 0.3, z > 18 ? z - 18 : z, { m: { emissive: 0x8a7a30 }, ns: 1 }); // sparkles
  for (const k of [0, 1]) { const rb = box(g, 23, 2, 1.8, 0xef476f, 0, 0, 12, { ns: 1 }); rb.rotation.z = k * PI / 2; } // a ribbon band
  lid.position.z = 18 * Z; g.add(lid); g.userData.lid = lid;
  return g;
}
let eggMode = false;
function openEgg(p) { // the prize window, with a golden egg in place of the machine
  eggMode = true; giftDaily = false; giftPrize = p;
  $('giftTitle').textContent = t('egg');
  $('giftAmt').innerHTML = ''; $('giftAmt').classList.remove('pop');
  $('giftMsg').textContent = t(R1 ? 'eggR1' : 'eggPhone');
  $('giftOk').hidden = true;
  openOv('giftOv');
  disposeMachine(); machineView(); MV.size();
  MV.m.visible = false;
  MV.gift = GoldenEgg(); MV.gift.position.set(0, -10 * Z, 0); MV.s.add(MV.gift);
  MV.stage = 3; MV.t = 0; sfx('gift');
  if (R1 || !TOUCH) $('machineCv').focus({ preventScroll: true });
}

/* worlds screen */
function renderWorlds() {
  $('wCoins').textContent = save.coins;
  makeThumbs(WORLDS.map(w => ['w:' + w.id, () => { const g = new THREE.Group(), isl = makeIsland(THEME[w.id]); isl.scale.setScalar(0.62); g.add(isl); g.userData = { spin: [], flame: [], rig: g }; return g; }, 0]));
  const coinLbl = c => `<span style="display:flex;align-items:center;gap:5px"><i class="coin"></i>${c}</span>`;
  $('worldGrid').innerHTML = abc(WORLDS).map(w => {
    const own = save.worlds.includes(w.id), sel = save.world === w.id;
    return `<div class="world ${sel ? 'sel' : ''} ${own ? '' : 'locked'}">${pic('w:' + w.id)}<b>${w.name}</b><small>${w.desc}</small><button class="btn sm ${sel ? 'gray' : own ? 'green' : 'orange'}" data-world="${w.id}" ${sel || (!own && save.coins < w.cost) ? 'disabled' : ''}>${sel ? t('playingHere') : own ? t('playHere') : coinLbl(w.cost)}</button></div>`;
  }).join('');
}
$('worldGrid').addEventListener('click', e => {
  const b = e.target.closest('button[data-world]'); if (!b) return;
  const w = WORLDS.find(x => x.id === b.dataset.world);
  if (!save.worlds.includes(w.id)) { if (save.coins < w.cost) return; save.coins -= w.cost; save.worlds.push(w.id); sfx('gift'); vib(20); toast(t('unlocked', w.name)); }
  else sfx('ui');
  save.world = w.id; persist(); applyWorld(); resetGame(); renderWorlds(); refreshTitle();
  stopMusic(); startMusic();
});
$('worldBtn').onclick = () => { initAudio(); sfx('ui'); renderWorlds(); openOv('worldOv'); };
$('worldClose').onclick = () => { sfx('ui'); closeOv(); };

/* ================= 3D prize machine ================= */
let MV = null;
function Gift3D() {
  const g = new THREE.Group(), lid = new THREE.Group();
  box(g, 14, 14, 11, 0xef476f, 0, 0, 5.5); box(g, 3, 14.4, 11.4, 0xffd23f, 0, 0, 5.5, { ns: 1 }); box(g, 14.4, 3, 11.4, 0xffd23f, 0, 0, 5.5, { ns: 1 });
  lid.position.z = 11 * Z; g.add(lid);
  box(lid, 15.6, 15.6, 3.6, 0xff6e8e, 0, 0, 1.8); box(lid, 3.2, 16, 3.8, 0xffe066, 0, 0, 1.8, { ns: 1 }); box(lid, 16, 3.2, 3.8, 0xffe066, 0, 0, 1.8, { ns: 1 });
  for (const k of [-1, 1]) { const b = box(lid, 6, 3, 4.5, 0xffd23f, k * 3.4, 0, 5.6); b.rotation.y = -k * 0.5; }
  box(lid, 3, 3, 3, 0xf4b400, 0, 0, 5);
  g.userData.lid = lid; return g;
}
function machineView() {
  if (MV) return MV;
  const cv = $('machineCv');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: !R1, alpha: true });
  r.setPixelRatio(R1 ? 1 : Math.min(devicePixelRatio || 1, 2));
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x9bb0c8, 0.78));
  const dl = new THREE.DirectionalLight(0xfff3dc, 0.6); dl.position.set(-150, -220, 320); s.add(dl);
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); c.rotation.copy(CAM_ROT);
  c.position.set(CAM_X0, -12 * Z + CAM_Y0, 36 * Z + CAM_D);
  const m = new THREE.Group(); s.add(m);
  upright(cyl(44, 1.5, 36), 0xe3eefa, 0, -10, -0.75, s, { ns: 1 });
  upright(cyl(46, 1.2, 36), 0xc6d8ec, 0, -10, -1.4, s, { ns: 1 });
  // cabinet (front faces the player, lever on the right-hand side)
  box(m, 46, 36, 8, 0x5530b6, 0, 0, 4); box(m, 40, 30, 30, 0x8e5cf7, 0, 0, 23);
  box(m, 40.6, 30.6, 2.4, 0xffd23f, 0, 0, 32); box(m, 40.6, 30.6, 2, 0xffd23f, 0, 0, 9.5);
  for (const [x, z] of [[-12, 14], [12, 27], [13, 15]]) { box(m, 4, 0.6, 1.2, 0xffffff, x, -15.3, z, { ns: 1 }); box(m, 1.2, 0.6, 4, 0xffffff, x, -15.3, z, { ns: 1 }); }
  box(m, 19, 1.2, 13, 0xb39bff, 0, -15.2, 18); box(m, 15, 1.4, 9.5, 0x1d1240, 0, -15.5, 18.5, { ns: 1 }); box(m, 20, 8, 3, 0x6b3fd6, 0, -19, 11);
  box(m, 7, 1.2, 9, 0x3a2580, -14, -15.2, 23); box(m, 1.6, 1.4, 4.6, 0xffd23f, -14, -15.6, 23, { m: { emissive: 0x6a5000 }, ns: 1 });
  // glass dome full of prize balls
  box(m, 36, 26, 28, 0xd6f2ff, 0, 0, 47.5, { ns: 1, m: { transparent: true, opacity: 0.22, depthWrite: false } });
  for (const x of [-18, 18]) for (const y of [-13, 13]) box(m, 2, 2, 28, 0xeaf6ff, x, y, 47.5);
  const caps = [], cols = [0xef476f, 0x3a86ff, 0x3ccf6e, 0xffd23f, 0xff9f1c, 0x8e5cf7];
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group(), lay = Math.floor(i / 6);
    box(g, 8, 8, 8, cols[i % 6], 0, 0, 0); box(g, 8.4, 2, 8.4, i % 2 ? 0xffffff : 0xffd23f, 0, 0, 0, { ns: 1 }); box(g, 2, 8.4, 8.4, i % 2 ? 0xffffff : 0xffd23f, 0, 0, 0, { ns: 1 }); // prize blocks
    g.rotation.set((rand() - 0.5) * 0.8, (rand() - 0.5) * 0.8, rand() * 6);
    g.position.set((-13 + (i % 6) * 5.2 + (lay % 2) * 2) * Z, ((i % 2 ? -5 : 5) + (lay - 1) * 2) * Z, (38 + lay * 8) * Z);
    g.userData.base = g.position.clone(); g.userData.ph = rand() * 6; m.add(g); caps.push(g);
  }
  box(m, 40, 30, 5, 0x8e5cf7, 0, 0, 64); box(m, 42, 32, 2, 0xffd23f, 0, 0, 62);
  // sign with chasing light bulbs
  box(m, 44, 4, 13, 0xef476f, 0, -11, 74);
  const tc = document.createElement('canvas'); tc.width = 256; tc.height = 64; const x = tc.getContext('2d');
  x.font = '44px "Lilita One", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = '#a81f40'; x.strokeText('PRIZES', 128, 34); x.fillStyle = '#fff'; x.fillText('PRIZES', 128, 34);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(36 * Z, 9 * Z), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tc), transparent: true }));
  sign.rotation.x = PI / 2; sign.position.set(0, -13.1 * Z, 74 * Z); m.add(sign);
  const bA = new THREE.MeshLambertMaterial({ color: 0xfff6c0 }), bB = new THREE.MeshLambertMaterial({ color: 0xfff6c0 });
  for (let i = 0; i < 11; i++) for (const z of [68.6, 79.4]) box(m, 2, 1.2, 2, 0, -20 + i * 4, -13.2, z, { mat: (i + (z > 70 ? 1 : 0)) % 2 ? bA : bB, ns: 1 });
  // lever on the side
  box(m, 4, 9, 9, 0x9aa5b1, 21.5, 0, 26);
  const arm = new THREE.Group(); arm.position.set(23.5 * Z, 0, 26 * Z); m.add(arm);
  box(arm, 2.2, 2.2, 20, 0xd9dee5, 0, 0, 10);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(3.6 * Z, 14, 10), mat(0xef476f)); knob.position.z = 21 * Z; knob.castShadow = true; arm.add(knob);
  MV = { r, s, c, m, cv, caps, arm, bA, bB, stage: 0, t: 0, gift: null, prize: null, fx: [], vel: null };
  MV.size = () => {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 300; r.setSize(w, h, false);
    let hh = 54 * Z, hw = hh * w / h; if (hw < 46 * Z) { hw = 46 * Z; hh = hw * h / w; }
    Object.assign(c, { left: -hw, right: hw, top: hh, bottom: -hh }); c.updateProjectionMatrix();
  };
  MV.size();
  const act = () => { initAudio(); if (MV.stage === 0) pullLever(); else if (MV.stage === 3) openBox(); };
  cv.onclick = act;
  cv.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } };
  return MV;
}
function disposeMachine() {
  if (!MV) return;
  MV.r.dispose(); if (MV.r.forceContextLoss) MV.r.forceContextLoss();
  const n = MV.cv.cloneNode(); MV.cv.replaceWith(n); MV = null; // a fresh canvas for next time
}
function updateMachine(dt, now) {
  const V = MV; V.t += dt;
  const per = V.stage === 1 ? 90 : 320, on = Math.floor(now / per) % 2;
  V.bA.emissive.setHex(on ? 0xffd23f : 0x332200); V.bB.emissive.setHex(on ? 0x332200 : 0xffd23f);
  if (V.stage === 0) { const k = (now % 1800) / 1800; V.arm.rotation.x = -0.25 + (k > 0.75 ? Math.sin((k - 0.75) / 0.25 * PI) * 0.45 : 0); }
  if (V.stage === 1) {
    const k = Math.min(V.t / 650, 1); V.arm.rotation.x = -0.25 + 2.1 * Math.sin(k * PI);
    const shaking = V.t > 150 && V.t < 1350;
    V.m.position.x = shaking ? Math.sin(V.t * 0.09) * 0.8 * Z : 0;
    for (const g of V.caps) { const b = g.userData.base; if (shaking) { g.position.set(b.x + Math.sin(V.t * 0.03 + g.userData.ph) * 3 * Z, b.y + Math.cos(V.t * 0.025 + g.userData.ph) * 2 * Z, b.z + Math.abs(Math.sin(V.t * 0.02 + g.userData.ph)) * 8 * Z); g.rotation.x += dt * 0.01; } else g.position.lerp(b, 0.2); }
    if (V.t >= 1400) {
      V.gift = Gift3D(); V.gift.position.set(0, -16 * Z, 17 * Z); V.gift.scale.setScalar(0.35); V.s.add(V.gift);
      V.vel = { y: -0.075, z: 0.1, b: 0 }; V.stage = 2; V.t = 0; sfx('clunk'); vib(30);
    }
  } else if (V.stage === 2) {
    const g = V.gift, v = V.vel;
    v.z -= 0.0011 * dt; g.position.z += v.z * dt; g.position.y = Math.max(-44 * Z, g.position.y + v.y * dt);
    g.scale.setScalar(Math.min(1, g.scale.x + dt * 0.003)); g.rotation.z += dt * 0.004 * (v.b < 2 ? 1 : 0);
    if (g.position.z <= 0) { g.position.z = 0; if (v.b < 2) { v.z = -v.z * 0.45; v.y *= 0.5; v.b++; sfx('bump'); } else { v.z = 0; v.y = 0; g.rotation.z = 0.3; V.stage = 3; V.t = 0; $('giftMsg').textContent = t(R1 ? 'openR1' : 'openPhone'); } }
  } else if (V.stage === 3) {
    if (eggMode) { const w = Math.sin(now * 0.012) * (0.05 + 0.08 * Math.max(0, Math.sin(now * 0.0016))); V.gift.rotation.x = w; V.gift.rotation.y = w * 0.6; V.gift.position.z = Math.abs(Math.sin(now * 0.004)) * 1.5 * Z; }
    else { V.gift.rotation.z = 0.3 + Math.sin(now * 0.008) * 0.12; V.gift.scale.setScalar(1 + Math.abs(Math.sin(now * 0.006)) * 0.06); }
  } else if (V.stage === 4) {
    const lid = V.gift.userData.lid, k = Math.min(V.t / 900, 1), e = 1 - Math.pow(1 - k, 3);
    lid.position.z = ((eggMode ? 18 : 11) + V.t * 0.06) * Z * (V.t < 700 ? 1 : 0); lid.rotation.x = V.t * 0.008; lid.visible = V.t < 700;
    if (V.prize) { V.prize.position.z = (8 + e * 22) * Z; V.prize.rotation.z = PI - 0.5 + (1 - e) * PI * 4; V.prize.scale.setScalar(0.3 + e * 0.9); animExtras(V.prize.userData, now); }
    if (V.t < 900 && rand() < 0.6) { const p = new THREE.Mesh(PGEO, mat([0xffd23f, 0xff6e8e, 0x5ad7ff, 0x3ccf6e][Math.floor(rand() * 4)], { emissive: 0x444444 })); p.position.set(V.gift.position.x, V.gift.position.y, 12 * Z); p.scale.setScalar(0.5); V.s.add(p); V.fx.push({ m: p, vx: (rand() - 0.5) * 0.25, vy: (rand() - 0.5) * 0.25, vz: 0.2 + rand() * 0.2, t: 0 }); }
  }
  for (let i = V.fx.length - 1; i >= 0; i--) { const f = V.fx[i]; f.t += dt; f.vz -= 0.0009 * dt; f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt; f.m.rotation.x += 0.01 * dt; if (f.t > 1200) { V.s.remove(f.m); V.fx.splice(i, 1); } }
  V.r.render(V.s, V.c);
}

/* gifts: coins, and sometimes a character or a piece of gear */
let giftAmount = 0, giftDaily = false, giftPrize = null;
function openGift(daily) {
  eggMode = false; giftDaily = daily; giftPrize = null;
  giftAmount = daily ? 20 + Math.floor(rand() * 31) : 10 + Math.floor(rand() * 16);
  const L = lockedPrizes();
  if (L.length && rand() < (daily ? 0.3 : 0.45)) { const g = L.filter(p => p.kind === 'gear'), pool = g.length && rand() < 0.7 ? g : L; giftPrize = pool[Math.floor(rand() * pool.length)]; }
  $('giftTitle').textContent = t(daily ? 'dailyPrize' : 'freePrize');
  $('giftAmt').innerHTML = ''; $('giftAmt').classList.remove('pop');
  $('giftMsg').textContent = t(R1 ? 'pullR1' : 'pullPhone');
  $('giftOk').hidden = true;
  openOv('giftOv');
  disposeMachine(); machineView(); MV.size();
  if (R1 || !TOUCH) $('machineCv').focus({ preventScroll: true });
}
function pullLever() {
  if (!MV || MV.stage !== 0) return;
  MV.stage = 1; MV.t = 0;
  $('giftMsg').textContent = t('comes');
  sfx('crank'); vib([10, 40, 10, 40, 10]);
}
function openBox() {
  if (!MV || MV.stage !== 3) return;
  MV.stage = 4; MV.t = 0;
  if (eggMode) { /* paid for already */ } else if (giftDaily) save.gift = today(); else bonusReady = false;
  if (giftPrize) {
    if (!eggMode) grantPrize(giftPrize);
    MV.prize = giftPrize.kind === 'char' ? buildCharacter(giftPrize.it.id, []) : buildCharacter(save.skin, [giftPrize.it.id]);
    $('giftAmt').textContent = giftPrize.it.name;
    $('giftMsg').textContent = t(giftPrize.kind === 'char' ? (giftPrize.it.secret ? 'secretChar' : 'newChar') : 'newGear');
    setCharacter();
  } else {
    save.coins += giftAmount;
    const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const k = Coin(); const a = i / 6 * PI * 2; k.position.set(Math.cos(a) * 9 * Z, Math.sin(a) * 9 * Z, (i % 2) * 4 * Z); k.rotation.z = a; g.add(k); }
    g.userData = { spin: [], flame: [], rig: g }; MV.prize = g;
    $('giftAmt').innerHTML = `<i class="coin"></i>+${giftAmount}`;
    $('giftMsg').textContent = t(giftDaily ? 'tomorrow' : 'nice');
  }
  MV.prize.position.copy(MV.gift.position); MV.s.add(MV.prize);
  $('giftAmt').classList.add('pop');
  persist(); sfx('gift'); vib([15, 30, 15]);
  $('giftOk').hidden = false; $('giftOk').focus({ preventScroll: true });
  refreshTitle(); updateHUD();
}
$('giftOk').onclick = () => { sfx('ui'); const egg = eggMode; eggMode = false; closeOv(); if (egg) afterLookChange(); }; // the egg goes back to the shop it came from

/* help */
function fillHelp() {
  const li = [];
  if (R1) li.push(...t('helpR1'));
  if (TOUCH && !R1) li.push(...t('helpT'));
  if (!TOUCH) li.push(...t('helpK'));
  li.push(...t('help'));
  const mazes = MAZE_IDS.filter(id => !THEME[id].course).map(id => WORLDS.find(w => w.id === id).name).join(', ');
  $('helpList').innerHTML = li.map(x => '<li>' + x.replace('{mazes}', mazes).replace('{n}', MP_MIN_ROWS) + '</li>').join('');
}

/* Speed Run time setting (60 to 300 seconds) */
function showSpd() { $('spdVal').textContent = fmtTime(save.speedSecs * 1000).replace('.0', ''); refreshTitle(); }
$('spdMinus').onclick = () => { save.speedSecs = Math.max(60, save.speedSecs - 30); persist(); showSpd(); sfx('ui'); };
$('spdPlus').onclick = () => { save.speedSecs = Math.min(300, save.speedSecs + 30); persist(); showSpd(); sfx('ui'); };

/* switch language: every label with data-t, plus everything drawn by the game */
function applyLang() {
  const root = document.documentElement; root.lang = save.lang; root.setAttribute('translate', 'no');
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-ta]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.ta)); });
  document.querySelectorAll('.lang').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === save.lang));
  const tb = $('testBadge'); if (tb) tb.textContent = t('testMode');
  buildName(); refreshTitle(); updateHUD();
  for (const id of ['setOv', 'pauseOv']) { const el = $(id).querySelector('.toggles'); if (el && el.innerHTML) toggles(el); }
  if (activeOv === 'charOv') renderChars(); if (activeOv === 'worldOv') renderWorlds(); if (activeOv === 'helpOv') fillHelp(); if (activeOv === 'overOv') fillOver();
}
document.querySelectorAll('.lang').forEach(b => b.onclick = () => { save.lang = b.dataset.l; persist(); sfx('ui'); applyLang(); });

/* buttons */
$('classicBtn').onclick = () => startGame('classic');
$('arcadeBtn').onclick = () => startGame('arcade');
$('speedBtn').onclick = () => startGame('speed');
$('charBtn').onclick = () => { initAudio(); sfx('ui'); renderChars(); openOv('charOv'); };
for (const id of ['charOv', 'worldOv']) { // jump to the top or the bottom of a long list, instead of scrolling all the way
  const card = $(id).querySelector('.card'), jump = card.querySelector('.jump'), [up, down] = jump.querySelectorAll('.jbtn');
  const upd = () => { const room = card.scrollHeight - card.clientHeight; jump.hidden = room < 60; up.classList.toggle('off', card.scrollTop < 40); down.classList.toggle('off', card.scrollTop > room - 40); };
  card.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); new MutationObserver(upd).observe(card, { childList: true, subtree: true });
  up.onclick = () => { sfx('ui'); card.scrollTo({ top: 0, behavior: 'smooth' }); }; down.onclick = () => { sfx('ui'); card.scrollTo({ top: card.scrollHeight, behavior: 'smooth' }); };
  setTimeout(upd, 0);
}
$('overChars').onclick = () => { sfx('ui'); renderChars(); openOv('charOv'); };
$('charClose').onclick = () => { sfx('ui'); closeOv(); };
$('giftBtn').onclick = () => { initAudio(); if (save.gift === today() && !TEST) { sfx('bump'); toast(t('nextGift')); return; } openGift(true); };
$('bonusBtn').onclick = () => openGift(false);
$('setBtn').onclick = () => { initAudio(); sfx('ui'); showSpd(); toggles($('setOv').querySelector('.toggles')); openOv('setOv'); };
$('setDone').onclick = () => { sfx('ui'); closeOv(); };
$('helpBtn').onclick = () => { sfx('ui'); fillHelp(); openOv('helpOv'); };
$('helpDone').onclick = () => { sfx('ui'); closeOv(); };
$('tutBtn').onclick = () => { sfx('ui'); closeAll(); startTutorial(state === 'title' ? 'classic' : 'classic'); };
let resetArm = 0;
$('resetBtn').onclick = () => {
  if (Date.now() - resetArm > 2500) { resetArm = Date.now(); $('resetBtn').textContent = t('tapAgain'); setTimeout(() => { $('resetBtn').textContent = t('resetBest'); }, 2500); return; }
  save.best = { classic: 0, arcade: 0, speed: 0 }; save.speedBest = {}; persist(); refreshTitle(); $('resetBtn').textContent = t('scoresReset'); resetArm = 0;
};
$('pauseBtn').onclick = () => { sfx('ui'); pause(); };
$('resumeBtn').onclick = resume;
$('pMenuBtn').onclick = goMenu;
$('menuBtn').onclick = () => goMenu();
$('retryBtn').onclick = () => { if (MPL) { mpRematch(); return; } closeAll(); startGame(mode); };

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
  else if (activeOv === 'mpOv') $('mpBack').click();
  else if (activeOv) closeOv();
}
addEventListener('keydown', e => {
  initAudio();
  if (e.target && e.target.tagName === 'INPUT') return;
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
  fitShadow();
  heroSize(); if (MV) MV.size();
}
addEventListener('resize', resize);

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(now - (last || now), 50); last = now;
  if (state === 'play' || state === 'dying' || state === 'over') {
    if (MPG && NET.link) { let d = clamp(Math.max(0, NET.link.now() - MPG.startAt) - gt, 0, 8000); while (d > 0) { const st = Math.min(d, 50); gt += st; d -= st; updateWorld(st); } }
    else { gt += dt; updateWorld(dt); }
  }
  if (MPG) updateRival(dt);
  if (state !== 'paused') { updatePlayer(dt); updateFx(dt); }
  updateCamera(dt);
  if (activeOv === 'giftOv' && MV) updateMachine(dt, now); else if (MV && activeOv !== 'giftOv') disposeMachine();
  if ($('title').hidden) { if (VOL.v && state !== 'paused') { if (VOL.v.userData.update) VOL.v.userData.update(dt); else updateVolcano(dt); } renderer.render(scene, camera); }
  else renderHero(now);
}

/* ================= multiplayer online (up to 6) =================
   One player makes a game and gets a 4-digit code; friends type it in.
   Everyone plays the same course (same seed + shared clock) on their own screen,
   and sees the others' characters with name tags when they are in the same part of the course. */
const MP_MAX = 6, MP_MIN_ROWS = Math.max(0, (CFG.prizeRows ?? 3) | 0), MP_PRIZE = [30, 15, 5];
const MP_COLS = ['#ff4f8b', '#3a86ff', '#ff9416', '#22b35a', '#8e5cf7', '#13a8a0'];
let MPL = null; // the room: { code, role, room, off, round, view, err, typed, pick }
const RIV = new Map(); // uid -> other player during a game
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanNick = s => String(s || '').replace(/[<>&"'\\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const myNick = () => cleanNick(save.nick) || t('player');
const myInfo = () => ({ uid: NET.link.uid, nick: myNick(), skin: save.skin, gear: Object.values(save.gear).filter(Boolean), worlds: save.worlds.slice(), ts: NET.link.now() });
const mpRoomPath = () => 'rooms/' + MPL.code;
function roomPlayers(r) { // everyone in the room, in the order they joined
  r = r || (MPL && MPL.room); if (!r || !r.pl) return [];
  return Object.values(r.pl).filter(p => p && p.uid).sort((a, b) => (a.uid === r.hostUid ? -1 : b.uid === r.hostUid ? 1 : (a.ts || 0) - (b.ts || 0)));
}
const colorOf = (uid, list) => MP_COLS[Math.max(0, (list || roomPlayers()).findIndex(p => p.uid === uid)) % MP_COLS.length];
function anyWorlds() { // a world anyone in the room has unlocked can be played by all, just for that game
  const have = new Set(roomPlayers().flatMap(p => p.worlds || []));
  return WORLDS.map(w => w.id).filter(id => id === 'meadow' || have.has(id));
}
function openTwo() {
  sfx('ui');
  if (!MPL) MPL = { view: NET.ready() ? 'home' : 'setup', err: '', typed: '' };
  renderMp(); openOv('mpOv');
}
function needNick() {
  const n = cleanNick($('mpNick') ? $('mpNick').value : save.nick);
  if (!n) { MPL.err = t('mpNeedName'); renderMp(); sfx('bump'); const i = $('mpNick'); if (i) i.focus(); return false; }
  save.nick = n; persist(); return true;
}
async function mpConnect() {
  MPL.view = 'connecting'; MPL.err = ''; renderMp();
  try { await NET.start(); return true; } catch (e) { MPL.view = 'home'; MPL.err = t('mpNoNet'); renderMp(); return false; }
}
async function mpMake() {
  if (!needNick() || !(await mpConnect())) return;
  const L = NET.link;
  for (let k = 0; k < 8; k++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    try {
      const pick = { mode: 'classic', world: save.world };
      const ok = await L.claim('rooms/' + code, () => ({ ts: L.now(), hostUid: L.uid, pl: { [L.uid]: myInfo() }, pick }));
      if (!ok) continue;
      Object.assign(MPL, { code, role: 'host', round: 0, view: 'room', pick });
      L.dropOnLeave('rooms/' + code); mpWatch(); renderMp(); return;
    } catch (e) { break; }
  }
  MPL.view = 'home'; MPL.err = t('mpNoNet'); renderMp();
}
async function mpJoin() {
  const code = MPL.typed; if (code.length !== 4) return;
  if (!(await mpConnect())) return;
  const L = NET.link;
  try {
    const r = await L.get('rooms/' + code);
    if (!r || !r.hostUid) { MPL.view = 'join'; MPL.err = t('mpNoRoom'); renderMp(); sfx('bump'); return; }
    const ps = roomPlayers(r);
    if (ps.length >= MP_MAX && !ps.some(p => p.uid === L.uid)) { MPL.view = 'join'; MPL.err = t('mpFull', MP_MAX); renderMp(); sfx('bump'); return; }
    await L.set('rooms/' + code + '/pl/' + L.uid, myInfo());
    Object.assign(MPL, { code, role: 'guest', round: r.go ? r.go.round : 0, view: 'room' });
    L.dropOnLeave('rooms/' + code + '/pl/' + L.uid); L.dropOnLeave('rooms/' + code + '/p/' + L.uid);
    mpWatch(); renderMp(); sfx('gift');
  } catch (e) { MPL.view = 'join'; MPL.err = t('mpNoNet'); renderMp(); }
}
function mpWatch() {
  if (MPL.off) MPL.off();
  let known = new Set();
  MPL.off = NET.link.on(mpRoomPath(), r => {
    if (!MPL) return;
    const before = MPL.room; MPL.room = r;
    if (!r || !r.hostUid || !r.pl || !r.pl[r.hostUid]) { mpGone(t('mpClosed')); return; }
    const now = new Set(roomPlayers(r).map(p => p.uid));
    const joined = [...now].filter(u => !known.has(u) && u !== NET.link.uid);
    if (known.size && joined.length) { sfx('gift'); vib(20); }
    for (const u of known) if (!now.has(u) && RIV.has(u)) { const R = RIV.get(u); R.gone = true; if (R.st === 'play') R.st = 'out'; toast(t('mpLeftName', R.nick)); }
    known = now;
    if (MPL.role === 'host' && joined.length) mpFixPick();
    if (r.go && r.go.round > MPL.round) { MPL.round = r.go.round; if (r.go.ids && r.go.ids.includes(NET.link.uid)) { mpBegin(r.go); return; } }
    if (MPG && r.p) for (const [u, R] of RIV) { const v = r.p[u]; if (v && v.r === MPG.round) mpRival(R, v); }
    if (MPG) mpCheckEnd();
    if (activeOv === 'mpOv' && (!before || JSON.stringify([before.pl, before.pick]) !== JSON.stringify([r.pl, r.pick]))) renderMp();
  });
}
function mpGone(msg) {
  const inGame = !!MPG;
  mpCleanup();
  if (inGame) { for (const R of RIV.values()) { R.gone = true; if (R.st === 'play') R.st = 'out'; } toast(msg); mpCheckEnd(); return; }
  MPL = { view: 'home', err: msg, typed: '' }; if (activeOv === 'mpOv') renderMp();
}
function mpCleanup() {
  if (MPL && MPL.off) MPL.off();
  if (MPL && MPL.code && NET.link) {
    const L = NET.link;
    if (MPL.role === 'host') L.remove(mpRoomPath()).catch(() => {});
    else { L.remove(mpRoomPath() + '/pl/' + L.uid).catch(() => {}); L.remove(mpRoomPath() + '/p/' + L.uid).catch(() => {}); }
  }
  MPL = null;
}
function mpFixPick() { // the host's world must be one somebody has
  const aw = anyWorlds();
  if (!aw.includes(MPL.pick.world)) MPL.pick.world = aw.includes(save.world) ? save.world : 'meadow';
  NET.link.set(mpRoomPath() + '/pick', MPL.pick).catch(() => {});
}
function mpStart() {
  const ps = roomPlayers(); if (MPL.role !== 'host' || ps.length < 2) return;
  mpFixPick();
  const go = { round: (MPL.round || 0) + 1, seed: Math.floor(Math.random() * 2e9), startAt: NET.link.now() + 1600, mode: MPL.pick.mode, world: MPL.pick.world, secs: save.speedSecs, ids: ps.map(p => p.uid) };
  NET.link.set(mpRoomPath() + '/go', go).catch(() => {});
}
function mpBegin(go) {
  const ps = roomPlayers().filter(p => go.ids.includes(p.uid));
  mpDropRivals();
  MPG = { seed: go.seed, startAt: go.startAt, world: go.world, mode: go.mode, secs: go.secs, round: go.round, players: ps, go: false, cd: 0, result: null, paid: null };
  for (const p of ps) if (p.uid !== NET.link.uid) RIV.set(p.uid, { uid: p.uid, nick: cleanNick(p.nick) || t('player'), col: colorOf(p.uid, ps), info: p, mesh: null, tag: null, lane: 0, x: 0, y: 0, z: TOP.grass * Z, tx: 0, hop: null, st: 'play', sc: 0, ft: 0, gone: false, last: null, fade: 0 });
  closeAll(); state = 'title';
  startGame(go.mode);
}
function mpGameStarted() { // called by startGame once the course is built
  for (const R of RIV.values()) {
    R.mesh = buildCharacter(R.info.skin, R.info.gear || [], true); scene.add(R.mesh);
    R.tag = nameTag(R.nick, R.col); scene.add(R.tag);
  }
  $('rivalHud').hidden = false; mpHud();
  mpSend({ l: 0, x: 0, sc: 0, st: 'play' });
}
function nameTag(txt, col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72; const x = c.getContext('2d');
  x.font = 'bold 38px "Lilita One", Impact, sans-serif'; const w = Math.min(248, x.measureText(txt).width + 40);
  x.fillStyle = col; x.beginPath(); if (x.roundRect) x.roundRect(128 - w / 2, 6, w, 52, 26); else x.rect(128 - w / 2, 6, w, 52); x.fill();
  x.beginPath(); x.moveTo(116, 56); x.lineTo(140, 56); x.lineTo(128, 70); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 33, 236);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(64 * Z, 18 * Z, 1); s.renderOrder = 10; return s;
}
let mpSendT = 0, mpQueued = null;
function mpSend(o) { // my position goes to the others (a few times a second at most)
  if (!MPG || !NET.link) return;
  MPG.me = Object.assign(MPG.me || { r: MPG.round, l: 0, x: 0, sc: 0, st: 'play' }, o, { r: MPG.round });
  const now = performance.now();
  if (o.st || o.d || now - mpSendT > 90) { mpSendT = now; NET.link.set(mpRoomPath() + '/p/' + NET.link.uid, MPG.me).catch(() => {}); mpQueued = null; }
  else mpQueued = 1;
  if (o.st) mpCheckEnd();
}
function mpRival(R, v) {
  const prev = R.last; R.last = v;
  const moved = v.l !== R.lane || (v.d && prev && v.x !== prev.x && v.l === prev.l);
  if (moved && v.st === 'play') {
    const L = laneAt(v.l);
    R.hop = { t0: performance.now(), fx: R.x, fy: R.y, fz: R.z, tx: +v.x, ty: v.l * LW, tz: (L ? L.top : TOP.grass) * Z, style: moveStyle(R.info.skin) };
    const f = { up: 0, down: PI, left: PI / 2, right: -PI / 2 }[v.d];
    if (R.mesh && f !== undefined) R.mesh.rotation.z = f;
    R.lane = v.l;
  }
  R.tx = v.x; R.sc = Math.max(R.sc, v.sc || 0); R.cn = v.cn || 0;
  if (v.st && v.st !== R.st) { R.st = v.st; R.ft = v.ft || 0; if (v.st === 'fin') toast(t('nameFin', R.nick)); }
  mpHud();
}
function updateRival(dt) {
  if (mpQueued && performance.now() - mpSendT > 90 && MPG.me) { mpSendT = performance.now(); mpQueued = null; NET.link.set(mpRoomPath() + '/p/' + NET.link.uid, MPG.me).catch(() => {}); }
  if ((P.pad || (lanes[P.lane] && lanes[P.lane].type === 'belt')) && state === 'play' && performance.now() - mpSendT > 220) mpSend({ x: Math.round(P.x) }); // riding a log: keep the others' view in step
  for (const R of RIV.values()) {
    if (!R.mesh) continue;
    const ud = R.mesh.userData, L = laneAt(R.lane);
    if (R.hop) {
      const h = R.hop, k = Math.min((performance.now() - h.t0) / HOP_MS, 1), m = moveAnim(h.style, k, ud);
      R.x = lerp(h.fx, h.tx, m.p); R.y = lerp(h.fy, h.ty, m.p); R.z = lerp(h.fz, h.tz, m.p) + m.z;
      if (k >= 1) { R.hop = null; ud.rig.rotation.z = 0; }
    } else {
      settle(ud);
      if (L && (L.type === 'river' || L.type === 'belt') && R.st === 'play') R.tx += L.dir * L.speed * dt; // drifting on a log or belt
      R.x += (R.tx - R.x) * Math.min(1, dt * 0.012);
      R.y = R.lane * LW; R.z = (L ? L.top + (L.stand || 0) : TOP.grass) * Z + (L && L.type === 'river' ? (L.bridges && L.bridges.has(colOf(R.x)) && Math.abs(R.x - colX(colOf(R.x))) < LW * 0.4 ? BR_TOP : 1.5) * Z : 0);
    }
    const out = R.st === 'out';
    if (out) R.fade += dt; else R.fade = 0;
    R.mesh.position.set(R.x, R.y, R.z);
    const vis = !!(L && L.on) && R.fade < 900;
    R.mesh.visible = R.tag.visible = vis;
    if (out) ud.rig.scale.setScalar(Math.max(0.05, 1 - R.fade / 900));
    else if (R.st === 'fin') R.mesh.rotation.z += dt * 0.006;
    R.tag.position.set(R.x, R.y, R.z + 44 * Z);
    animExtras(ud, gt); runTrait(R.mesh, ud, gt, !!R.hop, false);
    edgeTag(R);
  }
}
const EDGE_V = new THREE.Vector3();
function edgeTag(R) { // a friend off the screen gets a tag on the edge pointing at them
  if (!R.edge) { R.edge = document.createElement('div'); R.edge.className = 'edge'; R.edge.style.background = R.col; $('edges').appendChild(R.edge); }
  EDGE_V.set(R.x, R.y, R.z + 20 * Z).project(camera);
  const off = Math.abs(EDGE_V.x) > 1 || Math.abs(EDGE_V.y) > 0.86, show = off && R.st !== 'out' && state !== 'title';
  R.edge.hidden = !show; if (!show) return;
  const d = R.lane - P.lane, up = EDGE_V.y > 0.86 || (Math.abs(EDGE_V.y) <= 0.86 && d >= 0);
  const x = clamp(EDGE_V.x, -0.8, 0.8), y = clamp(EDGE_V.y, -0.78, 0.74);
  R.edge.textContent = (Math.abs(EDGE_V.y) > 0.86 ? (up ? '▲ ' : '▼ ') : EDGE_V.x < 0 ? '◀ ' : '▶ ') + R.nick + ' ' + (d > 0 ? '+' + d : d < 0 ? '−' + -d : '=') + (R.st === 'fin' ? ' 🏁' : '');
  R.edge.style.left = ((x + 1) / 2 * 100) + '%'; R.edge.style.top = ((1 - y) / 2 * 100) + '%';
}
function mpTick() { // countdown before a multiplayer Classic or Arcade game
  if (!MPG || SPD || MPG.go || state !== 'play') return;
  laneEnter = gt;
  const left = Math.ceil((3000 - gt) / 1000);
  if (left !== MPG.cd && left > 0) { MPG.cd = left; toast(String(left)); sfx('beep'); }
  if (gt >= 3000) { MPG.go = true; toast(t('go')); sfx('start'); vib(40); }
}
function standings() { // everyone, best first, with places (ties share a place)
  if (!MPG) return [];
  const me = MPG.me || { st: 'play', sc: 0 };
  const all = [{ uid: NET.link.uid, nick: myNick(), col: colorOf(NET.link.uid, MPG.players), st: me.st, sc: Math.max(me.sc || 0, score), ft: me.ft || 0, cn: runCoins, me: true }]
    .concat([...RIV.values()].map(R => ({ uid: R.uid, nick: R.nick, col: R.col, st: R.st, sc: R.sc, ft: R.ft, cn: R.cn || 0, gone: R.gone })));
  // finishers first (Cannery: most coins, then fastest; Speed Run: fastest), then everyone else by rows
  const cmp = (a, b) => { const fa = !!SPD && a.st === 'fin', fb = !!SPD && b.st === 'fin'; if (fa !== fb) return fa ? -1 : 1; if (fa) return SPD.exit ? (b.cn - a.cn) || (a.ft - b.ft) : a.ft - b.ft; return b.sc - a.sc; };
  all.sort(cmp);
  all.forEach((e, i) => { e.place = i && cmp(all[i - 1], e) === 0 ? all[i - 1].place : i + 1; });
  return all;
}
function mpCheckEnd() {
  if (!MPG) return;
  const all = standings(), done = all.every(e => e.st !== 'play');
  if (done && !MPG.result) {
    const me = all.find(e => e.me);
    MPG.result = me.place;
    const fair = all.length >= 2 && all.every(e => e.sc >= MP_MIN_ROWS || e.st === 'fin');
    MPG.paid = fair ? (MP_PRIZE[me.place - 1] || 0) : -1;
    if (MPG.paid > 0) { save.coins += MPG.paid; persist(); updateHUD(); }
    if (me.place === 1) { sfx('best'); vib([30, 40, 80]); } else sfx('gift');
  }
  mpHud();
  if (activeOv === 'overOv') fillOver();
}
const ordinal = n => isEs() ? n + '.º' : n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
function mpHud() {
  if (!MPG) return;
  const all = standings(), me = all.find(e => e.me);
  $('rivalHud').innerHTML = `<b class="place">${t('placeOf', ordinal(me.place), all.length)}</b>` +
    all.filter(e => !e.me).map(e => `<span style="background:${e.col}">${esc(e.nick)} ${e.sc}${e.st === 'fin' ? ' 🏁' : e.st === 'out' ? ' ✖' : ''}</span>`).join('');
}
function fillMpOver() {
  const box = $('mpResult'); box.hidden = !MPG;
  $('bonusBtn').hidden = $('bonusBtn').hidden || !!MPG; $('overChars').hidden = !!MPG;
  $('retryBtn').textContent = t(MPG ? 'rematch' : 'playAgain'); $('menuBtn').textContent = t(MPG ? 'leave' : 'menu');
  if (!MPG) return;
  $('speedRecs').hidden = true;
  const all = standings(), done = MPG.result != null, me = all.find(e => e.me);
  const head = !done ? t('mpStill') : me.place === 1 ? (all.filter(e => e.place === 1).length > 1 ? t('mpTie') : t('mpWin')) : t('mpPlace', ordinal(me.place));
  const val = e => SPD && e.st === 'fin' ? (SPD.exit ? '🪙' + e.cn + ' · ' : '') + fmtTime(e.ft) : String(e.sc);
  box.className = !done ? 'wait' : me.place === 1 ? 'win' : 'lose';
  const prize = !done ? t('mpPrizeRule', MP_MIN_ROWS) : MPG.paid > 0 ? t('mpPrize', MPG.paid) : MPG.paid === 0 ? t('mpNoPrize') : t('mpUnfair', MP_MIN_ROWS);
  box.innerHTML = `<b>${done && me.place === 1 ? '🏆 ' : ''}${head}</b><ol class="stand">${all.map(e => `<li class="${e.me ? 'me' : ''}"><em>${done || e.st !== 'play' ? e.place : '·'}</em><i style="background:${e.col}"></i><span>${esc(e.me ? t('you') + ' (' + e.nick + ')' : e.nick)}</span><b>${val(e)}${e.st === 'play' ? '…' : e.st === 'fin' ? ' 🏁' : ''}</b></li>`).join('')}</ol><small class="${MPG.paid > 0 ? 'won' : ''}">${prize}</small><small>${t(SPD && SPD.exit ? 'mpExitRule' : SPD ? 'mpSpeedRule' : 'mpScoreRule')}</small>`;
  $('retryBtn').disabled = !done;
}
function mpDropRivals() {
  for (const R of RIV.values()) { if (R.edge) R.edge.remove(); if (R.mesh) scene.remove(R.mesh); if (R.tag) { scene.remove(R.tag); R.tag.material.map.dispose(); R.tag.material.dispose(); } }
  RIV.clear();
}
function mpEndGame(keepRoom) { // leaving a game (or the room)
  if (MPG) { mpDropRivals(); MPG = null; $('rivalHud').hidden = true; applyWorld(); resetGame(); }
  if (!keepRoom && MPL) mpCleanup();
}
function mpRematch() {
  goMenu(true);
  if (!MPL) return;
  MPL.view = 'room'; renderMp(); openOv('mpOv');
}
/* the multiplayer screen */
function renderMp() {
  const el = $('mpBody'); if (!MPL) MPL = { view: 'home', err: '', typed: '' };
  const v = MPL.view, err = MPL.err ? `<p class="mp-err">${esc(MPL.err)}</p>` : '';
  let h = '';
  if (v === 'setup') h = `<p>${t('mpNotSet')}</p>`;
  else if (v === 'home') h = `<p>${t('mpIntro', MP_MAX)}</p><label class="mp-name"><small>${t('mpYourName')}</small><input id="mpNick" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(save.nick || '')}" placeholder="${esc(t('mpNameHint'))}"></label>${err}<button class="btn green big" data-mp="make">${t('mpMake')}</button><button class="btn blue big" data-mp="join">${t('mpJoin')}</button>`;
  else if (v === 'connecting') h = `<p class="mp-wait">${t('mpConnecting')}</p>`;
  else if (v === 'join') {
    const d = MPL.typed.padEnd(4, ' ').split('').map(c => `<i>${c.trim()}</i>`).join('');
    h = `<p>${t('mpEnter')}</p><div class="mp-code">${d}</div>${err}<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map(k => `<button class="btn ${k === '✓' ? 'green' : k === '⌫' ? 'orange' : 'blue'} sm" data-key="${k}" ${k === '✓' && MPL.typed.length < 4 ? 'disabled' : ''}>${k}</button>`).join('')}</div>`;
  } else if (v === 'room') {
    const r = MPL.room || {}, ps = roomPlayers(r), host = MPL.role === 'host';
    h = `<div class="mp-codebox"><small>${t('mpCode')}</small><div class="mp-code big">${MPL.code.split('').map(c => `<i>${c}</i>`).join('')}</div>${host ? `<small>${t('mpTell')}</small>` : ''}</div>`;
    h += `<div class="mp-pls">${ps.map(p => `<div class="mp-pl"><i style="background:${colorOf(p.uid, ps)}"></i><b>${esc(cleanNick(p.nick) || t('player'))}${p.uid === NET.link.uid ? ' · ' + t('you') : ''}</b><small>${esc(skinById(p.skin).name)}${p.uid === r.hostUid ? ' · ★' : ''}</small></div>`).join('')}</div><small class="mp-count">${t('mpCount', ps.length, MP_MAX)}</small>`;
    const pick = (host ? MPL.pick : r.pick) || { mode: 'classic', world: 'meadow' };
    if (ps.length >= 2) {
      const modes = ['classic', 'arcade', 'speed'].filter(m => !(m === 'arcade' && isMaze(pick.world))).map(m => `<button class="chip ${pick.mode === m ? 'on' : ''}" data-mode="${m}" ${!host ? 'disabled' : ''}>${t(m === 'speed' ? 'speedRun' : m)}</button>`).join('');
      const worlds = anyWorlds().map(w => `<button class="chip ${pick.world === w ? 'on' : ''}" data-world="${w}" ${!host ? 'disabled' : ''}>${WORLDS.find(x => x.id === w).name}</button>`).join('');
      h += `<div class="mp-sec"><small>${t('mpMode')}</small><div class="chips">${modes}</div></div><div class="mp-sec"><small>${t('mpWorld')} · ${t('mpAny')}</small><div class="chips">${worlds}</div></div>`;
      h += `<p class="mp-rule">${t(isMaze(pick.world) ? 'mpExitRule' : pick.mode === 'speed' ? 'mpSpeedRule' : 'mpScoreRule')}${pick.mode === 'speed' ? ' (' + fmtTime((host ? save.speedSecs : (r.go && r.go.secs) || save.speedSecs) * 1000).replace('.0', '') + ')' : ''}<br>${t('mpPrizeRule', MP_MIN_ROWS)}</p>`;
      const hostNick = (ps.find(p => p.uid === r.hostUid) || {}).nick;
      h += host ? `<button class="btn green big" data-mp="start">${t('mpStart')}</button>` : `<p class="mp-wait">${t('mpWaitHost', esc(cleanNick(hostNick) || t('player')))}</p>`;
    } else h += `<p class="mp-wait">${t('mpWaitFriend')}</p>`;
  }
  el.innerHTML = h;
  $('mpBack').textContent = t(v === 'room' ? 'leave' : 'close');
  const nk = $('mpNick'); if (nk) nk.addEventListener('change', () => { save.nick = cleanNick(nk.value); nk.value = save.nick; persist(); });
  const f = el.querySelector('button:not([disabled])'); if (f && (R1 || !TOUCH) && v !== 'home') f.focus({ preventScroll: true });
}
$('mpBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !MPL) return;
  sfx('ui');
  if (b.dataset.mp === 'make') mpMake();
  else if (b.dataset.mp === 'join') { if (!needNick()) return; MPL.view = 'join'; MPL.err = ''; MPL.typed = ''; renderMp(); }
  else if (b.dataset.mp === 'start') mpStart();
  else if (b.dataset.key !== undefined) {
    const k = b.dataset.key; MPL.err = '';
    if (k === '⌫') MPL.typed = MPL.typed.slice(0, -1); else if (k === '✓') { mpJoin(); return; } else if (MPL.typed.length < 4) MPL.typed += k;
    renderMp(); const again = $('mpBody').querySelector(`[data-key="${k}"]`); if (again && (R1 || !TOUCH)) again.focus({ preventScroll: true });
  } else if (b.dataset.mode && MPL.role === 'host') { MPL.pick.mode = b.dataset.mode; NET.link.set(mpRoomPath() + '/pick', MPL.pick).catch(() => {}); renderMp(); }
  else if (b.dataset.world && MPL.role === 'host') { MPL.pick.world = b.dataset.world; if (isMaze(MPL.pick.world) && MPL.pick.mode === 'arcade') MPL.pick.mode = 'classic'; NET.link.set(mpRoomPath() + '/pick', MPL.pick).catch(() => {}); renderMp(); }
});
document.addEventListener('keydown', e => { // typing the code with a keyboard
  if (activeOv !== 'mpOv' || !MPL || MPL.view !== 'join') return;
  if (/^[0-9]$/.test(e.key) && MPL.typed.length < 4) { MPL.typed += e.key; MPL.err = ''; renderMp(); e.preventDefault(); }
  else if (e.key === 'Backspace') { MPL.typed = MPL.typed.slice(0, -1); renderMp(); e.preventDefault(); }
  else if (e.key === 'Enter' && MPL.typed.length === 4) { mpJoin(); e.preventDefault(); }
});
$('mpBack').onclick = () => {
  sfx('ui');
  if (MPL && MPL.view === 'join') { MPL.view = 'home'; MPL.err = ''; renderMp(); return; }
  if (MPL && MPL.code) mpCleanup();
  MPL = null; closeOv();
};
$('vsBtn').onclick = openTwo;

function mazePath(l0, c0) { // breadth-first search over rows and columns, boxes block (test helper)
  const goal = SPD.goal, key = (l, c) => l * 100 + c, prev = new Map([[key(l0, c0), null]]), q = [[l0, c0]];
  while (q.length) {
    const [l, c] = q.shift();
    if (l === goal) { const out = []; let k = key(l, c); while (k !== null) { out.unshift([Math.floor(k / 100), k % 100]); k = prev.get(k); } return out; }
    for (const [dl, dc] of [[1, 0], [0, -1], [0, 1], [-1, 0]]) {
      const nl = l + dl, nc = c + dc, L = lanes[nl];
      if (!L || nl < 0 || nc < 0 || nc >= COLS || blocked(L, nc) || prev.has(key(nl, nc))) continue;
      prev.set(key(nl, nc), key(l, c)); q.push([nl, nc]);
    }
  }
  return null;
}
if (TEST) { // test mode: unlock every character, piece of gear and world
  save.owned = SKINS.map(x => x.id); save.gearOwned = GEAR.map(x => x.id); save.worlds = WORLDS.map(x => x.id);
  save.coins = Math.max(save.coins, 9999); save.gift = ''; persist();
  window.__hop = { acting: () => P.mesh.userData.tAct != null, lanes: () => lanes.slice(0, 30).map(L => [L.type, ...(L.type === 'road' || L.type === 'river' ? L.items.map(v => Math.round(v.position.x)) : []), L.train ? (L.active ? Math.round(L.train.position.x) : L.warn ? 'w' : '-') : '', ...(L.pads ? L.pads.map(p => (p.phase || 'p')[0]) : [])]), gt: () => gt, state: () => state, rv: () => [...RIV.values()].map(R => ({ nick: R.nick, lane: R.lane, x: Math.round(R.x), st: R.st, sc: R.sc })), stand: () => standings().map(e => [e.nick, e.place, e.sc, e.st]), paid: () => MPG && MPG.paid, me: () => ({ lane: P.lane, x: Math.round(P.x), score }), out: () => MPG && MPG.result, move: d => tryMove(d), shadowBox: () => { const c = sun.shadow.camera; return [c.left, c.right, c.bottom, c.top].map(Math.round); }, camlog: () => new Promise(res => { const out = []; const f = () => { out.push([Math.round(performance.now()), +camT.y.toFixed(1), +P.y.toFixed(1), +camera.position.y.toFixed(1), Math.round(gt)]); if (out.length < 40) requestAnimationFrame(f); else res(out); }; tryMove('up'); requestAnimationFrame(f); }), showcase3: () => { const g = new THREE.Group(); const a = PressUnit(), b = PressUnit(), c = HammerUnit(), d = HammerUnit(); a.userData.pose(1); b.userData.pose(0); c.userData.pose(1); d.userData.pose(0); a.position.set(colX(MID - 3), 3 * LW, TOP.grass * Z); b.position.set(colX(MID + 2), 3 * LW, TOP.grass * Z); c.position.set(colX(MID - 3), 5 * LW, TOP.grass * Z); d.position.set(colX(MID + 2), 5 * LW, TOP.grass * Z); g.add(a, b, c, d); scene.add(g); camT.y = 3.5 * LW; return 1; }, hang: () => { const b = new THREE.Box3().setFromObject(eagle); return { hang: grabHang(), ez: eagle.position.z, min: b.min.z, max: b.max.z, sx: eagle.scale.x, kids: eagle.children.length }; }, grab: () => { save.god = false; die('eagle'); return 1; }, zdebug: () => { for (let r = 0; r < 40; r++) { const m = THEME.mansion.wall(); fixZ(m); m.updateMatrixWorld(true); const it = []; m.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); it.push([o.material.color.getHexString(), o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)]); } }); const n = fixZPass(m); if (n) return { n, parts: it.map(([c, b]) => c + ' ' + ['x','y','z'].map(a => b.min[a].toFixed(1) + '..' + b.max[a].toFixed(1)).join(' ')) }; } return 'clean'; }, zcheck: () => { const out = {}; for (const [id, T] of Object.entries(THEME)) for (const k of ['car', 'truck', 'train', 'floater', 'roller', 'wall', 'police']) { const f = T[k]; if (typeof f !== 'function') continue; let first = 0, again = 0; for (let r = 0; r < 12; r++) { const m = f(); if (!m || !m.isObject3D) continue; first += fixZ(m); again += fixZ(m); } out[id + '.' + k] = first + ' -> ' + again; } return out; }, showcase2: () => { const g = new THREE.Group(); const a = SleighTrain(), b = Elf({ row: true }), c = MansionWall(), d = MansionWall(), e = MansionWall(); a.position.set(-40 * Z, 3 * LW, TOP.road * Z); b.position.set(-60 * Z, 4.5 * LW, TOP.road * Z); [c, d, e].forEach((w, i) => w.position.set(colX(MID + 2 + i), 6 * LW, TOP.grass * Z)); g.add(a, b, c, d, e); scene.add(g); camT.y = 4.5 * LW; return 1; },
    solve: () => { // test: walk the whole Cannery maze on paper (boxes only) and find the way to the EXIT
      if (!SPD || !SPD.exit) return null;
      while (lanes.length <= SPD.goal + 1) lanes.push(makeLane(lanes.length));
      return mazePath(0, MID) ? 'ok' : 'STUCK';
    },
    next: () => { while (lanes.length <= SPD.goal + 1) lanes.push(makeLane(lanes.length)); const p = mazePath(P.lane, colOf(P.x)); return p && p[1] ? (p[1][0] > P.lane ? 'up' : p[1][0] < P.lane ? 'down' : p[1][1] > colOf(P.x) ? 'right' : 'left') : null; },
    regen: () => { resetGame(); return __hop.solve(); },
    dbg: () => ({ hop: P.hop ? [Math.round(gt - P.hop.t0), P.hop.tl, P.hop.dir] : null, q: queued, st: state, gt: Math.round(gt), type: lanes[P.lane].type, nextType: lanes[P.lane + 1].type, nextOcc: lanes[P.lane + 1].occ.has(colOf(P.x)), col: colOf(P.x), pcol: P.col, go: SPD && SPD.go, max: maxLane, death: death && death.kind }),
    gapcheck: n => { const r = { ok: 0, few: 0, close: 0, stuck: 0, exitDoors: 0 }; for (let k = 0; k < n; k++) { resetGame(); if (__hop.solve() !== 'ok') r.stuck++; for (const L of lanes) { if (L.type === 'wall' || L.type === 'press') { const open = []; for (let c = 0; c < COLS; c++) if (!L.occ.has(c)) open.push(c); const groups = open.filter((c, i) => i === 0 || open[i - 1] !== c - 1); if (groups.length < 2) r.few++; else if (groups.some((c, i) => i && c - groups[i - 1] < 4)) r.close++; else r.ok++; } if (L.type === 'exit') { const open = []; for (let c = 0; c < COLS; c++) if (!L.occ.has(c)) open.push(c); if (open.filter((c, i) => i === 0 || open[i - 1] !== c - 1).length >= 2) r.exitDoors++; } } } return r; },
    bridgeTest: () => { save.god = false; for (const L of lanes) if (L.type === 'river' && L.bridges && L.i > 0 && lanes[L.i - 1].type !== 'river' && !lanes[L.i - 1].occ.has([...L.bridges][0])) { const c = [...L.bridges][0]; P.lane = L.i - 1; P.col = c; P.x = colX(c); P.y = P.lane * LW; P.z = lanes[P.lane].top * Z; maxLane = Math.max(maxLane, P.lane); P.pad = null; tryMove('up'); return { lane: L.i, col: c }; } return null; },
    stoneCheck: n => { let bad = 0, pairs = 0; for (let k = 0; k < n; k++) { resetGame(); for (let i = 1; i < lanes.length; i++) { const a = lanes[i - 1], b = lanes[i]; if (a.still && b.still) { pairs++; const shared = a.stoneCols.filter(c => b.stoneCols.includes(c)); if (shared.length < 2) bad++; } } } return { pairs, bad }; },
    strike: () => { FIRE.next = 0; return FIRE.list.length; },
    scarabLook: () => { const a = Scarab({ scale: 4 }); a.position.set(P.x + 70 * Z, P.y + 20 * Z, TOP.grass * Z + 10); a.rotation.z = 2.4; scene.add(a); const b = ScarabSwarm(); b.position.set(P.x - 10 * Z, P.y + 70 * Z, TOP.grass * Z); scene.add(b); return 1; },
    showcase4: () => { const g = new THREE.Group(); const a = Stampede(), b = ScarabSwarm(), c = Scarab({ scale: 2 }), d = VoidUnit(), e = VoidUnit(); d.userData.pose(1); e.userData.pose(0); a.position.set(-30 * Z, 3 * LW, TOP.road * Z); b.position.set(-20 * Z, 5 * LW, TOP.road * Z); c.position.set(60 * Z, 5 * LW, 20 * Z); d.position.set(colX(MID - 2), 6 * LW, TOP.grass * Z); e.position.set(colX(MID + 1), 6 * LW, TOP.grass * Z); g.add(a, b, c, d, e); scene.add(g); camT.y = 4.5 * LW; return 1; },
    pitLook: () => { const v = VoidUnit(); v.userData.pose(0); v.position.set(P.x + LW, P.y + LW, TOP.grass * Z); scene.add(v); const c = []; v.traverse(m => { if (m.isMesh && m.visible) c.push(1); }); return c.length; },
    ghostShadows: () => { // casters whose shadow is on screen but which aren't themselves visible
      const out = {}, dir = SUN_OFF.clone().normalize(), v = new THREE.Vector3(), onScr = p => { v.copy(p).project(camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; };
      scene.updateMatrixWorld(true);
      scene.traverse(m => {
        if (!m.isMesh || !m.castShadow) return;
        let vis = true; for (let o = m; o; o = o.parent) if (!o.visible) { vis = false; break; } if (!vis) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const see = mats.some(q => q.transparent && q.opacity < 0.95) || mats.some(q => q.visible === false) || mats.some(q => q.colorWrite === false);
        const b = new THREE.Box3().setFromObject(m); if (b.isEmpty()) return;
        const c = b.getCenter(new THREE.Vector3()); const h = Math.max(0, c.z - 0); const sh = c.clone().addScaledVector(dir, -h / Math.max(0.05, dir.z)); sh.z = 0;
        const inView = onScr(c) || onScr(b.min) || onScr(b.max);
        if ((see && onScr(sh)) || (!inView && onScr(sh))) { let o = m, name = ''; while (o && o.parent !== scene) { if (o.userData && o.userData.kind) { name = o.userData.kind; break; } o = o.parent; } const k = (see ? 'seeThru ' : 'offScr ') + (name || ('col' + mats[0].color.getHexString() + ' sz' + b.getSize(new THREE.Vector3()).toArray().map(Math.round).join('x'))); out[k] = (out[k] || 0) + 1; }
      });
      return out;
    },
    rides: () => { const o = {}; for (const [id, T] of Object.entries(THEME)) { if (typeof T.floater === 'function') { const a = []; for (let r = 0; r < 4; r++) a.push(rideTop(T.floater())); o[id] = [...new Set(a.map(v => +v.toFixed(1)))]; } if (T.stones) o[id + '.stone'] = +rideTop(T.stones()).toFixed(1); } return o; },
    pitTest: () => { save.god = false; for (const L of lanes) if (L.type === 'trap' && L.pads.length && L.i > 1) { const pd = L.pads[0]; P.lane = L.i; P.y = L.i * LW; P.x = colX(pd.c); P.col = pd.c; P.z = L.top * Z; P.hop = null; maxLane = Math.max(maxLane, L.i); pd.t = gt - pd.u.userData.T.warn - pd.u.userData.T.slam - 200; return L.i; } return 0; },
    railLook: () => { for (const L of lanes) if (L.type === 'rail' && L.i > 1 && lanes[L.i - 1].type !== 'river' && !lanes[L.i - 1].occ.has(MID)) { P.lane = L.i - 1; P.col = MID; P.x = colX(MID); P.y = P.lane * LW; P.z = lanes[P.lane].top * Z; P.hop = null; P.pad = null; maxLane = Math.max(maxLane, P.lane); camT.y = P.y; tryMove('up'); return L.i; } return 0; },
    eggTest: () => { save.owned = save.owned.filter(id => id !== 'toaster' && id !== 'zebra'); save.coins = Math.max(save.coins, 300); renderChars(); return !$('eggBtn').disabled; },
    go: (n, col = MID) => { maxLane = Math.max(maxLane, n); ensureLanes(); for (const L of lanes) if (L && L.on && L.i < n - 12) dropLane(L); Object.assign(P, { lane: n, col, x: colX(col), y: n * LW, z: lanes[n].top * Z, hop: null, pad: null }); camT.x = P.x; camT.y = P.y + LW * 1.1; laneEnter = gt; return lanes[n].type + ' ' + (W.course ? nycRow(n).zone + ' ' + nycRow(n).ch : ''); },
    reach: () => { while (lanes.length <= SPD.goal + 1) lanes.push(makeLane(lanes.length)); const seen = new Set(['0,' + MID]), q = [[0, MID]]; let mx = 0;
      while (q.length) { const [l, c] = q.shift(); mx = Math.max(mx, l); for (const [dl, dc] of [[1, 0], [0, -1], [0, 1], [-1, 0]]) { const nl = l + dl, nc = c + dc, L = lanes[nl]; if (!L || nl < 0 || nc < 0 || nc >= COLS || blocked(L, nc) || seen.has(nl + ',' + nc)) continue; seen.add(nl + ',' + nc); q.push([nl, nc]); } }
      const row = k => { const L = lanes[k]; if (!L) return k + ':-'; return k + ':' + L.type + ':' + Array.from({ length: COLS }, (_, c) => blocked(L, c) ? '#' : seen.has(k + ',' + c) ? 'o' : '.').join(''); };
      return [mx, SPD.goal, row(mx - 1), row(mx), row(mx + 1), row(mx + 2)]; },
    showcase5: () => { const g = new THREE.Group(); ['us', 'winter', 'desert', 'jungle', 'venice', 'savanna', 'nyc'].forEach((st, k) => { const c = PoliceCar(st); c.position.set((-150 + (k % 4) * 100) * Z, (2 + Math.floor(k / 4) * 1.3) * LW, TOP.road * Z); c.userData.flash[0].emissive.setHex(0xff2020); g.add(c); });
      const kw = buildCharacter('kiwi', []); kw.position.set(-60 * Z, 5.2 * LW, TOP.grass * Z); g.add(kw); const pc = buildCharacter('policecar', ['moneytrail']); pc.position.set(20 * Z, 5.2 * LW, TOP.grass * Z); g.add(pc); pc.userData.siren[0].emissive.setHex(0xff2020);
      scene.add(g); camT.y = 3.6 * LW; camT.x = 0; return 1; },
    apeLook: () => { const b = EmpireBoss(); b.scale.setScalar(0.42); b.position.set(P.x + 40 * Z, P.y + 2 * LW, TOP.grass * Z); scene.add(b); BOSS && (BOSS.m.userData.anim(gt, true)); b.userData.anim(gt, true); return 1; },
    apeLook2: () => { const b = EmpireBoss(), a = b.userData.tur; b.remove(a); a.scale.setScalar(1.3); a.position.set(P.x - 40 * Z, P.y + 1.4 * LW, TOP.grass * Z); a.rotation.z = 0.5; scene.add(a); b.userData.anim(gt, true);
      const kw = buildCharacter('kiwi', []); kw.scale.setScalar(1.5); kw.position.set(P.x + 50 * Z, P.y + 0.6 * LW, TOP.grass * Z); kw.rotation.z = -0.6; scene.add(kw);
      const pc = buildCharacter('policecar', ['moneytrail']); pc.scale.setScalar(1.5); pc.position.set(P.x + 50 * Z, P.y + 2.2 * LW, TOP.grass * Z); pc.rotation.z = -0.6; pc.userData.siren[0].emissive.setHex(0xff2020); scene.add(pc); return 1; },
    secretGear: () => { save.gearOwned = save.gearOwned.filter(g => g !== 'moneytrail'); shopTab = 'gear'; renderChars(); const r = [...document.querySelectorAll('#charGrid .char b')].some(b => b.textContent === '???'); save.gearOwned.push('moneytrail'); save.gear.trail = 'moneytrail'; save.skin = 'policecar'; return r; },
    trailCount: () => CTRAIL.length,
    chaseTest: () => { maxLane = Math.max(maxLane, 300); ensureLanes(); const all = lanes.filter(L => L && L.type === 'chase'); const L = all.filter(L => L.on).pop(); if (!L) return 0; P.lane = L.i - 1; P.y = P.lane * LW; P.z = lanes[P.lane].top * Z; camT.y = P.y; L.next = 0; window._cl = L; return all.length; },
    chaseState: () => [_cl.warn, _cl.active, Math.round(_cl.train.position.x)],
    chaseView: (ty = 'chase') => { for (let n = 10; n < 600; n += 8) { __hop.go(n); const L = lanes.slice(n + 1, n + 8).find(L => L && L.on && L.type === ty); if (L) { __hop.go(L.i - 1); L.next = gt + 200; window._cl = L; return L.i; } } return 0; },
    riverMix: () => { let pairs = 0, same = 0; for (let k = 0; k < 6; k++) { resetGame(); while (lanes.length < 220) lanes.push(makeLane(lanes.length));
      for (let i = 1; i < lanes.length; i++) if (lanes[i].type === 'river' && lanes[i - 1].type === 'river') { pairs++; if (!!lanes[i].still === !!lanes[i - 1].still) same++; } } return { pairs, same }; },
    riverPairs: () => { let bad = 0, pairs = 0; for (let k = 0; k < 6; k++) { resetGame(); maxLane = 0; while (lanes.length < 220) { lanes.push(makeLane(lanes.length)); } for (let i = 1; i < lanes.length; i++) { const a = lanes[i - 1], b = lanes[i]; if (a.type === 'river' && b.type === 'river') { pairs++; if (!a.still || !b.still) bad++; } } } return { pairs, bad }; },
    stoneExit: () => { let bad = 0, n = 0, ss = 0; for (let k = 0; k < 6; k++) { resetGame(); while (lanes.length < 220) lanes.push(makeLane(lanes.length));
      for (let i = 1; i < lanes.length - 1; i++) { const L = lanes[i]; if (!L.still) continue; n++; if (lanes[i - 1].still) ss++; const nx = lanes[i + 1]; if (nx.type === 'river') continue; if (!L.stoneCols.some(c => !blocked(nx, c))) bad++; } } return { n, ss, bad }; },
    bridgeClear: () => { let n = 0, bad = 0; for (let k = 0; k < 8; k++) { resetGame(); while (lanes.length < 220) lanes.push(makeLane(lanes.length));
      for (let i = 1; i < lanes.length - 1; i++) { const L = lanes[i]; if (!L.bridges) continue; for (const c of L.bridges) { n++; if (blocked(lanes[i - 1], c) || blocked(lanes[i + 1], c)) bad++; } } } return { n, bad }; },
    lineup: (ids, gear, skin) => { const g = new THREE.Group(); ids.forEach((id, k) => { const m = gear ? buildCharacter(skin || 'chicken', [id]) : buildCharacter(id, []); m.scale.multiplyScalar(1.5); m.rotation.z = PI + 0.6; m.position.set(P.x + (-96 + (k % 4) * 64) * Z, P.y + (0.6 + Math.floor(k / 4) * 1.25) * LW, TOP.grass * Z); g.add(m); }); scene.add(g); window._lu = g; return 1; },
    gear: (slot, id) => { save.gear[slot] = id; setCharacter(); return 1; },
    hops: n => { const c0 = save.coins; for (let i = 0; i < n; i++) { P.hop = null; tryMove(i % 2 ? 'left' : 'right'); } P.hop = null; return [GG.n, save.coins - c0]; },
    udKeys: () => Object.keys(P.mesh.userData).join(','),
    strideDbg: () => { const out = []; for (const L of lanes) if (L.on && L.type === 'road') for (const v of L.items) if (v.userData.stride) out.push([L.i, v.userData.kind, +v.userData.stride[0].rotation.y.toFixed(2), v.userData.stride[0].parent === v || v.userData.stride[0].parent.parent === v]); return out.slice(0, 6); },
    trainShow: () => { const L = lanes.find(L => L.on && L.type === 'rail' && L.i > P.lane && L.i < P.lane + 5); if (!L) return 0; L.warn = false; L.active = true; L.train.visible = true; L.train.position.x = colX(4) * L.dir; L.next = gt + 1e9; return L.i; },
    meteor: () => { MET.next = gt - 1; return 1; },
    skinNames: ids => ids.map(id => label(id)),
    allIds: () => JSON.stringify({ skins: SKINS.map(k => [k.id, k.name]), gear: GEAR.map(g => [g.id, g.name, !!g.secret]), worlds: WORLDS.map(w => [w.id, w.name]) }),
    traitCheck: () => { const bad = [], eq = (a, b) => Math.abs(a - b) < 1e-4;
      const diff = ud => { const out = []; for (const [o, p, q, sc, v] of ud.pose) { if (!eq(o.position.x, p.x) || !eq(o.position.y, p.y) || !eq(o.position.z, p.z)) out.push('pos'); else if (!eq(o.rotation.x, q.x) || !eq(o.rotation.y, q.y) || !eq(o.rotation.z, q.z)) out.push('rot'); else if (!eq(o.scale.x, sc.x) || !eq(o.scale.z, sc.z)) out.push('scale'); else if (o.visible !== v) out.push('vis'); } return [...new Set(out)]; };
      for (const sk of SKINS) { const T = TRAITS[sk.id]; if (!T) { bad.push(sk.id + ': no trait'); continue; } const dur = T.dur || 1200;
        for (const how of ['cut', 'done']) { const m = buildCharacter(sk.id, []), ud = m.userData; ud.still = 0; ud.nextAct = 0;
          runTrait(m, ud, 5000, false, false); for (let t = 5000; t < 5000 + dur * (how === 'cut' ? 0.5 : 1.05); t += 16) runTrait(m, ud, t, false, false);
          if (how === 'cut') { ud.tAct = ud.tAct; runTrait(m, ud, 5000 + dur * 0.5 + 16, true, false); } else runTrait(m, ud, 5000 + dur * 1.1, false, false);
          const d = diff(ud); if (d.length && !(how === 'cut' && T.move)) bad.push(sk.id + ' ' + how + ': ' + d.join(',')); else if (d.length) bad.push(sk.id + ' ' + how + ' (has a move action): ' + d.join(','));
          if (how === 'cut' && sk.id === 'dracula') { const ok = ud.isBat === false || !ud.isBat; if (!ok) bad.push('dracula still a bat after moving'); } } }
      return bad; },
    batCheck: () => { const m = buildCharacter('dracula', []), ud = m.userData; ud.still = 0; for (let t = 0; t < 1500; t += 16) runTrait(m, ud, t, false, false); const a = [ud.isBat, ud.rig.visible, ud.bat.visible]; runTrait(m, ud, 1600, true, false); return [a, [ud.isBat, ud.rig.visible, ud.bat.visible]]; },
    shakeVal: () => +camShake.toFixed(3),
    ggDbg: () => JSON.stringify({ n: GG.n, score, coinsBehind: lanes.reduce((a, L) => a + L.coins.size, 0) }),
    skin: id => { save.skin = id; setCharacter(); return !!P.mesh; },
    killAs: k => { save.god = false; die(k); return state; },
    pscreen: () => { const v = P.mesh.position.clone(); v.z += 14 * Z; v.project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; },
    traitDbg: () => { const u = P.mesh.userData; return { id: u.id, tAct: u.tAct, still: u.still, gt: Math.round(gt), neck: u.neck ? +u.neck.rotation.x.toFixed(2) : null, fx: FXS.length, hop: !!P.hop, st: state }; },
    stoneReach: () => { let rivers = 0, bad = 0, gap = 0; for (let k = 0; k < 6; k++) { resetGame(); while (lanes.length < 220) lanes.push(makeLane(lanes.length)); for (let i = 1; i < lanes.length - 1; i++) { const L = lanes[i]; if (!L.still) continue; rivers++;
        const pv = lanes[i - 1], nx = lanes[i + 1]; let run = []; for (let c = 0; c <= COLS; c++) { if (c < COLS && !blocked(pv, c)) { run.push(c); continue; } if (run.length && !run.some(x => L.stoneCols.includes(x) && !blocked(nx, x))) bad++; run = []; }
        for (let c = 1; c < COLS - 1; c++) if (![c - 1, c, c + 1].some(x => L.stoneCols.includes(x))) gap++; } } return { rivers, bad, gap }; },
    bossPick: () => { const ud = BOSS.m.userData; ud.pick(); ud.pick(); ud.pick(); return 1; },
    venLook: () => { for (const L of lanes) if (L.type === 'river' && L.bridges && L.i > 1) { const c = [...L.bridges][0]; const gz = L.items[0]; if (gz) { gz.position.x = colX(c) + 10 * Z; gz.userData.duck.scale.z = 0.34; L.speed = 0.0001; } camT.y = (L.i - 1) * LW; P.lane = L.i - 1; P.y = P.lane * LW; P.x = colX(c) + LW; P.z = lanes[P.lane].top * Z; return L.i; } return 0; },
    stats: () => { const c = {}; for (const L of lanes) c[L.type] = (c[L.type] || 0) + 1; return c; }, showcase: () => { const g = new THREE.Group(); const a = SchoolBus(), b = SchoolBus({ snow: true, chains: true }), c = XmasTrain(); a.position.set(-60 * Z, 3 * LW, TOP.road * Z); b.position.set(60 * Z, 4 * LW, TOP.road * Z); c.position.set(-20 * Z, 6 * LW, TOP.rail * Z); g.add(a, b, c); scene.add(g); camT.y = 4.5 * LW; return 1; }, kill: () => die('timeout') };
  const b = document.createElement('div'); b.id = 'testBadge'; b.textContent = t('testMode'); document.body.appendChild(b);
}
applyLang(); applyWorld(); refreshTitle(); resetGame(); resize();
requestAnimationFrame(loop);
if (R1 || !TOUCH) setTimeout(() => $('classicBtn').focus({ preventScroll: true }), 300);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
