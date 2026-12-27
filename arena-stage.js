// 阳光浮岛立体 3D 舞台引擎 v5（Three.js r160 + PCFShadowMap + 全套手绘羽化 VFX 贴图体系：古神殿法阵/动漫冲击波/刀光弧/星芒枪口焰/熔岩裂纹焦坑/漫画云团爆烟/拉丝火花/羽化光柱/流光冲刺拖尾/统一雕花砂岩建筑）
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry,
  CylinderGeometry, DoubleSide, Fog, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NormalBlending, OctahedronGeometry, PlaneGeometry, PointLight, Points, PointsMaterial, RepeatWrapping,
  SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3,
} from 'three';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { MECH_SKINS, WORLDS } from './game-data.js';

export const ARENA_HALF = 18.0;
export const JUMP_PADS = [
  { x: -10.2, z: -10.2 },
  { x:  10.2, z: -10.2 },
  { x: -10.2, z:  10.2 },
  { x:  10.2, z:  10.2 },
];
export const COVER_WALLS = [
  { x: -6.2, z: -6.2, hw: 1.26, hd: 0.72 },
  { x:  6.2, z: -6.2, hw: 1.26, hd: 0.72 },
  { x: -6.2, z:  6.2, hw: 1.26, hd: 0.72 },
  { x:  6.2, z:  6.2, hw: 1.26, hd: 0.72 },
  { x: -12.2, z: 0.0, hw: 1.26, hd: 0.72 },
  { x:  12.2, z: 0.0, hw: 1.26, hd: 0.72 },
];

const _tmpV = new Vector3();

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function applyFresnelRim(mat, rimHex = 0x5ce8ff, power = 2.8, strength = 0.62) {
  if (!mat || !mat.isMeshStandardMaterial) return;
  const uRimCol = { value: new Color(rimHex) };
  const uRimPow = { value: power };
  const uRimStr = { value: strength };
  mat.userData.rimUniforms = { uRimCol, uRimPow, uRimStr };
  mat.customProgramCacheKey = () => 'v13-stylized-cel-pbr';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimCol = uRimCol;
    shader.uniforms.uRimPow = uRimPow;
    shader.uniforms.uRimStr = uRimStr;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRimCol;\nuniform float uRimPow;\nuniform float uRimStr;',
      )
      .replace(
        '#include <dithering_fragment>',
        'vec3 vStylN = normalize(vNormal);\n'
        + 'vec3 vStylV = normalize(vViewPosition);\n'
        + 'float vRimDot = 1.0 - clamp(abs(dot(vStylN, vStylV)), 0.0, 1.0);\n'
        + 'float vLitSide = smoothstep(-0.15, 0.65, dot(vStylN, normalize(vec3(0.45, 0.72, 0.52))));\n'
        + 'float vStylLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));\n'
        + 'float vShadowLift = 1.0 - smoothstep(0.08, 0.42, vStylLuma);\n'
        + 'gl_FragColor.rgb += vec3(0.045, 0.075, 0.145) * vShadowLift * 0.52;\n'
        + 'float vEdgeDark = smoothstep(0.58, 0.92, vRimDot) * (1.0 - vLitSide * 0.68);\n'
        + 'gl_FragColor.rgb *= (1.0 - vEdgeDark * 0.34);\n'
        + 'gl_FragColor.rgb += uRimCol * pow(vRimDot, uRimPow) * uRimStr * (0.24 + 0.76 * vLitSide);\n'
        + '#include <dithering_fragment>',
      );
  };
  mat.needsUpdate = true;
}

function cloneWithUniqueMaterials(source, castShadow = true, receiveShadow = false, rimOpts = null) {
  const root = source.clone(true);
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;
    const hasVCol = !!obj.geometry?.attributes?.color;
    if (obj.material) {
      obj.material = Array.isArray(obj.material)
        ? obj.material.map((m) => m.clone())
        : obj.material.clone();
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of matList) {
        if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.58;
        if (hasVCol && m.vertexColors !== undefined) m.vertexColors = true;
        if (rimOpts && m.isMeshStandardMaterial && !(m.emissiveIntensity > 1.2)) {
          applyFresnelRim(m, rimOpts.color, rimOpts.power ?? 2.6, rimOpts.strength ?? 0.58);
        }
      }
      obj.userData.baseEmissive = obj.material.emissive ? obj.material.emissive.clone() : null;
      obj.userData.baseEmissiveInt = obj.material.emissiveIntensity ?? 0;
      obj.userData.baseColor = obj.material.color ? obj.material.color.clone() : null;
    }
  });
  return root;
}

export function resolveArenaPos(x, z, radius = 0.58) {
  const lim = ARENA_HALF - radius;
  let nx = Math.max(-lim, Math.min(lim, x));
  let nz = Math.max(-lim, Math.min(lim, z));
  for (const w of COVER_WALLS) {
    const dx = nx - w.x;
    const dz = nz - w.z;
    const ox = (w.hw + radius) - Math.abs(dx);
    const oz = (w.hd + radius) - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) nx += dx >= 0 ? ox : -ox;
      else nz += dz >= 0 ? oz : -oz;
    }
  }
  nx = Math.max(-lim, Math.min(lim, nx));
  nz = Math.max(-lim, Math.min(lim, nz));
  return { x: nx, z: nz };
}

