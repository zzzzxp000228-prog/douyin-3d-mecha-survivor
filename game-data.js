// 《3D星穹机甲：元素割草》完整耐玩版核心数据表（3大世界×9主线关+无尽狂潮、8种实感3D进化武器、4大双技能羁绊共鸣、4套机甲涂装、6项永久强化、8项悬赏成就）

export const WORLDS = [
  {
    id: 0,
    name: '落日遗迹浮岛',
    short: '落日神殿',
    skyTop: '#2e7ad1',
    skyMid: '#72b6ee',
    skyHoriz: '#ffe0a8',
    fogCol: '#d9cbb8',
    fogNear: 38,
    fogFar: 98,
    sunCol: 0xffe6be,
    sunInt: 2.82,
    hemiSky: 0x7cb6f0,
    hemiGnd: 0x33405c,
    rimCol: 0x48d8ff,
    deckTint: 0xeae2d6,
    seaCol: 0x1a7f9e,
    seaEmit: 0x0a384c,
    accent: '#22d9ff',
    accentHex: 0x22d9ff,
    bossName: '熔核巨角霸王',
    bossTheme: { body: 0x221d33, armor: 0xeb2b34, glow: 0xff6b14 },
  },
  {
    id: 1,
    name: '熔核黑曜圣殿',
    short: '熔核圣殿',
    skyTop: '#240c2a',
    skyMid: '#6e2238',
    skyHoriz: '#ff7a38',
    fogCol: '#4c1e28',
    fogNear: 32,
    fogFar: 88,
    sunCol: 0xffb878,
    sunInt: 2.95,
    hemiSky: 0xd67858,
    hemiGnd: 0x1a0c14,
    rimCol: 0xff5a18,
    deckTint: 0x705c66,
    seaCol: 0xe63c14,
    seaEmit: 0xb82406,
    accent: '#ff7a2b',
    accentHex: 0xff7a2b,
    bossName: '赤炎炼狱魔像',
    bossTheme: { body: 0x1a141c, armor: 0xff5a18, glow: 0xffd028 },
  },
  {
    id: 2,
    name: '霜晶天空神坛',
    short: '霜晶神坛',
    skyTop: '#164c9e',
    skyMid: '#52b8f5',
    skyHoriz: '#dcfeff',
    fogCol: '#9ad8f4',
    fogNear: 34,
    fogFar: 94,
    sunCol: 0xf4fcff,
    sunInt: 2.86,
    hemiSky: 0x8ce2ff,
    hemiGnd: 0x1e385c,
    rimCol: 0x38f8ff,
    deckTint: 0xbad6e6,
    seaCol: 0x1e6091,
    seaEmit: 0x0f3254,
    accent: '#42f5ff',
    accentHex: 0x42f5ff,
    bossName: '冰冠星穹泰坦',
    bossTheme: { body: 0x1b2b48, armor: 0x2caeff, glow: 0x72ffff },
  },
];

export const MECH_SKINS = [
  {
    id: 'vanguard',
    name: '星穹游侠',
    desc: '伤+10% · 必杀+15%',
    passiveName: '星穹谐振',
    passiveDesc: '全元素伤害+10%，必杀充能+15%',
    cost: 0,
    primary: 0xf2f7ff,
    secondary: 0x2072fa,
    glow: 0x14e8ff,
    accent: '#22e5ff',
    bonusAtk: 1.10,
    bonusSpd: 1.0,
    ultMult: 1.15,
    dashCdMult: 1.0,
    parryDmgMult: 1.0,
    waveShield: 0,
    pickupMult: 1.0,
    coinMult: 1.0,
    startUpgrade: null,
  },
  {
    id: 'inferno',
    name: '赤金重装',
    desc: '冲刺-20% · 弹反×2',
    passiveName: '熔核反击',
    passiveDesc: '冲刺冷却-20%，斩弹伤害翻倍，自带烈焰',
    cost: 320,
    primary: 0xfff0e0,
    secondary: 0xe83828,
    glow: 0xff8818,
    accent: '#ff7a2b',
    bonusAtk: 1.22,
    bonusSpd: 1.0,
    ultMult: 1.0,
    dashCdMult: 0.80,
    parryDmgMult: 2.0,
    waveShield: 0,
    pickupMult: 1.0,
    coinMult: 1.0,
    startUpgrade: 'flame_trail',
  },
  {
    id: 'phantom',
    name: '雷霆幻影',
    desc: '每波护盾 · 破盾冰爆',
    passiveName: '霜雷壁垒',
    passiveDesc: '每波自带1层护盾，受击免伤并爆发冰环',
    cost: 680,
    primary: 0xeef0ff,
    secondary: 0x7a38ff,
    glow: 0x38ffbe,
    accent: '#b47bff',
    bonusAtk: 1.12,
    bonusSpd: 1.18,
    ultMult: 1.0,
    dashCdMult: 1.0,
    parryDmgMult: 1.0,
    waveShield: 1,
    pickupMult: 1.0,
    coinMult: 1.0,
    startUpgrade: 'lightning',
  },
  {
    id: 'valkyrie',
    name: '苍穹圣骑',
    desc: '吸星+35% · 金币+25%',
    passiveName: '黄金猎手',
    passiveDesc: '吸星范围+35%，金币收益+25%，自带光刃',
    cost: 1180,
    primary: 0xfff9e6,
    secondary: 0xf4b224,
    glow: 0x38f6ff,
    accent: '#ffd166',
    bonusAtk: 1.28,
    bonusSpd: 1.10,
    ultMult: 1.0,
    dashCdMult: 1.0,
    parryDmgMult: 1.0,
    waveShield: 0,
    pickupMult: 1.35,
    coinMult: 1.25,
    startUpgrade: 'sawblades',
  },
];

