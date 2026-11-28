export const WORLD_CONFIGS = [
  { id: 1, name: 'Green Hills', short: 'HILLS', count: 12, palette: { sky: '#9edcf0', far: '#80c79b', mid: '#4f9b70', ground: '#376e4b', accent: '#b5eb6a', hazard: '#ef6c5b' }, hazards: ['spikes', 'rock', 'saw', 'crusher'], props: ['wood', 'rope', 'bridge', 'spring'], mechanic: 'Learn to move, jump and balance.' },
  { id: 2, name: 'Scrap Yard', short: 'SCRAP', count: 12, palette: { sky: '#a7c6cd', far: '#627e83', mid: '#52686b', ground: '#354b4e', accent: '#f0a94b', hazard: '#ff704b' }, hazards: ['saw', 'crusher', 'electric', 'barrel'], props: ['crate', 'chain', 'cart', 'conveyor'], mechanic: 'Push objects and use machinery.' },
  { id: 3, name: 'Clockwork Factory', short: 'CLOCKWORK', count: 12, palette: { sky: '#b9c5d0', far: '#85939f', mid: '#536473', ground: '#35424e', accent: '#e0b65c', hazard: '#ef735e' }, hazards: ['saw', 'pendulum', 'crusher', 'electric'], props: ['gear', 'pulley', 'lever', 'elevator'], mechanic: 'Master timing, levers and moving machines.' },
  { id: 4, name: 'Lava Core', short: 'LAVA', count: 12, palette: { sky: '#4d344a', far: '#75445a', mid: '#673b3a', ground: '#3b3038', accent: '#ff9a45', hazard: '#ff543d' }, hazards: ['lava', 'fire', 'rock', 'crusher'], props: ['basalt', 'steam', 'bridge', 'explosive'], mechanic: 'Read hazards and time every crossing.' },
  { id: 5, name: 'Frozen Ruins', short: 'FROZEN', count: 12, palette: { sky: '#c5e8f2', far: '#a8c8d6', mid: '#6f9eaf', ground: '#496e80', accent: '#dff8ff', hazard: '#f26b75' }, hazards: ['spikes', 'icefall', 'saw', 'rock'], props: ['ice', 'snowball', 'wind', 'bridge'], mechanic: 'Control momentum on slick surfaces.' },
  { id: 6, name: 'Deep Blue World', short: 'DEEP BLUE', count: 24, palette: { sky: '#0f647f', far: '#187e94', mid: '#0d536f', ground: '#09384f', accent: '#55dfd3', hazard: '#ff9a76' }, hazards: ['urchin', 'current', 'mine', 'coral'], props: ['bubble', 'coral', 'tunnel', 'waterwheel'], mechanic: 'Swim, manage oxygen and ride currents.' }
];

