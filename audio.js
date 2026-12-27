// 离线 44.1 kHz 单声道 MP3 音效与循环 BGM 播放器（优先走 dy.createInnerAudioContext，零 AudioContext 告警、零运行时合成）
const SFX_NAMES = [
  'gun_pulse', 'gun_shotgun', 'gun_railgun', 'gun_gatling',
  'reload', 'shell_clink', 'armor_ricochet', 'weak_crit',
  'react_superconduct', 'react_meltdown', 'react_overload', 'react_vortex',
  'shield_break', 'boss_roar', 'boss_explode',
  'player_hit', 'skill_emp', 'ui_click',
];

const COOLDOWNS = {
  gun_gatling: 45,
  gun_pulse: 55,
  shell_clink: 90,
  armor_ricochet: 70,
  weak_crit: 65,
  ui_click: 40,
};

export function createAudio() {
  let unlocked = false;
  let muted = false;
  let paused = false;
  let bgmWanted = false;
  let bgmDucked = false;
  let bgmInner = null;
  let bgmEl = null;
  const innerPool = new Map();
  const htmlPool = new Map();
  const lastPlayed = new Map();

  function hasDyInnerAudio() {
    return typeof dy !== 'undefined' && typeof dy.createInnerAudioContext === 'function';
  }

  function targetBgmVol() {
    if (muted || paused || !bgmWanted) return 0;
    return bgmDucked ? 0.14 : 0.30;
  }

  function syncBgmState() {
    const vol = targetBgmVol();
    if (bgmInner) {
      try {
        bgmInner.volume = vol;
        if (vol <= 0.001) {
          if (typeof bgmInner.pause === 'function') bgmInner.pause();
        } else if (unlocked && typeof bgmInner.play === 'function') {
          bgmInner.play();
        }
      } catch {}
    }
    if (bgmEl) {
      try {
        bgmEl.volume = vol;
        if (vol <= 0.001) {
          bgmEl.pause();
        } else if (unlocked && bgmEl.paused) {
          const ret = bgmEl.play?.();
          if (ret && typeof ret.catch === 'function') ret.catch(() => {});
        }
      } catch {}
    }
  }

  function startBgmInternal() {
    if (!unlocked || !bgmWanted || paused) return;
    if (hasDyInnerAudio()) {
      try {
        if (!bgmInner) {
          bgmInner = dy.createInnerAudioContext();
          bgmInner.src = 'assets/sfx/bgm_battle.mp3';
          bgmInner.loop = true;
        }
        syncBgmState();
        return;
      } catch {
        bgmInner = null;
      }
    }
    if (typeof Audio === 'function') {
      try {
        if (!bgmEl) {
          bgmEl = new Audio('assets/sfx/bgm_battle.mp3');
          bgmEl.loop = true;
        }
        syncBgmState();
      } catch {}
    }
  }

  function startBgm() {
    bgmWanted = true;
    if (unlocked && !paused) startBgmInternal();
  }

  function stopBgm() {
    bgmWanted = false;
    if (bgmInner) {
      try {
        if (typeof bgmInner.stop === 'function') bgmInner.stop();
        else if (typeof bgmInner.pause === 'function') bgmInner.pause();
      } catch {}
    }
    if (bgmEl) {
      try {
        bgmEl.pause();
        bgmEl.currentTime = 0;
      } catch {}
    }
  }

  function setBgmDuck(ducked) {
    bgmDucked = !!ducked;
    syncBgmState();
  }

  function setPaused(nextPaused) {
    paused = !!nextPaused;
    syncBgmState();
    if (!paused && unlocked && bgmWanted) startBgmInternal();
  }

  function unlock() {
    unlocked = true;
    if (bgmWanted && !paused) startBgmInternal();
  }

  function play(name, volume = 0.72, rate = 1.0) {
    if (muted || paused || !unlocked || !SFX_NAMES.includes(name)) return;
    const now = performance.now();
    const cd = COOLDOWNS[name] || 50;
    if (now - (lastPlayed.get(name) || 0) < cd) return;
    lastPlayed.set(name, now);

    const vol = Math.max(0, Math.min(1, volume));
    const spd = Math.max(0.65, Math.min(1.5, rate));
    const src = `assets/sfx/${name}.mp3`;

    if (hasDyInnerAudio()) {
      try {
        let inst = innerPool.get(name);
        if (!inst) {
          inst = dy.createInnerAudioContext();
          inst.src = src;
          innerPool.set(name, inst);
        }
        inst.volume = vol;
        if ('playbackRate' in inst) inst.playbackRate = spd;
        if (typeof inst.seek === 'function') inst.seek(0);
        if (typeof inst.play === 'function') inst.play();
        return;
      } catch {}
    }

    if (typeof Audio === 'function') {
      try {
        let el = htmlPool.get(name);
        if (!el) {
          el = new Audio(src);
          htmlPool.set(name, el);
        }
        el.volume = vol;
        el.playbackRate = spd;
        el.currentTime = 0;
        const ret = el.play?.();
        if (ret && typeof ret.catch === 'function') ret.catch(() => {});
      } catch {}
    }
  }

  function preloadAll() {
    // 按需创建音频实例，避免启动期抢占音频通道
  }

  function vibrate(type = 'light') {
    if (typeof dy === 'undefined' || typeof dy.vibrateShort !== 'function') return;
    try {
      dy.vibrateShort({ type });
    } catch {}
  }

  function setMuted(next) {
    muted = !!next;
    syncBgmState();
  }

  function dispose() {
    stopBgm();
    if (bgmInner) {
      try { bgmInner.destroy?.(); } catch {}
      bgmInner = null;
    }
    bgmEl = null;
    for (const inst of innerPool.values()) {
      try { inst.stop?.(); inst.destroy?.(); } catch {}
    }
    innerPool.clear();
    for (const el of htmlPool.values()) {
      try { el.pause?.(); } catch {}
    }
    htmlPool.clear();
  }

  return {
    unlock, play, preloadAll, vibrate, setMuted, isMuted: () => muted,
    startBgm, stopBgm, setBgmDuck, setPaused, dispose,
  };
}
