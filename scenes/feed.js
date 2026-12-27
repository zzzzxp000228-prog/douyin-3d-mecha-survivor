// Feed 沉浸流场景（严守容器规范：纯单击无拖动/摇杆/弹窗，阳光浮岛3D实时机甲割草秀 + 点屏瞬移连锁爆清 + 主按钮进详情）
import { Vector3 } from 'three';
import { ENEMIES, WORLDS } from '../game-data.js';

const _proj = { x: 0.5, y: 0.5, visible: false };
const _tmpV = new Vector3();
const _rayOrigin = new Vector3();
const _rayDir = new Vector3();

const BARREL_SPOTS = [
  { x: -3.2, z: -1.4 },
  { x:  3.4, z: -1.8 },
  { x:  0.2, z: -5.2 },
];

export function createFeed({ state, stage, audio, view, refreshHud }) {
  let mounted = false;
  let elapsed = 0;
  let nextId = 1;
  let entities = [];
  let popups = [];
  let kills = 0;
  let combo = 0;
  let comboTimer = 0;
  let magnetPulseT = 0;
  let heroX = 0;
  let heroZ = 3.8;
  let heroVx = 0;
  let heroVz = 0;
  let heroAnchorX = 0;
  let heroAnchorZ = 3.4;
  let heroHoldT = 0;
  let heroAimYaw = 0;
  let heroDashT = 0;
  let heroDashVx = 0;
  let heroDashVz = 0;
  let fireCd = 0;
  let droneCd = 1.2;
  let barrelRespawnCd = 0;
  let downPos = null;
  let activePointer = null;
  let hasTapped = false;
  let tapSkillIdx = 0;
  let tapRipple = null;

  function addPopup(wx, wy, wz, text, color = '#ffffff', crit = false, big = false) {
    stage.projectToScreen(_tmpV.set(wx, wy, wz), _proj);
    if (!_proj.visible) return;
    let sx = _proj.x + (Math.random() - 0.5) * (big ? 0.036 : 0.056);
    let sy = _proj.y + (Math.random() - 0.5) * 0.026;
    for (let i = Math.max(0, popups.length - 5); i < popups.length; i++) {
      const prev = popups[i];
      if (Math.abs(prev.x - sx) < 0.055 && Math.abs(prev.y - sy) < 0.032) {
        sx += (sx >= prev.x ? 1 : -1) * 0.044;
        sy -= 0.024;
      }
    }
    const vx = (Math.random() - 0.5) * 0.052;
    popups.push({ x: sx, y: sy, vx, vy: -0.112, text, color, crit, big, scale: crit || big ? 1.38 : 1.12, life: 0.65, maxLife: 0.65, alpha: 1 });
    if (popups.length > 9) popups.shift();
  }

  function spawnEnemy(typeKey, isBoss = false) {
    const world = WORLDS[0];
    const ang = Math.random() * Math.PI * 2;
    const dist = isBoss ? 6.4 : (5.4 + Math.random() * 4.4);
    const sx = isBoss ? 0 : Math.cos(ang) * dist;
    const sz = isBoss ? -4.9 : (-0.8 + Math.sin(ang) * dist * 0.72);
    const pos = stage.resolveArenaPos(sx, sz, isBoss ? 1.35 : 0.6);

    if (isBoss) {
      const e = {
        id: nextId++, isBoss: true, role: 'boss', name: world.bossName,
        x: pos.x, z: pos.z, y: 0, yaw: 0, hover: 0,
        hp: 420, maxHp: 420, shield: 120, maxShield: 120, shieldBroken: false,
        radius: 1.35, baseScale: 1.0, moveSpeed: 0, seed: Math.random() * 10, dead: false,
        color: 0xff5a18,
      };
      stage.attachEnemy(e, 'boss_titan', 1.0, world.bossTheme);
      entities.push(e);
      return e;
    }

    const def = ENEMIES[typeKey] || ENEMIES.roller;
    const e = {
      id: nextId++, isBoss: false, role: def.role, name: def.name,
      x: pos.x, z: pos.z, y: 0, yaw: 0, hover: def.hover || 0,
      hp: def.hp * 0.9, maxHp: def.hp * 0.9, shield: def.shield ? def.shield * 0.7 : 0,
      maxShield: def.shield ? def.shield * 0.7 : 0, shieldBroken: false,
      radius: def.radius, baseScale: def.scale, speed: def.speed * 0.78,
      moveSpeed: 0, seed: Math.random() * 10, dead: false, color: def.color,
    };
    stage.attachEnemy(e, def.model, def.scale);
    entities.push(e);
    return e;
  }

  function damageEnemy(e, dmg, kx = 0, kz = 0, color = '#ffffff', crit = false) {
    if (!e || e.dead) return;
    let actual = dmg;
    if (e.shield > 0) {
      e.shield -= dmg;
      actual = dmg * 0.45;
      if (e.shield <= 0) {
        e.shield = 0;
        stage.breakEnemyShield(e);
        audio.play('shield_break', 0.55);
        addPopup(e.x, 1.5, e.z, '破盾!', '#42f5ff', true, false);
      }
    }
    e.hp -= actual;
    stage.flashEnemyHit(e, kx, kz, false);
    if (crit) stage.spawnImpactSpark(new Vector3(e.x, e.isBoss ? 1.4 : 0.8, e.z), 0xffe066, true);
    addPopup(e.x, e.isBoss ? 2.4 : 1.35, e.z, `${Math.round(actual)}`, crit ? '#ffe066' : color, crit, false);
    if (e.hp <= 0) {
      e.dead = true;
      kills += 1;
      combo += 1;
      comboTimer = 3.0;
      stage.killEnemyVisual(e, e.color || 0xff6b24);
      const orbCount = e.isBoss ? 8 : 2;
      for (let i = 0; i < orbCount; i++) {
        stage.spawnXpOrb(new Vector3(e.x, 0.7, e.z), 14, e.isBoss || i === 0);
      }
      audio.play(e.isBoss ? 'boss_explode' : 'weak_crit', e.isBoss ? 0.65 : 0.42);
    }
  }

  function raycastGround(uv) {
    if (!uv || !view.camera) return null;
    const ndcX = uv.x * 2 - 1;
    const ndcY = -(uv.y * 2 - 1);
    _rayOrigin.copy(view.camera.position);
    _rayDir.set(ndcX, ndcY, 0.5).unproject(view.camera).sub(_rayOrigin).normalize();
    if (Math.abs(_rayDir.y) < 0.001) return null;
    const tHit = (0.2 - _rayOrigin.y) / _rayDir.y;
    if (tHit <= 0 || tHit > 90) return null;
    const wx = _rayOrigin.x + _rayDir.x * tHit;
    const wz = _rayOrigin.z + _rayDir.z * tHit;
    return stage.resolveArenaPos(
      Math.max(-9.5, Math.min(9.5, wx)),
      Math.max(-8.5, Math.min(7.5, wz)),
      0.7,
    );
  }

  function triggerTapBurst(uv = null, fullUlt = false) {
    hasTapped = true;
    audio.unlock();
    audio.play(fullUlt ? 'boss_explode' : 'skill_emp', 0.72);
    audio.vibrate('medium');

    const alive = entities.filter((e) => !e.dead);
    const barrels = stage.getAliveBarrels();
    let tx = 0;
    let tz = -1.2;
    let snappedBarrel = null;

    const hitPos = !fullUlt && uv ? raycastGround(uv) : null;
    if (hitPos) {
      tx = hitPos.x;
      tz = hitPos.z;
      // Generous snap-assist if player tapped a crimson explosive barrel or enemy
      let bestBD = 2.6;
      for (const b of barrels) {
        const d = Math.hypot(b.x - tx, b.z - tz);
        if (d < bestBD) { bestBD = d; snappedBarrel = b; }
      }
      if (snappedBarrel) {
        tx = snappedBarrel.x;
        tz = snappedBarrel.z;
      } else {
        let bestED = 2.5;
        let snapE = null;
        for (const e of alive) {
          const d = Math.hypot(e.x - tx, e.z - tz);
          if (d < bestED) { bestED = d; snapE = e; }
        }
        if (snapE) { tx = snapE.x; tz = snapE.z; }
      }
    } else if (alive.length > 0) {
      const boss = alive.find((e) => e.isBoss);
      const tgt = (fullUlt && boss) ? boss : alive.slice().sort((a, b) => Math.hypot(a.x - heroX, a.z - heroZ) - Math.hypot(b.x - heroX, b.z - heroZ))[0];
      tx = tgt.x;
      tz = tgt.z;
    }

    // Immediate visual tap confirmation ripple at screen tap or projected world point
    if (uv) {
      tapRipple = { x: uv.x, y: uv.y, life: 0.45, maxLife: 0.45, color: snappedBarrel ? '#ff8824' : '#38f6ff' };
    } else {
      stage.projectToScreen(_tmpV.set(tx, 0.5, tz), _proj);
      if (_proj.visible) tapRipple = { x: _proj.x, y: _proj.y, life: 0.48, maxLife: 0.48, color: '#ffe066' };
    }

    // Dash Hero straight toward the player's clicked point & hold position so movement feels 100% controlled!
    const dx = tx - heroX;
    const dz = tz - heroZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const dashDist = Math.min(len, 6.2);
    const dashDur = Math.max(0.16, Math.min(0.28, dashDist / 20.0));
    heroDashT = dashDur;
    heroDashVx = (dx / len) * (dashDist / dashDur);
    heroDashVz = (dz / len) * (dashDist / dashDur);
    heroAnchorX = Math.max(-5.8, Math.min(5.8, tx * 0.72));
    heroAnchorZ = Math.max(-2.6, Math.min(4.8, tz + 1.4));
    heroHoldT = 3.2;
    heroAimYaw = Math.atan2(-dx, -dz);
    stage.triggerHeroDashFx();
    stage.spawnShockRing(new Vector3(tx, 0.14, tz), snappedBarrel ? 0xff7a18 : 0x38f6ff, 3.8, 0.36);

    // Check direct or nearby barrel detonation right at tap spot
    const chained = stage.detonateBarrelNear(tx, tz, fullUlt ? 6.5 : 3.4);
    for (const ch of chained) {
      for (const e of entities) {
        if (!e.dead && Math.hypot(e.x - ch.x, e.z - ch.z) < 5.6) {
          damageEnemy(e, 115, (e.x - ch.x) * 0.25, (e.z - ch.z) * 0.25, '#ff8824', true);
        }
      }
    }

    // Sort enemies around the EXACT tap point (tx, tz)
    const nearTap = alive
      .filter((e) => !e.dead)
      .sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz));

    if (fullUlt) {
      // Full-screen triple elemental showcase ultimate!
      stage.spawnBlackHole(tx, tz, 1.15, 11.5);
      stage.spawnMeteorStrike(tx, tz);
      stage.spawnComicExplosion(tx, 0.48, tz, 1.35, 0xff8824);
      stage.spawnScorchCrater(tx, tz, 2.2);
      const pts = [new Vector3(heroX, 1.0, heroZ)];
      for (const e of nearTap.slice(0, 6)) {
        pts.push(new Vector3(e.x, e.isBoss ? 1.5 : 0.85, e.z));
        damageEnemy(e, 86, (e.x - tx) * 0.22, (e.z - tz) * 0.22, '#ffe066', true);
      }
      if (pts.length > 1) stage.spawnLightningChain(pts, 0x38f0ff);
      addPopup(tx, 2.1, tz, '黑洞清屏!', '#ffd166', true, true);
    } else if (chained.length > 0) {
      barrelRespawnCd = 5.5;
      stage.spawnMeteorStrike(tx, tz);
      stage.spawnComicExplosion(tx, 0.45, tz, 1.2, 0xff7a18);
      stage.spawnScorchCrater(tx, tz, 2.0);
      addPopup(tx, 2.0, tz, '精准引爆!', '#ff8824', true, true);
    } else {
      // Cycle 3 distinct, punchy 3D elemental strikes directly on the player's click point!
      const mode = tapSkillIdx % 3;
      tapSkillIdx += 1;
      if (mode === 0) {
        stage.spawnBlackHole(tx, tz, 1.0, 9.5);
        for (const e of nearTap) {
          if (Math.hypot(e.x - tx, e.z - tz) < 5.8) {
            damageEnemy(e, 68, (tx - e.x) * 0.22, (tz - e.z) * 0.22, '#c888ff', true);
          }
        }
        addPopup(tx, 1.95, tz, '黑洞聚怪!', '#d89eff', true, true);
      } else if (mode === 1) {
        stage.spawnMeteorStrike(tx, tz);
        stage.spawnComicExplosion(tx, 0.45, tz, 1.25, 0xff6b1a);
        stage.spawnScorchCrater(tx, tz, 2.1);
        for (const e of nearTap) {
          if (Math.hypot(e.x - tx, e.z - tz) < 5.4) {
            damageEnemy(e, 82, (e.x - tx) * 0.30, (e.z - tz) * 0.30, '#ffae2b', true);
          }
        }
        addPopup(tx, 1.95, tz, '陨星轰爆!', '#ffbe38', true, true);
      } else {
        const pts = [new Vector3(heroX, 1.0, heroZ), new Vector3(tx, 0.9, tz)];
        for (const e of nearTap.slice(0, 5)) {
          if (Math.hypot(e.x - tx, e.z - tz) < 8.5) {
            pts.push(new Vector3(e.x, e.isBoss ? 1.5 : 0.85, e.z));
            damageEnemy(e, 74, (e.x - tx) * 0.20, (e.z - tz) * 0.20, '#42f5ff', true);
          }
        }
        stage.spawnLightningChain(pts, 0x38f0ff);
        addPopup(tx, 1.95, tz, '连锁雷爆!', '#5ce8ff', true, true);
      }
    }
    magnetPulseT = 1.6;
    refreshHud?.({ immediate: true });
  }

  function mount() {
    mounted = true;
    elapsed = 0;
    entities = [];
    popups = [];
    kills = 0;
    combo = 0;
    comboTimer = 0;
    hasTapped = false;
    tapSkillIdx = 0;
    tapRipple = null;
    heroX = 0;
    heroZ = 3.8;
    heroVx = 0;
    heroVz = 0;
    heroAnchorX = 0;
    heroAnchorZ = 3.4;
    heroHoldT = 0;
    heroDashT = 0;
    stage.clearAllDynamic();
    stage.setWorld(0);
    stage.setRigMode(true);
    stage.applyHeroSkin(state.equippedSkin);
    // Showcase crisp sculpted Hero Mecha + 1 sleek wingman drone (no giant yellow sawblade donut washing out Feed!)
    stage.syncOrbitingWeapons(0, false, 1, false);
    stage.spawnBarrels(BARREL_SPOTS);

    // Pre-populate sunlit courtyard with well-spaced high-contrast monsters + 1 Boss
    const initialTypes = ['roller', 'roller', 'dasher', 'shield', 'mortar', 'roller', 'dasher'];
    initialTypes.forEach((t) => spawnEnemy(t, false));
    spawnEnemy('boss', true);
    stage.setHeroState(heroX, heroZ, 0, 0, 0, false);
  }

  function unmount() {
    mounted = false;
    activePointer = null;
    downPos = null;
    stage.clearAllDynamic();
    entities = [];
    popups = [];
  }

  function cancel() {
    activePointer = null;
    downPos = null;
  }

  function handleInput(type, event) {
    if (!mounted) return null;
    const uv = view.pointerToUV(event);
    if (!uv) return null;

    if (type === 'pointerdown') {
      activePointer = event.pointerId;
      downPos = uv;
      return null;
    }
    if (type === 'pointercancel') {
      activePointer = null;
      downPos = null;
      return null;
    }
    if (type === 'pointerup') {
      if (activePointer !== null && event.pointerId !== undefined && event.pointerId !== activePointer) return null;
      const start = downPos;
      activePointer = null;
      downPos = null;
      if (start) {
        const sz = view.getSize();
        const distPx = Math.hypot((uv.x - start.x) * sz.width, (uv.y - start.y) * sz.height);
        if (distPx > 36) return null; // Feed strictly single-tap only!
      }
      const hit = view.hitTest(uv);
      if (hit && hit.id === 'enter_detail') {
        audio.unlock();
        audio.play('ui_click', 0.72);
        return 'enter-detail';
      }
      if (hit && hit.id === 'feed_burst') {
        triggerTapBurst(null, true);
        return null;
      }
      if (view.isInteractiveUV(uv)) {
        triggerTapBurst(uv, false);
      }
    }
    return null;
  }

  function update(t, rawDt) {
    if (!mounted) return;
    elapsed += rawDt;
    if (magnetPulseT > 0) magnetPulseT = Math.max(0, magnetPulseT - rawDt);
    if (heroHoldT > 0) heroHoldT = Math.max(0, heroHoldT - rawDt);
    if (tapRipple) {
      tapRipple.life -= rawDt;
      if (tapRipple.life <= 0) tapRipple = null;
    }
    if (comboTimer > 0) {
      comboTimer -= rawDt;
      if (comboTimer <= 0) combo = 0;
    }

    // Hero dashes straight to player's tap anchor and holds alert guard (no auto-skating like a video!)
    if (heroDashT > 0) {
      heroDashT -= rawDt;
      heroVx = heroDashVx;
      heroVz = heroDashVz;
    } else {
      const targetX = heroHoldT > 0 ? heroAnchorX : Math.sin(elapsed * 0.42) * 1.8;
      const targetZ = heroHoldT > 0 ? heroAnchorZ : (3.4 + Math.cos(elapsed * 0.55) * 0.65);
      const dx = targetX - heroX;
      const dz = targetZ - heroZ;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      const spd = d < 0.25 ? 0 : Math.min(3.6, d * 2.4);
      heroVx = (dx / d) * spd;
      heroVz = (dz / d) * spd;
    }
    const nextPos = stage.resolveArenaPos(heroX + heroVx * rawDt, heroZ + heroVz * rawDt, 0.65);
    heroX = nextPos.x;
    heroZ = nextPos.z;

    // Pick nearest enemy to aim & fire light suppressive shots (leaves real kills & blasts to player's taps!)
    let nearest = null;
    let bestD = 999;
    for (const e of entities) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - heroX, e.z - heroZ);
      if (d < bestD) { bestD = d; nearest = e; }
    }
    if (nearest && heroDashT <= 0) {
      heroAimYaw = Math.atan2(-(nearest.x - heroX), -(nearest.z - heroZ));
    }
    stage.setLockTarget(nearest);
    stage.setHeroState(heroX, heroZ, heroVx, heroVz, heroAimYaw, heroDashT > 0, false);

    fireCd -= rawDt;
    if (nearest && fireCd <= 0) {
      fireCd = 0.58;
      const ax = (nearest.x - heroX) / Math.max(0.01, bestD);
      const az = (nearest.z - heroZ) / Math.max(0.01, bestD);
      stage.spawnPlayerBolt(new Vector3(heroX + ax * 0.8, 0.92, heroZ + az * 0.8), ax, az, 19.5, 11, 0x28eeff, 0, 0.95, false);
      stage.triggerHeroShot(0x28eeff, 0.70);
    }

    droneCd -= rawDt;
    if (nearest && droneCd <= 0) {
      droneCd = 1.45;
      const drones = stage.getDronePositions();
      if (drones.length > 0) {
        const dp = drones[0];
        stage.spawnTracer(new Vector3(dp.x, dp.y, dp.z), new Vector3(nearest.x, 0.85, nearest.z), 0x42f58d, 0.05, 0.14);
        damageEnemy(nearest, 9, 0, 0, '#42f58d', false);
      }
    }

    // Skip chalk-washing frost nova & auto-lightning in Feed so player taps own all big blasts!
    for (const e of entities) {
      if (e.frozenTimer > 0) e.frozenTimer -= rawDt;
    }

    // Lively enemy orbit/chase movement
    for (const e of entities) {
      if (e.dead) continue;
      const dx = heroX - e.x;
      const dz = heroZ - e.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      e.yaw = Math.atan2(dx, dz);
      const keepDist = e.isBoss ? 3.8 : (e.role === 'mortar' ? 5.2 : 1.75);
      const spd = e.isBoss ? 1.8 : (e.speed || 2.8);
      if (dist > keepDist) {
        const rp = stage.resolveArenaPos(e.x + (dx / dist) * spd * rawDt, e.z + (dz / dist) * spd * rawDt, e.radius);
        e.x = rp.x;
        e.z = rp.z;
        e.moveSpeed = spd;
      } else {
        e.moveSpeed = 0.6;
      }
    }

    // Sawblade contact slicing in Feed!
    const saws = stage.getSawPositions();
    for (const s of saws) {
      for (const e of entities) {
        if (e.dead || (e.sawCd || 0) > 0) continue;
        if (Math.hypot(e.x - s.x, e.z - s.z) < e.radius + 0.65) {
          e.sawCd = 0.45;
          damageEnemy(e, 24, (e.x - heroX) * 0.08, (e.z - heroZ) * 0.08, '#ffbe2b', false);
        }
      }
    }
    for (const e of entities) if (e.sawCd > 0) e.sawCd -= rawDt;

    // Step 3D stage & handle bolts / barrel chain explosions (full-map XP vacuum right after tap-burst!)
    const step = stage.update(t, rawDt, entities, magnetPulseT > 0 ? 28.0 : 6.4);
    if (step.xpCollected.length > 0 && magnetPulseT > 0) {
      audio.play('shell_clink', 0.36, 1.0 + Math.min(0.45, step.xpCollected.length * 0.08));
    }
    for (const hit of step.boltHits) {
      damageEnemy(hit.e, hit.dmg, hit.dirX * 0.16, hit.dirZ * 0.16, '#ffffff', false);
    }
    for (const exp of step.barrelExplosions) {
      audio.play('boss_explode', 0.55);
      addPopup(exp.x, 1.5, exp.z, '油桶爆破!', '#ff8824', true, true);
      for (const e of entities) {
        if (!e.dead && Math.hypot(e.x - exp.x, e.z - exp.z) < 5.2) {
          damageEnemy(e, 110, (e.x - exp.x) * 0.25, (e.z - exp.z) * 0.25, '#ff8824', true);
        }
      }
      barrelRespawnCd = 5.5;
    }
    if (barrelRespawnCd > 0) {
      barrelRespawnCd -= rawDt;
      if (barrelRespawnCd <= 0) stage.spawnBarrels(BARREL_SPOTS);
    }

    // Replenish showcase monsters smoothly so courtyard stays crisp and legible
    entities = entities.filter((e) => !e.dead);
    const hasBoss = entities.some((e) => e.isBoss);
    if (!hasBoss) spawnEnemy('boss', true);
    const pool = ['roller', 'roller', 'dasher', 'shield', 'mortar'];
    while (entities.length < 8) {
      spawnEnemy(pool[Math.floor(Math.random() * pool.length)], false);
    }

    // Update popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.life -= rawDt;
      p.x += (p.vx || 0) * rawDt;
      p.y += p.vy * rawDt;
      p.scale = Math.max(1.0, (p.scale || 1.0) - rawDt * 1.4);
      p.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) popups.splice(i, 1);
    }
  }

  function getHudModel() {
    const enemyBars = [];
    for (const e of entities) {
      if (e.dead || e.hp >= e.maxHp * 0.99) continue;
      stage.projectToScreen(_tmpV.set(e.x, e.isBoss ? 2.55 : 1.5, e.z), _proj);
      if (_proj.visible) {
        enemyBars.push({
          x: _proj.x, y: _proj.y, visible: true,
          hpRatio: e.hp / e.maxHp,
          shieldRatio: e.maxShield > 0 ? e.shield / e.maxShield : 0,
          isBoss: e.isBoss,
        });
      }
    }
    let barrelHint = null;
    if (!hasTapped) {
      const bs = stage.getAliveBarrels();
      const targetB = bs[0] || null;
      if (targetB) {
        stage.projectToScreen(_tmpV.set(targetB.x, 0.55, targetB.z), _proj);
        if (_proj.visible) barrelHint = { x: _proj.x, y: _proj.y, pulse: 0.5 + 0.5 * Math.sin(elapsed * 6.5) };
      }
    }
    return {
      mode: 'feed',
      kills,
      combo,
      feverRatio: 0,
      hasTapped,
      barrelHint,
      tapRipple: tapRipple ? { ...tapRipple, prog: 1 - tapRipple.life / tapRipple.maxLife } : null,
      enemyBars,
      popups,
    };
  }

  function dispose() {
    unmount();
  }

  return { mount, unmount, cancel, handleInput, update, getHudModel, dispose };
}
