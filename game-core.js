export const SAVE_KEY = 'gamerkie-wobblebound-progress-v1';

export function createProgress() {
  return {
    version: 1,
    unlockedLevel: 1,
    completed: {},
    coins: 0,
    selectedCharacter: 'binko',
    unlockedCharacters: ['binko'],
    settings: { music: true, sound: true, vibration: true },
    bestTimes: {}
  };
}

export function normalizeProgress(raw) {
  const base = createProgress();
  if (!raw || typeof raw !== 'object') return base;
  const unlockedLevel = Number.isFinite(Number(raw.unlockedLevel)) ? Math.max(1, Math.min(84, Math.floor(Number(raw.unlockedLevel)))) : 1;
  const completed = raw.completed && typeof raw.completed === 'object' ? raw.completed : {};
  const coins = Number.isFinite(Number(raw.coins)) ? Math.max(0, Math.floor(Number(raw.coins))) : 0;
  const unlockedCharacters = Array.isArray(raw.unlockedCharacters) ? [...new Set(['binko', ...raw.unlockedCharacters.filter(x => typeof x === 'string')])] : ['binko'];
  const selectedCharacter = unlockedCharacters.includes(raw.selectedCharacter) ? raw.selectedCharacter : 'binko';
  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  return {
    ...base,
    ...raw,
    version: 1,
    unlockedLevel,
    completed,
    coins,
    unlockedCharacters,
    selectedCharacter,
    settings: {
      music: settings.music !== false,
      sound: settings.sound !== false,
      vibration: settings.vibration !== false
    },
    bestTimes: raw.bestTimes && typeof raw.bestTimes === 'object' ? raw.bestTimes : {}
  };
}

export function isLevelUnlocked(progress, levelId) {
  return Number(levelId) <= normalizeProgress(progress).unlockedLevel;
}

export function calculateStars({ elapsedSeconds = 0, deaths = 0, collectiblesFound = 0, targetSeconds = 90 }) {
  let stars = 1;
  if (collectiblesFound >= 2) stars++;
  if (elapsedSeconds <= targetSeconds && deaths === 0) stars++;
  return Math.min(3, stars);
}

export function completeLevel(progressInput, levelId, result = {}) {
  const progress = normalizeProgress(progressInput);
  const id = Math.max(1, Math.min(84, Math.floor(Number(levelId) || 1)));
  const stars = Math.max(1, Math.min(3, Math.floor(Number(result.stars) || 1)));
  const previous = progress.completed[id] ?? { stars: 0, bestTime: Infinity, deaths: Infinity };
  const time = Number.isFinite(Number(result.elapsedSeconds)) ? Math.max(0, Number(result.elapsedSeconds)) : previous.bestTime;
  progress.completed[id] = {
    stars: Math.max(previous.stars, stars),
    bestTime: Math.min(previous.bestTime, time),
    deaths: Math.min(previous.deaths, Number.isFinite(Number(result.deaths)) ? Math.max(0, Number(result.deaths)) : 0)
  };
  progress.unlockedLevel = Math.max(progress.unlockedLevel, Math.min(84, id + 1));
  progress.coins += Math.max(0, Math.floor(Number(result.coins) || 0));
  return progress;
}

export function getCompletionSummary(progressInput) {
  const progress = normalizeProgress(progressInput);
  const entries = Object.values(progress.completed);
  return {
    completedLevels: entries.length,
    stars: entries.reduce((sum, item) => sum + Math.max(0, Number(item.stars) || 0), 0),
    totalStars: 84 * 3,
    percentage: Math.round(entries.length / 84 * 100)
  };
}

export function safeLoadProgress(storage) {
  try {
    const target = storage === undefined ? globalThis.localStorage : storage;
    const raw = target?.getItem(SAVE_KEY);
    return normalizeProgress(raw ? JSON.parse(raw) : null);
  } catch {
    return createProgress();
  }
}

export function safeSaveProgress(progress, storage) {
  try {
    const target = storage === undefined ? globalThis.localStorage : storage;
    target?.setItem(SAVE_KEY, JSON.stringify(normalizeProgress(progress)));
    return true;
  } catch {
    return false;
  }
}

// Crusher blocks are dangerous from above, but brushing their side must not kill the hero.
export function isLethalHazardContact({ type, playerY, hazardY, size = 40 }) {
  if (type !== 'crusher') return true;
  return playerY > hazardY + size * 0.22;
}
