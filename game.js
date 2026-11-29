import { LEVELS, WORLD_CONFIGS, getLevel, getWorld } from './game-data.js';
import { calculateStars, completeLevel, createProgress, getCompletionSummary, isLevelUnlocked, safeLoadProgress, safeSaveProgress, isLethalHazardContact } from './game-core.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const screenLayer = $('#screenLayer');
const hud = $('#hud');
const touchControls = $('#touchControls');
const toast = $('#toast');
const topMute = $('#muteTop');
const CHARACTERS = [
  { id: 'binko', name: 'Binko', description: 'Balanced all-rounder', cost: 0, color: '#5bd2b6', accent: '#ff9e59', speed: 1, jump: 1, mass: 1 },
  { id: 'jelly', name: 'Jelly', description: 'Extra spring and bounce', cost: 90, color: '#d58cf2', accent: '#f8bb6d', speed: .94, jump: 1.08, mass: .86 },
  { id: 'robo', name: 'Robo', description: 'Heavy, strong and steady', cost: 140, color: '#8cb4c6', accent: '#f09a56', speed: .84, jump: .9, mass: 1.3 },
  { id: 'pip', name: 'Pip', description: 'Light feet, higher jumps', cost: 110, color: '#f3d46d', accent: '#e57e6b', speed: 1.05, jump: 1.2, mass: .78 },
  { id: 'aqua', name: 'Aqua', description: 'Built for deep-water routes', cost: 180, color: '#65c9f4', accent: '#b0fff0', speed: 1.02, jump: 1.05, mass: .92 },
  { id: 'turbo', name: 'Turbo', description: 'Fast acceleration and dash', cost: 220, color: '#f17f76', accent: '#f9d26e', speed: 1.25, jump: .98, mass: .95 }
];
const WORLD_ICONS = ['🌿', '⚙️', '⏱️', '🌋', '❄️', '🌊'];
let MATTER = null;
let progress = safeLoadProgress();
let runtime = null;
let selectedWorld = 1;
let toastTimer = 0;
let lastFrameTime = 0;
let mutedByTop = false;
let audioContext = null;
let musicSource = null;
let musicGain = null;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(320, Math.floor(rect.width));
  const height = Math.max(260, Math.floor(rect.height));
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  canvas.dataset.cssWidth = String(width);
  canvas.dataset.cssHeight = String(height);
}

function viewSize() {
  return { width: Number(canvas.dataset.cssWidth || 960), height: Number(canvas.dataset.cssHeight || 540), dpr: canvas.width / Number(canvas.dataset.cssWidth || 960) };
}

function showToast(message, duration = 1700) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
}

function saveProgress() {
  const ok = safeSaveProgress(progress);
  $('#footerSave').textContent = ok ? 'PROGRESS SAVED ON THIS DEVICE' : 'SAVE STORAGE UNAVAILABLE';
  return ok;
}

function enterScreen(html, cardClass = '') {
  screenLayer.innerHTML = `<section class="screen-card ${cardClass}">${html}</section>`;
  screenLayer.style.pointerEvents = 'auto';
}

function closeScreen() {
  screenLayer.innerHTML = '';
  screenLayer.style.pointerEvents = 'none';
}

function showHome() {
  runtime?.destroy();
  runtime = null;
  hud.hidden = true;
  touchControls.hidden = true;
  const summary = getCompletionSummary(progress);
  enterScreen(`
    <div class="menu-layout">
      <div>
        <div class="eyebrow">GAMERKIE ORIGINAL · PHYSICS ADVENTURE</div>
        <h1 class="screen-title">WOBBLEBOUND:<br><em>PHYSICS MAYHEM</em></h1>
        <p class="screen-subtitle">Wobble, jump, swing and survive. Master playful physics, clever contraptions and 84 obstacle-packed levels.</p>
        <div class="menu-actions">
          <button class="primary-btn" data-action="play">▶ &nbsp; PLAY ${progress.unlockedLevel > 1 ? `LEVEL ${String(progress.unlockedLevel).padStart(2, '0')}` : 'ADVENTURE'}</button>
          <button class="secondary-btn" data-action="worlds">✦ &nbsp; WORLD SELECT</button>
          <button class="secondary-btn" data-action="characters">◉ &nbsp; CHARACTER LAB</button>
          <button class="secondary-btn" data-action="settings">⚙ &nbsp; SETTINGS</button>
          <button class="secondary-btn" data-action="help">? &nbsp; HOW TO PLAY</button>
        </div>
        <div class="fineprint">${summary.completedLevels}/84 LEVELS CLEARED &nbsp; · &nbsp; ${summary.stars}/252 STARS &nbsp; · &nbsp; ◈ ${progress.coins} COINS</div>
      </div>
      <div class="hero-art"><div class="hero-legs"></div><div class="hero-blob"></div><span class="hero-label">MEET BINKO · YOUR WOBBLY HERO</span></div>
    </div>
  `);
  drawMenuBackdrop();
  updateRotateHint();
}

function showWorlds() {
  const cards = WORLD_CONFIGS.map((world, index) => {
    const firstLevel = LEVELS.find(level => level.worldId === world.id).id;
    const unlocked = progress.unlockedLevel >= firstLevel;
    const done = LEVELS.filter(level => level.worldId === world.id && progress.completed[level.id]).length;
    return `<button class="world-card" data-action="choose-world" data-world="${world.id}" ${unlocked ? '' : 'disabled'} style="--wsky:${world.palette.sky};--wfar:${world.palette.far};--wmid:${world.palette.mid}">
      <div class="world-art"><span class="world-icon">${WORLD_ICONS[index]}</span></div>
      <div class="world-card-copy"><b>${world.name}</b><small>${done}/${world.count} LEVELS · ${world.mechanic}</small>${unlocked ? '' : '<span class="locked-label">🔒 CLEAR PREVIOUS WORLD</span>'}</div>
    </button>`;
  }).join('');
  enterScreen(`<div class="screen-head"><div><div class="eyebrow">SIX WORLDS · EIGHTY-FOUR CHALLENGES</div><h2 class="screen-title">PICK YOUR <em>WORLD</em></h2><p class="screen-subtitle">Every world brings a new physics twist. Clear levels to unlock the next frontier.</p></div><button class="back-btn" data-action="home">← HOME</button></div><div class="world-grid">${cards}</div>`, 'wide');
}

function showLevels(worldId) {
  selectedWorld = Number(worldId) || 1;
  const world = getWorld(selectedWorld);
  const levels = LEVELS.filter(level => level.worldId === selectedWorld);
  const first = levels[0].id;
  const tiles = levels.map(level => {
    const unlocked = isLevelUnlocked(progress, level.id);
    const record = progress.completed[level.id];
    return `<button class="level-tile ${record ? 'done' : ''} ${!unlocked ? 'locked' : ''} ${level.id === progress.unlockedLevel ? 'current' : ''}" data-action="select-level" data-level="${level.id}" ${unlocked ? '' : 'disabled'} aria-label="Level ${level.id}${unlocked ? '' : ' locked'}">${String(level.localId).padStart(2, '0')}<small>${record ? '★'.repeat(record.stars) : unlocked ? 'PLAY' : 'LOCK'}</small></button>`;
  }).join('');
  const cleared = levels.filter(level => progress.completed[level.id]).length;
  enterScreen(`<div class="screen-head"><div><div class="eyebrow">WORLD ${String(world.id).padStart(2, '0')} · ${world.count} LEVELS</div><h2 class="screen-title">${world.name.toUpperCase()}</h2><p class="screen-subtitle">${world.mechanic} ${cleared}/${world.count} cleared.</p></div><button class="back-btn" data-action="worlds">← WORLDS</button></div><div class="title-rule"></div><div class="level-grid">${tiles}</div><div class="fineprint">FIRST LEVEL: ${String(first).padStart(2, '0')} &nbsp; · &nbsp; HIGHLIGHTED LEVEL IS YOUR NEXT UNLOCK</div>`, 'wide');
}

function showCharacters() {
  const cards = CHARACTERS.map(character => {
    const unlocked = progress.unlockedCharacters.includes(character.id);
    const selected = progress.selectedCharacter === character.id;
    return `<button class="character-card ${selected ? 'selected' : ''}" data-action="choose-character" data-character="${character.id}">
      <span class="character-token" style="background:${character.color}"></span><span><b>${character.name}${selected ? ' ✓' : ''}</b><small>${character.description}</small><span class="tag-pill">${unlocked ? (selected ? 'SELECTED' : 'UNLOCKED') : `◈ ${character.cost}`}</span></span>
    </button>`;
  }).join('');
  enterScreen(`<div class="screen-head"><div><div class="eyebrow">CHARACTER LAB · ${progress.unlockedCharacters.length}/6 UNLOCKED</div><h2 class="screen-title">CHOOSE YOUR <em>WOBBLE</em></h2><p class="screen-subtitle">Each adventurer has a slightly different weight, jump and movement style.</p></div><button class="back-btn" data-action="home">← HOME</button></div><div class="character-grid">${cards}</div><div class="fineprint">COINS AVAILABLE: ◈ ${progress.coins} · COSMETIC/PLAYSTYLE UNLOCKS ARE SAVED ON THIS DEVICE</div>`, 'wide');
}

