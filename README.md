# 《3D星穹机甲：元素割草》

面向 **抖音小站（移动端竖屏）** 打造的 Three.js r160 原创风格化 3D 肉鸽割草射击互动内容（荒野乱斗 / 弓箭传说 3D 手感），总包体约 **2.69 MB**（低于 4 MB 限额）。

## 当前版本（v15）已实装核心特性

- **v15 崩溃根治、外层互动手感打磨与全链路稳定性加固（保留 v14.3 全部 3D 美术、零 PMREM 4 点补光、硬核难度与 4 页签营地）**：
  1. **根治外层第 2 次点击 P0 致命崩溃 & 全工程跨模块静态对齐**（`arena-stage.js`）：
     - 在 `createArenaStage()` 返回对象中正式导出 `spawnComicExplosion` 与 `spawnScorchCrater`，彻底修复 `scenes/feed.js:255-256` 触发陨星轰爆时抛出 `TypeError: stage.spawnComicExplosion is not a function`；完成全工程跨模块方法调用与导出静态审计（`MISSING_EXPORTS: 0`）。
  2. **外层 Feed 单击手感与油桶引导圈精准投影优化**（`scenes/feed.js` + `view.js`）：
     - 统一直接引爆红油桶（`精准引爆!`）、连点 1/2/3 次（`黑洞聚怪!` / `陨星轰爆!` / `连锁雷爆!`）与底部必杀（`黑洞清屏!`）的爆炸/弹坑与 `5.5s` 油桶刷新反馈；
     - 修正 `barrelHint` 世界坐标投影至红油桶几何中心（`y = 0.55`）并移除 `+28px` 硬编码偏移，金色双脉动环跨 DPR 死锁左红油桶中心，点击波纹升级为双环同心反馈。
  3. **清零冗余 `AudioContext` 告警 & 场景切换状态清理**（`audio.js` + `scenes/detail.js`）：
     - `audio.js` 全面切至 `dy.createInnerAudioContext()` 优先 + `HTMLAudioElement` 兜底，彻底移除冗余 `window.AudioContext / resume / suspend`，实现 `0` 条 `common.runtime-audio` / `AudioContext` 告警；`scenes/detail.js` `unmount()` 补全 `ultMeteors / joyDx / joyDz` 状态清理，确保 Feed ↔ Detail 往返零残留。
