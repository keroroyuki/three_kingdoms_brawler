# 霓虹三国 · 义体深渊

赛博朋克三国题材的横版动作射击 + 肉鸽游戏，对标《霓虹深渊》。
v1 只开放蜀国四将（刘备 / 关羽 / 张飞 / 赵云），10 层通关，第 10 层首领为曹操。

本文件是**项目唯一的事实与约定来源**，同时供人类与各 AI 编码助手（Claude Code、Codex、Cursor、Aider 等）阅读。
**改代码前请先读完本文件**；产生新约定或完成阶段性工作后，请更新本文件，不要另建私有记忆目录。

---

## 1. 运行与验证

- 无构建、无依赖、无外部资源。双击 `index.html` 即可运行（`file://` 协议）。
- **禁止**引入 npm 包、打包器、CDN 资源、外部图片/字体/音频文件。
- **禁止使用 ES module**（`import` / `export`）：`file://` 下会因 CORS 直接失败。
- 一切资源程序化生成：角色与场景用 Canvas 2D 矢量绘制，音效用 WebAudio 实时合成。
- 验证方式：用 `_test/pw.js`（playwright-core 路径解析器）打开页面，断言 `window.__lastErr` 为空，并截图检查视觉。
- 改完必跑 `node _test/smoke.js`，要求 47/0 才算通过。
- 要发给别人时：`node _test/pack.js` → `dist/赛博三国肉鸽 vN.zip`。只收 `index.html` + `css/` + `js/`，
  另写一份 `玩前必读.txt`（UTF-8 带 BOM，否则记事本乱码）。

## 2. 分支与状态

| 分支 | 说明 |
|---|---|
| `feat/cyber-roguelike` | 当前开发分支，所有工作在此进行 |
| `main` | 旧的 three.js 横版清关版本，**已废弃，不要参考其代码** |

## 3. 硬性技术约定

- **Canvas 2D 单画布**，逻辑分辨率固定 `960 × 540`，CSS 等比缩放；鼠标坐标必须换算到逻辑坐标。
- 地面 `y = 470`，房间左右边界 `14 .. 946`。
- 全局命名空间 `window.G`，每个文件一个 IIFE，文件之间只通过 `G.*` 通信。
- **脚本装载顺序在 `index.html` 里硬编码**，不可依赖自动发现：
  `core → data → render → entities → game → ui → main`。新增文件必须手动插入正确位置。
- 霓虹发光用**三层描边**（`js/render/neon.js` 的 `glowStroke`）；**禁止逐帧 `shadowBlur`**（仅少量 UI 文字允许）。
- 背景每层**预渲染一张 960×540 离屏 canvas** 缓存（`Background.get(floorIdx)`），运行时只叠加雨幕与扫描光。
- 颜色统一为 `#rrggbb` 字符串，配合 `U.rgba()` / `U.shade()` 做透明度与明暗推导。
- 随机数必须走 `js/core/rng.js`（mulberry32 种子随机），保证同一 seed 可复现。
- 画布后备缓冲（backing store）缩放比**只取整数倍 1x / 2x**。非整数倍 `ctx.scale()` 在软件光栅化下会慢约 6.7 倍；判定阈值建议 `dpr >= 1.75` 才升 2x。

## 4. 目录与职责