function showSettings() {
  const backAction = runtime?.paused ? 'pause-menu' : 'home';
  const rows = [
    ['music', 'Background music', 'Ambient world music and victory tune.'],
    ['sound', 'Sound effects', 'Jump, landing, switches, hazards and pickups.'],
    ['vibration', 'Haptic feedback', 'Vibrate on impacts and level completion where supported.']
  ].map(([key, label, desc]) => `<div class="setting-row"><span><b>${label}</b><br><small style="color:#89a99d;font-size:10px">${desc}</small></span><button class="toggle ${progress.settings[key] ? 'on' : ''}" data-action="toggle-setting" data-setting="${key}" aria-label="Toggle ${label}"><span></span></button></div>`).join('');
  enterScreen(`<div class="screen-head"><div><div class="eyebrow">PREFERENCES</div><h2 class="screen-title">GAME <em>SETTINGS</em></h2></div><button class="back-btn" data-action="${backAction}">${backAction === 'pause-menu' ? '← PAUSE' : '← HOME'}</button></div>${rows}<div class="setting-row"><span><b>Reset all progress</b><br><small style="color:#89a99d;font-size:10px">Delete unlocks, records and coins from this device.</small></span><button class="back-btn" data-action="reset-progress">RESET</button></div><p class="fineprint">The browser stores your progress locally. Clearing site data may remove it.</p>`, 'compact');
}

function showHelp() {
  enterScreen(`<div class="screen-head"><div><div class="eyebrow">QUICK FIELD GUIDE</div><h2 class="screen-title">HOW TO <em>PLAY</em></h2></div><button class="back-btn" data-action="home">← HOME</button></div>
    <div class="info-list">
      <div class="info-item"><b>◀ ▶ &nbsp; MOVE</b><small>A/D or arrow keys. On mobile, hold the left and right pads.</small></div>
      <div class="info-item"><b>↑ &nbsp; JUMP</b><small>Space, W or Up Arrow. Time jumps around moving hazards.</small></div>
      <div class="info-item"><b>F &nbsp; GRAB</b><small>Attach to a nearby rope or crate. Press again to let go.</small></div>
      <div class="info-item"><b>E &nbsp; INTERACT</b><small>Activate a nearby lever. Push crates onto pressure plates.</small></div>
      <div class="info-item"><b>R &nbsp; RESTART</b><small>Reset your current level and try a new route.</small></div>
      <div class="info-item"><b>Ⅱ &nbsp; PAUSE</b><small>Pause, resume, restart or return to the world map.</small></div>
    </div><div class="title-rule"></div><p class="screen-subtitle">Reach the exit gate. Collect coins and stars for rewards. Checkpoints save your place during long runs. In Deep Blue, collect air bubbles and swim with jump/up and down.</p><div class="btn-row"><button class="primary-btn" data-action="play">GOT IT · PLAY</button></div>`, 'wide');
}

function showPaused() {
  enterScreen(`<div class="eyebrow">TAKE A BREATHER</div><h2 class="screen-title">GAME <em>PAUSED</em></h2><p class="screen-subtitle">Binko can wait. Your current level is safe.</p><div class="menu-actions"><button class="primary-btn" data-action="resume">▶ &nbsp; RESUME</button><button class="secondary-btn" data-action="restart">↻ &nbsp; RESTART LEVEL</button><button class="secondary-btn" data-action="settings">⚙ &nbsp; SETTINGS</button><button class="secondary-btn" data-action="home">⌂ &nbsp; MAIN MENU</button></div>`, 'compact');
}

function showVictory(result) {
  const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
  enterScreen(`<div class="eyebrow">EXIT REACHED · WORLD ${result.worldId}</div><h2 class="screen-title">LEVEL <em>COMPLETE!</em></h2><div class="result-stars">${stars}</div><p class="screen-subtitle">Binko made it through ${result.levelName}. Another wobble-worthy victory.</p><div class="result-stats"><div class="result-stat"><b>${result.time}s</b><small>TIME</small></div><div class="result-stat"><b>${result.coins}</b><small>COINS FOUND</small></div><div class="result-stat"><b>${result.deaths}</b><small>RESCUES</small></div></div><div class="btn-row"><button class="primary-btn" data-action="next-level">NEXT LEVEL →</button><button class="secondary-btn" data-action="replay">↻ REPLAY</button></div><div class="btn-row"><button class="secondary-btn" data-action="levels">LEVEL SELECT</button><button class="secondary-btn" data-action="home">⌂ HOME</button></div>`, 'compact');
}

function showGameOver(reason = 'TRY AGAIN') {
  enterScreen(`<div class="eyebrow">BINKO NEEDS A RESET</div><h2 class="screen-title">WHOOPS! <em>${reason}</em></h2><p class="screen-subtitle">A good wobble is a learning experience. Your checkpoint is waiting.</p><div class="menu-actions"><button class="primary-btn" data-action="retry">↻ &nbsp; TRY AGAIN</button><button class="secondary-btn" data-action="home">⌂ &nbsp; MAIN MENU</button></div>`, 'compact');
}

function showPhysicsError() {
  enterScreen(`<div class="eyebrow">GAME ENGINE NOT AVAILABLE</div><h2 class="screen-title">PHYSICS <em>ENGINE MISSING</em></h2><p class="screen-subtitle">WobbleBound uses the Matter.js physics library. This browser could not load it from the CDN. Check your internet connection, allow cdn.jsdelivr.net, then reload this page.</p><div class="menu-actions"><button class="primary-btn" data-action="reload">↻ &nbsp; RELOAD GAME</button></div><div class="fineprint">No account or backend is needed. The physics library is the only external runtime dependency.</div>`, 'compact');
}

function vibrate(ms = 30) {
  if (progress.settings.vibration && navigator.vibrate) navigator.vibrate(ms);
}

function getAudioContext() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioContext ||= new AudioCtx();
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  } catch { return null; }
}

function syncMusic() {
  const audio = getAudioContext();
  if (!audio) return;
  if (!progress.settings.music) {
    if (musicGain) musicGain.gain.setTargetAtTime(0, audio.currentTime, .18);
    return;
  }
  if (musicSource) { musicGain.gain.setTargetAtTime(.022, audio.currentTime, .25); return; }
  const sampleRate = audio.sampleRate;
  const seconds = 12;
  const buffer = audio.createBuffer(1, sampleRate * seconds, sampleRate);
  const samples = buffer.getChannelData(0);
  const notes = [220, 261.63, 329.63, 392, 329.63, 293.66, 246.94, 293.66];
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    const beat = Math.floor(t / .75) % notes.length;
    const phase = t % .75;
    const envelope = Math.min(1, phase * 7) * Math.min(1, (.75 - phase) * 3.5);
    const f = notes[beat];
    const melody = Math.sin(2 * Math.PI * f * t) * .42 + Math.sin(2 * Math.PI * f * 2 * t) * .12;
    const bass = Math.sin(2 * Math.PI * (f / 2) * t) * .24;
    samples[i] = (melody + bass) * envelope * .32;
  }
  musicSource = audio.createBufferSource(); musicSource.buffer = buffer; musicSource.loop = true;
  musicGain = audio.createGain(); musicGain.gain.value = .022;
  musicSource.connect(musicGain); musicGain.connect(audio.destination); musicSource.start();
}

function playTone(freq = 440, duration = .08, wave = 'sine', volume = .035) {
  if (!progress.settings.sound) return;
  try {
    const audio = getAudioContext();
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + duration);
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + duration);
  } catch { /* Audio is an optional enhancement. */ }
}

function toggleFullscreen() {
  const shell = $('#gameShell');
  if (!document.fullscreenElement) shell.requestFullscreen?.().catch(() => showToast('FULLSCREEN IS NOT AVAILABLE HERE'));
  else document.exitFullscreen?.();
}

function startLevel(levelId) {
  if (!MATTER) { showPhysicsError(); return; }
  runtime?.destroy();
  runtime = new GameRuntime(Number(levelId));
  closeScreen();
  hud.hidden = false;
  touchControls.hidden = false;
  showToast(`WORLD ${runtime.level.worldId} · LEVEL ${String(runtime.level.id).padStart(2, '0')}`);
  updateRotateHint();
}

function chooseCharacter(id) {
  const character = CHARACTERS.find(item => item.id === id);
  if (!character) return;
  if (!progress.unlockedCharacters.includes(id)) {
    if (progress.coins < character.cost) { showToast(`YOU NEED ${character.cost - progress.coins} MORE COINS`); return; }
    progress.coins -= character.cost;
    progress.unlockedCharacters.push(id);
    showToast(`${character.name.toUpperCase()} UNLOCKED!`);
  }
  progress.selectedCharacter = id;
  saveProgress();
  playTone(620, .1, 'triangle');
  showCharacters();
}

screenLayer.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  if (action === 'home') showHome();
  else if (action === 'play') startLevel(progress.unlockedLevel);
  else if (action === 'worlds') showWorlds();
  else if (action === 'choose-world') showLevels(button.dataset.world);
  else if (action === 'levels') showLevels(runtime?.level.worldId || selectedWorld);
  else if (action === 'select-level') startLevel(Number(button.dataset.level));
  else if (action === 'characters') showCharacters();
  else if (action === 'choose-character') chooseCharacter(button.dataset.character);
  else if (action === 'settings') showSettings();
  else if (action === 'toggle-setting') {
    const key = button.dataset.setting;
    progress.settings[key] = !progress.settings[key];
    saveProgress();
    if (key === 'music') syncMusic();
    showSettings();
  }
  else if (action === 'help') showHelp();
  else if (action === 'pause-menu') showPaused();
  else if (action === 'resume') { runtime?.resume(); closeScreen(); updateRotateHint(); }
  else if (action === 'restart' || action === 'retry' || action === 'replay') startLevel(runtime?.level.id || 1);
  else if (action === 'next-level') startLevel(Math.min(84, (runtime?.level.id || 1) + 1));
  else if (action === 'reset-progress') {
    if (window.confirm('Reset all WobbleBound progress on this device? This cannot be undone.')) {
      progress = createProgress(); saveProgress(); showToast('PROGRESS RESET'); showSettings();
    }
  }
  else if (action === 'reload') location.reload();
});

