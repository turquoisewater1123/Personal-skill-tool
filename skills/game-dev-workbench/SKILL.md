---
name: game-dev-workbench
description: "Universal game engineering workbench providing 3 practical tools for any game project — (1) an independent Visual/Action/VFX Review Bench, (2) a Monte Carlo Economy & Gacha Balancing Simulator, and (3) a WeChat/Douyin Mini-Game Package & Zero-DOM Compliance Auditor. Use whenever building or tuning game visuals, VFX, animations, economy curves, gacha pity, or mini-game builds."
---

# Game Dev Workbench（通用游戏研发工具台）

不靠空泛概念，直接提供 3 个可立刻执行的通用游戏工程工具，适用于任意 2D / 2.5D / 3D / 微信 / 抖音 / Web 游戏项目。

## 何时调用哪个工具

1. **视觉、动作、换装、特效打磨 → 独立审片台（Review Bench）**
   - 模板：`templates/review-bench.html`
   - 做法：不要在主游戏里反复刷局看效果。拷贝该模板到项目 `.tmp-preview/review-bench.html`，把角色、皮肤、配饰、技能特效、受击/抓包动效、关卡手势注册进 `SCENES` 列表，支持 **1× / 0.5× / 0.25× 慢放、暂停单帧、微信右上角胶囊安全区叠加、网格对齐**，让制作人一眼挑完再合入主工程。
2. **经济、抽卡、星级通关率校准 → 蒙特卡洛数值仿真**
   - 脚本：`scripts/economy-sim.mjs`
   - 用法：`node D:\.agents\skills\game-dev-workbench\scripts\economy-sim.mjs`（或拷贝到项目 `scripts/` 填入具体配置）。
   - 要求：凡涉及货币产出/回收、抽卡保底、30 天通胀比、关卡三星通过率，必须跑 ≥ 5,000 次仿真核对指标，严禁拍脑袋填表。
3. **微信 / 抖音小游戏发版前体检 → 包体与零 DOM 扫描**
   - 脚本：`scripts/minigame-audit.mjs`
   - 用法：`node D:\.agents\skills\game-dev-workbench\scripts\minigame-audit.mjs <runtimeDir> [distDir]`
   - 检查项：
     - 运行时源码零 `document` / `window` / `HTMLElement` 残留调用；
     - `createImage` 无 `Proxy` 包装隐患；
     - 主包体积 `≤ 4 MB`、微信整包 `≤ 30 MB`、抖音整包 `≤ 20 MB`。

## 协作边界

- 与 `gamestudio`（全周期门禁 + 6 寸屏 UI 审查）、`game-build`（微信/抖音规范）、`game-qa`（冷启动独立盲玩）配合使用。
- 所有临时审片台页面与仿真输出统一放入项目 `.tmp-preview/` 或 `.tmp/` 并入 `.gitignore`，不污染正式发布包。
