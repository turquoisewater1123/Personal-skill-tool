---
name: google-web-image-gen
description: 当用户说“用网页生图”“网页出图”“网页版画图”“不花额度生图”“用浏览器生图”“用 Gemini 网页/AI Studio 生图”或需要零额外扣费生成套图/细修时立即使用。通过 Gemini 网页版 (gemini.google.com) 与 Google AI Studio 生图网页 (aistudio.google.com/prompts/new_chat) 出图，不耗 Antigravity 编程额度、API 赠金或 Colab 算力。
---

# Google 双端网页生图规范（Gemini 网页版 & AI Studio 生图网页）

本 Skill 规范如何通过 **Gemini 网页版**（`https://gemini.google.com/app`）和 **AI Studio 生图网页**（`https://aistudio.google.com/prompts/new_chat`）进行**零额外扣费**的网页生图、多图参考出套图与局部细修。

> 完整计费对比表、全流程细节、口语/语音错字对照及排障模板，按需查阅 [references/platform-guide.md](references/platform-guide.md)。

## 一、零解释直接执行、实测对比与人话沟通规范（必守）

1. **自主选渠道，绝不反复反问**：遇到生图需求时，按以下**自主决策树**直接执行，**严禁每步都反问用户“走内置还是走网页”**：
   - **默认首跑 → 本机内置 `image-generator`**（可直读本机硬盘参考图、并行快、自动落盘；实测约 5 小时滚动窗口 ~60 张上限；定型分镜提示子代理“无硬伤首版定稿”，防内部反复重刷烧额度）；
   - **本机内置触发 429 配额耗尽，或用户点名网页出图／零扣费细修 → 立刻自主切换 Gemini 网页版**（`https://gemini.google.com/app`）：多轮对话细修、角色套图、同会话首帧改尾帧；
   - **需硬锁 `Nano Banana 3` 与 `2K/4K` 精确分辨率单张打样 → AI Studio 生图网页**（`https://aistudio.google.com/prompts/new_chat`）；
   - **单次 >30 张整季大批量无人值守 → 经用户确认启用官方 Gemini Batch API 脚本**（直读本地硬盘，绕开浏览器与滚动冷却）；
   - **底层同源与限流互备**：两站图像底层同为 **`Nano Banana 3`**；任一网页限流直接切另一网页。
2. **对比质量必实测**：用户要求“对比网页生图和内置工具哪个更好 / 测一下质量”时，**禁止只写理论对比表敷衍**，必须用同一句测试词各出 1 张真实样图并排展示后再给结论。
3. **禁甩界面黑话与语音容错**：对外一律称 **「Gemini 网页版」** 与 **「AI Studio 生图网页」**，不要甩 `Playground` / `Run settings` / `No API key selected` 等英文 UI 词；语音误识别 `Stable Video` / `A Studio`（指 `AI Studio`）或 `nanobabab`（指 `Nano Banana`）时优先按本 Skill 意图理解。

## 二、计费边界与额度隔离（已实测核验）

1. **0 额外扣费**：在已登录账号下，两站网页生图**不消耗** Antigravity 编程额度/Token、**不消耗** Antigravity 内置生图桶、**不扣除** API 赠金（如 US\$130，前提是不选付费 Key / 不绑结算）、**不消耗** Colab CU 及 Google Flow 积分。
2. **限制与隐私**：两站各有独立的**网页算力配额池**（受负载、节点与 5 小时/24 小时或 RPM 上限约束）；AI Studio 未绑结算的网页层默认允许审核并用于训练，机密商用底稿优先用 Gemini 网页版。单次需 > 30 张大批量自动化改用官方 Batch API 脚本。

## 三、Windows 端浏览器沙箱实测边界与「3 秒极简人机接力」标准流（实测跑通）

- **3 条实测硬边界（禁止空转）**：在 Windows 版 Antigravity 内置浏览器沙箱中已 100% 实测确认：① 本地 `setInputFiles` 报 `browser_sandbox/uploads/ is not provisioned`；② 网页内「从云端硬盘添加」属跨域 `docs.google.com` iframe，被沙箱遮黑打码（`[frame origin="https://docs.google.com" redacted]`），AI 无法自动勾选；③ 沙箱内点下载触发 `DOWNLOAD_NEEDS_PERMISSION` 后可能不落盘到 `browser_sandbox/downloads/`。**严禁绕过沙箱，也严禁改用无参考图纯文生图毁角色一致性。**
- **100% 跑通的「人点 3 下 → AI 全自动连出 8–10 张」标准协作流**：
  1. **AI 先把待传底图拎进干净中文编号目录**：在项目 `.tmp/upload_N/` 只放本次必需参考图（≤10 张，按 `01_大厅主画风.jpg`、`02_主角A.jpg` 命名），绝不让用户在几十个英文文件名里翻找；
  2. **AI 提前备好界面并预填开场词（不发送）**：内置浏览器打开 Gemini 网页版干净新对话，预填「记住这 N 张底图，先不生图，回复 OK」锚定词；仅把 **“点 `+` → 上传文件 → 粘入 `.tmp/upload_N` → `Ctrl+A` 全选 → 点发送”** 这 3 秒点击交给用户；
  3. **同会话全自动无限接力＋大图预览验收**：用户发完 1 次底图后，AI **严禁新建对话**，在同一对话 URL 内连续发词生成整批 8–10 张 9:16/16:9 画面，**每张点开 Gemini 内置大图预览窗截下无按钮遮挡大图**，肉眼验收、发现穿帮立即同会话追修，并精准裁切入故事板预览；2.7 MB 无损满尺寸原图完整留存在该对话 URL 供最终视频生产一键下载。

## 四、AI 浏览器操作铁律与流程速查

- **铁律**：遇 `accounts.google.com` 登录/验证/CAPTCHA 立即停交人工；**严禁点击「设置结算信息」/绑卡/预存/付款按钮**（AI Studio 须内部确认 `No API key selected`）；必须点「下载完整尺寸的图片」导出原图，严禁截缩略图。
- **Gemini 网页版**：确认已登录 → 点左上角「发起新对话」隔离项目 →（如需参考图按第三节一次拖入或从 Drive 选取）→ 发词出图/同会话追问或点「修改」细修 → 下载原图。
- **AI Studio 生图网页**：确认已登录且 `No API key selected` → 模型切 `Images` 选 `Nano Banana 3` (`gemini-nano-banana-3`) → 右侧设 `Resolution`（`2K`/`1K`/`4K`）、`Aspect ratio`、`Output format: Images & text`、`Thinking level`（常规 `Medium`，多图一致性 `High`）→ 发词出图（弹云盘保存提示选 `Cancel and use Temporary chat`）→ 下载原图。