```
index.html              唯一入口，硬编码脚本装载顺序
css/style.css           页面级样式（画布居中、缩放、背景）
docs/PRD.md             产品需求文档：系统设计、数值表、10 层关卡表、验收标准
js/core/utils.js        数学 / 颜色 / 缓动工具
js/core/rng.js          mulberry32 种子随机
js/core/input.js        键鼠输入 → 逻辑坐标，鼠标离场时回退到朝向瞄准
js/core/audio.js        WebAudio 合成：17 种音效 + 32 步 synthwave 序列器
js/data/characters.js   蜀国四将：近战武器参数（reach/arc/combo/lunge）、属性、主动技、look
js/data/items.js        53 件纪念品 + 18 个层间祝福，4 档稀有度
js/data/enemies.js      12 种敌人行为（含刀锋兵 / 重甲刀兵）+ 4 种精英词缀 + 5 名魏将首领
js/data/floors.js       10 层主题：配色、敌人池、房间数
js/render/neon.js       辉光绘制原语（glowStroke / glowRect / glowCircle）
js/render/sprites.js    玩家 / 敌人 / 首领 / 掉落物全程序化绘制；
                        四将另有 drawFace / drawBeard / drawCrown 三个专用函数
js/render/fx.js         粒子、伤害数字、冲击波、屏幕震动、命中停顿
js/render/background.js 每层预渲染背景 + 动态雨幕 / 扫描光
js/render/hud.js        HUD、小地图、纪念品墙、首领血条、拾取 toast
js/entities/bullet.js   子弹（玩家 / 敌人共用，含弹道类型）
js/entities/player.js   平台物理、冲刺、**近战连段**（扇形判定 / 连段倍率 / 收招刀气）、四将主动技
js/entities/enemy.js    12 种 AI（近战兵带起手预警与挥砍判定）+ 燃烧 / 减速 / 分裂
js/entities/boss.js     延时动作队列写连招，三阶段，5 套招式表
js/game/stats.js        属性汇总：加算 / 乘算 / 标记三通道
js/game/room.js         6 套平台模板、碰撞、近战/子弹判定、掉落、宝箱/商店/传送门交互
js/game/map.js          5×3 网格随机游走，BFS 取最远点做首领房
js/game/run.js          单局状态、房间切换、层推进、祝福三选一、结算、元进度存档
js/ui/screens.js        标题 / 选将 / 帮助 / 暂停 / 祝福 / 死亡 / 通关 状态机
js/main.js              主循环、状态分派、缩放适配
_test/pw.js             playwright-core 路径解析器（多路径探测 + 运行时扫描）
_test/smoke.js          端到端冒烟测试，50 条断言，覆盖全流程
_test/reach.js          平台可达性：用真实跳跃包络对 6 套模板做 BFS，跳不上去直接失败
_test/feel.js           近战手感回归：近战兵能否贴身、站桩是否掉血、四将能否清怪
_test/combat-shot.js    挥击弧光 / 刀气 / 敌人起手预警的逐帧截图
_test/bot.js            自动瞄准机器人，用于数值体检（不是断言测试）
_test/probe.js          HUD 局部 3x 放大探针，定位“看着糊”的视觉问题
_test/charsheet.js      角色设定表：四将 × 三姿态平铺，改完形象必看
_test/charzoom.js       单个角色 7x 全身 + 17x 头部特写
_test/pack.js           打发布包 → dist/赛博三国肉鸽 vN.zip（自带 zip 写入器，中文件名置 UTF-8 标志）
_test/verify-pack.js    发布包验收：node _test/verify-pack.js <解压目录>，抓“打包漏文件”
```

## 5. 当前进度

**可玩，全流程通。** 23 个 JS 文件 7,330 行，零依赖零构建。

已验收状态：`_test/smoke.js` **50 通过 / 0 失败**，60 fps，`window.__lastErr` 为空。
覆盖 标题 → 选将 → 操作 → 近战判定 → 战斗 → 清房 → 换房 → 层推进 → 祝福 → 首领 → 通关 → 重开 → 死亡 → 回标题。
另有 `_test/reach.js`（2/0，四将 × 6 套模板全部平台可达）与 `_test/feel.js`（13/0）。

发布包：`node _test/pack.js` 产出 `dist/赛博三国肉鸽 vN.zip`（约 81 KB），
再 `node _test/verify-pack.js <解压目录>` 验收，**18 通过 / 0 失败**。

**战斗形态**：玩家四将全部近战（扇形判定 + 连段倍率 + 收招刀气），敌人 12 种里 6 种是近战。
改动战斗前先看第 7 节。

**下一步可选方向**（尚未排期）：格挡 / 弹反、魏 / 吴阵营、武器进化、成就系统、
手柄支持、移动端触屏操作。改动前先看 `docs/PRD.md` 的验收标准。

## 6. 数值基准（改平衡时对照）

- 角色面板 DPS（已含连段均值）：刘备 50.6 / 关羽 62.6 / 张飞 45.9 / 赵云 46.8；HP 110 / 132 / 155 / 98；移速 262 / 228 / 240 / 292
- 近战参数：刘备 reach 56 / arc 1.85 / combo 1·1·1.45；关羽 76 / 2.2 / 1·1.75；
  张飞 92 / 0.78（突刺）/ 1·1·1.7；赵云 68 / 1.15 / 1·1·1·1.4
- 敌人 HP：24–100 基础，按 `×(1 + 层索引 × 0.42)` 缩放；伤害按 `×(1 + 层索引 × 0.11)` 缩放
  （近战化后承伤频率变高，比远程时代下调）