- **v14 封顶画质打磨 + 硬核动作难度重平衡（已完整保留）**：
  1. **主角机甲 `hero_mecha` 补齐 v13 同级精雕**（Blender 4.2 + `character-3d` 四向正交验货 + `512×512` POT Cycles `Standard` 烘焙 `tex_hero_mecha.jpg`）：
     - 完整保留 12 个 `Part_*` 非蒙皮关节与 5 个 `Mat_*` 换肤材质槽（兼容 4 套皮肤 `vanguard / inferno / phantom / valkyrie` 干净换色），新增锐利战甲倒角、双目发光战术面罩与金饰 V 角、能量导槽肩甲、带散热鳍片与枪口制退器的双联脉冲步枪、4 片百叶散热喷气背包及六边形星核反应炉。
  2. **地表去平铺宏观着色器（零包体增量）**（`arena-stage.js` `v14-world-floor`）：
     - 为 `floorMat` 注入基于世界坐标 `vWorldPos.xz` 的双频低频噪声着色器，叠加 ±7.5% 暖冷色调漂移、轻微云影明暗变化与边缘风沙渐暗，彻底打破 `4.5×4.5` 地砖平铺重复感；并改为同步挂接法线/粗糙度贴图避免冷启动多次重编译。
  3. **黑曜金钻财宝虫 + 远景浮空符文石环 + 电影级轻量化氛围**（`arena-stage.js` + `view.js` + `game-data.js`）：
     - 黄金财宝虫升级为深黑曜石甲壳 + 背部自转黄金钻簇（`treasureCrown`）；远景天空新增双层倾斜旋转古神殿浮空符文石环（随世界切换配色）；加深世界 2 熔核圣殿与世界 3 霜晶神坛的冷暖光影与雾效对比；
     - `view.js` 新增零 `clip`/零渐变的 4 边轻量化电影暗角、锐利受击红边与 `< 30% HP` 脉动低血危险红晕。
  4. **硬核动作难度重平衡与怪物/Boss 侵略性升级**（`game-data.js` + `scenes/detail.js` + `arena-stage.js`）：
     - **主角节奏与生存收紧**：基础生命 `120→100`、受击无敌 `0.65s→0.40s`、冲刺冷却 `2.65s→3.45s`、开局必杀 `0.65→0.15`；主武器基伤 `20→16`、射速冷却 `0.25s→0.28s`；泰坦祝福改为 `5.5s` 65% 减伤霸体（取消无敌）、全图时停改为 `3.8s` 85% 极缓（`0.15×` 敌怪/弹幕速度且碰撞仍结算伤害）、FEVER 需 `18` 连杀触发（暴击 `+35%`）、收紧星穹超载/波次/爆桶/宝箱/空投回血量；
     - **怪潮与机制压迫感提升**：全怪血量/伤害/移速上调，波次规模 `+25–30%`、刷怪间隔 `0.38s→0.26s`、同屏上限 `18→24`；Boss 血量 `+55%`、护盾 `+45%`、全技能冷却 `-22%`，半血二阶段瞬发 12 发环形红弹并召唤 2 刃蜂 + 1 炮蛛护卫；爆裂晶虫阵亡后 `0.55s` 原地自爆（`2.2m` / `16` 伤）、猩红刃蜂冲刺冷却 `1.35s` / 速度 `12.8` 且尾段补射 2 发夹角红弹、炎核炮蛛冷却 `2.15s` 且落地残留 `2.6s` 酸液毒潭（每 `0.45s` 造成 `7` 点伤害）。
- **v13 商业手游级美术细节与着色精修（已完整保留）**：
  1. **高反差暗曜石/暗枪铁敌方阵营重塑 + `character-3d` 四向正交卡关验收**（Blender 4.2 `assets/models/*.gltf` + Cycles `Standard` 色彩变换高对比烘焙 JPG 贴图）：
     - 彻底告别淡米/灰白塑料感，全敌方阵营统一改用 **深曜石蓝黑 / 暗枪铁重甲底座 + 高饱和黑黄工业警示斜纹 + 发光玻璃能量穹顶/复眼/熔岩缝隙**：`enemy_roller`（重甲锯齿锹甲 + 黑黄大钳 + 琥珀橙反应舱 + 6 条粗实关节护甲腿，`768×768`）、`enemy_mortar`（暗枪铁重炮蛛 + 酸橙透亮毒囊穹顶 + 三段式重装甲蝎尾炮，`768×768`）、`enemy_dasher`（暗影掠翼刃蜂 + 亮红霓虹刃边 + 炫青玻璃座舱盖，`768×768`）、`enemy_shield`（深午夜蓝防暴盾卫 + 超大倒角黑黄斜纹盾与青蓝能量视窗，`768×768`）、`boss_titan`（倒三角威压比例炎魔泰坦 + 多层斜角肩甲/双巨角/背翼散热阵列/裂纹熔岩胸核，`1024×1024`）；
     - 严格保留 `Part_*` 非蒙皮多关节命名与父子轴心，每套模型均保存独立 `.blend` 并通过 `character-3d` 正/45°/侧/背四向正交拼图肉眼验货后导出。
  2. **风格化商业 Cel-PBR 着色器升级**（`arena-stage.js` `v13-stylized-cel-pbr`）：
     - 基于 Three.js `r160` 轻量 `onBeforeCompile` 在保留真实贴图与 PCF 阴影的前提下，注入 **冷蓝暗部提亮 + 背光侧暗轮廓压边 + 方向性受光侧边缘高光（Rim Light）**，形成 4 阶清晰明暗层次，让角色与怪潮从暖阳砂岩场地中立体跳脱。
  3. **古神殿残墙、削面灌木、符文弹射跳板与地表光影氛围精修**（`env_props.gltf` `1024×1024` + `arena-stage.js`）：
     - 重塑 `Prop_Wall` 为多层级古神殿石砌残墙 + 凹陷青铜发光符文碑 + 层叠青苔；将周边灌木与 `Prop_Tree` 替换为 **多瓣削面暖绿叶簇 + 金色能量花芽**（利用原生非索引 `OctahedronGeometry` 零额外着色器变体）；
     - 升级 4 座弹射跳板为 **暗钢斜切底座 + 4 枚古铜工业卡扣 + 青金双环反向旋转 + 悬浮全息上升箭头**；新增 10 处零碰撞地表微细节（风化碎石、裂纹地砖与墙角苔藓）及 3 处倾斜丁达尔阳光地面光斑。
  4. **3D 战斗特效与伤害飘字/横幅精修**（`arena-stage.js` + `scenes/detail.js` + `view.js`）：
     - `geoComicPuff` 升级为 **4 瓣有机簇状 3D 漫画云团网格**；`createCrescentSlashGeo` 新增 **顶点色渐变**（炽白金前锋刀尖→自然渐隐透明拖尾）；主角脚环替换为 **纤细低饱和青色双弧分段战术环**；
     - `addPopup` 新增防重叠水平微散开与抛物弹跳轨迹，波次横幅 `banner` 上移至顶部 HUD 区间，彻底避免与画面中心伤害飘字打架。