// 5 Rotating Daily Mutator Challenges (seeded by local YYYY-MM-DD date)
export const DAILY_MUTATORS = [
  {
    id: 'barrel_fiesta',
    name: '爆桶狂欢日',
    desc: '油桶翻倍快刷 · 爆桶伤害+50%',
    color: '#ff8824',
    reward: 260,
    stageNum: 4,
  },
  {
    id: 'parry_rush',
    name: '极速弹反日',
    desc: '冲刺冷却减半 · 斩弹+30%必杀',
    color: '#38f6ff',
    reward: 260,
    stageNum: 5,
  },
  {
    id: 'glass_cannon',
    name: '玻璃大炮日',
    desc: '全伤害+60% · 受伤+40%',
    color: '#ff5268',
    reward: 260,
    stageNum: 6,
  },
  {
    id: 'frost_world',
    name: '极寒冰潮日',
    desc: '开局LV.2冰环 · 敌移速-15%',
    color: '#5ce8ff',
    reward: 260,
    stageNum: 7,
  },
  {
    id: 'gold_fever',
    name: '黄金狂潮日',
    desc: '财宝虫翻倍 · 金币收益×1.5',
    color: '#ffd166',
    reward: 260,
    stageNum: 3,
  },
];

export function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayDailyMutator() {
  const key = getTodayDateKey();
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return { ...DAILY_MUTATORS[hash % DAILY_MUTATORS.length], dateKey: key };
}

