---
name: google-web-image-gen
description: 当用户说“用网页生图”“网页出图”“网页版画图”“不花额度生图”“用浏览器生图”“用 Gemini 网页/AI Studio 生图”或需要零额外扣费生成套图/细修时立即使用。通过 Gemini 网页版 (gemini.google.com) 与 Google AI Studio 生图网页 (aistudio.google.com/prompts/new_chat) 出图，不耗 Antigravity 编程额度、API 赠金或 Colab 算力。
---

# Google 双端网页生图规范（Gemini 网页版 & AI Studio 生图网页）

本 Skill 规范如何通过 **Gemini 网页版**（`https://gemini.google.com/app`）和 **AI Studio 生图网页**（`https://aistudio.google.com/prompts/new_chat`）进行**零额外扣费**的网页生图、多图参考出套图与局部细修。

> 完整计费对比表、全流程细节、口语/语音错字对照及万能派单模板，按需查阅 [references/platform-guide.md](references/platform-guide.md)。

## 一、零解释直接执行与人话沟通规范（必守）

1. **默认直走，不反问解释**：只要用户说“用网页生图 / 网页出图 / 网页细修”而未点名具体网站，**严禁反问用户解释**，按以下默认路由直接执行：
   - **默认首选 → Gemini 网页版**（`https://gemini.google.com/app`）：通用出图、角色套图、多轮对话细修、首帧改尾帧。
   - **按需选用 → AI Studio 生图网页**（`https://aistudio.google.com/prompts/new_chat`）：用户要求硬锁 `Nano Banana 3`、`2K/4K` 精确分辨率或长分镜词直出时使用。
   - **限流互备**：任一网站触发频率限制或节点波动，直接切另一网站继续，无需打断用户。
2. **禁甩界面黑话**：与用户沟通时一律称呼 **「Gemini 网页版」** 与 **「AI Studio 生图网页」**；不要直接对用户说 `Playground`、`Run settings`、`No API key selected` 等英文界面词（仅作 AI 操作浏览器时的内部定位依据）。
3. **语音转字容错**：在“网页生图”语境下，若用户输入出现 `Stable Video` / `A Studio`（大概率为 `AI Studio`）或 `nanobabab` / `香蕉`（`Nano Banana`），优先按本 Skill 意图直接理解并轻量确认，不要跑偏科普无关产品。

## 二、计费边界与额度隔离（已实测核验）

在已登录 Google AI Ultra（或对应订阅）账号下按本规范使用上述两个网页出图：
1. **0 额外扣费、不占编程与开发池**：**不消耗** Antigravity 编程主模型配额 / Token、**不消耗** Antigravity 内置生图独立桶、**不扣除** API 赠金（如 US\$130，前提是不选付费 Key / 不绑结算）、**不消耗** Colab 2,000 CU 及 Google Flow 积分。
2. **真实限制与隐私**：两站各自走独立的**网页端算力配额池**（受实时负载、节点与 5 小时/24 小时或 RPM/日上限约束）；AI Studio 未绑结算的网页层默认允许 Google 审核并用于模型训练，机密商用素材优先用 Gemini 网页版。
3. **大批量分流**：单次需出 > 30 张整集分镜图时，停用浏览器点网页，改用官方 Gemini Batch API 脚本（防止触发验证码且省时）。

## 三、AI 浏览器操作铁律

1. **认证与验证码**：遇 `accounts.google.com` 登录页、二次验证或验证码（CAPTCHA）立即暂停交用户在浏览器窗格完成，严禁绕过或代填凭据。
2. **零扣费保护**：**严禁点击任何「设置结算信息」、绑卡、预存或付款按钮**；在 AI Studio 生图网页操作前须内部确认未选付费 API Key（内部状态 `No API key selected`）。
3. **原图导出与会话隔离**：必须点击下载完整尺寸原图，严禁截缩略图；Gemini 网页版按项目/角色「发起新对话」隔离上下文。

## 四、两平台操作速查（AI 内部执行用）

- **Gemini 网页版（`https://gemini.google.com/app`）**：确认左下角已登录 → 点左上角「发起新对话」→ 点 `+` 上传参考图（若有）→ 发送带画幅/画风/禁用项的提示词 → 同会话追问或点「修改」细修 → 点「下载完整尺寸的图片」。
- **AI Studio 生图网页（`https://aistudio.google.com/prompts/new_chat`）**：内部确认左下角已登录且顶部为 `No API key selected` → 模型选择器切 `Images` 选 `Nano Banana 3`（`gemini-nano-banana-3`）→ 右侧 `Run settings` 设 `Resolution`（`2K`/`1K`/`4K`）、`Aspect ratio`、`Output format: Images & text`、`Thinking level`（常规 `Medium`，多图一致性 `High`）→ 发词出图；若弹云盘保存提示选 `Cancel and use Temporary chat` → 下载原图。