const PUZZLE_NAMES = ['crate-switch', 'rope-crossing', 'moving-platform', 'timed-hazard', 'pulley-lift', 'current-channel', 'ice-slide', 'rolling-barrel', 'double-switch', 'pendulum-run', 'spring-launch', 'safe-route'];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function seeded(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeLevel(world, local, global) {
  const rand = seeded(global * 7919 + world.id * 104729 + local * 97);
  const difficulty = clamp(1 + Math.floor((global - 1) / 12), 1, 7);
  const width = 1900 + (local % 4) * 150 + world.id * 35;
  const groundY = 452;
  const gapA = 430 + Math.floor(rand() * 80);
  const gapB = 980 + Math.floor(rand() * 100);
  const gapC = 1470 + Math.floor(rand() * 80);
  const platforms = [
    { x: 0, y: groundY, w: gapA, h: 170, kind: 'ground' },
    { x: gapA + 116, y: groundY, w: gapB - gapA - 116, h: 170, kind: 'ground' },
    { x: gapB + 118, y: groundY, w: gapC - gapB - 118, h: 170, kind: 'ground' },
    { x: gapC + 112, y: groundY, w: width - gapC - 112, h: 170, kind: 'ground' }
  ];
  const elevatedCount = 2 + (local % 3) + Math.floor(difficulty / 3);
  for (let i = 0; i < elevatedCount; i++) {
    const x = 300 + i * (width - 650) / Math.max(1, elevatedCount - 1) + (rand() - .5) * 100;
    const y = 330 - (i % 2) * 65 - Math.floor(rand() * 25);
    platforms.push({ x: Math.round(x), y, w: 105 + Math.round(rand() * 70), h: 18, kind: 'ledge' });
  }

  const hazardCount = 2 + Math.min(4, Math.floor(difficulty / 2)) + (local % 2);
  const hazards = [];
  const availableHazards = world.hazards;
  for (let i = 0; i < hazardCount; i++) {
    const x = 520 + i * ((width - 850) / Math.max(1, hazardCount - 1)) + (rand() - .5) * 54;
    const type = availableHazards[(i + local + difficulty) % availableHazards.length];
    hazards.push({ id: `h${i}`, type, x: Math.round(x), y: type === 'saw' || type === 'urchin' ? 390 - Math.round(rand() * 60) : groundY - 18, size: type === 'crusher' ? 58 : type === 'rock' ? 25 : type === 'lava' ? 48 : 30, phase: Math.round(rand() * 100) / 100, range: 45 + Math.round(rand() * 65), speed: .8 + rand() * .9 });
  }

  const puzzle = PUZZLE_NAMES[(local * 5 + world.id * 3) % PUZZLE_NAMES.length];
  const objects = [];
  if (puzzle === 'crate-switch') {
    objects.push({ type: 'crate', x: 610 + Math.round(rand() * 90), y: groundY - 35, size: 32, mass: 1.7 });
    objects.push({ type: 'switch', x: Math.round(width - 230 - rand() * 24), y: groundY - 8, linked: 'gate' });
  } else if (puzzle === 'double-switch') {
    objects.push({ type: 'crate', x: 610 + Math.round(rand() * 90), y: groundY - 35, size: 32, mass: 1.7 });
    objects.push({ type: 'lever', x: Math.round(width - 260), y: groundY - 24, linked: 'gate' });
    objects.push({ type: 'switch', x: Math.round(width - 190), y: groundY - 8, linked: 'gate' });
  } else if (puzzle === 'rope-crossing') {
    objects.push({ type: 'rope', x: 760 + Math.round(rand() * 140), y: 205 + Math.round(rand() * 30), length: 150 + Math.round(rand() * 55) });
  } else if (puzzle === 'pulley-lift') {
    objects.push({ type: 'rope', x: 760 + Math.round(rand() * 140), y: 195 + Math.round(rand() * 25), length: 150 + Math.round(rand() * 55) });
    objects.push({ type: 'counterweight', x: 1110, y: groundY - 48, size: 38 });
  } else if (puzzle === 'moving-platform' || puzzle === 'current-channel' || puzzle === 'safe-route') {
    objects.push({ type: 'moving-platform', x: 820 + Math.round(rand() * 80), y: 350, w: 112, h: 16, range: 85 + Math.round(rand() * 45), speed: .8 + rand() * .5 });
  } else if (puzzle === 'rolling-barrel') {
    objects.push({ type: 'barrel', x: 720 + Math.round(rand() * 120), y: groundY - 24, radius: 18 });
  } else if (puzzle === 'ice-slide') {
    objects.push({ type: 'ice-block', x: 670 + Math.round(rand() * 120), y: groundY - 25, size: 40 });
  } else if (puzzle === 'spring-launch') {
    objects.push({ type: 'spring', x: 810 + Math.round(rand() * 90), y: groundY - 8, w: 64, h: 16 });
  } else {
    objects.push({ type: 'lever', x: 740 + Math.round(rand() * 120), y: groundY - 24, linked: 'gate' });
  }
  if (world.id === 2 && local % 3 === 0) {
    objects.push({ type: 'cart', x: 930 + Math.round(rand() * 90), y: groundY - 25, w: 82, h: 22 });
  }

  const collectibles = [];
  for (let i = 0; i < 5 + (local % 3); i++) {
    const x = 280 + i * ((width - 460) / (5 + (local % 3) - 1));
    collectibles.push({ type: i % 4 === 3 ? 'star' : 'coin', x: Math.round(x + (rand() - .5) * 34), y: i % 2 === 0 ? groundY - 78 : groundY - 148 - Math.round(rand() * 20), id: `c${i}` });
  }

  const checkpoints = [Math.round(width * .52)];
  if (difficulty >= 5) checkpoints.push(Math.round(width * .78));

  return {
    id: global,
    worldId: world.id,
    localId: local,
    name: `${world.name} ${String(local).padStart(2, '0')}`,
    difficulty,
    width,
    height: 700,
    groundY,
    start: { x: 100, y: groundY - 95 },
    finish: { x: width - 110, y: groundY - 42 },
    platforms,
    hazards,
    objects,
    collectibles,
    checkpoints,
    puzzle,
    underwater: world.id === 6,
    tutorial: global === 1 ? ['MOVE: A / D or ◀ ▶', 'JUMP: SPACE or ▲', 'GRAB: F / GRAB button'] : null,
    theme: world.palette,
    worldName: world.name,
    worldShort: world.short,
    mechanic: world.mechanic
  };
}

export const LEVELS = WORLD_CONFIGS.flatMap(world => Array.from({ length: world.count }, (_, i) => makeLevel(world, i + 1, WORLD_CONFIGS.slice(0, world.id - 1).reduce((n, w) => n + w.count, 0) + i + 1)));

export function getLevel(levelId) {
  return LEVELS.find(level => level.id === Number(levelId)) ?? LEVELS[0];
}

export function getWorld(worldId) {
  return WORLD_CONFIGS.find(world => world.id === Number(worldId)) ?? WORLD_CONFIGS[0];
}

export function levelSignature(level) {
  return JSON.stringify({
    width: level.width,
    platforms: level.platforms.map(p => [p.x, p.y, p.w, p.h]),
    hazards: level.hazards.map(h => [h.type, h.x, h.y, h.range]),
    objects: level.objects.map(o => [o.type, o.x, o.y]),
    puzzle: level.puzzle
  });
}
