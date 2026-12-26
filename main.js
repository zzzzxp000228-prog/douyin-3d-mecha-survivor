/// <reference path="./.dy/dy.d.ts" />
// 《3D星穹机甲：元素割草》总入口：Feed/Detail 同实例无缝切换、安全区联动、字体子集与云存档生命周期

import { createView } from './view.js';
import { createAudio } from './audio.js';
import { createArenaStage } from './arena-stage.js';
import { createCloudProgress, createInitialState } from './cloud-progress.js';
import { createFeed } from './scenes/feed.js';

const ready = dy.deferFeedReady();
const requestDetail = () => dy.enterDetail();
if (typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);

const canvas = document.getElementById('game');
const view = createView(canvas);
const audio = createAudio();
const stage = createArenaStage(view);
const state = createInitialState();

let wanted;
let active = null;
let activeName = '';
let detail = null;
let detailRequest = null;
let loadFailed = false;
let detailPreloaded = false;
let paused = true;
let readySent = false;
let snapshot = null;
let last = performance.now();
let animationTime = last / 1000;
let frameId = null;
let enteringDetail = false;

function refreshHud(options) {
  if (paused) return;
  if (active && activeName === wanted) {
    view.updateHud(active.getHudModel(), options);
  } else if (loadFailed) {
    view.updateHud({ mode: 'loading', title: '3D星穹机甲', caption: '详情加载失败 · 点此重试' }, { immediate: true });
  } else {
    view.updateHud({ mode: 'loading', title: '3D星穹机甲', caption: '正在进入浮岛战场...' }, { immediate: true });
  }
}

const cloud = createCloudProgress(state, () => refreshHud({ immediate: true }));
const app = { state, stage, audio, view, cloud, refreshHud };
const feed = createFeed(app);

function layout({ deferHud = false } = {}) {
  active?.cancel?.();
  view.layout(snapshot, wanted || 'feed');
  if (!deferHud) refreshHud({ immediate: true });
}

function unmountActive() {
  if (!active) return;
  active.cancel?.();
  active.unmount?.();
  if (active === detail && typeof dy !== 'undefined') {
    dy.disposePlatform?.({ sceneOnly: true });
  }
  active = null;
  activeName = '';
}

function mount(sc) {
  if (active === sc) return;
  unmountActive();
  active = sc;
  activeName = wanted;
  active.mount?.();
  refreshHud({ immediate: true });
}

function loadDetailModule() {
  return import('./scenes/detail.js');
}

function prefetchDetailIfFeed() {
  if (detailPreloaded || paused || activeName !== 'feed' || wanted !== 'feed') return;
  detailPreloaded = true;
  loadDetailModule().catch(() => { detailPreloaded = false; });
}

function syncScene() {
  if (wanted === 'feed') {
    mount(feed);
    return;
  }
  if (detail) {
    mount(detail);
    return;
  }
  if (active && activeName !== wanted) unmountActive();
  refreshHud({ immediate: true });
  if (detailRequest || loadFailed) return;
  detailRequest = loadDetailModule()
    .then((mod) => mod.createDetail(app))
    .then((sc) => { detail = sc; })
    .catch((err) => {
      console.warn('[mecha] 详情分包加载失败', err);
      loadFailed = wanted === 'detail';
    })
    .finally(() => {
      detailRequest = null;
      if (wanted === 'detail') syncScene();
    });
}

for (const type of ['click', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (paused) return;
    if (wanted === 'detail' && loadFailed && type === 'pointerup') {
      loadFailed = false;
      syncScene();
      return;
    }
    if (!active || activeName !== wanted) return;
    const action = active.handleInput(type, event);
    if (wanted === 'feed' && action === 'enter-detail' && !enteringDetail) {
      enteringDetail = true;
      requestDetail().catch((err) => console.warn('[mecha] 进入详情失败', err)).finally(() => {
        enteringDetail = false;
      });
    }
  });
}

const safeAreaSub = dy.watchSafeArea((next) => {
  snapshot = next;
  if (wanted) layout();
});

dy.onLifecycleChange((lc) => {
  const wasPaused = paused;
  paused = !lc.visible;
  const next = lc.scene ?? 'feed';
  const changed = next !== wanted;
  if (changed) {
    wanted = next;
    loadFailed = false;
  }
  if (paused) {
    active?.cancel?.();
    audio.setPaused(true);
    if (frameId !== null) { cancelAnimationFrame(frameId); frameId = null; }
    cloud.flushNow();
    return;
  }
  audio.setPaused(false);
  if (wasPaused) last = performance.now();
  if (changed || activeName !== wanted) {
    layout({ deferHud: true });
    syncScene();
  } else if (wasPaused) {
    refreshHud({ immediate: true });
  }
  if (readySent && lc.type === 'show') setTimeout(prefetchDetailIfFeed, 0);
  scheduleFrame();
});

window.addEventListener('resize', () => {
  if (!safeAreaSub?.supportsChanges) snapshot = dy.refreshSafeArea();
  if (wanted) layout();
});

async function loadFont() {
  const path = 'fonts/NotoSansSC-Subset.ttf';
  let family = dy.loadFont?.(path);
  if (!family && typeof FontFace === 'function' && document.fonts) {
    const face = await new FontFace('MechaUI', `url(${path})`).load();
    document.fonts.add(face);
    family = face.family;
  }
  if (family) {
    view.setFont(`${JSON.stringify(family)}, sans-serif`);
    refreshHud({ immediate: true });
  }
}

function scheduleFrame() {
  if (!paused && frameId === null) frameId = requestAnimationFrame(frame);
}

function frame(now) {
  frameId = null;
  if (paused) return;
  const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  animationTime += rawDt;
  active?.update?.(animationTime, rawDt);
  if (active && activeName === wanted) view.updateHud(active.getHudModel());
  view.render();
  if (!readySent && active && activeName === wanted) {
    readySent = true;
    ready();
    setTimeout(() => {
      loadFont().catch((err) => console.warn('[font] 字体加载失败', err));
      cloud.load().catch(() => {});
      prefetchDetailIfFeed();
    }, 0);
  }
  scheduleFrame();
}

let disposed = false;
function dispose() {
  if (disposed) return;
  disposed = true;
  if (frameId !== null) { cancelAnimationFrame(frameId); frameId = null; }
  paused = true;
  safeAreaSub?.unsubscribe();
  cloud.flushNow();
  cloud.dispose();
  active?.unmount?.();
  detail?.dispose?.();
  feed?.dispose?.();
  stage.dispose();
  audio.dispose();
  view.dispose();
  if (typeof dy !== 'undefined') dy.disposePlatform?.({ sceneOnly: false });
}

window.addEventListener('pagehide', (e) => { if (!e?.persisted) dispose(); });
window.addEventListener('pageshow', (e) => {
  if (!e?.persisted || disposed) return;
  paused = false;
  last = performance.now();
  refreshHud({ immediate: true });
  scheduleFrame();
});
