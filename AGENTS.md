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
js/data/characters.js   蜀国四将：武器、属性、主动技、look（肤色/眉眼/胡须/袍色）
js/data/items.js        53 件纪念品 + 18 个层间祝福，4 档稀有度
js/data/enemies.js      10 种敌人行为 + 4 种精英词缀 + 5 名魏将首领
js/data/floors.js       10 层主题：配色、敌人池、房间数
js/render/neon.js       辉光绘制原语（glowStroke / glowRect / glowCircle）
js/render/sprites.js    玩家 / 敌人 / 首领 / 掉落物全程序化绘制；
                        四将另有 drawFace / drawBeard / drawCrown 三个专用函数
js/render/fx.js         粒子、伤害数字、冲击波、屏幕震动、命中停顿
js/render/background.js 每层预渲染背景 + 动态雨幕 / 扫描光
js/render/hud.js        HUD、小地图、纪念品墙、首领血条、拾取 toast
js/entities/bullet.js   子弹（玩家 / 敌人共用，含弹道类型）
js/entities/player.js   平台物理（土狼时间 / 跳跃缓冲 / 单向平台）、冲刺、四将主动技
js/entities/enemy.js    10 种 AI + 燃烧 / 减速 / 分裂状态
js/entities/boss.js     延时动作队列写连招，三阶段，5 套招式表
js/game/stats.js        属性汇总：加算 / 乘算 / 标记三通道
js/game/room.js         6 套平台模板、碰撞、子弹判定、掉落、宝箱/商店/传送门交互
js/game/map.js          5×3 网格随机游走，BFS 取最远点做首领房
js/game/run.js          单局状态、房间切换、层推进、祝福三选一、结算、元进度存档
js/ui/screens.js        标题 / 选将 / 帮助 / 暂停 / 祝福 / 死亡 / 通关 状态机
js/main.js              主循环、状态分派、缩放适配
_test/pw.js             playwright-core 路径解析器（多路径探测 + 运行时扫描）
_test/smoke.js          端到端冒烟测试，47 条断言，覆盖全流程
_test/probe.js          HUD 局部 3x 放大探针，定位“看着糊”的视觉问题
_test/charsheet.js      角色设定表：四将 × 三姿态平铺，改完形象必看
_test/charzoom.js       单个角色 7x 全身 + 17x 头部特写
_test/pack.js           打发布包 → dist/赛博三国肉鸽 vN.zip（自带 zip 写入器，中文件名置 UTF-8 标志）
_test/verify-pack.js    发布包验收：node _test/verify-pack.js <解压目录>，抓“打包漏文件”
```

## 5. 当前进度

**可玩，全流程通。** 23 个 JS 文件 7,330 行，零依赖零构建。

已验收状态：`_test/smoke.js` **47 通过 / 0 失败**，60 fps，`window.__lastErr` 为空。
覆盖 标题 → 选将 → 操作 → 战斗 → 清房 → 换房 → 层推进 → 祝福 → 首领 → 通关 → 重开 → 死亡 → 回标题。

发布包：`node _test/pack.js` 产出 `dist/赛博三国肉鸽 vN.zip`（约 81 KB），
再 `node _test/verify-pack.js <解压目录>` 验收，**18 通过 / 0 失败**。

**下一步可选方向**（尚未排期）：魏 / 吴阵营、武器进化、成就系统、手柄支持、
移动端触屏操作。改动前先看 `docs/PRD.md` 的验收标准。

## 6. 数值基准（改平衡时对照）

- 角色 DPS：刘备 46.8 / 关羽 56.7 / 张飞 63 / 赵云 51.8；HP 110 / 132 / 155 / 98；移速 262 / 228 / 240 / 292
- 敌人 HP：24–88 基础，按 `×(1 + 层索引 × 0.52)` 缩放；伤害按 `×(1 + 层索引 × 0.15)` 缩放
- 首领 HP：1250 / 1500 / 1850 / 2100 / 2900，按 `×(1 + 层索引 × 0.38)` 缩放
- 经济：普通怪 4–10 币，清房 6 + 层 × 2；商店四档价格 45 / 78 / 126 / 205
- 稀有度权重 58 / 27 / 11 / 3，幸运按 `(1 + luck × 0.11) ^ rarity` 倾斜
- 玩家物理：重力 2450，跳跃初速 660–730，冲刺 820 px/s × 0.17 s，CD 1.15 s
- 设计目标：普通玩家死在第 3–5 层；单层 90–150 秒；单局 20–35 分钟

## 7. 数据结构要点（改系统前必读）

- 道具与祝福共用 `mods` 结构，分三类通道：**加算**（`*Add`）、**乘算**（`*Mul`）、**标记**（布尔或计次）。
- 属性**每次获得道具后整体重算**（`G.buildStats(char, items)`），**不做增量修改**——以此保证叠加顺序无关。
- 玩家坐标是**脚底中心**，碰撞盒向上展开；朝向 `facing` / `dir` 取 `±1`。
- 房间平台模板 6 套，模板内高度差 ≤ 110 以保证可跳；`oneWay` 平台只在**下落**时生效。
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

本机 HTTP(S) 走本地 MITM 代理，schannel 吊销检查会失败，推送需带参数：

```bash
git -c http.schannelCheckRevoke=false -c http.sslVerify=false push origin <branch>
```

偶发超时，重试 2–3 次通常成功。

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