- **v12 商业手游美术与多关节动作重构（已完整保留）**：
  1. **6 套高辨识度多关节 3D 模型 + Cycles 手绘风格烘焙 UV 贴图**（Blender 4.2 `assets/models/*.gltf` + `tex_*.jpg`）：
     - 彻底重做 6 套角色与怪物模型（零方块素模）：`hero_mecha`（发光面罩头盔、斜肩装甲、胸口反应炉、双段大腿/小腿/脚掌、双段肩/肘/双联脉冲步枪、双喷口推进背包，12 个独立关节）、`enemy_roller`（弯弧甲壳 + 黑黄警示条纹锯齿大钳 + 发光复眼 + 6 条独立机械节肢，9 关节）、`enemy_dasher`（流线掠翼机壳 + 能量核心舱 + 旋转涡轮刃翼 + 俯冲尖喙，4 关节）、`enemy_shield`（厚重倒角黑黄条纹防暴盾 + 独眼头盔 + 粗壮四肢，8 关节）、`enemy_mortar`（弧形能量炮穹顶 + 6 条机械节肢 + 3 段可卷曲蝎尾迫击炮，10 关节）、`boss_titan`（多角威压头盔 + 可动咆哮下颚 + 胸口熔核 `WeakCore_Main` + 翼状散热片 + 双肩炮 + 利爪双臂与重甲双足，17 关节）；
     - 全部模型在 Blender 4.2 展开非重叠 UV 并 Cycles 烘焙 `512×512` 手绘风格化 JPG 贴图（顶底明暗渐变 + 凹槽深色 AO + 装甲接缝线 + 边缘高光磨损 + 黑黄警示涂装，零 `.webp`）。
  2. **真多关节步态与战斗动作机**（`arena-stage.js`，纯父子关节节点层级，零 `SkinnedMesh`）：
     - **主角**：真实双腿交替奔跑/冲刺前倾、下半身随移动方向 + 上半身独立转向瞄准、开火时左右枪臂交替后坐力与枪身回弹、踩跳板空中缩身翻滚与落地单膝砸地、冲刺留下 **3D 半透明机甲实体残影 + 3D 速度锥**；
     - **4 类小怪 & Boss**：6 足虫交替三角步态 + 张合双钳夹击、刺客冲刺前倾斜收翼蓄力、盾卫举盾压低重心推进、炮蛛发炮底盘下压 + 3 段蝎尾后坐回弹、Boss 咆哮蓄力前摇 / 挥砸与开胸扫射 / 破韧单膝跪地抽搐，全面取代卡通压扁弹跳。
  3. **风格化 3D 体积特效替代 2D 扁平贴片**（`arena-stage.js`）：
     - 爆炸与爆烟升级为 **5–8 颗受光 3D 立体球形漫画云团网格**（`geoComicPuff`，暖橙→暖灰膨胀上飘缩灭），彻底替换 `vfx_smoke_puff` 扁平黄块；
     - 环绕光刃与近战挥斩升级为 **3D 弯曲月牙刀光曲面网格**（`geoSlashArc3D`），受击飞溅采用细锐 **3D 火花碎片**（`geoSparkShard`），所有角色、怪物、Boss 与掩体脚下补齐柔和 **底部接触暗影（Contact Shadow）**，并清理废弃的 `assets/vfx/vfx_magic_circle.png`（-145 KB）。
  4. **统一商业手游地表与神殿残墙场景视觉**（`assets/models/tex_stone_floor.jpg` + `env_props.gltf` + `view.js` + `game-data.js`）：
     - 彻底替换高对比黑缝砖地为 **`1024×1024` 无缝低对比手绘神殿砂岩大板**（`4.5×4.5` 平铺 + 柔和法线/粗糙度贴图），让地面退作沉稳基底、主角与弹道成为绝对视觉焦点；
     - 重做 `Prop_Wall` 掩体为带倒角浮雕、基座碎石与青苔的 **古神殿残墙/矮石坛**（配 `512×512` 烘焙 `tex_env_props.jpg`），并拉顺近景清晰 + 远景柔和空气透视雾效（`fogNear: 38 / fogFar: 98`）与冷暖明暗光影（`hemi: 0.54` / `sun: 2.82` / `rim: 1.12`）。
