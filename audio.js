// 离线 44.1 kHz 单声道 MP3 音效播放器（零运行时合成，严守 common.runtime-audio）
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
  let ctx = null;
  let unlocked = false;
  let muted = false;
  const buffers = new Map();
  const loading = new Map();
  const fallbackEls = new Map();
  const lastPlayed = new Map();

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function loadBuffer(name) {
    if (buffers.has(name) || loading.has(name)) return loading.get(name);
    const ac = ensureContext();
    if (!ac || typeof fetch !== 'function' || typeof ac.decodeAudioData !== 'function') {
      return null;
    }
    const path = `assets/sfx/${name}.mp3`;
    const p = fetch(path)
      .then((res) => (res && res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ac.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) buffers.set(name, buf);
      })
      .catch(() => {})
      .finally(() => {
        loading.delete(name);
      });
    loading.set(name, p);
    return p;
  }

  function unlock() {
    unlocked = true;
    const ac = ensureContext();
    if (ac && typeof ac.resume === 'function') {
      ac.resume().catch(() => {});
    }
    // 首次点击后再按需预热常用音效，开局零抢跑
    if (buffers.size === 0 && loading.size === 0) {
      for (const nm of ['gun_pulse', 'weak_crit', 'shield_break', 'react_superconduct', 'react_meltdown', 'ui_click']) {
        loadBuffer(nm);
      }
    }
  }

  function play(name, volume = 0.72, rate = 1.0) {
    if (muted || !unlocked || !SFX_NAMES.includes(name)) return;
    const now = performance.now();
    const cd = COOLDOWNS[name] || 50;
    if (now - (lastPlayed.get(name) || 0) < cd) return;
    lastPlayed.set(name, now);

    const ac = ensureContext();
    if (ac) {
      const buf = buffers.get(name);
      if (buf) {
        try {
          const src = ac.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = Math.max(0.65, Math.min(1.5, rate));
          const gain = ac.createGain();
          gain.gain.value = Math.max(0, Math.min(1, volume));
          src.connect(gain);
          gain.connect(ac.destination);
          src.start(0);
          return;
        } catch {}
      } else {
        loadBuffer(name);
      }
    }

    // Fallback: HTMLAudioElement for hosts lacking WebAudio decode
    try {
      let el = fallbackEls.get(name);
      if (!el && typeof Audio === 'function') {
        el = new Audio(`assets/sfx/${name}.mp3`);
        fallbackEls.set(name, el);
      }
      if (el) {
        el.volume = Math.max(0, Math.min(1, volume));
        el.playbackRate = Math.max(0.65, Math.min(1.5, rate));
        el.currentTime = 0;
        const ret = el.play?.();
        if (ret && typeof ret.catch === 'function') ret.catch(() => {});
      }
    } catch {}
  }

  function preloadAll() {
    if (!unlocked) return;
    for (const nm of SFX_NAMES) loadBuffer(nm);
  }

  function vibrate(type = 'light') {
    if (typeof dy === 'undefined' || typeof dy.vibrateShort !== 'function') return;
    try {
      dy.vibrateShort({ type });
    } catch {}
  }

  function setMuted(next) {
    muted = !!next;
  }

  function dispose() {
    buffers.clear();
    loading.clear();
    fallbackEls.clear();
    if (ctx && typeof ctx.close === 'function') {
      ctx.close().catch(() => {});
    }
    ctx = null;
  }

  return { unlock, play, preloadAll, vibrate, setMuted, isMuted: () => muted, dispose };
}
