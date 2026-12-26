// 抖音小站云存档 v4（平滑兼容 v3，持久化金币、9关解锁与评级、无尽最高层、4套涂装、6项永久强化与8项悬赏成就进度）

export function createInitialState() {
  return {
    v: 4,
    coins: 140,
    bestStage: 1,
    clearedStages: 0,
    bestEndless: 0,
    bestScore: 0,
    equippedSkin: 'vanguard',
    ownedSkins: ['vanguard'],
    meta: { atk: 0, hp: 0, spd: 0, crit: 0, mag: 0, armor: 0 },
    stats: {
      totalKills: 0,
      maxCombo: 0,
      totalBarrels: 0,
      totalSynergies: 0,
      totalDodges: 0,
      totalTreasures: 0,
      clearedStages: 0,
      noHitClears: 0,
      speedClears: 0,
    },
    claimedBounties: [],
    stageRanks: {},
    bestTimes: {},
    leaderboard: [],
    dailyClearedDate: '',
  };
}

export function createCloudProgress(state, onMerged) {
  const initialCoins = state.coins || 0;
  let dirty = false;
  let saveTimer = null;
  let lastSaved = '';

  function serialize() {
    return JSON.stringify({
      v: 4,
      coins: Math.max(0, Math.floor(state.coins || 0)),
      bestStage: Math.max(1, Math.min(9, Math.floor(state.bestStage || 1))),
      clearedStages: Math.max(0, Math.min(9, Math.floor(state.clearedStages || 0))),
      bestEndless: Math.max(0, Math.floor(state.bestEndless || 0)),
      bestScore: Math.max(0, Math.floor(state.bestScore || 0)),
      equippedSkin: state.equippedSkin || 'vanguard',
      ownedSkins: Array.from(new Set(['vanguard', ...(state.ownedSkins || [])])),
      meta: {
        atk: state.meta?.atk || 0,
        hp: state.meta?.hp || 0,
        spd: state.meta?.spd || 0,
        crit: state.meta?.crit || 0,
        mag: state.meta?.mag || 0,
        armor: state.meta?.armor || 0,
      },
      stats: {
        totalKills: state.stats?.totalKills || 0,
        maxCombo: state.stats?.maxCombo || 0,
        totalBarrels: state.stats?.totalBarrels || 0,
        totalSynergies: state.stats?.totalSynergies || 0,
        totalDodges: state.stats?.totalDodges || 0,
        totalTreasures: state.stats?.totalTreasures || 0,
        clearedStages: state.clearedStages || 0,
        noHitClears: state.stats?.noHitClears || 0,
        speedClears: state.stats?.speedClears || 0,
      },
      claimedBounties: Array.from(new Set(state.claimedBounties || [])),
      stageRanks: state.stageRanks || {},
      bestTimes: state.bestTimes || {},
      leaderboard: Array.isArray(state.leaderboard) ? state.leaderboard.slice(0, 5) : [],
      dailyClearedDate: state.dailyClearedDate || '',
    });
  }

  function applyParsed(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    if (typeof parsed.coins === 'number') {
      const delta = (state.coins || 0) - initialCoins;
      state.coins = Math.max(0, Math.floor(parsed.coins) + delta);
    }
    if (typeof parsed.bestStage === 'number') state.bestStage = Math.max(state.bestStage, Math.min(9, Math.floor(parsed.bestStage)));
    if (typeof parsed.clearedStages === 'number') state.clearedStages = Math.max(state.clearedStages, Math.floor(parsed.clearedStages));
    if (typeof parsed.bestEndless === 'number') state.bestEndless = Math.max(state.bestEndless, Math.floor(parsed.bestEndless));
    if (typeof parsed.bestScore === 'number') state.bestScore = Math.max(state.bestScore, Math.floor(parsed.bestScore));
    if (Array.isArray(parsed.ownedSkins)) {
      state.ownedSkins = Array.from(new Set([...state.ownedSkins, ...parsed.ownedSkins]));
    }
    if (typeof parsed.equippedSkin === 'string' && state.ownedSkins.includes(parsed.equippedSkin)) {
      state.equippedSkin = parsed.equippedSkin;
    }
    if (parsed.meta && typeof parsed.meta === 'object') {
      for (const k of Object.keys(state.meta)) {
        if (typeof parsed.meta[k] === 'number') {
          state.meta[k] = Math.max(state.meta[k], Math.floor(parsed.meta[k]));
        }
      }
    }
    if (parsed.stats && typeof parsed.stats === 'object') {
      for (const k of Object.keys(state.stats)) {
        if (typeof parsed.stats[k] === 'number') {
          state.stats[k] = Math.max(state.stats[k], Math.floor(parsed.stats[k]));
        }
      }
    }
    if (Array.isArray(parsed.claimedBounties)) {
      state.claimedBounties = Array.from(new Set([...state.claimedBounties, ...parsed.claimedBounties]));
    }
    if (parsed.stageRanks && typeof parsed.stageRanks === 'object') {
      state.stageRanks = { ...state.stageRanks, ...parsed.stageRanks };
    }
    if (parsed.bestTimes && typeof parsed.bestTimes === 'object') {
      if (!state.bestTimes) state.bestTimes = {};
      for (const [k, v] of Object.entries(parsed.bestTimes)) {
        if (typeof v === 'number' && v > 0) {
          state.bestTimes[k] = state.bestTimes[k] ? Math.min(state.bestTimes[k], v) : v;
        }
      }
    }
    if (Array.isArray(parsed.leaderboard)) {
      const merged = [...(state.leaderboard || []), ...parsed.leaderboard]
        .filter((r) => r && typeof r.score === 'number')
        .sort((a, b) => b.score - a.score);
      state.leaderboard = merged.slice(0, 5);
    }
    if (typeof parsed.dailyClearedDate === 'string' && parsed.dailyClearedDate > (state.dailyClearedDate || '')) {
      state.dailyClearedDate = parsed.dailyClearedDate;
    }
  }

  async function load() {
    if (typeof dy === 'undefined' || typeof dy.loadArchive !== 'function') return false;
    try {
      const raw = await dy.loadArchive();
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.v === 3 || parsed.v === 4)) {
          applyParsed(parsed);
          lastSaved = serialize();
          if (typeof onMerged === 'function') onMerged();
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  function flushNow() {
    if (saveTimer !== null) { clearTimeout(saveTimer); saveTimer = null; }
    if (!dirty) return;
    if (typeof dy === 'undefined' || typeof dy.saveArchive !== 'function') return;
    const payload = serialize();
    if (payload === lastSaved) { dirty = false; return; }
    dirty = false;
    lastSaved = payload;
    try {
      const r = dy.saveArchive(payload);
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch {
      // ignore archive failure in preview
    }
  }

  function markDirty() {
    dirty = true;
    if (saveTimer !== null) return;
    saveTimer = setTimeout(() => { saveTimer = null; flushNow(); }, 900);
  }

  function dispose() {
    flushNow();
  }

  return { load, markDirty, flushNow, dispose };
}