- **v11 真 3D 立体场景纵深（已完整保留）**：
  1. **打破平板地板，建真实 3D 立体场景纵深**（`arena-stage.js` + Blender 4.2 `assets/models/env_props.gltf` + PBR 贴图）：
     - 竞技场中央升级为 **真实 3D 八角浅浮雕祭台**（多层倒角阶梯 + 实体镶边 + 悬浮能量环），彻底取代平面地面 PNG 法阵；
     - 场周新增 **带厚度与倒角的 3D 实体石框镶边、四角棱堡、断拱门（`Prop_Arch`）、残垣石阶（`Prop_Steps`）、多层次悬崖岩石底座（`Prop_CliffRock`）与 3D 实体晶簇**，相机移动时具备清晰的前后景 3D 视差；
     - 地砖重制为低饱和、高质感切石 PBR 贴图套件（`tex_stone_floor.jpg` + `tex_stone_normal.jpg` + `tex_stone_roughness.jpg` + `tex_temple_stone.jpg`），消除高饱和平铺壁纸感，突出主角、怪潮与技能焦点。
  2. **真 3D 体积特效替代 2D 平面贴纸**（`arena-stage.js`）：
     - 瀑布升级为 **3D 弧形曲面水体 + 立体水雾**，跳板升级为 **3D 多层悬浮能量环**；
     - 技能与护盾全面 3D 体积化：**3D 半球能量护盾穹顶**、**黑洞 3D 双倾斜吸积扭曲环 + 8 颗轨道旋转 3D 碎石**、**Boss 3D 实体立柱岩浆喷发**、**3D 实体陨石块 + 等离子光柱**、以及 **带实体发光核心与锥形 3D 拖尾的导弹/弹道**。
  3. **雕塑级硬表面 3D 模型 + 烘焙 AO + Fresnel 边缘轮廓光**（`assets/models/*.gltf` + `arena-stage.js`）：
     - 使用 Blender 4.2 将主角机甲、4 类怪（滚轮晶虫 / 刃蜂 / 重盾晶卫 / 炮蛛）与巨角泰坦 Boss 全面重构为 **多层硬表面分件装甲**（倒角胸甲、肩甲、凹陷发光面罩/反应堆、厚重炮管、实体关节），并烘焙 **真实射线追踪顶点 AO（`COLOR_0`）**；
     - 在 Three.js `r160` 侧通过轻量 `onBeforeCompile`（`v11-fresnel-rim`）为角色与怪物注入柔和 **Fresnel 边缘轮廓光（Rim Light）**，彻底消除塑料感并从场景中立体跳脱。
  4. **电影感明暗光影与更立体的 3/4 机位**（`view.js` + `game-data.js` + `arena-stage.js`）：
     - 压低半球环境光至 `0.58`，抬高暖阳主光至 `2.75` 并压低至斜射角 `(16, 14.5, 11.5)`，搭配冷蓝暗部补光与 `1.45` 背光，拉出清晰修长的 3D 实时投影与冷暖层次；
     - 微调详情页相机至更立体的 3/4 俯角（`camGoalY: 10.2` / `camGoalZ: heroZ + 13.4`），同时保持四角贴墙全量锁定在屏内不丢人。
