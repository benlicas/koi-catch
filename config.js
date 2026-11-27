// ============================================================
// Koi Catch — tuning + asset config. Tweak numbers here.
// Any image or sound file that's missing just falls back to a
// placeholder drawing / beep, so you can add assets one at a time.
// ============================================================
const CONFIG = {
  width: 450,          // logical game size (portrait)
  height: 800,
  groundHeight: 78,    // ground line = where the patio starts in the background
  fenceY: 132,         // top of the fence the Dropper peeks over (matches background.jpg)
  fenceHeight: 26,
  lives: 3,
  volume: 0.9,

  // --- Net Guy (player) ---
  netGuy: {
    width: 180,        // drawn size in game pixels (image is scaled to this)
    height: 270,
    follow: 14,        // how snappy he follows your finger (higher = snappier)
    // Catch zone = where the net hoop is, as fractions of the sprite box.
    // If your images put the hoop somewhere else, adjust these.
    netBox: { x: 0.29, y: 0.0, w: 0.42, h: 0.10 },
    images: {
      ready: 'images/netguy_ready.png',
      left:  'images/netguy_lean_left.png',
      right: 'images/netguy_lean_right.png',
      catch: 'images/netguy_catch.png',
      hit:   'images/netguy_hit.png',
    },
  },

  // --- Dropper ---
  dropper: {
    width: 150,
    height: 196,
    // She stays at the fence all game and throws every piece of junk.
    // Every so often she goes into a FRENZY: ducks (warning "!"), then
    // fires a rapid burst aimed at the player, then screams.
    firstAfter: 15,      // seconds before the first frenzy
    intervalStart: 28,   // seconds between frenzies at the start...
    intervalEnd: 14,     // ...and once difficulty maxes out
    warnTime: 1.2,       // duck-down warning before a frenzy
    throwsMin: 3,
    throwsMax: 6,
    throwGap: 0.35,      // seconds between throws
    images: {
      peek:  'images/dropper_peek.png',
      throw: 'images/dropper_throw.png',
      scream: 'images/dropper_scream.png',
    },
  },

  background: 'images/background.jpg', // 9:16 portrait

  // --- Difficulty ramp (0 -> 1 over rampSeconds) ---
  rampSeconds: 120,
  fall:       { start: 170, end: 380 },   // px per second
  spawn:      { start: 1.0, end: 0.38 },  // seconds between spawns
  junkChance: { start: 0.22, end: 0.42 },

  // --- Koi breeds ---  (weight = how often it shows up)
  // Placeholder colors are used until images/koi_<id>.png exists
  // (koi images: horizontal, facing RIGHT, transparent background).
  koi: [
    { id: 'kohaku',    name: 'Kohaku',        points: 10, weight: 30, base: '#ffffff', fin: '#f3e6e0',
      spots: [[0.25, -0.1, 0.22, '#e0301e'], [-0.15, 0.1, 0.2, '#e0301e']] },
    { id: 'sanke',     name: 'Sanke',         points: 10, weight: 26, base: '#ffffff', fin: '#f3e6e0',
      spots: [[0.2, 0, 0.22, '#e0301e'], [-0.2, -0.1, 0.1, '#111'], [0, 0.15, 0.08, '#111']] },
    { id: 'showa',     name: 'Showa',         points: 20, weight: 14, base: '#151515', fin: '#333',
      spots: [[0.25, -0.05, 0.2, '#e0301e'], [-0.15, 0.1, 0.16, '#ffffff']] },
    { id: 'chagoi',    name: 'Chagoi',        points: 20, weight: 12, base: '#8a5a2b', fin: '#a87440', spots: [] },
    { id: 'asagi',     name: 'Asagi',         points: 25, weight: 10, base: '#6f8aa3', fin: '#e8673a',
      spots: [[0, 0.25, 0.2, '#e8673a']] },
    { id: 'ogon',      name: 'Ogon',          points: 40, weight: 5,  base: '#f2c230', fin: '#ffd95a', spots: [] },
    { id: 'butterfly', name: 'Butterfly Koi', points: 40, weight: 5,  base: '#ff8c2a', fin: '#ffd2a0', longFins: true,
      spots: [[-0.1, 0, 0.18, '#ffffff']] },
    { id: 'tancho',    name: 'Tancho',        points: 75, weight: 2,  base: '#ffffff', fin: '#eeeeee',
      spots: [[0.35, 0, 0.17, '#e0301e']] },
  ],
  rarePoints: 40, // koi worth this much or more play the "rare" sound

  // --- Junk ---  behavior: straight | erratic | spin | drift | bounce
  // Placeholder shapes until images/junk_<id>.png exists (upright, transparent).
  junk: [
    { id: 'can',     w: 23, h: 44, speed: 1.25, behavior: 'straight', weight: 20 },
    { id: 'crushed', w: 24, h: 42, speed: 1.2,  behavior: 'erratic',  weight: 14 },
    { id: 'pint',    w: 25, h: 46, speed: 1.0,  behavior: 'straight', weight: 12 },
    { id: 'bottle',  w: 16, h: 54, speed: 1.15, behavior: 'spin',     weight: 14 },
    { id: 'robot',   w: 33, h: 60, speed: 0.9,  behavior: 'spin',     weight: 10 },
    { id: 'hammer',  w: 28, h: 58, speed: 1.3,  behavior: 'spin',     weight: 10 },
    { id: 'tv',      w: 58, h: 52, speed: 0.75, behavior: 'drift',    weight: 8 },
    { id: 'watch',   w: 27, h: 46, speed: 1.15, behavior: 'spin',     weight: 12 },
  ],

  // --- Sounds --- (mp3 or m4a work everywhere incl. iPhone)
  sounds: {
    // Dropper's voice: one of these plays every time she throws, in order (rotates).
    throw: [
      'sounds/throw_kehsaki.mp3',
      'sounds/throw_stupid.mp3',
      'sounds/throw_yah.mp3',
      'sounds/throw_youknowwhy.mp3',
    ],
    // false = if she's still talking, the next throw stays quiet (no pile-up of voices
    // during fast throws / frenzies). true = every throw talks, even over the last one.
    throwOverlap: false,
    hit: 'sounds/hit_oosh.mp3',   // net guy gets hit by junk
    koi: 'sounds/splash.mp3',
    rare: 'sounds/rare.mp3',
    dropper: 'sounds/dropper.mp3',
    gameOver: 'sounds/gameover.mp3',   // only used if no game-over videos exist
  },

  // --- Game-over videos --- (tap skips)
  // VICTORY plays when you beat your best score AND reach victoryMinScore,
  // OR any time you reach alwaysVictoryScore. Otherwise FAIL plays. mp4 (H.264 + AAC), portrait 9:16, keep each under ~5 MB.
  videos: {
    fail: ['videos/fail.mp4'],
    victory: ['videos/victory.mp4'],
    victoryMinScore: 500,
    alwaysVictoryScore: 1000,
  },
};
