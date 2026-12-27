// Three.js r160 阳光浮岛真实投影渲染器（PCFShadowMap 1024 + 渐变天空穹顶 + RoomEnvironment）+ 荒野乱斗风极简高亮 HUD
import {
  ACESFilmicToneMapping, BackSide, CanvasTexture, Color, DirectionalLight,
  HemisphereLight, LinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene,
  SphereGeometry, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { pointerToCanvasUV } from './pointer-coordinates.js';
import { centeredBand, drawFittedText, isPointInteractive, resolveSafeRegions } from './safe-layout.js';
import { getMetaCost, MECH_SKINS, META_UPGRADES, STAGES, SYNERGIES, UPGRADES, WORLDS } from './game-data.js';

function roundRectPath(ctx, x, y, w, h, r = 14) {
  const rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawPill(ctx, x, y, w, h, opts = {}) {
  const r = opts.radius ?? Math.min(h * 0.5, 18);
  ctx.save();
  if (opts.shadow) {
    ctx.fillStyle = opts.lipColor || 'rgba(8, 16, 30, 0.48)';
    roundRectPath(ctx, x, y + (opts.lipColor ? 4 : 3), w, h, r);
    ctx.fill();
  }
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = opts.fill || 'rgba(13, 22, 40, 0.84)';
  ctx.fill();
  if (opts.gloss) {
    const gh = Math.max(4, h * 0.42);
    const gr = Math.min(r, gh * 0.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRectPath(ctx, x + 3, y + 2, Math.max(0, w - 6), gh, gr);
    ctx.fill();
  }
  if (opts.stroke !== 'none') {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.lineWidth = opts.lineWidth ?? 2;
    ctx.strokeStyle = opts.stroke || 'rgba(255, 255, 255, 0.30)';
    ctx.stroke();
  }
  ctx.restore();
}

function drawText(ctx, text, cx, cy, maxW, maxH, opts = {}) {
  ctx.save();
  if (opts.outline) {
    ctx.strokeStyle = opts.outline;
    ctx.lineWidth = opts.outlineWidth ?? 3.5;
    ctx.lineJoin = 'round';
  }
  ctx.fillStyle = opts.color || '#ffffff';
  const res = drawFittedText(ctx, text, cx, cy, maxW, maxH, {
    fontFamily: opts.font || 'sans-serif',
    fontWeight: opts.weight || '800',
    fontSize: Math.round(opts.maxSize || 16),
    minFontSize: Math.round(opts.minSize || 9),
    maxLines: opts.maxLines ?? 1,
    lineHeight: opts.lineHeight ?? 1.15,
    textAlign: opts.align ?? 'center',
    textBaseline: opts.baseline ?? 'middle',
  });
  ctx.restore();
  return res;
}

// Crisp custom Canvas 2D vector icons for all 8 roguelike upgrades & arcade buttons
function drawUpgradeIcon(ctx, icon, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (icon === 'spread') {
    for (const ang of [-0.46, 0, 0.46]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.lineTo(0, -r * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.82);
      ctx.lineTo(-r * 0.22, -r * 0.38);
      ctx.lineTo(r * 0.22, -r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (icon === 'saw') {
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rad = i % 2 === 0 ? r * 0.82 : r * 0.48;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0e172a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'missile') {
    ctx.rotate(-0.65);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.2, r * 0.26, r * 0.52);
    ctx.lineTo(-r * 0.26, r * 0.52);
    ctx.quadraticCurveTo(-r * 0.36, -r * 0.2, 0, -r * 0.82);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.56);
    ctx.lineTo(0, r * 0.94);
    ctx.lineTo(r * 0.2, r * 0.56);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(r * 0.14, -r * 0.84);
    ctx.lineTo(-r * 0.42, r * 0.06);
    ctx.lineTo(r * 0.06, r * 0.06);
    ctx.lineTo(-r * 0.16, r * 0.84);
    ctx.lineTo(r * 0.44, -r * 0.10);
    ctx.lineTo(-r * 0.04, -r * 0.10);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.bezierCurveTo(r * 0.65, -r * 0.25, r * 0.72, r * 0.45, 0, r * 0.82);
    ctx.bezierCurveTo(-r * 0.72, r * 0.45, -r * 0.65, -r * 0.25, 0, -r * 0.85);
    ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(0, r * 0.24, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'frost') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  } else if (icon === 'drone') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, -0.4, 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, Math.PI - 0.4, Math.PI + 1.2);
    ctx.stroke();
    ctx.fillStyle = '#0e172a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'dash') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, -r * 0.25);
    ctx.lineTo(-r * 0.05, -r * 0.25);
    ctx.moveTo(-r * 0.52, r * 0.25);
    ctx.lineTo(r * 0.10, r * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.75, 0);
    ctx.lineTo(r * 0.06, -r * 0.55);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(r * 0.06, r * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'ult') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rad = i % 2 === 0 ? r * 0.84 : r * 0.38;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    // heart / overdrive core
    ctx.beginPath();
    ctx.moveTo(0, r * 0.72);
    ctx.bezierCurveTo(-r * 0.9, r * 0.12, -r * 0.82, -r * 0.74, 0, -r * 0.24);
    ctx.bezierCurveTo(r * 0.82, -r * 0.74, r * 0.9, r * 0.12, 0, r * 0.72);
    ctx.fill();
  }
  ctx.restore();
}

export function createView(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = false;
  renderer.autoClear = false;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(WORLDS[0].skyMid);
  const camera = new PerspectiveCamera(46, 9 / 16, 0.2, 180);
  camera.position.set(0, 10.2, 14.8);

  // Zero-PMREM Cinema 4-Point Stylized Lighting Rig (eliminates 4s SwiftShader PMREM freeze + perf.three-sync-pmrem warning!)
  const hemi = new HemisphereLight(WORLDS[0].hemiSky, WORLDS[0].hemiGnd, 0.88);
  const sunLight = new DirectionalLight(WORLDS[0].sunCol, 2.85);
  sunLight.position.set(16, 14.5, 11.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(512, 512);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 48;
  sunLight.shadow.camera.left = -12.5;
  sunLight.shadow.camera.right = 12.5;
  sunLight.shadow.camera.top = 12.5;
  sunLight.shadow.camera.bottom = -12.5;
  sunLight.shadow.normalBias = 0.030;
  sunLight.shadow.bias = -0.0003;
  const fillLight = new DirectionalLight(0xd2e8ff, 0.78);
  fillLight.position.set(-12, 11, 14);
  const rimLight = new DirectionalLight(WORLDS[0].rimCol, 1.32);
  rimLight.position.set(-14, 9, -15);
  scene.add(hemi, sunLight, sunLight.target, fillLight, rimLight);

  // Persistent Hand-Painted Sunlit Sky Dome (single reusable 256x256 canvas with sun glow & layered clouds, repainted ONLY on world switch!)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 256;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d');
  const skyTex = new CanvasTexture(skyCanvas);
  skyTex.colorSpace = SRGBColorSpace;
  skyTex.minFilter = LinearFilter;
  skyTex.generateMipmaps = false;
  const skyMat = new MeshBasicMaterial({ map: skyTex, side: BackSide, depthWrite: false, fog: false });
  const skyGeo = new SphereGeometry(125, 24, 16);
  const skyDome = new Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  let lastWorldThemeId = -1;
  function setWorldTheme(world) {
    if (!world) return;
    sunLight.color.setHex(world.sunCol);
    sunLight.intensity = world.sunInt;
    hemi.color.setHex(world.hemiSky);
    hemi.groundColor.setHex(world.hemiGnd);
    rimLight.color.setHex(world.rimCol);
    scene.background = new Color(world.skyMid);
    if (lastWorldThemeId !== world.id) {
      lastWorldThemeId = world.id;
      const w = skyCanvas.width;
      const h = skyCanvas.height;
      // 1. Rich multi-stop sky gradient (opaque base reset prevents any native gradient alpha bleed across world switches)
      skyCtx.fillStyle = world.skyTop;
      skyCtx.fillRect(0, 0, w, h);
      const g = skyCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.0, world.skyTop);
      g.addColorStop(0.36, world.skyMid);
      g.addColorStop(0.56, world.skyHoriz);
      g.addColorStop(0.74, world.fogCol);
      g.addColorStop(1.0, world.fogCol);
      skyCtx.fillStyle = g;
      skyCtx.fillRect(0, 0, w, h);

      // 2. Radiant Warm Sun Disc + Layered Soft Sun Halo (using opaque/soft ellipses, no gradient after rgba!)
      const sx = w * 0.68;
      const sy = h * 0.34;
      skyCtx.fillStyle = world.id === 1 ? 'rgba(255, 165, 75, 0.22)' : 'rgba(255, 248, 210, 0.20)';
      skyCtx.beginPath(); skyCtx.arc(sx, sy, 48, 0, Math.PI * 2); skyCtx.fill();
      skyCtx.fillStyle = world.id === 1 ? 'rgba(255, 210, 120, 0.38)' : 'rgba(255, 252, 226, 0.36)';
      skyCtx.beginPath(); skyCtx.arc(sx, sy, 26, 0, Math.PI * 2); skyCtx.fill();
      skyCtx.fillStyle = '#fffdf0';
      skyCtx.beginPath(); skyCtx.arc(sx, sy, 12, 0, Math.PI * 2); skyCtx.fill();

      // 3. Soft Painted Stylized Horizon Cloud Bands
      const cloudCol = world.id === 1 ? 'rgba(255, 178, 132, 0.34)' : (world.id === 2 ? 'rgba(218, 250, 255, 0.42)' : 'rgba(255, 252, 240, 0.42)');
      skyCtx.fillStyle = cloudCol;
      for (let i = 0; i < 11; i++) {
        const cx = ((i * 29 + 18) % w);
        const cy = h * 0.44 + Math.sin(i * 1.9) * 14;
        const rx = 20 + (i % 3) * 11;
        const ry = 6 + (i % 2) * 3;
        skyCtx.beginPath();
        skyCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        skyCtx.fill();
      }
      // Subtle twinkling stars in upper sky for Volcanic/Frost worlds
      if (world.id !== 0) {
        skyCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let i = 0; i < 24; i++) {
          skyCtx.fillRect((i * 37 + 11) % w, (i * 19 + 7) % Math.floor(h * 0.30), 1.5, 1.5);
        }
      }
      skyTex.needsUpdate = true;
    }
  }
  setWorldTheme(WORLDS[0]);

  function updateShadowTarget(tx, tz) {
    sunLight.target.position.set(tx, 0, tz);
    sunLight.position.set(tx + 16, 14.5, tz + 11.5);
    sunLight.target.updateMatrixWorld();
  }

  // Offscreen 2D HUD Overlay CanvasTexture (single persistent canvas resized only on layout change)
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = 585;
  hudCanvas.height = 1140;
  const ctx = hudCanvas.getContext('2d');
  function createHudTexture() {
    const next = new CanvasTexture(hudCanvas);
    next.colorSpace = SRGBColorSpace;
    next.minFilter = LinearFilter;
    next.generateMipmaps = false;
    return next;
  }
  let hudTex = createHudTexture();

  const overlay = new Scene();
  const overlayCam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 5);
  overlayCam.position.z = 1;
  const overlayGeo = new PlaneGeometry(2, 2);
  const overlayMat = new MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false });
  const overlayMesh = new Mesh(overlayGeo, overlayMat);
  overlay.add(overlayMesh);

  let width = 390;
  let height = 844;
  let dpr = 1;
  let regions = null;
  let font = 'sans-serif';
  let activeScene = 'feed';
  let lastDrawAt = 0;
  let hudTimer = null;
  let pendingModel = null;
  let contextLost = false;
  let hitboxes = [];

  const onContextLost = (e) => { e?.preventDefault?.(); contextLost = true; };
  const onContextRestored = () => { contextLost = false; hudTex.needsUpdate = true; };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  function syncHudSize(w, h) {
    const nw = Math.min(720, Math.max(390, Math.round(w)));
    const nh = Math.min(1560, Math.max(720, Math.round(h)));
    if (hudCanvas.width === nw && hudCanvas.height === nh) return;
    hudTex.dispose();
    hudCanvas.width = nw;
    hudCanvas.height = nh;
    hudTex = createHudTexture();
    overlayMat.map = hudTex;
    overlayMat.needsUpdate = true;
  }

  function layout(snapshot, sceneName = 'feed') {
    activeScene = sceneName;
    width = Math.max(1, window.innerWidth || canvas.clientWidth || 390);
    height = Math.max(1, window.innerHeight || canvas.clientHeight || 844);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    syncHudSize(Math.round(width * 1.5), Math.round(height * 1.5));
    regions = resolveSafeRegions({ left: 0, top: 0, right: width, bottom: height }, snapshot, sceneName, {});
    return regions;
  }

  function setFont(family) {
    font = family || 'sans-serif';
  }

  function addHitbox(id, x, y, w, h, data = null) {
    hitboxes.push({ id, x, y, w, h, data });
  }

  function pointerToUV(event) {
    return pointerToCanvasUV(event, canvas);
  }

  function uvToCss(uv) {
    if (!uv) return null;
    return { x: uv.x * width, y: uv.y * height };
  }

  function hitTest(uv) {
    if (!uv) return null;
    const px = uv.x * width;
    const py = uv.y * height;
    for (let i = hitboxes.length - 1; i >= 0; i--) {
      const b = hitboxes[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
    }
    return null;
  }

  function isInteractiveUV(uv) {
    if (!uv || !regions) return false;
    return isPointInteractive({ x: uv.x * width, y: uv.y * height }, regions);
  }

  // -------------------- Shared Combat Floating VFX (Enemy Bars, Hero World Bar, Damage Popups) --------------------
  function drawWorldBarsAndPopups(model) {
    // 1. Compact enemy HP bars (only damaged enemies or elites)
    if (Array.isArray(model.enemyBars)) {
      for (const eb of model.enemyBars) {
        if (!eb.visible) continue;
        const px = eb.x * width;
        const py = eb.y * height;
        if (py < 30 || py > height - 30) continue;
        const bw = eb.isBoss ? 76 : 36;
        const bh = eb.isBoss ? 7 : 5;
        ctx.save();
        ctx.fillStyle = 'rgba(10, 16, 28, 0.78)';
        roundRectPath(ctx, px - bw / 2 - 1, py - bh / 2 - 1, bw + 2, bh + 2, 4);
        ctx.fill();
        ctx.fillStyle = eb.frozen ? '#52e8ff' : '#ff4c58';
        const fw = Math.max(0, Math.min(1, eb.hpRatio)) * bw;
        if (fw > 0.5) {
          roundRectPath(ctx, px - bw / 2, py - bh / 2, fw, bh, 3);
          ctx.fill();
        }
        if (eb.shieldRatio > 0.01) {
          ctx.fillStyle = '#38e8ff';
          ctx.fillRect(px - bw / 2, py - bh / 2 - 3, bw * Math.min(1, eb.shieldRatio), 2.5);
        }
        ctx.restore();
      }
    }

    // 2. World-space Hero HP bar + 2 Cyan Dash Pips right below hero's feet (No cluttered bottom strip!)
    if (model.heroBar && model.heroBar.visible) {
      const hx = Math.max(46, Math.min(width - 46, model.heroBar.x * width));
      const hy = Math.max(76, Math.min(height - 96, model.heroBar.y * height));
      const bw = 56;
      const bh = 8;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 18, 30, 0.86)';
      roundRectPath(ctx, hx - bw / 2 - 2, hy - bh / 2 - 2, bw + 4, bh + 4, 5);
      ctx.fill();
      const ratio = Math.max(0, Math.min(1, model.heroBar.hpRatio));
      ctx.fillStyle = ratio > 0.35 ? '#3cf281' : '#ff4d5a';
      if (ratio > 0.01) {
        roundRectPath(ctx, hx - bw / 2, hy - bh / 2, bw * ratio, bh, 3.5);
        ctx.fill();
      }
      // Cyan Wave Shield bar directly above hero HP bar (Phantom skin passive!)
      if ((model.waveShield || 0) > 0) {
        ctx.fillStyle = '#5ce8ff';
        roundRectPath(ctx, hx - bw / 2, hy - bh / 2 - 5, bw, 3.2, 2);
        ctx.fill();
      }
      // 2 cyan dash pips directly under HP bar
      const pipW = 24;
      const pipH = 3.5;
      const charges = model.heroBar.dashCharges ?? 2;
      const cdProg = model.heroBar.dashProg ?? 0;
      for (let i = 0; i < 2; i++) {
        const px = hx - bw / 2 + i * (pipW + 8);
        const py = hy + bh / 2 + 4;
        ctx.fillStyle = 'rgba(10, 18, 30, 0.72)';
        roundRectPath(ctx, px, py, pipW, pipH, 2);
        ctx.fill();
        const fillRatio = i < charges ? 1 : (i === charges ? cdProg : 0);
        if (fillRatio > 0.02) {
          ctx.fillStyle = '#2cecff';
          roundRectPath(ctx, px, py, pipW * fillRatio, pipH, 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Crisp Floating Arcade Damage & Crit Popups (with elastic pop-in scale!)
    if (Array.isArray(model.popups)) {
      for (const p of model.popups) {
        const margin = p.big ? 86 : 34;
        const px = Math.max(margin, Math.min(width - margin, p.x * width));
        const py = Math.max(54, Math.min(height - 54, p.y * height));
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        const sc = p.scale || 1.0;
        const sz = Math.round((p.big ? 20 : (p.crit ? 17 : 13)) * sc);
        ctx.font = `900 ${sz}px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = p.crit || p.big ? 4.2 : 3.2;
        ctx.strokeStyle = 'rgba(10, 16, 28, 0.90)';
        ctx.strokeText(p.text, px, py);
        ctx.fillStyle = p.color || '#ffffff';
        ctx.fillText(p.text, px, py);
        ctx.restore();
      }
    }

    // 4. Screen Edge Feedback Vignette moved to silky radial optical vignette in drawHud() (zero blocky strokeRect frames!)
  }

  // -------------------- Arcade Circular Thumb Button (Dash / Ult, with tactile press scale & generous touch pad!) --------------------
  function drawArcadeCircleBtn(id, cx, cy, r, opts) {
    const pressed = !!opts.pressed;
    const rr = pressed ? r * 0.91 : r;
    const py = pressed ? cy + 2 : cy;
    ctx.save();
    // Chunky 3D arcade bottom lip (opaque solid colors -> zero native CanvasGradient alpha-bleed!)
    ctx.fillStyle = opts.botCol;
    ctx.beginPath();
    ctx.arc(cx, py + (pressed ? 2 : 4), rr, 0, Math.PI * 2);
    ctx.fill();

    // Base button disc
    ctx.fillStyle = opts.topCol;
    ctx.beginPath();
    ctx.arc(cx, py, rr, 0, Math.PI * 2);
    ctx.fill();

    // Specular glossy cap (no ctx.clip to stay strictly within Douyin Canvas2D contract)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, py - rr * 0.42, rr * 0.62, rr * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer double metallic bevel ring for crisp console-grade arcade button feel
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 18, 32, 0.72)';
    ctx.beginPath();
    ctx.arc(cx, py, rr + 1.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = opts.ready ? 3.2 : 2.2;
    ctx.strokeStyle = opts.ready ? opts.ringCol : 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, py, rr - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Radial progress sweep
    if (opts.progress !== undefined && opts.progress > 0 && opts.progress < 1) {
      ctx.strokeStyle = opts.ringCol;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, py, rr + 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * opts.progress);
      ctx.stroke();
    }

    // Center custom vector icon
    drawUpgradeIcon(ctx, opts.icon, cx, py - 6, rr * 0.44, opts.ready ? '#ffffff' : 'rgba(255,255,255,0.55)');
    drawText(ctx, opts.label, cx, py + rr * 0.46, rr * 1.5, 16, {
      font, maxSize: 12, minSize: 9, color: opts.ready ? '#ffffff' : '#b8c8dc',
    });

    // Optional corner charge badge
    if (opts.badge) {
      const bx = cx + rr * 0.68;
      const by = py - rr * 0.68;
      ctx.fillStyle = opts.ready ? '#ffae2b' : '#253552';
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0c1526';
      ctx.stroke();
      drawText(ctx, String(opts.badge), bx, by, 18, 14, { font, maxSize: 11, minSize: 9, color: '#0c1526' });
    }
    ctx.restore();
    // Generous +12px invisible touch forgiveness ring for real-phone thumb play!
    addHitbox(id, cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2);
  }

  // -------------------- Feed Scene HUD (Minimal, Centered, Single-Tap Only) --------------------
  function drawFeedHud(model) {
    const safe = regions.safe;
    drawWorldBarsAndPopups(model);

    // Top compact title pill (centered strictly inside safe band)
    const topBand = centeredBand(safe.top + 8, safe.top + 66, regions);
    const titleW = Math.min(256, Math.max(180, topBand.width));
    const titleX = topBand.cx - titleW / 2;
    drawPill(ctx, titleX, safe.top + 8, titleW, 46, {
      radius: 23, fill: 'rgba(13, 24, 44, 0.78)', stroke: 'rgba(255, 212, 102, 0.72)', gloss: true, shadow: true,
    });
    drawText(ctx, '星穹机甲 · 元素割草', topBand.cx, safe.top + 24, titleW - 24, 20, {
      font, maxSize: 16, minSize: 12, color: '#fff7e0',
    });
    drawText(ctx, model.kills > 0 ? `已爆清 ${model.kills} 怪 · 点怪/油桶瞬移轰炸` : '点怪/油桶 · 瞬移轰炸', topBand.cx, safe.top + 42, titleW - 20, 15, {
      font, maxSize: 11, minSize: 9, color: '#42ecff',
    });

    // Pulsing diegetic cue directly over the crimson explosive barrel before player's first tap
    if (model.barrelHint) {
      const bx = Math.max(66, Math.min(width - 88, model.barrelHint.x * width));
      const by = Math.max(safe.top + 88, Math.min(height - 200, model.barrelHint.y * height));
      const p = model.barrelHint.pulse || 0;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 198, 56, ${(0.58 + p * 0.40).toFixed(2)})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(bx, by, 18 + p * 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 240, 168, ${(0.36 + p * 0.34).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, 10 + p * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      const pillY = Math.max(safe.top + 56, by - 46);
      drawPill(ctx, bx - 48, pillY, 96, 25, {
        radius: 12.5, fill: 'rgba(225, 58, 22, 0.94)', stroke: '#ffe878', lineWidth: 1.8, shadow: true,
      });
      drawText(ctx, '点油桶引爆!', bx, pillY + 12.5, 86, 15, { font, maxSize: 12, minSize: 9, color: '#ffffff' });
    }

    // Instant tactile screen ripple confirming exact tap point on the 3D battlefield
    if (model.tapRipple) {
      const rx = model.tapRipple.x * width;
      const ry = model.tapRipple.y * height;
      const prog = Math.max(0, Math.min(1, model.tapRipple.prog || 0));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.strokeStyle = model.tapRipple.color || '#38f6ff';
      ctx.lineWidth = Math.max(1.5, 4.4 * (1 - prog));
      ctx.beginPath();
      ctx.arc(rx, ry, 14 + prog * 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.0, 2.2 * (1 - prog));
      ctx.beginPath();
      ctx.arc(rx, ry, 6 + prog * 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Feed live combo badge when player bursts a big cluster
    if ((model.combo || 0) >= 2) {
      const cy = safe.top + 60;
      drawPill(ctx, topBand.cx - 56, cy, 112, 26, {
        radius: 13, fill: '#ff7a18', lipColor: '#b83606', stroke: '#fff2b8', lineWidth: 1.6, gloss: true, shadow: true,
      });
      drawText(ctx, `${model.combo} 连斩爆清!`, topBand.cx, cy + 13, 98, 16, {
        font, maxSize: 13, minSize: 9, color: '#ffffff',
      });
    }

    // Bottom centered single-tap controls (Feed right icons cleanly avoided via centeredBand!)
    const ctaH = 56;
    const tapH = 44;
    const ctaY = Math.min(safe.bottom - ctaH - 8, height - 118);
    const tapY = ctaY - tapH - 10;
    const ctaBand = centeredBand(tapY - 4, ctaY + ctaH + 4, regions);

    // Full-arena elemental ultimate single-tap pill right above primary CTA
    const tapW = Math.min(220, Math.max(166, ctaBand.width * 0.88));
    drawPill(ctx, ctaBand.cx - tapW / 2, tapY, tapW, tapH, {
      radius: 22, fill: 'rgba(16, 32, 56, 0.84)', stroke: '#38e8ff', gloss: true, shadow: true,
    });
    drawText(ctx, '全屏星穹必杀 · 点此释放', ctaBand.cx, tapY + tapH / 2, tapW - 18, 22, {
      font, maxSize: 13, minSize: 10, color: '#d8fbff',
    });
    addHitbox('feed_burst', ctaBand.cx - tapW / 2, tapY, tapW, tapH);

    // Primary Glossy Arcade CTA -> Enter Detail (opaque 3D chunky button, zero gradient alpha bleed)
    const ctaW = Math.min(248, Math.max(180, ctaBand.width));
    const ctaX = ctaBand.cx - ctaW / 2;
    drawPill(ctx, ctaX, ctaY, ctaW, ctaH, {
      radius: 28, fill: '#ff8a14', lipColor: '#c93c08', stroke: '#fff4c8', lineWidth: 2.8, gloss: true, shadow: true,
    });
    drawText(ctx, '开始割草 · 三选一进化', ctaBand.cx, ctaY + ctaH / 2, ctaW - 24, 30, {
      font, maxSize: 18, minSize: 12, color: '#ffffff',
    });
    addHitbox('enter_detail', ctaX, ctaY, ctaW, ctaH);
  }

  // -------------------- Detail Combat HUD (4 Ultra-Clean Elements Only!) --------------------
  function drawDetailHud(model) {
    const safe = regions.safe;
    drawWorldBarsAndPopups(model);

    // === Element 1: Top Slim XP Bar + Stage/Wave & Pause Button ===
    const topBand = centeredBand(safe.top + 6, safe.top + 62, regions);
    const barW = Math.min(350, Math.max(210, topBand.width));
    const barX = topBand.cx - barW / 2;
    const barY = safe.top + 8;

    // XP Bar background
    drawPill(ctx, barX, barY, barW, 20, {
      radius: 10, fill: 'rgba(12, 20, 36, 0.84)', stroke: 'rgba(66, 232, 255, 0.55)', lineWidth: 1.5, shadow: true,
    });
    const xpRatio = Math.max(0, Math.min(1, model.xpRatio || 0));
    if (xpRatio > 0.01) {
      drawPill(ctx, barX + 2, barY + 2, Math.max(12, (barW - 4) * xpRatio), 16, {
        radius: 8, fill: '#0b8fd8', stroke: 'none', gloss: true,
      });
    }
    drawText(ctx, `LV.${model.level || 1}`, barX + 28, barY + 10, 48, 16, {
      font, maxSize: 12, minSize: 9, color: '#ffffff',
    });
    drawText(ctx, `${model.stageName || '落日神殿 1'} · ${model.waveText || '波次 1/3'}`, topBand.cx + 12, barY + 10, barW - 76, 15, {
      font, maxSize: 11, minSize: 9, color: '#fff8e8',
    });

    // Sub-row: Coins pill + Remaining Enemies pill on left, sleek Pause/Camp button on right
    const subY = barY + 26;
    drawPill(ctx, barX, subY, 84, 28, {
      radius: 14, fill: 'rgba(14, 22, 38, 0.78)', stroke: 'rgba(255, 209, 102, 0.52)', lineWidth: 1.4,
    });
    drawText(ctx, `金币 ${model.coins || 0}`, barX + 42, subY + 14, 76, 16, {
      font, maxSize: 12, minSize: 9, color: '#ffd166',
    });

    if (typeof model.remEnemies === 'number' && !model.boss) {
      drawPill(ctx, barX + 90, subY, 64, 28, {
        radius: 14, fill: 'rgba(14, 22, 38, 0.74)', stroke: 'rgba(255, 118, 92, 0.55)', lineWidth: 1.4,
      });
      drawText(ctx, `余 ${model.remEnemies} 敌`, barX + 122, subY + 14, 58, 15, {
        font, maxSize: 11, minSize: 9, color: '#ffb09c',
      });
    }

    // Active roguelike weapon mini-icons with compact level badges next to wave counter
    if (Array.isArray(model.activeUpgrades) && model.activeUpgrades.length > 0) {
      let ix = barX + (model.boss ? 102 : 170);
      for (let i = 0; i < Math.min(4, model.activeUpgrades.length); i++) {
        const up = model.activeUpgrades[i];
        ctx.save();
        ctx.fillStyle = 'rgba(14, 22, 38, 0.84)';
        ctx.beginPath();
        ctx.arc(ix, subY + 14, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = up.lv >= 5 ? 2.2 : 1.6;
        ctx.strokeStyle = up.lv >= 5 ? '#ffd166' : up.color;
        ctx.stroke();
        drawUpgradeIcon(ctx, up.icon, ix, subY + 14, 8, up.color);
        // Tiny level corner pip
        ctx.fillStyle = up.lv >= 5 ? '#ffd166' : '#0f1c30';
        ctx.beginPath();
        ctx.arc(ix + 9, subY + 22, 6, 0, Math.PI * 2);
        ctx.fill();
        drawText(ctx, up.lv >= 5 ? '超' : String(up.lv), ix + 9, subY + 22, 12, 10, {
          font, maxSize: 8, minSize: 7, color: up.lv >= 5 ? '#121824' : '#ffffff',
        });
        ctx.restore();
        ix += 30;
      }
    }

    // Active Dual-Weapon Synergy Strip (4 Synergy Badges!)
    if (Array.isArray(model.activeSynergies) && model.activeSynergies.length > 0 && !model.boss) {
      const synY = subY + 34;
      let sx = barX;
      for (let i = 0; i < Math.min(4, model.activeSynergies.length); i++) {
        const syn = model.activeSynergies[i];
        const sw = 74;
        if (sx + sw > barX + barW - 52) break;
        drawPill(ctx, sx, synY, sw, 20, {
          radius: 10, fill: 'rgba(26, 20, 42, 0.88)', stroke: syn.color || '#ffd166', lineWidth: 1.4,
        });
        drawText(ctx, `★${syn.name}`, sx + sw / 2, synY + 10, sw - 8, 13, {
          font, maxSize: 10, minSize: 8, color: syn.color || '#ffe066',
        });
        sx += sw + 5;
      }
    }

    // Active Wild Blessing Pill (Giant Titan / Time Freeze / Holo-Clone) OR FEVER / Combo Streak!
    const synOffset = (Array.isArray(model.activeSynergies) && model.activeSynergies.length > 0 && !model.boss) ? 24 : 0;
    if (model.activeBuff) {
      const bf = model.activeBuff;
      const fy = subY + (model.boss ? 88 : 38 + synOffset);
      const fw = Math.min(226, barW * 0.74);
      const fx = topBand.cx - fw / 2;
      drawPill(ctx, fx, fy, fw, 26, {
        radius: 13, fill: 'rgba(12, 22, 40, 0.88)', stroke: bf.color, lineWidth: 2, shadow: true,
      });
      drawPill(ctx, fx + 2, fy + 2, Math.max(14, (fw - 4) * Math.max(0, Math.min(1, bf.ratio))), 22, {
        radius: 11, fill: bf.fill, stroke: 'none', gloss: true,
      });
      drawText(ctx, bf.text, topBand.cx, fy + 13, fw - 16, 16, {
        font, maxSize: 12, minSize: 9, color: '#ffffff',
      });
    } else if ((model.feverRatio || 0) > 0.01) {
      const fy = subY + (model.boss ? 88 : 38 + synOffset);
      const fw = Math.min(220, barW * 0.72);
      const fx = topBand.cx - fw / 2;
      drawPill(ctx, fx, fy, fw, 26, {
        radius: 13, fill: 'rgba(38, 18, 6, 0.86)', stroke: '#ffe066', lineWidth: 2, shadow: true,
      });
      drawPill(ctx, fx + 2, fy + 2, Math.max(14, (fw - 4) * model.feverRatio), 22, {
        radius: 11, fill: '#ff9618', stroke: 'none', gloss: true,
      });
      drawText(ctx, `★ 星穹狂暴 · ${model.combo || 12}连斩 ★`, topBand.cx, fy + 13, fw - 16, 16, {
        font, maxSize: 12, minSize: 9, color: '#ffffff',
      });
    } else if ((model.combo || 0) >= 3) {
      const cy = subY + (model.boss ? 88 : 40 + synOffset);
      const cw = 98;
      drawPill(ctx, barX, cy, cw, 28, {
        radius: 14, fill: '#ff7a18', lipColor: '#b83606', stroke: '#fff2b8', lineWidth: 1.8, gloss: true, shadow: true,
      });
      drawText(ctx, `${model.combo} 连斩!`, barX + cw / 2, cy + 14, cw - 12, 18, {
        font, maxSize: 14, minSize: 10, color: '#ffffff',
      });
    }

    // Pause / Camp button (clean 44x44 touch target + pulsing red-gold badge when a Bounty is claimable!)
    const pSize = 44;
    const pX = barX + barW - pSize;
    const pY = subY - 4;
    drawPill(ctx, pX, pY, pSize, pSize, {
      radius: 22, fill: 'rgba(14, 24, 42, 0.84)', stroke: (model.unclaimedCount || 0) > 0 ? '#ffd166' : 'rgba(255, 255, 255, 0.42)', lineWidth: 1.8, gloss: true, shadow: true,
    });
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pX + 15, pY + 13, 4.5, 18);
    ctx.fillRect(pX + 24.5, pY + 13, 4.5, 18);
    if ((model.unclaimedCount || 0) > 0) {
      ctx.fillStyle = '#ff384c';
      ctx.beginPath();
      ctx.arc(pX + pSize - 3, pY + 4, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff4c8';
      ctx.stroke();
      drawText(ctx, String(model.unclaimedCount), pX + pSize - 3, pY + 4, 16, 12, { font, maxSize: 10, minSize: 8, color: '#ffffff' });
    }
    ctx.restore();
    addHitbox('btn_pause', pX - 6, pY - 6, pSize + 12, pSize + 12);

    // Optional Boss Top Bar (ONLY when Boss is alive! Includes Golden-Amber Toughness Bar)
    if (model.boss) {
      const bossY = subY + 42;
      const bw = Math.min(286, barW);
      const bx = topBand.cx - bw / 2;
      drawPill(ctx, bx, bossY, bw, 28, {
        radius: 14, fill: 'rgba(32, 10, 18, 0.86)', stroke: model.boss.staggered ? '#ffe066' : '#ff5252', lineWidth: 2, shadow: true,
      });
      const br = Math.max(0, Math.min(1, model.boss.hpRatio));
      if (br > 0.01) {
        drawPill(ctx, bx + 3, bossY + 3, Math.max(12, (bw - 6) * br), 22, { radius: 11, fill: model.boss.staggered ? '#ff9618' : '#ff424c', stroke: 'none', gloss: true });
      }
      if (model.boss.shieldRatio > 0.01) {
        drawPill(ctx, bx + 6, bossY + 21, (bw - 12) * Math.min(1, model.boss.shieldRatio), 4, {
          radius: 2, fill: '#38e8ff', stroke: 'none',
        });
      }
      const bossLabel = model.boss.staggered
        ? `${model.boss.name} · 破防易伤 ×1.6!`
        : `${model.boss.name}  ${Math.ceil(model.boss.hp)}/${model.boss.maxHp}`;
      drawText(ctx, bossLabel, topBand.cx, bossY + 13, bw - 20, 18, {
        font, maxSize: 12, minSize: 9, color: model.boss.staggered ? '#fff6c4' : '#ffffff',
      });
      // Golden-Amber Toughness Bar directly underneath Boss HP bar
      const ty = bossY + 31;
      drawPill(ctx, bx + 16, ty, bw - 32, 7, {
        radius: 3.5, fill: 'rgba(14, 20, 34, 0.84)', stroke: 'rgba(255, 209, 102, 0.45)', lineWidth: 1,
      });
      const tr = Math.max(0, Math.min(1, model.boss.toughRatio ?? 1));
      if (tr > 0.01 && !model.boss.staggered) {
        drawPill(ctx, bx + 17, ty + 1, Math.max(4, (bw - 34) * tr), 5, {
          radius: 2.5, fill: '#ffbe2b', stroke: 'none',
        });
      }
    }

    // Subtle Off-Screen Directional Waypoint Chips for 36m Map Toys (Shrine / Supply Pod / Relic Chest)
    if (Array.isArray(model.waypoints) && model.waypoints.length > 0 && !model.overlay) {
      for (const wp of model.waypoints) {
        const wx = Math.max(safe.left + 44, Math.min(safe.right - 44, wp.x * width));
        const wy = Math.max(safe.top + 148, Math.min(safe.bottom - 148, wp.y * height));
        drawPill(ctx, wx - 42, wy - 13, 84, 26, {
          radius: 13, fill: 'rgba(12, 22, 40, 0.84)', stroke: wp.color || '#ffd166', lineWidth: 1.6, shadow: true,
        });
        drawText(ctx, wp.label, wx, wy, 76, 15, {
          font, maxSize: 11, minSize: 8, color: wp.color || '#ffd166',
        });
      }
    }

    // Subtle transient banner (Wave clear / Boss incoming / Multi-kill callout — stays high when no sub-strip, cleanly clears Combo/Fever/Boss strip!)
    if (model.banner && model.banner.alpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, model.banner.alpha);
      const hasSubStrip = !!(model.activeBuff || (model.feverRatio || 0) > 0.01 || (model.combo || 0) >= 3);
      const banY = safe.top + (model.boss
        ? (hasSubStrip ? 158 : 124)
        : ((hasSubStrip ? 110 : 80) + synOffset));
      const banW = Math.min(238, barW);
      drawPill(ctx, topBand.cx - banW / 2, banY, banW, 30, {
        radius: 15, fill: 'rgba(14, 22, 40, 0.84)', stroke: model.banner.color || '#ffd166', lineWidth: 1.8,
      });
      drawText(ctx, model.banner.text, topBand.cx, banY + 15, banW - 18, 20, {
        font, maxSize: 14, minSize: 10, color: model.banner.color || '#ffd166',
      });
      ctx.restore();
    }

    // === Element 3: Bottom-Right 2 Chunky Circular Arcade Buttons (Dash + Ult) ===
    let btnSafeRight = safe.right - 22;
    const btnSafeBottom = safe.bottom - 34;
    const dashR = 34;
    const dashCy = btnSafeBottom - dashR;
    for (const a of regions.avoids || []) {
      if (a.bottom >= dashCy - 60 && a.top <= btnSafeBottom && a.left > width * 0.5) {
        btnSafeRight = Math.min(btnSafeRight, a.left - 10);
      }
    }
    const dashCx = Math.max(width * 0.56, btnSafeRight - dashR);
    drawArcadeCircleBtn('btn_dash', dashCx, dashCy, dashR, {
      icon: 'dash',
      label: '冲刺',
      pressed: model.pressedBtn === 'btn_dash',
      ready: (model.dashCharges || 0) > 0,
      progress: (model.dashCharges || 0) < 2 ? (model.dashProg || 0) : 1,
      badge: model.dashCharges ?? 0,
      topCol: (model.dashCharges || 0) > 0 ? '#18b8ff' : '#2a3a54',
      botCol: (model.dashCharges || 0) > 0 ? '#0d6ad9' : '#1b2638',
      ringCol: '#70f8ff',
    });

    const ultR = 30;
    const ultCx = dashCx - 78;
    const ultCy = dashCy - 24;
    const ultReady = (model.ultCharge || 0) >= 1;
    drawArcadeCircleBtn('btn_ult', ultCx, ultCy, ultR, {
      icon: 'ult',
      label: ultReady ? '必杀!' : `${Math.floor((model.ultCharge || 0) * 100)}%`,
      pressed: model.pressedBtn === 'btn_ult',
      ready: ultReady,
      progress: model.ultCharge || 0,
      badge: ultReady ? '满' : null,
      topCol: ultReady ? '#ffba24' : '#3a2c44',
      botCol: ultReady ? '#f04618' : '#221a2a',
      ringCol: '#ffe878',
    });

    // === Element 4: Floating Translucent Virtual Joystick ===
    if (model.joy && model.joy.active) {
      const bx = model.joy.baseX * width;
      const by = model.joy.baseY * height;
      const kx = model.joy.knobX * width;
      const ky = model.joy.knobY * height;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 36, 60, 0.34)';
      ctx.beginPath();
      ctx.arc(bx, by, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(72, 238, 255, 0.62)';
      ctx.stroke();

      ctx.fillStyle = 'rgba(72, 238, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(kx, ky, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    } else if (model.showJoyHint) {
      const hx = safe.left + 68;
      const hy = safe.bottom - 86;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 24, 42, 0.54)';
      ctx.beginPath();
      ctx.arc(hx, hy, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 238, 255, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(hx, hy, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawText(ctx, '滑动走位', hx, hy, 64, 18, { font, maxSize: 12, minSize: 9, color: '#ffffff' });
      ctx.restore();
    }

    // === Overlays (Level-Up 3-Card Draft / Gambler's Pact / Pause Camp Modal / Victory-Defeat Result) ===
    if (model.overlay === 'levelup') drawLevelUpOverlay(model);
    else if (model.overlay === 'pact') drawPactOverlay(model);
    else if (model.overlay === 'camp') drawCampOverlay(model);
    else if (model.overlay === 'result') drawResultOverlay(model);
  }

  // -------------------- Level-Up 3-Choice Roguelike Draft --------------------
  function drawLevelUpOverlay(model) {
    hitboxes = [];
    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 26, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const safe = regions.safe;
    const band = centeredBand(safe.top + 36, safe.bottom - 24, regions);
    const cardW = Math.min(324, Math.max(240, band.width));
    const cardX = band.cx - cardW / 2;
    const titleY = safe.top + 58;

    drawPill(ctx, band.cx - 122, titleY - 22, 244, 44, {
      radius: 22, fill: 'rgba(255, 174, 43, 0.94)', stroke: '#fff5c4', lineWidth: 2.5, gloss: true, shadow: true,
    });
    drawText(ctx, `升级 LV.${model.level || 2} · 三选一`, band.cx, titleY, 224, 26, {
      font, maxSize: 18, minSize: 13, color: '#141926',
    });

    const choices = model.levelChoices || [];
    const cardH = Math.min(112, Math.max(88, Math.floor((safe.bottom - titleY - 128) / 3 - 10)));
    const gap = 11;
    const startY = titleY + 38;

    for (let i = 0; i < choices.length; i++) {
      const ch = choices[i];
      const cy = startY + i * (cardH + gap);
      const isSuper = ch.nextLv >= ch.maxLv;
      const hasSyn = !!ch.synergyHint;
      drawPill(ctx, cardX, cy, cardW, cardH, {
        radius: 18,
        fill: isSuper || hasSyn ? 'rgba(48, 26, 16, 0.95)' : 'rgba(16, 28, 48, 0.94)',
        stroke: isSuper || hasSyn ? '#ffd166' : ch.color,
        lineWidth: isSuper || hasSyn ? 3 : 2.2,
        gloss: true,
        shadow: true,
      });

      const icx = cardX + 46;
      const icy = cy + cardH / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 16, 30, 0.85)';
      ctx.beginPath();
      ctx.arc(icx, icy, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = ch.color;
      ctx.stroke();
      drawUpgradeIcon(ctx, ch.icon, icx, icy, 19, ch.color);
      ctx.restore();

      const tx = cardX + 88;
      const tw = cardW - 102;
      drawText(ctx, ch.name, tx, cy + 23, tw - 74, 22, {
        font, maxSize: 17, minSize: 12, color: '#ffffff', align: 'left',
      });
      const lvLabel = isSuper ? '★超武进化' : (hasSyn ? '激活羁绊!' : (ch.curLv === 0 ? '新解锁' : `LV.${ch.nextLv}`));
      drawPill(ctx, cardX + cardW - 80, cy + 11, 66, 22, {
        radius: 11, fill: isSuper || hasSyn ? '#ffae2b' : ch.color, stroke: 'none',
      });
      drawText(ctx, lvLabel, cardX + cardW - 47, cy + 22, 60, 15, {
        font, maxSize: 10, minSize: 8, color: '#0c1526',
      });

      for (let s = 0; s < ch.maxLv; s++) {
        ctx.fillStyle = s < ch.nextLv ? '#ffd166' : 'rgba(255,255,255,0.20)';
        ctx.beginPath();
        ctx.arc(tx + 6 + s * 14, cy + 45, 4.0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hasSyn) {
        drawText(ctx, `★可激活：${ch.synergyHint}`, tx + 80, cy + 45, tw - 82, 15, {
          font, maxSize: 11, minSize: 8, color: '#ffe066', align: 'left',
        });
      } else if (ch.synergyPartner) {
        drawText(ctx, `搭档：${ch.synergyPartner}`, tx + 80, cy + 45, tw - 82, 14, {
          font, maxSize: 10, minSize: 8, color: '#8bb4d8', align: 'left',
        });
      }

      drawText(ctx, ch.desc, tx, cy + cardH - 22, tw, 28, {
        font, maxSize: 12, minSize: 9, maxLines: 2, color: '#cde0f5', align: 'left',
      });

      addHitbox(`pick_card_${i}`, cardX, cy, cardW, cardH, i);
    }

    // Free Refresh button below the 3 cards (2 free rerolls per run!)
    const rerolls = model.rerollsLeft ?? 0;
    const rrY = startY + choices.length * (cardH + gap) + 6;
    const rrW = 166;
    drawPill(ctx, band.cx - rrW / 2, rrY, rrW, 40, {
      radius: 20,
      fill: rerolls > 0 ? '#18b8ff' : 'rgba(255,255,255,0.12)',
      lipColor: rerolls > 0 ? '#0d6ad9' : null,
      stroke: rerolls > 0 ? '#d8fbff' : 'rgba(255,255,255,0.2)',
      gloss: rerolls > 0,
      shadow: rerolls > 0,
    });
    drawText(ctx, rerolls > 0 ? `免费刷新 (${rerolls})` : '刷新次数已用完', band.cx, rrY + 20, rrW - 18, 18, {
      font, maxSize: 14, minSize: 10, color: rerolls > 0 ? '#ffffff' : '#7a8ea8',
    });
    if (rerolls > 0) addHitbox('levelup_reroll', band.cx - rrW / 2, rrY, rrW, 40);
  }

  // -------------------- Wave 1->2 Risk-Reward Gambler's Pact Overlay --------------------
  function drawPactOverlay(model) {
    hitboxes = [];
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 26, 0.78)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const safe = regions.safe;
    const band = centeredBand(safe.top + 40, safe.bottom - 30, regions);
    const cardW = Math.min(324, Math.max(244, band.width));
    const cardX = band.cx - cardW / 2;
    const titleY = safe.top + 72;

    drawPill(ctx, band.cx - 126, titleY - 22, 252, 44, {
      radius: 22, fill: '#b832ff', lipColor: '#6d16a6', stroke: '#f0ccff', lineWidth: 2.4, gloss: true, shadow: true,
    });
    drawText(ctx, '★ 赌徒契约 · 风险抉择 ★', band.cx, titleY, 232, 26, {
      font, maxSize: 17, minSize: 12, color: '#ffffff',
    });

    const opts = [
      {
        id: 'pact_a', title: '血祭进化', tag: '高风险',
        desc: '献祭 30% 当前生命（至少保留15血）',
        reward: '立即随机 2 项武器 +1 级!',
        fill: 'rgba(54, 16, 28, 0.95)', stroke: '#ff5268', tagBg: '#ff5268',
      },
      {
        id: 'pact_b', title: '狂潮豪赌', tag: '暴富流',
        desc: '立刻空降 6 名额外追兵',
        reward: '掉落黄金宝箱 + 本局金币 +30%!',
        fill: 'rgba(46, 30, 12, 0.95)', stroke: '#ffd166', tagBg: '#ffae2b',
      },
    ];
    const cardH = 112;
    const startY = titleY + 42;
    for (let i = 0; i < opts.length; i++) {
      const o = opts[i];
      const cy = startY + i * (cardH + 14);
      drawPill(ctx, cardX, cy, cardW, cardH, {
        radius: 18, fill: o.fill, stroke: o.stroke, lineWidth: 2.6, gloss: true, shadow: true,
      });
      drawText(ctx, o.title, cardX + 20, cy + 28, cardW - 110, 24, {
        font, maxSize: 19, minSize: 13, color: '#ffffff', align: 'left',
      });
      drawPill(ctx, cardX + cardW - 82, cy + 16, 66, 24, { radius: 12, fill: o.tagBg, stroke: 'none' });
      drawText(ctx, o.tag, cardX + cardW - 49, cy + 28, 60, 15, { font, maxSize: 11, minSize: 8, color: '#0c1526' });
      drawText(ctx, o.desc, cardX + 20, cy + 60, cardW - 36, 18, {
        font, maxSize: 12, minSize: 9, color: '#d8e4f2', align: 'left',
      });
      drawText(ctx, `收益：${o.reward}`, cardX + 20, cy + 88, cardW - 36, 20, {
        font, maxSize: 13, minSize: 10, color: '#ffe066', align: 'left',
      });
      addHitbox(o.id, cardX, cy, cardW, cardH);
    }

    const skipY = startY + 2 * (cardH + 14) + 8;
    const skipW = 200;
    drawPill(ctx, band.cx - skipW / 2, skipY, skipW, 44, {
      radius: 22, fill: 'rgba(24, 42, 68, 0.90)', stroke: '#42f59b', lineWidth: 1.8, gloss: true,
    });
    drawText(ctx, '稳健前行 · 恢复 +20 生命', band.cx, skipY + 22, skipW - 18, 18, {
      font, maxSize: 13, minSize: 10, color: '#96ffc0',
    });
    addHitbox('pact_skip', band.cx - skipW / 2, skipY, skipW, 44);
  }

  // -------------------- Pause / Camp Modal (3 Tabs: 9 Stages + Endless / 4 Skins + 6 Meta / 8 Bounties!) --------------------
  function drawCampOverlay(model) {
    hitboxes = [];
    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 26, 0.78)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const safe = regions.safe;
    const band = centeredBand(safe.top + 14, safe.bottom - 14, regions);
    const mw = Math.min(346, Math.max(264, band.width));
    const mh = Math.min(556, Math.max(430, safe.bottom - safe.top - 24));
    const mx = band.cx - mw / 2;
    const my = safe.top + Math.max(10, (safe.bottom - safe.top - mh) * 0.5);

    drawPill(ctx, mx, my, mw, mh, {
      radius: 22, fill: 'rgba(14, 24, 42, 0.96)', stroke: 'rgba(72, 232, 255, 0.65)', lineWidth: 2.2, shadow: true,
    });

    // Header + Mute Toggle + Coins + Close
    drawText(ctx, '战备营地', mx + 52, my + 26, 94, 22, { font, maxSize: 18, minSize: 13, color: '#ffffff' });
    drawPill(ctx, mx + 104, my + 12, 54, 28, {
      radius: 14, fill: model.muted ? 'rgba(255,90,90,0.20)' : 'rgba(66,245,141,0.18)', stroke: model.muted ? '#ff7878' : '#42f58d', lineWidth: 1.4,
    });
    drawText(ctx, model.muted ? '静音' : '音效', mx + 131, my + 26, 46, 15, { font, maxSize: 11, minSize: 9, color: model.muted ? '#ff9c9c' : '#96ffc0' });
    addHitbox('camp_mute', mx + 100, my + 8, 62, 36);

    drawPill(ctx, mx + mw - 144, my + 12, 90, 28, {
      radius: 14, fill: 'rgba(255, 209, 102, 0.16)', stroke: '#ffd166', lineWidth: 1.4,
    });
    drawText(ctx, `金币 ${model.coins || 0}`, mx + mw - 99, my + 26, 80, 16, { font, maxSize: 12, minSize: 9, color: '#ffd166' });

    drawPill(ctx, mx + mw - 44, my + 10, 32, 32, { radius: 16, fill: 'rgba(255,255,255,0.14)', stroke: 'rgba(255,255,255,0.4)' });
    drawText(ctx, '×', mx + mw - 28, my + 26, 22, 22, { font, maxSize: 20, minSize: 14, color: '#ffffff' });
    addHitbox('camp_resume', mx + mw - 48, my + 6, 40, 40);

    // 4 Crisp Tabs: 出征 / 强化 / 悬赏 / 图鉴
    const tabY = my + 50;
    const tabGap = 6;
    const tabW = (mw - 24 - tabGap * 3) / 4;
    const activeTab = model.campTab || 'stages';
    const tabs = [
      { id: 'stages', label: '出征' },
      { id: 'upgrades', label: '强化' },
      { id: 'bounties', label: (model.unclaimedCount || 0) > 0 ? `悬赏(${model.unclaimedCount})` : '悬赏' },
      { id: 'codex', label: '图鉴' },
    ];
    tabs.forEach((tb, idx) => {
      const tx = mx + 12 + idx * (tabW + tabGap);
      const on = activeTab === tb.id;
      const hasDot = tb.id === 'bounties' && (model.unclaimedCount || 0) > 0;
      drawPill(ctx, tx, tabY, tabW, 32, {
        radius: 16,
        fill: on ? '#22c8ff' : (hasDot ? 'rgba(255, 174, 43, 0.22)' : 'rgba(255,255,255,0.08)'),
        stroke: on ? '#ffffff' : (hasDot ? '#ffd166' : 'rgba(255,255,255,0.2)'),
        gloss: on,
      });
      drawText(ctx, tb.label, tx + tabW / 2, tabY + 16, tabW - 8, 16, {
        font, maxSize: 12, minSize: 8, color: on ? '#0b1424' : (hasDot ? '#ffe066' : '#b8cbe0'),
      });
      addHitbox(`camp_tab_${tb.id}`, tx, tabY, tabW, 32);
    });

    const contentTop = tabY + 42;
    const bottomAreaH = 66;
    const contentH = mh - (contentTop - my) - bottomAreaH;

    if (activeTab === 'stages') {
      // 9 Main Stages in clean 3x3 grid!
      const cols = 3;
      const gx = 7;
      const gy = 7;
      const cw = (mw - 24 - gx * 2) / cols;
      const ch = Math.min(68, Math.floor((contentH - 96 - gy * 2) / 3));
      const bestStage = model.bestStage || 1;
      const ranks = model.stageRanks || {};
      for (let i = 0; i < STAGES.length; i++) {
        const st = STAGES[i];
        const col = i % 3;
        const row = Math.floor(i / 3);
        const sx = mx + 12 + col * (cw + gx);
        const sy = contentTop + row * (ch + gy);
        const unlocked = st.num <= bestStage;
        const active = !model.isEndless && !model.isDaily && model.stageNum === st.num;
        const w = WORLDS[st.worldId] || WORLDS[0];
        const rank = ranks[st.num];
        const bt = model.bestTimes?.[st.num];
        drawPill(ctx, sx, sy, cw, ch, {
          radius: 13,
          fill: active ? 'rgba(34, 200, 255, 0.24)' : (unlocked ? 'rgba(255,255,255,0.08)' : 'rgba(10,14,24,0.65)'),
          stroke: active ? '#38f0ff' : (unlocked ? w.accent : 'rgba(255,255,255,0.14)'),
          lineWidth: active ? 2.2 : 1.4,
        });
        drawText(ctx, st.name, sx + cw / 2, sy + ch * 0.34, cw - 8, 17, {
          font, maxSize: 12, minSize: 8, color: unlocked ? '#ffffff' : '#6c7c94',
        });
        const subTxt = active ? '作战中' : (rank ? (bt ? `${rank} · ${Math.round(bt)}s` : `评级 ${rank}`) : (unlocked ? `+${st.rewardCoins}金` : '未解锁'));
        drawText(ctx, subTxt, sx + cw / 2, sy + ch * 0.72, cw - 8, 14, {
          font, maxSize: 10, minSize: 8, color: active ? '#42f59b' : (rank ? '#ffe066' : (unlocked ? '#ffd166' : '#586880')),
        });
        if (unlocked) addHitbox(`camp_stage_${st.num}`, sx, sy, cw, ch, st.num);
      }

      // Side-by-side: Endless Survival + Daily Mutator Challenge!
      const ey = contentTop + 3 * (ch + gy) + 4;
      const eh = 56;
      const halfCardW = (mw - 24 - 8) / 2;
      drawPill(ctx, mx + 12, ey, halfCardW, eh, {
        radius: 14,
        fill: model.isEndless ? 'rgba(255, 168, 36, 0.30)' : 'rgba(255, 140, 32, 0.14)',
        stroke: '#ffae2b', lineWidth: 1.8, gloss: true,
      });
      drawText(ctx, '无尽狂潮', mx + 12 + halfCardW / 2, ey + 18, halfCardW - 10, 17, {
        font, maxSize: 13, minSize: 9, color: '#ffe598',
      });
      drawText(ctx, `最高第 ${model.bestEndless || 0} 层`, mx + 12 + halfCardW / 2, ey + 39, halfCardW - 10, 14, {
        font, maxSize: 10, minSize: 8, color: '#ffffff',
      });
      addHitbox('camp_endless', mx + 12, ey, halfCardW, eh);

      const dm = model.dailyMutator;
      const dx = mx + 20 + halfCardW;
      drawPill(ctx, dx, ey, halfCardW, eh, {
        radius: 14,
        fill: model.isDaily ? 'rgba(184, 50, 255, 0.32)' : 'rgba(184, 50, 255, 0.16)',
        stroke: dm?.color || '#d699ff', lineWidth: 1.8, gloss: true,
      });
      drawText(ctx, `每日·${dm ? dm.name : '词缀挑战'}`, dx + halfCardW / 2, ey + 18, halfCardW - 10, 17, {
        font, maxSize: 12, minSize: 8, color: dm?.color || '#f0ccff',
      });
      drawText(ctx, model.dailyClearedToday ? '今日已通 · 可复战' : `首通 +${dm ? dm.reward : 260}金`, dx + halfCardW / 2, ey + 39, halfCardW - 10, 14, {
        font, maxSize: 10, minSize: 8, color: model.dailyClearedToday ? '#42f59b' : '#ffd166',
      });
      addHitbox('camp_daily', dx, ey, halfCardW, eh);

      // Compact Personal Records strip underneath
      const recY = ey + eh + 6;
      const recH = Math.max(22, Math.min(28, my + mh - bottomAreaH - recY - 4));
      drawPill(ctx, mx + 12, recY, mw - 24, recH, {
        radius: 11, fill: 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.14)', lineWidth: 1,
      });
      drawText(ctx, `战绩 最高分 ${model.bestScore || 0} · 无伤 ${model.noHitClears || 0} · 极速 ${model.speedClears || 0}`, mx + mw / 2, recY + recH / 2, mw - 34, 15, {
        font, maxSize: 10, minSize: 8, color: '#cde0f5',
      });
    } else if (activeTab === 'upgrades') {
      // 4 Mecha Skins row on top (with unique passives!)
      const sw = (mw - 24 - 18) / 4;
      const sh = 74;
      for (let i = 0; i < MECH_SKINS.length; i++) {
        const sk = MECH_SKINS[i];
        const sx = mx + 12 + i * (sw + 6);
        const owned = (model.ownedSkins || []).includes(sk.id);
        const eq = model.equippedSkin === sk.id;
        drawPill(ctx, sx, contentTop, sw, sh, {
          radius: 12,
          fill: eq ? 'rgba(34, 217, 255, 0.22)' : 'rgba(255,255,255,0.07)',
          stroke: eq ? '#38f0ff' : sk.accent,
          lineWidth: eq ? 2.2 : 1.3,
        });
        drawText(ctx, sk.name, sx + sw / 2, contentTop + 15, sw - 6, 15, { font, maxSize: 11, minSize: 8, color: '#ffffff' });
        drawText(ctx, sk.desc, sx + sw / 2, contentTop + 37, sw - 6, 22, { font, maxSize: 9, minSize: 7, maxLines: 2, color: '#b8d0e8' });
        const btnTxt = eq ? '已出战' : (owned ? '换装' : `${sk.cost}金`);
        drawText(ctx, btnTxt, sx + sw / 2, contentTop + 61, sw - 6, 14, {
          font, maxSize: 10, minSize: 8, color: eq ? '#42f59b' : '#ffd166',
        });
        addHitbox(`camp_skin_${sk.id}`, sx, contentTop, sw, sh, sk.id);
      }

      // 6 Permanent Meta Upgrade Rows
      const listTop = contentTop + sh + 8;
      const rowH = Math.min(42, Math.floor((contentH - sh - 24) / 6));
      for (let i = 0; i < META_UPGRADES.length; i++) {
        const m = META_UPGRADES[i];
        const lv = model.meta?.[m.id] || 0;
        const cost = getMetaCost(m.id, lv);
        const ry = listTop + i * (rowH + 3.5);
        drawPill(ctx, mx + 12, ry, mw - 24, rowH, {
          radius: 11, fill: 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.14)', lineWidth: 1.2,
        });
        drawText(ctx, `${m.name} LV.${lv}/${m.max}`, mx + 22, ry + rowH * 0.34, 140, 15, {
          font, maxSize: 12, minSize: 9, color: '#ffffff', align: 'left',
        });
        drawText(ctx, m.perLv, mx + 22, ry + rowH * 0.72, 140, 13, {
          font, maxSize: 10, minSize: 8, color: m.color, align: 'left',
        });
        const canBuy = cost > 0 && (model.coins || 0) >= cost;
        const bw = 74;
        const bx = mx + mw - 20 - bw;
        drawPill(ctx, bx, ry + 5, bw, rowH - 10, {
          radius: 9,
          fill: cost === 0 ? 'rgba(66, 245, 141, 0.2)' : (canBuy ? '#ffae2b' : 'rgba(255,255,255,0.12)'),
          stroke: 'none',
        });
        drawText(ctx, cost === 0 ? '满级' : `${cost} 金`, bx + bw / 2, ry + rowH / 2, bw - 8, 15, {
          font, maxSize: 11, minSize: 9, color: cost === 0 ? '#42f59b' : (canBuy ? '#121a28' : '#7d8fa8'),
        });
        if (cost > 0) addHitbox(`camp_meta_${m.id}`, bx - 4, ry, bw + 8, rowH, m.id);
      }
    } else if (activeTab === 'bounties') {
      // Tab 3: Achievement Bounties (top 6 sorted: claimable first -> in-progress -> claimed!)
      const list = (model.bountyList || []).slice(0, 6);
      const rowH = Math.min(54, Math.floor((contentH - 16) / 6));
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const ry = contentTop + i * (rowH + 4);
        drawPill(ctx, mx + 12, ry, mw - 24, rowH, {
          radius: 12,
          fill: b.ready ? 'rgba(255, 174, 43, 0.18)' : 'rgba(255,255,255,0.06)',
          stroke: b.ready ? '#ffd166' : 'rgba(255,255,255,0.14)',
          lineWidth: b.ready ? 1.8 : 1.1,
        });
        drawText(ctx, `${b.name} (${b.cur}/${b.target})`, mx + 22, ry + rowH * 0.34, mw - 120, 16, {
          font, maxSize: 12, minSize: 9, color: b.claimed ? '#7c8fa6' : '#ffffff', align: 'left',
        });
        drawText(ctx, b.desc, mx + 22, ry + rowH * 0.72, mw - 120, 14, {
          font, maxSize: 10, minSize: 8, color: '#a8c2dc', align: 'left',
        });
        const bw = 76;
        const bx = mx + mw - 20 - bw;
        drawPill(ctx, bx, ry + 8, bw, rowH - 16, {
          radius: 10,
          fill: b.ready ? '#28df7c' : (b.claimed ? 'rgba(255,255,255,0.08)' : 'rgba(255, 209, 102, 0.14)'),
          stroke: 'none',
        });
        drawText(ctx, b.claimed ? '已领取' : (b.ready ? `领+${b.reward}` : `+${b.reward}金`), bx + bw / 2, ry + rowH / 2, bw - 6, 15, {
          font, maxSize: 11, minSize: 8, color: b.ready ? '#082014' : (b.claimed ? '#6c7c94' : '#ffd166'),
        });
        if (b.ready) addHitbox(`camp_claim_${b.id}`, bx - 6, ry, bw + 10, rowH, b.id);
      }
    } else {
      // Tab 4: Codex (4 Synergy Recipes + 3 World Boss Skills & Stagger Guide!)
      drawText(ctx, '★ 4 大双武器羁绊 + 满级超武配方', mx + 18, contentTop + 10, mw - 36, 16, {
        font, maxSize: 12, minSize: 9, color: '#ffe066', align: 'left',
      });
      const synRowH = 44;
      for (let i = 0; i < SYNERGIES.length; i++) {
        const s = SYNERGIES[i];
        const u1 = UPGRADES.find((u) => u.id === s.pair[0]);
        const u2 = UPGRADES.find((u) => u.id === s.pair[1]);
        const ry = contentTop + 22 + i * (synRowH + 5);
        drawPill(ctx, mx + 12, ry, mw - 24, synRowH, {
          radius: 11, fill: 'rgba(255,255,255,0.06)', stroke: s.color || '#ffd166', lineWidth: 1.3,
        });
        drawText(ctx, `${s.name} = ${u1?.name || s.pair[0]} + ${u2?.name || s.pair[1]}`, mx + 22, ry + 14, mw - 44, 15, {
          font, maxSize: 11, minSize: 8, color: s.color || '#ffe066', align: 'left',
        });
        drawText(ctx, s.desc || '羁绊激活且武器LV.5解锁超武进化', mx + 22, ry + 32, mw - 44, 14, {
          font, maxSize: 10, minSize: 8, color: '#cde0f5', align: 'left',
        });
      }

      const bossTop = contentTop + 22 + SYNERGIES.length * (synRowH + 5) + 6;
      drawText(ctx, '★ 3 大世界 BOSS 专属技与破防技巧', mx + 18, bossTop + 8, mw - 36, 15, {
        font, maxSize: 12, minSize: 9, color: '#ff8866', align: 'left',
      });
      const bossTips = [
        { name: '熔核巨角霸王', skill: '烈焰激光横扫 · 侧向冲刺可躲', color: '#22d9ff' },
        { name: '赤炎炼狱魔像', skill: '岩浆柱墙喷发 · 远离红圈横排', color: '#ff7a2b' },
        { name: '冰冠星穹泰坦', skill: '冰霜暴风雪 · 弹射/爆桶/斩弹快速破韧', color: '#42f5ff' },
      ];
      const bRowH = Math.min(38, Math.max(30, Math.floor((my + mh - bottomAreaH - bossTop - 26) / 3)));
      for (let i = 0; i < bossTips.length; i++) {
        const bt = bossTips[i];
        const ry = bossTop + 20 + i * (bRowH + 4);
        drawPill(ctx, mx + 12, ry, mw - 24, bRowH, {
          radius: 10, fill: 'rgba(255,255,255,0.05)', stroke: 'rgba(255,255,255,0.14)', lineWidth: 1.1,
        });
        drawText(ctx, `${bt.name}：${bt.skill}`, mx + 20, ry + bRowH / 2, mw - 40, 15, {
          font, maxSize: 10, minSize: 8, color: bt.color, align: 'left',
        });
      }
    }

    // Bottom Action Buttons: Continue + Restart
    const by = my + mh - 56;
    const halfW = (mw - 34) / 2;
    drawPill(ctx, mx + 12, by, halfW, 44, {
      radius: 22, fill: 'rgba(255,255,255,0.12)', stroke: 'rgba(255,255,255,0.35)',
    });
    drawText(ctx, '重开本关', mx + 12 + halfW / 2, by + 22, halfW - 14, 20, { font, maxSize: 15, minSize: 11, color: '#ffffff' });
    addHitbox('camp_restart', mx + 12, by, halfW, 44);

    drawPill(ctx, mx + 22 + halfW, by, halfW, 44, {
      radius: 22, fill: '#28df7c', lipColor: '#0e8f4e', stroke: '#d8ffe8', lineWidth: 2, gloss: true, shadow: true,
    });
    drawText(ctx, model.runEnded ? '返回结算' : '继续割草', mx + 22 + halfW + halfW / 2, by + 22, halfW - 14, 20, { font, maxSize: 15, minSize: 11, color: '#082014' });
    addHitbox('camp_resume', mx + 22 + halfW, by, halfW, 44);
  }

  // -------------------- Victory / Defeat Result Card --------------------
  function drawResultOverlay(model) {
    hitboxes = [];
    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 26, 0.78)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const safe = regions.safe;
    const band = centeredBand(safe.top + 80, safe.bottom - 80, regions);
    const cw = Math.min(312, Math.max(240, band.width));
    const ch = 296;
    const cx = band.cx - cw / 2;
    const cy = Math.max(safe.top + 48, (safe.top + safe.bottom - ch) * 0.5);
    const win = !!model.resultWin;

    drawPill(ctx, cx, cy, cw, ch, {
      radius: 24,
      fill: 'rgba(14, 24, 42, 0.96)',
      stroke: win ? '#ffd166' : '#ff5e6c',
      lineWidth: 2.8,
      shadow: true,
    });
    drawText(ctx, win ? `全图清场 · 评级 ${model.resultRank || 'S'}!` : '机甲过载 · 战败撤退', band.cx, cy + 42, cw - 28, 30, {
      font, maxSize: 21, minSize: 14, color: win ? '#ffe066' : '#ff6b78',
    });
    const tags = [];
    if (model.dailyFirstClearBonus) tags.push('每日首通 +260金!');
    if (model.resultNoHit) tags.push('无伤通关');
    if (model.resultSpeedClear) tags.push('极速通关');
    if (model.resultNewRecord) tags.push('新纪录!');
    const subLine = tags.length > 0
      ? `${model.stageName || ''} · ${tags.join(' / ')}`
      : `${model.stageName || ''} · 激活 ${model.synergyCount || 0} 羁绊`;
    drawText(ctx, subLine, band.cx, cy + 72, cw - 28, 18, {
      font, maxSize: 13, minSize: 9, color: tags.length > 0 ? '#42f59b' : '#9ed8ff',
    });

    const evoTxt = (model.evolvedCount || 0) > 0 ? ` · 超武 ${model.evolvedCount}` : '';
    const stats = [
      `击杀怪潮：${model.kills || 0} · 耗时 ${model.resultTime || 0}s`,
      `局内进化：LV.${model.level || 1} · 羁绊 ${model.synergyCount || 0}${evoTxt}`,
      `收获金币：+${model.runCoins || 0}`,
    ];
    stats.forEach((line, i) => {
      drawPill(ctx, cx + 22, cy + 98 + i * 36, cw - 44, 28, {
        radius: 14, fill: 'rgba(255,255,255,0.08)', stroke: 'none',
      });
      drawText(ctx, line, band.cx, cy + 112 + i * 36, cw - 60, 18, {
        font, maxSize: 14, minSize: 10, color: i === 2 ? '#ffd166' : '#ffffff',
      });
    });

    const by = cy + ch - 62;
    const halfW = (cw - 36) / 2;
    drawPill(ctx, cx + 14, by, halfW, 46, {
      radius: 23, fill: 'rgba(255,255,255,0.14)', stroke: 'rgba(255,255,255,0.4)',
    });
    drawText(ctx, '战备强化', cx + 14 + halfW / 2, by + 23, halfW - 10, 20, { font, maxSize: 14, minSize: 10, color: '#ffffff' });
    addHitbox('result_camp', cx + 14, by, halfW, 46);

    drawPill(ctx, cx + 22 + halfW, by, halfW, 46, {
      radius: 23, fill: '#ff8a14', lipColor: '#c93c08', stroke: '#fff3c4', lineWidth: 2, gloss: true, shadow: true,
    });
    const nextLbl = model.isDaily
      ? '再战今日'
      : (win ? (model.isEndless ? '冲下一层' : (model.stageNum < STAGES.length ? '下一关' : '无尽狂潮')) : '再来一局');
    drawText(ctx, nextLbl, cx + 22 + halfW + halfW / 2, by + 23, halfW - 10, 20, { font, maxSize: 15, minSize: 11, color: '#ffffff' });
    addHitbox('result_next', cx + 22 + halfW, by, halfW, 46);
  }

  function drawHud(model) {
    if (!regions) layout(null, activeScene);
    const sx = hudCanvas.width / width;
    const sy = hudCanvas.height / height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    hitboxes = [];

    if (!model) { hudTex.needsUpdate = true; return; }
    if (model.mode === 'loading') {
      const band = centeredBand(height * 0.42, height * 0.58, regions);
      const w = Math.min(260, Math.max(190, band.width));
      drawPill(ctx, band.cx - w / 2, height * 0.46, w, 74, {
        radius: 20, fill: 'rgba(13, 24, 44, 0.88)', stroke: '#38e8ff', gloss: true,
      });
      drawText(ctx, model.title || '3D星穹机甲', band.cx, height * 0.46 + 26, w - 24, 22, { font, maxSize: 17, minSize: 12 });
      drawText(ctx, model.caption || '正在进入浮岛战场...', band.cx, height * 0.46 + 52, w - 24, 16, {
        font, maxSize: 12, minSize: 9, color: '#5ce8ff',
      });
    } else if (model.mode === 'feed' || model.mode === 'detail') {
      // v14.2 unified silky optical radial vignette + smooth combat edge tint (drawn BEFORE any rgba fill -> zero blocky strokeRect frames, zero Canvas2D warnings!)
      ctx.save();
      const rIn = Math.min(width, height) * 0.36;
      const rOut = Math.hypot(width, height) * 0.58;
      const vg = ctx.createRadialGradient(width * 0.5, height * 0.48, rIn, width * 0.5, height * 0.5, rOut);
      const hpRatio = model.hpRatio ?? (model.heroBar ? model.heroBar.hpRatio : 1);
      if ((model.hitFlash || 0) > 0.01) {
        const a = Math.min(0.58, model.hitFlash * 0.62);
        vg.addColorStop(0, 'rgba(220, 24, 48, 0)');
        vg.addColorStop(0.62, `rgba(210, 20, 44, ${(a * 0.24).toFixed(2)})`);
        vg.addColorStop(1, `rgba(235, 24, 52, ${a.toFixed(2)})`);
      } else if (model.mode === 'detail' && !model.overlay && !model.runEnded && hpRatio > 0 && hpRatio < 0.30) {
        const pulse = 0.28 + 0.18 * Math.sin(performance.now() * 0.0075);
        vg.addColorStop(0, 'rgba(180, 14, 34, 0)');
        vg.addColorStop(0.64, `rgba(180, 14, 34, ${(pulse * 0.22).toFixed(2)})`);
        vg.addColorStop(1, `rgba(215, 20, 44, ${pulse.toFixed(2)})`);
      } else if (model.timeFreezeActive) {
        vg.addColorStop(0, 'rgba(32, 180, 235, 0)');
        vg.addColorStop(0.68, 'rgba(32, 180, 235, 0.07)');
        vg.addColorStop(1, 'rgba(42, 215, 255, 0.34)');
      } else if (model.giantActive || (model.mode === 'detail' && ((model.feverRatio || 0) > 0.01 || (model.levelFlash || 0) > 0.01))) {
        vg.addColorStop(0, 'rgba(255, 196, 48, 0)');
        vg.addColorStop(0.70, 'rgba(12, 16, 28, 0.05)');
        vg.addColorStop(1, 'rgba(255, 178, 36, 0.30)');
      } else {
        vg.addColorStop(0, 'rgba(8, 12, 22, 0)');
        vg.addColorStop(0.68, 'rgba(8, 12, 22, 0.04)');
        vg.addColorStop(1, model.mode === 'feed' ? 'rgba(6, 10, 18, 0.26)' : 'rgba(6, 10, 18, 0.30)');
      }
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      if (model.mode === 'feed') drawFeedHud(model);
      else drawDetailHud(model);
    }
    hudTex.needsUpdate = true;
  }

  function updateHud(model, options = {}) {
    pendingModel = model;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 95;
    if (options.immediate || now - lastDrawAt >= minInterval) {
      if (hudTimer !== null) { clearTimeout(hudTimer); hudTimer = null; }
      lastDrawAt = now;
      drawHud(pendingModel);
      return;
    }
    if (hudTimer === null) {
      hudTimer = setTimeout(() => {
        hudTimer = null;
        lastDrawAt = performance.now();
        drawHud(pendingModel);
      }, minInterval - (now - lastDrawAt));
    }
  }

  function render() {
    if (contextLost) return;
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(overlay, overlayCam);
  }

  function dispose() {
    if (hudTimer !== null) { clearTimeout(hudTimer); hudTimer = null; }
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    skyGeo.dispose(); skyMat.dispose(); skyTex.dispose();
    overlayGeo.dispose(); overlayMat.dispose(); hudTex.dispose();
    renderer.dispose();
  }

  return {
    scene,
    camera,
    setWorldTheme,
    updateShadowTarget,
    layout,
    setFont,
    updateHud,
    render,
    pointerToUV,
    uvToCss,
    hitTest,
    isInteractiveUV,
    getRegions: () => regions,
    getSize: () => ({ width, height, dpr }),
    dispose,
  };
}