- **v10 五大核心爽感与耐玩度升级（已完整保留）**：
  1. **三选一羁绊高亮提示 + 武器满级超武进化**（`scenes/detail.js` + `view.js`）：升级三选一卡片直接高亮「可激活羁绊」与「搭档武器配方」；当任意武器升至 `LV.5` 且对应羁绊已激活时，自动进化为超武形态（如散射 7 连 3 穿透、链雷 10 跳必爆电环、导弹 7 连扩爆、冰霜 9.5m 爆雷等）。
  2. **4 套机甲涂装专属被动天赋**（`game-data.js` + `scenes/detail.js` + `view.js`）：
     - `星穹游侠`：全元素伤害 +10%，必杀充能 +15%；
     - `赤金重装`：冲刺冷却 -20%，斩弹反杀伤害 ×2，开局自带烈焰轨迹；
     - `雷霆幻影`：每波开始获得 1 层「霜雷护盾」（头顶青色护盾条），受击抵伤并触发冰爆，开局自带链雷；
     - `圣光女武神`：吸星范围 +35%，全金币掉落 +25%，开局自带旋转锯刃。
  3. **微顿帧（Hit-stop）+ 连杀高燃播报 + Boss 韧性破防易伤**（`scenes/detail.js` + `view.js`）：跳板震地、熔岩爆桶、冲刺斩弹、黑洞陨星与精英斩杀触发微顿帧 + 瞬白屏闪；25 / 50 / 100 连杀触发高燃播报与临时移速/射速狂飙；Boss 血条下方新增金橙色 **韧性条**，弹射震地 / 爆桶 / 斩弹 / 陨星可大幅削韧，破韧后瘫痪 2.6 秒并承受 `1.6×` 易伤。
  4. **波次间「赌徒契约」高风险高回报二选一事件**（`scenes/detail.js` + `view.js`）：第 1 波清场后每局触发一次，可选 **血祭进化**（扣 30% 当前生命，至少保底 15 血 -> 随机 2 项武器立即 +1 级）、**狂潮豪赌**（立即空降 6 名额外追兵 -> 掉落黄金幸运宝箱 + 本局金币 +30%）或 **稳健前行**（恢复 +20 生命）。
  5. **每日词缀挑战（Daily Mutator）+ 营地第 4 标签页「图鉴」**（`game-data.js` + `cloud-progress.js` + `scenes/detail.js` + `view.js`）：按日期种子每日轮换 5 种玩法词缀（`油桶狂欢` / `斩弹狂潮` / `玻璃大炮` / `极寒冰域` / `黄金狂潮`），每日首通额外奖励 `+260 金币` 并持久化至云存档；营地升级为 4 标签页（`出征` / `强化` / `悬赏` / `图鉴`），图鉴页一屏展示 4 大羁绊配方与 3 大世界 Boss 技能破防攻略。