- 首领 HP：1250 / 1500 / 1850 / 2100 / 2900，按 `×(1 + 层索引 × 0.38)` 缩放
- 经济：普通怪 4–10 币，清房 6 + 层 × 2；商店四档价格 45 / 78 / 126 / 205
- 稀有度权重 58 / 27 / 11 / 3，幸运按 `(1 + luck × 0.11) ^ rarity` 倾斜
- 玩家物理：重力 2450，跳跃初速 860–900（峰值 151–165 px），冲刺 820 px/s × 0.17 s，CD 1.15 s
- 平台高度：地面 y=470，模板最高平台 y=210；首级台阶离地 74–130，`_test/reach.js` 守这条线
- 设计目标：普通玩家死在第 3–5 层；单层 90–150 秒；单局 20–35 分钟

## 7. 数据结构要点（改系统前必读）

- 道具与祝福共用 `mods` 结构，分三类通道：**加算**（`*Add`）、**乘算**（`*Mul`）、**标记**（布尔或计次）。
- 属性**每次获得道具后整体重算**（`G.buildStats(char, items)`），**不做增量修改**——以此保证叠加顺序无关。
- 玩家坐标是**脚底中心**，碰撞盒向上展开；朝向 `facing` / `dir` 取 `±1`。
- 房间平台模板 6 套；`oneWay` 平台只在**下落**时生效。
- **平台可达性由 `_test/reach.js` 守**：它按 `peak = jump²/(2g)` 与"脚底高于目标的时间窗口 × 移速"
  算出跳跃包络，对每套模板做 BFS。加平台或改跳跃力后必须重跑，别只靠眼睛看。
- 近战判定：`reach` 是刀刃长度，`reachArc` 是横扫角度。判定为
  「距离 ≤ reach + 目标半径」且「与 `swingA` 的夹角 ≤ arc/2」，贴脸时角度放宽 0.55 rad。
- 同一次挥击用 `swingTag` 标记已命中目标（`en._swingTag`），保证判定窗口内每个敌人只吃一下。
- 连段：`combo` 是倍率数组，最后一段为收招（扇面更大、必定放刀气）。
  `comboT` 是连段窗口，超时回到第一段。
- 首领用 `schedule(t, fn)` 延时动作队列编排连招；阶段阈值 66% / 33%，切换时 1.1 s 无敌 + 14 发环形弹。
- 首领**免疫**击退、燃烧、减速。
- 四将外貌数据在 `characters.js` 的 `look` 字段：`skin`/`skinDark` 肤色、`eye` 眼型、
  `brow` 眉型、`beard` 胡须、`beardColor`、`browColor`（可选）、`ear` 大耳、`robe` 袍色。
  体型在 `sprites.js` 的 `CHAR_STYLE`。新增角色两者都要补，否则会退化成默认外观。

## 8. 已知坑与工程经验

- `file://` 下任何模块化写法、`fetch` 本地文件、跨域字体都会失败；只能单文件脚本 + 程序化资源。
- 逐帧 `shadowBlur` 在 960×540 上会掉到 20 fps 以下，只能用 `glowStroke` 三层描边替代。
- **静态图形一律烘焙成精灵**：软件光栅化下"每帧路径数"比"像素数"更吃帧率。纪念品图标（53 个）、HUD 装饰纹样这类反复出现的小图，首次绘制时用 4× 超采样烘焙到离屏 canvas，之后每帧只 `drawImage`。
- **非整数倍缩放是隐形性能杀手**：见第 3 节。改缩放逻辑时务必保持整数倍。
- **绘制顺序 bug 的症状极像坐标错误**：元素位置看起来"不对"时，先检查 `save/restore` 与绘制先后，再去调坐标。
- **横向碰撞必须用"上一帧的 y"**：`Enemy.physics` 原来先积分 y 再做 X 轴碰撞，结果脚底刚落到
  470.x 时，整块地板（y=470 的实心平台）被判定成墙，一帧之内把敌人推到 `x=26`。
  症状是"所有地面敌人一出生就贴在左墙"，只有远程兵还能隔空放枪——**看起来像设计问题，
  其实是碰撞顺序**。玩家侧本来就先用旧 y，所以一直没暴露。
- **"手感不对"要先怀疑系统，不要先调数值**：玩家说"全是子弹、敌人全是远程"，根因是
  `Player.shoot` 是唯一攻击实现 + 地面敌人被钉在墙上，不是难度参数的问题。