export const UPGRADES = [
  {
    id: 'spread',
    name: '多重散射炮',
    icon: 'spread',
    color: '#38e8ff',
    hex: 0x38e8ff,
    maxLv: 5,
    descByLv: [
      '双臂升级 3 弹道扇形脉冲重炮',
      '升级 4 弹道暴风压制 + 强击退',
      '升级 5 弹道满屏弹幕 + 伤害+22%',
      '升级 6 弹道全屏火力狂潮覆盖',
      '超武觉醒：6 联穿透金色星穹巨弹!',
    ],
  },
  {
    id: 'sawblades',
    name: '环绕光刃',
    icon: 'saw',
    color: '#ffae2b',
    hex: 0xffae2b,
    maxLv: 5,
    descByLv: [
      '召唤 2 把高速旋转光刃环身切割',
      '光刃增至 3 把 · 转速与半径提升',
      '光刃增至 4 把 · 触碰附加击退',
      '光刃增至 5 把 · 切割伤害+40%',
      '超武觉醒：6 把烈焰风暴巨刃!',
    ],
  },
  {
    id: 'missiles',
    name: '追踪微导',
    icon: 'missile',
    color: '#ff5e4d',
    hex: 0xff5e4d,
    maxLv: 5,
    descByLv: [
      '肩部导弹舱每 2.4s 齐射 2 枚追踪弹',
      '齐射增至 3 枚 · 爆破范围加大',
      '齐射增至 4 枚 · 冷却缩至 1.9s',
      '齐射增至 5 枚 · 爆炸伤害+35%',
      '超武觉醒：6 枚高爆蜂群集束导弹!',
    ],
  },
  {
    id: 'lightning',
    name: '连锁闪电',
    icon: 'bolt',
    color: '#b47bff',
    hex: 0xb47bff,
    maxLv: 5,
    descByLv: [
      '周期释放 3 连跳高压电弧并麻痹',
      '弹跳增至 4 敌 · 伤害提升 30%',
      '弹跳增至 5 敌 · 触发频率大幅加快',
      '弹跳增至 6 敌 · 麻痹时间翻倍',
      '超武觉醒：8 连跳天雷暴击网!',
    ],
  },
  {
    id: 'flame_trail',
    name: '烈焰喷射尾',
    icon: 'flame',
    color: '#ff7b24',
    hex: 0xff7b24,
    maxLv: 5,
    descByLv: [
      '奔跑与冲刺留下灼热熔岩火径',
      '火径半径加大 · 持续炙烤伤害+35%',
      '冲刺额外引爆一道环形火浪',
      '火径灼烧减速敌人并双倍叠伤',
      '超武觉醒：地狱烈焰宽幅焦土!',
    ],
  },
  {
    id: 'frost_nova',
    name: '极寒冰环',
    icon: 'frost',
    color: '#5ce8ff',
    hex: 0x5ce8ff,
    maxLv: 5,
    descByLv: [
      '每 3.6s 扩散极寒冰环冻结周围怪群',
      '冰环半径扩大 · 冻结增伤 +25%',
      '冷却缩至 2.7s · 碎冰飞溅伤害',
      '冰环命中 Boss 附加易伤碎甲',
      '超武觉醒：绝对零度全屏冰爆!',
    ],
  },
  {
    id: 'drones',
    name: '护卫浮游炮',
    icon: 'drone',
    color: '#42f58d',
    hex: 0x42f58d,
    maxLv: 5,
    descByLv: [
      '部署 1 台浮游无人机自动点射残血',
      '无人机增至 2 台 · 射速翻倍',
      '无人机发射穿透高能激光束',
      '无人机增至 3 台 · 火力全开',
      '超武觉醒：3 台黄金歼灭浮游炮!',
    ],
  },
  {
    id: 'overdrive',
    name: '超频核芯',
    icon: 'heart',
    color: '#ffd166',
    hex: 0xffd166,
    maxLv: 5,
    descByLv: [
      '射速+20% · 移速+10% · 立刻回血 35%',
      '暴击率+12% · 磁吸范围大幅扩大 · 回血',
      '射速再+20% · 冲刺冷却缩减 · 回血',
      '全伤害+25% · 移速再+10% · 回血',
      '满阶超频：生命上限+40 并回满血!',
    ],
  },
];

// 4 Real 3D Dual-Weapon Synergy Combos (automatically activate once both pair weapons are owned!)
export const SYNERGIES = [
  {
    id: 'superconduct',
    name: '磁暴超导',
    pair: ['lightning', 'frost_nova'],
    color: '#5ce8ff',
    desc: '冰环冻结瞬间触发高压电弧暴击 ×1.45',
  },
  {
    id: 'firestorm',
    name: '烈焰风暴',
    pair: ['sawblades', 'flame_trail'],
    color: '#ff7b24',
    desc: '环绕光刃燃起烈焰并沿途引爆灼烧火径',
  },
  {
    id: 'swarm_strike',
    name: '蜂群歼灭',
    pair: ['missiles', 'drones'],
    color: '#42f58d',
    desc: '浮游炮每次齐射额外追加追踪微导轰炸',
  },
  {
    id: 'star_overload',
    name: '星穹超载',
    pair: ['spread', 'overdrive'],
    color: '#ffd166',
    desc: '暴击回复生命且必杀充能速度翻倍',
  },
];

export const META_UPGRADES = [
  { id: 'atk',   name: '主炮火力', perLv: '+10% 伤害', max: 8, baseCost: 55, step: 42, color: '#ff7a2b' },
  { id: 'hp',    name: '陶瓷装甲', perLv: '+24 生命',  max: 8, baseCost: 50, step: 38, color: '#42f58d' },
  { id: 'spd',   name: '离子推进', perLv: '+5% 移速',  max: 6, baseCost: 60, step: 45, color: '#38e8ff' },
  { id: 'crit',  name: '暴击模组', perLv: '+5% 暴击',  max: 6, baseCost: 65, step: 50, color: '#ffd166' },
  { id: 'mag',   name: '晶球磁吸', perLv: '+18% 吸距', max: 6, baseCost: 48, step: 36, color: '#b47bff' },
  { id: 'armor', name: '护盾核心', perLv: '-6% 受伤',  max: 6, baseCost: 65, step: 52, color: '#5ce8ff' },
];

export function getMetaCost(id, curLv) {
  const m = META_UPGRADES.find((x) => x.id === id);
  if (!m || curLv >= m.max) return 0;
  return m.baseCost + curLv * m.step;
}