- **v9 核心升级（已完整保留）**：
  - **3 大世界 Boss 差异化专属机制 + 二阶段狂暴**（`scenes/detail.js` + `arena-stage.js`）：
    - 世界 1「熔核巨角霸王」：蓄力预警后释放 3D 双层体积光「烈焰激光横扫」；
    - 世界 2「赤炎炼狱魔像」：在玩家路径周围生成 5 柱「岩浆柱墙喷发」延迟引爆；
    - 世界 3「冰冠星穹泰坦」：释放「冰霜暴风雪」减速环 + 螺旋冰弹齐射，并附带 `chillTimer` 寒霜减速；
    - 全 Boss 血量低于 50% 自动进入二阶段狂暴（技能冷却缩减至 `0.82×` 并触发全屏提示）。
  - **局内循环 BGM 电子战歌**（`assets/sfx/bgm_battle.mp3` + `audio.js` + `main.js`）：111 KB 轻量离线 44.1 kHz 单声道 64 kbps 136 BPM D 小调 8 小节无缝循环战歌；接入 WebAudio `AudioBufferSourceNode` 与 `HTMLAudioElement` 降级、首次触控手势解锁播放、营地/三选一/结算界面自动压低音量（ducking）、前后台生命周期自动暂停/恢复、以及营地静音开关同步。
  - **武器羁绊可视化、跳板落点瞄准圈与本地速通排行**（`view.js` + `arena-stage.js` + `game-data.js` + `cloud-progress.js`）：
    - 战斗 HUD 新增 **4 大羁绊专属徽章条**（`★磁暴超导` / `★烈焰风暴` / `★蜂群歼灭` / `★星穹超载`）；
    - 弹射跳板腾空期间地面显示 **3D 红蓝脉冲双环落点瞄准圈**（`setJumpLandingTarget`）；
    - 新增 2 项高阶技巧悬赏（`无伤战神` +220金、`极速破阵` +200金，共 10 项），结算卡显示通关用时与 `无伤通关` / `极速通关` / `新纪录!` 徽章，营地「9关出征」页展示单关最佳用时与本地前 5 强战绩排行，并持久化至 `dy` 云存档 v4。
- **统一风格化原创 3D 资产**（`assets/models/` + `assets/vfx/`）：7 组 Blender 4.2 原创圆润风格化模型（悬停双臂机甲、爆裂晶虫、猩红刃蜂、重盾晶卫、炎核炮蛛、巨角泰坦 Boss、神殿石柱/掩体墙/熔岩油桶/绿洲树/晶簇），搭配 13 张手绘羽化 VFX 贴图与 1024×1024 `PCFShadowMap` 实时阴影。
- **36m × 36m 阳光浮岛立体游乐场**（`arena-stage.js`）：
  - **4 座超速弹射跳板**（`JUMP_PADS`）：踩上空中无敌抛物飞跃半图，落地 6.6m 震地暴击清怪。
  - **神殿祝福祭坛**（2.2s 占点）：轮换触发 **泰坦巨神化（8s 1.72× 变大无敌踩怪）**、**全图时空停滞（6s 冻结敌怪与敌弹）**、**星穹全息分身（12s 同步齐射）**、**黄金狂潮（+120金 + 满必杀 + 吸星）**。
  - **6 座掩体墙 + 6 桶链爆空投熔岩油桶 + 动态浮岛/飞瀑/火盆/旗帜**。
