// 详情页完整 3D 肉鸽割草射击玩法（动态跟手浮动摇杆 + 智能油桶索敌 + 4大双技能羁绊 + 黄金财宝虫与3D幸运宝箱 + 9关+无尽 + 8项悬赏成就 + 狂暴FEVER + 极限闪避）
import { Vector3 } from 'three';
import { JUMP_PADS } from '../arena-stage.js';
import {
  BOUNTIES, ENEMIES, getEndlessStage, getMetaCost, getTodayDailyMutator, MECH_SKINS,
  STAGES, SYNERGIES, UPGRADES, WORLDS,
} from '../game-data.js';

const SHRINE_SPOTS = [
  { x: -11.2, z: -5.5 },
  { x:  11.2, z: -5.5 },
  { x: -11.2, z:  5.5 },
  { x:  11.2, z:  5.5 },
];
const BLESSING_LIST = [
  { id: 'giant',      name: '泰坦巨神化 · 5.5秒霸体减伤!', color: '#ffe066', hex: 0xffd138 },
  { id: 'timefreeze', name: '全图时空缓滞 · 3.8秒极缓!',   color: '#5ce8ff', hex: 0x38f6ff },
  { id: 'clone',      name: '星穹全息分身 · 12秒齐射!',    color: '#42f5ff', hex: 0x22eeff },
  { id: 'jackpot',    name: '黄金狂潮 · 满必杀+120金!',    color: '#ffae2b', hex: 0xffae2b },
];

const _proj = { x: 0.5, y: 0.5, visible: false };
const _tmpV = new Vector3();

const BARREL_LAYOUTS = [
  [{ x: -5.5, z: 0.0 }, { x: 5.5, z: 0.0 }, { x: 0.0, z: -5.8 }, { x: 0.0, z: 5.8 }, { x: -11.6, z: -8.6 }, { x: 11.6, z: 8.6 }],
  [{ x: -4.4, z: -3.0 }, { x: 4.4, z: -3.0 }, { x: -4.4, z: 3.0 }, { x: 4.4, z: 3.0 }, { x: -11.6, z: 8.6 }, { x: 11.6, z: -8.6 }],
];

