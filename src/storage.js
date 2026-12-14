/**
 * Resilient localStorage persistence for scores, preferences, and resumable runs.
 */

const KEYS = {
  STATS: 'gold_miner_classic_stats_v1',
  PREFS: 'gold_miner_classic_prefs_v1',
  SAVE: 'gold_miner_classic_run_v1',
};

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage restriction (e.g., private browsing edge cases)
  }
  return null;
}

export function loadStats() {
  const store = getStorage();
  const fallback = { highScore: 0, bestLevel: 1, gamesPlayed: 0 };
  if (!store) return fallback;
  try {
    const raw = store.getItem(KEYS.STATS);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      highScore: Math.max(0, Number(parsed.highScore) || 0),
      bestLevel: Math.max(1, Number(parsed.bestLevel) || 1),
      gamesPlayed: Math.max(0, Number(parsed.gamesPlayed) || 0),
    };
  } catch {
    return fallback;
  }
}

export function saveStats(update) {
  const store = getStorage();
  const current = loadStats();
  const next = {
    highScore: Math.max(current.highScore, Number(update.highScore) || 0),
    bestLevel: Math.max(current.bestLevel, Number(update.bestLevel) || 1),
    gamesPlayed:
      update.incrementGames ? current.gamesPlayed + 1 : current.gamesPlayed,
  };
  if (store) {
    try {
      store.setItem(KEYS.STATS, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  return next;
}

export function loadPrefs() {
  const store = getStorage();
  const fallback = { muted: false, installTipDismissed: false };
  if (!store) return fallback;
  try {
    const raw = store.getItem(KEYS.PREFS);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      muted: Boolean(parsed.muted),
      installTipDismissed: Boolean(parsed.installTipDismissed),
    };
  } catch {
    return fallback;
  }
}

export function savePrefs(partial) {
  const store = getStorage();
  const next = { ...loadPrefs(), ...partial };
  if (store) {
    try {
      store.setItem(KEYS.PREFS, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function saveRunState(run) {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(
      KEYS.SAVE,
      JSON.stringify({
        level: run.level,
        score: run.score,
        dynamite: run.dynamite,
        buffs: run.buffs,
        inShop: Boolean(run.inShop),
        savedAt: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

export function loadRunState() {
  const store = getStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(KEYS.SAVE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.level !== 'number' || parsed.level < 1) {
      return null;
    }
    return {
      level: Math.floor(parsed.level),
      score: Math.max(0, Math.floor(Number(parsed.score) || 0)),
      dynamite: Math.max(0, Math.floor(Number(parsed.dynamite) || 0)),
      buffs: {
        strength: Boolean(parsed.buffs?.strength),
        clover: Boolean(parsed.buffs?.clover),
        rock_book: Boolean(parsed.buffs?.rock_book),
        diamond_polish: Boolean(parsed.buffs?.diamond_polish),
      },
      inShop: Boolean(parsed.inShop),
    };
  } catch {
    return null;
  }
}

export function clearRunState() {
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(KEYS.SAVE);
  } catch {
    // ignore
  }
}

export function clearAllData() {
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(KEYS.SAVE);
    store.removeItem(KEYS.STATS);
  } catch {
    // ignore
  }
}