- **手机端操控与爽感战斗**（`scenes/detail.js`）：
  - **动态跟手浮动摇杆**：按钮外全屏单/双手可滑，超 46px 底盘平滑跟手，反拉零延迟；四角贴墙相机全量锁定在 `[0.35..0.65]` 视野内不丢人。
  - **冲刺斩弹反杀**：冲刺穿怪撞伤、撞过敌弹直接弹反成金色穿透追踪重弹并 +15% 必杀。
  - **双段黑洞大招**：先放 3D 旋转黑洞聚怪，再降 7 连星穹陨星精准清场。
  - **8 种实感 3D 武器 + 4 大双技能羁绊共鸣**（磁暴超导 / 烈焰风暴 / 蜂群歼灭 / 星穹超载）+ 升级三选一每局 2 次免费刷新。
  - **9 大主线关（3 世界）+ 无尽狂潮 + 4 套机甲涂装 + 6 项永久成长 + 10 项悬赏领金 + 变异紫金精英怪 + 黄金财宝虫/3D幸运宝箱 + 天降空投补给 + 第 3 波随机奇遇事件** + `dy` 云存档 v4（含单关最佳用时与本地 Top5 排行）。
- **Feed 沉浸流**（`scenes/feed.js`）：纯单击触发黑洞雷火吸星爆清，自绘高对比主按钮进入详情页。

## 文件结构

| 文件 / 目录 | 职责 |
|---|---|
| `main.js` | 总入口：Feed/Detail 生命周期切换、`dy.deferFeedReady()`、安全区监听、字体与云存档加载 |
| `scenes/feed.js` | Feed 沉浸流场景（纯单击，严禁拖动/弹窗） |
| `scenes/detail.js` | Detail 完整肉鸽玩法、动态摇杆、3D 机关、AI、羁绊、悬赏、Boss 与结算 |
| `arena-stage.js` | Three.js r160 3D 舞台引擎、镜头跟随、阴影、羽化 VFX、黑洞/跳板/祭坛/分身/投射物与碰撞 |
| `view.js` | WebGLRenderer + 渐变天空穹顶 + Canvas2D HUD、三选一、赌徒契约、四标签营地（含图鉴）、Boss 韧性条与结算卡 |
| `game-data.js` | 3 世界、9 关卡 + 无尽生成器、5 种每日词缀、4 套带专属被动涂装、8 武器、4 羁绊、6 永久强化、10 悬赏与 5 敌种数值 |
| `cloud-progress.js` | `dy` 云存档 v4 读写、防抖刷盘、每日词缀首通记录、单关最佳用时与 Top5 本地排行（兼容旧档） |
| `audio.js` | 离线 44.1 kHz MP3 音效 + 循环电子战歌 BGM（含压低音量/生命周期暂停/静音联动）与 `dy.vibrateShort` 震动 |
| `safe-layout.js` / `pointer-coordinates.js` | 抖音安全区对称居中与标准 `clientX/Y` 触控换算 |
| `assets/models/` / `assets/vfx/` / `assets/sfx/` | GLTF/BIN 3D 模型、手绘羽化 VFX 贴图与离线音效/循环 BGM（`bgm_battle.mp3`） |
| `fonts/NotoSansSC-Subset.ttf` | 自动裁剪的中文字体子集（含 899 字形，新增中文文案后务必重建） |
| `vendor/three/` | 固定 Three.js `r160`（零 npm 依赖，严禁外链） |

## 接力开发必读铁律（抖音小站CLI 契约）

1. **严禁使用不在抖音 Canvas2D 合同内的 API**：禁止 `ctx.clip()`、禁止在 `rgba(...)` 填充后直接 `createLinearGradient`（会触发 `container.canvas2d-gradient-alpha-bleed`）、禁止每帧新建离屏 Canvas、禁止 `window.addEventListener('keydown', ...)`、禁止读取 `event.canvasX/Y`（统一走 `pointer-coordinates.js`）。
2. **新增或修改任何中文文案后必须重建字体子集**，否则真机/模拟器会出现中文方框（`NotoSansSC-Subset.ttf` 仅含扫描到的字形）。
3. **本机 CLI 路径与验收命令**（Windows PowerShell 5.1，务必传规范 `D:` 路径，勿加 `--lane`）：