export function createArenaStage(view) {
  const { scene, camera } = view;
  const loader = new GLTFLoader();
  const texLoader = new TextureLoader();
  const modelCache = new Map();
  const loadingMap = new Map();

  const worldRoot = new Group();
  const islandGroup = new Group();
  const propsGroup = new Group();
  const barrelGroup = new Group();
  const entityGroup = new Group();
  const weaponFxGroup = new Group();
  const vfxGroup = new Group();
  const xpGroup = new Group();
  worldRoot.add(islandGroup, propsGroup, barrelGroup, entityGroup, weaponFxGroup, vfxGroup, xpGroup);
  scene.add(worldRoot);

  // -------------------- Load Pre-Rendered Feathered VFX Sprite Pack & Unified Stone Texture --------------------
  function loadTex(path, repeat = false, rx = 1, ry = 1) {
    const tex = texLoader.load(path, undefined, undefined, () => {});
    tex.colorSpace = SRGBColorSpace;
    if (repeat) {
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.repeat.set(rx, ry);
    }
    return tex;
  }

  const vfxTex = {
    glow:      loadTex('assets/vfx/vfx_glow_soft.png'),
    shock:     loadTex('assets/vfx/vfx_shockwave.png'),
    slash:     loadTex('assets/vfx/vfx_slash_arc.png'),
    muzzle:    loadTex('assets/vfx/vfx_muzzle_star.png'),
    scorch:    loadTex('assets/vfx/vfx_scorch_crater.png'),
    beam:      loadTex('assets/vfx/vfx_beam_streak.png'),
    spark:     loadTex('assets/vfx/vfx_spark_streak.png'),
    smoke:     loadTex('assets/vfx/vfx_smoke_puff.png'),
    reticle:   loadTex('assets/vfx/vfx_lock_reticle.png'),
    dash:      loadTex('assets/vfx/vfx_dash_trail.png'),
    waterfall: loadTex('assets/vfx/vfx_waterfall.png', true, 1, 2.2),
  };
  const templeStoneTex = loadTex('assets/models/tex_temple_stone.jpg', true, 2, 1);
  const curbStoneTex = loadTex('assets/models/tex_temple_stone.jpg', true, 12, 1);
  // Grounded soft contact shadow material (prevents any floating-sticker look under characters/props!)
  const contactShadowMat = new MeshBasicMaterial({
    map: vfxTex.glow, color: 0x0a0d16, transparent: true, opacity: 0.48, depthWrite: false,
  });
  function addContactShadow(parent, rx = 0.85, rz = rx, y = 0.041) {
    const sh = new Mesh(geoQuadFlat, contactShadowMat);
    sh.position.y = y;
    sh.scale.set(rx, 1, rz);
    parent.add(sh);
    return sh;
  }

  // Shared lightweight geometries
  const geoQuadFlat = new PlaneGeometry(2, 2);
  geoQuadFlat.rotateX(-Math.PI / 2);
  const geoUnitPlane = new PlaneGeometry(1, 1);
  const geoBeamPlaneH = new PlaneGeometry(1, 1);
  geoBeamPlaneH.rotateX(-Math.PI / 2);
  const geoBeamPlaneV = geoBeamPlaneH.clone();
  geoBeamPlaneV.rotateZ(Math.PI / 2);
  const geoXpGem = new OctahedronGeometry(0.22, 0);
  const geoSphere = new SphereGeometry(1, 10, 8);
  const geoSmoothSphere = new SphereGeometry(0.58, 24, 18);
  const geoBolt = new ConeGeometry(0.10, 0.72, 7);
  geoBolt.rotateX(-Math.PI / 2);
  const geoMissile = new ConeGeometry(0.12, 0.54, 8);
  geoMissile.rotateX(-Math.PI / 2);
  const geoSawDisc = new CylinderGeometry(0.48, 0.48, 0.055, 14);
  const geoSawTooth = new ConeGeometry(0.12, 0.28, 5);
  geoSawTooth.rotateZ(-Math.PI / 2);
  const geoFlameCone = new ConeGeometry(0.36, 1.02, 7);
  const geoCrossV = new BoxGeometry(0.18, 0.56, 0.18);
  const geoCrossH = new BoxGeometry(0.56, 0.18, 0.18);
  const geoLane = new PlaneGeometry(1.0, 1.0);
  // True 3D Volumetric VFX Geometries (replace flat 2D stickers!)
  const geoHemiDome = new SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const geoTorusRing = new TorusGeometry(1, 0.062, 8, 28);
  geoTorusRing.rotateX(Math.PI / 2);
  const geoAccretionRing = new TorusGeometry(1, 0.14, 10, 32);
  geoAccretionRing.rotateX(Math.PI / 2);
  const geoRockChunk = new OctahedronGeometry(0.24, 0);
  const geoMagmaCol = new CylinderGeometry(0.68, 1.08, 8.6, 8, 1, true);
  const geoTrailCone = new ConeGeometry(0.12, 1.10, 6);
  geoTrailCone.rotateX(Math.PI / 2);
  // v13 Commercial Stylized 3D Volumetric VFX Geometries (4-lobe clustered comic clouds, vertex-colored gradient crescent slash, 3D spark shards)
  function createClusteredCloudGeo() {
    const lobes = [
      { ox: 0.00, oy: 0.06, oz: 0.00, sx: 1.05, sy: 0.92, sz: 1.05 },
      { ox: 0.28, oy: -0.05, oz: 0.14, sx: 0.72, sy: 0.66, sz: 0.72 },
      { ox: -0.26, oy: -0.02, oz: 0.17, sx: 0.68, sy: 0.62, sz: 0.68 },
      { ox: 0.04, oy: 0.03, oz: -0.26, sx: 0.66, sy: 0.60, sz: 0.66 },
    ];
    const unit = new SphereGeometry(0.36, 9, 7);
    const uPos = unit.attributes.position;
    const uNorm = unit.attributes.normal;
    const uIdx = unit.index;
    const vCount = uPos.count;
    const pos = new Float32Array(vCount * lobes.length * 3);
    const norm = new Float32Array(vCount * lobes.length * 3);
    const idx = [];
    for (let l = 0; l < lobes.length; l++) {
      const lb = lobes[l];
      const baseV = l * vCount;
      for (let i = 0; i < vCount; i++) {
        const o3 = (baseV + i) * 3;
        pos[o3]     = uPos.getX(i) * lb.sx + lb.ox;
        pos[o3 + 1] = uPos.getY(i) * lb.sy + lb.oy;
        pos[o3 + 2] = uPos.getZ(i) * lb.sz + lb.oz;
        norm[o3]     = uNorm.getX(i);
        norm[o3 + 1] = uNorm.getY(i);
        norm[o3 + 2] = uNorm.getZ(i);
      }
      for (let k = 0; k < uIdx.count; k++) idx.push(baseV + uIdx.getX(k));
    }
    unit.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(norm, 3));
    g.setIndex(idx);
    return g;
  }
  const geoComicPuff = createClusteredCloudGeo();
  const geoSparkShard = new OctahedronGeometry(0.13, 0);
  geoSparkShard.scale(0.55, 0.55, 2.4);
  // True 3D Curved Tapered Crescent Slash Ribbon with Vertex-Color Gradient (blazing tip -> transparent tail!)
  function createCrescentSlashGeo(innerR = 1.95, outerR = 3.15, arcSpan = Math.PI * 0.88, segs = 24) {
    const pos = [];
    const col = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs; // 0 = trailing tail, 1 = leading blade tip
      const a = -arcSpan * 0.5 + u * arcSpan;
      const taper = Math.sin(u * Math.PI);
      const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.54;
      const rOut = outerR - (outerR - innerR) * (1 - taper) * 0.10;
      const yLift = taper * 0.24;
      pos.push(Math.cos(a) * rIn, -yLift * 0.35, Math.sin(a) * rIn);
      pos.push(Math.cos(a) * rOut, yLift, Math.sin(a) * rOut);
      // Smooth exponential fade at tail, blazing white-gold near leading tip
      const lead = Math.pow(u, 1.55) * (0.28 + 0.72 * Math.pow(taper, 0.55));
      const hot = Math.pow(u, 2.6);
      // Inner edge: softer golden-amber fade
      col.push(lead * 0.55, lead * 0.38, lead * 0.14);
      // Outer cutting edge: blazing white-gold tip -> rich gold mid -> dark tail
      col.push(
        Math.min(1.0, lead * (0.95 + 0.25 * hot)),
        Math.min(1.0, lead * (0.78 + 0.32 * hot)),
        Math.min(1.0, lead * (0.34 + 0.66 * hot))
      );
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const geoSlashArc3D = createCrescentSlashGeo(2.26, 2.78, Math.PI * 0.72, 20);

  // Box-project UVs for procedural GLTF stone props & sculpted 3D dais surfaces!
  function ensureBoxUV(geo, scale = 0.42, force = false) {
    if (!geo || (!force && geo.attributes.uv) || !geo.attributes.position) return;
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const nx = norm ? Math.abs(norm.getX(i)) : 0;
      const ny = norm ? Math.abs(norm.getY(i)) : 1;
      const nz = norm ? Math.abs(norm.getZ(i)) : 0;
      if (ny >= nx && ny >= nz) { uvs[i * 2] = px * scale; uvs[i * 2 + 1] = pz * scale; }
      else if (nx >= nz) { uvs[i * 2] = pz * scale; uvs[i * 2 + 1] = py * scale; }
      else { uvs[i * 2] = px * scale; uvs[i * 2 + 1] = py * scale; }
    }
    geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  }

  function tintTempleStone(root) {
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mn = (o.material.name || '').toLowerCase();
      if (mn.includes('stone')) {
        // Preserve v12 Cycles-baked hand-painted tex_env_props.jpg & harmonize to warm sunlit sandstone!
        if (!o.material.map) {
          ensureBoxUV(o.geometry, 0.42);
          o.material.map = templeStoneTex;
        }
        o.material.color.setHex(mn.includes('dk') ? 0xcfb492 : 0xebd8bc);
        o.material.roughness = 0.84;
        o.material.needsUpdate = true;
      } else if (mn.includes('moss')) {
        o.material.color.setHex(0x6c9c52);
        o.material.roughness = 0.88;
      }
    });
  }

  // -------------------- Sun-Drenched Floating Island Diorama --------------------
  let activeWorld = WORLDS[0];

  // 1. Main Courtyard Sandstone Floor (v12 1024x1024 flagstones + v14.2 zero-shader-compile vertex-color macro anti-tiling!)
  const floorMat = new MeshStandardMaterial({
    color: 0xeae2d6,
    metalness: 0.04,
    roughness: 0.86,
    envMapIntensity: 0.30,
    vertexColors: true,
  });
  const floorGeo = new BoxGeometry(37.6, 0.9, 37.6, 24, 1, 24);
  {
    const fPos = floorGeo.attributes.position;
    const fCols = new Float32Array(fPos.count * 3);
    for (let i = 0; i < fPos.count; i++) {
      const wx = fPos.getX(i);
      const wz = fPos.getZ(i);
      const n1 = Math.sin(wx * 0.17 + Math.cos(wz * 0.13) * 1.6) * Math.cos(wz * 0.19 - Math.sin(wx * 0.11) * 1.4);
      const n2 = Math.sin(wx * 0.43 + wz * 0.37) * 0.5 + Math.cos(wx * 0.29 - wz * 0.41) * 0.5;
      const dist = Math.hypot(wx, wz);
      const tEdge = Math.max(0, Math.min(1, (dist - 11.5) / (19.2 - 11.5)));
      const sEdge = tEdge * tEdge * (3 - 2 * tEdge);
      const cloud = 1.0 + n2 * 0.065;
      const edge = 1.0 - sEdge * 0.16;
      const mult = cloud * edge;
      fCols[i * 3]     = Math.min(1.12, (1.0 + n1 * 0.075) * mult);
      fCols[i * 3 + 1] = Math.min(1.08, (1.0 + n1 * 0.022) * mult);
      fCols[i * 3 + 2] = Math.min(1.12, (1.0 - n1 * 0.075) * mult);
    }
    floorGeo.setAttribute('color', new BufferAttribute(fCols, 3));
  }
  const floorMesh = new Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -0.45, 0);
  floorMesh.receiveShadow = true;
  islandGroup.add(floorMesh);

  const floorTex = loadTex('assets/models/tex_stone_floor.jpg', true, 4.5, 4.5);
  floorMat.map = floorTex;
  let floorNormTex = null;
  let floorRoughTex = null;
  let floorMapsDone = 0;
  function commitFloorPbrMaps() {
    floorMapsDone += 1;
    if (floorMapsDone < 2) return;
    if (floorNormTex) {
      floorMat.normalMap = floorNormTex;
      floorMat.normalScale.set(0.72, 0.72);
    }
    if (floorRoughTex) floorMat.roughnessMap = floorRoughTex;
    floorMat.needsUpdate = true;
  }
  const floorNorm = texLoader.load('assets/models/tex_stone_normal.jpg', (ntex) => {
    ntex.wrapS = RepeatWrapping;
    ntex.wrapT = RepeatWrapping;
    ntex.repeat.set(4.5, 4.5);
    floorNormTex = ntex;
    commitFloorPbrMaps();
  }, undefined, () => { commitFloorPbrMaps(); });
  const floorRough = texLoader.load('assets/models/tex_stone_roughness.jpg', (rtex) => {
    rtex.wrapS = RepeatWrapping;
    rtex.wrapT = RepeatWrapping;
    rtex.repeat.set(4.5, 4.5);
    floorRoughTex = rtex;
    commitFloorPbrMaps();
  }, undefined, () => { commitFloorPbrMaps(); });

  // 2. Sculpted Floating Island Rim Curb (multi-tier 3D stone border!) + Multi-Tier Rocky Cliff Underbelly
  const rimMat = new MeshStandardMaterial({ map: curbStoneTex, color: 0xcab8a0, metalness: 0.06, roughness: 0.80, envMapIntensity: 0.30 });
  const rimTrimMat = new MeshStandardMaterial({ color: 0xb89448, metalness: 0.72, roughness: 0.32, envMapIntensity: 0.55 });
  const cliffMat = new MeshStandardMaterial({ color: 0x6b533e, metalness: 0.04, roughness: 0.90, envMapIntensity: 0.22 });

  // TRUE 3D Central Octagonal Bas-Relief Temple Dais (planar world-scale UV, sleek 0.034m relief so zero ground-VFX clipping!)
  const daisGroup = new Group();
  const daisOuterMat = new MeshStandardMaterial({
    map: templeStoneTex, color: 0xd8c6ae, metalness: 0.08, roughness: 0.76, envMapIntensity: 0.34,
  });
  const daisInnerMat = new MeshStandardMaterial({
    map: templeStoneTex, color: 0x9c8e7a, metalness: 0.14, roughness: 0.68, envMapIntensity: 0.42,
  });
  const daisOuterGeo = new CylinderGeometry(5.15, 5.45, 0.026, 8);
  ensureBoxUV(daisOuterGeo, 0.24, true);
  const daisOuterStone = new Mesh(daisOuterGeo, daisOuterMat);
  daisOuterStone.position.y = 0.013;
  daisOuterStone.receiveShadow = true;
  const daisInnerGeo = new CylinderGeometry(3.45, 3.68, 0.034, 8);
  ensureBoxUV(daisInnerGeo, 0.24, true);
  const daisInnerStone = new Mesh(daisInnerGeo, daisInnerMat);
  daisInnerStone.position.y = 0.017;
  daisInnerStone.receiveShadow = true;
  const daisRimRing = new Mesh(new TorusGeometry(4.35, 0.055, 6, 8), rimTrimMat);
  daisRimRing.rotation.x = Math.PI / 2;
  daisRimRing.rotation.z = Math.PI / 8;
  daisRimRing.position.y = 0.032;
  daisRimRing.castShadow = true;
  daisRimRing.receiveShadow = true;
  daisGroup.add(daisOuterStone, daisInnerStone, daisRimRing);
  // 8 Solid 3D Carved Bronze Compass Spokes inlaid into the octagonal dais
  const spokeGeo = new BoxGeometry(0.20, 0.026, 2.15);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spk = new Mesh(spokeGeo, rimTrimMat);
    spk.position.set(Math.sin(a) * 3.15, 0.028, Math.cos(a) * 3.15);
    spk.rotation.y = a;
    spk.receiveShadow = true;
    daisGroup.add(spk);
  }
  // 3D Recessed Glowing Rune Energy Torus (rotating gently inside dais!)
  const medallionMat = new MeshStandardMaterial({
    color: activeWorld.accentHex, emissive: activeWorld.accentHex, emissiveIntensity: 1.15, roughness: 0.22, metalness: 0.42,
  });
  const medallionMesh = new Mesh(new TorusGeometry(2.38, 0.038, 8, 24), medallionMat);
  medallionMesh.rotation.x = Math.PI / 2;
  medallionMesh.position.y = 0.038;
  const centerGlowMat = new MeshBasicMaterial({
    map: vfxTex.glow, color: activeWorld.accentHex, transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false,
  });
  const centerGlowMesh = new Mesh(geoQuadFlat, centerGlowMat);
  centerGlowMesh.position.y = 0.042;
  centerGlowMesh.scale.setScalar(2.6);
  daisGroup.add(medallionMesh, centerGlowMesh);
  islandGroup.add(daisGroup);

  // Raised multi-tier carved stone courtyard curb + beveled stone cornice framing all 4 sides
  const curbSpecs = [
    { x: 0, z: -18.9, w: 38.8, d: 1.10, h: 0.78 },
    { x: 0, z:  18.9, w: 38.8, d: 1.10, h: 0.50 },
    { x: -18.9, z: 0, w: 1.10, d: 37.8, h: 0.78 },
    { x:  18.9, z: 0, w: 1.10, d: 37.8, h: 0.78 },
  ];
  for (const cs of curbSpecs) {
    const cm = new Mesh(new BoxGeometry(cs.w, cs.h, cs.d), rimMat);
    cm.position.set(cs.x, cs.h * 0.5 - 0.1, cs.z);
    cm.castShadow = true;
    cm.receiveShadow = true;
    islandGroup.add(cm);
    // Top beveled stone coping cap overhang for clear 3D shadow lip
    const cap = new Mesh(new BoxGeometry(cs.w + 0.18, 0.14, cs.d + 0.18), rimMat);
    cap.position.set(cs.x, cs.h - 0.06, cs.z);
    cap.castShadow = true;
    cap.receiveShadow = true;
    islandGroup.add(cap);
  }
  // 4 Stepped 3D Stone Corner Bastions + Inner Courtyard Paving Frame Strips (zero collision block!)
  for (const [bx, bz] of [[-18.6, -18.6], [18.6, -18.6], [-18.6, 18.6], [18.6, 18.6]]) {
    const bastion = new Mesh(new BoxGeometry(3.0, 0.96, 3.0), rimMat);
    bastion.position.set(bx, 0.36, bz);
    bastion.castShadow = true;
    bastion.receiveShadow = true;
    islandGroup.add(bastion);
  }
  // Multi-Tier Tapered Cliff Underbelly (2 stacked octagonal stone strata instead of single cone)
  const underMid = new Mesh(new CylinderGeometry(21.4, 18.6, 2.2, 8), rimMat);
  underMid.rotation.y = Math.PI / 8;
  underMid.position.set(0, -1.9, 0);
  const underRock = new Mesh(new ConeGeometry(23.8, 10.2, 8), cliffMat);
  underRock.rotation.x = Math.PI;
  underRock.rotation.y = Math.PI / 8;
  underRock.position.set(0, -7.2, 0);
  islandGroup.add(underMid, underRock);

  // Shimmering Stylized Animated Ocean / Lava Plane far below floating islands
  const seaTex = loadTex('assets/models/tex_water_stylized.jpg', true, 18, 18);
  const seaMat = new MeshStandardMaterial({
    map: seaTex,
    color: activeWorld.seaCol,
    emissive: activeWorld.seaEmit,
    emissiveIntensity: 0.60,
    roughness: 0.26,
    metalness: 0.16,
  });
  const seaPlane = new Mesh(new PlaneGeometry(240, 240), seaMat);
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.y = -4.2;
  islandGroup.add(seaPlane);

  // Feathered ocean foam halo around main island base (uses soft shockwave texture, zero hard ring!)
  const foamRingMat = new MeshBasicMaterial({
    map: vfxTex.shock, color: 0xe6fbff, transparent: true, opacity: 0.36, depthWrite: false,
  });
  const foamRing = new Mesh(geoQuadFlat, foamRingMat);
  foamRing.position.y = -4.10;
  foamRing.scale.setScalar(26.8);
  islandGroup.add(foamRing);

  // 5 Stylized Puffy Drifting Clouds using painted comic cloud sprites (super soft & lush!)
  const cloudSprites = [];
  const cloudSeeds = [
    { x: -30, y: 2.2, z: -34, s: 8.2, sp: 0.42 },
    { x:  18, y: 3.0, z: -40, s: 9.4, sp: 0.32 },
    { x:  -8, y: 1.2, z: -44, s: 8.8, sp: 0.26 },
    { x:  34, y: 1.8, z: -26, s: 7.4, sp: 0.48 },
    { x: -36, y: 2.6, z: -18, s: 7.2, sp: 0.36 },
  ];
  const cloudSpriteMat = new SpriteMaterial({ map: vfxTex.smoke, color: 0xfffaf0, transparent: true, opacity: 0.84, depthWrite: false });
  for (const cs of cloudSeeds) {
    const sp = new Sprite(cloudSpriteMat);
    sp.position.set(cs.x, cs.y, cs.z);
    sp.scale.set(cs.s * 1.45, cs.s * 0.82, 1);
    islandGroup.add(sp);
    cloudSprites.push({ sp, speed: cs.sp, baseY: cs.y, seed: cs.x });
  }

  // v13 Sculpted Multi-Lobed Faceted Perimeter Shrubs + Golden Energy Buds (OctahedronGeometry is natively flat-faceted, zero extra shader permutation!)
  const geoFacetLeaf = new OctahedronGeometry(0.55, 1);
  const geoBud = new OctahedronGeometry(0.11, 0);
  const shrubMat = new MeshStandardMaterial({ color: 0x3b8c42, roughness: 0.78, metalness: 0.04 });
  const shrubHiMat = new MeshStandardMaterial({ color: 0x6ec24e, roughness: 0.72, metalness: 0.04 });
  const shrubBudMat = new MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb828, emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.1 });
  const shrubSpots = [
    [-11.5, -18.0], [11.5, -18.0], [-18.0, -11.5], [18.0, -11.5],
    [-18.0, 11.5], [18.0, 11.5], [-18.0, -4.0], [18.0, -4.0],
    [-18.0, 4.0], [18.0, 4.0], [-8.2, -18.1], [8.2, -18.1],
  ];
  for (let si = 0; si < shrubSpots.length; si++) {
    const [sx, sz] = shrubSpots[si];
    const sg = new Group();
    sg.position.set(sx, 0.28, sz);
    sg.rotation.y = si * 1.13;
    const b1 = new Mesh(geoFacetLeaf, shrubMat); b1.scale.set(1.22, 0.84, 1.10); b1.castShadow = true; b1.receiveShadow = true;
    const b2 = new Mesh(geoFacetLeaf, shrubHiMat); b2.position.set(0.36, 0.22, 0.16); b2.scale.set(0.78, 0.68, 0.74); b2.rotation.y = 0.7; b2.castShadow = true;
    const b3 = new Mesh(geoFacetLeaf, shrubMat); b3.position.set(-0.38, 0.10, -0.14); b3.scale.set(0.84, 0.62, 0.78); b3.rotation.y = 1.9;
    const b4 = new Mesh(geoFacetLeaf, shrubHiMat); b4.position.set(-0.08, 0.34, 0.24); b4.scale.set(0.56, 0.48, 0.54); b4.rotation.y = 2.6;
    const bud1 = new Mesh(geoBud, shrubBudMat); bud1.position.set(0.24, 0.50, 0.22);
    const bud2 = new Mesh(geoBud, shrubBudMat); bud2.position.set(-0.26, 0.38, -0.06);
    sg.add(b1, b2, b3, b4, bud1, bud2);
    islandGroup.add(sg);
  }

  // v13 Zero-Collision Floor Micro-Details (weathered stone rubble, cracked flagstone accents & moss corners)
  const microRubbleMat = new MeshStandardMaterial({ color: 0xb99d7a, roughness: 0.88, metalness: 0.04 });
  const microMossMat = new MeshStandardMaterial({ color: 0x4d9444, roughness: 0.84, metalness: 0.02 });
  const microCrackMat = new MeshBasicMaterial({ map: vfxTex.scorch, color: 0x5c4632, transparent: true, opacity: 0.14, depthWrite: false });
  const microSpecs = [
    { x: -13.2, z: -13.6, t: 'rubble', s: 1.0 }, { x:  13.6, z: -12.8, t: 'rubble', s: 1.15 },
    { x: -14.8, z:   8.4, t: 'moss',   s: 1.0 }, { x:  14.4, z:   9.2, t: 'moss',   s: 1.1 },
    { x:  -7.2, z: -12.4, t: 'crack',  s: 1.5 }, { x:   8.8, z:   7.6, t: 'crack',  s: 1.7 },
    { x:  -9.6, z:   6.8, t: 'crack',  s: 1.4 }, { x:   6.4, z: -11.8, t: 'rubble', s: 0.9 },
    { x: -15.6, z:  -3.2, t: 'moss',   s: 0.95 }, { x:  15.2, z:  -2.4, t: 'rubble', s: 1.05 },
  ];
  for (let mi = 0; mi < microSpecs.length; mi++) {
    const ms = microSpecs[mi];
    if (ms.t === 'crack') {
      const cr = new Mesh(geoQuadFlat, microCrackMat);
      cr.position.set(ms.x, 0.022, ms.z);
      cr.rotation.y = mi * 1.47;
      cr.scale.setScalar(ms.s);
      islandGroup.add(cr);
    } else {
      const mg = new Group();
      mg.position.set(ms.x, 0.03, ms.z);
      mg.rotation.y = mi * 1.25;
      const mat = ms.t === 'moss' ? microMossMat : microRubbleMat;
      const p1 = new Mesh(geoRockChunk, mat); p1.scale.set(0.95 * ms.s, 0.34 * ms.s, 0.82 * ms.s);
      const p2 = new Mesh(geoRockChunk, microRubbleMat); p2.position.set(0.28 * ms.s, 0, 0.16 * ms.s); p2.scale.set(0.55 * ms.s, 0.26 * ms.s, 0.48 * ms.s);
      const p3 = new Mesh(geoRockChunk, mat); p3.position.set(-0.24 * ms.s, 0, -0.18 * ms.s); p3.scale.set(0.42 * ms.s, 0.22 * ms.s, 0.52 * ms.s);
      mg.add(p1, p2, p3);
      islandGroup.add(mg);
    }
  }

  // Animated Stylized Brazier Torch Flames + Warm Additive Glow Halos atop Gateway, Flank & Corner Obelisks!
  const brazierOuterMat = new MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.90 });
  const brazierInnerMat = new MeshBasicMaterial({ color: 0xfff3a8, transparent: true, opacity: 0.96 });
  const brazierGlowMat = new SpriteMaterial({ map: vfxTex.glow, color: 0xff9828, transparent: true, opacity: 0.58, blending: AdditiveBlending, depthWrite: false });
  const brazierFlames = [];
  const brazierCoords = [
    [-4.6, 3.65, -18.6, 0.98], [4.6, 3.65, -18.6, 0.98],
    [-18.3, 4.10, -18.3, 1.08], [18.3, 4.10, -18.3, 1.08],
    [-18.3, 4.10, 18.3, 1.08], [18.3, 4.10, 18.3, 1.08],
    [-18.3, 3.85, 0.0, 1.0], [18.3, 3.85, 0.0, 1.0],
  ];
  for (const [bx, by, bz, bs] of brazierCoords) {
    const fg = new Group();
    fg.position.set(bx, by, bz);
    const outer = new Mesh(geoFlameCone, brazierOuterMat); outer.scale.setScalar(bs);
    const inner = new Mesh(geoFlameCone, brazierInnerMat); inner.scale.set(bs * 0.56, bs * 0.68, bs * 0.56); inner.position.y = -0.08;
    const halo = new Sprite(brazierGlowMat); halo.scale.setScalar(2.6 * bs); halo.position.y = 0.12;
    fg.add(outer, inner, halo);
    islandGroup.add(fg);
    brazierFlames.push({ g: fg, baseY: by, seed: bx * 0.7 + bz * 0.3 });
  }

  // Fluttering Stylized Temple Pennant Banners hung on the 2 North Gateway Obelisks
  const bannerMat = new MeshStandardMaterial({ color: 0x1ea8e8, emissive: 0x0a3c5c, emissiveIntensity: 0.32, roughness: 0.55, side: DoubleSide });
  const bannerGeo = new PlaneGeometry(0.68, 1.75, 1, 4);
  const banners = [];
  for (const [bx, bz, side] of [[-4.6, -17.82, -1], [4.6, -17.82, 1]]) {
    const bm = new Mesh(bannerGeo, bannerMat);
    bm.position.set(bx, 1.85, bz);
    islandGroup.add(bm);
    banners.push({ mesh: bm, seed: side * 1.4 });
  }

  // True 3D Curved Cascading Waterfalls + Volumetric Foam Core + Mist Puffs (replaces flat 2D waterfall plane!)
  const waterfallMat = new MeshBasicMaterial({
    map: vfxTex.waterfall, color: 0xffffff, transparent: true, opacity: 0.86, side: DoubleSide, depthWrite: false,
  });
  const waterfallGeo = new PlaneGeometry(3.0, 5.4, 4, 8);
  {
    const wp = waterfallGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i);
      const y = wp.getY(i); // +2.7 top to -2.7 bottom
      const topRatio = Math.max(0, (y + 2.7) / 5.4);
      // Curve lip forward at top and bulge smoothly outward across width for real 3D curtain volume
      const curveZ = Math.cos((x / 1.5) * 1.1) * 0.42 - Math.pow(topRatio, 3.0) * 0.95;
      wp.setZ(i, curveZ);
    }
    waterfallGeo.computeVertexNormals();
  }
  const mistMat = new SpriteMaterial({ map: vfxTex.smoke, color: 0xe8fbff, transparent: true, opacity: 0.56, depthWrite: false });
  const waterfallMists = [];
  for (const wf of [{ x: -19.55, z: -5.2, ry: -Math.PI / 2 }, { x: 19.55, z: -5.2, ry: Math.PI / 2 }, { x: 0.0, z: -29.2, ry: 0 }]) {
    const m = new Mesh(waterfallGeo, waterfallMat);
    m.position.set(wf.x, -2.35, wf.z);
    m.rotation.y = wf.ry;
    islandGroup.add(m);
    const mist = new Sprite(mistMat);
    mist.position.set(wf.x, -4.0, wf.z + (wf.ry === 0 ? 0.5 : 0));
    mist.scale.set(3.6, 2.2, 1);
    islandGroup.add(mist);
    waterfallMists.push({ sp: mist, seed: wf.x + wf.z });
  }

  // Floating Ancient Golden Halo Ring + v14 Distant Monumental Floating Rune Stone Rings
  const skyHaloMat = new MeshBasicMaterial({ color: 0xffdc78, transparent: true, opacity: 0.52, side: DoubleSide, depthWrite: false, blending: AdditiveBlending });
  const skyHalo = new Mesh(new TorusGeometry(3.8, 0.085, 6, 36), skyHaloMat);
  skyHalo.position.set(0, 5.2, -34.8);
  skyHalo.rotation.x = Math.PI * 0.36;
  islandGroup.add(skyHalo);

  const ancientStoneRingMat = new MeshStandardMaterial({ color: 0x6f655c, roughness: 0.82, metalness: 0.18, envMapIntensity: 0.30 });
  const ancientRuneGlowMat = new MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.65, blending: AdditiveBlending, depthWrite: false });
  const ancientRingGeoA = new TorusGeometry(15.5, 0.38, 6, 36);
  const ancientRingGeoB = new TorusGeometry(22.0, 0.44, 6, 40);
  const ancientRuneGeo = new TorusGeometry(14.7, 0.12, 6, 36);
  const ancientRingOuter = new Group();
  ancientRingOuter.position.set(0, 12.5, -36.0);
  ancientRingOuter.rotation.set(0.54, 0.18, -0.14);
  ancientRingOuter.add(new Mesh(ancientRingGeoA, ancientStoneRingMat), new Mesh(ancientRuneGeo, ancientRuneGlowMat));
  const ancientRingFar = new Group();
  ancientRingFar.position.set(-4.5, 16.5, -46.0);
  ancientRingFar.rotation.set(0.42, -0.24, 0.22);
  const farGlow = new Mesh(ancientRuneGeo, ancientRuneGlowMat);
  farGlow.scale.setScalar(1.42);
  ancientRingFar.add(new Mesh(ancientRingGeoB, ancientStoneRingMat), farGlow);
  islandGroup.add(ancientRingOuter, ancientRingFar);

  // Feathered Golden Sunbeams (God-Rays using soft beam_streak texture + sunlit ground patches!)
  const rayMat = new MeshBasicMaterial({
    map: vfxTex.beam, color: 0xfff0b0, transparent: true, opacity: 0.19, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const rayGeo = new PlaneGeometry(6.2, 24);
  const sunPatchMat = new MeshBasicMaterial({
    map: vfxTex.glow, color: 0xffe8a4, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false,
  });
  const sunRays = [];
  for (const [rx, rz, sc, px, pz] of [
    [8.2, -23.5, 1.0,  5.5, -8.5],
    [-2.2, -25.5, 1.25, -4.8, -5.2],
    [14.2, -20.0, 0.88, 10.2, 3.2],
  ]) {
    const rm = new Mesh(rayGeo, rayMat);
    rm.position.set(rx, 8.8, rz);
    rm.rotation.z = 0.34;
    rm.scale.setScalar(sc);
    islandGroup.add(rm);
    sunRays.push({ m: rm, seed: rx });
    const patch = new Mesh(geoQuadFlat, sunPatchMat);
    patch.position.set(px, 0.025, pz);
    patch.scale.set(5.4 * sc, 1, 3.8 * sc);
    patch.rotation.y = 0.42;
    islandGroup.add(patch);
  }

  // 6 Floating Satellite Diorama Islets surrounding the expanded 36m arena
  const isletSpecs = [
    { x: -27.5, z: -22.5, r: 5.6, y: -1.0 },
    { x:  27.5, z: -23.0, r: 6.0, y: -0.9 },
    { x:   0.0, z: -34.8, r: 6.5, y: -1.2 },
    { x: -29.0, z:   4.0, r: 5.0, y: -1.3 },
    { x:  29.0, z:   4.5, r: 5.2, y: -1.2 },
    { x: -17.5, z: -32.0, r: 4.8, y: -0.8 },
  ];
  const isletTopMat = new MeshStandardMaterial({ color: 0x5cc252, roughness: 0.72, metalness: 0.04 });
  const isletRimMat = new MeshStandardMaterial({ map: templeStoneTex, color: 0xe6cfa8, roughness: 0.80, metalness: 0.04 });
  const isletMeshes = [];
  for (const isl of isletSpecs) {
    const g = new Group();
    g.position.set(isl.x, isl.y, isl.z);
    const grass = new Mesh(new CylinderGeometry(isl.r * 0.96, isl.r, 0.42, 9), isletTopMat);
    grass.position.y = -0.18;
    const stone = new Mesh(new CylinderGeometry(isl.r, isl.r * 0.88, 1.0, 9), isletRimMat);
    stone.position.y = -0.88;
    const cone = new Mesh(new ConeGeometry(isl.r * 0.88, isl.r * 1.35, 9), cliffMat);
    cone.rotation.x = Math.PI;
    cone.position.y = -1.38 - isl.r * 0.67;
    g.add(grass, stone, cone);
    islandGroup.add(g);
    isletMeshes.push({ g, baseY: isl.y, seed: isl.x * 0.3 + isl.z * 0.2, isl });
  }

  // Sunlit glowing pollen/magic motes spread over expanded 36m island
  const P_COUNT = 84;
  const pPos = new Float32Array(P_COUNT * 3);
  for (let i = 0; i < P_COUNT; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 46;
    pPos[i * 3 + 1] = Math.random() * 6.8 + 0.5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(pPos, 3));
  const pMat = new PointsMaterial({
    map: vfxTex.glow, color: 0xfff0b8, size: 0.48, transparent: true, opacity: 0.82, blending: AdditiveBlending, depthWrite: false,
  });
  const dustMotes = new Points(pGeo, pMat);
  islandGroup.add(dustMotes);

  // -------------------- 4 Kinetic Arena Jump Pads (v13 Dark-Steel Rune Catapult + 4 Corner Clamps + Dual Counter-Rotating Rings + Floating Holo Arrow!) --------------------
  const padGeoBase = new CylinderGeometry(1.18, 1.44, 0.22, 8);
  const padGeoBevel = new CylinderGeometry(1.02, 1.18, 0.09, 8);
  const padGeoCore = new CylinderGeometry(0.80, 0.84, 0.24, 8);
  const padGeoClamp = new BoxGeometry(0.32, 0.22, 0.42);
  const padGeoArrow = new ConeGeometry(0.28, 0.42, 4);
  const padBaseMat = new MeshStandardMaterial({ color: 0x1e2838, metalness: 0.72, roughness: 0.28 });
  const padClampMat = new MeshStandardMaterial({ color: 0xc29242, metalness: 0.65, roughness: 0.34 });
  const jumpPadMeshes = JUMP_PADS.map((jp) => {
    const g = new Group();
    g.position.set(jp.x, 0.06, jp.z);
    const base = new Mesh(padGeoBase, padBaseMat);
    base.castShadow = true; base.receiveShadow = true;
    const bevel = new Mesh(padGeoBevel, padBaseMat);
    bevel.position.y = 0.14;
    const coreMat = new MeshStandardMaterial({ color: 0x1eeeff, emissive: 0x16d2ff, emissiveIntensity: 1.35, roughness: 0.16, metalness: 0.38 });
    const core = new Mesh(padGeoCore, coreMat);
    core.position.y = 0.05;
    for (let ci = 0; ci < 4; ci++) {
      const ca = (ci * Math.PI) / 2 + Math.PI / 4;
      const clamp = new Mesh(padGeoClamp, padClampMat);
      clamp.position.set(Math.cos(ca) * 1.12, 0.13, Math.sin(ca) * 1.12);
      clamp.rotation.y = -ca;
      clamp.castShadow = true;
      g.add(clamp);
    }
    const ringMat = new MeshBasicMaterial({
      color: 0x38f6ff, transparent: true, opacity: 0.86, blending: AdditiveBlending, depthWrite: false,
    });
    const ring = new Mesh(geoTorusRing, ringMat);
    ring.position.y = 0.28; ring.scale.setScalar(1.06);
    const ring2Mat = new MeshBasicMaterial({
      color: 0xffd258, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false,
    });
    const ring2 = new Mesh(geoTorusRing, ring2Mat);
    ring2.position.y = 0.36; ring2.scale.setScalar(0.76);
    const arrowMat = new MeshBasicMaterial({
      color: 0x62f8ff, transparent: true, opacity: 0.78, blending: AdditiveBlending, depthWrite: false,
    });
    const arrow = new Group();
    const arrTop = new Mesh(padGeoArrow, arrowMat); arrTop.position.y = 0.26;
    const arrBot = new Mesh(padGeoArrow, arrowMat); arrBot.scale.setScalar(0.74); arrBot.position.y = -0.04;
    arrow.add(arrTop, arrBot);
    arrow.position.y = 0.82;
    const glowMat = new SpriteMaterial({
      map: vfxTex.glow, color: 0x22eeff, transparent: true, opacity: 0.44, blending: AdditiveBlending, depthWrite: false,
    });
    const glow = new Sprite(glowMat);
    glow.position.y = 0.55; glow.scale.setScalar(2.0);
    g.add(base, bevel, core, ring, ring2, arrow, glow);
    islandGroup.add(g);
    return { g, coreMat, ring, ringMat, ring2, ring2Mat, arrow, arrowMat, glow, glowMat, x: jp.x, z: jp.z, ready: true };
  });

  function setJumpPadStates(cds) {
    for (let i = 0; i < jumpPadMeshes.length; i++) {
      const jp = jumpPadMeshes[i];
      const ready = !(cds && cds[i] > 0);
      jp.ready = ready;
      jp.coreMat.color.setHex(ready ? 0x1eeeff : 0x3b4a62);
      jp.coreMat.emissiveIntensity = ready ? 1.35 : 0.15;
      jp.ringMat.color.setHex(ready ? 0x38f6ff : 0x5c6d88);
      jp.ring2Mat.opacity = ready ? 0.72 : 0.14;
      jp.arrow.visible = ready;
      jp.glowMat.opacity = ready ? 0.44 : 0.10;
    }
  }

  // -------------------- Jump Pad Aerial Slam Red/Cyan Ground Target Reticle --------------------
  const jumpTargetGroup = new Group();
  jumpTargetGroup.visible = false;
  const jumpTargetOuterMat = new MeshBasicMaterial({
    map: vfxTex.shock, color: 0x38f6ff, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false,
  });
  const jumpTargetOuter = new Mesh(geoQuadFlat, jumpTargetOuterMat);
  jumpTargetOuter.position.y = 0.060;
  jumpTargetOuter.scale.setScalar(6.5);
  const jumpTargetInnerMat = new MeshBasicMaterial({
    map: vfxTex.reticle, color: 0xff4252, transparent: true, opacity: 0.92, blending: AdditiveBlending, depthWrite: false,
  });
  const jumpTargetInner = new Mesh(geoQuadFlat, jumpTargetInnerMat);
  jumpTargetInner.position.y = 0.070;
  jumpTargetInner.scale.setScalar(3.4);
  jumpTargetGroup.add(jumpTargetOuter, jumpTargetInner);
  worldRoot.add(jumpTargetGroup);

  function setJumpLandingTarget(active, x = 0, z = 0, progress = 0) {
    jumpTargetGroup.visible = !!active;
    if (!active) return;
    jumpTargetGroup.position.set(x, 0, z);
    const p = Math.max(0, Math.min(1, progress));
    jumpTargetOuter.rotation.y = p * 2.4;
    jumpTargetOuter.scale.setScalar(6.6 * (0.72 + p * 0.28));
    jumpTargetOuterMat.opacity = 0.45 + p * 0.45;
    jumpTargetInner.rotation.y = -p * 4.2;
    jumpTargetInner.scale.setScalar(Math.max(1.2, 4.4 - p * 2.6));
    jumpTargetInnerMat.opacity = 0.65 + p * 0.32;
  }

  // -------------------- World Boss Signature 3D Sweeping Laser Beam --------------------
  const bossBeamGroup = new Group();
  bossBeamGroup.visible = false;
  const bossBeamOuterMat = new MeshBasicMaterial({
    map: vfxTex.beam, color: 0xff5a18, transparent: true, opacity: 0.88, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
  });
  const bossBeamCoreMat = new MeshBasicMaterial({
    color: 0xfff4c4, transparent: true, opacity: 0.95, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
  });
  const bossBeamH = new Mesh(geoBeamPlaneH, bossBeamOuterMat);
  const bossBeamV = new Mesh(geoBeamPlaneV, bossBeamOuterMat);
  const bossBeamCore = new Mesh(geoBeamPlaneH, bossBeamCoreMat);
  const bossBeamGlowMat = new SpriteMaterial({
    map: vfxTex.glow, color: 0xff7824, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false,
  });
  const bossBeamMuzzle = new Sprite(bossBeamGlowMat);
  bossBeamMuzzle.scale.setScalar(2.6);
  bossBeamGroup.add(bossBeamH, bossBeamV, bossBeamCore, bossBeamMuzzle);
  worldRoot.add(bossBeamGroup);

  function setBossBeam(active, ox = 0, oz = 0, yaw = 0, length = 14, telegraph = false, colorHex = 0xff5a18) {
    bossBeamGroup.visible = !!active;
    if (!active) return;
    bossBeamGroup.position.set(ox, 1.15, oz);
    bossBeamGroup.rotation.y = yaw;
    const widthOuter = telegraph ? 0.48 : 1.55;
    const widthCore = telegraph ? 0.14 : 0.46;
    bossBeamOuterMat.color.setHex(telegraph ? 0xff3b52 : colorHex);
    bossBeamOuterMat.opacity = telegraph ? 0.46 : 0.92;
    bossBeamCoreMat.opacity = telegraph ? 0.38 : 0.96;
    bossBeamGlowMat.color.setHex(telegraph ? 0xff3b52 : colorHex);
    bossBeamGlowMat.opacity = telegraph ? 0.45 : 0.92;
    bossBeamH.position.set(0, 0, length * 0.5);
    bossBeamH.scale.set(widthOuter, 1, length);
    bossBeamV.position.set(0, 0, length * 0.5);
    bossBeamV.scale.set(1, widthOuter * 0.8, length);
    bossBeamCore.position.set(0, 0.02, length * 0.5);
    bossBeamCore.scale.set(widthCore, 1, length);
    bossBeamMuzzle.scale.setScalar(telegraph ? 1.6 : 3.2);
  }

  // True 3D Solid Erupting Magma Column + Swirling 3D Plasma Torus Rings (replaces crossed 2D planes!)
  function spawnMagmaPillar(x, z, colorHex = 0xff5a18) {
    const g = new Group();
    g.position.set(x, 0, z);
    const pMat = new MeshStandardMaterial({
      color: colorHex, emissive: colorHex, emissiveIntensity: 1.55, transparent: true, opacity: 0.88, side: DoubleSide, roughness: 0.25, depthWrite: false,
    });
    const cMat = new MeshBasicMaterial({
      color: 0xffe888, transparent: true, opacity: 0.92, blending: AdditiveBlending, depthWrite: false,
    });
    const outerCol = new Mesh(geoMagmaCol, pMat);
    outerCol.position.y = 4.2;
    const innerCol = new Mesh(geoMagmaCol, cMat);
    innerCol.position.y = 4.2;
    innerCol.scale.set(0.42, 1.0, 0.42);
    const r1 = new Mesh(geoTorusRing, cMat); r1.position.y = 1.6; r1.scale.setScalar(1.35);
    const r2 = new Mesh(geoTorusRing, pMat); r2.position.y = 4.2; r2.scale.setScalar(1.15);
    g.add(outerCol, innerCol, r1, r2);
    vfxGroup.add(g);
    fxList.push({ type: 'pillar', mesh: g, mat: pMat, fillMat: cMat, life: 0.62, maxLife: 0.62 });
    const scMat = new MeshBasicMaterial({ map: vfxTex.scorch, color: 0xff9838, transparent: true, opacity: 0.88, depthWrite: false });
    const sc = new Mesh(geoQuadFlat, scMat);
    sc.position.set(x, 0.04, z); sc.scale.setScalar(2.4);
    vfxGroup.add(sc);
    fxList.push({ type: 'scorch', mesh: sc, mat: scMat, life: 2.2, maxLife: 2.2 });
    spawnShockRing(new Vector3(x, 0.16, z), colorHex, 3.6, 0.36);
    spawnDebrisBurst(new Vector3(x, 0.8, z), 0xff8824, 8, 7.6, 1.0, 0.42);
    addShake(0.14);
  }

  function spawnBlizzardBurst(x, z, radius = 3.6) {
    spawnShockRing(new Vector3(x, 0.18, z), 0x42f5ff, radius * 1.15, 0.44);
    spawnShockRing(new Vector3(x, 0.24, z), 0xc8fbff, radius * 0.72, 0.36);
    spawnDebrisBurst(new Vector3(x, 0.9, z), 0x72ffff, 10, 7.4, 1.0, 0.44);
    addShake(0.12);
  }

  // -------------------- Dynamic 3D Capture Shrine (True 3D Hemisphere Energy Dome + Dual Rotating Torus Rings + Volumetric Pillar!) --------------------
  const shrineGroup = new Group();
  shrineGroup.visible = false;
  const shrineOuterMat = new MeshStandardMaterial({
    color: 0xffd138, emissive: 0xffa818, emissiveIntensity: 1.25, roughness: 0.22, metalness: 0.65,
  });
  const shrineOuter = new Mesh(geoTorusRing, shrineOuterMat);
  shrineOuter.position.y = 0.22; shrineOuter.scale.setScalar(2.65);
  const shrineFillMat = new MeshBasicMaterial({
    color: 0x42f5ff, transparent: true, opacity: 0.22, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
  });
  // True 3D Translucent Energy Hemisphere Dome expanding as player captures shrine!
  const shrineFill = new Mesh(geoHemiDome, shrineFillMat);
  shrineFill.position.y = 0.06; shrineFill.scale.setScalar(0.35);
  const shrineBeamMat = new MeshBasicMaterial({
    color: 0xffd138, transparent: true, opacity: 0.28, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
  });
  const shrineBeam1 = new Mesh(geoMagmaCol, shrineBeamMat);
  shrineBeam1.position.y = 4.6; shrineBeam1.scale.set(0.55, 1.15, 0.55);
  const shrineGemMat = new MeshStandardMaterial({ color: 0xffd138, emissive: 0xff9818, emissiveIntensity: 1.05, roughness: 0.14, metalness: 0.55 });
  const shrineGem = new Mesh(geoXpGem, shrineGemMat);
  shrineGem.position.y = 1.65; shrineGem.scale.setScalar(2.2);
  shrineGroup.add(shrineOuter, shrineFill, shrineBeam1, shrineGem);
  worldRoot.add(shrineGroup);

  function setShrineState(shrine) {
    if (!shrine || !shrine.active) {
      shrineGroup.visible = false;
      return;
    }
    shrineGroup.visible = true;
    shrineGroup.position.set(shrine.x, 0, shrine.z);
    const col = shrine.colorHex || 0xffd138;
    shrineOuterMat.color.setHex(col);
    shrineBeamMat.color.setHex(col);
    shrineGemMat.color.setHex(col);
    shrineGemMat.emissive.setHex(col);
    const prog = Math.max(0.05, Math.min(1, shrine.progress || 0));
    shrineFill.scale.setScalar(0.2 + prog * 2.75);
    shrineFillMat.opacity = 0.28 + prog * 0.52;
  }

  // -------------------- Lazy GLTF Loader + Unified Stone Sculpted Props --------------------
  let propsPlaced = false;
  let barrelTemplate = null;
  const PROP_NAMES = new Set([
    'Prop_Pillar', 'Prop_Wall', 'Prop_Barrel', 'Prop_Crystal', 'Prop_Tree',
    'Prop_Arch', 'Prop_Steps', 'Prop_CliffRock',
  ]);

  function placeArenaProps(envScene) {
    if (propsPlaced) return;
    propsPlaced = true;
    const byName = {};
    envScene.traverse((o) => { if (PROP_NAMES.has(o.name)) byName[o.name] = o; });
    barrelTemplate = byName.Prop_Barrel || null;

    if (barrelTemplate && barrels.length > 0) {
      for (const b of barrels) {
        if (b.dead || !b.isFallback) continue;
        b.group.remove(b.mesh);
        const real = cloneWithUniqueMaterials(barrelTemplate, true, true);
        b.group.add(real);
        b.mesh = real;
        b.isFallback = false;
      }
    }

    if (byName.Prop_Pillar) {
      for (const [px, pz] of [[-18.3, -18.3], [18.3, -18.3], [-18.3, 18.3], [18.3, 18.3]]) {
        const p = cloneWithUniqueMaterials(byName.Prop_Pillar, true, true);
        tintTempleStone(p);
        p.position.set(px, 0, pz);
        p.scale.setScalar(1.08);
        propsGroup.add(p);
      }
      for (const [px, pz] of [[-18.3, 0.0], [18.3, 0.0]]) {
        const p = cloneWithUniqueMaterials(byName.Prop_Pillar, true, true);
        tintTempleStone(p);
        p.position.set(px, 0, pz);
        p.scale.setScalar(0.98);
        propsGroup.add(p);
      }
      for (const px of [-4.6, 4.6]) {
        const p = cloneWithUniqueMaterials(byName.Prop_Pillar, true, true);
        tintTempleStone(p);
        p.position.set(px, 0, -18.6);
        p.scale.setScalar(0.96);
        propsGroup.add(p);
      }
    }

    // Broken Temple Archways along North & Flank Perimeters (dramatic 3D vertical framing & parallax!)
    if (byName.Prop_Arch) {
      const archPlacements = [
        { x: 0.0,   y: 0.0, z: -19.2, ry: 0, sc: 1.12 },
        { x: -19.2, y: 0.0, z: -9.8,  ry: Math.PI / 2, sc: 0.92 },
        { x:  19.2, y: 0.0, z: -9.8,  ry: -Math.PI / 2, sc: 0.92 },
        { x: 0.0,   y: -1.1, z: -34.8, ry: 0, sc: 1.32 },
      ];
      for (const ap of archPlacements) {
        const arch = cloneWithUniqueMaterials(byName.Prop_Arch, true, true);
        tintTempleStone(arch);
        arch.position.set(ap.x, ap.y, ap.z);
        arch.rotation.y = ap.ry;
        arch.scale.setScalar(ap.sc);
        propsGroup.add(arch);
      }
    }

    // Stepped Ruined Stone Stairways flanking perimeter edges (zero collision interference!)
    if (byName.Prop_Steps) {
      const stepPlacements = [
        { x: 0.0,   y: -0.45, z: -20.5, ry: Math.PI, sc: 1.15 },
        { x: -20.4, y: -0.45, z: 4.5,   ry: -Math.PI / 2, sc: 0.95 },
        { x:  20.4, y: -0.45, z: 4.5,   ry: Math.PI / 2, sc: 0.95 },
      ];
      for (const sp of stepPlacements) {
        const st = cloneWithUniqueMaterials(byName.Prop_Steps, true, true);
        tintTempleStone(st);
        st.position.set(sp.x, sp.y, sp.z);
        st.rotation.y = sp.ry;
        st.scale.setScalar(sp.sc);
        propsGroup.add(st);
      }
    }

    // Angular Faceted Multi-Tier Cliff Rock Outcrops ringing the floating island rim
    if (byName.Prop_CliffRock) {
      const rockSpots = [
        [-19.8, -1.8, -14.5, 0.4, 1.35], [19.8, -1.9, -14.5, 2.1, 1.40],
        [-20.2, -2.1,  -2.2, 1.2, 1.25], [20.2, -2.0,  -2.2, 3.8, 1.28],
        [-19.8, -1.9,  12.5, 2.8, 1.30], [19.8, -1.8,  12.5, 0.9, 1.32],
        [-11.5, -2.2, -20.2, 1.7, 1.45], [11.5, -2.2, -20.2, 4.4, 1.45],
      ];
      for (const [rx, ry, rz, rotY, sc] of rockSpots) {
        const rk = cloneWithUniqueMaterials(byName.Prop_CliffRock, false, true);
        rk.position.set(rx, ry, rz);
        rk.rotation.y = rotY;
        rk.scale.setScalar(sc);
        propsGroup.add(rk);
      }
    }

    if (byName.Prop_Wall) {
      for (const w of COVER_WALLS) {
        const wm = cloneWithUniqueMaterials(byName.Prop_Wall, true, true);
        tintTempleStone(wm);
        wm.position.set(w.x, 0, w.z);
        addContactShadow(wm, 1.48, 0.88, 0.041);
        propsGroup.add(wm);
      }
    }

    for (const item of isletMeshes) {
      if (byName.Prop_Tree) {
        const t1 = cloneWithUniqueMaterials(byName.Prop_Tree, false, false);
        t1.position.set(-1.5, 0.0, 0.7); t1.scale.setScalar(1.65); t1.rotation.y = item.seed;
        item.g.add(t1);
        const t2 = cloneWithUniqueMaterials(byName.Prop_Tree, false, false);
        t2.position.set(1.7, 0.0, -0.8); t2.scale.setScalar(1.30); t2.rotation.y = item.seed + 1.8;
        item.g.add(t2);
      }
      if (byName.Prop_Crystal) {
        const c1 = cloneWithUniqueMaterials(byName.Prop_Crystal, false, false);
        c1.position.set(0.2, 0.0, 1.4); c1.scale.setScalar(1.25);
        item.g.add(c1);
      }
    }
    if (byName.Prop_Crystal) {
      for (const [cx, cz] of [[-18.6, -8.5], [18.6, -8.5], [-18.6, 8.5], [18.6, 8.5], [-9.2, -18.6], [9.2, -18.6]]) {
        const c = cloneWithUniqueMaterials(byName.Prop_Crystal, true, false);
        c.position.set(cx, 0, cz); c.scale.setScalar(1.15);
        propsGroup.add(c);
      }
    }
  }

  function loadModel(key) {
    if (modelCache.has(key)) return Promise.resolve(modelCache.get(key));
    if (loadingMap.has(key)) return loadingMap.get(key);
    const p = new Promise((resolve, reject) => {
      loader.load(
        `assets/models/${key}.gltf`,
        (gltf) => {
          modelCache.set(key, gltf.scene);
          loadingMap.delete(key);
          if (key === 'env_props') placeArenaProps(gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        (err) => { loadingMap.delete(key); reject(err); },
      );
    });
    loadingMap.set(key, p);
    return p;
  }
  loadModel('env_props').catch(() => {});

  function setWorld(worldId) {
    const w = WORLDS[worldId % WORLDS.length] || WORLDS[0];
    activeWorld = w;
    scene.fog = new Fog(w.fogCol, w.fogNear, w.fogFar);
    floorMat.color.setHex(w.deckTint);
    daisOuterMat.color.setHex(w.deckTint);
    daisInnerMat.color.setHex(worldId === 1 ? 0x66525c : (worldId === 2 ? 0x8ea8ba : 0x9c8e7a));
    seaMat.color.setHex(w.seaCol);
    seaMat.emissive.setHex(w.seaEmit);
    medallionMat.color.setHex(w.accentHex);
    medallionMat.emissive.setHex(w.accentHex);
    centerGlowMat.color.setHex(w.accentHex);
    isletTopMat.color.setHex(worldId === 1 ? 0x5c2c34 : (worldId === 2 ? 0x8be4ff : 0x5cc252));
    shrubMat.color.setHex(worldId === 1 ? 0x5c2b28 : (worldId === 2 ? 0x56c2e8 : 0x4db848));
    shrubHiMat.color.setHex(worldId === 1 ? 0x9c3e26 : (worldId === 2 ? 0x9cf0ff : 0x76d95c));
    foamRingMat.color.setHex(worldId === 1 ? 0xffa838 : 0xe6fbff);
    waterfallMat.color.setHex(worldId === 1 ? 0xff7024 : (worldId === 2 ? 0xc0faff : 0xffffff));
    mistMat.color.setHex(worldId === 1 ? 0xffb880 : 0xe8fbff);
    bannerMat.color.setHex(worldId === 1 ? 0xe83824 : (worldId === 2 ? 0x38d8ff : 0x1ea8e8));
    skyHaloMat.color.setHex(worldId === 1 ? 0xff8a2b : (worldId === 2 ? 0x88f6ff : 0xffdc78));
    ancientStoneRingMat.color.setHex(worldId === 1 ? 0x3e262e : (worldId === 2 ? 0x628ba8 : 0x6f655c));
    ancientRuneGlowMat.color.setHex(worldId === 1 ? 0xff6b24 : (worldId === 2 ? 0x52f8ff : 0x38e8ff));
    rayMat.color.setHex(worldId === 1 ? 0xffa060 : (worldId === 2 ? 0xb8f4ff : 0xfff0b0));
    brazierOuterMat.color.setHex(worldId === 2 ? 0x22e5ff : 0xff7a18);
    brazierInnerMat.color.setHex(worldId === 2 ? 0xe0ffff : 0xfff3a8);
    brazierGlowMat.color.setHex(worldId === 2 ? 0x38f0ff : 0xff9828);
    cloudSpriteMat.color.setHex(worldId === 1 ? 0xffcaa8 : 0xfffaf0);
    pMat.color.setHex(worldId === 1 ? 0xffb366 : (worldId === 2 ? 0xc2f6ff : 0xfff0b8));
    view.setWorldTheme(w);
  }
  setWorld(0);

  // -------------------- Interactive Explosive Magma Barrels --------------------
  const barrels = [];
  function spawnBarrels(positions) {
    clearBarrels();
    positions.forEach((p) => addBarrel(p, false));
  }

  function addBarrel(pos, dropFromSky = false) {
    const mk = () => {
      const g = new Group();
      g.position.set(pos.x, dropFromSky ? 9.5 : 0, pos.z);
      let mesh = null;
      let isFallback = false;
      if (barrelTemplate) {
        mesh = cloneWithUniqueMaterials(barrelTemplate, true, true);
        mesh.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          const mn = (o.material.name || '').toLowerCase();
          if (mn.includes('barrelred')) o.material.color.setHex(0xf23c28);
          else if (mn.includes('barrelhaz')) o.material.color.setHex(0xffd034);
        });
      } else {
        mesh = new Mesh(new CylinderGeometry(0.45, 0.45, 1.1, 12), new MeshStandardMaterial({ color: 0xf23424, roughness: 0.35 }));
        mesh.position.y = 0.55;
        mesh.castShadow = true;
        isFallback = true;
      }
      g.add(mesh);
      // Feathered orange warning halo under magma barrel (NO hard ring!)
      const ringMat = new MeshBasicMaterial({
        map: vfxTex.shock, color: 0xff6b1a, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false,
      });
      const ring = new Mesh(geoQuadFlat, ringMat);
      ring.position.y = 0.044;
      ring.scale.setScalar(0.86);
      g.add(ring);
      barrelGroup.add(g);
      if (dropFromSky) spawnShockRing(new Vector3(pos.x, 0.08, pos.z), 0xff8824, 1.8, 0.42);
      barrels.push({ x: pos.x, z: pos.z, hp: 32, dead: false, group: g, mesh, ringMat, flash: 0, isFallback, dropY: dropFromSky ? 9.5 : 0 });
    };
    if (barrelTemplate) mk();
    else loadModel('env_props').then(mk).catch(mk);
  }

  function getAliveBarrels() {
    return barrels.filter((b) => !b.dead);
  }

  function getAliveBarrelCount() {
    let n = 0;
    for (const b of barrels) if (!b.dead) n += 1;
    return n;
  }

  function detonateBarrelNear(x, z, radius = 5.4) {
    const out = [];
    for (const b of barrels) {
      if (b.dead) continue;
      if (Math.hypot(b.x - x, b.z - z) < radius) {
        explodeBarrel(b);
        out.push({ x: b.x, z: b.z });
      }
    }
    return out;
  }

  function clearBarrels() {
    while (barrelGroup.children.length > 0) barrelGroup.remove(barrelGroup.children[0]);
    for (const b of barrels) b.ringMat?.dispose?.();
    barrels.length = 0;
  }

  // v12 Stylized 3D Volumetric Comic Cloud Explosion (lit 3D sphere cluster — zero flat 2D smoke sprites!)
  function spawnComicExplosion(x, y, z, scale = 1.0, primaryHex = 0xff7a1a) {
    // 1. Tight additive core flash (kept compact so it never washes out silhouettes!)
    const gMat = new SpriteMaterial({ map: vfxTex.glow, color: 0xffe898, transparent: true, opacity: 0.78, blending: AdditiveBlending, depthWrite: false });
    const gSp = new Sprite(gMat);
    gSp.position.set(x, y + 0.25, z);
    gSp.scale.setScalar(2.1 * scale);
    vfxGroup.add(gSp);
    fxList.push({ type: 'flash', mesh: gSp, mat: gMat, life: 0.18, maxLife: 0.18, baseScale: 2.1 * scale });

    // 2. 4-6 crisp 3D lit comic cloud spheres (tighter punchy clusters so Black Hole & characters stay legible!)
    const cloudCols = [primaryHex, 0xff9a24, 0xffc858, 0xc8beb2, 0x8e847b, 0xff6218];
    const count = Math.min(6, Math.max(4, Math.round(4.6 * scale)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const rad = (0.20 + Math.random() * 0.46) * scale;
      const isHot = i < 3;
      const cMat = new MeshStandardMaterial({
        color: cloudCols[i % cloudCols.length],
        emissive: isHot ? primaryHex : 0x221a16,
        emissiveIntensity: isHot ? 0.55 : 0.06,
        roughness: 0.88,
        metalness: 0.0,
        transparent: true,
        opacity: 0.88,
      });
      const puff = new Mesh(geoComicPuff, cMat);
      puff.position.set(x + Math.cos(a) * rad, y + 0.20 + Math.random() * 0.40, z + Math.sin(a) * rad);
      const s0 = (0.30 + Math.random() * 0.22) * scale;
      puff.scale.setScalar(s0);
      vfxGroup.add(puff);
      fxList.push({
        type: 'cloud3d', mesh: puff, mat: cMat, life: 0.34 + Math.random() * 0.18, maxLife: 0.50,
        vx: Math.cos(a) * 2.4 * scale, vy: 1.8 + Math.random() * 1.4, vz: Math.sin(a) * 2.4 * scale, s0, s1: s0 * 1.62,
      });
    }
  }

  function spawnScorchCrater(x, z, scale = 2.2) {
    const mat = new MeshBasicMaterial({
      map: vfxTex.scorch, transparent: true, opacity: 0.88, depthWrite: false,
    });
    const m = new Mesh(geoQuadFlat, mat);
    m.position.set(x, 0.048, z);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.scale.setScalar(scale);
    vfxGroup.add(m);
    fxList.push({ type: 'scorch', mesh: m, mat, life: 6.5, maxLife: 6.5 });
  }

  function explodeBarrel(b) {
    if (!b || b.dead) return;
    b.dead = true;
    barrelGroup.remove(b.group);
    b.ringMat?.dispose?.();
    spawnScorchCrater(b.x, b.z, 2.35);
    spawnComicExplosion(b.x, 0.55, b.z, 1.35, 0xff6b1a);
    spawnShockRing(new Vector3(b.x, 0.14, b.z), 0xff7a18, 5.2, 0.44);
    spawnShockRing(new Vector3(b.x, 0.20, b.z), 0xffe878, 3.4, 0.30);
    spawnDebrisBurst(new Vector3(b.x, 0.7, b.z), 0xffaa28, 12, 9.2, 1.15, 0.48);
    addShake(0.30);
    triggerHitStop(0.032);
  }

  // -------------------- Crisp Tactical Lock-On Reticle (Painted Broken Arcane Arcs!) --------------------
  const lockGroup = new Group();
  lockGroup.visible = false;
  const lockMat = new MeshBasicMaterial({
    map: vfxTex.reticle, color: 0xff4d28, transparent: true, opacity: 0.94, depthWrite: false,
  });
  const lockQuad = new Mesh(geoQuadFlat, lockMat);
  lockGroup.add(lockQuad);
  worldRoot.add(lockGroup);
  let lockTargetEntity = null;
  function setLockTarget(entity) { lockTargetEntity = entity || null; }

  // -------------------- Stylized Hero Hover-Vanguard Mech --------------------
  const heroGroup = new Group();
  const heroTiltPivot = new Group();
  heroGroup.add(heroTiltPivot);
  worldRoot.add(heroGroup);

  // v13 Sleek Low-Saturation Dual-Arc Segmented Tactical Ring + Translucent 3D Hemisphere Shield Dome under Hero
  const geoHeroArc = new TorusGeometry(1.0, 0.028, 6, 22, Math.PI * 0.74);
  geoHeroArc.rotateX(Math.PI / 2);
  const geoHeroTick = new BoxGeometry(0.14, 0.025, 0.045);
  const heroRingMat = new MeshBasicMaterial({
    color: 0x38d8f0, transparent: true, opacity: 0.56, blending: AdditiveBlending, depthWrite: false,
  });
  const heroRing = new Group();
  const hArc1 = new Mesh(geoHeroArc, heroRingMat);
  const hArc2 = new Mesh(geoHeroArc, heroRingMat); hArc2.rotation.y = Math.PI;
  heroRing.add(hArc1, hArc2);
  for (let ti = 0; ti < 4; ti++) {
    const ta = ti * Math.PI * 0.5 + Math.PI * 0.37;
    const tk = new Mesh(geoHeroTick, heroRingMat);
    tk.position.set(Math.cos(ta) * 1.05, 0, Math.sin(ta) * 1.05);
    tk.rotation.y = -ta;
    heroRing.add(tk);
  }
  heroRing.position.y = 0.075;
  heroRing.scale.setScalar(0.92);
  const heroSoftGlowMat = new MeshBasicMaterial({
    map: vfxTex.glow, color: 0x22d4ee, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false,
  });
  const heroSoftGlow = new Mesh(geoQuadFlat, heroSoftGlowMat);
  heroSoftGlow.position.y = 0.046;
  heroSoftGlow.scale.setScalar(1.15);
  const heroDomeMat = new MeshBasicMaterial({
    color: 0xffc638, transparent: true, opacity: 0.08, blending: AdditiveBlending, depthWrite: false,
  });
  const heroDome = new Mesh(geoHemiDome, heroDomeMat);
  heroDome.position.y = 0.04;
  heroDome.scale.setScalar(1.48);
  heroDome.visible = false;
  addContactShadow(heroGroup, 0.92, 0.92, 0.041);
  heroGroup.add(heroRing, heroSoftGlow, heroDome);

  // Twin Glowing Jetpack Thruster Exhaust Cones + Soft Additive Thruster Blooms
  const thrusterMat = new MeshBasicMaterial({ color: 0x22eeff, transparent: true, opacity: 0.88, blending: AdditiveBlending, depthWrite: false });
  const thrusterGeo = new ConeGeometry(0.075, 0.44, 7);
  thrusterGeo.rotateX(Math.PI);
  const thrusterPivot = new Group();
  const thrustL = new Mesh(thrusterGeo, thrusterMat); thrustL.position.set(-0.18, -0.30, 0.20); thrustL.rotation.x = 0.38;
  const thrustR = new Mesh(thrusterGeo, thrusterMat); thrustR.position.set( 0.18, -0.30, 0.20); thrustR.rotation.x = 0.38;
  const thrustGlowMat = new SpriteMaterial({ map: vfxTex.glow, color: 0x22eeff, transparent: true, opacity: 0.48, blending: AdditiveBlending, depthWrite: false });
  const thrustGlow = new Sprite(thrustGlowMat); thrustGlow.position.set(0, -0.32, 0.24); thrustGlow.scale.setScalar(0.82);
  thrusterPivot.add(thrustL, thrustR, thrustGlow);

  // v14.2 Sleek Razor-Sharp 3D Crescent Blade-Slash Arcs (no muddy yellow floor pancake!)
  const sawArcGroup = new Group();
  sawArcGroup.visible = false;
  const sawOrbitMat = new MeshBasicMaterial({
    color: 0xffc838, vertexColors: true, transparent: true, opacity: 0.46, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
  });
  const sawArc1 = new Mesh(geoSlashArc3D, sawOrbitMat); sawArc1.rotation.z = 0.12;
  const sawArc2 = new Mesh(geoSlashArc3D, sawOrbitMat); sawArc2.rotation.y = Math.PI; sawArc2.rotation.z = -0.12;
  sawArcGroup.add(sawArc1, sawArc2);
  sawArcGroup.position.y = 0.78;
  weaponFxGroup.add(sawArcGroup);

  const muzzleLight = new PointLight(0x28e8ff, 0, 7.5, 1.6);
  muzzleLight.position.set(0, 1.05, -0.95);
  heroGroup.add(muzzleLight);

  // Holographic Twin Clone Mecha (spawned by Capture Shrine Blessing!)
  const cloneGroup = new Group();
  cloneGroup.visible = false;
  const cloneRingMat = new MeshBasicMaterial({
    map: vfxTex.shock, color: 0x38f6ff, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false,
  });
  const cloneRing = new Mesh(geoQuadFlat, cloneRingMat);
  cloneRing.position.y = 0.04; cloneRing.scale.setScalar(0.85);
  cloneGroup.add(cloneRing);
  worldRoot.add(cloneGroup);
  let cloneAngle = 0;

  let heroLoaded = false;
  let heroRoot = null;
  let heroParts = {
    pelvis: null, thighL: null, thighR: null, shinL: null, shinR: null,
    torso: null, head: null, armL: null, armR: null, forearmL: null, forearmR: null, pod: null,
  };
  let heroRunPhase = 0;
  let prevHeroJumpY = 0;
  let heroLandSlamT = 0;
  let activeSkinId = 'vanguard';
  let heroX = 0;
  let heroZ = 4.6;
  let heroVx = 0;
  let heroVz = 0;
  let heroAimYaw = 0;
  let heroDisplayAimYaw = 0;
  let heroMoveYaw = 0;
  let heroDashingFlag = false;
  let heroFeverFlag = false;
  let heroJumpY = 0;
  let heroGiantFlag = false;
  let heroCurrentScale = 1.0;
  let heroCloneActive = false;
  let heroTimeFreezeFlag = false;
  let recoilL = 0;
  let recoilR = 0;
  let altArm = false;
  let heroSquash = 0;
  let dashGhostTimer = 0;
  let skateSparkTimer = 0;
  let rigFeedMode = false;
  let hitStopTimer = 0;
  let slowMoTimer = 0;
  let shakeMag = 0;
  let camZoomOffset = 0;

  function applyHeroSkin(skinId) {
    activeSkinId = skinId || 'vanguard';
    const sk = MECH_SKINS.find((s) => s.id === activeSkinId) || MECH_SKINS[0];
    heroRingMat.color.setHex(sk.glow);
    heroSoftGlowMat.color.setHex(sk.glow);
    thrusterMat.color.setHex(sk.glow);
    thrustGlowMat.color.setHex(sk.glow);
    muzzleLight.color.setHex(sk.glow);
    if (!heroRoot) return;
    heroRoot.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        const mn = mat.name || '';
        if (mn.includes('Ceramic')) mat.color.setHex(sk.primary);
        else if (mn.includes('Cobalt')) mat.color.setHex(sk.secondary);
        else if (mn.includes('Cyan') || mn.includes('Flame')) {
          mat.color.setHex(sk.glow);
          if (mat.emissive) mat.emissive.setHex(sk.glow);
        }
        if (mat.userData?.rimUniforms) mat.userData.rimUniforms.uRimCol.value.setHex(sk.glow);
      }
    });
  }

  loadModel('hero_mecha').then((tpl) => {
    if (heroLoaded) return;
    heroLoaded = true;
    const m = cloneWithUniqueMaterials(tpl, true, false, { color: 0x48e8ff, power: 2.8, strength: 0.44 });
    m.traverse((o) => {
      if (o.name === 'Part_Pelvis' || o.name === 'Part_Base') heroParts.pelvis = o;
      else if (o.name === 'Part_Thigh_L') heroParts.thighL = o;
      else if (o.name === 'Part_Thigh_R') heroParts.thighR = o;
      else if (o.name === 'Part_Shin_L') heroParts.shinL = o;
      else if (o.name === 'Part_Shin_R') heroParts.shinR = o;
      else if (o.name === 'Part_Torso') heroParts.torso = o;
      else if (o.name === 'Part_Head') heroParts.head = o;
      else if (o.name === 'Part_Arm_L') heroParts.armL = o;
      else if (o.name === 'Part_Arm_R') heroParts.armR = o;
      else if (o.name === 'Part_Forearm_L') heroParts.forearmL = o;
      else if (o.name === 'Part_Forearm_R') heroParts.forearmR = o;
      else if (o.name === 'Part_BackPod') heroParts.pod = o;
    });
    if (heroParts.pelvis) heroParts.pelvisRestY = heroParts.pelvis.position.y;
    if (heroParts.torso) heroParts.torsoRestY = heroParts.torso.position.y;
    if (heroParts.forearmL) heroParts.forearmLRestZ = heroParts.forearmL.position.z;
    if (heroParts.forearmR) heroParts.forearmRRestZ = heroParts.forearmR.position.z;
    if (heroParts.pod) heroParts.pod.add(thrusterPivot);
    else if (heroParts.torso) heroParts.torso.add(thrusterPivot);
    else m.add(thrusterPivot);
    heroTiltPivot.add(m);
    heroRoot = m;
    applyHeroSkin(activeSkinId);

    // Build translucent glowing Holographic Twin Clone mesh from hero template
    const cm = cloneWithUniqueMaterials(tpl, false, false);
    cm.scale.setScalar(0.84);
    cm.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      o.material.color.setHex(0x52f4ff);
      if (o.material.emissive) { o.material.emissive.setHex(0x18d8ff); o.material.emissiveIntensity = 0.72; }
      o.material.transparent = true;
      o.material.opacity = 0.78;
    });
    cloneGroup.add(cm);
  }).catch((err) => console.warn('[stage] hero load err', err));

  function setRigMode(isFeed) { rigFeedMode = !!isFeed; }

  function setHeroState(x, z, vx, vz, aimYaw, dashing = false, fever = false, extras = null) {
    heroX = x; heroZ = z; heroVx = vx; heroVz = vz; heroAimYaw = aimYaw; heroDashingFlag = !!dashing; heroFeverFlag = !!fever;
    heroJumpY = extras?.jumpY || 0;
    heroGiantFlag = !!extras?.giant;
    heroCloneActive = !!extras?.clone;
    heroTimeFreezeFlag = !!extras?.timeFreeze;
    if (dashing && dashGhostTimer <= 0) {
      dashGhostTimer = 0.055;
      spawnDashAfterimage();
    }
  }

  function getClonePos() {
    if (!heroCloneActive || !cloneGroup.visible) return null;
    return { x: cloneGroup.position.x, y: 0.95, z: cloneGroup.position.z };
  }

  // Dash Bullet-Parry: slices incoming enemy projectiles and reflects them as piercing golden homing super-bolts!
  function parryEnemyProjectiles(x, z, radius = 2.5, reflectDmg = 115) {
    let count = 0;
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = enemyProjectiles[i];
      if (ep.lob) continue;
      if (Math.hypot(ep.x - x, ep.z - z) < radius) {
        count += 1;
        const spd = Math.max(0.01, Math.hypot(ep.vx, ep.vz));
        const rx = -ep.vx / spd;
        const rz = -ep.vz / spd;
        spawnImpactSpark(new Vector3(ep.x, ep.y, ep.z), 0xffe066, true);
        spawnPlayerBolt(new Vector3(ep.x, 0.92, ep.z), rx, rz, 24.5, reflectDmg, 0xffd138, 2, 1.45, true);
        vfxGroup.remove(ep.mesh); ep.outerMat?.dispose?.(); ep.coreMat?.dispose?.();
        enemyProjectiles.splice(i, 1);
      }
    }
    if (count > 0) {
      spawnShockRing(new Vector3(x, 0.35, z), 0xffe066, 3.8, 0.30);
      addShake(0.18);
      triggerHitStop(0.032);
    }
    return count;
  }

  function clearEnemyProjectiles() {
    let cleared = 0;
    for (const ep of enemyProjectiles) {
      spawnImpactSpark(new Vector3(ep.x, ep.y, ep.z), 0xffe066, false);
      vfxGroup.remove(ep.mesh); ep.outerMat?.dispose?.(); ep.coreMat?.dispose?.();
      cleared += 1;
    }
    enemyProjectiles.length = 0;
    return cleared;
  }

  function countNearEnemyProjectiles(x, z, radius = 1.65) {
    let n = 0;
    for (const ep of enemyProjectiles) {
      if (!ep.lob && Math.hypot(ep.x - x, ep.z - z) < radius) n += 1;
    }
    return n;
  }

  // v12 True 3D Semi-Transparent Mecha Silhouette Dash Afterimage + Sharp 3D Speed Cone (zero flat ground strip!)
  function spawnDashAfterimage() {
    const sk = MECH_SKINS.find((s) => s.id === activeSkinId) || MECH_SKINS[0];
    const col = heroFeverFlag ? 0xffd138 : sk.glow;
    const spd = Math.hypot(heroVx, heroVz);
    const dirX = spd > 0.2 ? heroVx / spd : -Math.sin(heroDisplayAimYaw);
    const dirZ = spd > 0.2 ? heroVz / spd : -Math.cos(heroDisplayAimYaw);

    if (heroRoot) {
      const ghostMat = new MeshBasicMaterial({
        color: col, transparent: true, opacity: 0.38, depthWrite: false,
      });
      const ghost = heroRoot.clone(true);
      ghost.traverse((o) => {
        if (o.isMesh) {
          o.material = ghostMat;
          o.castShadow = false;
          o.receiveShadow = false;
        } else if (o.isSprite) {
          o.visible = false;
        }
      });
      ghost.position.set(heroX - dirX * 0.58, heroTiltPivot.position.y, heroZ - dirZ * 0.58);
      ghost.scale.copy(heroTiltPivot.scale);
      ghost.rotation.copy(heroTiltPivot.rotation);
      vfxGroup.add(ghost);
      fxList.push({ type: 'ribbon', mesh: ghost, mat: ghostMat, life: 0.22, maxLife: 0.22 });
    }
    // Sleek 3D speed cone behind dash
    const coneMat = new MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.36, blending: AdditiveBlending, depthWrite: false,
    });
    const cone = new Mesh(geoTrailCone, coneMat);
    cone.position.set(heroX - dirX * 0.85, 0.82, heroZ - dirZ * 0.85);
    cone.rotation.y = Math.atan2(-dirX, -dirZ);
    cone.scale.set(2.4, 2.4, 2.2);
    vfxGroup.add(cone);
    fxList.push({ type: 'ribbon', mesh: cone, mat: coneMat, life: 0.20, maxLife: 0.20 });
  }

  // Crisp 4-Point Anisotropic Starburst Muzzle Flash (NO octahedron cube!)
  function spawnMuzzleFlash(elemHex, power = 1.0) {
    const fwdX = -Math.sin(heroDisplayAimYaw);
    const fwdZ = -Math.cos(heroDisplayAimYaw);
    const side = altArm ? -0.44 : 0.44;
    const sideX = Math.cos(heroDisplayAimYaw) * side;
    const sideZ = -Math.sin(heroDisplayAimYaw) * side;
    const mx = heroX + fwdX * 0.96 + sideX;
    const mz = heroZ + fwdZ * 0.96 + sideZ;

    const sMat = new SpriteMaterial({
      map: vfxTex.muzzle, color: elemHex, transparent: true, opacity: 0.92, blending: AdditiveBlending, depthWrite: false,
      rotation: Math.random() * Math.PI,
    });
    const star = new Sprite(sMat);
    star.position.set(mx, 0.92, mz);
    star.scale.setScalar(0.92 * power);
    vfxGroup.add(star);
    fxList.push({ type: 'flash', mesh: star, mat: sMat, life: 0.085, maxLife: 0.085, baseScale: 0.92 * power });
  }

  // Stylized Tiny 3D Comic Dust Puff at Hero Boots (clean lit 3D sphere!)
  function spawnDustPuff(x, z) {
    const mat = new MeshStandardMaterial({ color: 0xe6d8c0, roughness: 0.95, metalness: 0.0, transparent: true, opacity: 0.68 });
    const sp = new Mesh(geoComicPuff, mat);
    sp.position.set(x + (Math.random() - 0.5) * 0.34, 0.14, z + (Math.random() - 0.5) * 0.34);
    sp.scale.setScalar(0.24);
    vfxGroup.add(sp);
    fxList.push({ type: 'cloud3d', mesh: sp, mat, life: 0.32, maxLife: 0.32, vx: 0, vy: 0.75, vz: 0, s0: 0.22, s1: 0.52 });
  }

  function triggerHeroShot(elemHex = 0x22e5ff, power = 1.0) {
    altArm = !altArm;
    if (altArm) recoilL = Math.min(0.28, recoilL + 0.18 * power);
    else recoilR = Math.min(0.28, recoilR + 0.18 * power);
    muzzleLight.color.setHex(elemHex);
    muzzleLight.intensity = 6.0 * power;
    spawnMuzzleFlash(elemHex, power);
    shakeMag = Math.max(shakeMag, 0.05 * power);
  }

  function triggerHeroDashFx() {
    const sk = MECH_SKINS.find((s) => s.id === activeSkinId) || MECH_SKINS[0];
    const col = heroFeverFlag ? 0xffd138 : sk.glow;
    heroSquash = -0.24;
    spawnShockRing(new Vector3(heroX, 0.14, heroZ), col, 3.6, 0.34);
    spawnDebrisBurst(new Vector3(heroX, 0.5, heroZ), col, 7, 6.2, 0.85, 0.28);
    spawnDustPuff(heroX, heroZ);
    addShake(0.14);
  }

  function addShake(amount) { shakeMag = Math.max(shakeMag, Math.min(0.40, amount)); }
  function triggerHitStop(sec = 0.028) { hitStopTimer = Math.max(hitStopTimer, sec); }
  function triggerSlowMo(sec = 0.42) { slowMoTimer = Math.max(slowMoTimer, sec); }

  // -------------------- Real 3D Roguelike Weapon Visuals --------------------
  const sawNodes = [];
  const droneNodes = [];
  let sawCount = 0;
  let sawSuperState = false;
  let sawAngle = 0;
  let droneCount = 0;
  let droneSuperState = false;
  let droneAngle = 0;

  function disposeGroupResources(group) {
    if (!group) return;
    group.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry !== geoSawDisc && o.geometry !== geoSawTooth) {
        o.geometry.dispose?.();
      }
      if ((o.isMesh || o.isSprite) && o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose?.());
        else o.material.dispose?.();
      }
    });
  }

  function makeSawbladeMesh(isSuper) {
    const g = new Group();
    const discMat = new MeshBasicMaterial({ color: isSuper ? 0xff6218 : 0xffbe2b });
    const coreMat = new MeshBasicMaterial({ color: 0xffffff });
    const disc = new Mesh(geoSawDisc, discMat);
    const core = new Mesh(new CylinderGeometry(0.16, 0.16, 0.08, 10), coreMat);
    const halo = new Sprite(new SpriteMaterial({ map: vfxTex.glow, color: isSuper ? 0xff6218 : 0xffbe2b, transparent: true, opacity: 0.65, blending: AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(1.45);
    g.add(disc, core, halo);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const t = new Mesh(geoSawTooth, discMat);
      t.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
      t.rotation.y = -a + 0.3;
      g.add(t);
    }
    g.scale.setScalar(isSuper ? 1.18 : 0.90);
    return g;
  }

  function makeWingmanDroneMesh(isSuper) {
    const g = new Group();
    const body = new Mesh(new SphereGeometry(0.24, 12, 8), new MeshStandardMaterial({ color: isSuper ? 0xffc838 : 0xf2f7ff, metalness: 0.45, roughness: 0.25 }));
    const ring = new Mesh(new TorusGeometry(0.32, 0.04, 6, 16), new MeshBasicMaterial({ color: isSuper ? 0xff8818 : 0x42f58d }));
    ring.rotation.x = Math.PI / 2;
    const halo = new Sprite(new SpriteMaterial({ map: vfxTex.glow, color: isSuper ? 0xffae2b : 0x42f58d, transparent: true, opacity: 0.48, blending: AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(1.1);
    g.add(body, ring, halo);
    return g;
  }

  function syncOrbitingWeapons(saws, sawSuper, drones, droneSuper) {
    const nextSawSuper = !!sawSuper;
    const nextDroneSuper = !!droneSuper;
    if (sawCount !== saws || sawSuperState !== nextSawSuper) {
      for (const n of sawNodes) { weaponFxGroup.remove(n); disposeGroupResources(n); }
      sawNodes.length = 0;
      sawCount = saws;
      sawSuperState = nextSawSuper;
      for (let i = 0; i < saws; i++) {
        const m = makeSawbladeMesh(nextSawSuper);
        weaponFxGroup.add(m);
        sawNodes.push(m);
      }
    }
    sawArcGroup.visible = sawCount > 0;
    sawOrbitMat.color.setHex(nextSawSuper ? 0xff6218 : 0xffc838);
    if (droneCount !== drones || droneSuperState !== nextDroneSuper) {
      for (const n of droneNodes) { weaponFxGroup.remove(n); disposeGroupResources(n); }
      droneNodes.length = 0;
      droneCount = drones;
      droneSuperState = nextDroneSuper;
      for (let i = 0; i < drones; i++) {
        const m = makeWingmanDroneMesh(nextDroneSuper);
        weaponFxGroup.add(m);
        droneNodes.push(m);
      }
    }
  }

  function getSawPositions() { return sawNodes.map((n) => ({ x: n.position.x, z: n.position.z })); }
  function getDronePositions() { return droneNodes.map((n) => ({ x: n.position.x, y: n.position.y, z: n.position.z })); }

  // Subtle Feathered Aim Sightline connecting Hero to auto-aimed target
  const aimLineMat = new MeshBasicMaterial({
    map: vfxTex.beam, color: 0x38f0ff, transparent: true, opacity: 0.26, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
  });
  const aimLineMesh = new Mesh(geoUnitPlane, aimLineMat);
  aimLineMesh.rotation.x = -Math.PI / 2;
  aimLineMesh.visible = false;
  worldRoot.add(aimLineMesh);

  // -------------------- Projectiles, Feathered Lightning, Sparks, Explosions, Orbs --------------------
  const fxList = [];
  const playerBolts = [];
  const enemyProjectiles = [];
  const flamePatches = [];
  const xpOrbs = [];
  const healOrbs = [];
  const magnetOrbs = [];
  const chestOrbs = [];
  const supplyPods = [];
  const blackHoles = [];
  const dyingList = [];

  const boltCoreMat = new MeshBasicMaterial({ color: 0xffffff });
  function spawnPlayerBolt(fromPos, dirX, dirZ, speed, dmg, hex, pierce = 0, scale = 1.0, homing = false) {
    const g = new Group();
    g.position.copy(fromPos);
    g.scale.setScalar(scale);
    g.rotation.y = Math.atan2(-dirX, -dirZ);
    const mat = new MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.94 });
    const outer = new Mesh(homing ? geoMissile : geoBolt, mat);
    outer.scale.set(1.32, 1.32, 1.18);
    const core = new Mesh(homing ? geoMissile : geoBolt, boltCoreMat);
    core.scale.set(0.68, 0.68, 0.90);
    // True 3D Volumetric Tapered Energy Trail Cone (replaces flat 2D plane trail!)
    const trailMat = new MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false,
    });
    const trail = new Mesh(geoTrailCone, trailMat);
    trail.position.set(0, 0, 0.62);
    trail.scale.set(homing ? 1.25 : 0.85, homing ? 1.25 : 0.85, homing ? 1.22 : 1.0);
    const haloMat = new SpriteMaterial({ map: vfxTex.glow, color: hex, transparent: true, opacity: 0.68, blending: AdditiveBlending, depthWrite: false });
    const halo = new Sprite(haloMat);
    halo.scale.setScalar(0.92);
    g.add(outer, core, trail, halo);
    vfxGroup.add(g);
    const bolt = {
      mesh: g, mat, trailMat, haloMat, x: fromPos.x, y: fromPos.y, z: fromPos.z,
      vx: dirX * speed, vz: dirZ * speed, speed, dmg, hex, pierce, homing,
      life: homing ? 2.4 : 1.15, hitIds: new Set(), dead: false, smokeCd: 0,
    };
    playerBolts.push(bolt);
    return bolt;
  }

  // Feathered Crossed Energy Ribbon Tracer (for Chain Lightning & Drone Lasers — ZERO rigid cylinders!)
  function spawnTracer(fromWorld, toWorld, hex, width = 0.24, life = 0.16) {
    const dir = toWorld.clone().sub(fromWorld);
    const len = dir.length();
    if (len < 0.05) return;
    const g = new Group();
    const mat = new MeshBasicMaterial({
      map: vfxTex.beam, color: hex, transparent: true, opacity: 0.96, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
    });
    const p1 = new Mesh(geoBeamPlaneH, mat);
    p1.scale.set(width * 2.6, 1, len * 1.12);
    const p2 = new Mesh(geoBeamPlaneV, mat);
    p2.scale.set(1, width * 2.6, len * 1.12);
    g.add(p1, p2);
    g.position.copy(fromWorld).add(toWorld).multiplyScalar(0.5);
    g.lookAt(toWorld);
    vfxGroup.add(g);
    fxList.push({ type: 'ribbon', mesh: g, mat, life, maxLife: life });
  }

  function spawnLightningChain(points, hex = 0xb47bff) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const segs = 4;
      let prev = a.clone();
      for (let s = 1; s <= segs; s++) {
        const k = s / segs;
        const nxt = a.clone().lerp(b, k);
        if (s < segs) {
          nxt.x += (Math.random() - 0.5) * 0.72;
          nxt.y += (Math.random() - 0.5) * 0.42;
          nxt.z += (Math.random() - 0.5) * 0.72;
        }
        spawnTracer(prev, nxt, hex, 0.22, 0.20);
        spawnTracer(prev, nxt, 0xffffff, 0.09, 0.15);
        prev = nxt;
      }
      // Crisp electric starburst flash at each target node!
      const sMat = new SpriteMaterial({ map: vfxTex.muzzle, color: hex, transparent: true, opacity: 0.92, blending: AdditiveBlending, depthWrite: false, rotation: Math.random() * 3 });
      const sp = new Sprite(sMat);
      sp.position.copy(b);
      sp.scale.setScalar(1.35);
      vfxGroup.add(sp);
      fxList.push({ type: 'flash', mesh: sp, mat: sMat, life: 0.16, maxLife: 0.16, baseScale: 1.35 });
    }
  }

  function spawnFlamePatch(x, z, radius, dmgPerSec, life = 3.2) {
    const g = new Group();
    g.position.set(x, 0.052, z);
    const mat = new MeshBasicMaterial({
      map: vfxTex.scorch, color: 0xff8838, transparent: true, opacity: 0.78, depthWrite: false,
    });
    const disc = new Mesh(geoQuadFlat, mat);
    disc.scale.setScalar(radius * 1.15);
    const f1 = new Mesh(geoFlameCone, brazierOuterMat);
    f1.position.set(radius * 0.24, 0.24, -radius * 0.20); f1.scale.setScalar(0.45);
    const f2 = new Mesh(geoFlameCone, brazierInnerMat);
    f2.position.set(-radius * 0.24, 0.20, radius * 0.18); f2.scale.setScalar(0.36);
    g.add(disc, f1, f2);
    vfxGroup.add(g);
    flamePatches.push({ x, z, radius, dmgPerSec, life, maxLife: life, mesh: g, mat, f1, f2, tick: 0 });
    if (flamePatches.length > 20) {
      const old = flamePatches.shift();
      vfxGroup.remove(old.mesh); old.mat.dispose();
    }
  }

  // v12 Crisp 3D Elongated Spark Shards (solid 3D faceted needles — zero flat planes!)
  function spawnDebrisBurst(pos, hex, count = 8, speed = 6.5, scale = 0.85, life = 0.36) {
    const n = Math.min(12, count);
    for (let i = 0; i < n; i++) {
      const mat = new MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff6d6 : hex, transparent: true, opacity: 0.95,
      });
      const m = new Mesh(geoSparkShard, mat);
      m.position.copy(pos);
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.75);
      const vx = Math.cos(ang) * sp;
      const vy = 2.8 + Math.random() * 3.8;
      const vz = Math.sin(ang) * sp;
      m.scale.setScalar(0.75 * scale);
      m.rotation.set(-0.35, Math.atan2(vx, vz), 0);
      vfxGroup.add(m);
      fxList.push({
        type: 'spark', mesh: m, mat, life: life * (0.72 + Math.random() * 0.45), maxLife: life,
        vel: new Vector3(vx, vy, vz),
      });
    }
  }

  function spawnShockRing(pos, hex, maxScale = 3.5, life = 0.34) {
    const mat = new MeshBasicMaterial({
      map: vfxTex.shock, color: hex, transparent: true, opacity: 0.94, blending: AdditiveBlending, depthWrite: false,
    });
    const m = new Mesh(geoQuadFlat, mat);
    m.position.set(pos.x, Math.max(0.066, pos.y), pos.z);
    m.scale.setScalar(0.35);
    m.rotation.y = Math.random() * Math.PI * 2;
    vfxGroup.add(m);
    fxList.push({ type: 'ring', mesh: m, mat, life, maxLife: life, maxScale });
  }

  // True 3D Volumetric Orbital Meteor Strike (solid molten 3D asteroid rock + feathered plasma beam + torus shock!)
  function spawnMeteorStrike(targetX, targetZ) {
    const g = new Group();
    g.position.set(targetX, 0, targetZ);
    const mat = new MeshBasicMaterial({
      map: vfxTex.beam, color: 0xff7820, transparent: true, opacity: 0.46, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
    });
    const coreMat = new MeshBasicMaterial({
      map: vfxTex.beam, color: 0xffe498, transparent: true, opacity: 0.56, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
    });
    const rockMat = new MeshStandardMaterial({
      color: 0x382018, emissive: 0xff5a18, emissiveIntensity: 0.85, roughness: 0.62, metalness: 0.18,
    });
    const colOuter = new Mesh(geoMagmaCol, mat);
    colOuter.position.y = 8.5; colOuter.scale.set(0.95, 2.05, 0.95);
    const colCore = new Mesh(geoMagmaCol, coreMat);
    colCore.position.y = 8.5; colCore.scale.set(0.34, 2.05, 0.34);
    const meteorRock = new Mesh(geoRockChunk, rockMat);
    meteorRock.position.y = 0.72; meteorRock.scale.setScalar(2.35);
    meteorRock.rotation.set(0.5, 0.8, 0.3);
    const ring1 = new Mesh(geoTorusRing, coreMat);
    ring1.position.y = 1.0; ring1.scale.setScalar(2.0);
    g.add(colOuter, colCore, meteorRock, ring1);
    vfxGroup.add(g);
    fxList.push({ type: 'pillar', mesh: g, mat, fillMat: coreMat, rockMat, life: 0.46, maxLife: 0.46 });

    spawnScorchCrater(targetX, targetZ, 2.5);
    spawnComicExplosion(targetX, 0.55, targetZ, 1.15, 0xff7818);
    spawnShockRing(new Vector3(targetX, 0.14, targetZ), 0xff8824, 5.2, 0.48);
    spawnShockRing(new Vector3(targetX, 0.22, targetZ), 0xffe490, 3.0, 0.30);
    spawnDebrisBurst(new Vector3(targetX, 0.7, targetZ), 0xffb838, 10, 9.2, 1.05, 0.46);
    addShake(0.28);
  }

  // Feathered Boss/Mortar Landing Telegraph with Smooth Fill-Up Core!
  function spawnTelegraphRing(x, z, radius, life) {
    const g = new Group();
    g.position.set(x, 0.058, z);
    const ringMat = new MeshBasicMaterial({
      map: vfxTex.shock, color: 0xff2842, transparent: true, opacity: 0.88, depthWrite: false,
    });
    const border = new Mesh(geoQuadFlat, ringMat);
    border.scale.setScalar(radius);
    const fillMat = new MeshBasicMaterial({
      map: vfxTex.glow, color: 0xff2842, transparent: true, opacity: 0.46, depthWrite: false,
    });
    const inner = new Mesh(geoQuadFlat, fillMat);
    inner.scale.setScalar(0.12);
    g.add(border, inner);
    vfxGroup.add(g);
    fxList.push({ type: 'telegraph', mesh: g, mat: ringMat, fillMat, inner, radius, life, maxLife: life });
  }

  // Feathered Red Dash-Lane Danger Strip (uses beam_streak so edges soften nicely!)
  function spawnDashLane(x, z, dirX, dirZ, length, life) {
    const mat = new MeshBasicMaterial({
      map: vfxTex.beam, color: 0xff2848, transparent: true, opacity: 0.65, side: DoubleSide, depthWrite: false,
    });
    const plane = new Mesh(geoLane, mat);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = -Math.atan2(dirX, dirZ);
    plane.scale.set(1.45, length, 1);
    plane.position.set(x + dirX * (length * 0.5), 0.056, z + dirZ * (length * 0.5));
    vfxGroup.add(plane);
    fxList.push({ type: 'ribbon', mesh: plane, mat, life, maxLife: life });
  }

  function spawnImpactSpark(pos, hex = 0xffe066, big = false) {
    // Tight crisp 3D torus pop + flying 3D spark shards (never muddies enemy silhouette with big white bloom!)
    const ringMat = new MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.88, blending: AdditiveBlending, depthWrite: false,
    });
    const ring = new Mesh(geoTorusRing, ringMat);
    ring.position.set(pos.x, Math.max(0.28, pos.y), pos.z);
    ring.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
    ring.scale.setScalar(0.22);
    vfxGroup.add(ring);
    fxList.push({ type: 'ring', mesh: ring, mat: ringMat, life: big ? 0.18 : 0.12, maxLife: big ? 0.18 : 0.12, maxScale: big ? 1.35 : 0.72 });
    spawnDebrisBurst(pos, hex, big ? 7 : 4, big ? 7.6 : 5.2, big ? 0.85 : 0.55, big ? 0.28 : 0.18);
  }

  function spawnEnemyOrb(fromPos, dirX, dirZ, speed, dmg, color = 0xff3b52) {
    const g = new Group();
    g.position.copy(fromPos);
    const outerMat = new SpriteMaterial({ map: vfxTex.glow, color, transparent: true, opacity: 0.90, blending: AdditiveBlending, depthWrite: false });
    const outer = new Sprite(outerMat); outer.scale.setScalar(0.95);
    const coreMat = new MeshBasicMaterial({ color: 0xfff8dc });
    const core = new Mesh(geoSphere, coreMat); core.scale.setScalar(0.16);
    g.add(outer, core);
    vfxGroup.add(g);
    enemyProjectiles.push({
      mesh: g, outerMat, coreMat, x: fromPos.x, y: fromPos.y, z: fromPos.z,
      vx: dirX * speed, vz: dirZ * speed, dmg, life: 3.4, dead: false, lob: false,
    });
  }

  function spawnMortarLob(fromPos, tx, tz, flightTime, dmg, color = 0x52ff5a) {
    const g = new Group();
    g.position.copy(fromPos);
    const outerMat = new MeshBasicMaterial({ color });
    const outer = new Mesh(geoSphere, outerMat); outer.scale.setScalar(0.26);
    const haloMat = new SpriteMaterial({ map: vfxTex.glow, color, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false });
    const halo = new Sprite(haloMat); halo.scale.setScalar(0.95);
    g.add(outer, halo);
    vfxGroup.add(g);
    spawnTelegraphRing(tx, tz, 1.95, flightTime);
    enemyProjectiles.push({
      mesh: g, outerMat, coreMat: haloMat,
      sx: fromPos.x, sy: fromPos.y, sz: fromPos.z,
      tx, tz, x: fromPos.x, y: fromPos.y, z: fromPos.z,
      age: 0, flightTime, dmg, life: flightTime + 0.05, dead: false, lob: true,
    });
  }

  function spawnXpOrb(pos, value = 14, isGold = false) {
    const g = new Group();
    g.position.set(pos.x, Math.max(0.45, pos.y), pos.z);
    const col = isGold ? 0xffd138 : 0x38f084;
    const mat = new MeshStandardMaterial({
      color: col, emissive: isGold ? 0xffa812 : 0x16b858, emissiveIntensity: 0.78, roughness: 0.16, metalness: 0.28,
    });
    const gem = new Mesh(geoXpGem, mat);
    gem.scale.setScalar(isGold ? 1.42 : 0.94);
    const glowMat = new SpriteMaterial({ map: vfxTex.glow, color: col, transparent: true, opacity: 0.45, blending: AdditiveBlending, depthWrite: false });
    const glow = new Sprite(glowMat);
    glow.scale.setScalar(isGold ? 1.15 : 0.72);
    g.add(gem, glow);
    xpGroup.add(g);
    const ang = Math.random() * Math.PI * 2;
    const sp = 1.8 + Math.random() * 2.2;
    xpOrbs.push({
      mesh: g, gem, mat, glowMat, value, isGold, age: 0,
      vel: new Vector3(Math.cos(ang) * sp, 3.6 + Math.random() * 1.4, Math.sin(ang) * sp),
    });
    if (xpOrbs.length > 64) {
      const old = xpOrbs.shift();
      xpGroup.remove(old.mesh); old.mat.dispose(); old.glowMat.dispose();
    }
  }

  function spawnHealOrb(pos, healAmount = 28) {
    const g = new Group();
    g.position.set(pos.x, 0.55, pos.z);
    const mat = new MeshStandardMaterial({ color: 0x38ff7a, emissive: 0x18d85c, emissiveIntensity: 0.85, roughness: 0.15 });
    const barV = new Mesh(geoCrossV, mat);
    const barH = new Mesh(geoCrossH, mat);
    const ringMat = new MeshBasicMaterial({ map: vfxTex.shock, color: 0x62ff9a, transparent: true, opacity: 0.65, blending: AdditiveBlending, depthWrite: false });
    const ring = new Mesh(geoQuadFlat, ringMat);
    ring.position.y = -0.48; ring.scale.setScalar(0.85);
    g.add(barV, barH, ring);
    xpGroup.add(g);
    healOrbs.push({ mesh: g, mat, ringMat, heal: healAmount, x: pos.x, z: pos.z, life: 16 });
    if (healOrbs.length > 6) {
      const old = healOrbs.shift();
      xpGroup.remove(old.mesh); old.mat.dispose(); old.ringMat.dispose();
    }
  }

  function spawnMagnetOrb(pos) {
    const g = new Group();
    g.position.set(pos.x, 0.65, pos.z);
    const mat = new MeshStandardMaterial({ color: 0x22eeff, emissive: 0x00b8ff, emissiveIntensity: 0.95, roughness: 0.12, metalness: 0.4 });
    const core = new Mesh(geoXpGem, mat); core.scale.setScalar(1.65);
    const ringMat = new MeshBasicMaterial({ map: vfxTex.shock, color: 0xffd138, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false });
    const floorRing = new Mesh(geoQuadFlat, ringMat); floorRing.position.y = -0.58; floorRing.scale.setScalar(1.05);
    const haloMat = new SpriteMaterial({ map: vfxTex.glow, color: 0x38f6ff, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false });
    const halo = new Sprite(haloMat); halo.scale.setScalar(1.85);
    g.add(core, floorRing, halo);
    xpGroup.add(g);
    magnetOrbs.push({ mesh: g, mat, ringMat, haloMat, x: pos.x, z: pos.z, life: 20 });
    if (magnetOrbs.length > 3) {
      const old = magnetOrbs.shift();
      xpGroup.remove(old.mesh); old.mat.dispose(); old.ringMat.dispose(); old.haloMat.dispose();
    }
  }

  // 3D Rotating Golden Relic Chest (dropped by Golden Treasure Bug -> free random upgrade + 80 coins + heal!)
  function spawnChestOrb(pos) {
    const g = new Group();
    g.position.set(pos.x, 0.55, pos.z);
    const bodyMat = new MeshStandardMaterial({ color: 0xffb824, emissive: 0xd97808, emissiveIntensity: 0.72, metalness: 0.55, roughness: 0.22 });
    const trimMat = new MeshStandardMaterial({ color: 0x38f6ff, emissive: 0x12c8ff, emissiveIntensity: 0.9, roughness: 0.15 });
    const box = new Mesh(new BoxGeometry(0.76, 0.54, 0.56), bodyMat);
    const band = new Mesh(new BoxGeometry(0.80, 0.12, 0.60), trimMat);
    const ringMat = new MeshBasicMaterial({ map: vfxTex.shock, color: 0xffe066, transparent: true, opacity: 0.90, blending: AdditiveBlending, depthWrite: false });
    const floorRing = new Mesh(geoQuadFlat, ringMat); floorRing.position.y = -0.48; floorRing.scale.setScalar(1.25);
    const haloMat = new SpriteMaterial({ map: vfxTex.glow, color: 0xffd138, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false });
    const halo = new Sprite(haloMat); halo.scale.setScalar(2.1);
    g.add(box, band, floorRing, halo);
    xpGroup.add(g);
    chestOrbs.push({ mesh: g, bodyMat, trimMat, ringMat, haloMat, x: pos.x, z: pos.z, life: 24 });
    if (chestOrbs.length > 3) {
      const old = chestOrbs.shift();
      xpGroup.remove(old.mesh); old.bodyMat.dispose(); old.trimMat.dispose(); old.ringMat.dispose(); old.haloMat.dispose();
    }
  }

  // 3D Orbital Supply Pod (drops from sky with luminous beacon -> +50 HP, +60 Coins & instant FEVER surge!)
  function spawnSupplyPod(pos) {
    const g = new Group();
    g.position.set(pos.x, 11.0, pos.z);
    const bodyMat = new MeshStandardMaterial({ color: 0xeef7ff, emissive: 0x18b8ff, emissiveIntensity: 0.45, metalness: 0.45, roughness: 0.22 });
    const bandMat = new MeshStandardMaterial({ color: 0xffae2b, emissive: 0xff7a14, emissiveIntensity: 0.85, roughness: 0.2 });
    const pod = new Mesh(new CylinderGeometry(0.46, 0.56, 0.92, 8), bodyMat);
    const cap = new Mesh(new CylinderGeometry(0.58, 0.58, 0.16, 8), bandMat);
    cap.position.y = 0.25;
    const beamMat = new MeshBasicMaterial({
      map: vfxTex.beam, color: 0x38f6ff, transparent: true, opacity: 0.55, blending: AdditiveBlending, side: DoubleSide, depthWrite: false,
    });
    const beam = new Mesh(geoUnitPlane, beamMat);
    beam.position.y = 4.6; beam.scale.set(1.5, 9.5, 1);
    const ringMat = new MeshBasicMaterial({ map: vfxTex.shock, color: 0x38f6ff, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false });
    const floorRing = new Mesh(geoQuadFlat, ringMat); floorRing.position.y = -0.45; floorRing.scale.setScalar(1.35);
    g.add(pod, cap, beam, floorRing);
    xpGroup.add(g);
    spawnShockRing(new Vector3(pos.x, 0.08, pos.z), 0x38f6ff, 2.8, 0.45);
    supplyPods.push({ mesh: g, bodyMat, bandMat, beamMat, ringMat, x: pos.x, z: pos.z, dropY: 11.0, life: 22 });
    if (supplyPods.length > 2) {
      const old = supplyPods.shift();
      xpGroup.remove(old.mesh); old.bodyMat.dispose(); old.bandMat.dispose(); old.beamMat.dispose(); old.ringMat.dispose();
    }
  }

  // True 3D Volumetric Singularity Black Hole (Obsidian core + Tilted 3D Accretion Torus Rings + 8 Orbiting Solid 3D Rocks!)
  function spawnBlackHole(x, z, duration = 1.35, radius = 14.0) {
    const g = new Group();
    g.position.set(x, 1.05, z);
    const coreMat = new MeshBasicMaterial({ color: 0x05010d });
    const core = new Mesh(geoSmoothSphere, coreMat);
    core.scale.setScalar(1.26);
    const rimMat = new SpriteMaterial({ map: vfxTex.shock, color: 0x9b4dff, transparent: true, opacity: 0.68, blending: AdditiveBlending, depthWrite: false });
    const rim = new Sprite(rimMat); rim.scale.setScalar(2.15);
    const discMat = new MeshStandardMaterial({
      color: 0x7a34e8, emissive: 0x6220d8, emissiveIntensity: 1.25, transparent: true, opacity: 0.82, roughness: 0.22, depthWrite: false,
    });
    const disc = new Mesh(geoAccretionRing, discMat);
    disc.scale.set(2.15, 0.45, 2.15);
    disc.rotation.x = 0.34;
    const swirlMat = new MeshBasicMaterial({
      color: 0x38f6ff, transparent: true, opacity: 0.70, blending: AdditiveBlending, depthWrite: false,
    });
    const swirl = new Mesh(geoTorusRing, swirlMat);
    swirl.scale.setScalar(1.52);
    swirl.rotation.x = -0.38;
    const debrisMat = new MeshStandardMaterial({
      color: 0x2a1a3d, emissive: 0x6b28d8, emissiveIntensity: 0.68, roughness: 0.58, metalness: 0.24,
    });
    // 8 Orbiting Solid 3D Volcanic-Violet Debris Chunks swirling around the singularity!
    const debrisGroup = new Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dist = 1.65 + (i % 3) * 0.48;
      const rk = new Mesh(geoRockChunk, debrisMat);
      rk.position.set(Math.cos(a) * dist, (i % 3 - 1) * 0.36, Math.sin(a) * dist);
      rk.scale.setScalar(0.68 + (i % 3) * 0.24);
      rk.rotation.set(a, a * 1.3, 0.4);
      debrisGroup.add(rk);
    }
    const haloMat = new SpriteMaterial({ map: vfxTex.glow, color: 0x7a38ff, transparent: true, opacity: 0.38, blending: AdditiveBlending, depthWrite: false });
    const halo = new Sprite(haloMat); halo.scale.setScalar(3.4);
    g.add(halo, core, rim, disc, swirl, debrisGroup);
    vfxGroup.add(g);
    spawnShockRing(new Vector3(x, 0.14, z), 0xb47bff, 6.2, 0.45);
    blackHoles.push({ mesh: g, coreMat, rimMat, discMat, swirlMat, debrisMat, haloMat, disc, swirl, debrisGroup, x, z, radius, life: duration, maxLife: duration });
  }

  function getActivePickups() {
    return {
      chests: chestOrbs.map((c) => ({ x: c.x, z: c.z })),
      supplies: supplyPods.map((s) => ({ x: s.x, z: s.z })),
    };
  }

  const iceShellMat = new MeshStandardMaterial({ color: 0x58d8f8, emissive: 0x1088cc, emissiveIntensity: 0.16, transparent: true, opacity: 0.14, roughness: 0.18, depthWrite: false });

  // -------------------- Stylized Enemies --------------------
  async function attachEnemy(entity, modelKey, scale = 1.0, bossTheme = null) {
    const holder = new Group();
    holder.position.set(entity.x, entity.y || 0, entity.z);
    entityGroup.add(holder);
    entity.holder = holder;
    entity.parts = {};
    entity.shields = [];
    entity.weakCore = null;
    entity.hitFlash = 0;
    entity.squash = 0;
    entity.hitTiltX = 0;
    entity.hitTiltZ = 0;
    entity.atkAnim = 0;
    entity.gaitPhase = (entity.seed || 0) * 6.28;
    entity.displayYaw = entity.yaw || 0;

    // Grounded Contact Shadow under EVERY enemy & Boss (cleanly above 0.034m central dais!)
    const shRad = (entity.radius || 0.62) * (entity.isBoss ? 1.45 : 1.25);
    const cSh = addContactShadow(holder, shRad, shRad, -(entity.hover || 0) + 0.041);
    entity.contactShadow = cSh;
    if ((entity.maxShield || 0) > 0 && !entity.shieldBroken) {
      // v14.2 Crisp low-profile cyan energy ring + whisper-thin front-only shell (zero chalk-white floor washout on Boss/Shield!)
      const auraG = new Group();
      const ringMat = new MeshBasicMaterial({
        color: 0x26d8ff, transparent: true, opacity: 0.72, depthWrite: false,
      });
      const ringM = new Mesh(geoTorusRing, ringMat);
      ringM.position.y = 0.22;
      ringM.scale.setScalar(entity.isBoss ? 1.85 : 0.96);
      const domeMat = new MeshBasicMaterial({
        color: 0x28d8ff, transparent: true, opacity: 0.06, blending: AdditiveBlending, depthWrite: false,
      });
      const domeM = new Mesh(geoHemiDome, domeMat);
      domeM.position.y = 0.04;
      domeM.scale.setScalar(entity.isBoss ? 1.92 : 1.04);
      auraG.add(ringM, domeM);
      holder.add(auraG);
      entity.shieldAura = auraG;
    }
    if (entity.isElite) {
      const crownMat = new MeshBasicMaterial({
        color: 0xd946ff, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false,
      });
      const crown = new Mesh(geoTorusRing, crownMat);
      crown.position.y = 0.14;
      crown.scale.setScalar((entity.radius || 0.7) * 1.45);
      holder.add(crown);
      entity.eliteHalo = crown;
    }
    const iceShell = new Mesh(geoXpGem, iceShellMat);
    iceShell.position.y = entity.isBoss ? 1.25 : 0.68;
    iceShell.scale.setScalar(entity.isBoss ? 6.2 : 3.2);
    iceShell.visible = false;
    holder.add(iceShell);
    entity.iceShell = iceShell;

    try {
      const tpl = await loadModel(modelKey);
      if (entity.dead || entity.holder !== holder) return;
      const rimCol = entity.isBoss
        ? (bossTheme?.glow || 0xff9828)
        : (entity.isElite ? 0xd946ff : (entity.role === 'treasure' ? 0xffe066 : 0xff6248));
      const root = cloneWithUniqueMaterials(tpl, true, false, {
        color: rimCol, power: 2.9, strength: entity.isBoss ? 0.40 : 0.34,
      });
      root.scale.setScalar(scale);
      root.traverse((o) => {
        const nm = o.name || '';
        if (nm.startsWith('Part_')) {
          entity.parts[nm] = o;
          o.userData.restY = o.position.y;
          o.userData.restZ = o.position.z;
        }
        if (nm.startsWith('Shield_')) entity.shields.push(o);
        if (nm === 'WeakCore_Main') entity.weakCore = o;
        if (entity.role === 'treasure' && o.isMesh && o.material) {
          // v14 luxury obsidian carapace + dorsal rotating golden diamond cluster!
          o.material.color.setHex(0x1b1e2d);
          o.material.metalness = 0.74;
          o.material.roughness = 0.20;
          if (o.material.emissive) { o.material.emissive.setHex(0x2e1f06); o.material.emissiveIntensity = 0.24; }
          o.userData.baseEmissive = o.material.emissive ? o.material.emissive.clone() : null;
          o.userData.baseEmissiveInt = o.material.emissiveIntensity ?? 0;
        }
        if (entity.isElite && o.isMesh && o.material && o.material.emissive) {
          o.material.emissive.setHex(0x8822dd);
          o.material.emissiveIntensity = 0.36;
          o.userData.baseEmissive = o.material.emissive.clone();
          o.userData.baseEmissiveInt = 0.36;
        }
        if (bossTheme && o.isMesh && o.material) {
          const mn = o.material.name || '';
          if (mn.includes('Obsi')) o.material.color.setHex(bossTheme.body);
          else if (mn.includes('Crim')) o.material.color.setHex(bossTheme.armor);
          else if (mn.includes('Lava')) {
            o.material.color.setHex(bossTheme.glow);
            if (o.material.emissive) o.material.emissive.setHex(bossTheme.glow);
          }
        }
      });
      if (entity.role === 'treasure') {
        const crownG = new Group();
        crownG.position.set(0, 0.78, 0.04);
        const gemMat = new MeshStandardMaterial({
          color: 0xffe054, emissive: 0xffa614, emissiveIntensity: 0.62, metalness: 0.88, roughness: 0.12,
        });
        const centerGem = new Mesh(geoFacetLeaf, gemMat);
        centerGem.scale.set(0.28, 0.44, 0.28);
        centerGem.position.y = 0.14;
        crownG.add(centerGem);
        for (let gi = 0; gi < 4; gi++) {
          const ga = (gi / 4) * Math.PI * 2 + 0.4;
          const sg = new Mesh(geoFacetLeaf, gemMat);
          sg.scale.set(0.16, 0.28, 0.16);
          sg.position.set(Math.cos(ga) * 0.22, 0.04, Math.sin(ga) * 0.22);
          sg.rotation.set(Math.sin(ga) * 0.42, ga, -Math.cos(ga) * 0.42);
          crownG.add(sg);
        }
        root.add(crownG);
        entity.treasureCrown = crownG;
      }
      holder.add(root);
      entity.meshRoot = root;
      if (entity.shieldBroken) {
        for (const s of entity.shields) s.visible = false;
      }
    } catch (err) {
      console.warn('[stage] enemy model err', modelKey, err);
    }
  }

  function flashEnemyHit(entity, knockX = 0, knockZ = 0, frozen = false) {
    entity.hitFlash = 0.06;
    entity.squash = 0.09;
    // Directional crisp hit-recoil tilt (replaces cartoonish whole-body rubber squash!)
    const knMag = Math.hypot(knockX, knockZ);
    if (knMag > 0.01) {
      entity.hitTiltX = Math.max(-0.34, Math.min(0.34, (knockZ / knMag) * (entity.isBoss ? 0.14 : 0.30)));
      entity.hitTiltZ = Math.max(-0.34, Math.min(0.34, -(knockX / knMag) * (entity.isBoss ? 0.14 : 0.30)));
    } else {
      entity.hitTiltX = entity.isBoss ? 0.08 : 0.22;
    }
    if (knockX || knockZ) {
      const res = resolveArenaPos(entity.x + knockX, entity.z + knockZ, entity.radius || 0.55);
      entity.x = res.x; entity.z = res.z;
    }
    if (!entity.meshRoot) return;
    entity.meshRoot.traverse((o) => {
      if (o.isMesh && o.material && o.material.emissive) {
        o.material.emissive.setHex(frozen ? 0x24a8dc : 0xffeedd);
        o.material.emissiveIntensity = frozen ? 0.20 : 0.18;
      }
    });
  }

  function breakEnemyShield(entity) {
    if (entity.shieldBroken) return;
    entity.shieldBroken = true;
    if (entity.shieldAura) entity.shieldAura.visible = false;
    for (const s of entity.shields || []) {
      s.getWorldPosition(_tmpV);
      spawnDebrisBurst(_tmpV.clone(), 0x38f0ff, 8, 7.2, 0.9, 0.36);
      s.visible = false;
    }
    spawnShockRing(new Vector3(entity.x, 0.35, entity.z), 0x38f0ff, 3.4, 0.36);
    addShake(0.14);
  }

  function killEnemyVisual(entity, burstHex = 0xff6b24) {
    if (!entity || !entity.holder) return;
    const h = entity.holder;
    entity.holder = null;
    entity.meshRoot = null;
    spawnComicExplosion(entity.x, entity.isBoss ? 1.2 : 0.45, entity.z, entity.isBoss ? 1.8 : 0.72, burstHex);
    spawnDebrisBurst(new Vector3(entity.x, entity.isBoss ? 1.5 : 0.65, entity.z), burstHex, entity.isBoss ? 12 : 6, entity.isBoss ? 9.5 : 6.4, entity.isBoss ? 1.25 : 0.75, entity.isBoss ? 0.48 : 0.30);
    if (entity.isBoss) spawnShockRing(new Vector3(entity.x, 0.2, entity.z), 0xffae2b, 6.2, 0.55);
    dyingList.push({ holder: h, age: 0, maxAge: entity.isBoss ? 0.44 : 0.20 });
  }

  function removeEnemyVisual(entity) {
    if (!entity || !entity.holder) return;
    entityGroup.remove(entity.holder);
    entity.holder.traverse((o) => {
      if (o.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && m !== contactShadowMat && m !== iceShellMat) m.dispose?.();
        }
      }
    });
    entity.holder = null;
    entity.meshRoot = null;
  }

  const poisonPools = [];
  function spawnPoisonPool(x, z, radius = 2.35, life = 2.6, dmg = 7) {
    const g = new Group();
    g.position.set(x, 0.044, z);
    const fillMat = new MeshBasicMaterial({
      map: vfxTex.glow, color: 0x48ff42, transparent: true, opacity: 0.56, blending: AdditiveBlending, depthWrite: false,
    });
    const fillM = new Mesh(geoQuadFlat, fillMat);
    fillM.scale.setScalar(radius * 1.12);
    const rimMat = new MeshBasicMaterial({
      map: vfxTex.shock, color: 0x9cff38, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false,
    });
    const rimM = new Mesh(geoQuadFlat, rimMat);
    rimM.position.y = 0.008;
    rimM.scale.setScalar(radius * 1.04);
    g.add(fillM, rimM);
    vfxGroup.add(g);
    poisonPools.push({ mesh: g, fillMat, rimMat, x, z, radius, life, maxLife: life, dmg, tickCd: 0.12 });
    if (poisonPools.length > 12) {
      const old = poisonPools.shift();
      vfxGroup.remove(old.mesh); old.fillMat.dispose(); old.rimMat.dispose();
    }
  }

  function clearAllDynamic() {
    while (entityGroup.children.length > 0) entityGroup.remove(entityGroup.children[0]);
    for (const b of playerBolts) { vfxGroup.remove(b.mesh); b.mat.dispose(); b.trailMat.dispose(); b.haloMat.dispose(); }
    for (const ep of enemyProjectiles) { vfxGroup.remove(ep.mesh); ep.outerMat?.dispose?.(); ep.coreMat?.dispose?.(); }
    for (const fp of flamePatches) { vfxGroup.remove(fp.mesh); fp.mat.dispose(); }
    for (const pp of poisonPools) { vfxGroup.remove(pp.mesh); pp.fillMat.dispose(); pp.rimMat.dispose(); }
    for (const xo of xpOrbs) { xpGroup.remove(xo.mesh); xo.mat.dispose(); xo.glowMat.dispose(); }
    for (const ho of healOrbs) { xpGroup.remove(ho.mesh); ho.mat.dispose(); ho.ringMat.dispose(); }
    for (const mo of magnetOrbs) { xpGroup.remove(mo.mesh); mo.mat.dispose(); mo.ringMat.dispose(); mo.haloMat.dispose(); }
    for (const co of chestOrbs) { xpGroup.remove(co.mesh); co.bodyMat.dispose(); co.trimMat.dispose(); co.ringMat.dispose(); co.haloMat.dispose(); }
    for (const sp of supplyPods) { xpGroup.remove(sp.mesh); sp.bodyMat.dispose(); sp.bandMat.dispose(); sp.beamMat.dispose(); sp.ringMat.dispose(); }
    for (const bh of blackHoles) { vfxGroup.remove(bh.mesh); bh.coreMat.dispose(); bh.rimMat?.dispose?.(); bh.discMat.dispose(); bh.swirlMat.dispose(); bh.debrisMat?.dispose?.(); bh.haloMat.dispose(); }
    for (const fx of fxList) { vfxGroup.remove(fx.mesh); fx.mat?.dispose?.(); fx.fillMat?.dispose?.(); fx.rockMat?.dispose?.(); }
    playerBolts.length = 0; enemyProjectiles.length = 0; flamePatches.length = 0; poisonPools.length = 0;
    xpOrbs.length = 0; healOrbs.length = 0; magnetOrbs.length = 0; chestOrbs.length = 0; supplyPods.length = 0; blackHoles.length = 0; fxList.length = 0; dyingList.length = 0;
    shrineGroup.visible = false;
    cloneGroup.visible = false;
    jumpTargetGroup.visible = false;
    bossBeamGroup.visible = false;
    heroJumpY = 0; heroGiantFlag = false; heroCurrentScale = 1.0; heroCloneActive = false; heroTimeFreezeFlag = false;
    lockTargetEntity = null;
    lockGroup.visible = false;
    aimLineMesh.visible = false;
    syncOrbitingWeapons(0, false, 0, false);
    clearBarrels();
  }

  function projectToScreen(worldPos, out) {
    _tmpV.copy(worldPos).project(camera);
    out.x = _tmpV.x * 0.5 + 0.5;
    out.y = -_tmpV.y * 0.5 + 0.5;
    out.visible = _tmpV.z >= -1 && _tmpV.z <= 1;
    return out;
  }

  // -------------------- Per-Frame Master Update --------------------
  function update(t, rawDt, entities = [], pickupRadius = 5.2) {
    let dt = rawDt;
    if (hitStopTimer > 0) { hitStopTimer -= rawDt; dt = rawDt * 0.12; }
    else if (slowMoTimer > 0) { slowMoTimer -= rawDt; dt = rawDt * 0.35; }

    // 1. Hero Multi-Joint Articulated Bipedal Motion (Run / Dash Lean / Split Aim / Alternating Recoil / Jump-Pad Flip & Single-Knee Slam!)
    const hSpd = Math.hypot(heroVx, heroVz);
    heroGroup.position.set(heroX, 0, heroZ);
    heroDisplayAimYaw = lerpAngle(heroDisplayAimYaw, heroAimYaw, Math.min(1, rawDt * 16));
    if (hSpd > 0.35) {
      heroMoveYaw = lerpAngle(heroMoveYaw, Math.atan2(-heroVx, -heroVz), Math.min(1, rawDt * 13));
      heroRunPhase += dt * (4.8 + hSpd * 0.92);
    } else {
      heroMoveYaw = lerpAngle(heroMoveYaw, heroDisplayAimYaw, Math.min(1, rawDt * 6));
    }
    if (prevHeroJumpY > 0.18 && heroJumpY <= 0.05) heroLandSlamT = 0.30;
    prevHeroJumpY = heroJumpY;
    if (heroLandSlamT > 0) heroLandSlamT = Math.max(0, heroLandSlamT - rawDt);

    heroSquash *= Math.max(0, 1 - rawDt * 12);
    const targetHeroScale = heroGiantFlag ? 1.72 : 1.0;
    heroCurrentScale += (targetHeroScale - heroCurrentScale) * Math.min(1, rawDt * 9);
    const runAmp = Math.min(1, hSpd / 5.5);
    const strideBob = heroJumpY > 0.05 ? 0 : (runAmp > 0.08 ? Math.abs(Math.sin(heroRunPhase)) * 0.075 * runAmp : Math.sin(t * 3.8) * 0.025);
    const slamDip = heroLandSlamT > 0 ? Math.sin((heroLandSlamT / 0.30) * Math.PI) * 0.24 : 0;
    heroTiltPivot.position.y = Math.max(0, strideBob + heroJumpY - slamDip);
    heroTiltPivot.scale.setScalar(heroCurrentScale);

    // Jump-pad aerial tuck-flip OR crisp velocity lean
    if (heroJumpY > 0.20) {
      heroTiltPivot.rotation.x += dt * 11.5;
      heroTiltPivot.rotation.z *= Math.max(0, 1 - rawDt * 10);
    } else {
      const leanX = Math.max(-0.28, Math.min(0.28, heroVz * (heroDashingFlag ? 0.042 : 0.024)));
      const leanZ = Math.max(-0.28, Math.min(0.28, -heroVx * (heroDashingFlag ? 0.042 : 0.024)));
      heroTiltPivot.rotation.x += (leanX - heroTiltPivot.rotation.x) * Math.min(1, rawDt * 12);
      heroTiltPivot.rotation.z += (leanZ - heroTiltPivot.rotation.z) * Math.min(1, rawDt * 12);
    }

    // Lower body (Part_Pelvis -> Thighs -> Shins) follows movement direction; Upper body (Part_Torso) aims independently!
    if (heroParts.pelvis) {
      heroParts.pelvis.rotation.y = heroMoveYaw;
      heroParts.pelvis.rotation.z = runAmp > 0.1 && heroJumpY < 0.1 ? Math.sin(heroRunPhase) * 0.06 * runAmp : 0;
    }
    if (heroParts.thighL && heroParts.thighR && heroParts.shinL && heroParts.shinR) {
      if (heroJumpY > 0.18) {
        // Aerial tuck-flip knees
        heroParts.thighL.rotation.x = -0.95;
        heroParts.thighR.rotation.x = -0.82;
        heroParts.shinL.rotation.x = 1.35;
        heroParts.shinR.rotation.x = 1.25;
      } else if (heroLandSlamT > 0) {
        // Single-knee ground slam pose!
        const k = Math.sin((heroLandSlamT / 0.30) * Math.PI);
        heroParts.thighL.rotation.x = -1.05 * k;
        heroParts.shinL.rotation.x = 1.25 * k;
        heroParts.thighR.rotation.x = 0.65 * k;
        heroParts.shinR.rotation.x = 0.95 * k;
      } else if (heroDashingFlag) {
        // Aggressive forward sprint dash stance
        heroParts.thighL.rotation.x = -0.68;
        heroParts.shinL.rotation.x = 0.85;
        heroParts.thighR.rotation.x = 0.62;
        heroParts.shinR.rotation.x = 0.72;
      } else if (runAmp > 0.08) {
        const sn = Math.sin(heroRunPhase);
        const cs = Math.cos(heroRunPhase);
        heroParts.thighL.rotation.x = sn * 0.72 * runAmp;
        heroParts.thighR.rotation.x = -sn * 0.72 * runAmp;
        heroParts.shinL.rotation.x = Math.max(0.06, -cs * 0.88 * runAmp);
        heroParts.shinR.rotation.x = Math.max(0.06, cs * 0.88 * runAmp);
      } else {
        // Alert idle combat stance
        heroParts.thighL.rotation.x *= Math.max(0, 1 - rawDt * 12);
        heroParts.thighR.rotation.x *= Math.max(0, 1 - rawDt * 12);
        heroParts.shinL.rotation.x *= Math.max(0, 1 - rawDt * 12);
        heroParts.shinR.rotation.x *= Math.max(0, 1 - rawDt * 12);
      }
    }
    if (heroParts.torso) {
      heroParts.torso.rotation.y = heroDisplayAimYaw;
      const torsoPitch = heroLandSlamT > 0 ? -0.36 * Math.sin((heroLandSlamT / 0.30) * Math.PI)
        : (heroDashingFlag ? -0.26 : -0.10 * runAmp);
      heroParts.torso.rotation.x += (torsoPitch - heroParts.torso.rotation.x) * Math.min(1, rawDt * 14);
    }
    if (heroParts.head) {
      heroParts.head.rotation.x = heroDashingFlag ? 0.20 : 0.04;
    }

    // Holographic Twin Clone orbiting behind hero
    cloneGroup.visible = heroCloneActive;
    if (heroCloneActive) {
      cloneAngle += rawDt * 1.9;
      cloneGroup.position.set(
        heroX + Math.cos(cloneAngle) * 2.15,
        0.15 + Math.sin(t * 5.2) * 0.08,
        heroZ + Math.sin(cloneAngle) * 2.15,
      );
      cloneGroup.rotation.y = heroDisplayAimYaw;
      cloneRing.rotation.y = t * 2.8;
    }

    // Animate 4 Kinetic Jump Pads & Capture Shrine
    for (let i = 0; i < jumpPadMeshes.length; i++) {
      const jp = jumpPadMeshes[i];
      if (jp.ready) {
        jp.ring.rotation.y = t * 2.2 + i;
        jp.ring.scale.setScalar(1.06 + Math.sin(t * 5.0 + i) * 0.10);
        jp.ring2.rotation.y = -t * 3.1 + i * 0.7;
        jp.arrow.position.y = 0.80 + Math.sin(t * 5.2 + i) * 0.16;
        jp.arrow.rotation.y = t * 2.4 + i;
      }
    }
    if (shrineGroup.visible) {
      shrineOuter.rotation.y = t * 1.4;
      shrineGem.rotation.y = t * 3.0;
      shrineGem.position.y = 1.65 + Math.sin(t * 4.5) * 0.20;
    }

    recoilL = Math.max(0, recoilL - rawDt * 1.7);
    recoilR = Math.max(0, recoilR - rawDt * 1.7);
    const armPump = runAmp > 0.1 ? Math.sin(heroRunPhase) * 0.14 * runAmp : 0;
    if (heroParts.armL) heroParts.armL.rotation.x = recoilL * 0.72 - armPump + (heroLandSlamT > 0 ? 0.65 : 0);
    if (heroParts.armR) heroParts.armR.rotation.x = recoilR * 0.72 + armPump + (heroLandSlamT > 0 ? -0.45 : 0);
    if (heroParts.forearmL) heroParts.forearmL.position.z = (heroParts.forearmLRestZ || 0) + recoilL * 0.36;
    if (heroParts.forearmR) heroParts.forearmR.position.z = (heroParts.forearmRRestZ || 0) + recoilR * 0.36;
    if (muzzleLight.intensity > 0.05) muzzleLight.intensity *= Math.max(0, 1 - rawDt * 22);

    heroRing.rotation.y = t * (heroGiantFlag || heroFeverFlag ? 3.8 : 1.0);
    heroDome.visible = heroGiantFlag || heroFeverFlag;
    if (heroDome.visible) {
      heroDome.rotation.y = -t * 1.6;
      heroDome.scale.setScalar((heroGiantFlag ? 2.15 : 1.48) + Math.sin(t * 9) * 0.06);
      heroDomeMat.color.setHex(heroGiantFlag ? 0xffe066 : 0xffae2b);
      heroDomeMat.opacity = 0.14 + Math.sin(t * 10) * 0.05;
    }
    if (heroGiantFlag) {
      heroRingMat.color.setHex(0xffe066);
      heroSoftGlowMat.color.setHex(0xffae2b);
      heroRing.scale.setScalar(1.65 + Math.sin(t * 12) * 0.10);
      thrusterMat.color.setHex(0xffe066);
      thrustGlowMat.color.setHex(0xffe066);
    } else if (heroFeverFlag) {
      heroRingMat.color.setHex(0xffd138);
      heroSoftGlowMat.color.setHex(0xffae2b);
      heroRing.scale.setScalar(1.06 + Math.sin(t * 14) * 0.07);
      thrusterMat.color.setHex(0xffae2b);
      thrustGlowMat.color.setHex(0xffae2b);
    } else {
      const sk = MECH_SKINS.find((s) => s.id === activeSkinId) || MECH_SKINS[0];
      heroRingMat.color.setHex(sk.glow);
      heroSoftGlowMat.color.setHex(sk.glow);
      heroRing.scale.setScalar(0.86);
      thrusterMat.color.setHex(sk.glow);
      thrustGlowMat.color.setHex(sk.glow);
    }

    if (dashGhostTimer > 0) dashGhostTimer -= rawDt;
    const flameScale = heroDashingFlag ? 2.15 : (heroFeverFlag ? 1.50 + Math.sin(t * 32) * 0.25 : (hSpd > 0.6 ? 1.12 + Math.sin(t * 28) * 0.22 : 0.65 + Math.sin(t * 16) * 0.14));
    thrustL.scale.set(heroDashingFlag ? 1.35 : 1.0, flameScale, heroDashingFlag ? 1.35 : 1.0);
    thrustR.scale.set(heroDashingFlag ? 1.35 : 1.0, flameScale * 0.96, heroDashingFlag ? 1.35 : 1.0);
    thrustGlow.scale.setScalar(0.85 + flameScale * 0.35);

    if (hSpd > 1.8) {
      skateSparkTimer -= rawDt;
      if (skateSparkTimer <= 0) {
        skateSparkTimer = 0.14;
        spawnDustPuff(heroX, heroZ);
      }
    }

    // Target lock-on reticle & subtle feathered sightline
    if (lockTargetEntity && !lockTargetEntity.dead) {
      lockGroup.visible = true;
      lockGroup.position.set(lockTargetEntity.x, 0.054, lockTargetEntity.z);
      lockGroup.rotation.y = t * 2.4;
      lockGroup.scale.setScalar((lockTargetEntity.radius || 0.6) * 1.18 + Math.sin(t * 10) * 0.05);
      const dx = lockTargetEntity.x - heroX;
      const dz = lockTargetEntity.z - heroZ;
      const d = Math.hypot(dx, dz);
      if (d > 1.5 && d < 14) {
        aimLineMesh.visible = true;
        aimLineMesh.position.set((heroX + lockTargetEntity.x) * 0.5, 0.85, (heroZ + lockTargetEntity.z) * 0.5);
        aimLineMesh.rotation.z = -Math.atan2(dx, dz);
        aimLineMesh.scale.set(0.28, d - 0.9, 1);
      } else {
        aimLineMesh.visible = false;
      }
    } else {
      lockGroup.visible = false;
      aimLineMesh.visible = false;
    }

    // 2. Orbiting Sawblades with Sweeping Curved Slash Arcs & Wingman Drones
    if (sawNodes.length > 0) {
      sawAngle += dt * 4.6;
      const rad = 2.65;
      sawArcGroup.position.set(heroX, 0.72, heroZ);
      sawArcGroup.rotation.y = -sawAngle;
      for (let i = 0; i < sawNodes.length; i++) {
        const a = sawAngle + (i / sawNodes.length) * Math.PI * 2;
        sawNodes[i].position.set(heroX + Math.cos(a) * rad, 0.72, heroZ + Math.sin(a) * rad);
        sawNodes[i].rotation.y = -a * 4.5;
      }
    }
    if (droneNodes.length > 0) {
      droneAngle -= dt * 2.1;
      for (let i = 0; i < droneNodes.length; i++) {
        const a = droneAngle + (i / droneNodes.length) * Math.PI * 2;
        droneNodes[i].position.set(heroX + Math.cos(a) * 1.75, 1.85 + Math.sin(t * 4.5 + i * 2) * 0.14, heroZ + Math.sin(a) * 1.75);
        droneNodes[i].rotation.y = heroDisplayAimYaw;
      }
    }

    // 3. Spring Chase Camera + Shadow Target Tracking (full 36m map horizontal lock so hero NEVER leaves screen!)
    shakeMag = Math.max(0, shakeMag - rawDt * 1.6);
    const hasBoss = entities.some((e) => !e.dead && e.isBoss);
    const targetZoom = hasBoss ? 1.9 : 0.0;
    camZoomOffset += (targetZoom - camZoomOffset) * Math.min(1, rawDt * 2.5);
    const sx = (Math.random() - 0.5) * shakeMag;
    const sy = (Math.random() - 0.5) * shakeMag;
    const maxTrackX = ARENA_HALF - 1.6;
    const trackX = rigFeedMode
      ? heroX * 0.72
      : Math.max(-maxTrackX, Math.min(maxTrackX, heroX));
    const camGoalX = (rigFeedMode
      ? heroX * 0.72
      : Math.max(-maxTrackX, Math.min(maxTrackX, heroX + heroVx * 0.05))) + sx;
    const camGoalY = (rigFeedMode ? 9.6 : 10.2) + camZoomOffset * 0.55 + sy;
    const camGoalZ = heroZ + (rigFeedMode ? 12.2 : 13.4) + camZoomOffset * 0.65;
    const camLerpXZ = Math.min(1, rawDt * (rigFeedMode ? 7.5 : 14.0));
    camera.position.x += (camGoalX - camera.position.x) * camLerpXZ;
    camera.position.y += (camGoalY - camera.position.y) * Math.min(1, rawDt * 8.0);
    camera.position.z += (camGoalZ - camera.position.z) * camLerpXZ;
    camera.lookAt(trackX, 0.72 + sy * 0.25, heroZ - (rigFeedMode ? 2.1 : 1.4));
    view.updateShadowTarget(heroX, heroZ);

    // Environment life: 3D dais rune torus pulse, islets, ocean, waterfalls, clouds, banners, braziers, motes
    medallionMesh.rotation.z = t * 0.35;
    centerGlowMat.opacity = 0.22 + Math.sin(t * 2.2) * 0.08;
    for (const it of isletMeshes) it.g.position.y = it.baseY + Math.sin(t * 0.8 + it.seed) * 0.28;
    seaTex.offset.x = (t * 0.035) % 1;
    seaTex.offset.y = (t * 0.022) % 1;
    vfxTex.waterfall.offset.y = (t * 1.1) % 1;
    foamRing.scale.setScalar(26.8 + Math.sin(t * 2.2) * 0.55);
    skyHalo.rotation.z = t * 0.45;
    skyHalo.position.y = 5.2 + Math.sin(t * 1.1) * 0.35;
    ancientRingOuter.rotation.z = -0.14 + t * 0.08;
    ancientRingOuter.position.y = 12.5 + Math.sin(t * 0.55) * 0.45;
    ancientRingFar.rotation.z = 0.22 - t * 0.055;
    ancientRingFar.position.y = 16.5 + Math.cos(t * 0.42) * 0.55;
    for (const c of cloudSprites) {
      c.sp.position.x += c.speed * rawDt;
      if (c.sp.position.x > 44) c.sp.position.x = -44;
      c.sp.position.y = c.baseY + Math.sin(t * 0.6 + c.seed) * 0.22;
    }
    for (const wm of waterfallMists) {
      const p = 1.0 + Math.sin(t * 3.8 + wm.seed) * 0.14;
      wm.sp.scale.set(3.2 * p, 2.0 * p, 1);
    }
    for (const bn of banners) {
      bn.mesh.rotation.x = Math.sin(t * 3.4 + bn.seed) * 0.14;
      bn.mesh.rotation.z = Math.cos(t * 2.6 + bn.seed) * 0.06;
    }
    for (const bf of brazierFlames) {
      const flk = 1.0 + Math.sin(t * 14 + bf.seed) * 0.16 + Math.cos(t * 21 + bf.seed) * 0.08;
      bf.g.scale.set(1.0 - (flk - 1) * 0.22, flk, 1.0 - (flk - 1) * 0.22);
      bf.g.rotation.y = t * 2.2 + bf.seed;
    }
    const pArr = pGeo.attributes.position.array;
    for (let i = 0; i < P_COUNT; i++) {
      pArr[i * 3 + 1] += dt * 0.34;
      if (pArr[i * 3 + 1] > 7.2) pArr[i * 3 + 1] = 0.4;
    }
    pGeo.attributes.position.needsUpdate = true;

    // Barrels pulse & sky-drop
    for (const b of barrels) {
      if (b.dead) continue;
      if (b.dropY > 0) {
        b.dropY = Math.max(0, b.dropY - rawDt * 24);
        b.group.position.y = b.dropY;
        if (b.dropY === 0) { spawnShockRing(new Vector3(b.x, 0.1, b.z), 0xff8824, 1.6, 0.26); addShake(0.06); }
      }
      b.ringMat.opacity = 0.36 + Math.abs(Math.sin(t * 5.0 + b.x)) * 0.38;
      if (b.flash > 0) { b.flash -= rawDt; b.mesh.scale.setScalar(1 + b.flash * 1.4); }
      else b.mesh.scale.setScalar(1);
    }

    // 4. v12 True Multi-Joint Articulated Enemy & Boss State Machine (ZERO rubber squash-and-stretch!)
    for (const e of entities) {
      if (!e.holder || e.dead) continue;
      const spd = e.moveSpeed || 0;
      const moving = spd > 0.2;
      const isFroNow = (e.frozenTimer || 0) > 0;
      const animDt = isFroNow ? 0 : (heroTimeFreezeFlag ? dt * 0.15 : dt);
      e.gaitPhase = (e.gaitPhase || 0) + animDt * (e.isBoss ? 5.6 : (moving ? 11.2 : 3.2));
      if (e.treasureCrown) {
        e.treasureCrown.rotation.y += rawDt * 3.1;
        e.treasureCrown.position.y = 0.78 + Math.sin(t * 5.2 + e.seed) * 0.06;
      }
      const ph = e.gaitPhase;
      const sn = Math.sin(ph);
      const cs = Math.cos(ph);

      e.squash = (e.squash || 0) * Math.max(0, 1 - rawDt * 14);
      e.hitTiltX = (e.hitTiltX || 0) * Math.max(0, 1 - rawDt * 12);
      e.hitTiltZ = (e.hitTiltZ || 0) * Math.max(0, 1 - rawDt * 12);
      e.atkAnim = Math.max(0, (e.atkAnim || 0) - rawDt);
      const jumpY = e.jumpY || 0;
      const hoverBob = e.hover ? Math.sin(t * 4.4 + e.seed) * 0.13 : 0;
      const stompBob = !e.hover && moving && !e.staggerTimer ? Math.abs(sn) * (e.isBoss ? 0.08 : 0.045) : 0;

      e.holder.position.set(e.x, (e.hover || 0) + hoverBob + stompBob + jumpY, e.z);
      e.displayYaw = lerpAngle(e.displayYaw ?? e.yaw, e.yaw || 0, Math.min(1, rawDt * 11));
      e.holder.rotation.y = e.displayYaw;

      if (e.contactShadow) {
        e.contactShadow.position.y = -((e.hover || 0) + hoverBob + stompBob + jumpY) + 0.041;
      }

      if (e.meshRoot) {
        const sc = e.baseScale || 1;
        e.meshRoot.scale.setScalar(sc);
        e.meshRoot.rotation.x = e.hitTiltX;
        e.meshRoot.rotation.z = e.hitTiltZ;
      }

      const pt = e.parts || {};
      const staggered = (e.staggerTimer || 0) > 0;

      // (a) 6-Legged Articulated Tripod Gait (enemy_roller Stag-Beetle & enemy_mortar Siege Scorpion)
      if (pt.Part_Leg_1) {
        const legAmp = moving ? 0.42 : 0.05;
        for (let li = 1; li <= 6; li++) {
          const leg = pt[`Part_Leg_${li}`];
          if (!leg) continue;
          const groupA = (li === 1 || li === 4 || li === 5);
          const s = groupA ? sn : -sn;
          const lift = groupA ? Math.max(0, cs) : Math.max(0, -cs);
          const sgn = (li % 2 === 1) ? -1 : 1;
          leg.rotation.y = s * legAmp;
          leg.rotation.z = sgn * lift * (moving ? 0.34 : 0.04);
        }
      }

      // (b) Stag-Beetle Serrated Hazard Pincers (rhythmic chomping + wide clamp on attack!)
      if (pt.Part_Pincer_L && pt.Part_Pincer_R) {
        const chomp = e.atkAnim > 0 ? Math.sin(e.atkAnim * Math.PI * 5) * 0.48 : Math.sin(t * 7.5 + e.seed) * 0.16;
        pt.Part_Pincer_L.rotation.y = 0.14 + chomp;
        pt.Part_Pincer_R.rotation.y = -(0.14 + chomp);
      }

      // (c) Razor-Wing Assassin (swept wing fold + dive pitch during charge + high-RPM ventral turbine!)
      if (pt.Part_Blade) pt.Part_Blade.rotation.y += animDt * (e.charging ? 26 : 10);
      if (pt.Part_Wing_L && pt.Part_Wing_R && !e.isBoss) {
        const fold = e.charging ? 0.56 : 0.0;
        const bank = Math.sin(t * 9.5 + e.seed) * (e.charging ? 0.06 : 0.18);
        pt.Part_Wing_L.rotation.y = fold;
        pt.Part_Wing_R.rotation.y = -fold;
        pt.Part_Wing_L.rotation.z = bank;
        pt.Part_Wing_R.rotation.z = -bank;
        if (pt.Part_Body) pt.Part_Body.rotation.x = e.charging ? -0.34 : -0.08;
      }

      // (d) Hexapod Siege Scorpion / Mortar Spider (chassis crouch + curling 3-segment tail recoil!)
      if (pt.Part_Tail_1 && pt.Part_Cannon) {
        const fireK = e.atkAnim > 0 ? Math.sin(Math.min(1, e.atkAnim / 0.45) * Math.PI) : 0;
        if (pt.Part_Body) {
          pt.Part_Body.position.y = (pt.Part_Body.userData.restY || 0.44) - fireK * 0.14;
        }
        pt.Part_Tail_1.rotation.x = -0.10 - fireK * 0.32 + Math.sin(t * 3.6 + e.seed) * 0.06;
        if (pt.Part_Tail_2) pt.Part_Tail_2.rotation.x = 0.08 + fireK * 0.40;
        pt.Part_Cannon.rotation.x = -fireK * 0.42;
        pt.Part_Cannon.position.z = (pt.Part_Cannon.userData.restZ || 0) + fireK * 0.18;
      }

      // (e) Heavy Riot-Shield Trooper (heavy bipedal stomp + lowered braced shield posture + baton swing)
      if (!e.isBoss && pt.Part_Thigh_L && pt.Part_Thigh_R) {
        pt.Part_Thigh_L.rotation.x = moving ? sn * 0.52 : 0;
        pt.Part_Thigh_R.rotation.x = moving ? -sn * 0.52 : 0;
        if (pt.Part_Torso) pt.Part_Torso.rotation.x = moving ? -0.14 : -0.05;
        if (pt.Part_Arm_L) pt.Part_Arm_L.rotation.x = e.shieldBroken ? -0.15 : -0.22;
        if (pt.Part_Arm_R) pt.Part_Arm_R.rotation.x = (moving ? -sn * 0.25 : 0) - (e.atkAnim > 0 ? Math.sin(e.atkAnim * Math.PI * 3) * 0.85 : 0);
      }

      // (f) Horned Flame-Demon Boss Titan (Stomp / Roaring Jaw / Arm Slam / Beam Flare / Single-Knee Stagger Collapse!)
      if (e.isBoss && pt.Part_Pelvis && pt.Part_Torso) {
        const pelY = pt.Part_Pelvis.userData.restY || 1.02;
        const torY = pt.Part_Torso.userData.restY || 1.24;
        const beaming = bossBeamGroup.visible;
        const atkK = e.atkAnim > 0 ? Math.sin(Math.min(1, e.atkAnim / 0.55) * Math.PI) : 0;
        if (staggered) {
          // Single-knee staggered collapse + twitch!
          const tw = Math.sin(t * 28) * 0.06;
          pt.Part_Pelvis.position.y = pelY - 0.34;
          pt.Part_Torso.position.y = torY - 0.34;
          pt.Part_Torso.rotation.x = -0.36 + tw;
          if (pt.Part_Thigh_L) pt.Part_Thigh_L.rotation.x = -0.92;
          if (pt.Part_Shin_L) pt.Part_Shin_L.rotation.x = 1.25;
          if (pt.Part_Thigh_R) pt.Part_Thigh_R.rotation.x = 0.65;
          if (pt.Part_Shin_R) pt.Part_Shin_R.rotation.x = 0.95;
          if (pt.Part_Arm_L) pt.Part_Arm_L.rotation.x = 0.45 + tw;
          if (pt.Part_Arm_R) pt.Part_Arm_R.rotation.x = 0.45 - tw;
          if (pt.Part_Head) pt.Part_Head.rotation.x = -0.35 + tw;
          if (pt.Part_Jaw) pt.Part_Jaw.rotation.x = 0.12;
        } else {
          pt.Part_Pelvis.position.y = pelY;
          pt.Part_Torso.position.y = torY;
          pt.Part_Torso.rotation.x = beaming ? 0.22 : (atkK > 0 ? -0.22 * atkK : (moving ? -0.10 : 0));
          if (pt.Part_Thigh_L && pt.Part_Thigh_R) {
            pt.Part_Thigh_L.rotation.x = moving ? sn * 0.52 : 0;
            pt.Part_Thigh_R.rotation.x = moving ? -sn * 0.52 : 0;
          }
          if (pt.Part_Shin_L && pt.Part_Shin_R) {
            pt.Part_Shin_L.rotation.x = moving ? Math.max(0.05, -cs * 0.58) : 0;
            pt.Part_Shin_R.rotation.x = moving ? Math.max(0.05, cs * 0.58) : 0;
          }
          if (pt.Part_Arm_L && pt.Part_Arm_R) {
            const slamLift = beaming ? -0.55 : (atkK > 0 ? -1.15 * atkK : 0);
            pt.Part_Arm_L.rotation.x = (moving ? -sn * 0.36 : 0) + slamLift;
            pt.Part_Arm_R.rotation.x = (moving ? sn * 0.36 : 0) + slamLift;
            pt.Part_Arm_L.rotation.z = beaming ? 0.48 : 0.08;
            pt.Part_Arm_R.rotation.z = beaming ? -0.48 : -0.08;
          }
          if (pt.Part_Head) pt.Part_Head.rotation.x = beaming ? 0.20 : 0;
          if (pt.Part_Jaw) pt.Part_Jaw.rotation.x = (beaming || atkK > 0.2) ? -0.45 : -0.06 - Math.abs(Math.sin(t * 2.8)) * 0.08;
          if (pt.Part_Wing_L && pt.Part_Wing_R) {
            const flare = beaming ? 0.42 : (atkK * 0.28 + Math.sin(t * 3.5) * 0.06);
            pt.Part_Wing_L.rotation.y = flare;
            pt.Part_Wing_R.rotation.y = -flare;
          }
          if (pt.Part_Cannon_L && pt.Part_Cannon_R) {
            const rec = atkK * 0.22;
            pt.Part_Cannon_L.position.z = (pt.Part_Cannon_L.userData.restZ || 0) + rec;
            pt.Part_Cannon_R.position.z = (pt.Part_Cannon_R.userData.restZ || 0) + rec;
          }
        }
      }

      if (e.weakCore) e.weakCore.scale.setScalar(0.92 + Math.sin(t * 7 + e.seed) * 0.15);
      if (e.shieldAura && e.shieldAura.visible) e.shieldAura.rotation.y = t * 1.8;
      if (e.eliteHalo) { e.eliteHalo.rotation.y = -t * 2.6; e.eliteHalo.scale.setScalar((e.radius || 0.7) * (1.78 + Math.sin(t * 8 + e.seed) * 0.14)); }
      if (e.iceShell) {
        const isFro = isFroNow || heroTimeFreezeFlag;
        e.iceShell.visible = isFro;
        if (isFro) e.iceShell.rotation.y = t * 1.4;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= rawDt;
        if (e.hitFlash <= 0 && e.meshRoot) {
          e._froTint = isFroNow;
          e.meshRoot.traverse((o) => {
            if (o.isMesh && o.material && o.material.emissive && o.userData.baseEmissive) {
              if (isFroNow) { o.material.emissive.setHex(0x1cb8e8); o.material.emissiveIntensity = 0.24; }
              else { o.material.emissive.copy(o.userData.baseEmissive); o.material.emissiveIntensity = o.userData.baseEmissiveInt; }
            }
          });
        }
      } else if (e._froTint && !isFroNow && e.meshRoot) {
        e._froTint = false;
        e.meshRoot.traverse((o) => {
          if (o.isMesh && o.material && o.material.emissive && o.userData.baseEmissive) {
            o.material.emissive.copy(o.userData.baseEmissive);
            o.material.emissiveIntensity = o.userData.baseEmissiveInt;
          }
        });
      }
    }

    // 5. Dying enemies rapid squash-pop
    for (let i = dyingList.length - 1; i >= 0; i--) {
      const d = dyingList[i];
      d.age += rawDt;
      const k = Math.min(1, d.age / d.maxAge);
      d.holder.scale.set(1 + k * 0.45, Math.max(0.05, 1 - k * 0.95), 1 + k * 0.45);
      if (d.age >= d.maxAge) {
        entityGroup.remove(d.holder);
        d.holder.traverse((o) => {
          if (o.isMesh && o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (m && m !== contactShadowMat && m !== iceShellMat) m.dispose?.();
            }
          }
        });
        dyingList.splice(i, 1);
      }
    }

    // 6. Player Projectiles
    const boltHits = [];
    const barrelExplosions = [];
    for (let i = playerBolts.length - 1; i >= 0; i--) {
      const b = playerBolts[i];
      b.life -= dt;
      if (b.homing) {
        let best = null; let bd = 999;
        for (const e of entities) {
          if (e.dead || b.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - b.x, e.z - b.z);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const desiredX = (best.x - b.x) / Math.max(0.01, bd) * b.speed;
          const desiredZ = (best.z - b.z) / Math.max(0.01, bd) * b.speed;
          b.vx += (desiredX - b.vx) * Math.min(1, dt * 7.5);
          b.vz += (desiredZ - b.vz) * Math.min(1, dt * 7.5);
          b.mesh.rotation.y = Math.atan2(-b.vx, -b.vz);
        }
        b.smokeCd -= dt;
        if (b.smokeCd <= 0) {
          b.smokeCd = 0.055;
          const sm = new MeshStandardMaterial({ color: 0xf0dcc0, roughness: 0.92, metalness: 0.0, transparent: true, opacity: 0.76 });
          const sp = new Mesh(geoComicPuff, sm);
          sp.position.set(b.x, b.y, b.z);
          sp.scale.setScalar(0.24);
          vfxGroup.add(sp);
          fxList.push({ type: 'cloud3d', mesh: sp, mat: sm, life: 0.26, maxLife: 0.26, vx: 0, vy: 0.45, vz: 0, s0: 0.22, s1: 0.48 });
        }
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let killBolt = b.life <= 0 || Math.abs(b.x) > ARENA_HALF + 0.5 || Math.abs(b.z) > ARENA_HALF + 0.5;
      if (!killBolt && !b.homing) {
        for (const w of COVER_WALLS) {
          if (Math.abs(b.x - w.x) < w.hw && Math.abs(b.z - w.z) < w.hd) {
            killBolt = true;
            spawnImpactSpark(new Vector3(b.x, b.y, b.z), b.hex, false);
            break;
          }
        }
      }
      if (!killBolt) {
        for (const bar of barrels) {
          if (bar.dead) continue;
          if (Math.hypot(b.x - bar.x, b.z - bar.z) < 0.78) {
            bar.hp -= b.dmg;
            bar.flash = 0.12;
            killBolt = true;
            if (bar.hp <= 0) { explodeBarrel(bar); barrelExplosions.push({ x: bar.x, z: bar.z }); }
            break;
          }
        }
      }
      if (!killBolt) {
        for (const e of entities) {
          if (e.dead || b.hitIds.has(e.id)) continue;
          const hitR = (e.radius || 0.6) + 0.26;
          if (Math.hypot(b.x - e.x, b.z - e.z) < hitR) {
            b.hitIds.add(e.id);
            boltHits.push({ e, dmg: b.dmg, hex: b.hex, dirX: b.vx / b.speed, dirZ: b.vz / b.speed, explosive: b.homing });
            if (b.homing) {
              spawnComicExplosion(b.x, 0.5, b.z, 0.85, 0xff6238);
              spawnShockRing(new Vector3(b.x, 0.16, b.z), 0xff6238, 2.4, 0.26);
            } else {
              spawnImpactSpark(new Vector3(b.x, 0.78, b.z), b.hex, false);
            }
            if (b.pierce > 0) b.pierce -= 1;
            else { killBolt = true; break; }
          }
        }
      }
      if (killBolt) {
        vfxGroup.remove(b.mesh); b.mat.dispose(); b.trailMat.dispose(); b.haloMat.dispose();
        playerBolts.splice(i, 1);
      }
    }

    // 7. Enemy Projectiles (v14: 85% slow-motion during Time-Slow blessing, still deals damage on contact!)
    const heroHits = [];
    const epDt = heroTimeFreezeFlag ? dt * 0.15 : dt;
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = enemyProjectiles[i];
      let kill = false;
      if (ep.lob) {
        ep.age += epDt;
        const k = Math.min(1, ep.age / ep.flightTime);
        ep.x = ep.sx + (ep.tx - ep.sx) * k;
        ep.z = ep.sz + (ep.tz - ep.sz) * k;
        ep.y = ep.sy * (1 - k) + Math.sin(k * Math.PI) * 5.2 + 0.2;
        ep.mesh.position.set(ep.x, ep.y, ep.z);
        if (k >= 1) {
          kill = true;
          spawnComicExplosion(ep.tx, 0.35, ep.tz, 0.78, 0x52ff5a);
          spawnShockRing(new Vector3(ep.tx, 0.12, ep.tz), 0xff3b52, 2.2, 0.30);
          spawnPoisonPool(ep.tx, ep.tz, 2.35, 2.6, 7);
          if (Math.hypot(heroX - ep.tx, heroZ - ep.tz) < 2.0) heroHits.push(ep.dmg);
        }
      } else {
        ep.life -= epDt;
        ep.x += ep.vx * epDt; ep.z += ep.vz * epDt;
        ep.mesh.position.set(ep.x, ep.y, ep.z);
        if (ep.life <= 0 || Math.abs(ep.x) > ARENA_HALF + 0.6 || Math.abs(ep.z) > ARENA_HALF + 0.6) kill = true;
        if (!kill) {
          for (const w of COVER_WALLS) {
            if (Math.abs(ep.x - w.x) < w.hw && Math.abs(ep.z - w.z) < w.hd) { kill = true; break; }
          }
        }
        if (!kill && Math.hypot(ep.x - heroX, ep.z - heroZ) < 0.78) { heroHits.push(ep.dmg); kill = true; }
      }
      if (kill) {
        vfxGroup.remove(ep.mesh); ep.outerMat?.dispose?.(); ep.coreMat?.dispose?.();
        enemyProjectiles.splice(i, 1);
      }
    }

    // 7.5 Mortar Acid Poison Pools (2.6s toxic puddles dealing 7 dmg every 0.45s!)
    for (let i = poisonPools.length - 1; i >= 0; i--) {
      const pp = poisonPools[i];
      pp.life -= dt;
      pp.tickCd -= dt;
      const ratio = Math.max(0, pp.life / pp.maxLife);
      const pulse = 0.86 + Math.sin(t * 10 + i * 2.1) * 0.14;
      pp.fillMat.opacity = Math.min(0.62, ratio * 0.72) * pulse;
      pp.rimMat.opacity = Math.min(0.75, ratio * 0.85);
      pp.mesh.rotation.y = t * 0.7 + i;
      if (pp.tickCd <= 0 && heroJumpY < 0.35 && Math.hypot(heroX - pp.x, heroZ - pp.z) < pp.radius) {
        pp.tickCd = 0.45;
        heroHits.push(pp.dmg);
      }
      if (pp.life <= 0) {
        vfxGroup.remove(pp.mesh); pp.fillMat.dispose(); pp.rimMat.dispose();
        poisonPools.splice(i, 1);
      }
    }

    // 8. Flame Trail Patches
    for (let i = flamePatches.length - 1; i >= 0; i--) {
      const fp = flamePatches[i];
      fp.life -= dt;
      const ratio = Math.max(0, fp.life / fp.maxLife);
      fp.mat.opacity = Math.min(0.78, ratio * 0.9);
      if (fp.f1) fp.f1.scale.setScalar(0.45 * ratio * (0.85 + Math.sin(t * 18 + i) * 0.25));
      if (fp.f2) fp.f2.scale.setScalar(0.36 * ratio * (0.85 + Math.cos(t * 22 + i) * 0.25));
      if (fp.life <= 0) { vfxGroup.remove(fp.mesh); fp.mat.dispose(); flamePatches.splice(i, 1); }
    }

    // 8.5 Floating 3D Emerald Heal Hearts
    let healed = 0;
    for (let i = healOrbs.length - 1; i >= 0; i--) {
      const ho = healOrbs[i];
      ho.life -= rawDt;
      ho.mesh.rotation.y += rawDt * 2.8;
      ho.mesh.position.y = 0.62 + Math.sin(t * 4.2 + i) * 0.12;
      if (Math.hypot(heroX - ho.x, heroZ - ho.z) < 1.25) {
        healed += ho.heal;
        spawnShockRing(new Vector3(heroX, 0.25, heroZ), 0x42f58d, 2.4, 0.30);
        xpGroup.remove(ho.mesh); ho.mat.dispose(); ho.ringMat.dispose();
        healOrbs.splice(i, 1);
      } else if (ho.life <= 0) {
        xpGroup.remove(ho.mesh); ho.mat.dispose(); ho.ringMat.dispose();
        healOrbs.splice(i, 1);
      }
    }

    // 8.6 Floating 3D Full-Map Magnet Beacons
    let magnetPicked = false;
    for (let i = magnetOrbs.length - 1; i >= 0; i--) {
      const mo = magnetOrbs[i];
      mo.life -= rawDt;
      mo.mesh.rotation.y += rawDt * 3.6;
      mo.mesh.position.y = 0.68 + Math.sin(t * 5.2 + i) * 0.14;
      if (Math.hypot(heroX - mo.x, heroZ - mo.z) < 1.45) {
        magnetPicked = true;
        spawnShockRing(new Vector3(heroX, 0.25, heroZ), 0x38f6ff, 12.5, 0.55);
        spawnShockRing(new Vector3(heroX, 0.30, heroZ), 0xffd138, 7.5, 0.42);
        xpGroup.remove(mo.mesh); mo.mat.dispose(); mo.ringMat.dispose(); mo.haloMat.dispose();
        magnetOrbs.splice(i, 1);
      } else if (mo.life <= 0) {
        xpGroup.remove(mo.mesh); mo.mat.dispose(); mo.ringMat.dispose(); mo.haloMat.dispose();
        magnetOrbs.splice(i, 1);
      }
    }

    // 8.7 Floating 3D Golden Relic Chests
    let chestPicked = false;
    for (let i = chestOrbs.length - 1; i >= 0; i--) {
      const co = chestOrbs[i];
      co.life -= rawDt;
      co.mesh.rotation.y += rawDt * 2.4;
      co.mesh.position.y = 0.60 + Math.sin(t * 4.8 + i) * 0.14;
      if (Math.hypot(heroX - co.x, heroZ - co.z) < 1.55) {
        chestPicked = true;
        spawnShockRing(new Vector3(heroX, 0.25, heroZ), 0xffd138, 7.5, 0.50);
        spawnDebrisBurst(new Vector3(heroX, 0.9, heroZ), 0xffe066, 12, 7.8, 1.0, 0.45);
        xpGroup.remove(co.mesh); co.bodyMat.dispose(); co.trimMat.dispose(); co.ringMat.dispose(); co.haloMat.dispose();
        chestOrbs.splice(i, 1);
      } else if (co.life <= 0) {
        xpGroup.remove(co.mesh); co.bodyMat.dispose(); co.trimMat.dispose(); co.ringMat.dispose(); co.haloMat.dispose();
        chestOrbs.splice(i, 1);
      }
    }

    // 8.8 Floating 3D Orbital Supply Pods
    let supplyPicked = false;
    for (let i = supplyPods.length - 1; i >= 0; i--) {
      const sp = supplyPods[i];
      sp.life -= rawDt;
      if (sp.dropY > 0.55) {
        sp.dropY = Math.max(0.55, sp.dropY - rawDt * 24);
        sp.mesh.position.y = sp.dropY;
        if (sp.dropY <= 0.55) {
          spawnShockRing(new Vector3(sp.x, 0.12, sp.z), 0x38f6ff, 3.2, 0.35);
          addShake(0.12);
        }
      } else {
        sp.mesh.rotation.y += rawDt * 2.2;
        sp.mesh.position.y = 0.55 + Math.sin(t * 4.6 + i) * 0.12;
      }
      if (sp.dropY <= 1.0 && Math.hypot(heroX - sp.x, heroZ - sp.z) < 1.65) {
        supplyPicked = true;
        spawnShockRing(new Vector3(heroX, 0.25, heroZ), 0x38f6ff, 7.2, 0.45);
        spawnDebrisBurst(new Vector3(heroX, 0.9, heroZ), 0x38f6ff, 10, 7.2, 1.0, 0.40);
        xpGroup.remove(sp.mesh); sp.bodyMat.dispose(); sp.bandMat.dispose(); sp.beamMat.dispose(); sp.ringMat.dispose();
        supplyPods.splice(i, 1);
      } else if (sp.life <= 0) {
        xpGroup.remove(sp.mesh); sp.bodyMat.dispose(); sp.bandMat.dispose(); sp.beamMat.dispose(); sp.ringMat.dispose();
        supplyPods.splice(i, 1);
      }
    }

    // 8.9 Swirling 3D Black Holes (physically vacuum monsters inward!)
    for (let i = blackHoles.length - 1; i >= 0; i--) {
      const bh = blackHoles[i];
      bh.life -= rawDt;
      if (bh.life <= 0) {
        spawnShockRing(new Vector3(bh.x, 0.2, bh.z), 0xb47bff, 5.2, 0.35);
        vfxGroup.remove(bh.mesh); bh.coreMat.dispose(); bh.rimMat?.dispose?.(); bh.discMat.dispose(); bh.swirlMat.dispose(); bh.debrisMat?.dispose?.(); bh.haloMat.dispose();
        blackHoles.splice(i, 1);
        continue;
      }
      const k = Math.min(1, bh.life / bh.maxLife);
      bh.disc.rotation.y = t * 5.2;
      bh.swirl.rotation.y = -t * 8.5;
      if (bh.debrisGroup) { bh.debrisGroup.rotation.y = t * 4.8; bh.debrisGroup.rotation.z = Math.sin(t * 3.2) * 0.25; }
      bh.mesh.scale.setScalar(0.75 + Math.sin((1 - k) * Math.PI) * 0.45);
      for (const e of entities) {
        if (e.dead) continue;
        const dx = bh.x - e.x;
        const dz = bh.z - e.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6 && dist < bh.radius) {
          const pull = (e.isBoss ? 3.5 : 13.5) * rawDt;
          const rp = resolveArenaPos(e.x + (dx / dist) * pull, e.z + (dz / dist) * pull, e.radius || 0.6);
          e.x = rp.x; e.z = rp.z;
        }
      }
    }

    // 9. Magnetized Glowing XP Gems
    const xpCollected = [];
    for (let i = xpOrbs.length - 1; i >= 0; i--) {
      const xo = xpOrbs[i];
      xo.age += rawDt;
      xo.gem.rotation.y += rawDt * 4.5;
      xo.gem.rotation.x += rawDt * 2.4;
      if (xo.age < 0.26) {
        xo.vel.y -= 15 * rawDt;
        xo.mesh.position.addScaledVector(xo.vel, rawDt);
        if (xo.mesh.position.y < 0.36) { xo.mesh.position.y = 0.36; xo.vel.y *= -0.35; }
      } else {
        const dx = heroX - xo.mesh.position.x;
        const dz = heroZ - xo.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < pickupRadius) {
          const pull = 14.5 + (pickupRadius - dist) * 2.8;
          xo.mesh.position.x += (dx / Math.max(0.01, dist)) * pull * rawDt;
          xo.mesh.position.z += (dz / Math.max(0.01, dist)) * pull * rawDt;
          xo.mesh.position.y += (0.85 - xo.mesh.position.y) * Math.min(1, rawDt * 9);
        } else {
          xo.mesh.position.y = 0.42 + Math.sin(t * 4.2 + i) * 0.10;
        }
        if (dist < 0.85) {
          xpCollected.push(xo.value);
          xpGroup.remove(xo.mesh); xo.mat.dispose(); xo.glowMat.dispose();
          xpOrbs.splice(i, 1);
        }
      }
    }

    // 10. Studio VFX Update (feathered shocks, spark needles, comic clouds, flashes, volumetric pillars, scorch craters, telegraphs)
    for (let i = fxList.length - 1; i >= 0; i--) {
      const fx = fxList[i];
      fx.life -= rawDt;
      if (fx.life <= 0) {
        vfxGroup.remove(fx.mesh);
        fx.mat?.dispose?.();
        fx.fillMat?.dispose?.();
        fx.rockMat?.dispose?.();
        fxList.splice(i, 1);
        continue;
      }
      const k = 1 - fx.life / fx.maxLife;
      if (fx.type === 'spark') {
        fx.vel.y -= 16.5 * rawDt;
        fx.mesh.position.addScaledVector(fx.vel, rawDt);
        if (fx.mesh.position.y < 0.10) {
          fx.mesh.position.y = 0.10;
          fx.vel.y = Math.abs(fx.vel.y) * 0.36;
          fx.vel.x *= 0.68; fx.vel.z *= 0.68;
        }
        fx.mat.opacity = Math.max(0, 1 - k * k);
      } else if (fx.type === 'cloud3d') {
        fx.mesh.position.x += fx.vx * rawDt;
        fx.mesh.position.y += fx.vy * rawDt;
        fx.mesh.position.z += fx.vz * rawDt;
        fx.vx *= Math.max(0, 1 - rawDt * 4.0);
        fx.vz *= Math.max(0, 1 - rawDt * 4.0);
        // Stylised comic puff curve: rapid expand to s1, then clean shrink-pop away!
        const popScale = k < 0.45
          ? fx.s0 + (fx.s1 - fx.s0) * Math.sin((k / 0.45) * Math.PI * 0.5)
          : fx.s1 * Math.max(0.04, 1 - ((k - 0.45) / 0.55) * 0.92);
        fx.mesh.scale.setScalar(popScale);
        fx.mat.opacity = Math.max(0, (1 - k * k) * 0.92);
      } else if (fx.type === 'cloud') {
        fx.mesh.position.x += fx.vx * rawDt;
        fx.mesh.position.y += fx.vy * rawDt;
        fx.mesh.position.z += fx.vz * rawDt;
        fx.vx *= Math.max(0, 1 - rawDt * 3.5);
        fx.vz *= Math.max(0, 1 - rawDt * 3.5);
        fx.mesh.scale.setScalar(fx.s0 + (fx.s1 - fx.s0) * Math.sqrt(k));
        fx.mat.opacity = Math.max(0, (1 - k) * 0.88);
      } else if (fx.type === 'flash') {
        fx.mesh.scale.setScalar(fx.baseScale * (0.72 + k * 0.55));
        fx.mat.opacity = Math.max(0, (1 - k) * 0.96);
      } else if (fx.type === 'ring') {
        fx.mesh.scale.setScalar(0.35 + Math.sqrt(k) * fx.maxScale);
        fx.mat.opacity = Math.max(0, (1 - k) * 0.92);
      } else if (fx.type === 'pillar') {
        const shrink = Math.max(0.15, 1 - k * 0.72);
        fx.mesh.scale.set(shrink, 1, shrink);
        fx.mat.opacity = Math.max(0, (1 - k) * 0.94);
        if (fx.fillMat) fx.fillMat.opacity = Math.max(0, (1 - k * 1.2) * 0.95);
      } else if (fx.type === 'scorch') {
        fx.mat.opacity = Math.max(0, (1 - k) * 0.85);
      } else if (fx.type === 'ribbon') {
        fx.mat.opacity = Math.max(0, (1 - k) * 0.88);
      } else if (fx.type === 'telegraph') {
        fx.mat.opacity = 0.58 + Math.abs(Math.sin(t * 16)) * 0.36;
        if (fx.inner) fx.inner.scale.setScalar(Math.max(0.08, k * fx.radius));
      }
    }

    return { dt, boltHits, barrelExplosions, heroHits, xpCollected, flamePatches, healed, magnetPicked, chestPicked, supplyPicked };
  }

  function dispose() {
    scene.remove(worldRoot);
    clearAllDynamic();
    for (const tex of Object.values(vfxTex)) tex?.dispose?.();
    floorTex?.dispose?.(); floorNorm?.dispose?.(); floorRough?.dispose?.(); seaTex?.dispose?.();
    templeStoneTex?.dispose?.(); curbStoneTex?.dispose?.();
    geoQuadFlat.dispose(); geoUnitPlane.dispose(); geoBeamPlaneH.dispose(); geoBeamPlaneV.dispose(); geoXpGem.dispose(); geoSphere.dispose(); geoSmoothSphere.dispose();
    geoBolt.dispose(); geoMissile.dispose(); geoSawDisc.dispose(); geoSawTooth.dispose();
    geoFlameCone.dispose(); geoCrossV.dispose(); geoCrossH.dispose(); geoLane.dispose();
    geoHemiDome.dispose(); geoTorusRing.dispose(); geoAccretionRing.dispose(); geoRockChunk.dispose(); geoMagmaCol.dispose(); geoTrailCone.dispose(); geoComicPuff.dispose(); geoSparkShard.dispose(); geoSlashArc3D.dispose(); contactShadowMat.dispose(); spokeGeo.dispose(); daisOuterGeo.dispose(); daisInnerGeo.dispose();
    bannerGeo.dispose(); waterfallGeo.dispose(); rayGeo.dispose(); thrusterGeo.dispose();
    geoFacetLeaf.dispose(); geoBud.dispose(); geoHeroArc.dispose(); geoHeroTick.dispose();
    padGeoBase.dispose(); padGeoBevel.dispose(); padGeoCore.dispose(); padGeoClamp.dispose(); padGeoArrow.dispose(); padBaseMat.dispose(); padClampMat.dispose();
    for (const jp of jumpPadMeshes) { jp.coreMat.dispose(); jp.ringMat.dispose(); jp.ring2Mat.dispose(); jp.arrowMat.dispose(); jp.glowMat.dispose(); }
    jumpTargetOuterMat.dispose(); jumpTargetInnerMat.dispose();
    bossBeamOuterMat.dispose(); bossBeamCoreMat.dispose(); bossBeamGlowMat.dispose();
    shrineOuterMat.dispose(); shrineFillMat.dispose(); shrineBeamMat.dispose(); shrineGemMat.dispose(); cloneRingMat.dispose();
    pGeo.dispose(); pMat.dispose(); floorMat.dispose(); daisOuterMat.dispose(); daisInnerMat.dispose(); rimMat.dispose(); rimTrimMat.dispose(); cliffMat.dispose();
    medallionMat.dispose(); centerGlowMat.dispose(); seaMat.dispose(); foamRingMat.dispose();
    cloudSpriteMat.dispose(); shrubMat.dispose(); shrubHiMat.dispose(); shrubBudMat.dispose();
    microRubbleMat.dispose(); microMossMat.dispose(); microCrackMat.dispose(); sunPatchMat.dispose();
    brazierOuterMat.dispose(); brazierInnerMat.dispose(); brazierGlowMat.dispose();
    bannerMat.dispose(); waterfallMat.dispose(); mistMat.dispose(); skyHaloMat.dispose();
    ancientStoneRingMat.dispose(); ancientRuneGlowMat.dispose();
    ancientRingGeoA.dispose(); ancientRingGeoB.dispose(); ancientRuneGeo.dispose();
    rayMat.dispose(); lockMat.dispose(); heroRingMat.dispose(); heroSoftGlowMat.dispose(); heroDomeMat.dispose();
    thrusterMat.dispose(); thrustGlowMat.dispose(); sawOrbitMat.dispose(); aimLineMat.dispose();
    boltCoreMat.dispose(); iceShellMat.dispose(); isletTopMat.dispose(); isletRimMat.dispose();
  }

  return {
    loadModel,
    setWorld,
    setRigMode,
    applyHeroSkin,
    setHeroState,
    setJumpPadStates,
    setJumpLandingTarget,
    setBossBeam,
    spawnMagmaPillar,
    spawnBlizzardBurst,
    setShrineState,
    getClonePos,
    getActivePickups,
    parryEnemyProjectiles,
    spawnSupplyPod,
    spawnBlackHole,
    setLockTarget,
    resolveArenaPos,
    triggerHeroShot,
    triggerHeroDashFx,
    addShake,
    triggerHitStop,
    triggerSlowMo,
    syncOrbitingWeapons,
    getSawPositions,
    getDronePositions,
    spawnBarrels,
    addBarrel,
    getAliveBarrels,
    getAliveBarrelCount,
    detonateBarrelNear,
    clearBarrels,
    clearEnemyProjectiles,
    countNearEnemyProjectiles,
    spawnPlayerBolt,
    spawnLightningChain,
    spawnFlamePatch,
    spawnTracer,
    spawnDebrisBurst,
    spawnImpactSpark,
    spawnShockRing,
    spawnComicExplosion,
    spawnScorchCrater,
    spawnMeteorStrike,
    spawnTelegraphRing,
    spawnDashLane,
    spawnEnemyOrb,
    spawnMortarLob,
    spawnXpOrb,
    spawnHealOrb,
    spawnMagnetOrb,
    spawnChestOrb,
    attachEnemy,
    flashEnemyHit,
    breakEnemyShield,
    killEnemyVisual,
    removeEnemyVisual,
    clearAllDynamic,
    projectToScreen,
    getHeroPos: () => ({ x: heroX, z: heroZ }),
    getActiveWorld: () => activeWorld,
    update,
    dispose,
  };
}