$('#pauseButton').addEventListener('click', () => runtime?.pause());
$('#fullscreenTop').addEventListener('click', toggleFullscreen);
topMute.addEventListener('click', () => {
  progress.settings.sound = !progress.settings.sound;
  saveProgress();
  topMute.textContent = progress.settings.sound ? '♫' : '♪̸';
  showToast(progress.settings.sound ? 'SOUND ON' : 'SOUND OFF');
});

let portraitTimer = 0;
function updateRotateHint() {
  const hint = $('#rotateHint');
  hint.hidden = !(window.innerWidth < 700 && window.innerHeight > window.innerWidth && runtime && !runtime.paused);
}
window.addEventListener('resize', () => { resizeCanvas(); runtime?.resize(); updateRotateHint(); });
window.addEventListener('orientationchange', () => { clearTimeout(portraitTimer); portraitTimer = setTimeout(() => { resizeCanvas(); runtime?.resize(); updateRotateHint(); }, 250); });

class GameRuntime {
  constructor(levelId) {
    this.level = getLevel(levelId);
    this.engine = MATTER.Engine.create({ enableSleeping: false });
    this.engine.gravity.x = 0;
    this.engine.gravity.y = this.level.underwater ? .72 : 1;
    this.engine.positionIterations = 7;
    this.engine.velocityIterations = 6;
    this.engine.constraintIterations = 3;
    this.world = this.engine.world;
    this.running = true;
    this.paused = false;
    this.frame = 0;
    this.elapsed = 0;
    this.fixedStep = 1000 / 60;
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.deaths = 0;
    this.runCoins = 0;
    this.runStars = 0;
    this.oxygen = 100;
    this.grounded = false;
    this.deadUntil = 0;
    this.won = false;
    this.levelStart = performance.now();
    this.camera = { x: 0, y: 0 };
    this.particles = [];
    this.collected = new Set();
    this.checkpointIndex = 0;
    this.checkpoint = { ...this.level.start };
    this.character = CHARACTERS.find(item => item.id === progress.selectedCharacter) || CHARACTERS[0];
    syncMusic();
    this.platformBodies = [];
    this.hazardObjects = [];
    this.gameObjects = [];
    this.ropes = [];
    this.pickupBodies = [];
    this.gateBody = null;
    this.gateOpen = !this.level.objects.some(object => object.type === 'switch' || object.type === 'lever');
    this.doubleSwitch = this.level.puzzle === 'double-switch';
    this.switchActivated = false;
    this.leverActivated = false;
    this.input = { left: false, right: false, down: false, jumpQueued: false };
    this.player = null;
    this.grabConstraint = null;
    this.grabTarget = null;
    this.lastGroundSound = 0;
    this.buildLevel();
    this.bindPhysicsEvents();
    this.updateHUD();
    this.resize();
    this.raf = requestAnimationFrame((time) => this.loop(time));
  }

  resize() { this.view = viewSize(); }

  addBody(body) { MATTER.World.add(this.world, body); return body; }

  tag(body, role, extra = {}) {
    body.plugin = { ...(body.plugin || {}), role, ...extra };
    return body;
  }

