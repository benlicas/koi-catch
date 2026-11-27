(() => {
  'use strict';
  const C = CONFIG;
  const W = C.width, H = C.height;
  const GROUND_Y = H - C.groundHeight;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // ---------- helpers ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function weighted(list) {
    const total = list.reduce((s, x) => s + x.weight, 0);
    let r = Math.random() * total;
    for (const x of list) { if ((r -= x.weight) <= 0) return x; }
    return list[list.length - 1];
  }
  function store(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  // ---------- sizing ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- images (missing files fall back to placeholders) ----------
  function loadImage(src) {
    const o = { el: new Image(), ok: false };
    o.el.onload = () => { o.ok = true; };
    o.el.src = src;
    return o;
  }
  function loadGroup(map) { const out = {}; for (const k in map) out[k] = loadImage(map[k]); return out; }
  const IMG = {
    netGuy: loadGroup(C.netGuy.images),
    dropper: loadGroup(C.dropper.images),
    bg: loadImage(C.background),
    koi: {}, junk: {},
  };
  for (const k of C.koi) IMG.koi[k.id] = loadImage(`images/koi_${k.id}.png`);
  for (const j of C.junk) IMG.junk[j.id] = loadImage(`images/junk_${j.id}.png`);

  // ---------- audio (Web Audio so it works on iPhone after first tap) ----------
  let actx = null;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  function loadSound(src) {
    const s = { buf: null };
    if (!actx) return s;
    fetch(src)
      .then(r => (r.ok ? r.arrayBuffer() : null))
      .then(ab => (ab ? new Promise((res, rej) => actx.decodeAudioData(ab, res, rej)) : null))
      .then(b => { s.buf = b; })
      .catch(() => {});
    return s;
  }
  const SND = {
    throw: (C.sounds.throw || []).map(loadSound),
    hit: loadSound(C.sounds.hit),
    koi: loadSound(C.sounds.koi),
    rare: loadSound(C.sounds.rare),
    dropper: loadSound(C.sounds.dropper),
    gameOver: loadSound(C.sounds.gameOver),
  };
  let throwIdx = 0, throwBusyUntil = 0;
  function unlockAudio() { if (actx && actx.state === 'suspended') actx.resume(); }
  function playBuf(s) {
    if (!actx || !s || !s.buf) return false;
    const src = actx.createBufferSource();
    const g = actx.createGain();
    src.buffer = s.buf; g.gain.value = C.volume;
    src.connect(g); g.connect(actx.destination);
    src.start();
    return true;
  }
  function beep(freq, dur, type = 'sine', slide = 0, delay = 0) {
    if (!actx) return;
    const t0 = actx.currentTime + delay;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.18 * C.volume, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const sfx = {
    koi() { if (!playBuf(SND.koi)) beep(600, 0.12, 'sine', 500); },
    rare() { if (!playBuf(SND.rare)) { beep(660, 0.1); beep(880, 0.1, 'sine', 0, 0.09); beep(1320, 0.22, 'sine', 0, 0.18); } },
    junk() { if (!playBuf(SND.hit)) beep(160, 0.35, 'square', -90); }, // net guy gets hit
    throw() {
      // rotate through her lines in order; by default don't talk over herself
      if (!actx || !SND.throw.length) return;
      if (!C.sounds.throwOverlap && actx.currentTime < throwBusyUntil) return;
      for (let tries = 0; tries < SND.throw.length; tries++) {
        const s = SND.throw[throwIdx];
        throwIdx = (throwIdx + 1) % SND.throw.length;
        if (s.buf) { playBuf(s); throwBusyUntil = actx.currentTime + s.buf.duration; return; }
      }
    },
    dropper() { if (!playBuf(SND.dropper)) beep(380, 0.3, 'sawtooth', 260); },
    miss() { beep(220, 0.15, 'triangle', -80); },
    gameOver() { if (!playBuf(SND.gameOver)) { beep(400, 0.2, 'triangle', -100); beep(300, 0.35, 'triangle', -150, 0.2); } },
  };

  // ---------- persistent stuff ----------
  let best = store('koiCatch.best', 0);
  const collection = store('koiCatch.collection', {}); // breed id -> true

  // ---------- game state ----------
  let state = 'title';
  let t, score, lives, streak, items, effects, pondFish, runCaught, dropper, spawnTimer, shake, overTimer, newBest, dieTimer;
  const player = { x: W / 2, targetX: W / 2, vx: 0, pose: 'ready', poseTimer: 0, w: C.netGuy.width, h: C.netGuy.height };
  player.y = GROUND_Y - player.h + 8;
  let elapsed = 0; // always-running clock for idle animation

  function start() {
    state = 'play';
    t = 0; score = 0; lives = C.lives; streak = 0;
    items = []; effects = []; pondFish = []; runCaught = {};
    dropper = makeDropper(); spawnTimer = 0.6; shake = 0; newBest = false;
    player.x = player.targetX = W / 2; player.pose = 'ready'; player.poseTimer = 0;
  }
  function gameOver() {
    if (score > best) { best = score; newBest = true; save('koiCatch.best', best); }
    state = 'dying'; dieTimer = 0.9; // let the final hit land before the videos
    if (dropper) { dropper.frenzy = null; dropper.pose = 'scream'; dropper.poseTimer = 99; }
  }
  function showGameOverScreen() { state = 'over'; overTimer = 0.8; }

  // ---------- game-over videos ----------
  const cut = document.getElementById('cutscene');
  const makeVideo = src => {
    const v = document.createElement('video');
    v.src = src; v.preload = 'auto'; v.playsInline = true;
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.bad = false;
    v.addEventListener('error', () => { v.bad = true; });
    v.load();
    return v;
  };
  const VID = {
    fail: ((C.videos && C.videos.fail) || []).map(makeVideo),
    victory: ((C.videos && C.videos.victory) || []).map(makeVideo),
  };
  const VIDEOS = [...VID.fail, ...VID.victory];
  let videosPrimed = false, cutVideo = null;
  function primeVideos() {
    // iPhones only allow video with sound if it was first started from a tap,
    // so we start + instantly pause each video on the first "Tap to start".
    if (videosPrimed) return; videosPrimed = true;
    for (const v of VIDEOS) {
      if (v.bad) continue;
      try {
        const p = v.play();
        if (p && p.then) p.then(() => { v.pause(); v.currentTime = 0; }).catch(() => {});
        else { v.pause(); v.currentTime = 0; }
      } catch (e) {}
    }
  }
  function playCutscene(videos, done) {
    const list = videos.filter(v => !v.bad);
    if (!list.length) { done(); return; }
    state = 'video';
    let i = -1, finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      if (cutVideo) { cutVideo.pause(); cutVideo.onended = cutVideo.onerror = null; cutVideo.remove(); cutVideo = null; }
      cut.style.display = 'none'; cut.onpointerdown = null;
      done();
    };
    const next = () => {
      if (finished) return;
      if (cutVideo) { cutVideo.pause(); cutVideo.onended = cutVideo.onerror = null; cutVideo.remove(); }
      i++;
      if (i >= list.length) { finish(); return; }
      const v = cutVideo = list[i];
      if (v.bad) { next(); return; }
      v.muted = false;
      try { v.currentTime = 0; } catch (e) {}
      v.onended = next; v.onerror = next;
      cut.insertBefore(v, cut.firstChild);
      const p = v.play();
      if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(next); }); // last resort: play muted
    };
    cut.style.display = 'flex';
    cut.onpointerdown = e => { e.preventDefault(); next(); };
    next();
  }
  const difficulty = () => Math.min(1, t / C.rampSeconds);
  const multiplier = () => Math.min(5, 1 + Math.floor(streak / 5));

  function netBox() {
    const nb = C.netGuy.netBox;
    return { x: player.x - player.w / 2 + nb.x * player.w, y: player.y + nb.y * player.h, w: nb.w * player.w, h: nb.h * player.h };
  }

  // ---------- input ----------
  let dragging = false;
  const keys = {};
  function pointerX(e) { const r = canvas.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; }
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    unlockAudio();
    primeVideos();
    if (state === 'title') start();
    else if (state === 'over' && overTimer <= 0) start();
    dragging = true;
    player.targetX = pointerX(e);
  });
  canvas.addEventListener('pointermove', e => { if (dragging || e.pointerType === 'mouse') player.targetX = pointerX(e); });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointercancel', () => { dragging = false; });
  window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if ((e.key === ' ' || e.key === 'Enter') && (state === 'title' || (state === 'over' && overTimer <= 0))) { unlockAudio(); primeVideos(); start(); }
  });
  window.addEventListener('keyup', e => { keys[e.key] = false; });

  // ---------- spawning ----------
  function spawnKoi(x) {
    const b = weighted(C.koi);
    const vy = lerp(C.fall.start, C.fall.end, difficulty()) * rand(0.85, 1.1);
    items.push({ kind: 'koi', type: b, x, y: -40, w: 34, h: 66, vx: 0, vy, rot: 0, age: rand(0, 6), phase: rand(0, 6) });
  }
  function spawnJunk(x, y = -40, vx = 0) {
    const j = weighted(C.junk);
    const vy = lerp(C.fall.start, C.fall.end, difficulty()) * j.speed * rand(0.9, 1.1);
    items.push({ kind: 'junk', type: j, x, y, w: j.w, h: j.h, vx, vy, rot: 0, vr: j.behavior === 'spin' ? rand(4, 8) * (Math.random() < 0.5 ? -1 : 1) : 0, age: 0, phase: rand(0, 6), bounced: false });
  }
  const randX = () => rand(30, W - 30);

  // ---------- update ----------
  function update(dt) {
    elapsed += dt;
    for (const e of effects) e.life -= dt;
    effects = (effects || []).filter(e => e.life > 0);
    if (state === 'over') { overTimer -= dt; }
    if (state === 'dying') {
      dieTimer -= dt;
      if (shake > 0) shake -= dt;
      if (dieTimer <= 0) {
        const V = C.videos || {};
        const won = (newBest && score >= (V.victoryMinScore || 0)) ||
                    (V.alwaysVictoryScore != null && score >= V.alwaysVictoryScore);
        let clips = won ? VID.victory : VID.fail;
        if (!clips.some(v => !v.bad)) clips = VID.fail; // no victory clip? fall back to fail
        if (!clips.some(v => !v.bad)) sfx.gameOver();
        playCutscene(clips, showGameOverScreen);
      }
      return;
    }
    if (state !== 'play') return;

    t += dt;
    const d = difficulty();

    // player
    if (keys.ArrowLeft || keys.a) player.targetX -= 650 * dt;
    if (keys.ArrowRight || keys.d) player.targetX += 650 * dt;
    player.targetX = clamp(player.targetX, player.w / 2, W - player.w / 2);
    const prevX = player.x;
    player.x += (player.targetX - player.x) * Math.min(1, dt * C.netGuy.follow);
    player.vx = (player.x - prevX) / Math.max(dt, 0.0001);
    if (player.poseTimer > 0) player.poseTimer -= dt;
    else player.pose = player.vx < -160 ? 'left' : player.vx > 160 ? 'right' : 'ready';

    // regular spawns
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = lerp(C.spawn.start, C.spawn.end, d) * rand(0.7, 1.3);
      if (Math.random() < lerp(C.junkChance.start, C.junkChance.end, d)) {
        if (!dropper.frenzy) dropperThrow(rand(30, W - 30)); // she throws ALL the junk
      } else spawnKoi(randX());
    }

    updateDropper(dt, d);

    // move items
    const nb = netBox();
    for (const it of items) {
      it.age += dt;
      if (it.kind === 'koi') {
        it.x += Math.sin(it.age * 2.2 + it.phase) * 28 * dt;
        it.rot = Math.sin(it.age * 9 + it.phase) * 0.25;
      } else {
        const b = it.type.behavior;
        if (b === 'erratic' && Math.random() < dt * 2.5) it.vx = rand(-90, 90);
        if (b === 'drift') it.x += Math.sin(it.age * 3 + it.phase) * 70 * dt;
        if (b === 'bounce' && it.bounced) it.vy += 900 * dt;
        it.rot += (it.vr || (b === 'erratic' ? 2 : 0.6)) * dt;
      }
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      if (it.x < it.w / 2) { it.x = it.w / 2; it.vx = Math.abs(it.vx); }
      if (it.x > W - it.w / 2) { it.x = W - it.w / 2; it.vx = -Math.abs(it.vx); }

      // catch check: item overlaps the net hoop
      if (!it.dead &&
          it.x + it.w / 2 > nb.x && it.x - it.w / 2 < nb.x + nb.w &&
          it.y + it.h / 2 > nb.y && it.y - it.h / 2 < nb.y + nb.h) {
        it.dead = true;
        if (it.kind === 'koi') catchKoi(it); else catchJunk(it);
        if (state !== 'play') return;
        continue;
      }

      // hit the ground
      if (!it.dead && it.y + it.h / 2 >= GROUND_Y) {
        if (it.kind === 'koi') {
          it.dead = true;
          if (streak > 0) effects.push({ kind: 'text', text: 'streak lost', x: it.x, y: GROUND_Y - 30, life: 0.8, max: 0.8, color: '#fff' });
          streak = 0;
          sfx.miss();
          effects.push({ kind: 'flop', breed: it.type, x: it.x, y: GROUND_Y - 10, life: 1.0, max: 1.0 });
        } else if (it.type.behavior === 'bounce' && !it.bounced) {
          it.bounced = true; it.y = GROUND_Y - it.h / 2; it.vy = -Math.abs(it.vy) * 0.75; it.vx = it.vx || rand(-120, 120);
        } else {
          it.dead = true;
          effects.push({ kind: 'landed', type: it.type, x: it.x, y: GROUND_Y - it.h / 2 + 4, rot: it.rot, life: 0.7, max: 0.7 });
        }
      }
    }
    items = items.filter(it => !it.dead && it.y < H + 100);

    // pond fish swim
    for (const f of pondFish) f.a += f.speed * dt;
    if (shake > 0) shake -= dt;
  }

  function catchKoi(it) {
    streak++;
    const pts = it.type.points * multiplier();
    score += pts;
    runCaught[it.type.id] = (runCaught[it.type.id] || 0) + 1;
    if (!collection[it.type.id]) {
      collection[it.type.id] = true; save('koiCatch.collection', collection);
      effects.push({ kind: 'text', text: `NEW: ${it.type.name}!`, x: W / 2, y: 260, life: 1.6, max: 1.6, color: '#ffe066', big: true });
    }
    pondFish.push({ breed: it.type, a: rand(0, 6.28), r: rand(0.3, 0.85), speed: rand(0.6, 1.4) * (Math.random() < 0.5 ? -1 : 1) });
    if (pondFish.length > 14) pondFish.shift();
    effects.push({ kind: 'text', text: `+${pts}`, x: it.x, y: player.y - 10, life: 0.8, max: 0.8, color: multiplier() > 1 ? '#ffe066' : '#fff' });
    player.pose = 'catch'; player.poseTimer = 0.35;
    if (it.type.points >= C.rarePoints) sfx.rare(); else sfx.koi();
  }
  function catchJunk(it) {
    lives--; streak = 0; shake = 0.3;
    player.pose = 'hit'; player.poseTimer = 0.7;
    effects.push({ kind: 'text', text: 'OUCH!', x: it.x, y: player.y - 10, life: 0.9, max: 0.9, color: '#ff5a4e', big: true });
    sfx.junk();
    if (lives <= 0) gameOver();
  }

  // ---------- dropper (always at the fence, throws every piece of junk) ----------
  const DY = { duck: C.fenceY - 72, up: C.fenceY - C.dropper.height * 0.66 };
  function makeDropper() {
    return { x: W / 2, targetX: rand(80, W - 80), y: DY.up, pose: 'peek', poseTimer: 0,
      frenzy: null, nextFrenzy: C.dropper.firstAfter };
  }
  function dropperThrow(aimX) {
    const D = dropper, sy = C.fenceY - 10;
    spawnJunk(D.x, sy, 0);
    const it = items[items.length - 1];
    const tReach = (GROUND_Y - sy) / it.vy;
    it.vx = clamp((aimX - D.x) / tReach, -260, 260);
    D.pose = 'throw'; D.poseTimer = 0.3;
    sfx.throw();
  }
  function updateDropper(dt, d) {
    const D = dropper, F = D.frenzy;
    // wander back and forth along the fence
    const speed = F ? 0 : lerp(90, 170, d);
    if (Math.abs(D.targetX - D.x) < 4) D.targetX = rand(80, W - 80);
    D.x += clamp(D.targetX - D.x, -speed * dt, speed * dt);
    if (D.poseTimer > 0) { D.poseTimer -= dt; if (D.poseTimer <= 0) D.pose = 'peek'; }
    D.y += ((F && F.phase === 'warn' ? DY.duck : DY.up) - D.y) * Math.min(1, dt * 8);

    if (!F) {
      D.nextFrenzy -= dt;
      if (D.nextFrenzy <= 0) {
        D.frenzy = { phase: 'warn', timer: C.dropper.warnTime, throwsLeft: randInt(C.dropper.throwsMin, C.dropper.throwsMax), throwTimer: 0.2 };
        D.pose = 'peek'; D.poseTimer = 0;
        sfx.dropper();
      }
      return;
    }
    F.timer -= dt;
    if (F.phase === 'warn' && F.timer <= 0) F.phase = 'throw';
    else if (F.phase === 'throw') {
      D.x = clamp(D.x + clamp(player.x - D.x, -1, 1) * 60 * dt, 70, W - 70); // creep toward the player
      F.throwTimer -= dt;
      if (F.throwTimer <= 0 && F.throwsLeft > 0) {
        F.throwsLeft--; F.throwTimer = C.dropper.throwGap;
        dropperThrow(player.x + rand(-70, 70)); // frenzy throws are aimed at him
        if (F.throwsLeft === 0) { F.phase = 'scream'; F.timer = 1.2; D.pose = 'scream'; D.poseTimer = 1.2; }
      }
    } else if (F.phase === 'scream' && F.timer <= 0) {
      D.frenzy = null; D.targetX = rand(80, W - 80);
      D.nextFrenzy = lerp(C.dropper.intervalStart, C.dropper.intervalEnd, d) * rand(0.8, 1.2);
    }
  }

  // ---------- drawing: placeholders ----------
  function drawKoiShape(b, len, silhouette) {
    // fish facing right, centered at 0,0, length len
    const L = len, R = len * 0.26;
    const fin = silhouette ? '#203040' : b.fin;
    ctx.fillStyle = fin; // tail
    ctx.beginPath(); ctx.moveTo(-L * 0.38, 0); ctx.lineTo(-L * 0.62, -R * 1.1); ctx.lineTo(-L * 0.55, 0); ctx.lineTo(-L * 0.62, R * 1.1); ctx.closePath(); ctx.fill();
    const fl = b.longFins ? 1.9 : 1; // pectoral fins
    ctx.beginPath(); ctx.ellipse(L * 0.1, R * 0.9, R * 0.5 * fl, R * 0.22, 0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(L * 0.1, -R * 0.9, R * 0.5 * fl, R * 0.22, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = silhouette ? '#203040' : b.base; // body
    ctx.beginPath(); ctx.ellipse(0, 0, L * 0.42, R, 0, 0, 7); ctx.fill();
    if (!silhouette) {
      ctx.save(); ctx.clip();
      for (const [dx, dy, r, col] of b.spots) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(dx * L, dy * L, r * L * 0.5, 0, 7); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(L * 0.3, -R * 0.35, 1.8, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, L * 0.42, R, 0, 0, 7); ctx.stroke();
    }
  }
  function drawKoi(b, x, y, len, rot, silhouette = false) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const im = IMG.koi[b.id];
    if (im && im.ok && !silhouette) { const ih = len * im.el.naturalHeight / im.el.naturalWidth; ctx.drawImage(im.el, -len / 2, -ih / 2, len, ih); }
    else drawKoiShape(b, len, silhouette);
    ctx.restore();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function drawJunkShape(j, w, h) {
    const id = j.id;
    if (id === 'can' || id === 'tallboy') {
      ctx.fillStyle = id === 'can' ? '#c9d1d9' : '#d9b24a'; roundRect(-w / 2, -h / 2, w, h, 4); ctx.fill();
      ctx.fillStyle = id === 'can' ? '#2d6cdf' : '#a3271f'; ctx.fillRect(-w / 2, -h * 0.15, w, h * 0.3);
      ctx.fillStyle = '#8b939b'; ctx.fillRect(-w / 2 + 2, -h / 2, w - 4, 3);
    } else if (id === 'crushed') {
      ctx.fillStyle = '#b8c0c8'; ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, -h / 3); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 3, 0); ctx.lineTo(w / 2, h / 2); ctx.lineTo(0, h / 3); ctx.lineTo(-w / 2, h / 2); ctx.lineTo(-w / 3, 0);
      ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2d9c4a'; ctx.fillRect(-w / 4, -3, w / 2, 6);
    } else if (id === 'boot') {
      ctx.fillStyle = '#6b4423'; ctx.fillRect(-w / 2, -h / 2, w * 0.5, h); ctx.fillRect(-w / 2, h / 6, w, h / 3);
      ctx.fillStyle = '#3b2412'; ctx.fillRect(-w / 2, h / 2 - 5, w, 5);
    } else if (id === 'remote') {
      ctx.fillStyle = '#222'; roundRect(-w / 2, -h / 2, w, h, 4); ctx.fill();
      ctx.fillStyle = '#e33'; ctx.beginPath(); ctx.arc(0, -h / 2 + 7, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#888'; for (let i = 0; i < 6; i++) { ctx.fillRect(-5 + (i % 2) * 7, -h / 2 + 15 + Math.floor(i / 2) * 8, 4, 4); }
    } else if (id === 'flipflop') {
      ctx.fillStyle = '#ff6fa8'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-w / 2 + 3, 2); ctx.lineTo(0, -h / 2 + 8); ctx.lineTo(w / 2 - 3, 2); ctx.stroke();
    } else if (id === 'tire') {
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#777'; ctx.beginPath(); ctx.arc(0, 0, w / 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(0, 0, w / 10, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#999'; ctx.fillRect(-w / 2, -h / 2, w, h);
    }
  }
  function drawJunk(j, x, y, w, h, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const im = IMG.junk[j.id];
    if (im && im.ok) { const iw = h * im.el.naturalWidth / im.el.naturalHeight; ctx.drawImage(im.el, -iw / 2, -h / 2, iw, h); } else drawJunkShape(j, w, h);
    ctx.restore();
  }

  function drawNetGuy() {
    const p = player, x = p.x, y = p.y, w = p.w, h = p.h;
    const moving = Math.abs(p.vx) > 40;
    const bob = moving ? Math.sin(elapsed * 14) * 2 : Math.sin(elapsed * 3) * 1;
    const lean = p.pose === 'left' ? -0.1 : p.pose === 'right' ? 0.1 : 0;
    const im = IMG.netGuy[p.pose], base = IMG.netGuy.ready;
    ctx.save();
    ctx.translate(x, y + h); // pivot at feet
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, -4, w * 0.35, 7, 0, 0, 7); ctx.fill();
    if (p.pose === 'catch') ctx.scale(1.04, 0.96);
    if (p.pose === 'hit') ctx.translate(Math.sin(elapsed * 60) * 3, 0);
    if (im && im.ok) {
      ctx.translate(0, bob); ctx.drawImage(im.el, -w / 2, -h, w, h);
    } else if (base && base.ok) {
      ctx.rotate(lean); ctx.translate(0, bob); ctx.drawImage(base.el, -w / 2, -h, w, h);
      if (p.pose === 'hit') { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,0,0,0.3)'; ctx.fillRect(-w / 2, -h, w, h); }
    } else {
      ctx.rotate(lean); ctx.translate(0, bob);
      placeholderNetGuy(w, h);
    }
    ctx.restore();
  }
  function placeholderNetGuy(w, h) {
    const nb = C.netGuy.netBox, pose = player.pose;
    const hoopCX = (nb.x + nb.w / 2 - 0.5) * w, hoopCY = -h + (nb.y + nb.h / 2) * h;
    // legs
    ctx.fillStyle = '#2f4f7f'; ctx.fillRect(-22, -h * 0.35, 18, h * 0.35 - 6); ctx.fillRect(4, -h * 0.35, 18, h * 0.35 - 6);
    ctx.fillStyle = '#222'; ctx.fillRect(-26, -10, 24, 10); ctx.fillRect(2, -10, 24, 10);
    // body
    ctx.fillStyle = pose === 'hit' ? '#d9534f' : '#4caf50'; roundRect(-28, -h * 0.62, 56, h * 0.3, 10); ctx.fill();
    // handle + arms
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hoopCX, hoopCY + nb.h * h * 0.5); ctx.lineTo(10, -h * 0.45); ctx.stroke();
    ctx.strokeStyle = '#f1c27d'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, -h * 0.58); ctx.lineTo(-4, -h * 0.5); ctx.moveTo(22, -h * 0.58); ctx.lineTo(10, -h * 0.47); ctx.stroke();
    // head
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -h * 0.72, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#111';
    if (pose === 'hit') { ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('x  x', 0, -h * 0.72); }
    else { ctx.beginPath(); ctx.arc(-7, -h * 0.74, 2.2, 0, 7); ctx.arc(7, -h * 0.74, 2.2, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath();
    if (pose === 'catch') ctx.arc(0, -h * 0.69, 8, 0.2, Math.PI - 0.2); else if (pose === 'hit') ctx.arc(0, -h * 0.62, 6, Math.PI + 0.3, -0.3); else { ctx.moveTo(-6, -h * 0.66); ctx.lineTo(6, -h * 0.66); }
    ctx.stroke();
    // net hoop (matches the catch zone)
    ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(hoopCX, hoopCY, nb.w * w / 2, nb.h * h / 2, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(hoopCX + i * nb.w * w / 8, hoopCY - nb.h * h / 2 + 3); ctx.lineTo(hoopCX + i * nb.w * w / 8, hoopCY + nb.h * h / 2 - 3); ctx.stroke(); }
  }

  function drawDropper() {
    if (!dropper) return;
    const D = dropper, w = C.dropper.width, h = C.dropper.height;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, C.fenceY + 6); ctx.clip(); // hide everything below the fence top
    const im = IMG.dropper[D.pose], base = IMG.dropper.peek;
    const shakeX = D.pose === 'scream' ? Math.sin(elapsed * 40) * 3 : 0;
    if (im && im.ok) ctx.drawImage(im.el, D.x - w / 2 + shakeX, D.y, w, h);
    else if (base && base.ok) ctx.drawImage(base.el, D.x - w / 2 + shakeX, D.y, w, h);
    else {
      ctx.translate(D.x + shakeX, D.y);
      ctx.fillStyle = '#9c27b0'; roundRect(-40, 60, 80, 110, 14); ctx.fill();
      ctx.fillStyle = '#e0ac69'; ctx.beginPath(); ctx.arc(0, 35, 26, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-9, 30, 2.5, 0, 7); ctx.arc(9, 30, 2.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 40, 10, 0.2, Math.PI - 0.2); ctx.stroke();
      if (D.pose === 'throw') { ctx.strokeStyle = '#e0ac69'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(30, 75); ctx.lineTo(55, 40); ctx.stroke(); }
      if (D.pose === 'scream') { ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ARGH!', 0, 2); }
    }
    ctx.restore();
    if (D.frenzy && D.frenzy.phase === 'warn') {
      ctx.fillStyle = '#ff3b30'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'center';
      if (Math.floor(elapsed * 8) % 2 === 0) ctx.fillText('!', D.x + 55, C.fenceY - 60);
    }
  }

  function drawBackground() {
    if (IMG.bg.ok) { ctx.drawImage(IMG.bg.el, 0, 0, W, H); return; }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7cc7e8'); g.addColorStop(0.6, '#bfe6f2'); g.addColorStop(1, '#d9f0d0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // fence
    ctx.fillStyle = '#a0703c'; ctx.fillRect(0, C.fenceY, W, C.fenceHeight);
    ctx.fillStyle = '#7d5226'; for (let x = 0; x < W; x += 30) ctx.fillRect(x, C.fenceY, 3, C.fenceHeight);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, C.fenceY + C.fenceHeight, W, 6);
    // grass
    ctx.fillStyle = '#5aa845'; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = '#4b9238'; for (let x = 0; x < W; x += 14) ctx.fillRect(x, GROUND_Y, 4, 8);
  }

  function drawPond() {
    const cx = 62, cy = 52, rx = 50, ry = 28;
    ctx.fillStyle = '#3d7a46'; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a7fb0'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.clip();
    for (const f of pondFish) {
      const fx = cx + Math.cos(f.a) * rx * f.r, fy = cy + Math.sin(f.a) * ry * f.r;
      const heading = f.a + (f.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      drawKoi(f.breed, fx, fy, 20, heading);
    }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    const total = Object.values(runCaught || {}).reduce((a, b) => a + b, 0);
    ctx.fillText(`${total} koi`, cx, cy + ry + 20);
  }

  function drawHUD() {
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.strokeText(score, W - 16, 42); ctx.fillText(score, W - 16, 42);
    ctx.font = '22px system-ui, sans-serif';
    const hearts = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(Math.max(0, C.lives - lives));
    ctx.fillText(hearts, W - 16, 74);
    const m = multiplier();
    if (m > 1) {
      ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = '#ffe066';
      ctx.strokeText(`x${m}`, W - 16, 104); ctx.fillText(`x${m}`, W - 16, 104);
    }
    drawPond();
  }

  function drawEffects() {
    for (const e of effects) {
      const a = clamp(e.life / e.max, 0, 1);
      ctx.globalAlpha = a;
      if (e.kind === 'text') {
        ctx.font = `bold ${e.big ? 30 : 22}px system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.fillStyle = e.color;
        const yy = e.y - (1 - a) * 40;
        ctx.strokeText(e.text, e.x, yy); ctx.fillText(e.text, e.x, yy);
      } else if (e.kind === 'flop') {
        drawKoi(e.breed, e.x, e.y, 50, Math.sin(elapsed * 25) * 0.4);
      } else if (e.kind === 'landed') {
        drawJunk(e.type, e.x, e.y, e.type.w, e.type.h, e.rot);
      }
      ctx.globalAlpha = 1;
    }
  }

  function panel(y0, h0) {
    ctx.fillStyle = 'rgba(10,30,20,0.82)'; roundRect(30, y0, W - 60, h0, 18); ctx.fill();
  }
  function drawTitle() {
    panel(200, 380);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066'; ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('KOI CATCH', W / 2, 270);
    drawKoi(C.koi[0], W / 2 - 60, 320, 70, Math.sin(elapsed * 3) * 0.2);
    drawKoi(C.koi[7], W / 2 + 60, 320, 70, Math.PI + Math.sin(elapsed * 3) * 0.2);
    ctx.fillStyle = '#fff'; ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Drag to move the net.', W / 2, 385);
    ctx.fillText('Catch the koi. Dodge the junk.', W / 2, 413);
    ctx.fillText('Watch out for the fence…', W / 2, 441);
    ctx.font = 'bold 24px system-ui, sans-serif'; ctx.fillStyle = Math.floor(elapsed * 2) % 2 ? '#fff' : '#ffe066';
    ctx.fillText('TAP TO START', W / 2, 505);
    ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = '#cfe';
    ctx.fillText(`Best: ${best}`, W / 2, 545);
  }
  function drawGameOver() {
    panel(130, 560);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff7b6e'; ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('GAME OVER', W / 2, 190);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillText(score, W / 2, 240);
    ctx.font = '17px system-ui, sans-serif'; ctx.fillStyle = newBest ? '#ffe066' : '#cfe';
    ctx.fillText(newBest ? '★ NEW BEST! ★' : `Best: ${best}`, W / 2, 270);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui, sans-serif'; ctx.fillText('Koi Collection', W / 2, 315);
    // 2 columns x 4 rows
    C.koi.forEach((b, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 85 + col * 160, y = 355 + row * 62;
      const have = !!collection[b.id];
      drawKoi(b, x, y, 52, 0, !have);
      ctx.textAlign = 'left'; ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = have ? '#fff' : '#6a8';
      ctx.fillText(have ? b.name : '???', x + 32, y - 2);
      ctx.fillStyle = '#ffe066'; ctx.fillText(runCaught[b.id] ? `x${runCaught[b.id]}` : '', x + 32, y + 16);
    });
    if (overTimer <= 0) {
      ctx.textAlign = 'center'; ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillStyle = Math.floor(elapsed * 2) % 2 ? '#fff' : '#ffe066';
      ctx.fillText('TAP TO PLAY AGAIN', W / 2, 660);
    }
  }

  function render() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-6, 6) * shake / 0.3, rand(-6, 6) * shake / 0.3);
    drawBackground();
    drawDropper();
    if (state !== 'title') {
      for (const it of items) {
        if (it.kind === 'koi') drawKoi(it.type, it.x, it.y, it.h, Math.PI / 2 + it.rot); // head pointing down
        else drawJunk(it.type, it.x, it.y, it.w, it.h, it.rot);
      }
    }
    drawNetGuy();
    drawEffects();
    ctx.restore();
    if (state === 'play' || state === 'dying' || state === 'video') drawHUD();
    if (state === 'title') drawTitle();
    if (state === 'over') { drawHUD(); drawGameOver(); }
  }

  // ---------- loop ----------
  effects = [];
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // exposed for testing in the console
  window.__koi = { get state() { return state; }, start, get score() { return score; } };
})();
