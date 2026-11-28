# 绿野防线（Greenline Defense）

面向 5–12 岁儿童的双平台塔防小游戏。融合《植物大战僵尸》的种植布阵与《王国保卫战》的路径塔位玩法，支持**微信小游戏**与**抖音小游戏**。

美术为**手绘 2D 卡通精灵图**：7 种植物 × 5 段进化（35 张）+ 7 种敌人，128px 透明 PNG；命名采用家常菜园方案（花生射手、土豆卫士、冰镇冬瓜、番茄炸弹、大嘴西瓜、辣椒藤、大葱伞兵）。

> 当前状态：核心玩法（M0–M5）完成，可在浏览器直接试玩；小游戏真机提审（M6）待进行。

## 快速开始

### 浏览器试玩

直接用浏览器打开 `index.html`，或用任意静态服务器托管本目录：

```bash
npx serve .
# 或
python -m http.server 8080
```

### 微信 / 抖音小游戏

1. 用微信开发者工具或抖音开发者工具「导入项目」，选择本目录。
2. 将 `project.config.json` 中的 `appid` 替换为自己的小游戏 AppID。
3. 两个平台共用 `game.js` 入口与 `src/` 下的全部代码，平台差异由 `src/platform/PlatformAdapter.js` 封装（微信 `wx.*` / 抖音 `tt.*`）。

## 玩法简介

- **核心循环**：点击空塔位种植物 → 击杀敌人获得绿能 → 攒够绿能升级植物 → 进化到究极形态。
- **双 Boss**：每关中部出现小 Boss（路障僵尸放大版），末波出现大 Boss「铁桶王」（召唤小弟、减速抗性）。
- **三个技能**：流星雨（默认）、援军召唤（6 星解锁）、绿能潮汐（12 星解锁）。
- **长线内容**：植物图鉴、8 项成就、每日挑战、无限僵尸模式。
- **儿童友好**：宽松资源、失败宽容、默认全自动队长、几何化 Q 版美术、无血腥表现。

## 技术架构

| 层 | 目录 | 说明 |
| --- | --- | --- |
| 平台适配 | `src/platform/` | 统一 canvas / 存储 / 广告 / 触控 / 振动接口，隔离 wx 与 tt 差异 |
| 核心 | `src/core/` | 事件总线、对象池、存档（带版本迁移）、Web Audio 合成音效 |
| 配置 | `src/config/` | 植物 / 进化 / 敌人 / 关卡 / 技能 / 成就 / 无限模式，全部数值集中管理 |
| 玩法 | `src/game/` | 路径、实体、波次、进化、无限模式、元系统、精灵图缓存与渲染 |
| UI | `src/ui/` | Canvas 绘制的菜单 / 关卡 / HUD / 建造 / 进化 / 结算 / 图鉴等 |
| 素材 | `assets/` | 植物 35 张 + 敌人 7 张精灵图（约 568KB），原图与切分工具不参与打包 |
| 入口 | `index.html` / `game.js` | 浏览器与小游戏共用同一套源码 |

**资源策略**：美术为 128px 手绘精灵图，运行时按需加载（`SpriteCache`），未就绪时用几何占位，不会白屏；音效与 BGM 由 Web Audio 实时合成，不含音频文件。小游戏打包已排除原图（`assets/*-src`）与工具目录，运行时包体约 568KB 素材。

**素材流水线**：

```bash
python tools/build-plant-sprites.py   # 5 形态设定图 → 35 张精灵图（去白底/切分/归一化）
python tools/build-enemy-sprites.py   # 敌人阵容图 → 7 张精灵图
python tools/check-sprites.py         # 数值质检：尺寸/透明/四角/底部/等级递增
node  tools/build-art-preview.js      # 生成自包含预览页 docs/形态预览.html
```

## 测试

9 套自动化测试，均基于 Node + Canvas mock，无需浏览器：

```bash
node tools/smoke-test.js    # 全流程：菜单/关卡/建造/战斗/进化/无限/双Boss/结算引导
node tools/input-test.js    # 真实 DOM 事件链路与 CSS 缩放坐标映射
node tools/result-test.js   # 结算按钮跳转
node tools/meta-test.js     # 图鉴/成就/每日/设置/三技能/英雄
node tools/art-test.js      # 35 个进化形态全部可渲染
node tools/ultimate-test.js # 7 种植物究极专属技能
node tools/ad-test.js       # 广告频控与防重复领取
node tools/level-test.js    # 波次密度/时长、逐关解锁、4 套地图轮换
node tools/design-test.js   # 关卡设计合理性：对空/破隐能力匹配、兜底降级、核心自定义
node tools/art-test.js      # 精灵图齐全、占位回退、按等级放大绘制
python tools/check-sprites.py  # 素材数值质检（尺寸/透明/底部/等级递增）
```

## 文档

- `docs/游戏开发计划.md` — 完整 GDD（v0.5），含玩法设计、架构、双平台 API 映射、变现合规、性能指标、排期与测试清单。

## 版权说明

角色命名采用**通用水果名称 + 职能**的构词方式（葡萄射手、椰子盾卫…），不使用《植物大战僵尸》《王国保卫战》或任何网络融合版的角色名；造型、配色、关卡与数值均为本项目原创绘制与设计，美术以 Canvas 程序化绘制（零图片资产）。正式上线前请完成美术设定稿的差异化留档核对。