  buildLevel() {
    const { Bodies, Body, Constraint } = MATTER;
    const theme = this.level.theme;
    // Platforms and ground sections.
    this.level.platforms.forEach((platform, index) => {
      const isGround = platform.kind === 'ground';
      const body = Bodies.rectangle(
        platform.x + platform.w / 2,
        isGround ? platform.y + platform.h / 2 : platform.y,
        platform.w,
        platform.h,
        { isStatic: true, friction: this.level.worldId === 5 ? .025 : .82, restitution: this.level.worldId === 1 ? .06 : .02, collisionFilter: { category: 0x0001, mask: 0x0002 | 0x0008 }, render: { visible: false } }
      );
      this.tag(body, 'platform', { index, kind: platform.kind });
      this.addBody(body); this.platformBodies.push(body);
    });
    // Invisible world bounds.
    const leftWall = Bodies.rectangle(-50, 350, 100, 900, { isStatic: true, collisionFilter: { category: 0x0001, mask: 0x0002 | 0x0008 } });
    this.tag(leftWall, 'platform'); this.addBody(leftWall);
    // Hazards are sensors so they can trigger a clear, forgiving failure state.
    this.level.hazards.forEach((hazard, index) => {
      const isSaw = hazard.type === 'saw' || hazard.type === 'urchin' || hazard.type === 'mine';
      const body = isSaw
        ? Bodies.circle(hazard.x, hazard.y, hazard.size * .56, { isStatic: true, isSensor: true, collisionFilter: { category: 0x0004, mask: 0x0002 | 0x0008 } })
        : Bodies.rectangle(hazard.x, hazard.y, hazard.type === 'lava' ? hazard.size * 1.8 : hazard.size * 1.8, hazard.type === 'crusher' ? hazard.size * 1.6 : hazard.size, { isStatic: true, isSensor: true, collisionFilter: { category: 0x0004, mask: 0x0002 | 0x0008 } });
      this.tag(body, 'hazard', { index, type: hazard.type }); this.addBody(body);
      this.hazardObjects.push({ ...hazard, body, originX: hazard.x, originY: hazard.y, isSaw });
    });
    // Puzzle objects, movable props and rope systems.
    this.level.objects.forEach((object, index) => {
      if (object.type === 'crate' || object.type === 'counterweight' || object.type === 'ice-block') {
        const size = object.size || 34;
        const body = Bodies.rectangle(object.x, object.y, size, size, { density: this.character.mass * .002, friction: object.type === 'ice-block' ? .035 : .82, frictionAir: .012, restitution: object.type === 'ice-block' ? .02 : .08, chamfer: { radius: 5 }, collisionFilter: { category: 0x0008, mask: 0x0001 | 0x0002 | 0x0004 | 0x0008 | 0x0010 } });
        this.tag(body, 'crate', { index, type: object.type }); this.addBody(body);
        this.gameObjects.push({ ...object, body });
      } else if (object.type === 'barrel') {
        const body = Bodies.circle(object.x, object.y, object.radius || 18, { density: .0022, friction: .62, frictionAir: .012, restitution: .18, collisionFilter: { category: 0x0008, mask: 0x0001 | 0x0002 | 0x0004 | 0x0008 | 0x0010 } });
        this.tag(body, 'crate', { index, type: 'barrel' }); this.addBody(body);
        this.gameObjects.push({ ...object, body });
      } else if (object.type === 'spring') {
        const body = Bodies.rectangle(object.x, object.y, object.w || 64, object.h || 16, { isStatic: true, isSensor: true, collisionFilter: { category: 0x0010, mask: 0x0002 } });
        this.tag(body, 'spring', { index }); this.addBody(body);
        this.gameObjects.push({ ...object, body });
      } else if (object.type === 'cart') {
        const chassis = Bodies.rectangle(object.x, object.y, object.w, object.h, { density: .0018, friction: .8, frictionAir: .015, chamfer: { radius: 4 }, collisionFilter: { category: 0x0008, mask: 0x0001 | 0x0002 | 0x0004 | 0x0008 | 0x0010 } });
        const wheelOptions = { density: .0025, friction: 1.25, restitution: .12, collisionFilter: { category: 0x0008, mask: 0x0001 | 0x0002 | 0x0004 | 0x0008 } };
        const leftWheel = Bodies.circle(object.x - object.w * .31, object.y + object.h * .65, 12, wheelOptions);
        const rightWheel = Bodies.circle(object.x + object.w * .31, object.y + object.h * .65, 12, wheelOptions);
        this.tag(chassis, 'cart', { index }); this.tag(leftWheel, 'cartWheel', { index }); this.tag(rightWheel, 'cartWheel', { index });
        const leftJoint = Constraint.create({ bodyA: chassis, bodyB: leftWheel, pointA: { x: -object.w * .31, y: object.h * .55 }, pointB: { x: 0, y: 0 }, length: 0, stiffness: .9, damping: .18 });
        const rightJoint = Constraint.create({ bodyA: chassis, bodyB: rightWheel, pointA: { x: object.w * .31, y: object.h * .55 }, pointB: { x: 0, y: 0 }, length: 0, stiffness: .9, damping: .18 });
        this.addBody([chassis, leftWheel, rightWheel, leftJoint, rightJoint]);
        this.gameObjects.push({ ...object, body: chassis, wheels: [leftWheel, rightWheel], constraints: [leftJoint, rightJoint] });
      } else if (object.type === 'cart') {
      const body = object.body;
      ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
      ctx.fillStyle = '#9a7352'; ctx.strokeStyle = '#3a4848'; ctx.lineWidth = 3; roundedRect(ctx, -object.w / 2, -object.h / 2, object.w, object.h, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#e7c28a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-object.w / 2 + 9, -3); ctx.lineTo(object.w / 2 - 9, -3); ctx.stroke(); ctx.restore();
      object.wheels.forEach(wheel => { ctx.beginPath(); ctx.fillStyle = '#293c41'; ctx.strokeStyle = '#a5b8b2'; ctx.lineWidth = 3; ctx.arc(wheel.position.x, wheel.position.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.strokeStyle = '#e2e8da'; ctx.lineWidth = 2; ctx.moveTo(wheel.position.x - 5, wheel.position.y); ctx.lineTo(wheel.position.x + 5, wheel.position.y); ctx.moveTo(wheel.position.x, wheel.position.y - 5); ctx.lineTo(wheel.position.x, wheel.position.y + 5); ctx.stroke(); });
    } else if (object.type === 'barrel') {
      const body = object.body; ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
      ctx.fillStyle = '#c67842'; ctx.strokeStyle = '#583b2d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, object.radius || 18, (object.radius || 18) * .88, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f4ce8b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, object.radius || 18, (object.radius || 18) * .62, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-15, -4); ctx.lineTo(15, -4); ctx.moveTo(-15, 4); ctx.lineTo(15, 4); ctx.stroke(); ctx.restore();
    } else if (object.type === 'spring') {
      ctx.save(); ctx.translate(object.x, object.y); ctx.fillStyle = '#dbe8db'; ctx.strokeStyle = '#465d59'; ctx.lineWidth = 3; roundedRect(ctx, -(object.w || 64) / 2, -6, object.w || 64, 14, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffcf72'; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = -22 + i * 11; ctx.lineTo(x, i % 2 ? -20 : -8); } ctx.stroke(); ctx.restore();
    } else if (object.type === 'switch') {
        const body = Bodies.rectangle(object.x, object.y, 48, 15, { isStatic: true, isSensor: true, collisionFilter: { category: 0x0010, mask: 0x0002 | 0x0008 } });
        this.tag(body, 'switch', { index }); this.addBody(body);
        this.gameObjects.push({ ...object, body, active: false });
      } else if (object.type === 'lever') {
        this.gameObjects.push({ ...object, active: false });
      } else if (object.type === 'rope') {
        const bob = Bodies.circle(object.x, object.y + object.length, 10, { density: .0015, frictionAir: .008, restitution: .08, collisionFilter: { category: 0x0008, mask: 0x0001 | 0x0002 } });
        this.tag(bob, 'ropeBob', { index }); this.addBody(bob);
        const constraint = Constraint.create({ pointA: { x: object.x, y: object.y }, bodyB: bob, pointB: { x: 0, y: 0 }, length: object.length, stiffness: .94, damping: .12 });
        this.addBody(constraint);
        this.ropes.push({ ...object, anchor: { x: object.x, y: object.y }, bob, constraint });
      } else if (object.type === 'moving-platform') {
        const body = Bodies.rectangle(object.x, object.y, object.w, object.h, { isStatic: true, friction: .9, collisionFilter: { category: 0x0001, mask: 0x0002 | 0x0008 } });
        this.tag(body, 'platform', { moving: true, index }); this.addBody(body);
        this.gameObjects.push({ ...object, body, originX: object.x, originY: object.y });
      }
    });
    // Collectibles.
    this.level.collectibles.forEach((item, index) => {
      const radius = item.type === 'star' ? 13 : 9;
      const body = Bodies.circle(item.x, item.y, radius, { isStatic: true, isSensor: true, collisionFilter: { category: 0x0020, mask: 0x0002 } });
      this.tag(body, 'pickup', { itemType: item.type, itemId: item.id, index }); this.addBody(body);
      this.pickupBodies.push({ ...item, body, baseY: item.y, phase: index * .7 });
    });
    // Air bubbles in the deep-water world.
    if (this.level.underwater) {
      for (let i = 0; i < 4; i++) {
        const x = 350 + i * ((this.level.width - 650) / 3);
        const y = 240 + (i % 2) * 105;
        const body = Bodies.circle(x, y, 12, { isStatic: true, isSensor: true, collisionFilter: { category: 0x0020, mask: 0x0002 } });
        this.tag(body, 'pickup', { itemType: 'air', itemId: `air${i}`, index: i }); this.addBody(body);
        this.pickupBodies.push({ type: 'air', x, y, id: `air${i}`, body, baseY: y, phase: i * .9 });
      }
    }
    // Exit gate is physical while its linked puzzle is unresolved.
    if (!this.gateOpen) {
      this.gateBody = Bodies.rectangle(this.level.finish.x - 28, this.level.groundY - 67, 22, 134, { isStatic: true, friction: .4, collisionFilter: { category: 0x0001, mask: 0x0002 | 0x0008 } });
      this.tag(this.gateBody, 'gate'); this.addBody(this.gateBody);
    }
    // Checkpoints, finish and hero.
    this.createPlayer(this.checkpoint.x, this.checkpoint.y);
  }

  createPlayer(x, y) {
    const { Bodies, Body, Constraint } = MATTER;
    const group = Body.nextGroup(true);
    const common = { density: .0018 * this.character.mass, friction: .68, frictionAir: this.level.underwater ? .035 : .018, restitution: .04, collisionFilter: { group, category: 0x0002, mask: 0x0001 | 0x0004 | 0x0008 | 0x0010 | 0x0020 } };
    const makeRect = (name, px, py, w, h, color, chamfer = 5) => {
      const body = Bodies.rectangle(px, py, w, h, { ...common, chamfer: { radius: chamfer } });
      this.tag(body, 'player', { part: name, color }); return body;
    };
    const pelvis = makeRect('pelvis', x, y - 12, 30, 20, this.character.color, 6);
    const torso = makeRect('torso', x, y - 39, 29, 34, this.character.color, 7);
    const neck = makeRect('neck', x, y - 64, 11, 15, this.character.accent, 4);
    const head = Bodies.circle(x, y - 86, 16, { ...common, friction: .45, restitution: .08 });
    this.tag(head, 'player', { part: 'head', color: this.character.color });
    const leftUpperArm = makeRect('leftUpperArm', x - 23, y - 39, 12, 25, this.character.color, 5);
    const leftForearm = makeRect('leftForearm', x - 30, y - 15, 11, 23, this.character.accent, 5);
    const rightUpperArm = makeRect('rightUpperArm', x + 23, y - 39, 12, 25, this.character.color, 5);
    const rightForearm = makeRect('rightForearm', x + 30, y - 15, 11, 23, this.character.accent, 5);
    const leftUpperLeg = makeRect('leftUpperLeg', x - 9, y + 12, 14, 27, this.character.color, 5);
    const leftLowerLeg = makeRect('leftLowerLeg', x - 10, y + 39, 13, 26, this.character.accent, 5);
    const rightUpperLeg = makeRect('rightUpperLeg', x + 9, y + 12, 14, 27, this.character.color, 5);
    const rightLowerLeg = makeRect('rightLowerLeg', x + 10, y + 39, 13, 26, this.character.accent, 5);
    const parts = { head, neck, torso, pelvis, leftUpperArm, leftForearm, rightUpperArm, rightForearm, leftUpperLeg, leftLowerLeg, rightUpperLeg, rightLowerLeg };
    const links = [];
    const link = (a, b, pointA, pointB, stiffness = .86, damping = .16) => links.push(Constraint.create({ bodyA: a, bodyB: b, pointA, pointB, length: 0, stiffness, damping }));
    link(pelvis, torso, { x: 0, y: -9 }, { x: 0, y: 16 }, .92, .18);
    link(torso, neck, { x: 0, y: -16 }, { x: 0, y: 7 }, .92, .17);
    link(neck, head, { x: 0, y: -7 }, { x: 0, y: 14 }, .84, .14);
    link(torso, leftUpperArm, { x: -13, y: -10 }, { x: 0, y: -10 }, .78, .16);
    link(leftUpperArm, leftForearm, { x: 0, y: 12 }, { x: 0, y: -11 }, .82, .16);
    link(torso, rightUpperArm, { x: 13, y: -10 }, { x: 0, y: -10 }, .78, .16);
    link(rightUpperArm, rightForearm, { x: 0, y: 12 }, { x: 0, y: -11 }, .82, .16);
    link(pelvis, leftUpperLeg, { x: -9, y: 8 }, { x: 0, y: -12 }, .9, .18);
    link(leftUpperLeg, leftLowerLeg, { x: 0, y: 13 }, { x: 0, y: -12 }, .86, .17);
    link(pelvis, rightUpperLeg, { x: 9, y: 8 }, { x: 0, y: -12 }, .9, .18);
    link(rightUpperLeg, rightLowerLeg, { x: 0, y: 13 }, { x: 0, y: -12 }, .86, .17);
    MATTER.World.add(this.world, [...Object.values(parts), ...links]);
    this.player = { ...parts, parts: Object.values(parts), links, entities: [...Object.values(parts), ...links], pelvis, torso, head, leftLowerLeg, rightLowerLeg };
    this.grounded = false;
  }

  bindPhysicsEvents() {
    MATTER.Events.on(this.engine, 'collisionStart', (event) => {
      for (const pair of event.pairs) this.handleCollision(pair.bodyA, pair.bodyB, true);
    });
    MATTER.Events.on(this.engine, 'collisionActive', (event) => {
      for (const pair of event.pairs) this.handleCollision(pair.bodyA, pair.bodyB, false);
    });
  }

  handleCollision(a, b, isStart) {
    if (!a?.plugin?.role || !b?.plugin?.role) return;
    const playerBody = a.plugin.role === 'player' ? a : b.plugin.role === 'player' ? b : null;
    const other = playerBody === a ? b : playerBody === b ? a : null;
    if (playerBody && other) {
      if (other.plugin.role === 'platform' && playerBody.velocity.y >= -1 && ['leftLowerLeg', 'rightLowerLeg', 'leftUpperLeg', 'rightUpperLeg', 'pelvis'].includes(playerBody.plugin.part)) this.grounded = true;
      if (other.plugin.role === 'hazard') {
        const hazard = this.hazardObjects.find(item => item.body === other);
        if (hazard && isLethalHazardContact({ type: hazard.type, playerY: playerBody.position.y, hazardY: other.position.y, size: hazard.size })) this.killPlayer('TRAP HIT');
      }
      if (other.plugin.role === 'pickup' && isStart) this.collectPickup(other);
    }
    const crate = ['crate', 'cart'].includes(a.plugin.role) ? a : ['crate', 'cart'].includes(b.plugin.role) ? b : null;
    const sw = a.plugin.role === 'switch' ? a : b.plugin.role === 'switch' ? b : null;
    if (crate && sw) this.activateSwitch();
    if (playerBody && other?.plugin?.role === 'spring' && isStart && ['leftLowerLeg', 'rightLowerLeg', 'leftUpperLeg', 'rightUpperLeg', 'pelvis'].includes(playerBody.plugin.part)) {
      MATTER.Body.setVelocity(this.player.pelvis, { x: this.player.pelvis.velocity.x, y: -13.5 * this.character.jump });
      this.grounded = false; this.addBurst(other.position.x, other.position.y, '#ffe080', 12); playTone(690, .11, 'triangle'); showToast('SPRING BOOST!');
    }
  }

  collectPickup(body) {
    const id = body.plugin.itemId;
    if (this.collected.has(id)) return;
    this.collected.add(id);
    MATTER.World.remove(this.world, body);
    const kind = body.plugin.itemType;
    if (kind === 'coin') { this.runCoins += 5; playTone(880, .07, 'triangle', .025); }
    else if (kind === 'star') { this.runStars++; playTone(1120, .13, 'sine', .035); }
    else if (kind === 'air') { this.oxygen = Math.min(100, this.oxygen + 32); playTone(740, .1, 'sine'); showToast('AIR RESTORED +32%'); }
    this.updateHUD();
    this.addBurst(body.position.x, body.position.y, kind === 'star' ? '#ffdb75' : '#68e2cb', 9);
  }

  activateSwitch() {
    this.switchActivated = true;
    this.gameObjects.filter(object => object.type === 'switch').forEach(object => { object.active = true; });
    if (this.doubleSwitch && !this.leverActivated) { showToast('PRESSURE PLATE ON · ACTIVATE THE LEVER'); return; }
    this.activateGate(this.doubleSwitch ? 'BOTH SWITCHES SET · EXIT OPEN' : 'PRESSURE PLATE · EXIT OPEN');
  }

  activateGate(message = 'GATE OPEN') {
    if (this.gateOpen) return;
    this.gateOpen = true;
    if (this.gateBody) { MATTER.World.remove(this.world, this.gateBody); this.gateBody = null; }
    this.gameObjects.forEach(object => { if (object.type === 'switch' || object.type === 'lever') object.active = true; });
    showToast(message);
    playTone(520, .18, 'triangle'); vibrate(35);
    this.addBurst(this.level.finish.x - 28, this.level.groundY - 95, '#6ce5c5', 18);
  }

  interact() {
    if (!this.player || this.paused) return;
    const lever = this.gameObjects.find(object => object.type === 'lever' && !object.active);
    if (lever && Math.hypot(this.player.pelvis.position.x - lever.x, this.player.pelvis.position.y - lever.y) < 75) {
      lever.active = true; this.leverActivated = true;
      if (this.doubleSwitch && !this.switchActivated) showToast('LEVER SET · NOW PRESS THE FLOOR PLATE');
      else this.activateGate(this.doubleSwitch ? 'BOTH SWITCHES SET · EXIT OPEN' : 'LEVER ACTIVATED · GATE OPEN');
      return;
    }
    const crate = this.gameObjects.find(object => ['crate', 'cart', 'barrel', 'ice-block'].includes(object.type));
    if (crate && Math.hypot(this.player.pelvis.position.x - crate.body.position.x, this.player.pelvis.position.y - crate.body.position.y) < 70) {
      this.toggleGrab(crate.body); return;
    }
    showToast('MOVE CLOSER TO A LEVER OR OBJECT');
  }

  toggleGrab(target = null) {
    if (this.grabConstraint) {
      MATTER.World.remove(this.world, this.grabConstraint);
      this.grabConstraint = null; this.grabTarget = null;
      showToast('RELEASED'); return;
    }
    const px = this.player.pelvis.position.x, py = this.player.pelvis.position.y;
    let candidates = this.ropes.map(rope => ({ body: rope.bob, d: Math.hypot(rope.bob.position.x - px, rope.bob.position.y - py), type: 'rope' }));
    this.gameObjects.filter(object => ['crate', 'cart', 'barrel', 'ice-block'].includes(object.type)).forEach(object => candidates.push({ body: object.body, d: Math.hypot(object.body.position.x - px, object.body.position.y - py), type: 'crate' }));
    if (target) candidates = [{ body: target, d: Math.hypot(target.position.x - px, target.position.y - py), type: 'crate' }];
    const nearest = candidates.sort((a, b) => a.d - b.d)[0];
    if (!nearest || nearest.d > 80) { showToast('NO ROPE OR CRATE IN REACH'); return; }
    this.grabTarget = nearest.body;
    this.grabConstraint = MATTER.Constraint.create({ bodyA: this.player.torso, bodyB: nearest.body, pointA: { x: 0, y: 7 }, pointB: { x: 0, y: 0 }, length: nearest.type === 'rope' ? 22 : 31, stiffness: .68, damping: .19 });
    MATTER.World.add(this.world, this.grabConstraint);
    showToast(nearest.type === 'rope' ? 'ROPE GRABBED · SWING!' : 'CRATE GRABBED');
    playTone(560, .06, 'triangle');
  }

  killPlayer(reason) {
    if (this.deadUntil || this.won || this.paused) return;
    this.deaths++;
    this.deadUntil = performance.now() + 750;
    this.input.left = this.input.right = false;
    this.input.jumpQueued = false;
    showToast(reason, 900);
    playTone(130, .16, 'sawtooth', .025); vibrate(70);
    this.addBurst(this.player.pelvis.position.x, this.player.pelvis.position.y, '#ff876e', 15);
  }

  respawn() {
    if (this.grabConstraint) MATTER.World.remove(this.world, this.grabConstraint);
    this.grabConstraint = null; this.grabTarget = null;
    MATTER.World.remove(this.world, this.player.entities);
    this.createPlayer(this.checkpoint.x, this.checkpoint.y);
    if (this.level.underwater) this.oxygen = Math.max(this.oxygen, 38);
    this.deadUntil = 0;
    this.camera.x = Math.max(0, this.checkpoint.x - this.view.width * .3);
    showToast(this.checkpointIndex ? 'BACK AT CHECKPOINT' : 'TRY A DIFFERENT ROUTE');
  }

  restart() { startLevel(this.level.id); }
  pause() { if (this.won || this.deadUntil || this.paused) return; this.paused = true; showPaused(); updateRotateHint(); }
  resume() { this.paused = false; closeScreen(); this.lastTime = performance.now(); this.accumulator = 0; updateRotateHint(); }

  updateInput(dt) {
    const player = this.player;
    if (!player || this.deadUntil) return;
    const direction = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const force = .014 * this.character.speed * (this.level.underwater ? .82 : 1);
    if (direction) {
      MATTER.Body.applyForce(player.pelvis, player.pelvis.position, { x: direction * force, y: 0 });
      MATTER.Body.applyForce(player.torso, player.torso.position, { x: direction * force * .44, y: 0 });
      // Alternating leg drive: lift one knee while the opposite foot pushes against the ground.
      // This adds a visible walking gait while retaining fully simulated joints.
      const gait = Math.sin(performance.now() * .012) * direction;
      const leftLift = Math.max(0, gait), rightLift = Math.max(0, -gait);
      const driveLeg = (upper, lower, lift) => {
        MATTER.Body.applyForce(upper, { x: upper.position.x + direction * 5, y: upper.position.y }, { x: direction * .0017, y: -.0022 * lift });
        MATTER.Body.applyForce(lower, { x: lower.position.x + direction * 4, y: lower.position.y }, { x: direction * .0012, y: -.0014 * lift });
      };
      driveLeg(player.leftUpperLeg, player.leftLowerLeg, leftLift);
      driveLeg(player.rightUpperLeg, player.rightLowerLeg, rightLift);
      if (Math.abs(player.pelvis.velocity.x) > 5.4 * this.character.speed) MATTER.Body.setVelocity(player.pelvis, { x: Math.sign(player.pelvis.velocity.x) * 5.4 * this.character.speed, y: player.pelvis.velocity.y });
    }
    if (this.level.underwater) {
      player.parts.forEach(part => MATTER.Body.applyForce(part, part.position, { x: -part.velocity.x * .0008, y: -.0015 + (this.input.down ? .0035 : 0) }));
      if (this.input.jumpQueued) MATTER.Body.applyForce(player.pelvis, player.pelvis.position, { x: 0, y: -.036 * this.character.jump });
    }
    if (this.input.jumpQueued) {
      if (this.grabConstraint && this.grabTarget?.plugin?.role === 'ropeBob') {
        // Pull the articulated body upward along the held rope.
        MATTER.Body.applyForce(player.torso, player.torso.position, { x: 0, y: -.028 * this.character.jump });
        MATTER.Body.applyForce(player.pelvis, player.pelvis.position, { x: 0, y: -.018 * this.character.jump });
      } else if (this.grabConstraint) { MATTER.World.remove(this.world, this.grabConstraint); this.grabConstraint = null; this.grabTarget = null; }
      else if (this.grounded || this.level.underwater) {
        const vy = this.level.underwater ? -4.5 : -10.5 * this.character.jump;
        MATTER.Body.setVelocity(player.pelvis, { x: player.pelvis.velocity.x, y: vy });
        MATTER.Body.setVelocity(player.torso, { x: player.torso.velocity.x, y: Math.min(player.torso.velocity.y, vy * .76) });
        this.grounded = false;
        this.addBurst(player.pelvis.position.x, player.pelvis.position.y + 28, this.level.underwater ? '#7be9e4' : '#e9f2d1', 5);
        playTone(350, .07, 'triangle');
      }
      this.input.jumpQueued = false;
    }
    // Gentle posture assistance preserves a readable silhouette without replacing joint physics.
    const stabilizer = Math.max(-.004, Math.min(.004, -player.torso.angle * .00028 - player.torso.angularVelocity * .00009));
    MATTER.Body.applyForce(player.torso, { x: player.torso.position.x + 15, y: player.torso.position.y }, { x: 0, y: stabilizer });
    const pelvisStabilizer = Math.max(-.0025, Math.min(.0025, -player.pelvis.angle * .00018 - player.pelvis.angularVelocity * .00006));
    MATTER.Body.applyForce(player.pelvis, { x: player.pelvis.position.x + 13, y: player.pelvis.position.y }, { x: 0, y: pelvisStabilizer });
    if (this.input.down && !this.level.underwater && this.grabConstraint) MATTER.Body.applyForce(player.pelvis, player.pelvis.position, { x: 0, y: .02 });
  }

  updateWorld(dt) {
    const t = performance.now() / 1000;
    this.hazardObjects.forEach(hazard => {
      const body = hazard.body;
      if (hazard.type === 'crusher' || hazard.type === 'icefall') {
        MATTER.Body.setPosition(body, { x: hazard.originX, y: hazard.originY + Math.sin(t * hazard.speed + hazard.phase * 6) * hazard.range * .45 });
      } else if (hazard.type === 'saw' || hazard.type === 'urchin' || hazard.type === 'mine' || hazard.type === 'pendulum' || hazard.type === 'current') {
        MATTER.Body.setPosition(body, { x: hazard.originX + Math.sin(t * hazard.speed + hazard.phase * 6) * hazard.range, y: hazard.originY + (hazard.type === 'pendulum' ? Math.sin(t * hazard.speed) * 18 : 0) });
      }
    });
    this.gameObjects.forEach(object => {
      if (object.type === 'moving-platform') {
        MATTER.Body.setPosition(object.body, { x: object.originX + Math.sin(t * object.speed) * object.range, y: object.originY + Math.sin(t * object.speed * .7) * 28 });
      }
    });
    this.pickupBodies.forEach(item => {
      if (!this.collected.has(item.id)) MATTER.Body.setPosition(item.body, { x: item.x, y: item.baseY + Math.sin(t * 2.1 + item.phase) * 5 });
    });
    if (this.level.underwater) {
      this.oxygen -= dt * .18;
      if (this.oxygen <= 0) this.killPlayer('OUT OF AIR');
      // Gentle current in deep blue channels.
      this.player.parts.forEach(part => MATTER.Body.applyForce(part, part.position, { x: Math.sin(t * .8) * .0008, y: 0 }));
    }
    // A crate placed on the pressure plate activates the linked exit.
    const switchObj = this.gameObjects.find(object => object.type === 'switch');
    const crateObj = this.gameObjects.find(object => ['crate', 'cart', 'barrel', 'ice-block'].includes(object.type));
    if (switchObj && crateObj && !this.gateOpen) {
      const dx = Math.abs(crateObj.body.position.x - switchObj.x);
      const dy = Math.abs(crateObj.body.position.y - switchObj.y);
      if (dx < 31 && dy < 40) this.activateSwitch();
    }
    // Checkpoint activation.
    const x = this.player.pelvis.position.x;
    if (this.checkpointIndex < this.level.checkpoints.length && x >= this.level.checkpoints[this.checkpointIndex]) {
      this.checkpointIndex++;
      this.checkpoint = { x: this.level.checkpoints[this.checkpointIndex - 1], y: this.level.start.y };
      showToast(`CHECKPOINT ${this.checkpointIndex} SAVED`); playTone(670, .12, 'triangle');
      this.addBurst(this.checkpoint.x, this.level.groundY - 45, '#6fe1b8', 12);
    }
    if (this.player.pelvis.position.y > this.level.height + 80) this.killPlayer('FELL INTO THE VOID');
    if (!this.gateOpen && this.player.pelvis.position.x > this.level.finish.x - 105) showToast('FIND THE SWITCH OR LEVER TO OPEN THE EXIT', 900);
    if (this.gateOpen && this.player.pelvis.position.x > this.level.finish.x + 8) this.complete();
  }

  complete() {
    if (this.won) return;
    this.won = true;
    const time = Math.max(1, Math.round((performance.now() - this.levelStart) / 1000));
    const target = Math.max(55, Math.round(this.level.width / 12));
    const stars = calculateStars({ elapsedSeconds: time, deaths: this.deaths, collectiblesFound: this.runStars + this.runCoins / 5, targetSeconds: target });
    progress = completeLevel(progress, this.level.id, { stars, elapsedSeconds: time, deaths: this.deaths, coins: this.runCoins });
    // Earn a small bonus for a clear and allow the next world to unlock naturally.
    progress.coins += stars * 3;
    saveProgress();
    this.paused = true;
    updateRotateHint();
    playTone(740, .14, 'triangle'); setTimeout(() => playTone(990, .18, 'triangle'), 120); vibrate([35, 35, 60]);
    showVictory({ stars, time, coins: this.runCoins, deaths: this.deaths, levelName: this.level.name, worldId: this.level.worldId });
  }

  updateHUD() {
    $('#hudWorld').textContent = this.level.worldShort;
    $('#hudLevel').textContent = String(this.level.localId).padStart(2, '0');
    $('#hudCoins').textContent = String(this.runCoins);
    $('#hudStars').textContent = String(this.runStars);
    const p = Math.min(100, Math.max(0, this.player ? this.player.pelvis.position.x / this.level.finish.x * 100 : 0));
    $('#progressFill').style.width = `${p}%`;
    $('#progressLabel').textContent = this.level.underwater ? `OXYGEN ${Math.max(0, Math.round(this.oxygen))}%` : `${Math.round(p)}% TO FINISH`;
  }

  addBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3.5;
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1, life: .65 + Math.random() * .4, max: .9, size: 2 + Math.random() * 3, color });
    }
  }

  updateParticles(dt) {
    this.particles = this.particles.filter(p => p.life > 0);
    this.particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .08; p.life -= dt; });
  }

  drawBackground(width, height) {
    const theme = this.level.theme;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, theme.sky); gradient.addColorStop(1, theme.mid);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
    const parallax = this.camera.x * .18;
    ctx.save();
    ctx.translate(-(parallax % (width * 1.7)), 0);
    const drawHill = (offset, baseY, amp, color, scale = 1) => {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-width, height);
      for (let x = -width; x <= width * 2; x += 12) {
        const y = baseY + Math.sin((x + offset) * .004 * scale) * amp + Math.sin((x + offset) * .009 * scale) * amp * .22;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width * 2, height); ctx.closePath(); ctx.fill();
    };
    drawHill(120, height * .57, 34, theme.far, .75);
    drawHill(30, height * .68, 25, theme.mid, 1.05);
    ctx.restore();
    // Sky details: clouds, distant lights or underwater sunbeams.
    if (this.level.underwater) {
      ctx.fillStyle = 'rgba(145,244,235,.09)';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(width * (i / 5), 0); ctx.lineTo(width * (i / 5 + .18), 0); ctx.lineTo(width * (i / 5 + .3), height * .75); ctx.lineTo(width * (i / 5 + .12), height * .75); ctx.fill(); }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 279 - this.camera.x * .08) % (width + 180) + width + 180) % (width + 180) - 90;
        const y = 54 + (i % 2) * 36;
        ctx.beginPath(); ctx.ellipse(x, y, 29, 8, 0, 0, Math.PI * 2); ctx.ellipse(x + 18, y - 5, 20, 11, 0, 0, Math.PI * 2); ctx.ellipse(x - 17, y - 2, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawPlatform(body) {
    const vertices = body.vertices;
    const p = this.level.platforms[body.plugin.index];
    ctx.save();
    ctx.beginPath(); vertices.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)); ctx.closePath();
    if (p?.kind === 'ground') {
      ctx.fillStyle = this.level.theme.ground; ctx.fill();
      ctx.fillStyle = this.level.theme.accent; ctx.fillRect(p.x, p.y, p.w, 7);
      ctx.globalAlpha = .16; ctx.fillStyle = '#071516';
      for (let x = p.x + 20; x < p.x + p.w; x += 53) { ctx.fillRect(x, p.y + 30, 2, p.h - 30); }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(5,25,20,.2)'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.fillStyle = this.level.worldId === 2 || this.level.worldId === 3 ? '#647a7b' : this.level.theme.ground;
      ctx.fill(); ctx.fillStyle = this.level.theme.accent; ctx.fillRect(body.bounds.min.x + 3, body.bounds.min.y, Math.max(0, body.bounds.max.x - body.bounds.min.x - 6), 4);
      ctx.strokeStyle = 'rgba(6,23,24,.34)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }

  drawHazard(hazard, t) {
    const x = hazard.body.position.x, y = hazard.body.position.y, s = hazard.size;
    ctx.save();
    if (hazard.type === 'saw' || hazard.type === 'mine' || hazard.type === 'urchin') {
      const r = s * .56;
      ctx.translate(x, y); ctx.rotate(t * 2.7 * hazard.speed + hazard.phase);
      ctx.fillStyle = '#d6dce0'; ctx.strokeStyle = '#394a50'; ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(r - 3, -6); ctx.lineTo(r + 12, -4); ctx.lineTo(r + 12, 4); ctx.lineTo(r - 3, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = '#9eafb5'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * .35, 0, Math.PI * 2); ctx.fillStyle = '#3b555e'; ctx.fill();
    } else if (hazard.type === 'lava' || hazard.type === 'fire') {
      ctx.fillStyle = '#ed5036'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.1, s * .45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffbd55'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - s + i * s * .55, y + 4); ctx.quadraticCurveTo(x - s * .8 + i * s * .55, y - s * (.5 + Math.sin(t * 4 + i) * .18), x - s * .55 + i * s * .55, y + 4); ctx.fill(); }
    } else if (hazard.type === 'spikes' || hazard.type === 'coral') {
      ctx.fillStyle = '#e86b62'; ctx.strokeStyle = '#853e47'; ctx.lineWidth = 2;
      const count = 4; ctx.beginPath(); ctx.moveTo(x - s, y + 12);
      for (let i = 0; i < count; i++) { const sx = x - s + i * (s * 2 / count); ctx.lineTo(sx + s / count, y - 20); ctx.lineTo(sx + s * 2 / count, y + 12); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hazard.type === 'crusher' || hazard.type === 'icefall') {
      ctx.fillStyle = hazard.type === 'icefall' ? '#b8e5f4' : '#4c5d62'; ctx.strokeStyle = '#293c41'; ctx.lineWidth = 3;
      roundedRect(ctx, x - s * .9, y - s * .65, s * 1.8, s * 1.3, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hazard.type === 'icefall' ? '#e9fdff' : '#d1a45d'; ctx.fillRect(x - s * .7, y - s * .5, s * 1.4, 5);
    } else {
      ctx.fillStyle = '#ed795d'; ctx.beginPath(); ctx.arc(x, y, s * .56, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe2b0'; ctx.beginPath(); ctx.arc(x - 6, y - 6, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawObject(object, t) {
    if (object.type === 'crate' || object.type === 'counterweight' || object.type === 'ice-block') {
      const body = object.body; const angle = body.angle;
      ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(angle);
      const size = object.size || 34;
      const grd = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
      grd.addColorStop(0, object.type === 'counterweight' ? '#9aabb0' : object.type === 'ice-block' ? '#d3f6ff' : '#c88a4f'); grd.addColorStop(1, object.type === 'counterweight' ? '#4f696e' : object.type === 'ice-block' ? '#78bdd2' : '#815333');
      ctx.fillStyle = grd; ctx.strokeStyle = '#493d32'; ctx.lineWidth = 3; roundedRect(ctx, -size / 2, -size / 2, size, size, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = object.type === 'ice-block' ? 'rgba(255,255,255,.55)' : 'rgba(255,228,173,.44)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-size / 2 + 5, -size / 2 + 5); ctx.lineTo(size / 2 - 5, size / 2 - 5); ctx.moveTo(size / 2 - 5, -size / 2 + 5); ctx.lineTo(-size / 2 + 5, size / 2 - 5); ctx.stroke();
      ctx.restore();
    } else if (object.type === 'cart') {
      const body = object.body;
      ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
      ctx.fillStyle = '#9a7352'; ctx.strokeStyle = '#3a4848'; ctx.lineWidth = 3; roundedRect(ctx, -object.w / 2, -object.h / 2, object.w, object.h, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#e7c28a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-object.w / 2 + 9, -3); ctx.lineTo(object.w / 2 - 9, -3); ctx.stroke(); ctx.restore();
      object.wheels.forEach(wheel => { ctx.beginPath(); ctx.fillStyle = '#293c41'; ctx.strokeStyle = '#a5b8b2'; ctx.lineWidth = 3; ctx.arc(wheel.position.x, wheel.position.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.strokeStyle = '#e2e8da'; ctx.lineWidth = 2; ctx.moveTo(wheel.position.x - 5, wheel.position.y); ctx.lineTo(wheel.position.x + 5, wheel.position.y); ctx.moveTo(wheel.position.x, wheel.position.y - 5); ctx.lineTo(wheel.position.x, wheel.position.y + 5); ctx.stroke(); });
    } else if (object.type === 'barrel') {
      const body = object.body; ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
      ctx.fillStyle = '#c67842'; ctx.strokeStyle = '#583b2d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, object.radius || 18, (object.radius || 18) * .88, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f4ce8b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, object.radius || 18, (object.radius || 18) * .62, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-15, -4); ctx.lineTo(15, -4); ctx.moveTo(-15, 4); ctx.lineTo(15, 4); ctx.stroke(); ctx.restore();
    } else if (object.type === 'spring') {
      ctx.save(); ctx.translate(object.x, object.y); ctx.fillStyle = '#dbe8db'; ctx.strokeStyle = '#465d59'; ctx.lineWidth = 3; roundedRect(ctx, -(object.w || 64) / 2, -6, object.w || 64, 14, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffcf72'; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = -22 + i * 11; ctx.lineTo(x, i % 2 ? -20 : -8); } ctx.stroke(); ctx.restore();
    } else if (object.type === 'switch') {
      ctx.save(); ctx.translate(object.x, object.y);
      ctx.fillStyle = object.active ? '#57dfb5' : '#de7559'; roundedRect(ctx, -25, -7, 50, 14, 5); ctx.fill();
      ctx.fillStyle = '#263f3e'; ctx.beginPath(); ctx.arc(0, -4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (object.type === 'lever') {
      ctx.save(); ctx.translate(object.x, object.y); ctx.fillStyle = '#667e80'; roundedRect(ctx, -13, -6, 26, 12, 4); ctx.fill();
      ctx.strokeStyle = object.active ? '#63e4bd' : '#ffb36e'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(object.active ? 12 : -5, object.active ? -34 : -31); ctx.stroke();
      ctx.restore();
    } else if (object.type === 'moving-platform') {
      const b = object.body; ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.fillStyle = '#677f83'; ctx.strokeStyle = '#253f43'; ctx.lineWidth = 3; roundedRect(ctx, -object.w / 2, -object.h / 2, object.w, object.h, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = this.level.theme.accent; ctx.fillRect(-object.w / 2 + 8, -object.h / 2, object.w - 16, 4); ctx.restore();
    }
  }

  drawPlayer() {
    if (!this.player || this.deadUntil) return;
    const p = this.player;
    const order = ['leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftUpperArm', 'rightUpperArm', 'leftForearm', 'rightForearm', 'pelvis', 'torso', 'neck', 'head'];
    order.forEach(name => {
      const body = p[name]; if (!body) return;
      ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
      if (body.circleRadius) {
        ctx.beginPath(); ctx.arc(0, 0, body.circleRadius, 0, Math.PI * 2);
        ctx.fillStyle = name === 'head' ? this.character.color : '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#16413d'; ctx.stroke();
        // Eyes and smile follow the real physics head angle.
        ctx.fillStyle = '#173d3b'; ctx.beginPath(); ctx.ellipse(-5, -2, 2.1, 3.2, -.1, 0, Math.PI * 2); ctx.ellipse(5, -2, 2.1, 3.2, .1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#173d3b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 4, 4, .18, Math.PI - .18); ctx.stroke();
      } else {
        const limbLengths = {
          neck: 15, leftUpperArm: 25, rightUpperArm: 25,
          leftForearm: 23, rightForearm: 23,
          leftUpperLeg: 27, rightUpperLeg: 27,
          leftLowerLeg: 26, rightLowerLeg: 26
        };
        const limbWidths = {
          neck: 11, leftUpperArm: 13, rightUpperArm: 13,
          leftForearm: 12, rightForearm: 12,
          leftUpperLeg: 16, rightUpperLeg: 16,
          leftLowerLeg: 14, rightLowerLeg: 14
        };
        const limbColor = body.plugin.color || this.character.color;
        if (limbLengths[name]) {
          // Soft, overlapping capsules replace the disconnected rectangular robot look.
          // Matter.js bodies and joints remain fully physical underneath this artwork.
          const length = limbLengths[name], width = limbWidths[name];
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.strokeStyle = '#16413d'; ctx.lineWidth = width + 4;
          ctx.beginPath(); ctx.moveTo(0, -length * .39); ctx.lineTo(0, length * .39); ctx.stroke();
          ctx.strokeStyle = limbColor; ctx.lineWidth = width;
          ctx.beginPath(); ctx.moveTo(0, -length * .39); ctx.lineTo(0, length * .39); ctx.stroke();
          ctx.fillStyle = limbColor;
          ctx.beginPath(); ctx.arc(0, -length * .39, width / 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, length * .39, width / 2, 0, Math.PI * 2); ctx.fill();
          if (name.includes('Lower') && name.includes('Leg')) {
            ctx.fillStyle = this.character.accent;
            roundedRect(ctx, -width * .52, length * .25, width * 1.05, 7, 4); ctx.fill();
          }
        } else {
          const verts = body.vertices;
          ctx.beginPath(); verts.forEach((v, i) => { const lx = v.x - body.position.x, ly = v.y - body.position.y; i ? ctx.lineTo(lx, ly) : ctx.moveTo(lx, ly); }); ctx.closePath();
          ctx.fillStyle = limbColor; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#16413d'; ctx.stroke();
          if (name === 'torso') {
            ctx.fillStyle = this.character.accent; roundedRect(ctx, -8, -3, 16, 9, 4); ctx.fill();
            ctx.fillStyle = '#f4d58a'; roundedRect(ctx, -4, -1, 8, 5, 2); ctx.fill();
          }
        }
      }
      ctx.restore();
    });
    // Soft ground shadow tracks the physical pelvis.
    ctx.save(); ctx.globalAlpha = .2; ctx.fillStyle = '#0b2020'; ctx.beginPath(); ctx.ellipse(p.pelvis.position.x, this.level.groundY + 4, 25, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  drawWorld() {
    const { width, height } = this.view;
    const t = performance.now() / 1000;
    this.drawBackground(width, height);
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    // Underwater surface and wave lines.
    if (this.level.underwater) {
      ctx.fillStyle = 'rgba(34,190,204,.1)'; ctx.fillRect(0, 0, this.level.width, this.level.groundY + 300);
      ctx.strokeStyle = 'rgba(159,255,240,.18)'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); for (let x = 0; x < this.level.width; x += 15) { const y = 70 + i * 16 + Math.sin(x * .012 + t * 1.3 + i) * 4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    }
    // Platforms.
    this.platformBodies.forEach(body => {
      if (body.plugin?.moving) return;
      this.drawPlatform(body);
    });
    // Hazards and props.
    this.hazardObjects.forEach(hazard => this.drawHazard(hazard, t));
    this.gameObjects.forEach(object => this.drawObject(object, t));
    // Rope systems.
    this.ropes.forEach(rope => {
      ctx.save(); ctx.strokeStyle = '#b7a17d'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(rope.anchor.x, rope.anchor.y); ctx.lineTo(rope.bob.position.x, rope.bob.position.y); ctx.stroke();
      ctx.fillStyle = '#e4d0a0'; ctx.beginPath(); ctx.arc(rope.anchor.x, rope.anchor.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#aa8960'; ctx.beginPath(); ctx.arc(rope.bob.position.x, rope.bob.position.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#594c3d'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    });
    // Collectibles.
    this.pickupBodies.forEach(item => {
      if (this.collected.has(item.id)) return;
      const x = item.body.position.x, y = item.body.position.y;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.7 + item.phase) * .12);
      if (item.type === 'coin') {
        ctx.fillStyle = '#ffd66f'; ctx.strokeStyle = '#a76a32'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 8, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#fff0ae'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
      } else if (item.type === 'star') {
        ctx.fillStyle = '#ffe080'; ctx.strokeStyle = '#b77b39'; ctx.lineWidth = 2; drawStar(ctx, 0, 0, 5, 13, 6); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(119,235,246,.22)'; ctx.strokeStyle = '#a7fcf0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-3, -3, 3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      }
      ctx.restore();
    });
    // Checkpoint marker.
    this.level.checkpoints.forEach((x, i) => {
      const active = i < this.checkpointIndex;
      ctx.save(); ctx.translate(x, this.level.groundY - 4); ctx.strokeStyle = active ? '#72e5bc' : '#e6f1e4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -66); ctx.stroke(); ctx.fillStyle = active ? '#65dfb7' : '#ffbd70'; ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(33, -57); ctx.lineTo(0, -46); ctx.closePath(); ctx.fill(); ctx.restore();
    });
    // Finish gate and banner.
    ctx.save();
    const fx = this.level.finish.x - 20, fy = this.level.groundY - 2;
    ctx.fillStyle = this.gateOpen ? '#3bc9a5' : '#77898b'; ctx.strokeStyle = '#203b3d'; ctx.lineWidth = 4; roundedRect(ctx, fx - 25, fy - 104, 50, 104, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#113b3a'; roundedRect(ctx, fx - 13, fy - 91, 26, 78, 6); ctx.fill();
    ctx.fillStyle = this.gateOpen ? '#a7ffe0' : '#ffb66d'; ctx.beginPath(); ctx.arc(fx, fy - 57, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#102a2d'; ctx.font = '800 10px Manrope'; ctx.textAlign = 'center'; ctx.fillText(this.gateOpen ? 'EXIT OPEN' : 'LOCKED', fx, fy - 115);
    ctx.restore();
    // Particle effects.
    this.particles.forEach(p => { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
    this.drawPlayer();
    ctx.restore();
  }

  draw() {
    const { width, height, dpr } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    this.drawWorld();
  }

  updateCamera() {
    const { width, height } = this.view;
    const targetX = Math.max(0, Math.min(this.level.width - width, this.player.pelvis.position.x - width * .36));
    const targetY = Math.max(0, Math.min(this.level.height - height, this.player.pelvis.position.y - height * .58));
    this.camera.x += (targetX - this.camera.x) * .085;
    this.camera.y += (targetY - this.camera.y) * .08;
  }

  loop(time) {
    if (!this.running) return;
    const frameDelta = Math.min(100, Math.max(0, time - (this.lastTime || time)));
    this.lastTime = time;
    if (!this.paused && !this.won) {
      if (this.deadUntil && performance.now() >= this.deadUntil) this.respawn();
      if (!this.deadUntil) {
        this.accumulator += frameDelta;
        let steps = 0;
        while (this.accumulator >= this.fixedStep && steps < 5) {
          // Read the previous step's grounded state before clearing it for new collisions.
          this.updateInput(this.fixedStep / 1000);
          this.grounded = false;
          MATTER.Engine.update(this.engine, this.fixedStep);
          this.updateWorld(this.fixedStep / 1000);
          this.updateParticles(this.fixedStep / 1000);
          this.elapsed += this.fixedStep / 1000;
          this.accumulator -= this.fixedStep;
          steps++;
          if (this.deadUntil || this.won) break;
        }
        // Drop excess backlog after a slow frame rather than entering a spiral of death.
        if (steps === 5 && this.accumulator > this.fixedStep) this.accumulator = 0;
        this.updateCamera();
      }
    }
    this.frame++;
    if (this.frame % 4 === 0) this.updateHUD();
    this.draw();
    this.raf = requestAnimationFrame((next) => this.loop(next));
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.engine) {
      MATTER.Events.off(this.engine, 'collisionStart');
      MATTER.Events.off(this.engine, 'collisionActive');
      MATTER.World.clear(this.world, false);
      MATTER.Engine.clear(this.engine);
    }
  }
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath(); context.moveTo(x + r, y); context.arcTo(x + width, y, x + width, y + height, r); context.arcTo(x + width, y + height, x, y + height, r); context.arcTo(x, y + height, x, y, r); context.arcTo(x, y, x + width, y, r); context.closePath();
}

function drawStar(context, cx, cy, points, outer, inner) {
  context.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? inner : outer;
    const angle = -Math.PI / 2 + i * Math.PI / points;
    const x = cx + Math.cos(angle) * radius, y = cy + Math.sin(angle) * radius;
    i ? context.lineTo(x, y) : context.moveTo(x, y);
  }
  context.closePath();
}

// Keyboard controls.
const keys = new Set();
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'w', 'a', 's', 'd', 'e', 'f', 'r', 'escape'].includes(key)) event.preventDefault();
  if (keys.has(key)) return;
  keys.add(key);
  if (!runtime) return;
  if (key === 'arrowleft' || key === 'a') runtime.input.left = true;
  if (key === 'arrowright' || key === 'd') runtime.input.right = true;
  if (key === 'arrowdown' || key === 's') runtime.input.down = true;
  if (key === 'arrowup' || key === 'w' || key === ' ') runtime.input.jumpQueued = true;
  if (key === 'f') runtime.toggleGrab();
  if (key === 'e') runtime.interact();
  if (key === 'r') runtime.restart();
  if (key === 'escape') runtime.paused ? runtime.resume() : runtime.pause();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase(); keys.delete(key);
  if (!runtime) return;
  if (key === 'arrowleft' || key === 'a') runtime.input.left = false;
  if (key === 'arrowright' || key === 'd') runtime.input.right = false;
  if (key === 'arrowdown' || key === 's') runtime.input.down = false;
});
window.addEventListener('blur', () => {
  keys.clear();
  if (runtime) runtime.input.left = runtime.input.right = runtime.input.down = false;
});

// Multi-touch buttons: pointer capture keeps a held direction active until release.
touchControls.addEventListener('pointerdown', (event) => {
  const button = event.target.closest('[data-control]');
  if (!button || !runtime) return;
  event.preventDefault(); button.setPointerCapture?.(event.pointerId); button.classList.add('pressed');
  const control = button.dataset.control;
  if (control === 'left' || control === 'right' || control === 'down') runtime.input[control] = true;
  else if (control === 'jump') runtime.input.jumpQueued = true;
  else if (control === 'grab') runtime.toggleGrab();
});
function releaseTouch(event) {
  const button = event.target.closest?.('[data-control]');
  if (!button || !runtime) return;
  button.classList.remove('pressed');
  const control = button.dataset.control;
  if (control === 'left' || control === 'right' || control === 'down') runtime.input[control] = false;
}
touchControls.addEventListener('pointerup', releaseTouch);
touchControls.addEventListener('pointercancel', releaseTouch);
touchControls.addEventListener('lostpointercapture', releaseTouch);

// Prevent accidental page gestures while using the active game surface.
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('touchmove', event => { if (runtime) event.preventDefault(); }, { passive: false });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && runtime && !runtime.paused && !runtime.won) runtime.pause();
});

function boot() {
  resizeCanvas();
  topMute.textContent = progress.settings.sound ? '♫' : '♪̸';
  showHome();
  updateRotateHint();
  // Keep an attract scene visible behind the menu card.
  drawMenuBackdrop();
}

function drawMenuBackdrop() {
  const { width, height, dpr } = viewSize();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const grd = ctx.createLinearGradient(0, 0, 0, height); grd.addColorStop(0, '#9bd8d9'); grd.addColorStop(1, '#5b9c83');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#77b88e'; ctx.beginPath(); ctx.moveTo(0, height * .72); ctx.quadraticCurveTo(width * .2, height * .34, width * .44, height * .7); ctx.quadraticCurveTo(width * .72, height * .36, width, height * .68); ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.fill();
  ctx.fillStyle = '#3e7f63'; ctx.beginPath(); ctx.moveTo(0, height * .84); ctx.quadraticCurveTo(width * .25, height * .63, width * .52, height * .82); ctx.quadraticCurveTo(width * .78, height * .6, width, height * .81); ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.fill();
}

window.addEventListener('load', () => {
  // Resolve the library only after all deferred scripts have finished loading.
  MATTER = window.Matter || null;
  if (!MATTER) { resizeCanvas(); showPhysicsError(); return; }
  boot();
});
