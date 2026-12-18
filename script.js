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
  s.gear = Object.assign({ head: null, face: null, neck: null, body: null, back: null }, s.gear || {});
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
    trainComing: 'Train coming!', shuttleComing: 'Shuttle coming!', rocketLaunch: 'Rocket launch!', plus5: '+5 coins', bestLine: 'Best: Classic {0}  ·  Arcade {1}', speedLine: 'Speed Run ({0}): {1}',
    secret: 'Secret prize', selected: 'Selected', select: 'Select', takeOff: 'Take off', wear: 'Wear', wears: '{0} wears this in the game', youGot: 'You got {0}!',
    unlocked: '{0} unlocked!', playingHere: 'Playing here', playHere: 'Play here', pullPhone: 'Tap the machine to pull the lever!', pullR1: 'Press the side button to pull the lever',
    comes: 'Here it comes...', openPhone: 'Tap the gift to open it', openR1: 'Press the side button to open it', eggPhone: 'Tap the golden egg to hatch it!', eggR1: 'Press the side button to hatch the egg!', secretChar: 'A secret character! It is selected for your next game.',
    newChar: 'New character! It is selected for your next game.', newGear: 'New gear! Your character is wearing it now.', tomorrow: 'Come back tomorrow for another prize',
    nice: 'Nice!', nextGift: 'Next gift tomorrow', tapAgain: 'Tap again to reset', scoresReset: 'Scores reset!', testMode: 'TEST MODE',
    music: 'Music', sfx: 'Sounds', vib: 'Vibration', fancy: 'Fancy graphics', god: "Test: can't get hit", pause: 'Pause', close: 'Close', machine: 'Prize machine: pull the lever',
    slot_head: 'Hat', slot_face: 'Face', slot_neck: 'Neck', slot_body: 'Outfit', slot_back: 'Back',
    hintR1A: 'Scroll, swipe up or press the side button to hop', hintR1: 'Scroll or swipe up to hop · Swipe sideways to dodge',
    hintTA: 'Tap or swipe up to hop', hintT: 'Tap or swipe up to hop · Swipe left or right to dodge', hintKA: 'Press ↑ or Space to hop', hintK: 'Arrow keys or WASD to hop · Esc to pause',
    helpR1: ['<b>Scroll wheel</b> up hops forward, down hops back.', '<b>Side button</b> hops forward. <b>Hold it</b> to pause.', '<b>Swipe</b> the screen up, left or right too.'],
    helpT: ['<b>Tap</b> or <b>swipe up</b> to hop forward.', '<b>Swipe left or right</b> to step sideways, <b>down</b> to step back.'],
    helpK: ['<b>Arrow keys</b> or <b>WASD</b> to hop. <b>Space</b> hops forward. <b>Esc</b> pauses.'],
    help: ['<b>Classic</b>: hop forward, sideways or back. <b>Arcade</b>: forward only, and you step around trees by yourself.',
      'Get as far as you can without getting hit. <b>Flashing lights</b> mean a train is coming.',
      'Cross water by landing on the <b>lily pads</b>, logs, ice or canoes, and don\'t let them carry you off the edge.',
      'Don\'t stand still too long, or the <b>eagle</b> swoops in and grabs you.',
      '<b>Speed Run</b>: reach the finish banner before the clock runs out. Change the time in Settings.',
      'Collect <b>coins</b> (plus 5 more every 25 rows) to unlock characters, gear and worlds. Tap <b>Gift</b> once a day for a free prize.',
      'Tap <b>World</b> to pick where you play. In <b>Outer Space</b>, stay out of craters and off launch pads when they flash.',
      'In the <b>Savanna</b>, a flashing ring on the grass means lightning is about to strike and start a fire there, so get away from it. Some rivers have stepping stones that stay still. In <b>Venice</b>, ride the gondolas or walk across a bridge.',
      '<b>Maze worlds</b> ({mazes}) have an end and no clock: find your way through the maze to the <b>EXIT</b> tiles. A new maze is made every game.',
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
    trainComing: '¡Viene el tren!', shuttleComing: '¡Viene el transbordador!', rocketLaunch: '¡Despega un cohete!', plus5: '+5 monedas', bestLine: 'Récord: Clásico {0}  ·  Arcade {1}', speedLine: 'Contrarreloj ({0}): {1}',
    secret: 'Premio secreto', selected: 'Elegido', select: 'Elegir', takeOff: 'Quitar', wear: 'Poner', wears: '{0} lo lleva puesto en el juego', youGot: '¡Ganaste {0}!',
    unlocked: '¡{0} desbloqueado!', playingHere: 'Jugando aquí', playHere: 'Jugar aquí', pullPhone: '¡Toca la máquina para jalar la palanca!', pullR1: 'Presiona el botón lateral para jalar la palanca',
    comes: '¡Ahí viene!', openPhone: 'Toca el regalo para abrirlo', openR1: 'Presiona el botón lateral para abrirlo', eggPhone: '¡Toca el huevo dorado para abrirlo!', eggR1: '¡Presiona el botón lateral para abrir el huevo!', secretChar: '¡Un personaje secreto! Ya está elegido para tu próxima partida.',
    newChar: '¡Nuevo personaje! Ya está elegido para tu próxima partida.', newGear: '¡Nuevo accesorio! Tu personaje ya lo lleva puesto.', tomorrow: 'Vuelve mañana por otro premio',
    nice: '¡Genial!', nextGift: 'El próximo regalo, mañana', tapAgain: 'Toca otra vez para borrar', scoresReset: '¡Récords borrados!', testMode: 'MODO PRUEBA',
    music: 'Música', sfx: 'Sonidos', vib: 'Vibración', fancy: 'Gráficos detallados', god: 'Prueba: invencible', pause: 'Pausa', close: 'Cerrar', machine: 'Máquina de premios: jala la palanca',
    slot_head: 'Cabeza', slot_face: 'Cara', slot_neck: 'Cuello', slot_body: 'Traje', slot_back: 'Espalda',
    hintR1A: 'Gira la rueda, desliza hacia arriba o presiona el botón lateral para saltar', hintR1: 'Gira la rueda o desliza hacia arriba para saltar · Desliza a los lados para esquivar',
    hintTA: 'Toca o desliza hacia arriba para saltar', hintT: 'Toca o desliza hacia arriba para saltar · Desliza a los lados para esquivar', hintKA: 'Presiona ↑ o Espacio para saltar', hintK: 'Flechas o WASD para saltar · Esc para pausar',
    helpR1: ['<b>Rueda</b> hacia arriba: saltas adelante; hacia abajo: saltas atrás.', '<b>Botón lateral</b>: saltas adelante. <b>Mantenlo presionado</b> para pausar.', 'También puedes <b>deslizar</b> la pantalla arriba, a la izquierda o a la derecha.'],
    helpT: ['<b>Toca</b> o <b>desliza hacia arriba</b> para saltar adelante.', '<b>Desliza a la izquierda o derecha</b> para moverte de lado, <b>hacia abajo</b> para retroceder.'],
    helpK: ['<b>Flechas</b> o <b>WASD</b> para saltar. <b>Espacio</b> salta adelante. <b>Esc</b> pausa.'],
    help: ['<b>Clásico</b>: salta adelante, de lado o hacia atrás. <b>Arcade</b>: solo adelante, y esquivas los árboles solo.',
      'Llega lo más lejos que puedas sin que te golpeen. Las <b>luces que parpadean</b> avisan que viene un tren.',
      'Cruza el agua saltando sobre los <b>nenúfares</b>, troncos, hielo o canoas, y no dejes que te saquen por la orilla.',
      'No te quedes quieto mucho tiempo o el <b>águila</b> bajará a atraparte.',
      '<b>Contrarreloj</b>: llega a la meta antes de que se acabe el tiempo. Cambia el tiempo en Ajustes.',
      'Junta <b>monedas</b> (y 5 más cada 25 filas) para desbloquear personajes, accesorios y mundos. Toca <b>Regalo</b> una vez al día para un premio gratis.',
      'En la <b>Sabana</b>, un anillo que parpadea en el pasto significa que va a caer un rayo y empezar un incendio ahí, así que aléjate. Algunos ríos tienen piedras que no se mueven. En <b>Venecia</b>, sube a las góndolas o cruza por un puente.',
      'Toca <b>Mundo</b> para elegir dónde juegas. En el <b>Espacio Exterior</b>, no caigas en los cráteres y aléjate de las plataformas cuando parpadeen.',
      'Los <b>mundos laberinto</b> ({mazes}) tienen un final y no tienen reloj: encuentra el camino por el laberinto hasta las casillas de <b>SALIDA</b>. Cada partida tiene un laberinto nuevo.',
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
  tophat: 'Sombrero de Copa', partyhat: 'Gorro de Fiesta', crown: 'Corona', cowboy: 'Sombrero Vaquero', cap: 'Gorra', beanie: 'Gorro de Invierno', viking: 'Casco Vikingo',
  propeller: 'Gorra de Hélice', bow: 'Moño', sunglasses: 'Lentes de Sol', nerd: 'Lentes de Nerd', hearts: 'Lentes de Corazón', mustache: 'Bigote', bowtie: 'Corbata de Moño',
  scarf: 'Bufanda', tux: 'Esmoquin', backpack: 'Mochila', cape: 'Capa de Héroe', jetpack: 'Mochila Cohete', wings: 'Alas de Ángel', astronaut: 'Casco de Astronauta',
  chef: 'Gorro de Chef', gradcap: 'Birrete', santahat: 'Gorro de Santa', halo: 'Aureola', sombrero: 'Sombrero Mexicano', pilgrim: 'Sombrero de Peregrino',
  liberty: 'Corona de la Libertad', gradrobe: 'Toga de Graduación', santasuit: 'Traje de Santa', lederhosen: 'Lederhosen',
  meadow: 'Pradera', winter: 'Invierno Mágico', desert: 'Desierto', space: 'Espacio Exterior',
  rainforest: 'Selva Tropical', cannery: 'Enlatadora Crossy', mansion: 'Mansión Embrujada', workshop: 'Taller de Juguetes', savanna: 'Sabana Africana', venice: 'Venecia', pyramid: 'Pirámide del Faraón', alligator: 'Caimán', yeti: 'Yeti', tiger: 'Tigre', elephant: 'Elefante', axolotl: 'Ajolote', whale: 'Ballena', moose: 'Alce',
  mouseears: 'Orejas de Ratón', safari: 'Casco de Safari', fez: 'Fez', turban: 'Turbante', steampunk: 'Gafas Steampunk', clownhat: 'Sombrero de Payaso',
  clownnose: 'Nariz de Payaso', conehead: 'Cono de Tráfico', redtie: 'Corbata Roja', lei: 'Collar de Flores', hula: 'Falda Hawaiana',
  nutcracker: 'Cascanueces', gummy: 'Osito de Goma', pinata: 'Piñata', meerkat: 'Suricata', riverboatmouse: 'Ratón Capitán', elf: 'Duende Navideño',
  spaceman: 'Astronauta', ronaldduck: 'Ronald Duck', chipmunk: 'Ardilla Listada', turtle: 'Tortuga', peacock: 'Pavo Real', windup: 'Llave de Cuerda', flowerpot: 'Sombrero Maceta',
  zebra: 'Cebra', hippo: 'Hipopótamo', buffalo: 'Búfalo', rhino: 'Rinoceronte', ostrich: 'Avestruz', baboon: 'Babuino', vulture: 'Buitre', gazelle: 'Gacela',
  werewolf: 'Hombre Lobo', lagoon: 'Monstruo de la Laguna', dracula: 'Drácula', mummy: 'Momia', toaster: 'Tostadora',
  gondolier: 'Sombrero de Gondolero', carnival: 'Máscara de Carnaval', pharaoh: 'Tocado de Faraón', camera: 'Cámara de Turista', binoculars: 'Binoculares', bandana: 'Pañuelo',
};
const ES_DESC = { meadow: 'Carreteras, vías de tren y ríos con nenúfares', winter: 'Nieve, trenes árticos, quitanieves y bloques de hielo', desert: 'Cactus, camiones cisterna y largos trenes de carga', space: 'Buggies lunares, transbordadores, cráteres y cohetes', rainforest: 'Palmeras, jeeps, trenes de troncos, canoas y un volcán', cannery: 'Un laberinto de cajas con bandas transportadoras, prensas, montacargas y una máquina que dispara latas en la SALIDA', mansion: 'Un laberinto tenebroso de libreros con fantasmas, trampillas, armaduras con hachas y un órgano en la SALIDA', workshop: 'Un laberinto de bloques y regalos con soldaditos, trenes de juguete, mazos y una caja sorpresa en la SALIDA', savanna: 'Camiones de safari, estampidas de elefantes, trenes de pasajeros, piedras para cruzar e incendios por rayos', venice: 'Canales con góndolas y puentes, Vespas, multitudes de turistas y un tren de alta velocidad', pyramid: 'Un laberinto de muros con jeroglíficos, rocas rodantes, momias, enjambres de escarabajos, pozos ocultos, un río de los muertos y un faraón en la SALIDA' };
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
  pyramid: { bpm: 100, root: 50, scale: [0, 1, 4, 5, 7, 8, 10], lead: 'square', bass: 'pulse', arp: 8, chords: [0, 1, 0, 6, 0, 1, 5, 4],
    mel: ['0-1-2-1-', '0---4---', '5-4-2-1-', '0-------', '4-5-7-5-', '4---2---', '1-2-1-0-', '0-------'], drums: 'k--hk-s-k--hk-sh' },
  cannery: { bpm: 126, root: 50, scale: MIN, lead: 'square', bass: 'pump', arp: 8, chords: [0, 0, 5, 3, 0, 0, 6, 4],
    mel: ['0-0-4-0-', '7-6-4---', '0-0-4-0-', '3-4-2---', '5-5-4-5-', '7---6-4-', '0-2-3-4-', '7-------'], drums: 'k-hsk-h-k-hsk-hh' },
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
const TOP = { grass: 3, road: 0, rail: 1, river: -3, crater: 3, rocket: 1, lava: -3, wall: 3, belt: 3, press: 3, trap: 3, exit: 3, backwall: 3 };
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
function RiverboatMouse() { // our own grey riverboat mouse in a captain's cap
  const r = rigged(), g = r.userData.rig, fur = 0xa9b0ba;
  leg(r, -2.8, 0, 5, fur, 0x5a3a22, 3.5, 5); leg(r, 2.8, 0, 5, fur, 0x5a3a22, 3.5, 5);
  box(g, 12, 10, 11, 0x1d2a5a, 0, 0, 10.5);
  for (const z of [14, 11, 8]) for (const k of [-1, 1]) box(g, 1.2, 0.5, 1.2, 0xffd23f, k * 2, 5.15, z, { ns: 1 });
  box(g, 12.4, 10.4, 1.4, 0x0f1a3a, 0, 0, 15.6);
  for (const k of [-1, 1]) { wing(r, g, 3, 4, 8, 0x1d2a5a, k * 7.5, 0, 11.5); box(g, 3.2, 4.2, 2.4, fur, k * 7.5, 0, 6.8); }
  box(g, 10, 9, 8, fur, 0, 0, 20);
  box(g, 5, 5, 4, fur, 0, 6, 18.6); box(g, 2, 1.4, 1.6, 0xff8fb3, 0, 8.8, 19.4, { ns: 1 });
  for (const k of [-1, 1]) { box(g, 4, 0.3, 0.3, 0xffffff, k * 3.6, 8.4, 18.8, { ns: 1 }); const e = box(g, 4.4, 1.4, 6, fur, k * 5.4, -0.5, 25.5); e.rotation.y = k * 0.35; box(g, 3, 1.5, 4.2, 0xffc0d0, k * 5.4, 0.3, 25.5, { ns: 1 }).rotation.y = k * 0.35; }
  frontEyes(g, 2, 4.6, 21.4, 0.7);
  hatBox(r, 10.4, 9.4, 3, 0xffffff, 0, 0, 25.5); hatBox(r, 11.4, 10.4, 1.6, 0xffffff, 0, 0, 27.6); hatBox(r, 8, 4, 1, 0x1d1d26, 0, 5.6, 24.4); hatBox(r, 2.4, 0.5, 2, 0xffd23f, 0, 4.85, 26, { ns: 1 });
  const tl = box(g, 1.2, 14, 1.2, 0xff8fb3, 0, -11, 6); tl.rotation.x = 0.35;
  return A(r, [0, 0, 24, 10, 9], [4.6, 21.4, 10], [0, 15.6, 12.4, 10.4], [0, 10.5, 12, 10, 11], [-5, 11, 10]);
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
  box(g, 3, 3, 15, L, 0, 6, 30); box(g, 5, 7, 5, L, 0, 8, 39); box(g, 2.4, 3.4, 1.8, 0xe0902a, 0, 12.6, 38.4);
  sideEyes(g, 5, 9.5, 40, 0.75);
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
  ['snowman', 'Snowman', 100, Snowman, 0xffffff], ['leprechaun', 'Leprechaun', 120, Leprechaun, 0x2e8b3e], ['turkey', 'Turkey', 70, Turkey, 0x6b4226],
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
  ['toaster', 'Toaster', 90, Toaster, 0xc9ced6],
  // secret characters: you can only win these from the prize machine or the mystery egg
  ['flea', 'Flea', 0, Flea, 0x6b4528, 1], ['wizard', 'Evil Wizard', 0, EvilWizard, 0x3b1f5c, 1], ['gingerbread', 'Gingerbread Man', 0, Gingerbread, 0xc07a3a, 1],
].map(([id, name, cost, build, col, secret]) => ({ id, en: name, get name() { return label(this.id, this.en); }, cost, build, col, secret: !!secret }));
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
].map(([id, name, slot, cost, make]) => ({ id, en: name, get name() { return label(this.id, this.en); }, slot, cost, make }));
const gearById = id => GEAR.find(x => x.id === id);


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
function seated(g, x, y, z, hat) { // a passenger seen above a window or seat back
  box(g, 6, 5, 5, pickR(CLOTHES), x, y, z + 2.5); box(g, 4.4, 4.4, 4.4, pickR(SKIN_TONES), x, y, z + 7.2);
  box(g, 4.6, 4.6, 1.4, pickR([0x1d1d26, 0x3a2a1a, 0x6b4a2e]), x, y, z + 9.6);
  if (hat) { box(g, 6.6, 6.6, 0.8, 0xd9c08a, x, y, z + 10.2); box(g, 4.6, 4.6, 2, 0xe0cc95, x, y, z + 11.4); }
}
function walker(g, x, y, o = {}) { // a standing person; returns the group so it can sway
  const p = new THREE.Group(); p.position.set(x * Z, y * Z, 0); g.add(p);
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
  g.userData.len = 190 * Z; g.userData.kind = 'stampede'; g.userData.bob = 0.6;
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
  const r = walker(t, -2, 0, { hat: rand() < 0.5 ? 0xf2ede0 : null }); r.position.z = 6 * Z; r.rotation.z = 0; r.scale.set(1, 1, 0.82);
  box(t, 6, 2, 2, pickR(CLOTHES), 4, -4, 17); box(t, 6, 2, 2, pickR(CLOTHES), 4, 4, 17); // arms to the handlebar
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
  const gd = walker(up, -18, 0, { shirt: 0xffffff, pants: 0x1d1d26, hat: 0xe8d08a }); gd.position.z = 3 * Z;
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
  k.font = Math.round(c.height * 0.62) + 'px "Lilita One", Impact, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
  k.fillStyle = '#' + fg.toString(16).padStart(6, '0'); k.fillText(text, 128, c.height * 0.54, 240);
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
  ['meadow', 'Meadow', 'Roads, train tracks and lily pad rivers', 0],
  ['winter', 'Winter Wonderland', 'Snow, arctic trains, snow plows and ice chunks', 200],
  ['desert', 'Desert', 'Cacti, oil tankers and long freight trains', 300],
  ['space', 'Outer Space', 'Moon buggies, shuttles, craters and rockets', 500],
  ['rainforest', 'Tropical Rainforest', 'Palm trees, jeeps, log trains, canoes and a volcano', 400],
  ['savanna', 'African Savanna', 'Safari trucks, elephant stampedes, passenger trains, stepping stones and lightning wildfires', 250],
  ['venice', 'Venice', 'Canals with gondolas and bridges, Vespas, crowds of tourists and a high-speed train', 300],
  ['cannery', 'Crossy Cannery', 'A box maze with conveyor belts, stamping presses, forklifts and a can-shooting machine at the EXIT', 100],
  ['mansion', 'Haunted Mansion', 'A spooky maze of bookcases with ghosts, trapdoors, axe-swinging armor and a pipe organ at the EXIT', 100],
  ['pyramid', "Pharaoh's Pyramid", 'A maze of hieroglyph walls with rolling boulders, mummies, scarab swarms, hidden pits, a river of the dead and a pharaoh at the EXIT', 100],
  ['workshop', 'Toy Workshop', 'A maze of toy blocks and presents with marching soldiers, toy trains, mallets and a jack-in-the-box at the EXIT', 100],
].map(([id, name, desc, cost]) => ({ id, en: name, get name() { return label(this.id, this.en); }, de: desc, get desc() { return isEs() ? ES_DESC[this.id] || this.de : this.de; }, cost }));
const THEME = {
  meadow: {
    sky: 0x6cc6ee, hemi: [0xffffff, 0x8fa36a, 0.62], sun: [0xfff3dc, 0.72], grass: [0xa8e35f, 0x9cda55, 0x8bc94a, 0x82c044], dirt: [0x9a6a3e, 0x7d5430],
    road: [0x4b5060, 0x3d414f], rail: [0x9b8b7b, 0x887a6b], sleeper: 0x6d4c41, water: ['#46baf0', '#36a8e4', '#2b93d4'], flowers: [0xff5d7a, 0xffd23f, 0xffffff, 0xb388ff],
    startScene: FarmStart, obstacle: k => k === 3 ? Rock() : Tree(k), car: () => Car({ taxi: rand() < 0.25 }), truck: () => rand() < 0.4 ? SchoolBus() : Truck(), train: () => Train(), floater: LilyPad,
  },
  winter: {
    sky: 0xcfe9f7, hemi: [0xffffff, 0xb8cde0, 0.72], sun: [0xeef6ff, 0.62], grass: [0xf6f9fc, 0xebf2f8, 0xdbe6ef, 0xd2dfea], dirt: [0xc9d8e6, 0xa9bccd],
    road: [0x5a6274, 0x4a5162], rail: [0xd3dde6, 0xc0ccd6], sleeper: 0x5a4a40, water: ['#7fcbe6', '#5fb3d6', '#4a9cc4'], flowers: [0xffffff, 0xd6ecff, 0xff5d7a, 0x3ccf6e], bank: 0xffffff,
    startScene: SnowCity, obstacle: k => k === 3 ? SnowRock() : SnowTree(k), car: () => Car({ snow: true, chains: true, taxi: rand() < 0.25 }), truck: () => rand() < 0.4 ? SchoolBus({ snow: true, chains: true }) : SnowPlow(), train: XmasTrain, floater: IceChunk, particles: 'snow',
    why: { truck: ['SPLAT!', 'Plowed by a snow plow'], drown: ['SPLASH!', 'You fell into the icy water'], swept: ['WHOOSH!', 'The ice chunk carried you away'], train: ['CHOO CHOO!', 'Hit by the Snowflake Express'] },
  },
  desert: {
    sky: 0xf6cf86, hemi: [0xfff3dc, 0xd9a860, 0.7], sun: [0xfff0c8, 0.82], grass: [0xf3d38f, 0xedc77e, 0xdcb26a, 0xd4a95f], dirt: [0xc98f4f, 0xa8743c],
    road: [0x5d524a, 0x4b423b], rail: [0xbfa27c, 0xa88d6a], sleeper: 0x6a4a30, water: ['#46d0c8', '#30b8b8', '#2098a6'], flowers: [0xff6a9a, 0xffd23f, 0xff9f1c, 0xffffff], bank: 0xe6c27c,
    startScene: WesternStart, obstacle: k => k === 3 ? SandRock() : Cactus(k), car: () => Car({ taxi: rand() < 0.25 }), truck: () => rand() < 0.4 ? SchoolBus() : OilTanker(), train: () => Train({ freight: true }), floater: Log, tumble: true,
    why: { truck: ['SPLAT!', 'Flattened by an oil tanker'], swept: ['WHOOSH!', 'The log carried you away'], train: ['CHOO CHOO!', 'Hit by a freight train'] },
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
  obstacle: k => k === 3 ? MossRock() : PalmTree(k), car: Jeep, truck: () => rand() < 0.35 ? SchoolBus() : Truck4x4(), train: JungleTrain, floater: Canoe, particles: 'rain', volcano: true,
  why: { car: ['SPLAT!', 'A jeep got you'], truck: ['SPLAT!', 'Run over by a 4x4 truck'], train: ['CHOO CHOO!', 'Hit by the jungle train'], swept: ['WHOOSH!', 'The canoe carried you away'] },
};
THEME.cannery = {
  sky: 0x4a5160, hemi: [0xf4f6fa, 0x6a707c, 0.7], sun: [0xfff6e6, 0.62], grass: [0xb7bcc5, 0xaeb3bc, 0x7d828c, 0x747983], dirt: [0x6b7079, 0x575b63],
  road: [0x585e6c, 0x4c5260], rail: [0x5a6270, 0x4c5462], sleeper: 0x3a3d44, flowers: [0xe63946, 0x2b8ff0, 0xffc233, 0x3ccf6e],
  obstacle: k => Crate(k), car: () => rand() < 0.55 ? Forklift() : Agv(0), truck: () => Agv(1 + Math.floor(rand() * 2)), train: () => Agv(2), floater: null, claw: true, cannery: true, maze: true,
  why: { eagle: ['GRABBED!', 'Too slow! The grabber drone got you'] },
};
const MAZE_IDS = ['cannery', 'mansion', 'workshop', 'pyramid'], isMaze = id => MAZE_IDS.includes(id);
const CAN_LEN = id => { const q = TEST && /[?&]canrows=(\d+)/.exec(location.search); return q ? +q[1] : clamp((CFG[id + 'Rows'] | 0) || 150, 40, 600); }; // rows from the start to the EXIT // rows from the start to the EXIT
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
THEME.savanna = {
  sky: 0xf3c98a, hemi: [0xfff3dc, 0xb39a5a, 0.68], sun: [0xfff0c8, 0.8], grass: [0xd9c25a, 0xd0b852, 0xb39a40, 0xa8903a], dirt: [0xa0703a, 0x86602f],
  road: [0xb98a52, 0xae8049], rail: [0x9a8060, 0x8a7254], sleeper: 0x5a3a22, water: ['#5aa6b8', '#4a92a4', '#3a7e90'], flowers: [0xc9b04a, 0xe0c860, 0xffffff, 0xd96a2a], bank: 0xb98a52,
  obstacle: k => SavannaThing(k), car: () => { const r = rand(); return r < 0.4 ? OpenSafari() : r < 0.7 ? PopTop() : SafariVan(); }, truck: () => rand() < 0.5 ? OverlandTruck() : Stampede(), train: AfricaTrain, floater: Log,
  noLines: true, tufts: true, riverPairs: true, stones: SteppingStone, waterfall: true, lightning: true, grabber: GrabVulture, startScene: WateringHole,
  why: { train: ['CHOO CHOO!', 'Hit by the passenger train'], swept: ['WHOOSH!', 'The log carried you over the waterfall'], drown: ['SPLASH!', 'You fell into the river'], eagle: ['GOTCHA!', 'Too slow! A vulture grabbed you'] },
};
THEME.venice = {
  sky: 0x9fd0f0, hemi: [0xffffff, 0xc9b8a0, 0.66], sun: [0xfff3dc, 0.74], grass: [0xd9cfbd, 0xd0c6b3, 0xb8ae9a, 0xaea490], dirt: [0x9a8e7a, 0x847a68],
  road: [0x8e8a84, 0x847f79], rail: [0x9aa0a8, 0x8a9098], sleeper: 0x6b7078, water: ['#3aa39a', '#2f8e88', '#257a76'], flowers: [0xd62828, 0xffffff, 0x3ccf6e, 0xf2c230], bank: 0xe8e0d0,
  obstacle: k => VeniceThing(k), car: () => rand() < 0.6 ? Vespa() : Tourists(), truck: () => Tourists({ big: true }), train: VeniceTrain, floater: Gondola,
  noLines: true, bridges: true, monorail: true, grabber: Gull, startScene: SanMarco,
  why: { swept: ['WHOOSH!', 'The gondola carried you away'], drown: ['SPLASH!', 'You fell into the canal'], train: ['WHOOSH!', 'Hit by the high-speed train'], eagle: ['GOTCHA!', 'Too slow! A seagull grabbed you'] },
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
  const snow = kind === 'snow';
  flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: snow ? 0xffffff : 0xcfe6ff, size: snow ? (R1 ? 3 : 5) : 2.5, sizeAttenuation: false, transparent: true, opacity: snow ? 0.95 : 0.75 }));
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
  const d = Math.min(i / 120, 1), p = lanes[i - 1] && lanes[i - 1].type, p2 = lanes[i - 2] && lanes[i - 2].type;
  if (p === 'road' && p2 !== 'road' && rand() < 0.45) return 'road';
  const w = [['grass', (30 - 10 * d) * (W.bridges ? 1.5 : 1)], ['road', (33 + 6 * d) * (W.bridges ? 0.6 : 1)], ['rail', i > 6 ? 12 : 0]];
  if (W.riverPairs && p === 'river' && p2 !== 'river') return 'river'; // Savanna rivers are two rows wide
  if (WID === 'space') w.push(['crater', i > 4 ? 13 : 0], ['rocket', i > 6 ? 11 : 0]); else w.push(['river', i > 4 ? (W.bridges ? 18 : 14) : 0]);
  let s = w.reduce((a, b) => a + b[1], 0) * rand(), t = 'grass';
  for (const [k, v] of w) { if ((s -= v) < 0) { t = k; break; } }
  if ((t === 'river' || t === 'crater' || t === 'rocket') && p === t) t = 'grass';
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
  rnd = MPG ? mulberry(seedOf(MPG.seed, i + 5000)) : Math.random;
  const ex = SPD && SPD.exit;
  const type = i < 0 && W.volcano && i >= -2 ? 'lava' : ex && i === SPD.goal ? 'exit' : ex && i > SPD.goal ? 'backwall' : i < 0 || TUT || (SPD && i >= SPD.goal) ? 'grass' : W.maze ? canType(i) : pickType(i);
  const L = { i, type, top: TOP[type], g: new THREE.Group(), occ: new Set(), coins: new Map(), items: [], on: true };
  L.g.position.y = i * LW;
  const d = Math.min(Math.max(i, 0) / 120, 1), G = W.grass;
  if (type === 'grass' || type === 'crater' || type === 'wall') {
    ground(L, i & 1 ? G[0] : G[1], i & 1 ? G[2] : G[3]);
    let n, allowed = c => true;
    if (i < 0) { n = 6 + Math.floor(rand() * 5); if (W.volcano || W.base) { n = 4; allowed = c => Math.abs(c - MID) > 5; } if (W.startScene) n = i > -3 ? 3 : 0; }
    else if (i === 0) { n = 3; allowed = c => c < 5 || c > 11; }
    else if (i < 3) { n = Math.floor(rand() * 3); allowed = c => c !== MID; }
    else n = mode === 'arcade' ? 1 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * (3 + 2 * d));
    if (TUT && i >= 0) allowed = c => c < MID - 3 || c > MID + 3;
    if (SPD && i >= SPD.goal) { n = i === SPD.goal ? 0 : 3; allowed = c => Math.abs(c - MID) > 4; }
    if (W.maze && i >= 0 && !TUT) {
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
    for (let k = 0, tries = 0; k < n && tries < 60; tries++) {
      const c = Math.floor(rand() * COLS);
      if (blocked(L, c) || !allowed(c)) continue;
      L.occ.add(c); k++;
      const o = W.obstacle(obstacleKind());
      o.position.set(colX(c), 0, L.top * Z); L.g.add(o);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) if (rand() < 0.75) { const t = W.obstacle(rand() < 0.5 ? 1 : 0); t.position.set(s * (HALF_U + 21 + 42 * k) * Z, (rand() - 0.5) * 8, L.top * Z); L.g.add(t); }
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
    L.dir = rand() < 0.5 ? 1 : -1;
    const truck = rand() < 0.3, n = truck ? 2 : 2 + (rand() < 0.4 + 0.3 * d ? 1 : 0);
    L.speed = (truck ? 0.09 : 0.11 + rand() * 0.09) * (1 + 0.7 * d);
    const bossRow = W.maze && SPD && SPD.exit && i >= SPD.goal - 10;
    if (bossRow) L.speed = 0.13 + rand() * 0.06;
    if (W.walkCap && truck) L.speed = Math.min(L.speed, W.walkCap); // walkers never sprint
    const proto = bossRow ? (W.roller || RollingCan) : truck ? W.truck : W.car, items = [];
    for (let k = 0; k < n; k++) { const v = proto(L); if (L.dir < 0) v.rotation.z = PI; items.push(v); L.g.add(v); }
    L.wrap = (HALF_U + 160) * Z + items[0].userData.len / 2;
    const span = 2 * L.wrap / n, off = rand() * span;
    items.forEach((v, k) => { v.position.set(-L.wrap + off + k * span + (rand() - 0.5) * span * 0.35, 0, L.top * Z); if (MPG) v.position.x = wrapX(v.position.x + L.dir * L.speed * gt, L.wrap); });
    L.items = items; L.kind = truck ? 'truck' : 'car';
    addCoin(L);
  } else if (type === 'rail') {
    ground(L, W.rail[0], W.rail[1]);
    L.lightMat = new THREE.MeshLambertMaterial({ color: 0x5a1010, emissive: 0x000000 });
    if (WID === 'space') { // shuttle runway
      for (let x = -740; x <= 740; x += 46) box(L.g, 18, 2, 0.5, 0xffffff, x, 0, L.top + 0.25, { ns: 1, m: { emissive: 0x666666 } });
      for (const y of [-1, 1]) for (let x = -760; x <= 760; x += 64) box(L.g, 3, 3, 1.2, 0x5ad7ff, x, y * 18, L.top + 0.6, { ns: 1, m: { emissive: 0x1a7aa8 } });
    } else if (W.monorail) { // one sleek concrete beam on pillars
      box(L.g, HALF_U * 2 + 1640, 12, 8, 0xd9dde2, 0, 0, L.top + 4); box(L.g, HALF_U * 2 + 1640, 12.4, 1.4, 0x8a9098, 0, 0, L.top + 1, { ns: 1 }); L.stand = 8;
    } else {
      for (let x = -620; x <= 620; x += 26) box(L.g, 5, 34, 1.2, W.sleeper, x, 0, L.top + 0.6, { ns: 1, rs: 1 });
      for (const y of [-9, 9]) box(L.g, HALF_U * 2 + 1640, 2, 2, 0xb8c4cc, 0, y, L.top + 2, { rs: 1 }); L.stand = 2;
    }
    for (const c of [2, 8, 14]) {
      box(L.g, 2, 2, 22, 0x6b7a88, colX(c) / Z, 19, L.top + 11);
      box(L.g, 6, 4, 7, 0x2f3740, colX(c) / Z, 19, L.top + 24);
      box(L.g, 3.4, 1, 3.4, 0, colX(c) / Z, 16.7, L.top + 24, { mat: L.lightMat, ns: 1 });
    }
    L.dir = rand() < 0.5 ? 1 : -1;
    L.train = W.train(); L.train.visible = false; if (L.dir < 0) L.train.rotation.z = PI;
    L.train.position.z = L.top * Z; L.g.add(L.train);
    L.rng = MPG ? mulberry(seedOf(MPG.seed, i, 7)) : Math.random;
    L.next = (MPG ? 0 : gt) + 1500 + L.rng() * 5000; L.warn = false; L.active = false;
    if (MPG) while (trainEnd(L) < gt) L.next = trainEnd(L) + 2500 + L.rng() * 5500;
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
    L.dir = rand() < 0.5 ? 1 : -1; L.speed = (0.035 + rand() * 0.03) * (1 + 0.3 * d);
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
    L.pads = []; L.kill = W.trapKind || 'trap';
    for (let c = 0; c < COLS; c++) {
      if (rand() > (W.trapChance || 0.45)) continue;
      const u = (W.trap || TrapUnit)(); u.position.set(colX(c), 0, L.top * Z); L.g.add(u);
      const prng = MPG ? mulberry(seedOf(MPG.seed, i, c, 13)) : Math.random;
      L.pads.push({ c, u, rng: prng, t: 500 + prng() * 4500, bt: 0 });
    }
    addCoin(L);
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
    L.dir = rand() < 0.5 ? 1 : -1;
    L.speed = (0.05 + rand() * 0.045) * (1 + 0.4 * d);
    const prevR = lanes[i - 1] && lanes[i - 1].type === 'river' ? lanes[i - 1] : null;
    if (W.riverPairs && prevR) L.dir = prevR.dir; // both rows of a wide river flow the same way
    L.flow = L.speed;
    if (W.stones && rand() < 0.55) { // stepping stones that stay put
      L.still = true; L.speed = 0; L.wrap = (HALF_U + 90) * Z;
      let cols = []; for (let c = 1; c < COLS - 1; c++) if (rand() < 0.3) cols.push(c);
      if (prevR && prevR.still) { const keep = prevR.stoneCols.filter(() => rand() < 0.6); while (keep.length < 2) keep.push(prevR.stoneCols[Math.floor(rand() * prevR.stoneCols.length)]); cols = [...new Set(cols.concat(keep))]; } // always at least 2 stones lined up with the row before
      if (cols.length < 3) cols = [...new Set(cols.concat([3, 8, 13]))];
      L.stoneCols = cols;
      for (const c of cols) { const p = W.stones(); p.position.set(colX(c), 0, L.top * Z); L.g.add(p); L.items.push(p); }
    } else {
    const n = 3 + (rand() < 0.5 ? 1 : 0);
    L.wrap = (HALF_U + 90) * Z;
    const span = 2 * L.wrap / n, off = rand() * span;
    for (let k = 0; k < n; k++) { const p = W.floater(); p.position.set(-L.wrap + off + k * span + (rand() - 0.5) * span * 0.3, 0, L.top * Z); if (MPG) p.position.x = wrapX(p.position.x + L.dir * L.speed * gt, L.wrap); L.g.add(p); L.items.push(p); }
    }
    if (W.bridges && rand() < 0.7) { // stone footbridges: walk across like the street
      L.bridges = new Set(); const nb = 1 + (rand() < 0.35 ? 1 : 0);
      for (let k = 0; k < nb; k++) { const c = 2 + Math.floor(rand() * (COLS - 4)); if ([...L.bridges].some(x => Math.abs(x - c) < 3)) continue; L.bridges.add(c); const b = Bridge(); b.position.set(colX(c), 0, L.top * Z); L.g.add(b); }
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
  for (const c of L.g.children) if (c.isGroup) fixZ(c);
  scene.add(L.g); rnd = Math.random;
  return L;
}
function trainEnd(L) { const tr = L.train.userData; return L.next + WARN_MS + (2 * (HALF_U + 430) * Z + tr.front - tr.back) / tr.speed; }
function dropLane(L) {
  if (!L.on) return;
  L.on = false; scene.remove(L.g);
  if (L.tex) { L.tex.dispose(); L.waterMat.dispose(); L.water.geometry.dispose(); }
  if (L.lightMat) L.lightMat.dispose();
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
  for (const sl of SLIME) { scene.remove(sl.m); sl.m.material.dispose(); } SLIME.length = 0;
  for (const L of lanes.concat(deco)) dropLane(L);
  lanes = []; deco = []; maxLane = 0; gt = 0;
  for (let i = -1; i >= -16; i--) deco.push(makeLane(i));
  if (VOL.v) { scene.remove(VOL.v); VOL.v = null; }
  if (W.startScene) { VOL.v = W.startScene(); fixZ(VOL.v); VOL.v.traverse(m => { if (m.isMesh) m.castShadow = false; }); const SP = { workshop: [2.6, -6.4], mansion: [0, -4.6], savanna: [0.6, -6.2], venice: [-0.6, -7.2], pyramid: [2.4, -5.5], meadow: [2.4, -5.5], desert: [3.1, -5.5], winter: [2.4, -6.2] }[WID] || [0, -6]; VOL.v.position.set(SP[0] * LW, SP[1] * LW, TOP.grass * Z); scene.add(VOL.v); }
  if (W.base) { VOL.v = SpaceStation(); VOL.v.traverse(m => { if (m.isMesh) m.castShadow = false; }); VOL.v.scale.setScalar(1.3); VOL.v.position.set(2.5 * LW, -6.2 * LW, TOP.grass * Z); scene.add(VOL.v); }
  if (W.volcano) { VOL.v = Volcano(); VOL.v.traverse(m => { if (m.isMesh) m.castShadow = false; }); VOL.v.scale.setScalar(1.5); VOL.v.position.set(2.5 * LW, -6.2 * LW, TOP.grass * Z); scene.add(VOL.v); VOL.next = gt + 2500; }
  resetFire();
  if (BOSS) { scene.remove(BOSS.m); for (const sh of BOSS.shots) { scene.remove(sh.m); if (sh.mk) scene.remove(sh.mk); } BOSS = null; }
  if (SPD && SPD.exit) { BOSS = { m: (W.boss || CanCannon)(), next: 0, shots: [] }; BOSS.m.position.set(0, (SPD.goal + 2.2) * LW, TOP.backwall * Z); BOSS.m.scale.setScalar(1.35); scene.add(BOSS.m); }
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
  nutcracker: 'march', robot: 'hobble', car: 'roll', snail: 'crawl', turtle: 'plod',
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
function updateSlime(dt) {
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
  } else {
    const s = dir === 'left' ? -1 : 1;
    if (onRiver) { tx = P.x + s * LW; if (Math.abs(tx) > HALF - LW * 0.3) { bump(dir); return; } }
    else { tcol = P.col + s; if (tcol < 0 || tcol >= COLS || cur.occ.has(tcol)) { bump(dir); return; } tx = colX(tcol); }
  }
  P.faceT = FACE[dir];
  const toBr = lanes[tl].bridges && lanes[tl].bridges.has(colOf(tx)) && Math.abs(tx - colX(colOf(tx))) < LW * 0.4;
  P.hop = { t0: gt, fx: P.x, fy: P.y, fz: P.z, tx, ty: tl * LW, tz: (lanes[tl].top + (toBr ? BR_TOP : lanes[tl].stand || 0)) * Z, fl: P.lane, tl, tcol, dir, style: moveStyle() };
  if (P.hop.style === 'crawl') slime(P.x, P.y, tx, tl * LW, Math.min(P.z, P.hop.tz));
  P.pad = null;
  if (dir === 'up') { maxLane = Math.max(maxLane, tl); ensureLanes(); }
  if (MPG) mpSend({ l: tl, x: Math.round(tx), d: dir });
  sfx('hop'); vib(6);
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
    for (const p of L.items) { const dd = Math.abs(p.position.x - P.x); if (dd < bd) { bd = dd; best = p; } }
    if (!best || bd > 17 * Z + 12) { die('drown'); return; }
    P.pad = best; P.padOff = clamp(P.x - best.position.x, -7 * Z, 7 * Z); sfx('pad');
  } else { P.col = h.tcol; if (L.holes && L.holes.has(P.col)) { die('crater'); if (state !== 'play') return; } }
  if (SPD && !SPD.done && P.lane >= SPD.goal) { score = Math.max(score, P.lane); $('score').textContent = score; speedFinish(); return; }
  if (h.dir === 'up' || h.dir === 'down' || W.maze) { laneEnter = gt; setDanger(false); warnShown = false; } // in the Cannery maze, sideways moves count as moving too
  if (MPG) mpSend({ l: P.lane, x: Math.round(P.x), sc: Math.max(score, P.lane) });
  if (P.lane > score) {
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
  car: ['SPLAT!', 'A car got you'], truck: ['SPLAT!', 'Flattened by a truck'], train: ['CHOO CHOO!', 'Hit by a train'],
  drown: ['SPLASH!', 'You fell in the river'], swept: ['WHOOSH!', 'The lily pad carried you away'], eagle: ['SNATCHED!', 'Too slow! The eagle got you'],
  crater: ['THUD!', 'You fell into a crater'], rocket: ['BLAST OFF!', 'A rocket launched right under you'], beaten: ['BEATEN!', 'Your friend crossed the finish first'], bus: ['SPLAT!', 'The wheels on the bus ran over you'],
  safari: ['SPLAT!', 'Run over by a safari truck'], overland: ['SPLAT!', 'Run over by an overland truck'], stampede: ['STAMPEDE!', 'Trampled by stampeding elephants'], fire: ['FWOOSH!', 'Caught in a wildfire'],
  vespa: ['BEEP BEEP!', 'A Vespa ran into you'], tourists: ['STOMP!', 'Trampled by Tourists'], boulder: ['CRUNCH!', 'Flattened by a rolling boulder'], mummywalk: ['GRRR!', 'Caught by a walking mummy'], void: ['AAAAH!', 'You fell into a hidden pit'], swarm: ['CRUNCH!', 'Overrun by scarab beetles'], scarab: ['CRUNCH!', 'A flying scarab hit you'],
  ghost: ['BOO!', 'A ghost spooked you'], teacart: ['CRASH!', 'The runaway tea cart got you'], rug: ['WHOOSH!', 'A flying rug knocked you over'], axe: ['CHOP!', 'A suit of armor got you'], trap: ['AAAH!', 'You fell through a trapdoor'], note: ['BWAAA!', 'Hit by a musical note'], pumpkin: ['SPLAT!', 'Squashed by a rolling pumpkin'], batbite: ['EEK!', 'A bat from the organ flew into you'],
  soldier: ['MARCH!', 'Trampled by toy soldiers'], elf: ['OOPS!', 'Bumped by a busy elf'], sleigh: ['HO HO HO!', "Run over by Santa's sleigh"], rccar: ['ZOOM!', 'An RC car ran into you'], toytruck: ['BEEP!', 'A toy truck ran you over'], hammer: ['BONK!', 'Bonked by a toy mallet'], ball: ['BOING!', 'Bopped by a bouncy ball'],
  forklift: ['SPLAT!', 'A forklift got you'], agv: ['BONK!', 'A robot cart ran into you'], stamp: ['STAMPED!', 'Flattened by a stamping press'], belt: ['WHOOSH!', 'The conveyor belt carried you away'], canned: ['CLONK!', 'Hit by a flying can'],
};
const WHY_ES = {
  car: ['¡PLAF!', 'Te atropelló un coche'], truck: ['¡PLAF!', 'Te aplastó un camión'], train: ['¡CHUU CHUU!', 'Te arrolló un tren'],
  drown: ['¡SPLASH!', 'Te caíste al río'], swept: ['¡FIUU!', 'El nenúfar te llevó lejos'], eagle: ['¡ATRAPADO!', '¡Muy lento! El águila te atrapó'],
  crater: ['¡PUM!', 'Te caíste en un cráter'], rocket: ['¡DESPEGUE!', 'Un cohete despegó justo debajo de ti'], beaten: ['¡TE GANARON!', 'Tu amigo cruzó la meta primero'], bus: ['¡PLAF!', 'Las ruedas del autobús te pasaron por encima'],
  safari: ['¡PLAF!', 'Te atropelló un camión de safari'], overland: ['¡PLAF!', 'Te atropelló un camión de expedición'], stampede: ['¡ESTAMPIDA!', 'Te pisoteó una estampida de elefantes'], fire: ['¡FUUSH!', 'Te atrapó un incendio'],
  vespa: ['¡BIP BIP!', 'Una Vespa chocó contigo'], tourists: ['¡PISOTÓN!', 'Te pisotearon los turistas'], boulder: ['¡CRAC!', 'Te aplastó una roca rodante'], mummywalk: ['¡GRRR!', 'Te atrapó una momia'], void: ['¡AAAAH!', 'Caíste en un pozo escondido'], swarm: ['¡CRAC!', 'Te arrollaron los escarabajos'], scarab: ['¡CRAC!', 'Te golpeó un escarabajo volador'],
  ghost: ['¡BU!', 'Un fantasma te asustó'], teacart: ['¡CRASH!', 'El carrito de té desbocado te atropelló'], rug: ['¡FIUU!', 'Una alfombra voladora te derribó'], axe: ['¡ZAS!', 'Una armadura te alcanzó'], trap: ['¡AAAH!', 'Caíste por una trampilla'], note: ['¡BWAAA!', 'Te golpeó una nota musical'], pumpkin: ['¡PLAF!', 'Te aplastó una calabaza rodante'], batbite: ['¡IIH!', 'Un murciélago del órgano chocó contigo'],
  soldier: ['¡MARCHEN!', 'Te pisotearon los soldaditos'], elf: ['¡UY!', 'Un elfo apurado chocó contigo'], sleigh: ['¡JO JO JO!', 'Te atropelló el trineo de Santa'], rccar: ['¡ZUM!', 'Un carrito a control remoto chocó contigo'], toytruck: ['¡BIP!', 'Un camión de juguete te atropelló'], hammer: ['¡BONK!', 'Te golpeó un mazo de juguete'], ball: ['¡BOING!', 'Te golpeó una pelota saltarina'],
  forklift: ['¡PLAF!', 'Te atropelló un montacargas'], agv: ['¡BONK!', 'Un carrito robot chocó contigo'], stamp: ['¡PRENSADO!', 'Te aplastó una prensa'], belt: ['¡FIUU!', 'La banda transportadora te llevó lejos'], canned: ['¡CLONK!', 'Te golpeó una lata voladora'],
};
const WORLD_WHY_ES = {
  winter: { truck: ['¡PLAF!', 'Te arrolló una quitanieves'], drown: ['¡SPLASH!', 'Te caíste al agua helada'], swept: ['¡FIUU!', 'El bloque de hielo te llevó lejos'], train: ['¡CHUU CHUU!', 'Te arrolló el Expreso Copo de Nieve'] },
  desert: { truck: ['¡PLAF!', 'Te aplastó un camión cisterna'], swept: ['¡FIUU!', 'El tronco te llevó lejos'], train: ['¡CHUU CHUU!', 'Te arrolló un tren de carga'] },
  cannery: { eagle: ['¡ATRAPADO!', '¡Muy lento! El dron con garra te atrapó'] },
  savanna: { train: ['¡CHUU CHUU!', 'Te arrolló el tren de pasajeros'], swept: ['¡FIUU!', 'El tronco te llevó a la cascada'], drown: ['¡SPLASH!', 'Caíste al río'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un buitre te atrapó'] },
  venice: { swept: ['¡FIUU!', 'La góndola te llevó lejos'], drown: ['¡SPLASH!', 'Caíste al canal'], train: ['¡FIUU!', 'Te arrolló el tren de alta velocidad'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Una gaviota te atrapó'] },
  pyramid: { swept: ['¡FIUU!', 'El río de los muertos te llevó'], drown: ['¡SPLASH!', 'Caíste al río de los muertos'], eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un halcón te atrapó'] },
  mansion: { eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un murciélago gigante te atrapó'] },
  workshop: { eagle: ['¡TE ATRAPÉ!', '¡Muy lento! Un helicóptero de juguete te atrapó'], train: ['¡CHUU CHUU!', 'Te arrolló un tren de juguete'] },
  rainforest: { car: ['¡PLAF!', 'Te atropelló un jeep'], truck: ['¡PLAF!', 'Te aplastó una camioneta 4x4'], train: ['¡CHUU CHUU!', 'Te arrolló el tren de la selva'], swept: ['¡FIUU!', 'La canoa te llevó lejos'] },
  space: { car: ['¡PLAF!', 'Te atropelló un buggy lunar'], truck: ['¡PLAF!', 'Te aplastó un rover lunar'], train: ['¡ZUUM!', 'Te golpeó un transbordador espacial'], eagle: ['¡ABDUCIDO!', '¡Muy lento! Un OVNI te llevó'] },
};
const SPLAT_KINDS = new Set(['safari', 'overland', 'stampede', 'vespa', 'tourists', 'boulder', 'mummywalk', 'scarab', 'swarm', 'fire', 'car', 'truck', 'bus', 'forklift', 'agv', 'canned', 'ghost', 'teacart', 'rug', 'axe', 'note', 'batbite', 'pumpkin', 'soldier', 'elf', 'rccar', 'toytruck', 'hammer', 'ball']);
const why = k => isEs() ? ((WORLD_WHY_ES[WID] && WORLD_WHY_ES[WID][k]) || WHY_ES[k] || WHY_ES.car) : ((W.why && W.why[k]) || WHY[k] || WHY.car);
function die(kind, o = {}) {
  if (state !== 'play') return;
  if ((TUT || (TEST && save.god)) && kind !== 'timeout' && kind !== 'beaten') { if (kind === 'eagle') laneEnter = gt; return; } // test mode: can't get hit
  state = 'dying'; death = Object.assign({ kind, t: 0 }, o);
  if (MPG) mpSend({ st: 'out', sc: score, k: kind });
  P.hop = null; queued = null; setDanger(false); $('trainBanner').classList.remove('on');
  stopMusic(); persist();
  const col = skinById(save.skin).col;
  if (SPLAT_KINDS.has(kind) || kind === 'train' || kind === 'sleigh' || kind === 'stamp') {
    sfx('splat'); vib([40, 30, 100]);
    for (let i = 0; i < 16; i++) particle(P.x, P.y, P.z + 20, i % 3 ? col : 0xff5d7a, 0.35, 0.5, 900, 0.7);
    if (kind === 'train' || kind === 'sleigh') { death.vx = o.dir * 1.2; death.vz = 0.9; sfx('horn'); }
  } else if (kind === 'void') {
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
  } else if (d.kind === 'train' || d.kind === 'sleigh') {
    P.x += d.vx * dt; P.z += d.vz * dt; d.vz -= 0.0018 * dt; P.mesh.rotation.x += 0.02 * dt; P.mesh.rotation.y += 0.013 * dt;
  } else if (d.kind === 'void') { // drops straight down the pit, fast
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
function particle(x, y, z, color, spd, up, life, size) {
  const m = new THREE.Mesh(PGEO, mat(color)); m.position.set(x, y, z); m.scale.setScalar(size * (0.6 + rand() * 0.6));
  scene.add(m); FX.push({ m, vx: (rand() - 0.5) * spd, vy: (rand() - 0.5) * spd, vz: up * (0.4 + rand() * 0.6), g: 0.0018, t: 0, life: life * (0.7 + rand() * 0.6) });
}
function updateFx(dt) {
  updateSlime(dt);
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
  u.lm.emissive.setHex(warn ? (Math.floor(k / 120) % 2 ? 0xffa21f : 0x552200) : open < 1 ? 0xff2020 : 0x000000);
  if (warn && state === 'play' && Math.abs(L.i - P.lane) <= 1 && gt - pd.bt > 330) { pd.bt = gt; sfx('beep'); }
  if (k >= PRESS.warn + PRESS.slam - 40 && k < PRESS.warn + PRESS.slam && !pd.thud) { pd.thud = 1; if (Math.abs(L.i - P.lane) <= 3 && state === 'play') { sfx(u.snd || 'bump'); if (Math.abs(L.i - P.lane) <= 1) camShake = Math.max(camShake, 0.5); } }
  if (k < PRESS.warn) pd.thud = 0;
  pd.deadly = k >= PRESS.warn && open < 0.5; // deadly whenever it is (mostly) shut / open
}
function updateBoss(dt) { // the can cannon at the EXIT aims at you and fires
  if (!BOSS) return;
  const b = BOSS.m, ud = b.userData, active = state === 'play' && SPD && P.lane >= SPD.goal - 12;
  for (const g of ud.gears || []) g.rotation.y += dt * 0.004;
  if (ud.anim) ud.anim(gt, active);
  const bx = b.position.x, by = b.position.y - 22 * Z;
  if (active && gt > BOSS.next) {
    BOSS.next = gt + 650 + Math.random() * 450;
    const mk = new THREE.Mesh(new THREE.RingGeometry(9 * Z, 13 * Z, 20), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.8, depthWrite: false }));
    mk.position.set(P.x, P.y, P.z + 0.6 * Z); scene.add(mk);
    BOSS.shots.push({ ph: 'aim', t: gt, tx: P.x, ty: P.y, mk });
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
        const dx = sh.tx - bx, dy = sh.ty - by, l = Math.hypot(dx, dy) || 1, a0 = Math.atan2(dy, dx);
        const fan = Math.random() < 0.35 ? [-0.13, 0, 0.13] : [0];
        sh.vx = Math.cos(a0 + fan[0]) * 0.4; sh.vy = Math.sin(a0 + fan[0]) * 0.4; sh.d = 0;
        const shot = () => W.shot ? W.shot() : canMesh(5, 10, CAN_COLS[Math.floor(Math.random() * 6)]);
        sh.m = shot(); sh.m.position.set(bx, by, (TOP.grass + 26) * Z); scene.add(sh.m);
        for (const f of fan.slice(1)) { const m = shot(); m.position.set(bx, by, (TOP.grass + 26) * Z); scene.add(m); BOSS.shots.push({ ph: 'fly', vx: Math.cos(a0 + f) * 0.4, vy: Math.sin(a0 + f) * 0.4, d: 0, m }); }
        sfx('zoom'); ud.tur.position.y = -6 * Z;
      }
    } else {
      sh.m.position.x += sh.vx * dt; sh.m.position.y += sh.vy * dt; sh.d += 0.4 * dt;
      sh.m.position.z = Math.max((TOP.grass + 8) * Z, (TOP.grass + 26) * Z - sh.d * 0.12) + (sh.m.userData.bounce ? Math.abs(Math.sin(sh.d / (1.1 * LW) * PI)) * 22 * Z : 0);
      if (sh.m.userData.flap) { const f = Math.sin(gt * 0.03) * 0.8; sh.m.userData.flap[0].rotation.x = f; sh.m.userData.flap[1].rotation.x = -f; sh.m.rotation.z = Math.atan2(sh.vy, sh.vx); }
      else if (sh.m.userData.bounce) { const sq = 1 - 0.25 * Math.max(0, 1 - Math.abs(Math.sin(sh.d / (1.1 * LW) * PI)) * 6); sh.m.scale.set(1 / sq, 1 / sq, sq); } else { sh.m.rotation.x += dt * 0.02; sh.m.rotation.y += dt * 0.013; }
      if (state === 'play' && Math.abs(sh.m.position.x - P.x) < 13 * Z && Math.abs(sh.m.position.y - P.y) < 15 * Z && P.z < sh.m.position.z + 20 * Z && sh.m.position.z < P.z + 26 * Z) { die(W.shotKind || 'canned'); }
      if (sh.d > 18 * LW) { scene.remove(sh.m); BOSS.shots.splice(i, 1); }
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
  updateParticles(dt); updateBoss(dt); updateFire(dt);
  for (const L of lanes) {
    if (!L.on) continue;
    if (L.type === 'road') {
      for (const v of L.items) { v.position.x += L.dir * L.speed * dt; if (v.userData.roll) v.userData.roll.rotation.y += L.speed * dt / (10 * Z); if (v.userData.bob) v.position.z = L.top * Z + (v.userData.bob + Math.sin(gt * 0.004 + v.id) * 2.5) * Z; if (v.userData.keys) for (const k of v.userData.keys) k.rotation.x += dt * 0.008; if (v.userData.sway) v.userData.sway.forEach((p, k) => { p.rotation.x = Math.sin(gt * 0.012 + k * 1.3) * 0.1; }); if (v.userData.scuttle) v.userData.scuttle.forEach((b, k) => { b.rotation.z = Math.sin(gt * 0.03 + k) * 0.25; b.position.z = (1 + Math.abs(Math.sin(gt * 0.04 + k)) * 0.8) * Z; }); if (L.dir > 0 && v.position.x > L.wrap) v.position.x -= 2 * L.wrap; else if (L.dir < 0 && v.position.x < -L.wrap) v.position.x += 2 * L.wrap; }
    } else if (L.type === 'river') {
      if (L.fallX !== undefined && Math.random() < 0.12) particle(L.fallX, L.i * LW + (Math.random() - 0.5) * LW, (L.top - 10) * Z, 0xffffff, 0.05, 0.12, 700, 1.4);
      if (!L.still) for (const p of L.items) {
        p.position.x += L.dir * L.speed * dt;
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
    } else if (L.type === 'rail') {
      const near = Math.abs(L.i - P.lane) <= 3 && state === 'play';
      if (!L.warn && !L.active && gt > L.next) { L.warn = true; L.warnT = MPG ? L.next : gt; L.bellT = 0; }
      if (L.warn) {
        const on = Math.floor((gt - L.warnT) / 180) % 2 === 0;
        L.lightMat.emissive.setHex(on ? 0xff2020 : 0x220000);
        if (near && gt - L.bellT > 360) { L.bellT = gt; sfx(WID === 'space' ? 'beep' : 'bell'); }
        if (state === 'play' && (L.i === P.lane || L.i === P.lane + 1 || (P.hop && L.i === P.hop.tl))) banner = t(WID === 'space' ? 'shuttleComing' : 'trainComing');
        if (gt - L.warnT > WARN_MS) {
          L.warn = false; L.active = true; L.train.visible = true;
          const edge = (HALF_U + 430) * Z;
          L.train.position.x = (L.dir > 0 ? -edge - L.train.userData.front : edge + L.train.userData.front) + (MPG ? L.dir * L.train.userData.speed * (gt - L.warnT - WARN_MS) : 0);
          if (near) { sfx(WID === 'space' ? 'zoom' : 'horn'); vib(30); }
        }
      }
      if (L.active) {
        const edge = (HALF_U + 430) * Z, t = L.train;
        t.position.x += L.dir * t.userData.speed * dt;
        if (t.userData.smoke && Math.random() < 0.3 && Math.abs(t.position.x) < (HALF_U + 300) * Z) particle(t.position.x + L.dir * t.userData.smoke * Z, L.i * LW, (L.top + 42) * Z, Math.random() < 0.5 ? 0xf2f5f8 : 0xc9d1da, 0.06, 0.22, 1300, 1.8);
        L.lightMat.emissive.setHex(Math.floor(gt / 180) % 2 ? 0xff2020 : 0x220000);
        if ((L.dir > 0 && t.position.x + t.userData.back > edge) || (L.dir < 0 && t.position.x - t.userData.back < -edge)) {
          L.active = false; t.visible = false; L.next = (MPG ? trainEnd(L) : gt) + 2500 + L.rng() * 5500; L.lightMat.emissive.setHex(0);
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
      if (L.type === 'rail' && L.active) {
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
  if (state !== 'dying' || (death.kind !== 'train' && death.kind !== 'finish')) P.mesh.rotation.z = P.face;
  if (state !== 'paused') animExtras(ud, gt);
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
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); c.rotation.copy(camera.rotation);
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
  const c = new THREE.OrthographicCamera(-44, 44, 44, -44, 0.1, 5000); c.rotation.copy(camera.rotation);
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
      if (s.secret && !own) return `<div class="char locked">${pic(s.id)}<b>???</b><span class="secret">${t('secret')}</span></div>`;
      return `<div class="char ${sel ? 'sel' : ''} ${own ? '' : 'locked'}">${pic(s.id)}<b>${s.name}</b><button class="btn sm ${sel ? 'gray' : own ? 'green' : 'orange'}" data-id="${s.id}" ${(!own && save.coins < s.cost) || sel ? 'disabled' : ''}>${sel ? t('selected') : own ? t('select') : coinLbl(s.cost)}</button></div>`;
    }).join('');
  } else {
    const look = 'look:' + save.skin + JSON.stringify(save.gear);
    makeThumbs([[look, () => buildCharacter(save.skin)]].concat(GEAR.map(gr => ['g:' + save.skin + ':' + gr.id, () => buildCharacter(save.skin, [gr.id]), gr.slot === 'back' ? 0.6 : undefined])));
    $('gearPrev').hidden = false; $('gearPrevImg').src = THUMBS[look] || NO_PIC; $('gearPrevImg').dataset.k = look;
    $('gearPrevTxt').textContent = t('wears', skinById(save.skin).name);
    $('charGrid').innerHTML = GEAR.map(gr => {
      const own = save.gearOwned.includes(gr.id), on = save.gear[gr.slot] === gr.id;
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
  $('worldGrid').innerHTML = WORLDS.map(w => {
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
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); c.rotation.copy(camera.rotation);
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
  const mazes = MAZE_IDS.map(id => WORLDS.find(w => w.id === id).name).join(', ');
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
    R.mesh = buildCharacter(R.info.skin, R.info.gear || []); scene.add(R.mesh);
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
    animExtras(ud, gt);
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
  window.__hop = { lanes: () => lanes.slice(0, 30).map(L => [L.type, ...(L.type === 'road' || L.type === 'river' ? L.items.map(v => Math.round(v.position.x)) : []), L.train ? (L.active ? Math.round(L.train.position.x) : L.warn ? 'w' : '-') : '', ...(L.pads ? L.pads.map(p => (p.phase || 'p')[0]) : [])]), gt: () => gt, state: () => state, rv: () => [...RIV.values()].map(R => ({ nick: R.nick, lane: R.lane, x: Math.round(R.x), st: R.st, sc: R.sc })), stand: () => standings().map(e => [e.nick, e.place, e.sc, e.st]), paid: () => MPG && MPG.paid, me: () => ({ lane: P.lane, x: Math.round(P.x), score }), out: () => MPG && MPG.result, move: d => tryMove(d), shadowBox: () => { const c = sun.shadow.camera; return [c.left, c.right, c.bottom, c.top].map(Math.round); }, camlog: () => new Promise(res => { const out = []; const f = () => { out.push([Math.round(performance.now()), +camT.y.toFixed(1), +P.y.toFixed(1), +camera.position.y.toFixed(1), Math.round(gt)]); if (out.length < 40) requestAnimationFrame(f); else res(out); }; tryMove('up'); requestAnimationFrame(f); }), showcase3: () => { const g = new THREE.Group(); const a = PressUnit(), b = PressUnit(), c = HammerUnit(), d = HammerUnit(); a.userData.pose(1); b.userData.pose(0); c.userData.pose(1); d.userData.pose(0); a.position.set(colX(MID - 3), 3 * LW, TOP.grass * Z); b.position.set(colX(MID + 2), 3 * LW, TOP.grass * Z); c.position.set(colX(MID - 3), 5 * LW, TOP.grass * Z); d.position.set(colX(MID + 2), 5 * LW, TOP.grass * Z); g.add(a, b, c, d); scene.add(g); camT.y = 3.5 * LW; return 1; }, hang: () => { const b = new THREE.Box3().setFromObject(eagle); return { hang: grabHang(), ez: eagle.position.z, min: b.min.z, max: b.max.z, sx: eagle.scale.x, kids: eagle.children.length }; }, grab: () => { save.god = false; die('eagle'); return 1; }, zdebug: () => { for (let r = 0; r < 40; r++) { const m = THEME.mansion.wall(); fixZ(m); m.updateMatrixWorld(true); const it = []; m.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); it.push([o.material.color.getHexString(), o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)]); } }); const n = fixZPass(m); if (n) return { n, parts: it.map(([c, b]) => c + ' ' + ['x','y','z'].map(a => b.min[a].toFixed(1) + '..' + b.max[a].toFixed(1)).join(' ')) }; } return 'clean'; }, zcheck: () => { const out = {}; for (const [id, T] of Object.entries(THEME)) for (const k of ['car', 'truck', 'train', 'floater', 'roller', 'wall']) { const f = T[k]; if (typeof f !== 'function') continue; let first = 0, again = 0; for (let r = 0; r < 12; r++) { const m = f(); if (!m || !m.isObject3D) continue; first += fixZ(m); again += fixZ(m); } out[id + '.' + k] = first + ' -> ' + again; } return out; }, showcase2: () => { const g = new THREE.Group(); const a = SleighTrain(), b = Elf({ row: true }), c = MansionWall(), d = MansionWall(), e = MansionWall(); a.position.set(-40 * Z, 3 * LW, TOP.road * Z); b.position.set(-60 * Z, 4.5 * LW, TOP.road * Z); [c, d, e].forEach((w, i) => w.position.set(colX(MID + 2 + i), 6 * LW, TOP.grass * Z)); g.add(a, b, c, d, e); scene.add(g); camT.y = 4.5 * LW; return 1; },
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
    venLook: () => { for (const L of lanes) if (L.type === 'river' && L.bridges && L.i > 1) { const c = [...L.bridges][0]; const gz = L.items[0]; if (gz) { gz.position.x = colX(c) + 10 * Z; gz.userData.duck.scale.z = 0.34; L.speed = 0.0001; } camT.y = (L.i - 1) * LW; P.lane = L.i - 1; P.y = P.lane * LW; P.x = colX(c) + LW; P.z = lanes[P.lane].top * Z; return L.i; } return 0; },
    stats: () => { const c = {}; for (const L of lanes) c[L.type] = (c[L.type] || 0) + 1; return c; }, showcase: () => { const g = new THREE.Group(); const a = SchoolBus(), b = SchoolBus({ snow: true, chains: true }), c = XmasTrain(); a.position.set(-60 * Z, 3 * LW, TOP.road * Z); b.position.set(60 * Z, 4 * LW, TOP.road * Z); c.position.set(-20 * Z, 6 * LW, TOP.rail * Z); g.add(a, b, c); scene.add(g); camT.y = 4.5 * LW; return 1; }, kill: () => die('timeout') };
  const b = document.createElement('div'); b.id = 'testBadge'; b.textContent = t('testMode'); document.body.appendChild(b);
}
applyLang(); applyWorld(); refreshTitle(); resetGame(); resize();
requestAnimationFrame(loop);
if (R1 || !TOUCH) setTimeout(() => $('classicBtn').focus({ preventScroll: true }), 300);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