export function createDetail({ state, stage, audio, view, cloud, refreshHud }) {
  let mounted = false;
  let overlay = null; // null | 'levelup' | 'pact' | 'camp' | 'result'
  let campTab = 'stages'; // 'stages' | 'upgrades' | 'bounties' | 'codex'
  let isEndless = false;
  let isDaily = false;
  let dailyMutator = null;
  let dailyFirstClearBonus = false;
  let stageNum = 1;
  let endlessFloor = 1;
  let stageCfg = STAGES[0];
  let waveIdx = 0;
  let waveQueue = [];
  let spawnCd = 0;
  let bossSpawned = false;
  let bossWinTimer = 0;
  let treasureSpawned = false;
  let supplySpawned = false;
  let elitePending = 0;
  let mutatorEvent = null;
  let pactOffered = false;
  let pactCoinMult = 1.0;
  let runEnded = false;
  let resultWin = false;
  let resultRank = 'S';
  let runDamageTaken = 0;
  let resultNoHit = false;
  let resultSpeedClear = false;
  let resultNewRecord = false;
  let resultTime = 0;
  let bossHazards = [];
  let bossBeam = null;
  let chillTimer = 0;
  let waveShield = 0;
  let whiteFlash = 0;
  let streakBoostTimer = 0;

  // Interactive 3D Playground Toys (Jump Pads, Capture Shrine, Giant Titan, Time Freeze, Holo-Clone)
  let jumpPadCds = [0, 0, 0, 0];
  let jumpPadT = 0;
  let jumpPadDur = 0.66;
  let jumpSx = 0; let jumpSz = 0; let jumpTx = 0; let jumpTz = 0; let jumpY = 0;
  let shrine = { active: false, x: 11.2, z: -5.5, progress: 0, colorHex: 0xffd138, blessingIdx: 0 };
  let shrineRespawnCd = 7.5;
  let blessingCursor = 0;
  let giantTimer = 0;
  let timeFreezeTimer = 0;
  let cloneTimer = 0;
  let cloneFireCd = 0.25;
  let giantStompCd = new Map();

  // Hero combat stats & state
  let heroX = 0;
  let heroZ = 4.6;
  let heroVx = 0;
  let heroVz = 0;
  let heroAimYaw = 0;
  let heroHp = 120;
  let heroMaxHp = 120;
  let invulnT = 0;
  let dashCharges = 2;
  let dashRegen = 0;
  let dashT = 0;
  let dashDirX = 0;
  let dashDirZ = -1;
  let ultCharge = 0.15;
  let rollerBombs = [];
  let starHealCd = 0;
  let barrelHealCd = 0;
  let ultMeteors = [];

  // Run progression, synergies & roguelike upgrades
  let level = 1;
  let xp = 0;
  let xpNeed = 108;
  let kills = 0;
  let combo = 0;
  let comboTimer = 0;
  let feverTimer = 0;
  let magnetPulseTimer = 0;
  let barrelAirdropCd = 13.0;
  let dashHitIds = new Set();
  let hitFlash = 0;
  let levelFlash = 0;
  let runCoins = 0;
  let rerollsLeft = 2;
  let upLv = {};
  let unlockedSynergies = new Set();
  let levelChoices = [];
  let entities = [];
  let popups = [];
  let nextId = 1;
  let banner = null;
  let xpChimeStreak = 0;
  let xpChimeReset = 0;

  // Cooldowns for 8 real 3D roguelike weapons & synergies
  let fireCd = 0;
  let missileCd = 1.4;
  let lightningCd = 1.8;
  let frostCd = 2.4;
  let droneCd = 0.6;
  let flameDropCd = 0;
  let firestormDropCd = 0.5;

  // Dynamic Follow-Thumb Virtual Joystick (AAA mobile feel: reverses direction instantaneously!)
  let joyPointerId = null;
  let joyBaseX = 0.22;
  let joyBaseY = 0.78;
  let joyKnobX = 0.22;
  let joyKnobY = 0.78;
  let joyDx = 0;
  let joyDz = 0;
  let pressedBtn = null;
  let pressedBtnTimer = 0;
  let overlayDownId = null;
  let overlayGuardT = 0;
  let hasMovedOnce = false;
  let runElapsed = 0;

  function ensureStats() {
    if (!state.stats) {
      state.stats = {
        totalKills: 0, maxCombo: 0, totalBarrels: 0,
        totalSynergies: 0, totalDodges: 0, totalTreasures: 0, clearedStages: 0,
        noHitClears: 0, speedClears: 0,
      };
    }
    if (typeof state.stats.noHitClears !== 'number') state.stats.noHitClears = 0;
    if (typeof state.stats.speedClears !== 'number') state.stats.speedClears = 0;
    if (!Array.isArray(state.claimedBounties)) state.claimedBounties = [];
    if (!state.stageRanks) state.stageRanks = {};
    if (!state.bestTimes) state.bestTimes = {};
    if (!Array.isArray(state.leaderboard)) state.leaderboard = [];
    return state.stats;
  }

  function countUnclaimedBounties() {
    const st = ensureStats();
    let n = 0;
    for (const b of BOUNTIES) {
      if (state.claimedBounties.includes(b.id)) continue;
      const cur = b.stat === 'clearedStages' ? (state.clearedStages || 0) : (st[b.stat] || 0);
      if (cur >= b.target) n += 1;
    }
    return n;
  }

  function hasSynergy(synId) {
    return unlockedSynergies.has(synId);
  }

  function checkNewSynergies() {
    let newly = null;
    for (const syn of SYNERGIES) {
      if (unlockedSynergies.has(syn.id)) continue;
      if ((upLv[syn.pair[0]] || 0) > 0 && (upLv[syn.pair[1]] || 0) > 0) {
        unlockedSynergies.add(syn.id);
        ensureStats().totalSynergies += 1;
        cloud.markDirty();
        newly = syn;
      }
    }
    if (newly) {
      levelFlash = 1.0;
      stage.spawnShockRing(new Vector3(heroX, 0.22, heroZ), 0xffd138, 6.4, 0.48);
      audio.play('react_superconduct', 0.82, 1.2);
      showBanner(`★ 羁绊共鸣：${newly.name}! ★`, newly.color, 2.2);
    }
  }

  function isWeaponEvolved(id) {
    if ((upLv[id] || 0) < 5) return false;
    return SYNERGIES.some((s) => s.pair.includes(id) && unlockedSynergies.has(s.id));
  }

  function getSkin() {
    return MECH_SKINS.find((s) => s.id === state.equippedSkin) || MECH_SKINS[0];
  }

  function getAtkMult() {
    const sk = getSkin();
    const metaMult = 1 + (state.meta?.atk || 0) * 0.10;
    const odMult = (upLv.overdrive || 0) >= 4 ? 1.25 : 1.0;
    const dailyMult = isDaily && dailyMutator?.id === 'glass_cannon' ? 1.60 : 1.0;
    return sk.bonusAtk * metaMult * odMult * dailyMult;
  }

  function getMoveSpeed() {
    const sk = getSkin();
    const metaMult = 1 + (state.meta?.spd || 0) * 0.05;
    const od = upLv.overdrive || 0;
    const odMult = 1 + (od >= 1 ? 0.10 : 0) + (od >= 4 ? 0.10 : 0);
    const feverMult = feverTimer > 0 ? 1.22 : (streakBoostTimer > 0 ? 1.10 : 1.0);
    const chillMult = chillTimer > 0 ? 0.72 : 1.0;
    return 6.8 * sk.bonusSpd * metaMult * odMult * feverMult * chillMult;
  }

  function getCritChance() {
    const base = 0.12 + (state.meta?.crit || 0) * 0.05 + ((upLv.overdrive || 0) >= 2 ? 0.12 : 0);
    return Math.min(0.95, base + (feverTimer > 0 ? 0.35 : 0));
  }

  function getPickupRadius() {
    if (magnetPulseTimer > 0 || feverTimer > 0) return 54.0;
    const sk = getSkin();
    const base = 5.4 * (1 + (state.meta?.mag || 0) * 0.18) * (sk.pickupMult || 1.0);
    return base * ((upLv.overdrive || 0) >= 2 ? 1.45 : 1.0);
  }

  function getDashCd() {
    const sk = getSkin();
    const base = (upLv.overdrive || 0) >= 3 ? 2.65 : 3.45;
    const dailyMult = isDaily && dailyMutator?.id === 'parry_rush' ? 0.50 : 1.0;
    return base * (sk.dashCdMult || 1.0) * dailyMult;
  }

  function calcMaxHp() {
    return 100 + (state.meta?.hp || 0) * 24 + ((upLv.overdrive || 0) >= 5 ? 40 : 0);
  }

  function showBanner(text, color = '#ffd166', dur = 1.9) {
    banner = { text, color, life: dur, maxLife: dur, alpha: 1 };
  }

  function addPopup(wx, wy, wz, text, color = '#ffffff', crit = false, big = false) {
    stage.projectToScreen(_tmpV.set(wx, wy, wz), _proj);
    if (!_proj.visible) return;
    // v13 anti-overlap scatter & horizontal arc velocity so multi-hits never stack into "222222"!
    let sx = _proj.x + (Math.random() - 0.5) * (big ? 0.036 : 0.056);
    let sy = _proj.y + (Math.random() - 0.5) * 0.026;
    for (let i = Math.max(0, popups.length - 5); i < popups.length; i++) {
      const prev = popups[i];
      if (Math.abs(prev.x - sx) < 0.055 && Math.abs(prev.y - sy) < 0.032) {
        sx += (sx >= prev.x ? 1 : -1) * 0.044;
        sy -= 0.024;
      }
    }
    const vx = (Math.random() - 0.5) * 0.055;
    popups.push({
      x: sx, y: sy, vx, vy: crit || big ? -0.145 : -0.118,
      text, color, crit, big, scale: crit || big ? 1.50 : 1.18, life: 0.68, maxLife: 0.68, alpha: 1,
    });
    if (popups.length > 12) popups.shift();
  }

  function sync3DOrbitWeapons() {
    const sawLv = upLv.sawblades || 0;
    const sawCount = sawLv > 0 ? Math.min(6, sawLv + 1) : 0;
    const droneLv = upLv.drones || 0;
    const droneCount = droneLv === 0 ? 0 : (droneLv === 1 ? 1 : (droneLv < 4 ? 2 : 3));
    stage.syncOrbitingWeapons(sawCount, sawLv >= 5 || hasSynergy('firestorm'), droneCount, droneLv >= 5);
  }

  function startRun(targetStageNum, endless = false, floor = 1, daily = false) {
    isEndless = endless && !daily;
    isDaily = !!daily;
    dailyMutator = isDaily ? getTodayDailyMutator() : null;
    dailyFirstClearBonus = false;
    if (isDaily) {
      const baseCfg = STAGES[Math.max(0, Math.min(STAGES.length - 1, (dailyMutator.stageNum || 4) - 1))];
      stageNum = baseCfg.num;
      stageCfg = { ...baseCfg, name: `每日·${dailyMutator.name}` };
    } else if (isEndless) {
      endlessFloor = Math.max(1, floor);
      stageCfg = getEndlessStage(endlessFloor);
    } else {
      stageNum = Math.max(1, Math.min(STAGES.length, targetStageNum));
      stageCfg = STAGES[stageNum - 1];
    }

    overlay = null;
    overlayDownId = null;
    overlayGuardT = 0;
    waveIdx = 0;
    bossSpawned = false;
    bossWinTimer = 0;
    treasureSpawned = false;
    supplySpawned = false;
    elitePending = 0;
    mutatorEvent = null;
    pactOffered = false;
    pactCoinMult = 1.0;
    runEnded = false;
    resultWin = false;
    resultRank = 'S';
    runDamageTaken = 0;
    resultNoHit = false;
    resultSpeedClear = false;
    resultNewRecord = false;
    resultTime = 0;
    bossHazards = [];
    bossBeam = null;
    chillTimer = 0;
    whiteFlash = 0;
    streakBoostTimer = 0;
    jumpPadCds = [0, 0, 0, 0];
    jumpPadT = 0; jumpY = 0;
    shrine = { active: false, x: 11.2, z: -5.5, progress: 0, colorHex: 0xffd138, blessingIdx: 0 };
    shrineRespawnCd = 7.5;
    giantTimer = 0;
    timeFreezeTimer = 0;
    cloneTimer = 0;
    cloneFireCd = 0.25;
    giantStompCd.clear();
    entities = [];
    popups = [];
    ultMeteors = [];
    upLv = {};
    unlockedSynergies = new Set();
    const sk = getSkin();
    if (sk.startUpgrade) upLv[sk.startUpgrade] = 1;
    if (isDaily && dailyMutator?.id === 'frost_world') {
      upLv.frost_nova = Math.max(upLv.frost_nova || 0, 2);
    }
    waveShield = sk.waveShield || 0;

    heroMaxHp = calcMaxHp();
    heroHp = heroMaxHp;
    heroX = 0;
    heroZ = 4.6;
    heroVx = 0;
    heroVz = 0;
    heroAimYaw = 0;
    invulnT = 0.5;
    dashCharges = 2;
    dashRegen = 0;
    dashT = 0;
    ultCharge = 0.15;
    rollerBombs = [];
    starHealCd = 0;
    barrelHealCd = 0;
    level = 1;
    xp = 0;
    xpNeed = 136;
    kills = 0;
    combo = 0;
    comboTimer = 0;
    feverTimer = 0;
    magnetPulseTimer = 0;
    barrelAirdropCd = isDaily && dailyMutator?.id === 'barrel_fiesta' ? 6.0 : 13.0;
    dashHitIds.clear();
    hitFlash = 0;
    levelFlash = 0;
    runCoins = 0;
    rerollsLeft = 2;
    runElapsed = 0;
    joyPointerId = null;
    joyDx = 0;
    joyDz = 0;
    pressedBtn = null;
    fireCd = 0.1;
    missileCd = 1.4;
    lightningCd = 1.8;
    frostCd = 2.4;
    droneCd = 0.6;

    stage.clearAllDynamic();
    stage.setWorld(stageCfg.worldId);
    stage.setRigMode(false);
    stage.applyHeroSkin(state.equippedSkin);
    sync3DOrbitWeapons();
    stage.spawnBarrels(BARREL_LAYOUTS[(stageCfg.num + stageCfg.worldId) % BARREL_LAYOUTS.length]);
    if (isDaily && dailyMutator?.id === 'barrel_fiesta') {
      for (const sp of BARREL_LAYOUTS[1]) stage.addBarrel(sp, true);
    }
    stage.setHeroState(heroX, heroZ, 0, 0, 0, false, false, null);
    stage.setJumpPadStates(jumpPadCds);
    stage.setShrineState(shrine);

    beginWave(0);
    refreshHud({ immediate: true });
  }

  function beginWave(idx, skipBanner = false) {
    waveIdx = idx;
    waveQueue = [...(stageCfg.waves[idx] || [])];
    if (idx === 1) elitePending = 1;
    else if (idx >= 2) elitePending = 2;
    const sk = getSkin();
    if ((sk.waveShield || 0) > 0) waveShield = sk.waveShield;

    for (let i = 0; i < 5 && waveQueue.length > 0; i++) {
      spawnEnemy(waveQueue.shift(), false);
    }
    // Wave 2: Golden Treasure Bug + Orbital Supply Pod on opposite wing!
    if (idx === 1 && !treasureSpawned) {
      treasureSpawned = true;
      spawnEnemy('treasure', false);
      if (isDaily && dailyMutator?.id === 'gold_fever') spawnEnemy('treasure', false);
      if (!supplySpawned) {
        supplySpawned = true;
        const supPos = stage.resolveArenaPos(heroX >= 0 ? -10.5 : 10.5, heroZ >= 0 ? -5.8 : 5.8, 1.0);
        stage.spawnSupplyPod(new Vector3(supPos.x, 0.55, supPos.z));
      }
      if (!skipBanner) showBanner('黄金财宝虫 + 天降空投补给!', '#ffd166', 2.2);
    } else if (idx === 2) {
      // Wave 3: Random Arena Mutator Event for thrilling run variety!
      const events = ['barrels', 'treasures', 'jump_mania'];
      mutatorEvent = events[(stageCfg.num + Math.floor(Math.random() * 3)) % events.length];
      if (mutatorEvent === 'barrels') {
        for (const sp of BARREL_LAYOUTS[0]) stage.addBarrel(sp, true);
        if (!skipBanner) showBanner('★ 奇遇：油桶风暴 · 全图链爆! ★', '#ff8824', 2.3);
      } else if (mutatorEvent === 'treasures') {
        for (let k = 0; k < 3; k++) spawnEnemy('treasure', false);
        if (!skipBanner) showBanner('★ 奇遇：财宝虫大暴走 ×3! ★', '#ffd166', 2.3);
      } else {
        jumpPadCds = [0, 0, 0, 0];
        if (!skipBanner) showBanner('★ 奇遇：弹射狂欢 · 飞砸双倍金! ★', '#38f6ff', 2.3);
      }
    } else if (!skipBanner) {
      showBanner(
        isDaily && idx === 0 ? `★ 每日词缀：${dailyMutator.name} ★` : `${stageCfg.name} · 第 ${idx + 1}/${stageCfg.waves.length} 波`,
        isDaily && idx === 0 ? dailyMutator.color : '#42f5ff',
        isDaily && idx === 0 ? 2.2 : 1.7,
      );
    }
    if (idx > 0 && (state.meta?.armor || 0) > 0) {
      const regen = state.meta.armor * 6;
      heroHp = Math.min(heroMaxHp, heroHp + regen);
    }
    spawnCd = 0.42;
  }

  function spawnEnemy(typeKey, isBoss = false) {
    const world = WORLDS[stageCfg.worldId % WORLDS.length] || WORLDS[0];
    let sx = heroX * 0.55;
    let sz = Math.max(-15.5, heroZ - 7.8);
    if (!isBoss) {
      const earlySafe = stageNum === 1 && runElapsed < 4.5;
      for (let tries = 0; tries < 10; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const r = earlySafe ? (8.5 + Math.random() * 2.5) : (8.4 + Math.random() * 3.6);
        sx = heroX + Math.cos(ang) * r;
        sz = heroZ + Math.sin(ang) * r;
        const minDist = earlySafe ? 8.3 : 6.2;
        if (Math.abs(sx) < 16.8 && Math.abs(sz) < 16.8 && Math.hypot(sx - heroX, sz - heroZ) > minDist) break;
      }
    }
    const pos = stage.resolveArenaPos(sx, sz, isBoss ? 1.4 : 0.6);

    if (isBoss) {
      const maxTough = Math.round(stageCfg.bossHp * 0.28);
      const bossBaseDmg = 28 + (stageCfg.worldId % WORLDS.length) * 5;
      const e = {
        id: nextId++, isBoss: true, role: 'boss', name: world.bossName,
        x: pos.x, z: pos.z, y: 0, yaw: 0, hover: 0,
        hp: stageCfg.bossHp, maxHp: stageCfg.bossHp,
        shield: stageCfg.bossShield, maxShield: stageCfg.bossShield, shieldBroken: false,
        toughness: maxTough, maxToughness: maxTough, staggerTimer: 0,
        radius: 1.42, baseScale: 1.05, speed: 2.35 * (isDaily && dailyMutator?.id === 'frost_world' ? 0.85 : 1.0), dmg: bossBaseDmg,
        xp: 120, coins: 45, moveSpeed: 0, seed: Math.random() * 10, dead: false,
        color: 0xff5a18, stateCd: 1.75, atkIdx: 0,
        jumpT: 0.65, jumpDur: 0.65, jumpY: 9.5, skyDrop: true,
        sx: pos.x, sz: pos.z, tx: pos.x, tz: pos.z,
      };
      stage.attachEnemy(e, 'boss_titan', 1.05, world.bossTheme);
      stage.spawnTelegraphRing(pos.x, pos.z, 3.6, 0.65);
      entities.push(e);
      audio.play('boss_roar', 0.78);
      stage.addShake(0.30);
      showBanner(`警告：${world.bossName} 踏地降临!`, '#ff5252', 2.4);
      return e;
    }

    const def = ENEMIES[typeKey] || ENEMIES.roller;
    const makeElite = elitePending > 0 && def.role !== 'treasure' && (typeKey === 'shield' || typeKey === 'dasher' || typeKey === 'mortar');
    if (makeElite) elitePending -= 1;
    const hp = Math.round(def.hp * stageCfg.hpMult * (makeElite ? 2.15 : 1.0));
    const sh = def.shield ? Math.round(def.shield * stageCfg.hpMult * (makeElite ? 1.5 : 1.0)) : 0;
    const frostSlow = isDaily && dailyMutator?.id === 'frost_world' ? 0.85 : 1.0;
    const e = {
      id: nextId++, isBoss: false, isElite: makeElite, role: def.role, name: makeElite ? `精英·${def.name}` : def.name,
      x: pos.x, z: pos.z, y: 0, yaw: 0, hover: def.hover || 0,
      hp, maxHp: hp, shield: sh, maxShield: sh, shieldBroken: false,
      radius: def.radius * (makeElite ? 1.28 : 1.0), baseScale: def.scale * (makeElite ? 1.38 : 1.0),
      speed: def.speed * (makeElite ? 1.08 : 1.0) * frostSlow, dmg: Math.round(def.dmg * (makeElite ? 1.25 : 1.0)),
      xp: Math.round(def.xp * (makeElite ? 2.0 : 1.0)), coins: Math.round(def.coins * (makeElite ? 2.5 : 1.0)),
      moveSpeed: 0, seed: Math.random() * 10, dead: false,
      color: makeElite ? 0xd946ff : def.color, stateCd: 1.2 + Math.random() * 1.4,
      eliteBurstCd: makeElite ? 2.6 : 0,
      charging: false, chargeT: 0, chargeVx: 0, chargeVz: 0,
      fleeLife: def.role === 'treasure' ? 16.0 : 0,
      frozenTimer: 0, vulnTimer: 0, sawCd: 0, touchCd: 0,
    };
    stage.attachEnemy(e, def.model, e.baseScale);
    entities.push(e);
    return e;
  }

  function damageBossToughness(e, amount) {
    if (!e || e.dead || !e.isBoss || (e.staggerTimer || 0) > 0 || amount <= 0) return;
    e.toughness = Math.max(0, (e.toughness || 0) - amount);
    if (e.toughness <= 0) {
      e.staggerTimer = 2.6;
      e.vulnTimer = Math.max(e.vulnTimer || 0, 2.8);
      if (bossBeam && bossBeam.boss === e) {
        bossBeam = null;
        stage.setBossBeam(false);
      }
      stage.spawnShockRing(new Vector3(e.x, 0.24, e.z), 0xffe066, 6.4, 0.5);
      stage.triggerHitStop(0.05);
      stage.addShake(0.32);
      whiteFlash = 0.72;
      audio.play('shield_break', 0.88, 0.9);
      audio.vibrate('heavy');
      addPopup(e.x, 2.8, e.z, '韧性击破 · 1.6×易伤!', '#ffe066', true, true);
      showBanner('★ BOSS 韧性击破 · 瘫痪易伤! ★', '#ffe066', 2.0);
    }
  }

  function damageHero(amount) {
    if (invulnT > 0 || dashT > 0 || jumpPadT > 0 || overlay !== null) return;
    if (waveShield > 0) {
      waveShield -= 1;
      invulnT = 0.72;
      whiteFlash = 0.55;
      stage.spawnShockRing(new Vector3(heroX, 0.2, heroZ), 0x5ce8ff, 5.6, 0.42);
      audio.play('react_vortex', 0.75, 1.15);
      audio.vibrate('medium');
      addPopup(heroX, 1.85, heroZ, '霜雷护盾抵伤!', '#5ce8ff', true, true);
      for (const e of entities) {
        if (!e.dead && Math.hypot(e.x - heroX, e.z - heroZ) < 5.6) {
          damageEnemy(e, 65 * getAtkMult(), (e.x - heroX) * 0.35, (e.z - heroZ) * 0.35, '#5ce8ff', true, 1.6);
        }
      }
      return;
    }
    const dmgReduction = Math.max(0.55, 1 - (state.meta?.armor || 0) * 0.06);
    const giantReduction = giantTimer > 0 ? 0.35 : 1.0;
    const dailyInc = isDaily && dailyMutator?.id === 'glass_cannon' ? 1.40 : 1.0;
    const finalDmg = Math.max(2, Math.round(amount * dmgReduction * giantReduction * dailyInc));
    runDamageTaken += finalDmg;
    const minOpeningHp = (stageNum === 1 && !isEndless && !isDaily && runElapsed < 6.5) ? 24 : 0;
    heroHp = Math.max(minOpeningHp, heroHp - finalDmg);
    invulnT = 0.40;
    hitFlash = 1.0;
    combo = 0;
    stage.addShake(0.22);
    audio.play('player_hit', 0.75);
    audio.vibrate('heavy');
    addPopup(heroX, 1.5, heroZ, `-${finalDmg}`, '#ff4d5a', true, false);
    if (heroHp <= 0) {
      finishRun(false);
    }
  }

  function damageEnemy(e, rawDmg, kx = 0, kz = 0, color = '#ffffff', forceCrit = false, freezeSec = 0, noShatter = false, staggerMult = 0.14) {
    if (!e || e.dead) return;
    const isCrit = forceCrit || Math.random() < getCritChance();
    let dmg = rawDmg * (isCrit ? 1.65 : 1.0);
    if (e.isBoss && (e.staggerTimer || 0) > 0) dmg *= 1.60;
    else if (e.vulnTimer > 0 || timeFreezeTimer > 0) dmg *= 1.32;
    if (e.shield > 0) {
      e.shield -= dmg;
      dmg *= 0.45;
      if (e.shield <= 0) {
        e.shield = 0;
        stage.breakEnemyShield(e);
        audio.play('shield_break', 0.68);
        addPopup(e.x, e.isBoss ? 2.6 : 1.5, e.z, '破盾易伤!', '#42f5ff', true, false);
        e.vulnTimer = Math.max(e.vulnTimer || 0, 4.0);
        if (e.isBoss) stage.spawnMagnetOrb(new Vector3(e.x, 0.65, e.z + 1.8));
      }
    }
    if (e.isBoss && staggerMult > 0) {
      damageBossToughness(e, rawDmg * staggerMult);
    }
    if (isCrit && hasSynergy('star_overload') && starHealCd <= 0) {
      starHealCd = 0.45;
      heroHp = Math.min(heroMaxHp, heroHp + 1);
    }
    if (freezeSec > 0) {
      e.frozenTimer = Math.max(e.frozenTimer || 0, e.isBoss ? freezeSec * 0.45 : freezeSec);
    }
    e.hp -= dmg;
    stage.flashEnemyHit(e, e.isBoss ? kx * 0.2 : kx, e.isBoss ? kz * 0.2 : kz, (e.frozenTimer || 0) > 0);
    if (isCrit) stage.spawnImpactSpark(new Vector3(e.x, e.isBoss ? 1.4 : 0.82, e.z), 0xffe066, true);
    addPopup(e.x, e.isBoss ? 2.4 : 1.35, e.z, `${Math.round(dmg)}${isCrit ? '!' : ''}`, isCrit ? '#ffe066' : color, isCrit, false);

    if (e.hp <= 0) {
      e.dead = true;
      kills += 1;
      combo += 1;
      comboTimer = 3.4;
      const st = ensureStats();
      st.totalKills += 1;
      if (combo > st.maxCombo) st.maxCombo = combo;

      // v14 Roller death self-destruct: 0.55s flashing red telegraph ring (r=2.2m), deals 16 dmg!
      if (e.role === 'swarm') {
        rollerBombs.push({ x: e.x, z: e.z, delay: 0.55, radius: 2.2, dmg: 16 });
        stage.spawnTelegraphRing(e.x, e.z, 2.2, 0.55);
      }

      if (e.role === 'treasure') {
        st.totalTreasures += 1;
        stage.spawnChestOrb(new Vector3(e.x, 0.55, e.z));
        showBanner('击破黄金财宝虫 · 掉落幸运宝箱!', '#ffd166', 2.0);
        cloud.markDirty();
      } else if (e.isElite) {
        stage.triggerHitStop(0.045);
        whiteFlash = 0.55;
        stage.spawnChestOrb(new Vector3(e.x, 0.55, e.z));
        stage.spawnMagnetOrb(new Vector3(e.x + 1.1, 0.65, e.z));
        showBanner('斩杀紫金精英 · 爆出幸运宝箱!', '#e288ff', 2.0);
      }

      if (feverTimer > 0) {
        feverTimer = Math.min(6.0, feverTimer + 0.22);
      } else if (combo === 18) {
        feverTimer = 6.0;
        levelFlash = 1.0;
        stage.spawnShockRing(new Vector3(heroX, 0.2, heroZ), 0xffd138, 6.2, 0.45);
        audio.play('react_superconduct', 0.78, 1.15);
        showBanner('★ 星穹狂暴 · 火力全开! ★', '#ffe066', 2.1);
        cloud.markDirty();
      } else if (combo === 5) {
        showBanner('五连破阵!', '#42f5ff', 1.2);
      } else if (combo === 10) {
        showBanner('十连收割!', '#ffae2b', 1.3);
      } else if (combo === 25) {
        streakBoostTimer = 4.0;
        whiteFlash = 0.42;
        showBanner('★ 超神清场 · 射速飙升! ★', '#ff7a2b', 1.8);
      } else if (combo === 50) {
        streakBoostTimer = 5.0;
        whiteFlash = 0.55;
        showBanner('★ 元素风暴 · 50连斩! ★', '#ffe066', 2.0);
      } else if (combo === 100) {
        streakBoostTimer = 6.0;
        whiteFlash = 0.68;
        showBanner('★ 星穹主宰 · 百连无双!! ★', '#ff5268', 2.2);
      }
      if (kills % 15 === 0) {
        stage.spawnMagnetOrb(new Vector3(e.x, 0.65, e.z));
      }

      const sk = getSkin();
      const dailyCoinMult = isDaily && dailyMutator?.id === 'gold_fever' ? 1.5 : 1.0;
      const coinGain = Math.round((e.coins || 8) * (mutatorEvent === 'jump_mania' ? 2 : 1) * (sk.coinMult || 1.0) * pactCoinMult * dailyCoinMult);
      runCoins += coinGain;
      state.coins = (state.coins || 0) + coinGain;
      cloud.markDirty();
      const ultGain = (e.isBoss ? 0.5 : 0.048) * (hasSynergy('star_overload') ? 2.0 : 1.0) * (sk.ultMult || 1.0);
      ultCharge = Math.min(1, ultCharge + ultGain);
      stage.killEnemyVisual(e, e.color || 0xff6b24);
      const orbs = e.isBoss ? 10 : (e.role === 'treasure' ? 6 : 2);
      const perXp = Math.max(8, Math.round((e.xp || 14) / orbs));
      for (let i = 0; i < orbs; i++) {
        stage.spawnXpOrb(new Vector3(e.x, 0.7, e.z), perXp, e.isBoss || e.role === 'treasure' || i === 0);
      }
      if (!noShatter && e.frozenTimer > 0 && !e.isBoss) {
        stage.spawnDebrisBurst(new Vector3(e.x, 0.8, e.z), 0x62f2ff, 10, 7.4, 0.9, 0.42);
        stage.spawnShockRing(new Vector3(e.x, 0.2, e.z), 0x52e8ff, 2.8, 0.30);
        for (const oe of entities) {
          if (oe !== e && !oe.dead && Math.hypot(oe.x - e.x, oe.z - e.z) < 2.8) {
            damageEnemy(oe, 24 * getAtkMult(), 0, 0, '#5ce8ff', false, 0, true);
          }
        }
      }
      if (e.isBoss) {
        audio.play('boss_explode', 0.85);
        stage.triggerHitStop(0.055);
        whiteFlash = 0.85;
        stage.triggerSlowMo(0.45);
        stage.addShake(0.38);
        bossWinTimer = 0.65;
      } else {
        audio.play(isCrit ? 'weak_crit' : 'armor_ricochet', 0.42);
      }
    }
  }

  function findSynergyHint(upgradeId) {
    if ((upLv[upgradeId] || 0) > 0) return null;
    for (const syn of SYNERGIES) {
      if (unlockedSynergies.has(syn.id)) continue;
      if (syn.pair[0] === upgradeId && (upLv[syn.pair[1]] || 0) > 0) return syn.name;
      if (syn.pair[1] === upgradeId && (upLv[syn.pair[0]] || 0) > 0) return syn.name;
    }
    return null;
  }

  function findSynergyPartner(upgradeId) {
    for (const syn of SYNERGIES) {
      const idx = syn.pair.indexOf(upgradeId);
      if (idx === -1) continue;
      const otherId = syn.pair[1 - idx];
      const other = UPGRADES.find((u) => u.id === otherId);
      return { synName: syn.name, partnerName: other ? other.name : otherId, unlocked: unlockedSynergies.has(syn.id) };
    }
    return null;
  }

  function rollLevelChoices() {
    const avail = UPGRADES.filter((u) => (upLv[u.id] || 0) < u.maxLv);
    for (let i = avail.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [avail[i], avail[j]] = [avail[j], avail[i]];
    }
    // Prioritize surfacing 1 synergy-completing upgrade if available!
    avail.sort((a, b) => (findSynergyHint(b.id) ? 1 : 0) - (findSynergyHint(a.id) ? 1 : 0));
    return avail.slice(0, 3).map((u) => {
      const curLv = upLv[u.id] || 0;
      const sp = findSynergyPartner(u.id);
      return {
        id: u.id, name: u.name, icon: u.icon, color: u.color,
        curLv, nextLv: curLv + 1, maxLv: u.maxLv,
        synergyHint: findSynergyHint(u.id),
        synergyPartner: sp ? `${sp.synName}（配${sp.partnerName}）` : null,
        desc: u.descByLv[curLv] || u.descByLv[u.descByLv.length - 1],
      };
    });
  }

  function applyUpgrade(choice, fromChest = false) {
    if (!choice) return;
    upLv[choice.id] = Math.min(choice.maxLv, (upLv[choice.id] || 0) + 1);
    audio.play('react_superconduct', 0.72);
    audio.vibrate('medium');
    if (choice.id === 'overdrive') {
      heroMaxHp = calcMaxHp();
      const heal = upLv.overdrive >= 5 ? heroMaxHp : Math.round(heroMaxHp * 0.35);
      heroHp = Math.min(heroMaxHp, heroHp + heal);
      addPopup(heroX, 1.7, heroZ, `+${heal} 生命`, '#42f58d', true, false);
    }
    checkNewSynergies();
    sync3DOrbitWeapons();
    levelFlash = 1.0;
    stage.spawnShockRing(new Vector3(heroX, 0.16, heroZ), 0xffe066, 4.4, 0.4);
    if (!fromChest) {
      showBanner(`进化：${choice.name} LV.${upLv[choice.id]}`, choice.color, 1.6);
      overlay = null;
    }
    refreshHud({ immediate: true });
  }

  function triggerDash() {
    if (dashCharges <= 0 || dashT > 0 || overlay !== null) return;
    dashCharges -= 1;
    dashT = 0.25;
    dashHitIds.clear();
    invulnT = Math.max(invulnT, 0.34);
    const hasInput = Math.hypot(joyDx, joyDz) > 0.12;
    if (hasInput) {
      const len = Math.hypot(joyDx, joyDz);
      dashDirX = joyDx / len;
      dashDirZ = joyDz / len;
    } else {
      dashDirX = -Math.sin(heroAimYaw);
      dashDirZ = -Math.cos(heroAimYaw);
    }
    if (stage.countNearEnemyProjectiles(heroX, heroZ, 1.75) > 0) {
      ultCharge = Math.min(1, ultCharge + 0.25);
      ensureStats().totalDodges += 1;
      cloud.markDirty();
      stage.triggerSlowMo(0.20);
      stage.spawnShockRing(new Vector3(heroX, 0.22, heroZ), 0x42f5ff, 4.6, 0.34);
      addPopup(heroX, 1.9, heroZ, '极限闪避 +25%必杀!', '#42f5ff', true, true);
    }
    stage.triggerHeroDashFx();
    audio.play('skill_emp', 0.58, 1.25);
    audio.vibrate('light');

    if ((upLv.flame_trail || 0) >= 3) {
      stage.spawnShockRing(new Vector3(heroX, 0.16, heroZ), 0xff6b1a, 4.5, 0.42);
      for (const e of entities) {
        if (!e.dead && Math.hypot(e.x - heroX, e.z - heroZ) < 4.5) {
          damageEnemy(e, 48 * getAtkMult(), (e.x - heroX) * 0.2, (e.z - heroZ) * 0.2, '#ff7b24', true);
        }
      }
    }
    refreshHud({ immediate: true });
  }

  function triggerUltimate() {
    if (ultCharge < 1 || overlay !== null) return;
    ultCharge = 0;
    invulnT = Math.max(invulnT, 1.25);
    levelFlash = 1.0;
    magnetPulseTimer = Math.max(magnetPulseTimer, 1.8);
    stage.clearEnemyProjectiles();
    stage.triggerSlowMo(0.24);
    audio.play('boss_explode', 0.82);
    audio.vibrate('heavy');
    showBanner('★ 黑洞聚怪 · 星穹陨星歼灭! ★', '#d699ff', 2.1);

    // Phase 1: Spawn Swirling 3D Black Hole Vortex at densest cluster (sucks all foes into one ball!)
    const alive = entities.filter((e) => !e.dead);
    let bx = heroX - Math.sin(heroAimYaw) * 4.2;
    let bz = heroZ - Math.cos(heroAimYaw) * 4.2;
    if (alive.length > 0) {
      let best = alive[0]; let bestScore = -1;
      for (const cand of alive) {
        let sc = cand.isBoss ? 4 : 1;
        for (const o of alive) if (Math.hypot(o.x - cand.x, o.z - cand.z) < 7.5) sc += 1;
        if (sc > bestScore) { bestScore = sc; best = cand; }
      }
      bx = best.x; bz = best.z;
    }
    const bhPos = stage.resolveArenaPos(bx, bz, 0.8);
    stage.spawnBlackHole(bhPos.x, bhPos.z, 1.35, 14.5);

    // Phase 2: 7 Orbital Plasma Meteors converge onto the vacuumed pile!
    for (let i = 0; i < 7; i++) {
      const spread = i === 0 ? 0 : 2.3;
      const a = (i / 6) * Math.PI * 2;
      const tx = bhPos.x + (i === 0 ? 0 : Math.cos(a) * spread);
      const tz = bhPos.z + (i === 0 ? 0 : Math.sin(a) * spread);
      const clamped = stage.resolveArenaPos(tx, tz, 0.5);
      ultMeteors.push({ delay: 0.36 + i * 0.11, x: clamped.x, z: clamped.z });
    }
    refreshHud({ immediate: true });
  }

  function finishRun(win) {
    if (runEnded) return;
    runEnded = true;
    bossWinTimer = 0;
    resultWin = win;
    overlay = 'result';
    overlayDownId = null;
    overlayGuardT = 0.24;
    joyPointerId = null;
    joyDx = 0;
    joyDz = 0;
    const hpPct = heroHp / Math.max(1, heroMaxHp);
    resultRank = win ? (hpPct >= 0.82 ? 'SSS' : (hpPct >= 0.52 ? 'S' : 'A')) : 'B';
    resultTime = Math.max(1, Math.round(runElapsed * 10) / 10);
    resultNoHit = win && runDamageTaken === 0;
    resultSpeedClear = win && runElapsed <= 90;
    resultNewRecord = false;
    const runScore = kills * 100 + level * 250 + (win ? 500 : 0) + (resultNoHit ? 600 : 0) + (resultSpeedClear ? 400 : 0);
    const st = ensureStats();
    if (win) {
      runCoins += stageCfg.rewardCoins;
      state.coins = (state.coins || 0) + stageCfg.rewardCoins;
      if (resultNoHit) st.noHitClears += 1;
      if (resultSpeedClear) st.speedClears += 1;
      if (isDaily && dailyMutator) {
        if (state.dailyClearedDate !== dailyMutator.dateKey) {
          state.dailyClearedDate = dailyMutator.dateKey;
          runCoins += dailyMutator.reward;
          state.coins = (state.coins || 0) + dailyMutator.reward;
          dailyFirstClearBonus = true;
        }
      } else if (isEndless) {
        state.bestEndless = Math.max(state.bestEndless || 0, endlessFloor);
      } else {
        state.clearedStages = Math.max(state.clearedStages || 0, stageNum);
        st.clearedStages = state.clearedStages;
        const order = { A: 1, S: 2, SSS: 3 };
        const prev = state.stageRanks?.[stageNum];
        if (!prev || (order[resultRank] || 0) > (order[prev] || 0)) {
          state.stageRanks[stageNum] = resultRank;
        }
        const prevTime = state.bestTimes?.[stageNum];
        if (!prevTime || resultTime < prevTime) {
          state.bestTimes[stageNum] = resultTime;
          resultNewRecord = true;
        }
        if (stageNum >= (state.bestStage || 1) && stageNum < STAGES.length) {
          state.bestStage = stageNum + 1;
        }
      }
      state.leaderboard.push({
        stage: stageCfg.name,
        time: resultTime,
        kills,
        rank: resultRank,
        noHit: resultNoHit,
        score: runScore,
      });
      state.leaderboard.sort((a, b) => b.score - a.score);
      state.leaderboard = state.leaderboard.slice(0, 5);
    }
    if (runScore > (state.bestScore || 0)) {
      state.bestScore = runScore;
      resultNewRecord = true;
    }
    stage.setBossBeam(false);
    stage.setJumpLandingTarget(false);
    cloud.markDirty();
    cloud.flushNow();
    refreshHud({ immediate: true });
  }

  function handleOverlayClick(hit) {
    if (!hit) return;
    audio.unlock();
    audio.play('ui_click', 0.72);
    if (overlay === 'pact') {
      overlay = null;
      overlayDownId = null;
      if (hit.id === 'pact_a') {
        const hpCost = Math.max(10, Math.round(heroHp * 0.30));
        heroHp = Math.max(15, heroHp - hpCost);
        const picks = rollLevelChoices();
        let upgraded = [];
        for (let i = 0; i < Math.min(2, picks.length); i++) {
          applyUpgrade(picks[i], true);
          upgraded.push(picks[i].name);
        }
        whiteFlash = 0.65;
        showBanner(upgraded.length > 0 ? `★ 血祭进化：${upgraded.join(' + ')}! ★` : '★ 血祭进化完成! ★', '#ff5268', 2.2);
      } else if (hit.id === 'pact_b') {
        pactCoinMult = 1.30;
        const pool = ['roller', 'dasher', 'shield', 'mortar'];
        for (let i = 0; i < 6; i++) spawnEnemy(pool[i % pool.length], false);
        const chPos = stage.resolveArenaPos(heroX + (heroX >= 0 ? -3.2 : 3.2), heroZ, 0.8);
        stage.spawnChestOrb(new Vector3(chPos.x, 0.55, chPos.z));
        whiteFlash = 0.55;
        showBanner('★ 狂潮豪赌：+6怪 · 掉落宝箱 · 金币+30%! ★', '#ffd166', 2.3);
      } else {
        heroHp = Math.min(heroMaxHp, heroHp + 20);
        showBanner('稳健前行 · 恢复 +20 生命', '#42f58d', 1.6);
      }
      beginWave(waveIdx + 1, true);
      refreshHud({ immediate: true });
      return;
    }
    if (overlay === 'levelup') {
      if (hit.id.startsWith('pick_card_')) {
        applyUpgrade(levelChoices[hit.data], false);
      } else if (hit.id === 'levelup_reroll' && rerollsLeft > 0) {
        rerollsLeft -= 1;
        levelChoices = rollLevelChoices();
        audio.play('shell_clink', 0.6, 1.25);
        refreshHud({ immediate: true });
      }
      return;
    }
    if (overlay === 'camp') {
      if (hit.id === 'camp_resume') {
        overlay = runEnded ? 'result' : null;
        overlayDownId = null;
        refreshHud({ immediate: true });
      }
      else if (hit.id === 'camp_mute') { audio.setMuted(!audio.isMuted()); refreshHud({ immediate: true }); }
      else if (hit.id === 'camp_restart') { startRun(stageNum, isEndless, endlessFloor, isDaily); }
      else if (hit.id === 'camp_tab_stages') { campTab = 'stages'; refreshHud({ immediate: true }); }
      else if (hit.id === 'camp_tab_upgrades') { campTab = 'upgrades'; refreshHud({ immediate: true }); }
      else if (hit.id === 'camp_tab_bounties') { campTab = 'bounties'; refreshHud({ immediate: true }); }
      else if (hit.id === 'camp_tab_codex') { campTab = 'codex'; refreshHud({ immediate: true }); }
      else if (hit.id.startsWith('camp_stage_')) { startRun(hit.data, false, 1, false); }
      else if (hit.id === 'camp_endless') { startRun(1, true, 1, false); }
      else if (hit.id === 'camp_daily') { startRun(1, false, 1, true); }
      else if (hit.id.startsWith('camp_claim_')) {
        const b = BOUNTIES.find((x) => x.id === hit.data);
        const st = ensureStats();
        if (b && !state.claimedBounties.includes(b.id)) {
          const cur = b.stat === 'clearedStages' ? (state.clearedStages || 0) : (st[b.stat] || 0);
          if (cur >= b.target) {
            state.claimedBounties.push(b.id);
            state.coins = (state.coins || 0) + b.reward;
            audio.play('react_superconduct', 0.78, 1.2);
            cloud.markDirty();
            cloud.flushNow();
            refreshHud({ immediate: true });
          }
        }
      } else if (hit.id.startsWith('camp_skin_')) {
        const sk = MECH_SKINS.find((s) => s.id === hit.data);
        if (!sk) return;
        const owned = (state.ownedSkins || []).includes(sk.id);
        if (owned) {
          state.equippedSkin = sk.id;
          stage.applyHeroSkin(sk.id);
          cloud.markDirty();
        } else if ((state.coins || 0) >= sk.cost) {
          state.coins -= sk.cost;
          state.ownedSkins = [...(state.ownedSkins || ['vanguard']), sk.id];
          state.equippedSkin = sk.id;
          stage.applyHeroSkin(sk.id);
          audio.play('react_superconduct', 0.72);
          cloud.markDirty();
        }
        refreshHud({ immediate: true });
      } else if (hit.id.startsWith('camp_meta_')) {
        const id = hit.data;
        const cur = state.meta?.[id] || 0;
        const cost = getMetaCost(id, cur);
        if (cost > 0 && (state.coins || 0) >= cost) {
          state.coins -= cost;
          state.meta[id] = cur + 1;
          heroMaxHp = calcMaxHp();
          if (id === 'hp') heroHp = Math.min(heroMaxHp, heroHp + 24);
          audio.play('react_superconduct', 0.65);
          cloud.markDirty();
          refreshHud({ immediate: true });
        }
      }
      return;
    }
    if (overlay === 'result') {
      if (hit.id === 'result_camp') {
        overlay = 'camp';
        campTab = countUnclaimedBounties() > 0 ? 'bounties' : 'upgrades';
        refreshHud({ immediate: true });
      } else if (hit.id === 'result_next') {
        if (isDaily) {
          startRun(1, false, 1, true);
        } else if (resultWin) {
          if (isEndless) startRun(1, true, endlessFloor + 1, false);
          else if (stageNum < STAGES.length) startRun(stageNum + 1, false, 1, false);
          else startRun(1, true, 1, false);
        } else {
          startRun(stageNum, isEndless, endlessFloor, false);
        }
      }
    }
  }

  // Dynamic Follow-Thumb Joystick: follows finger past maxR so reversing direction has ZERO lag!
  function updateJoystickFromUV(uv) {
    const sz = view.getSize();
    let dxPx = (uv.x - joyBaseX) * sz.width;
    let dyPx = (uv.y - joyBaseY) * sz.height;
    const maxR = 46;
    let dist = Math.hypot(dxPx, dyPx);
    if (dist > maxR) {
      const nx = dxPx / dist;
      const ny = dyPx / dist;
      // Gently pull joystick anchor behind thumb so instant turn-around is effortless on mobile!
      const pull = dist - maxR;
      joyBaseX = Math.max(0.10, Math.min(0.86, joyBaseX + (nx * pull * 0.85) / sz.width));
      joyBaseY = Math.max(0.24, Math.min(0.88, joyBaseY + (ny * pull * 0.85) / sz.height));
      dxPx = (uv.x - joyBaseX) * sz.width;
      dyPx = (uv.y - joyBaseY) * sz.height;
      dist = Math.hypot(dxPx, dyPx);
    }
    const clamped = Math.min(maxR, dist);
    const nx = dist > 2 ? (dxPx / dist) : 0;
    const ny = dist > 2 ? (dyPx / dist) : 0;
    joyKnobX = joyBaseX + (nx * clamped) / sz.width;
    joyKnobY = joyBaseY + (ny * clamped) / sz.height;
    const strength = dist > 4 ? Math.min(1, dist / maxR) : 0;
    joyDx = nx * strength;
    joyDz = ny * strength;
    if (strength > 0.15) hasMovedOnce = true;
  }

  function mount() {
    mounted = true;
    audio.startBgm();
    startRun(Math.min(STAGES.length, state.bestStage || 1), false, 1);
  }

  function unmount() {
    mounted = false;
    audio.stopBgm();
    bossWinTimer = 0;
    joyPointerId = null;
    pressedBtn = null;
    overlayDownId = null;
    stage.clearAllDynamic();
    entities = [];
    popups = [];
    rollerBombs = [];
    bossHazards = [];
    ultMeteors = [];
    bossBeam = null;
    joyDx = 0;
    joyDz = 0;
  }

  function cancel() {
    joyPointerId = null;
    joyDx = 0;
    joyDz = 0;
    pressedBtn = null;
    overlayDownId = null;
  }

  function handleInput(type, event) {
    if (!mounted) return null;
    const uv = view.pointerToUV(event);
    if (!uv) return null;

    if (overlay !== null) {
      if (type === 'pointerdown') {
        if (overlayGuardT <= 0) {
          const hit = view.hitTest(uv);
          overlayDownId = hit ? hit.id : null;
        }
      } else if (type === 'pointerup') {
        const downId = overlayDownId;
        overlayDownId = null;
        if (overlayGuardT <= 0 && downId) {
          const hit = view.hitTest(uv);
          if (hit && hit.id === downId) handleOverlayClick(hit);
        }
      } else if (type === 'pointercancel') {
        overlayDownId = null;
      }
      return null;
    }

    if (type === 'pointerdown') {
      audio.unlock();
      const hit = view.hitTest(uv);
      if (hit) {
        if (hit.id === 'btn_dash') { pressedBtn = 'btn_dash'; pressedBtnTimer = 0.14; triggerDash(); return null; }
        if (hit.id === 'btn_ult') { pressedBtn = 'btn_ult'; pressedBtnTimer = 0.14; triggerUltimate(); return null; }
        if (hit.id === 'btn_pause') {
          audio.play('ui_click', 0.72);
          overlay = 'camp';
          overlayDownId = null;
          overlayGuardT = 0.12;
          campTab = countUnclaimedBounties() > 0 ? 'bounties' : campTab;
          joyPointerId = null;
          joyDx = 0;
          joyDz = 0;
          refreshHud({ immediate: true });
          return null;
        }
      }
      // Full-screen single-thumb OR dual-thumb dynamic floating joystick anywhere outside buttons!
      if (joyPointerId === null && view.isInteractiveUV(uv)) {
        joyPointerId = event.pointerId;
        joyBaseX = Math.max(0.10, Math.min(0.86, uv.x));
        joyBaseY = Math.max(0.24, Math.min(0.88, uv.y));
        joyKnobX = joyBaseX;
        joyKnobY = joyBaseY;
        joyDx = 0;
        joyDz = 0;
        refreshHud({ immediate: true });
      }
      return null;
    }

    if (type === 'pointermove' && event.pointerId === joyPointerId) {
      updateJoystickFromUV(uv);
      return null;
    }

    if ((type === 'pointerup' || type === 'pointercancel') && event.pointerId === joyPointerId) {
      joyPointerId = null;
      joyDx = 0;
      joyDz = 0;
      refreshHud({ immediate: true });
    }
    return null;
  }

  function update(t, rawDt) {
    if (!mounted) return;
    audio.setBgmDuck(overlay !== null);
    if (overlay !== null) {
      if (overlayGuardT > 0) overlayGuardT = Math.max(0, overlayGuardT - rawDt);
      stage.update(t, 0.0001, entities, 0);
      return;
    }

    if (bossWinTimer > 0) {
      bossWinTimer -= rawDt;
      if (bossWinTimer <= 0) {
        finishRun(true);
        return;
      }
    }

    runElapsed += rawDt;
    if (invulnT > 0) invulnT -= rawDt;
    if (starHealCd > 0) starHealCd = Math.max(0, starHealCd - rawDt);
    if (barrelHealCd > 0) barrelHealCd = Math.max(0, barrelHealCd - rawDt);
    if (chillTimer > 0) chillTimer = Math.max(0, chillTimer - rawDt);
    if (giantTimer > 0) giantTimer = Math.max(0, giantTimer - rawDt);
    if (timeFreezeTimer > 0) timeFreezeTimer = Math.max(0, timeFreezeTimer - rawDt);
    if (cloneTimer > 0) cloneTimer = Math.max(0, cloneTimer - rawDt);
    for (let i = 0; i < jumpPadCds.length; i++) {
      if (jumpPadCds[i] > 0) jumpPadCds[i] = Math.max(0, jumpPadCds[i] - rawDt);
    }
    for (const [k, v] of giantStompCd) {
      if (v - rawDt <= 0) giantStompCd.delete(k);
      else giantStompCd.set(k, v - rawDt);
    }
    if (pressedBtnTimer > 0) {
      pressedBtnTimer -= rawDt;
      if (pressedBtnTimer <= 0) pressedBtn = null;
    }
    if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - rawDt);
    if (streakBoostTimer > 0) streakBoostTimer = Math.max(0, streakBoostTimer - rawDt);
    if (magnetPulseTimer > 0) magnetPulseTimer = Math.max(0, magnetPulseTimer - rawDt);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - rawDt * 4.2);
    if (whiteFlash > 0) whiteFlash = Math.max(0, whiteFlash - rawDt * 5.0);
    if (levelFlash > 0) levelFlash = Math.max(0, levelFlash - rawDt * 2.5);
    if (comboTimer > 0) {
      comboTimer -= rawDt;
      if (comboTimer <= 0 && feverTimer <= 0) combo = 0;
    }

    barrelAirdropCd -= rawDt;
    if (barrelAirdropCd <= 0) {
      const fiesta = isDaily && dailyMutator?.id === 'barrel_fiesta';
      barrelAirdropCd = fiesta ? 6.0 : 12.0;
      if (stage.getAliveBarrelCount() < (fiesta ? 7 : 4)) {
        const spots = BARREL_LAYOUTS[Math.floor(Math.random() * BARREL_LAYOUTS.length)];
        for (let i = 0; i < (fiesta ? 3 : 2); i++) {
          const sp = spots[(Math.floor(runElapsed) + i) % spots.length];
          if (Math.hypot(sp.x - heroX, sp.z - heroZ) > 2.8) stage.addBarrel(sp, true);
        }
      }
    }

    if (xpChimeReset > 0) {
      xpChimeReset -= rawDt;
      if (xpChimeReset <= 0) xpChimeStreak = 0;
    }
    if (banner) {
      banner.life -= rawDt;
      banner.alpha = Math.min(1, banner.life / 0.4);
      if (banner.life <= 0) banner = null;
    }

    if (dashCharges < 2) {
      dashRegen += rawDt / getDashCd();
      if (dashRegen >= 1) {
        dashRegen -= 1;
        dashCharges = Math.min(2, dashCharges + 1);
      }
    } else {
      dashRegen = 0;
    }

    let moveX = joyDx;
    let moveZ = joyDz;
    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 1) { moveX /= mLen; moveZ /= mLen; }

    // Kinetic Jump Pad Aerial Leap + Massive 6.5m Slam!
    if (jumpPadT > 0) {
      jumpPadT -= rawDt;
      const k = 1 - Math.max(0, jumpPadT / jumpPadDur);
      heroX = jumpSx + (jumpTx - jumpSx) * k;
      heroZ = jumpSz + (jumpTz - jumpSz) * k;
      jumpY = Math.sin(k * Math.PI) * 5.6;
      heroVx = (jumpTx - jumpSx) / jumpPadDur;
      heroVz = (jumpTz - jumpSz) / jumpPadDur;
      if (jumpPadT <= 0) {
        jumpY = 0;
        stage.spawnMeteorStrike(heroX, heroZ);
        stage.spawnShockRing(new Vector3(heroX, 0.16, heroZ), 0x38f6ff, 6.6, 0.48);
        stage.triggerHitStop(0.042);
        whiteFlash = 0.55;
        audio.play('boss_explode', 0.80);
        audio.vibrate('heavy');
        addPopup(heroX, 2.1, heroZ, '弹射震地暴击!', '#38f6ff', true, true);
        const slamDmg = 220 * getAtkMult();
        for (const e of entities) {
          if (!e.dead && Math.hypot(e.x - heroX, e.z - heroZ) < 6.6) {
            const d = Math.max(0.1, Math.hypot(e.x - heroX, e.z - heroZ));
            damageEnemy(e, slamDmg, ((e.x - heroX) / d) * 1.4, ((e.z - heroZ) / d) * 1.4, '#38f6ff', true, 0, false, 3.0);
          }
        }
      }
    } else if (dashT > 0) {
      dashT -= rawDt;
      heroVx = dashDirX * 17.5;
      heroVz = dashDirZ * 17.5;
      // Bullet Parry on Dash! Slices enemy bullets & reflects them as piercing golden homing bolts!
      const sk = getSkin();
      const parryDmg = 125 * getAtkMult() * (sk.parryDmgMult || 1.0);
      const parried = stage.parryEnemyProjectiles(heroX, heroZ, 2.55, parryDmg);
      if (parried > 0) {
        const parryUlt = isDaily && dailyMutator?.id === 'parry_rush' ? 0.30 : 0.15;
        ultCharge = Math.min(1, ultCharge + parried * parryUlt * (sk.ultMult || 1.0));
        ensureStats().totalDodges += parried;
        cloud.markDirty();
        stage.triggerHitStop(0.032);
        whiteFlash = 0.42;
        audio.play('shield_break', 0.78, 1.35);
        audio.vibrate('medium');
        addPopup(heroX, 2.0, heroZ, parried > 1 ? `斩弹反杀 ×${parried}!` : '斩弹反杀!', '#ffe066', true, true);
        for (const b of entities) {
          if (!b.dead && b.isBoss) damageBossToughness(b, 85 * parried);
        }
      }
      for (const e of entities) {
        if (e.dead || dashHitIds.has(e.id)) continue;
        if (Math.hypot(e.x - heroX, e.z - heroZ) < e.radius + 1.1) {
          dashHitIds.add(e.id);
          damageEnemy(e, 46 * getAtkMult(), dashDirX * 0.55, dashDirZ * 0.55, '#42f5ff', true);
          stage.triggerHitStop(0.022);
        }
      }
      const nextHero = stage.resolveArenaPos(heroX + heroVx * rawDt, heroZ + heroVz * rawDt, 0.62);
      heroX = nextHero.x; heroZ = nextHero.z;
    } else {
      const spd = getMoveSpeed() * (giantTimer > 0 ? 1.18 : 1.0);
      heroVx = moveX * spd;
      heroVz = moveZ * spd;
      const nextHero = stage.resolveArenaPos(heroX + heroVx * rawDt, heroZ + heroVz * rawDt, 0.62);
      heroX = nextHero.x; heroZ = nextHero.z;

      // Check stepping on any ready Kinetic Jump Pad!
      for (let i = 0; i < JUMP_PADS.length; i++) {
        if (jumpPadCds[i] > 0) continue;
        const jp = JUMP_PADS[i];
        if (Math.hypot(heroX - jp.x, heroZ - jp.z) < 1.25) {
          jumpPadCds[i] = mutatorEvent === 'jump_mania' ? 1.6 : 4.2;
          jumpPadT = jumpPadDur;
          jumpSx = heroX; jumpSz = heroZ;
          // Aim landing at densest enemy cluster or arena center!
          let lx = 0; let lz = 0;
          const alive = entities.filter((e) => !e.dead && Math.hypot(e.x - heroX, e.z - heroZ) > 4.5);
          if (alive.length > 0) {
            alive.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
            lx = alive[0].x; lz = alive[0].z;
          }
          const land = stage.resolveArenaPos(lx, lz, 0.8);
          jumpTx = land.x; jumpTz = land.z;
          invulnT = Math.max(invulnT, jumpPadDur + 0.25);
          stage.spawnShockRing(new Vector3(jp.x, 0.14, jp.z), 0x38f6ff, 3.8, 0.35);
          audio.play('skill_emp', 0.72, 1.38);
          audio.vibrate('medium');
          addPopup(jp.x, 1.8, jp.z, '超速弹射!', '#38f6ff', true, true);
          break;
        }
      }
    }
    stage.setJumpPadStates(jumpPadCds);
    stage.setJumpLandingTarget(jumpPadT > 0, jumpTx, jumpTz, jumpPadT > 0 ? (1 - Math.max(0, jumpPadT / jumpPadDur)) : 0);

    // Giant Titan Mode: Stomp straight through mobs for huge crush damage!
    if (giantTimer > 0 && jumpPadT <= 0) {
      for (const e of entities) {
        if (e.dead || giantStompCd.has(e.id)) continue;
        if (Math.hypot(e.x - heroX, e.z - heroZ) < e.radius + 1.55) {
          giantStompCd.set(e.id, 0.42);
          const d = Math.max(0.1, Math.hypot(e.x - heroX, e.z - heroZ));
          damageEnemy(e, 185 * getAtkMult(), ((e.x - heroX) / d) * 1.1, ((e.z - heroZ) / d) * 1.1, '#ffe066', true);
          stage.spawnShockRing(new Vector3(e.x, 0.14, e.z), 0xffd138, 2.8, 0.26);
          stage.addShake(0.14);
        }
      }
    }

    // Dynamic Capture Shrine (Risk-Reward Wild Blessing Pylon!)
    if (!shrine.active && bossWinTimer <= 0 && !runEnded) {
      shrineRespawnCd -= rawDt;
      if (shrineRespawnCd <= 0) {
        let bestSpot = SHRINE_SPOTS[0]; let maxD = -1;
        for (const sp of SHRINE_SPOTS) {
          const d = Math.hypot(sp.x - heroX, sp.z - heroZ);
          if (d > maxD) { maxD = d; bestSpot = sp; }
        }
        const bl = BLESSING_LIST[blessingCursor % BLESSING_LIST.length];
        blessingCursor += 1;
        shrine = { active: true, x: bestSpot.x, z: bestSpot.z, progress: 0, colorHex: bl.hex, blessing: bl };
        showBanner('★ 神殿祝福祭坛激活 · 占点领变身! ★', bl.color, 2.0);
      }
    } else if (shrine.active) {
      if (jumpPadT <= 0 && Math.hypot(heroX - shrine.x, heroZ - shrine.z) < 3.1) {
        shrine.progress = Math.min(1, shrine.progress + rawDt / 2.2);
        if (shrine.progress >= 1) {
          const bl = shrine.blessing || BLESSING_LIST[0];
          shrine.active = false;
          shrineRespawnCd = 16.0;
          levelFlash = 1.0;
          stage.spawnShockRing(new Vector3(shrine.x, 0.22, shrine.z), bl.hex, 7.2, 0.55);
          audio.play('react_superconduct', 0.85, 1.25);
          audio.vibrate('heavy');
          showBanner(`★ ${bl.name} ★`, bl.color, 2.5);
          if (bl.id === 'giant') {
            giantTimer = 5.5;
          } else if (bl.id === 'timefreeze') {
            timeFreezeTimer = 3.8;
          } else if (bl.id === 'clone') {
            cloneTimer = 12.0;
          } else {
            runCoins += 120;
            state.coins = (state.coins || 0) + 120;
            ultCharge = 1.0;
            stage.spawnMagnetOrb(new Vector3(shrine.x, 0.65, shrine.z));
            for (let k = 0; k < 8; k++) stage.spawnXpOrb(new Vector3(shrine.x, 0.8, shrine.z), 22, true);
            cloud.markDirty();
          }
        }
      } else if (shrine.progress > 0) {
        shrine.progress = Math.max(0, shrine.progress - rawDt * 0.18);
      }
    }
    stage.setShrineState(shrine);

    // Smart Tactical Auto-Aim: auto-snipes Magma Barrel when >=2 enemies crowd around it, else nearest foe!
    let aimTarget = null;
    let nearest = null;
    let bestD = 999;
    for (const e of entities) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - heroX, e.z - heroZ);
      const effD = e.role === 'treasure' && d < 9 ? d * 0.62 : d;
      if (effD < bestD) { bestD = effD; nearest = e; }
    }
    let smartBarrel = null;
    let bestBarScore = 0;
    for (const bar of stage.getAliveBarrels()) {
      const bd = Math.hypot(bar.x - heroX, bar.z - heroZ);
      if (bd > 11.5 || bd < 2.2) continue;
      let nearFoes = 0;
      for (const e of entities) {
        if (!e.dead && Math.hypot(e.x - bar.x, e.z - bar.z) < 4.8) nearFoes += 1;
      }
      if (nearFoes >= 2 && nearFoes > bestBarScore) {
        bestBarScore = nearFoes;
        smartBarrel = bar;
      }
    }
    aimTarget = smartBarrel || nearest;
    const aimDist = aimTarget ? Math.hypot(aimTarget.x - heroX, aimTarget.z - heroZ) : 999;

    if (aimTarget && aimDist < 15) {
      heroAimYaw = Math.atan2(-(aimTarget.x - heroX), -(aimTarget.z - heroZ));
      stage.setLockTarget(smartBarrel ? { x: smartBarrel.x, z: smartBarrel.z, radius: 0.72, dead: false } : nearest);
    } else {
      stage.setLockTarget(null);
      if (Math.hypot(heroVx, heroVz) > 0.5) heroAimYaw = Math.atan2(-heroVx, -heroVz);
    }
    stage.setHeroState(heroX, heroZ, heroVx, heroVz, heroAimYaw, dashT > 0, feverTimer > 0, {
      jumpY, giant: giantTimer > 0, clone: cloneTimer > 0, timeFreeze: timeFreezeTimer > 0,
    });

    // -------------------- Staggered Ultimate Orbital Meteors --------------------
    for (let i = ultMeteors.length - 1; i >= 0; i--) {
      const um = ultMeteors[i];
      um.delay -= rawDt;
      if (um.delay <= 0) {
        stage.spawnMeteorStrike(um.x, um.z);
        stage.triggerHitStop(0.036);
        whiteFlash = 0.45;
        audio.play('react_meltdown', 0.52);
        const dmg = 165 * getAtkMult();
        for (const e of entities) {
          if (!e.dead && Math.hypot(e.x - um.x, e.z - um.z) < 4.8) {
            damageEnemy(e, dmg, (e.x - um.x) * 0.25, (e.z - um.z) * 0.25, '#ff9824', true, 0, false, 2.4);
          }
        }
        ultMeteors.splice(i, 1);
      }
    }

    // -------------------- 8 Real 3D Roguelike Weapons + 4 Synergies + Super-Weapon Evolutions --------------------
    const atkMult = getAtkMult();
    const od = upLv.overdrive || 0;
    const fireRateMult = (1 + (od >= 1 ? 0.20 : 0) + (od >= 3 ? 0.20 : 0))
      * (feverTimer > 0 ? 1.55 : 1.0)
      * (giantTimer > 0 ? 1.50 : 1.0)
      * (streakBoostTimer > 0 ? 1.18 : 1.0);

    // Holographic Twin Clone auto-fires synchronized piercing twin plasma bolts!
    if (cloneTimer > 0 && aimTarget && aimDist < 15.0) {
      cloneFireCd -= rawDt;
      if (cloneFireCd <= 0) {
        cloneFireCd = 0.26;
        const cp = stage.getClonePos();
        if (cp) {
          const cdx = aimTarget.x - cp.x;
          const cdz = aimTarget.z - cp.z;
          const cd = Math.max(0.01, Math.hypot(cdx, cdz));
          stage.spawnPlayerBolt(new Vector3(cp.x, 0.95, cp.z), cdx / cd, cdz / cd, 22.0, 26 * atkMult, 0x38f6ff, 1, 1.08, false);
          stage.spawnTracer(new Vector3(cp.x, 0.95, cp.z), new Vector3(aimTarget.x, 0.9, aimTarget.z), 0x38f6ff, 0.08, 0.10);
        }
      }
    }

    // 1. Primary Twin-Arm Spread Plasma Cannons
    fireCd -= rawDt;
    if (aimTarget && aimDist < 13.8 && fireCd <= 0) {
      const spLv = upLv.spread || 0;
      const spEvo = isWeaponEvolved('spread');
      fireCd = 0.28 / fireRateMult;
      const count = spEvo ? 7 : (spLv === 0 ? 2 : (spLv === 1 ? 3 : (spLv === 2 ? 4 : (spLv === 3 ? 5 : 6))));
      const isSuper = spLv >= 5 || feverTimer > 0;
      const boltDmg = (16 + (spLv >= 3 ? 6 : 0) + (spLv >= 5 ? 10 : 0)) * atkMult * (spEvo ? 1.25 : 1.0);
      const hex = spEvo ? 0xffe878 : (isSuper ? 0xffd138 : getSkin().glow);
      const baseDirX = (aimTarget.x - heroX) / Math.max(0.01, aimDist);
      const baseDirZ = (aimTarget.z - heroZ) / Math.max(0.01, aimDist);
      const baseAng = Math.atan2(baseDirZ, baseDirX);
      const stepAng = count <= 2 ? 0.08 : (spEvo ? 0.11 : 0.125);
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) * 0.5) * stepAng;
        const ax = Math.cos(baseAng + off);
        const az = Math.sin(baseAng + off);
        stage.spawnPlayerBolt(
          new Vector3(heroX + ax * 0.78, 0.92, heroZ + az * 0.78),
          ax, az, isSuper ? 22.5 : 20.0, boltDmg, hex, spEvo ? 3 : (spLv >= 5 ? 2 : (feverTimer > 0 ? 1 : 0)), isSuper ? 1.22 : 1.0, false,
        );
      }
      stage.triggerHeroShot(hex, isSuper ? 1.15 : 0.9);
      audio.play('gun_pulse', 0.34, 0.95 + Math.random() * 0.14);
    }

    // 2. Orbiting 3D Sawblades (+ Firestorm Synergy drops blazing patches along blade orbit!)
    const sawLv = upLv.sawblades || 0;
    if (sawLv > 0) {
      const sawEvo = isWeaponEvolved('sawblades');
      const saws = stage.getSawPositions();
      const sawDmg = (24 + sawLv * 9) * atkMult * (hasSynergy('firestorm') ? 1.30 : 1.0) * (sawEvo ? 1.30 : 1.0);
      for (const s of saws) {
        for (const e of entities) {
          if (e.dead || (e.sawCd || 0) > 0) continue;
          if (Math.hypot(e.x - s.x, e.z - s.z) < e.radius + (sawEvo ? 0.85 : 0.68)) {
            e.sawCd = sawEvo ? 0.28 : 0.36;
            const kx = sawLv >= 3 ? (e.x - heroX) * 0.14 : 0;
            const kz = sawLv >= 3 ? (e.z - heroZ) * 0.14 : 0;
            damageEnemy(e, sawDmg, kx, kz, sawLv >= 5 || hasSynergy('firestorm') ? '#ff7024' : '#ffbe2b', hasSynergy('firestorm') || sawEvo);
          }
        }
      }
      if (hasSynergy('firestorm') && saws.length > 0) {
        firestormDropCd -= rawDt;
        if (firestormDropCd <= 0) {
          firestormDropCd = sawEvo ? 0.38 : 0.52;
          const sp = saws[Math.floor(runElapsed * 3) % saws.length];
          stage.spawnFlamePatch(sp.x, sp.z, sawEvo ? 1.65 : 1.35, 36 * atkMult * (sawEvo ? 1.25 : 1.0), 2.2);
        }
      }
    }

    // 3. Homing Micro-Missiles
    const misLv = upLv.missiles || 0;
    if (misLv > 0) {
      const misEvo = isWeaponEvolved('missiles');
      missileCd -= rawDt;
      if (missileCd <= 0 && nearest) {
        missileCd = (misEvo ? 1.55 : (misLv >= 3 ? 1.85 : 2.35)) / (streakBoostTimer > 0 ? 1.15 : 1.0);
        const count = misEvo ? 7 : Math.min(6, misLv + 1);
        const dmg = (36 + misLv * 11) * atkMult * (misEvo ? 1.25 : 1.0);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + runElapsed;
          stage.spawnPlayerBolt(new Vector3(heroX, 1.35, heroZ), Math.cos(a), Math.sin(a), 14.5, dmg, misEvo ? 0xffae2b : 0xff5e4d, 0, misEvo ? 1.28 : 1.15, true);
        }
        audio.play('gun_shotgun', 0.45, 1.2);
      }
    }

    // 4. Chain Lightning
    const lgtLv = upLv.lightning || 0;
    if (lgtLv > 0) {
      const lgtEvo = isWeaponEvolved('lightning');
      lightningCd -= rawDt;
      if (lightningCd <= 0 && nearest && Math.hypot(nearest.x - heroX, nearest.z - heroZ) < 11) {
        lightningCd = lgtEvo ? 1.35 : (lgtLv >= 3 ? 1.65 : 2.3);
        const jumps = lgtEvo ? 10 : (lgtLv >= 5 ? 8 : (2 + lgtLv));
        const dmg = (32 + lgtLv * 12) * atkMult * (lgtEvo ? 1.28 : 1.0);
        const hitSet = new Set();
        const pts = [new Vector3(heroX, 1.0, heroZ)];
        let cx = heroX; let cz = heroZ;
        for (let k = 0; k < jumps; k++) {
          let nxt = null; let nd = lgtEvo ? 8.2 : 7.2;
          for (const e of entities) {
            if (e.dead || hitSet.has(e.id)) continue;
            const d = Math.hypot(e.x - cx, e.z - cz);
            if (d < nd) { nd = d; nxt = e; }
          }
          if (!nxt) break;
          hitSet.add(nxt.id);
          pts.push(new Vector3(nxt.x, nxt.isBoss ? 1.5 : 0.85, nxt.z));
          damageEnemy(nxt, dmg, 0, 0, lgtEvo ? '#ffe066' : '#c699ff', lgtLv >= 5 || lgtEvo, lgtLv >= 4 ? 0.65 : 0.3);
          cx = nxt.x; cz = nxt.z;
        }
        if (pts.length > 1) {
          stage.spawnLightningChain(pts, lgtEvo ? 0xffe066 : 0xb47bff);
          if (lgtEvo) stage.spawnShockRing(new Vector3(cx, 0.2, cz), 0xb47bff, 4.2, 0.35);
          audio.play('react_superconduct', 0.48);
        }
      }
    }

    // 5. Flame Trail Patches
    const flmLv = upLv.flame_trail || 0;
    if (flmLv > 0 && (Math.hypot(heroVx, heroVz) > 1.5 || dashT > 0)) {
      const flmEvo = isWeaponEvolved('flame_trail');
      flameDropCd -= rawDt;
      if (flameDropCd <= 0) {
        flameDropCd = dashT > 0 ? 0.08 : 0.24;
        const rad = flmEvo ? 2.35 : (flmLv >= 5 ? 1.95 : (1.15 + flmLv * 0.16));
        const dps = (24 + flmLv * 11) * atkMult * (flmEvo ? 1.30 : 1.0);
        stage.spawnFlamePatch(heroX, heroZ, rad, dps, flmEvo ? 3.5 : 3.0);
      }
    }

    // 6. Frost Nova Ring (+ Superconduct Synergy arcs instant crit lightning through every frozen foe!)
    const frsLv = upLv.frost_nova || 0;
    if (frsLv > 0) {
      const frsEvo = isWeaponEvolved('frost_nova');
      frostCd -= rawDt;
      if (frostCd <= 0) {
        frostCd = frsEvo ? 2.2 : (frsLv >= 3 ? 2.6 : 3.5);
        const rad = frsEvo ? 9.5 : (frsLv >= 5 ? 8.5 : (4.4 + frsLv * 0.75));
        const dmg = (28 + frsLv * 10) * atkMult * (frsEvo ? 1.30 : 1.0);
        stage.spawnShockRing(new Vector3(heroX, 0.16, heroZ), 0x52e8ff, rad, 0.44);
        audio.play('react_vortex', 0.52);
        const scPts = [new Vector3(heroX, 1.0, heroZ)];
        for (const e of entities) {
          if (!e.dead && Math.hypot(e.x - heroX, e.z - heroZ) < rad) {
            if (frsLv >= 4 && e.isBoss) e.vulnTimer = Math.max(e.vulnTimer || 0, 4.0);
            damageEnemy(e, dmg, 0, 0, '#5ce8ff', frsEvo, frsLv >= 5 ? 2.4 : 1.5);
            if (hasSynergy('superconduct') && !e.dead && scPts.length < (frsEvo ? 9 : 7)) {
              scPts.push(new Vector3(e.x, 0.9, e.z));
              damageEnemy(e, dmg * 1.45, 0, 0, '#9cf4ff', true, 0.4);
            }
          }
        }
        if (scPts.length > 1) stage.spawnLightningChain(scPts, 0x5ce8ff);
      }
    }

    // 7. Wingman Drones (+ Swarm Strike Synergy launches bonus homing micro-missile on every volley!)
    const drnLv = upLv.drones || 0;
    if (drnLv > 0 && nearest) {
      const drnEvo = isWeaponEvolved('drones');
      droneCd -= rawDt;
      if (droneCd <= 0) {
        droneCd = drnEvo ? 0.36 : (drnLv >= 2 ? 0.44 : 0.78);
        const drones = stage.getDronePositions();
        const dmg = (19 + drnLv * 7) * atkMult * (drnEvo ? 1.25 : 1.0);
        const col = drnLv >= 5 ? 0xffd138 : 0x42f58d;
        for (const dp of drones) {
          if (!nearest || nearest.dead) break;
          stage.spawnTracer(new Vector3(dp.x, dp.y, dp.z), new Vector3(nearest.x, 0.9, nearest.z), col, drnLv >= 3 ? 0.10 : 0.06, 0.14);
          damageEnemy(nearest, dmg, 0, 0, drnLv >= 5 ? '#ffd166' : '#42f58d', drnEvo);
        }
        if (hasSynergy('swarm_strike') && drones.length > 0) {
          const dp = drones[0];
          const extraMis = drnEvo ? 2 : 1;
          for (let m = 0; m < extraMis; m++) {
            stage.spawnPlayerBolt(new Vector3(dp.x, dp.y, dp.z), m === 0 ? -0.25 : 0.25, -1, 15.5, 42 * atkMult, 0xff5e4d, 0, 1.05, true);
          }
        }
      }
    }

    // -------------------- Wave Spawner & Boss Transition --------------------
    if (waveQueue.length > 0) {
      spawnCd -= rawDt;
      const aliveCount = entities.filter((e) => !e.dead).length;
      if (spawnCd <= 0 && aliveCount < 24) {
        spawnEnemy(waveQueue.shift(), false);
        spawnCd = 0.26;
      }
    } else if (entities.every((e) => e.dead || e.role === 'treasure')) {
      if (waveIdx + 1 < stageCfg.waves.length) {
        const pactWaveIdx = stageCfg.waves.length >= 3 ? 1 : 0;
        if (waveIdx === pactWaveIdx && !pactOffered && overlay === null && runElapsed >= 5.0) {
          pactOffered = true;
          overlay = 'pact';
          overlayDownId = null;
          overlayGuardT = 0.24;
          joyPointerId = null;
          joyDx = 0;
          joyDz = 0;
          audio.play('react_superconduct', 0.72, 0.92);
          refreshHud({ immediate: true });
        } else if (overlay === null) {
          const hpSpot = stage.resolveArenaPos(heroX * 0.6, heroZ - 2.6, 0.8);
          stage.spawnHealOrb(new Vector3(hpSpot.x, 0.55, hpSpot.z), 16);
          beginWave(waveIdx + 1);
        }
      } else if (!bossSpawned) {
        const hpSpot = stage.resolveArenaPos(heroX * 0.6, heroZ - 2.2, 0.8);
        stage.spawnHealOrb(new Vector3(hpSpot.x, 0.55, hpSpot.z), 20);
        bossSpawned = true;
        spawnEnemy('boss', true);
      }
    }

    // -------------------- Enemy AI (4 Archetypes + Golden Treasure Bug + Giant Horned Boss) --------------------
    const aiDt = timeFreezeTimer > 0 ? rawDt * 0.15 : rawDt;
    for (const e of entities) {
      if (e.dead) continue;
      if (e.sawCd > 0) e.sawCd -= rawDt;
      if (e.touchCd > 0) e.touchCd -= rawDt;
      if (e.vulnTimer > 0) e.vulnTimer -= rawDt;
      if (e.frozenTimer > 0) { e.frozenTimer -= rawDt; e.moveSpeed = 0; continue; }

      // Mutated Elite periodic 3-way violet energy burst (awesome target for Dash Bullet-Parry!)
      if (e.isElite && !e.isBoss) {
        e.eliteBurstCd -= aiDt;
        if (e.eliteBurstCd <= 0 && Math.hypot(heroX - e.x, heroZ - e.z) < 12.5) {
          e.eliteBurstCd = 3.2;
          const baseA = Math.atan2(heroZ - e.z, heroX - e.x);
          for (const off of [-0.24, 0, 0.24]) {
            stage.spawnEnemyOrb(new Vector3(e.x, 1.0, e.z), Math.cos(baseA + off), Math.sin(baseA + off), 7.6, e.dmg, 0xd946ff);
          }
        }
      }

      const dx = heroX - e.x;
      const dz = heroZ - e.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      e.yaw = Math.atan2(dx, dz);

      if (e.role === 'treasure') {
        e.fleeLife -= rawDt;
        if (e.fleeLife <= 0) {
          e.dead = true;
          stage.removeEnemyVisual(e);
          continue;
        }
        // Scurry tangentially away from hero while dropping sparkly gold dust!
        const ang = Math.atan2(-dz, -dx) + Math.sin(t * 2.8 + e.seed) * 0.95;
        const rp = stage.resolveArenaPos(e.x + Math.cos(ang) * e.speed * rawDt, e.z + Math.sin(ang) * e.speed * rawDt, e.radius);
        e.x = rp.x; e.z = rp.z;
        e.yaw = Math.atan2(Math.cos(ang), Math.sin(ang));
        e.moveSpeed = e.speed;
        continue;
      }

      if (e.isBoss) {
        if ((e.staggerTimer || 0) > 0) {
          e.staggerTimer -= rawDt;
          e.moveSpeed = 0;
          if (e.staggerTimer <= 0) {
            e.staggerTimer = 0;
            e.toughness = e.maxToughness || 480;
          }
          continue;
        }
        if (!e.phase2 && e.hp <= e.maxHp * 0.5) {
          e.phase2 = true;
          audio.play('boss_roar', 0.85, 1.12);
          stage.spawnShockRing(new Vector3(e.x, 0.22, e.z), 0xff4c24, 6.6, 0.50);
          stage.addShake(0.30);
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2 + runElapsed;
            stage.spawnEnemyOrb(new Vector3(e.x, 1.35, e.z), Math.cos(a), Math.sin(a), 8.2, e.dmg, 0xff364c);
          }
          spawnEnemy('dasher', false);
          spawnEnemy('dasher', false);
          spawnEnemy('mortar', false);
          showBanner(`★ ${e.name} 狂暴二阶段 · 召唤护卫! ★`, '#ff5252', 2.0);
        }
        const cdMult = (e.phase2 ? 0.82 : 1.0) * 0.78;
        if (e.jumpT > 0) {
          e.jumpT -= aiDt;
          const k = 1 - Math.max(0, e.jumpT / e.jumpDur);
          e.x = e.sx + (e.tx - e.sx) * k;
          e.z = e.sz + (e.tz - e.sz) * k;
          e.jumpY = e.skyDrop ? (1 - k) * (1 - k) * 9.5 : Math.sin(k * Math.PI) * 4.4;
          if (e.jumpT <= 0) {
            e.jumpY = 0; e.skyDrop = false;
            stage.spawnShockRing(new Vector3(e.x, 0.16, e.z), 0xff4c24, 4.8, 0.45);
            stage.addShake(0.32);
            audio.play('boss_explode', 0.65);
            if (Math.hypot(heroX - e.x, heroZ - e.z) < 3.6) damageHero(e.dmg + 8);
          }
        } else if (bossBeam && bossBeam.boss === e) {
          e.moveSpeed = 0;
          e.yaw = bossBeam.yaw;
        } else {
          const rp = stage.resolveArenaPos(e.x + (dx / dist) * e.speed * (e.phase2 ? 1.14 : 1.0) * aiDt, e.z + (dz / dist) * e.speed * (e.phase2 ? 1.14 : 1.0) * aiDt, e.radius);
          e.x = rp.x; e.z = rp.z; e.moveSpeed = e.speed * (timeFreezeTimer > 0 ? 0.15 : 1.0);
          e.stateCd -= aiDt;
          if (e.stateCd <= 0) {
            e.atkAnim = 0.55;
            e.atkIdx = (e.atkIdx + 1) % 3;
            const worldId = stageCfg.worldId % WORLDS.length;
            if (e.atkIdx === 0) {
              e.stateCd = 2.5 * cdMult;
              const orbCount = e.phase2 ? 10 : 8;
              const orbCol = worldId === 2 ? 0x42f5ff : (worldId === 1 ? 0xff7a2b : 0xff4252);
              for (let k = 0; k < orbCount; k++) {
                const a = (k / orbCount) * Math.PI * 2 + runElapsed;
                stage.spawnEnemyOrb(new Vector3(e.x, 1.35, e.z), Math.cos(a), Math.sin(a), 7.6, e.dmg, orbCol);
              }
            } else if (e.atkIdx === 1) {
              e.stateCd = 3.1 * cdMult;
              const land = stage.resolveArenaPos(heroX, heroZ, e.radius);
              e.sx = e.x; e.sz = e.z; e.tx = land.x; e.tz = land.z;
              e.jumpDur = 0.92; e.jumpT = 0.92;
              stage.spawnTelegraphRing(land.x, land.z, 3.5, 0.92);
            } else {
              // World-Specific Signature Boss Ultimate Skill!
              if (worldId === 0) {
                // World 0: 熔核巨角霸王 — 烈焰激光横扫 (110° sweeping thermal laser)
                e.stateCd = 3.8 * cdMult;
                const aimYaw = Math.atan2(heroX - e.x, heroZ - e.z);
                const sweepDir = Math.random() < 0.5 ? 1 : -1;
                bossBeam = {
                  boss: e, phase: 'telegraph', t: 0.72, dur: 1.35,
                  startYaw: aimYaw - sweepDir * 0.95, sweepDir, yaw: aimYaw - sweepDir * 0.95,
                  length: 14.5, dmg: e.dmg + 4,
                };
                audio.play('boss_roar', 0.75, 1.15);
                addPopup(e.x, 2.7, e.z, '烈焰激光横扫!', '#ff7a2b', true, true);
              } else if (worldId === 1) {
                // World 1: 赤炎炼狱魔像 — 岩浆柱墙 (5 erupting lava columns in cross/line!)
                e.stateCd = 3.5 * cdMult;
                const dirX = dx / dist; const dirZ = dz / dist;
                const perpX = -dirZ; const perpZ = dirX;
                const offsets = [-5.0, -2.5, 0, 2.5, 5.0];
                for (let k = 0; k < offsets.length; k++) {
                  const pt = stage.resolveArenaPos(heroX + perpX * offsets[k], heroZ + perpZ * offsets[k], 0.9);
                  stage.spawnTelegraphRing(pt.x, pt.z, 2.35, 0.90);
                  bossHazards.push({ type: 'magma', x: pt.x, z: pt.z, delay: 0.90, radius: 2.35, dmg: e.dmg + 6 });
                }
                audio.play('boss_roar', 0.72, 0.92);
                addPopup(e.x, 2.7, e.z, '岩浆柱墙喷发!', '#ff6b18', true, true);
              } else {
                // World 2: 冰冠星穹泰坦 — 冰霜暴风雪 (3 storm rings + spiral frost shards + chill!)
                e.stateCd = 3.5 * cdMult;
                const stormCount = e.phase2 ? 4 : 3;
                for (let k = 0; k < stormCount; k++) {
                  const ang = (k / stormCount) * Math.PI * 2 + runElapsed;
                  const rad = k === 0 ? 0.5 : 3.6;
                  const pt = stage.resolveArenaPos(heroX + Math.cos(ang) * rad, heroZ + Math.sin(ang) * rad, 1.0);
                  stage.spawnTelegraphRing(pt.x, pt.z, 3.2, 0.88);
                  bossHazards.push({ type: 'blizzard', x: pt.x, z: pt.z, delay: 0.88, radius: 3.2, dmg: e.dmg + 2 });
                }
                for (let k = 0; k < 10; k++) {
                  const a = (k / 10) * Math.PI * 2 + runElapsed * 1.5;
                  stage.spawnEnemyOrb(new Vector3(e.x, 1.35, e.z), Math.cos(a), Math.sin(a), 6.8, e.dmg, 0x72ffff);
                }
                audio.play('react_vortex', 0.78, 0.88);
                addPopup(e.x, 2.7, e.z, '冰霜暴风雪!', '#5ce8ff', true, true);
              }
            }
          }
        }
      } else if (e.role === 'dash') {
        if (e.charging) {
          e.chargeT -= aiDt;
          const rp = stage.resolveArenaPos(e.x + e.chargeVx * aiDt, e.z + e.chargeVz * aiDt, e.radius);
          e.x = rp.x; e.z = rp.z; e.moveSpeed = 12.8 * (timeFreezeTimer > 0 ? 0.15 : 1.0);
          if (e.chargeT <= 0) {
            e.charging = false; e.stateCd = 1.35;
            const endAng = Math.atan2(heroZ - e.z, heroX - e.x);
            for (const off of [-0.16, 0.16]) {
              stage.spawnEnemyOrb(new Vector3(e.x, 0.95, e.z), Math.cos(endAng + off), Math.sin(endAng + off), 8.6, e.dmg, 0xff2855);
            }
          }
        } else {
          const rp = stage.resolveArenaPos(e.x + (dx / dist) * e.speed * 0.78 * aiDt, e.z + (dz / dist) * e.speed * 0.78 * aiDt, e.radius);
          e.x = rp.x; e.z = rp.z; e.moveSpeed = e.speed * 0.78 * (timeFreezeTimer > 0 ? 0.15 : 1.0);
          e.stateCd -= aiDt;
          if (e.stateCd <= 0 && dist < 9.2) {
            e.charging = true; e.chargeT = 0.50;
            const dnx = dx / dist; const dnz = dz / dist;
            e.chargeVx = dnx * 12.8; e.chargeVz = dnz * 12.8;
            stage.spawnDashLane(e.x, e.z, dnx, dnz, 6.4, 0.46);
          }
        }
      } else if (e.role === 'mortar') {
        if (dist > 6.8) {
          const rp = stage.resolveArenaPos(e.x + (dx / dist) * e.speed * aiDt, e.z + (dz / dist) * e.speed * aiDt, e.radius);
          e.x = rp.x; e.z = rp.z; e.moveSpeed = e.speed * (timeFreezeTimer > 0 ? 0.15 : 1.0);
        } else e.moveSpeed = 0;
        e.stateCd -= aiDt;
        if (e.stateCd <= 0 && dist < 13.0) {
          e.stateCd = 2.15; e.atkAnim = 0.45;
          const aim = stage.resolveArenaPos(heroX + heroVx * 0.35, heroZ + heroVz * 0.35, 0.5);
          stage.spawnMortarLob(new Vector3(e.x, 1.35, e.z), aim.x, aim.z, 1.02, e.dmg, 0x52ff5a);
        }
      } else {
        const rp = stage.resolveArenaPos(e.x + (dx / dist) * e.speed * aiDt, e.z + (dz / dist) * e.speed * aiDt, e.radius);
        e.x = rp.x; e.z = rp.z; e.moveSpeed = e.speed * (timeFreezeTimer > 0 ? 0.15 : 1.0);
      }

      for (const o of entities) {
        if (o === e || o.dead) continue;
        const sx = e.x - o.x; const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + o.radius;
        if (sd > 0.001 && sd < minSep) {
          const push = (minSep - sd) * 0.35;
          e.x += (sx / sd) * push; e.z += (sz / sd) * push;
        }
      }
      if (!e.isBoss || (e.jumpT || 0) <= 0) {
        const clamped = stage.resolveArenaPos(e.x, e.z, e.radius);
        e.x = clamped.x; e.z = clamped.z;
      }
      if (e.dmg > 0 && !(e.isBoss && (e.jumpY || 0) > 1.2) && dist < e.radius + 0.58 && e.touchCd <= 0) {
        e.touchCd = 0.85;
        damageHero(e.dmg);
      }
    }

    // -------------------- Boss Signature Sweeping Laser & Delayed Magma/Blizzard Hazards --------------------
    if (bossBeam) {
      const b = bossBeam.boss;
      if (!b || b.dead || timeFreezeTimer > 0) {
        if (!b || b.dead) {
          bossBeam = null;
          stage.setBossBeam(false);
        }
      } else {
        bossBeam.t -= rawDt;
        if (bossBeam.phase === 'telegraph') {
          stage.setBossBeam(true, b.x, b.z, bossBeam.yaw, bossBeam.length, true, 0xff4252);
          if (bossBeam.t <= 0) {
            bossBeam.phase = 'sweep';
            bossBeam.t = bossBeam.dur;
            audio.play('gun_railgun', 0.72, 0.85);
            stage.addShake(0.18);
          }
        } else {
          const prog = 1 - Math.max(0, bossBeam.t / bossBeam.dur);
          bossBeam.yaw = bossBeam.startYaw + bossBeam.sweepDir * prog * 1.92;
          stage.setBossBeam(true, b.x, b.z, bossBeam.yaw, bossBeam.length, false, 0xff5a18);
          // Point-to-segment collision against hero
          const bx = Math.sin(bossBeam.yaw);
          const bz = Math.cos(bossBeam.yaw);
          const rx = heroX - b.x;
          const rz = heroZ - b.z;
          const proj = Math.max(0, Math.min(bossBeam.length, rx * bx + rz * bz));
          const cx = b.x + bx * proj;
          const cz = b.z + bz * proj;
          if (Math.hypot(heroX - cx, heroZ - cz) < 1.15) {
            damageHero(bossBeam.dmg);
          }
          if (bossBeam.t <= 0) {
            bossBeam = null;
            stage.setBossBeam(false);
          }
        }
      }
    }

    if (bossHazards.length > 0) {
      for (let i = bossHazards.length - 1; i >= 0; i--) {
        const hz = bossHazards[i];
        hz.delay -= aiDt;
        if (hz.delay <= 0) {
          if (hz.type === 'magma') {
            stage.spawnMagmaPillar(hz.x, hz.z, 0xff5a18);
            audio.play('react_meltdown', 0.56);
            if (Math.hypot(heroX - hz.x, heroZ - hz.z) < hz.radius) damageHero(hz.dmg);
          } else {
            stage.spawnBlizzardBurst(hz.x, hz.z, hz.radius);
            audio.play('react_vortex', 0.52, 1.15);
            if (Math.hypot(heroX - hz.x, heroZ - hz.z) < hz.radius) {
              damageHero(hz.dmg);
              chillTimer = Math.max(chillTimer, 1.8);
              addPopup(heroX, 1.85, heroZ, '冰霜减速!', '#5ce8ff', false, false);
            }
          }
          bossHazards.splice(i, 1);
        }
      }
    }

    // Roller Death Self-Destruct Bombs (0.55s delay, 2.2m radius, 16 dmg)
    for (let i = rollerBombs.length - 1; i >= 0; i--) {
      const rb = rollerBombs[i];
      rb.delay -= aiDt;
      if (rb.delay <= 0) {
        stage.spawnShockRing(new Vector3(rb.x, 0.16, rb.z), 0xff4c24, rb.radius, 0.32);
        stage.spawnDebrisBurst(new Vector3(rb.x, 0.45, rb.z), 0xff6b24, 7, 5.2, 0.75, 0.32);
        audio.play('react_meltdown', 0.36, 1.25);
        if (Math.hypot(heroX - rb.x, heroZ - rb.z) < rb.radius) {
          damageHero(rb.dmg);
        }
        rollerBombs.splice(i, 1);
      }
    }

    // -------------------- Step 3D Stage & Collect Combat Results --------------------
    const step = stage.update(t, rawDt, entities, getPickupRadius());

    for (const hit of step.boltHits) {
      damageEnemy(hit.e, hit.dmg, hit.dirX * 0.16, hit.dirZ * 0.16, '#ffffff', false);
      if (hit.explosive) {
        for (const oe of entities) {
          if (oe !== hit.e && !oe.dead && Math.hypot(oe.x - hit.e.x, oe.z - hit.e.z) < 2.6) {
            damageEnemy(oe, hit.dmg * 0.65, 0, 0, '#ff8838', false);
          }
        }
      }
    }

    const pendingBlasts = [...step.barrelExplosions];
    while (pendingBlasts.length > 0) {
      const exp = pendingBlasts.shift();
      ensureStats().totalBarrels += 1;
      stage.triggerHitStop(0.035);
      whiteFlash = 0.45;
      audio.play('boss_explode', 0.74);
      addPopup(exp.x, 1.6, exp.z, '熔岩爆桶!', '#ff8824', true, true);
      const barrelMult = isDaily && dailyMutator?.id === 'barrel_fiesta' ? 1.50 : 1.0;
      let blastKills = 0;
      for (const e of entities) {
        if (!e.dead && Math.hypot(e.x - exp.x, e.z - exp.z) < 5.4) {
          damageEnemy(e, 155 * atkMult * barrelMult, (e.x - exp.x) * 0.32, (e.z - exp.z) * 0.32, '#ff8824', true, 0, false, 3.2);
          if (e.dead) blastKills += 1;
        }
      }
      const chained = stage.detonateBarrelNear(exp.x, exp.z, 5.4);
      for (const ch of chained) pendingBlasts.push(ch);
      if (blastKills >= 2) {
        if (barrelHealCd <= 0 && Math.random() < 0.35) {
          barrelHealCd = 10.0;
          stage.spawnHealOrb(new Vector3(exp.x, 0.55, exp.z), 16);
        }
        stage.spawnXpOrb(new Vector3(exp.x, 0.8, exp.z), 24, true);
      }
    }

    if (step.magnetPicked) {
      magnetPulseTimer = 1.65;
      audio.play('react_superconduct', 0.78, 1.3);
      showBanner('全图吸星 · 经验狂潮!', '#38f6ff', 1.5);
    }

    if (step.chestPicked) {
      runCoins += 80;
      state.coins = (state.coins || 0) + 80;
      heroHp = Math.min(heroMaxHp, heroHp + 22);
      const picks = rollLevelChoices();
      if (picks.length > 0) {
        const prevSyns = unlockedSynergies.size;
        applyUpgrade(picks[0], true);
        if (unlockedSynergies.size === prevSyns) {
          showBanner(`★ 幸运宝箱：${picks[0].name}+1 · +80金! ★`, '#ffd166', 2.2);
        }
      } else {
        showBanner('★ 幸运宝箱 · +80金 +22血! ★', '#ffd166', 2.0);
      }
      audio.play('react_superconduct', 0.85, 1.35);
      cloud.markDirty();
    }

    if (step.supplyPicked) {
      runCoins += 60;
      state.coins = (state.coins || 0) + 60;
      heroHp = Math.min(heroMaxHp, heroHp + 24);
      feverTimer = Math.max(feverTimer, 3.8);
      levelFlash = 1.0;
      audio.play('react_superconduct', 0.85, 1.3);
      showBanner('★ 空投补给 · +24血 +60金 +狂暴! ★', '#38f6ff', 2.2);
      cloud.markDirty();
    }

    if (step.healed > 0) {
      heroHp = Math.min(heroMaxHp, heroHp + step.healed);
      audio.play('react_superconduct', 0.62, 1.25);
      addPopup(heroX, 1.75, heroZ, `+${step.healed} 生命`, '#42f58d', true, false);
    }

    for (const fp of step.flamePatches) {
      fp.tick += step.dt;
      if (fp.tick >= 0.38) {
        fp.tick = 0;
        for (const e of entities) {
          if (!e.dead && Math.hypot(e.x - fp.x, e.z - fp.z) < fp.radius + e.radius) {
            damageEnemy(e, fp.dmgPerSec * 0.38, 0, 0, '#ff7b24', false);
          }
        }
      }
    }

    for (const dmg of step.heroHits) damageHero(dmg);

    if (step.xpCollected.length > 0) {
      for (const val of step.xpCollected) {
        xp += val;
        ultCharge = Math.min(1, ultCharge + 0.015);
        xpChimeStreak = Math.min(10, xpChimeStreak + 1);
        xpChimeReset = 0.65;
      }
      audio.play('shell_clink', 0.40, 0.92 + xpChimeStreak * 0.055);
    }

    if (xp >= xpNeed && overlay === null && bossWinTimer <= 0 && !runEnded && runElapsed >= (level === 1 ? 7.5 : 4.0)) {
      xp -= xpNeed;
      level += 1;
      xpNeed = Math.round(108 + level * 36);
      const choices = rollLevelChoices();
      if (choices.length > 0) {
        levelChoices = choices;
        overlay = 'levelup';
        overlayDownId = null;
        overlayGuardT = 0.24;
        joyPointerId = null;
        joyDx = 0;
        joyDz = 0;
        audio.play('react_superconduct', 0.78);
        refreshHud({ immediate: true });
      } else {
        heroHp = Math.min(heroMaxHp, heroHp + 30);
      }
    }

    entities = entities.filter((e) => !e.dead);

    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.life -= rawDt;
      p.x += (p.vx || 0) * rawDt;
      p.y += p.vy * rawDt;
      p.vy += 0.14 * rawDt; // gentle arcade bounce deceleration
      p.scale = Math.max(0.96, (p.scale || 1.0) - rawDt * 1.45);
      p.alpha = Math.max(0, Math.min(1, (p.life / p.maxLife) * 1.35));
      if (p.life <= 0) popups.splice(i, 1);
    }
  }

  function getHudModel() {
    stage.projectToScreen(_tmpV.set(heroX, 0.0, heroZ + 0.92), _proj);
    const heroBar = {
      x: _proj.x, y: _proj.y, visible: _proj.visible && overlay === null,
      hpRatio: heroHp / Math.max(1, heroMaxHp),
      dashCharges, dashProg: dashRegen,
    };

    let bossModel = null;
    const enemyBars = [];
    for (const e of entities) {
      if (e.dead) continue;
      if (e.isBoss) {
        bossModel = {
          name: e.name, hp: e.hp, maxHp: e.maxHp,
          hpRatio: e.hp / e.maxHp,
          shieldRatio: e.maxShield > 0 ? e.shield / e.maxShield : 0,
          toughRatio: (e.maxToughness || 0) > 0 ? (e.toughness || 0) / e.maxToughness : 0,
          staggered: (e.staggerTimer || 0) > 0,
        };
      } else if (e.hp < e.maxHp * 0.99 || e.shield > 0 || e.role === 'treasure') {
        stage.projectToScreen(_tmpV.set(e.x, 1.48, e.z), _proj);
        if (_proj.visible) {
          enemyBars.push({
            x: _proj.x, y: _proj.y, visible: true,
            hpRatio: e.hp / e.maxHp,
            shieldRatio: e.maxShield > 0 ? e.shield / e.maxShield : 0,
            frozen: (e.frozenTimer || 0) > 0,
          });
        }
      }
    }

    const activeUpgrades = UPGRADES
      .filter((u) => (upLv[u.id] || 0) > 0)
      .map((u) => ({ id: u.id, icon: u.icon, color: u.color, lv: upLv[u.id] }));
    const activeSynergies = SYNERGIES
      .filter((s) => unlockedSynergies.has(s.id))
      .map((s) => ({ id: s.id, name: s.name, color: s.color }));

    const st = ensureStats();
    const bountyList = BOUNTIES.map((b) => {
      const cur = b.stat === 'clearedStages' ? (state.clearedStages || 0) : (st[b.stat] || 0);
      const claimed = state.claimedBounties.includes(b.id);
      const ready = !claimed && cur >= b.target;
      return { ...b, cur: Math.min(b.target, cur), claimed, ready };
    }).sort((a, b) => (b.ready ? 2 : (b.claimed ? 0 : 1)) - (a.ready ? 2 : (a.claimed ? 0 : 1)));

    // Off-screen Edge Waypoints guiding players to active 36m arena objectives (Shrine / Supply Pod / Relic Chest / Treasure Bug)
    const waypoints = [];
    const pushWaypoint = (wx, wz, label, color) => {
      if (waypoints.length >= 2) return;
      stage.projectToScreen(_tmpV.set(wx, 1.1, wz), _proj);
      const onScreen = _proj.visible && _proj.x >= 0.08 && _proj.x <= 0.92 && _proj.y >= 0.16 && _proj.y <= 0.84;
      if (onScreen) return;
      let dx = wx - heroX;
      let dz = wz - heroZ;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      dx /= len; dz /= len;
      const arrow = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '→' : '←') : (dz > 0 ? '↓' : '↑');
      waypoints.push({
        label: `${label} ${arrow}`,
        color,
        x: Math.max(0.14, Math.min(0.86, 0.5 + dx * 0.42)),
        y: Math.max(0.24, Math.min(0.76, 0.52 + dz * 0.34)),
      });
    };
    if (shrine.active) pushWaypoint(shrine.x, shrine.z, '祝福祭坛', shrine.blessing?.color || '#ffd166');
    const pk = stage.getActivePickups();
    for (const sp of pk.supplies) pushWaypoint(sp.x, sp.z, '空投补给', '#38f6ff');
    for (const ch of pk.chests) pushWaypoint(ch.x, ch.z, '幸运宝箱', '#ffd166');
    for (const e of entities) {
      if (!e.dead && e.role === 'treasure') pushWaypoint(e.x, e.z, '财宝虫', '#ffd166');
    }

    let activeBuff = null;
    if (giantTimer > 0) activeBuff = { text: `★ 泰坦霸体 ${giantTimer.toFixed(1)}s ★`, color: '#ffe066', fill: '#e88a10', ratio: giantTimer / 5.5 };
    else if (timeFreezeTimer > 0) activeBuff = { text: `★ 全图缓滞 ${timeFreezeTimer.toFixed(1)}s ★`, color: '#5ce8ff', fill: '#0b98e8', ratio: timeFreezeTimer / 3.8 };
    else if (cloneTimer > 0) activeBuff = { text: `★ 星穹分身 ${cloneTimer.toFixed(1)}s ★`, color: '#42f5ff', fill: '#1288d8', ratio: cloneTimer / 12.0 };

    return {
      mode: 'detail',
      hpRatio: heroHp / Math.max(1, heroMaxHp),
      overlay,
      campTab,
      isEndless,
      stageNum,
      stageName: stageCfg.name,
      waveText: bossSpawned ? 'BOSS 决战' : `波次 ${waveIdx + 1}/${stageCfg.waves.length}`,
      level,
      xpRatio: xp / Math.max(1, xpNeed),
      coins: state.coins || 0,
      runCoins,
      runEnded,
      kills,
      combo,
      feverRatio: feverTimer > 0 ? Math.min(1, feverTimer / 6.0) : 0,
      activeBuff,
      timeFreezeActive: timeFreezeTimer > 0,
      giantActive: giantTimer > 0,
      waypoints,
      hitFlash,
      whiteFlash,
      levelFlash,
      waveShield,
      isDaily,
      dailyMutator: dailyMutator || getTodayDailyMutator(),
      dailyClearedToday: state.dailyClearedDate === getTodayDailyMutator().dateKey,
      dailyFirstClearBonus,
      evolvedCount: UPGRADES.filter((u) => isWeaponEvolved(u.id)).length,
      muted: audio.isMuted(),
      remEnemies: waveQueue.length + entities.filter((e) => !e.dead && e.role !== 'treasure').length,
      resultWin,
      resultRank,
      resultTime,
      resultNoHit,
      resultSpeedClear,
      resultNewRecord,
      synergyCount: unlockedSynergies.size,
      activeSynergies,
      rerollsLeft,
      unclaimedCount: countUnclaimedBounties(),
      bountyList,
      stageRanks: state.stageRanks || {},
      bestTimes: state.bestTimes || {},
      bestScore: state.bestScore || 0,
      noHitClears: st.noHitClears || 0,
      speedClears: st.speedClears || 0,
      leaderboard: state.leaderboard || [],
      bestStage: state.bestStage || 1,
      bestEndless: state.bestEndless || 0,
      ownedSkins: state.ownedSkins || ['vanguard'],
      equippedSkin: state.equippedSkin || 'vanguard',
      meta: state.meta || {},
      activeUpgrades,
      dashCharges,
      dashProg: dashRegen,
      ultCharge,
      pressedBtn,
      heroBar,
      boss: bossModel,
      enemyBars,
      popups,
      banner,
      levelChoices,
      joy: { active: joyPointerId !== null, baseX: joyBaseX, baseY: joyBaseY, knobX: joyKnobX, knobY: joyKnobY },
      showJoyHint: !hasMovedOnce && runElapsed < 5.0 && overlay === null,
    };
  }

  function dispose() {
    unmount();
  }

  return { mount, unmount, cancel, handleInput, update, getHudModel, dispose };
}