- 平铺 / 视差图层：单层宽度要显著大于关卡可视长度，元素间距用"屏幕距离"常量而非 `间距 × scale`（后者会被重复放大导致大半元素画到画布外被裁掉）。
- 鼠标坐标必须先除以缩放比再传进游戏逻辑，否则高 DPI 屏准星偏移。
- **性能回归定位用"替换法"**：逐个把可疑文件回退到 HEAD 版本再测帧率，比逐行注释快且不会漏改回去。
- **视觉问题要转成可断言的数值**：覆盖率分段分布、包围盒宽高、alpha 阈值像素计数——人能看出来的丑，往往需要一个数值指标才能稳定守住。
- **中文折行不能按字数硬切**：`substr(i, n)` 会把 `+40%` 拆成 `+4` / `0%`、把 `1.5 秒` 拆开、末行留一个孤字。正确做法是先切成 token（数字/符号/单位成簇），再按 token 装行，最后做一次"孤字回收"（末行仅 1 字时从上一行借一个 token）。
- Shell 陷阱：`for ...; do if cmd | tail; then ...` 的退出码来自 `tail`，恒为 0，重试循环会误判成功；应先存 `$?` 再判断。
- 清空重来时 `git clean` 会连带删掉 `.workbuddy/` 等本地配置，谨慎使用。
- **zip 里的中文文件名必须置 UTF-8 标志位**（通用标志 bit 11），否则对方解压出来是乱码。
  Windows 的 `Compress-Archive` 在这方面不可靠，所以 `_test/pack.js` 自己拼 zip 字节。
- **JS 的 `<<` 是 32 位有符号运算**：`0o100644 << 16` 会溢出成负数，写 `writeUInt32LE` 直接抛
  `ERR_OUT_OF_RANGE`。凡是要当无符号用的，加 `>>> 0`。
- 发给非开发者的 `.txt` 要加 UTF-8 BOM（`EF BB BF`），老版本记事本才会认。
- **角色辨识度不能只靠配色**：四将最初共用一张脸，只换头饰和甲色，在 55px 高的游戏尺寸下
  完全分不出。有效手段按贡献排序：① 脸的颜色（红/黑/白净）② 胡须体量（长髯/虎须/无须）
  ③ 剪影（冠/巾/盔、体型宽窄）④ 兵器轮廓 ⑤ 甲色。
- **头饰要贴合颅顶的弧形，不要画矩形**：矩形帽在游戏尺度下像顶了个纸箱。
  统一用"半椭圆 dome + 眉线束带"的写法。
- **深色部位要留亮边**：关羽的黑胡须、张飞的暗紫刃，纯暗色会与暗背景糊成一片，
  必须加一圈主色低透明度描边或几道亮丝。
- **键盘边沿必须在 update 之后立刻清，不能拖到帧末**：`endFrame` 里清 `Input.pressed`
  会吃掉"update 之后、endFrame 之前"到达的按键，症状是"偶尔按了没反应"（实测约 1/8 概率
  丢掉一次 Shift 冲刺）。现在由 `Input.clearKeys()` 在 `steps > 0` 时立刻清；
  `Input.endFrame()` 只收鼠标边沿，因为 `mouse.pressed` 要留给 draw 里的按钮命中。
- **做了好看的模型就要让人看见**：选将页原本只画一个汉字，模型再改也白费。换角色形象时
  顺手检查所有会露出角色的界面（选将 / 暂停 / 结算）。

## 9. 提交与推送

**本机 HTTPS 通道不可用，origin 已固定为 SSH。** 不要改回 https。

故障现象（2026-11-26 实测）：
- 走环境代理 `127.0.0.1:4791` → `schannel: server closed abruptly (missing close_notify)`
- 绕开代理直连 → `Recv failure: Connection was reset`
- `git fetch` 走 https → `CONNECT tunnel failed, response 502`

SSH 正常（`ssh -T git@github.com` 返回 `Hi keroroyuki!`）。直接推送即可：

```bash
git push origin <branch>
```

若 remote 被改回 https，先恢复：

```bash
git remote set-url origin git@github.com:keroroyuki/three_kingdoms_brawler.git
```

## 10. 变更记录