// 10 Achievement Bounties with instant Coin Claims inside Camp!
export const BOUNTIES = [
  { id: 'kill20',   name: '初露锋芒',   desc: '累计击杀 20 只怪物',     stat: 'totalKills',     target: 20,  reward: 90  },
  { id: 'combo12',  name: '连斩狂人',   desc: '单局达成 12 连斩狂暴',   stat: 'maxCombo',       target: 12,  reward: 110 },
  { id: 'barrel5',  name: '爆破专家',   desc: '累计引爆 5 个熔岩油桶',  stat: 'totalBarrels',   target: 5,   reward: 100 },
  { id: 'synergy1', name: '元素共鸣',   desc: '局内激活 1 个双技羁绊',  stat: 'totalSynergies', target: 1,   reward: 130 },
  { id: 'dodge1',   name: '闪避之王',   desc: '冲刺触发 1 次极限闪避',  stat: 'totalDodges',    target: 1,   reward: 110 },
  { id: 'chest1',   name: '寻宝猎人',   desc: '击杀 1 只黄金财宝虫',    stat: 'totalTreasures', target: 1,   reward: 140 },
  { id: 'nohit1',   name: '无伤战神',   desc: '单局无伤通关任意关卡',   stat: 'noHitClears',    target: 1,   reward: 220 },
  { id: 'speed1',   name: '极速破阵',   desc: '90秒内极速通关任意关卡', stat: 'speedClears',    target: 1,   reward: 200 },
  { id: 'stage3',   name: '神殿征服者', desc: '通关第 3 关太阳王座',    stat: 'clearedStages',  target: 3,   reward: 220 },
  { id: 'kill150',  name: '割草无双',   desc: '累计击杀 150 只怪物',    stat: 'totalKills',     target: 150, reward: 260 },
];

export const ENEMIES = {
  roller: {
    id: 'roller', name: '爆裂晶虫', model: 'enemy_roller', scale: 0.92,
    hp: 58, speed: 4.25, dmg: 17, radius: 0.56, xp: 14, coins: 8,
    role: 'swarm', color: 0xff5e28,
  },
  dasher: {
    id: 'dasher', name: '猩红刃蜂', model: 'enemy_dasher', scale: 0.95,
    hp: 90, speed: 4.9, dmg: 24, radius: 0.58, xp: 20, coins: 12,
    role: 'dash', color: 0xff2855, hover: 0.15,
  },
  shield: {
    id: 'shield', name: '重盾晶卫', model: 'enemy_shield', scale: 0.94,
    hp: 155, shield: 105, speed: 2.75, dmg: 26, radius: 0.68, xp: 28, coins: 18,
    role: 'shield', color: 0x8b46ff,
  },
  mortar: {
    id: 'mortar', name: '炎核炮蛛', model: 'enemy_mortar', scale: 0.92,
    hp: 115, speed: 2.0, dmg: 28, radius: 0.62, xp: 24, coins: 15,
    role: 'mortar', color: 0x3ee864,
  },
  treasure: {
    id: 'treasure', name: '黄金财宝虫', model: 'enemy_roller', scale: 1.12,
    hp: 110, speed: 5.0, dmg: 0, radius: 0.64, xp: 45, coins: 65,
    role: 'treasure', color: 0xffd138,
  },
};