```powershell
$cli = 'C:\Users\Administrator\AppData\Local\Programs\douyin-interact-bridge-cli\douyin-interact-bridge-cli.exe'
$proj = 'D:\SystemMigration\antigravity_scratch\douyin-3d-alchemy-hunter'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'

# 1. 静态检查与打包
& $cli check $proj --json
& $cli pack $proj --json

# 2. 双 DPR 无头完整自检（必须用本机 Chrome 159，勿用默认旧版 HeadlessChrome）
$zip = "$proj\.douyin-interact-bridge-cli\douyin-interact-content.zip"
& $cli preview $zip --scene feed --dpr both --json --no-open --port 0 --selftest-browser $chrome
& $cli preview $zip --scene detail --dpr both --json --no-open --port 0 --selftest-browser $chrome

# 3. 本地模拟器交互预览
& $cli preview $zip --scene feed --no-open
```

4. **当前已验证基线（v15）**：
   - `check` 与 `pack`：`ok: true`、`errors: []`、`warnings: 11`（`0` 条 `common.runtime-audio` / `AudioContext` 告警）、`ios_high_performance_mode: true`、`ios_high_performance_mode_plus: true`；包体 `2,815,960` 字节（约 **2.69 MB**，远低于 `4.00 MB` 红线；23 张贴图 100% 为 2 的幂 POT、零 `.webp`、零 `SkinnedMesh`、零缺字）。
   - Chrome 159 双 DPR（1×/2×）无头冷启动自检（`feed` 与 `detail`）：均 `ok: true`、`errors: []`、`startup: "passed"`、`stability: "passed"`、`screen_painted: true`（Feed 首可交互帧 `551 ms`，DPR2 `non_black_ratio: 0.999` / `center_non_black_ratio: 0.999` / `luma_mean: 136.2` / `luma_std: 50.2`；Detail 首可交互帧 `477 ms`，DPR2 `non_black_ratio: 0.999` / `center_non_black_ratio: 1.0` / `luma_mean: 153.2` / `luma_std: 41.3`）。
   - Chrome 159 双 DPR（1×/2×）全链路交互专项回归：覆盖 Feed 初始油桶引导圈对齐 → 连续 5 次单击（左红油桶 `精准引爆!` / `黑洞聚怪!` / `陨星轰爆!` / `连锁雷爆!` / 底部 `黑洞清屏!`）→ 点击 `开始割草 · 三选一进化` 进入 Detail → 右移摇杆 + 冲刺 + 战备营地 4 页签（`出征/强化/悬赏/图鉴`）切换与恢复，全程 `0 pageerror`、`0 console.error`、`0 AudioContext` 告警，并已肉眼复核 DPR2 实机图。
   - **尚未执行**：抖音 APP 真机扫码/调试验收、平台 `upload` 与 `publish`（目标账号「啤酒肚老头」，待用户确认后再执行上传发布）。

## 下一步可继续扩展的方向（供接力 AI 参考）

- **更多 3D 战场互动机关**：新增可破坏回血/充能晶塔、双向空间传送门或熔岩间歇泉，提升 36m 立体浮岛的走位策略深度。
- **武器进化专属 3D 视觉特效与 Boss 专属掉落圣物**：为超武形态追加专属弹道色彩/尾迹，并在击杀 Boss 时掉落一次性强力圣物（如双倍必杀/护盾刷新）。
- **真机实测调优与首帧加载压缩**：在目标 Android / iOS 抖音宿主内实测帧率、触控手感与音效延迟，确认后执行 `upload` 与 `publish`。