- **2026-11-25** — 决策推翻 three.js 横版清关版，从 `main` 拉出 `feat/cyber-roguelike`，改为 Canvas 2D 的赛博三国肉鸽；清空旧 `js/`、`vendor/`、旧测试用例与 `docs/GAME_DESIGN.md`；完成核心 / 数据 / 表现 / 玩法四层共 21 个文件 5,805 行；产出 `docs/PRD.md`；建立本文件作为唯一项目记忆（替代 `.workbuddy/memory/`）。
- **2026-11-25** — 补齐四个装配文件 `js/render/hud.js`、`js/game/run.js`、`js/ui/screens.js`、`js/main.js`（约 1,540 行），游戏首次可完整通关。修掉 5 处跨文件接口 bug：`room.player` 从未赋值（自爆虫/召唤读不到玩家）、`Room.prototype.spawnEnemy` 缺失（首领召唤静默失败）、首领 `charge` 在普通函数里错用 `this.id`、`onEnemyDeath`/`onBossDeath` 未累加击杀数、`Run.draw` 把 HUD 画进菜单覆盖层（拆出 `drawWorld`）。新建 `_test/smoke.js`（47 条断言，覆盖 标题→选将→战斗→层推进→祝福→首领→通关→重开→死亡 全流程）与 `_test/probe.js`（HUD 局部 3× 放大探针）；`_test/pw.js` 改为多路径探测（包已迁到 `openclaw_disabled/node_modules/`）。稳定 47/47、60 fps。
- **2026-11-25** — 发布打包：新增 `_test/pack.js`（自写 ZIP 写入器，UTF-8 标志位 + CRC32 + deflate，
  只收运行时文件，附 `玩前必读.txt`）与 `_test/verify-pack.js`（解压后实测，18 条断言）。
  产物 `dist/赛博三国肉鸽 v0.1.zip`，274 KB → 81 KB，26 个条目。
  `dist/` 与 `.trae-html-share-packages/` 均不入库。同步把 §4 的【待写】标记与 §5 过时进度清掉。
- **2026-11-26** — 重做四将形象，解决"四个人共用一张脸"的问题。`characters.js` 新增 `look`
  字段（肤色/眼型/眉型/胡须/袍色）；`sprites.js` 拆出 `drawFace` / `drawBeard` / `drawCrown`
  三个函数并按角色分派：关羽枣红脸 + 丹凤眼 + 过胸美髯 + 绿巾；张飞黑脸 + 环眼 + 虎须 +
  怒发；赵云白净无须 + 白袍银甲（甲色 `#c3d2e6`）；刘备温润短须 + 双耳 + 金冠。
  体型拉开（张飞 1.32 宽 / 赵云 0.90），头饰由矩形改贴合颅顶的弧形。
  四把兵器重画：双股剑（含副手第二柄）、青龙偃月刀（完整月牙 + 龙口）、丈八蛇矛（短宽波浪刃）、
  龙胆亮银枪（叶形尖 + 红缨 + 磁环）。新增 `_test/charsheet.js`（四将三姿态平铺）与
  `_test/charzoom.js`（17x 头部特写）作为视觉回归工具。
  顺带修掉一个真实输入 bug：`Input.endFrame` 在帧末清键盘边沿，会吃掉 update 与 endFrame
  之间到达的按键（约 1/8 概率丢一次 Shift 冲刺）。拆出 `Input.clearKeys()`，在 update
  之后立刻清，`endFrame` 只收鼠标边沿。选将页顶部由汉字改为直接绘制角色本体。
  47/0 连跑 5 次、60 fps；发布包升到 v0.2 并验收 18/0。
- **2026-11-26** — 战斗形态从射击改为近战，并修掉三个系统性缺陷。
  ① 跳跃：初速 690/660/700/730 → 880/860/890/900（峰值 97 → 151–165），
  两处过高首级台阶压低（336→344、330→340），模板 0 中央高台改到 `x360 y282`；
  新增 `_test/reach.js` 用跳跃包络做 BFS，四将 × 6 模板全通过。
  ② 近战：`Player.shoot` 换成 `attack` + `updateSwing`，扇形判定 + 连段倍率 + 前冲 +
  收招刀气；sprites 里刀身真实扫动并叠残影弧；四将各有 reach/arc/combo 参数，
  兵器长度 = reach - 12。items 文案从"弹道/弹速/穿透"改写为"连斩/刀气/破甲"。
  ③ 敌人：新增刀锋兵、重甲刀兵（带红色扇面起手预警），盾卫补盾击，10 层阵容重排；
  修 `Enemy.physics` 用积分后的 y 做横向碰撞导致地面敌人被地板推到墙边的 bug（见 §8）。
  冒烟 50/0、可达性 2/0、手感 13/0，60 fps。