export const STAGES = [
  {
    num: 1, worldId: 0, name: '1-1 落日废墟', hpMult: 1.0, rewardCoins: 115,
    waves: [
      ['roller','roller','roller','roller','roller','roller','roller','roller','dasher','dasher','roller','roller','roller','dasher','roller'],
      ['roller','roller','roller','roller','roller','dasher','dasher','dasher','shield','shield','roller','roller','mortar','roller','dasher','roller','mortar','roller'],
      ['roller','roller','roller','roller','dasher','dasher','dasher','shield','shield','mortar','mortar','roller','roller','roller','dasher','shield','roller','dasher','mortar'],
    ],
    bossHp: 1705, bossShield: 348,
  },
  {
    num: 2, worldId: 0, name: '1-2 断桥圣坛', hpMult: 1.18, rewardCoins: 145,
    waves: [
      ['roller','roller','roller','roller','roller','dasher','dasher','dasher','shield','shield','roller','roller','roller','dasher','roller','dasher','shield','roller'],
      ['roller','roller','roller','dasher','dasher','dasher','dasher','shield','shield','mortar','mortar','roller','roller','roller','dasher','mortar','dasher','roller','shield'],
      ['roller','roller','roller','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','roller','roller','dasher','dasher','roller','mortar','dasher','roller','shield'],
    ],
    bossHp: 2200, bossShield: 464,
  },
  {
    num: 3, worldId: 0, name: '1-3 太阳王座', hpMult: 1.36, rewardCoins: 185,
    waves: [
      ['roller','roller','roller','dasher','dasher','dasher','dasher','shield','shield','mortar','roller','roller','dasher','roller','mortar','dasher','roller','shield','roller'],
      ['roller','roller','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','roller','dasher','dasher','roller','shield','roller','mortar','dasher','roller','dasher'],
      ['roller','roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','roller','dasher','shield','mortar','dasher','roller'],
    ],
    bossHp: 2760, bossShield: 610,
  },
  {
    num: 4, worldId: 1, name: '2-1 熔岩矿道', hpMult: 1.56, rewardCoins: 220,
    waves: [
      ['roller','roller','roller','dasher','dasher','dasher','dasher','shield','shield','mortar','roller','roller','roller','dasher','mortar','dasher','shield','roller','mortar'],
      ['roller','roller','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','roller','dasher','dasher','mortar','roller','dasher','shield','roller','dasher','mortar'],
      ['roller','roller','roller','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','roller','shield','dasher','mortar','roller','shield'],
    ],
    bossHp: 3380, bossShield: 725,
  },
  {
    num: 5, worldId: 1, name: '2-2 黑曜熔炉', hpMult: 1.78, rewardCoins: 260,
    waves: [
      ['roller','roller','dasher','dasher','dasher','dasher','shield','shield','mortar','mortar','roller','roller','dasher','dasher','roller','shield','dasher','mortar','roller','shield'],
      ['roller','roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','roller','dasher','mortar','shield','roller'],
      ['roller','roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','shield','mortar','roller'],
    ],
    bossHp: 4060, bossShield: 870,
  },
  {
    num: 6, worldId: 1, name: '2-3 炼狱核心', hpMult: 2.02, rewardCoins: 300,
    waves: [
      ['roller','roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','roller','dasher','dasher','mortar','roller','shield','dasher','mortar','roller','dasher'],
      ['roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','shield','mortar','dasher','roller'],
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','shield','mortar','roller','dasher','dasher','shield','mortar','roller'],
    ],
    bossHp: 4805, bossShield: 1044,
  },
  {
    num: 7, worldId: 2, name: '3-1 霜风浮岛', hpMult: 2.28, rewardCoins: 340,
    waves: [
      ['roller','roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','roller','dasher','dasher','mortar','roller','shield','dasher','mortar','shield','roller'],
      ['roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','dasher','shield','mortar','roller'],
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','mortar','shield','dasher'],
    ],
    bossHp: 5580, bossShield: 1218,
  },
  {
    num: 8, worldId: 2, name: '3-2 极光冰殿', hpMult: 2.58, rewardCoins: 390,
    waves: [
      ['roller','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','dasher','shield','mortar','roller'],
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','mortar','roller','dasher','shield','mortar','dasher','roller'],
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','shield','mortar','mortar','mortar','mortar','roller','dasher','dasher','shield','roller','dasher','mortar','shield','dasher'],
    ],
    bossHp: 6510, bossShield: 1392,
  },
  {
    num: 9, worldId: 2, name: '3-3 星穹神巅', hpMult: 2.95, rewardCoins: 480,
    waves: [
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','dasher','shield','mortar','roller'],
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','shield','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','dasher','mortar','shield','dasher'],
      ['roller','dasher','dasher','dasher','dasher','dasher','shield','shield','shield','shield','mortar','mortar','mortar','mortar','roller','dasher','dasher','shield','mortar','roller','dasher','shield','mortar','dasher'],
    ],
    bossHp: 7750, bossShield: 1668,
  },
];

export function getEndlessStage(floor) {
  const worldId = (floor - 1) % WORLDS.length;
  const hpMult = 1.2 + (floor - 1) * 0.34;
  const count = Math.min(30, 18 + floor * 2);
  const pool = ['roller', 'roller', 'dasher', 'dasher', 'shield', 'mortar'];
  const mkWave = (n) => Array.from({ length: n }, (_, i) => pool[(i * 3 + floor) % pool.length]);
  return {
    num: floor,
    worldId,
    name: `无尽狂潮 · 第${floor}层`,
    hpMult,
    rewardCoins: 150 + floor * 45,
    waves: [mkWave(count), mkWave(count + 3)],
    bossHp: Math.round(2095 * hpMult),
    bossShield: Math.round(435 * hpMult),
  };
}
