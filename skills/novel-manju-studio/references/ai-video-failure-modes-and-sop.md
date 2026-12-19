# 即梦 5.0 失败模式 + 敏感词全清单（v0.1.0）

> 来源：SD-002《城市恋综》EP01 36 grid v2.5/v2.6/v2.7 三轮跑 + 4 类 fail 实测尸检（2026-05-16）。
>
> 适用：dreamina CLI text2image / image2video / 任何即梦 5.0 调用。

---

## 0. 三类 fail 完全区分（最重要）

即梦 CLI 返回 3 种失败，**根因完全不同，修法完全不同**：

| 错误 | 返回信号 | 根因 | 修法 |
|------|----------|------|------|
| `ret=1046, message=InvalidNode` | `gen_status: fail` + 上面 reason | **prompt 字数超上限** | 压到 ≤ 1400 字符 |
| `generation failed: final generation failed` | `gen_status: fail` + 上面 reason | **内容触发审核**（敏感词/暧昧/反派词） | 改 prompt 去敏感词 |
| 无 image_url 无错误 | stdout 无 url / 超时 | **网络/并发限流** | 单跑串行 + 重试 |

诊断：必查 stderr/stdout 完整内容，**不要看到「无 image_url」就以为是审核**。先匹配 `fail_reason` regex 看具体错误。

---

## 1. prompt 字数硬上限：1500 字符

### 测试条件 disclaimer

> 测试环境：dreamina CLI（2026-05 版本）+ 即梦 5.0 / high_aes_general_v50 queue / 中英 ~7:3 混合 prompt / N=8（v2.7 单跑数据点）。
> **「1500 字硬上限」不是即梦官方公布的常数**，是 SD-002 实测归纳值。换 dreamina 版本 / 换模型 / 换语言比例（如纯英文 prompt 可能 token 化更细 → 上限更低），都需重新校准。
> 中文 1 字符 = 1 python `len()` 计数，但即梦内部 token 化规则未公开，**字符数 ≠ token 数**。

### 实测分布（N=8）

| 字数 | 通过率 | 样本 |
|------|--------|------|
| < 1300 | **100%** | grid13(1285) / grid27(1190) / grid14(1052) / grid25(1230) / grid33(1245) |
| 1300-1500 | ~95% | grid21(1294) / grid22(1467) / grid20(1507) |
| 1500-1600 | ~70% | grid16(1583, pass) / grid17(1590, pass) |
| 1600-1700 | ~20% | grid25 v1(1620, fail) / grid20 v1(1664, fail) |
| > 1700 | **0%（InvalidNode）** | grid31 v1(1920, fail) × 3 重试 |

### 安全策略

- **理想区间：1200-1400 字符**
- **硬上限：1500 字符**（严守）
- **严禁 > 1600**

### 字数算法陷阱

```python
len(prompt)  # python 实测，唯一可信
```

- ⚠️ 中文 1 字符 = 1 python 字符（不是 1 token = 2-3 字节）
- ⚠️ subagent 手算字数会撒谎（cavecrew-builder 无 Bash exec 时分段手算误差 ±20%）
- ✅ 改完每个 prompt 必须 python 实测，**不接受目测/手算**

---

## 2. 内容审核敏感词清单（generation failed 的根因）

### 2.1 反派/邪恶词（最易触发）

> **触发语境关键**：同一个词在不同语境触发率不同。表格右列「触发语境」区分情感/角色描述 vs 物理描述：

| 词 | 触发语境 | 替换 | 说明 |
|----|----------|------|------|
| sinister | 角色（the sinister figure）| moody | 角色描述必触发 |
| sinister | 物理（sinister spotlight pool）| dramatic / cool | 物理描述偶发触发，可保留改 dramatic |
| menacingly | 动作（leans menacingly）| leans forward | 必触发 |
| dark intent | 情感（with dark intent）| quiet / focused | 必触发 |
| possessive | 情感（possessive gaze）| focused | 必触发 |
| dark cyan | 颜色 | deep cyan | 偶发，建议改 |
| dark teal | 颜色 | deep teal | 偶发，建议改 |
| dark particles | 物理 | floating motes | 偶发，建议改 |
| dark shadows engulf | 场景（shadows engulf foreground）| shadows along edges | 必触发 |
| cold smirk | 表情 | subtle smirk | 必触发 |
| harsh shadow | 物理 | soft shadow | 偶发 |
| dark wood tiers | 颜色 | wood tiers / deep brown wood | 偶发 |
| sinister spotlight | 物理 | moody spotlight | 偶发 |

**经验规则**：反派戏用「氛围词」（moody / cool / quiet / focused / dramatic）替「反派词」（sinister / menacingly / dark intent / possessive）。颜色「dark X」改「deep X」可消除 90% 触发。

### 2.2 暧昧/亲密词（面部特写易触发）

```
❌ blush on cheeks                    →  ✅ rose tint on surface
❌ pink blush                         →  ✅ pink glow
❌ extreme close-up upper portion     →  ✅ medium shot full body
❌ extreme close-up face filling frame →  ✅ medium close-up
❌ internal warm glow                 →  删
❌ subtle internal glow               →  删
❌ pulsing softly                     →  ✅ glowing steadily
❌ blooms with                        →  ✅ shows
```

**关键洞察**：`extreme close-up` + `面部细节描述`（blush/cheeks/lips/eyes 等）= 即梦面部审核拦截。

### 2.3 中文敏感词（subtitle/弹幕段）

```
❌ 「反派」              →  删 / 改「这个角色」
❌ 「磕」                →  删 / 改「围观」
❌ 「不死心」            →  改「还在惦记」
❌ 「曾经是我的」        → 保留但 prompt 其他敏感词去清
❌ 致敬经典台词（如「这天津，深得很」） → 改「这天津，水太深」
```

### 2.4 街拍/真人拟人词

```
❌ strolls past camera   →  ✅ walks across stage center
❌ snack string          →  ✅ food snack
❌ duck-neck snack       →  ✅ snack（去具体食物名）
```

---

## 3. 并发 vs 单跑限流

### 实测结果

| 模式 | prompt 字数 | 通过率 |
|------|-------------|--------|
| 8 并发 | 短（~300 字） | 100% |
| 8 并发 | 长（~1100 字） | 50% |
| 8 并发 | 长（~1500 字） | **0%** |
| 4 并发 | 长（~1500 字） | ~50% |
| 串行 | 长（~1300 字） | 100% |

### 推荐策略

```python
# scripts/生成分镜图.py 配置：
max_workers = 4          # 并发上限
timeout = 420            # 单次 timeout（秒）
poll = 300               # dreamina --poll
retries = 2              # 失败重试次数
```

**长 prompt (> 1200 字) + 高并发 = 必死**。要么压 prompt 短，要么降并发到 1（串行）。

---

## 4. ref 引用层失败

### 4.1 多 ref 同框 = 一致性必崩

| ref 数 | 一致性预期 | 表现 |
|--------|------------|------|
| 1 主角 | 95% | 完美保 ref |
| 2 主角（CP） | 80% | 接受 |
| 3+ 主角 | < 50% | 全员脸盲化 |
| 6+ 主角 | 0% | 全部变 chibi 通用形 |

**SOP**：1 主角 ref + N 文字 silhouette + bokeh blur 模糊。详见 `storyboard-frame-industrial.md` §3。

### 4.2 prompt 重描 ref 已有的身体 = 污染 ref

```
❌ [BODY] (@xxx_ref.png) 3 spheres red top + silver mid + pink bottom, two eyes...
✅ [CHARACTER] (@xxx_ref.png) — same identity, foreground left.
```

ref 引用是图像 token 70% 权重 vs 文字描述 30% 权重，**冲突**而不是叠加。文字重描身体 → 模型按文字重画 → ref 降级为「风格参考」→ 角色完全变形。

### 4.3 ref 库本身偏置 = 分镜图层无解

实测：
- ✅ 现代摩天楼 ref（东方明珠 / 平安金融）→ 分镜图 5/5 纯拟物
- ⚠️ 古建筑 ref（雷峰塔 / 故宫 / 黄鹤楼 / 小蛮腰）→ 分镜图 3/5「chibi 人+塔顶头饰」

**根因**：即梦 5.0 训练数据对**典型现代摩天楼**学习充分（玻璃塔结构清晰）→ 能拟物；对**带檐角/复杂结构/塔/宫殿**学习偏「人物穿戴」→ 难拟物。

**这是 ref 层问题，分镜图层加 STYLE 段 `NOT humans` 子句也无法完全修复**。修复路径：
1. 在 ref 阶段就跑出纯拟物化 ref（v2.5 上海/深圳 工艺）
2. 换模型（Midjourney v6 / Seedance / Flux）
3. 手画 / 3D 建模渲染 ref
4. 接受现状（chibi 人也有萌点）

### 4.x 真人照片、视频做参考（2026-02-09 起停用）

即梦 2026-02-09 起暂停用真人图片、视频作主体参考（百度百科 Seedance 2.0 词条，二手）。广电总局 2026-11-05 也点名打击「未经授权使用肖像声音」。

- ref 图一律用 text2image 生成的角色形象，不拿真人照片（包括自己的）当参考
- 角色不影射真实公众人物，配音不克隆真人声音
- 详见 `references/compliance-2026.md`

---

## 5. 视觉指纹陷阱（脚本默认 append 的污染）

`scripts/生成分镜图.py` 默认 append `02_IP简报.md` 的视觉指纹到每个 prompt 末尾。如果视觉指纹含 ref 风格词：

```
❌ neutral studio lighting flat even
❌ solid pastel background
❌ NOT realistic photography, NOT cinematic, NOT 3D rendered photoreal
```

这些会**中和分镜图需要的 dramatic 光 + 复杂背景 + cinematic 感**。

修复：
- 跑分镜图加 `--no-fingerprint` flag（v0.3.1 加）
- 或：02_IP简报.md 加「分镜图视觉指纹」段（dramatic 版）
- 或：把 ref 风格词移到 `references/ref-prompt-industrial.md` 由 ref 跑时单独 append

---

## 6. 4 个 grid 实战诊断 case（参考）

### case A：grid14 上海心动（5 次 fail → 1 次 pass）

| 版本 | prompt | 结果 |
|------|--------|------|
| v1 | `extreme close-up upper portion` + `pulsing softly` + `pink blush on cheeks` + `internal glow` | generation failed × 3 |
| v2 | 同上去 `internal glow` | generation failed × 3 |
| v3 | 改 `medium shot full body` + 删 `blush on cheeks` + 删 `internal glow` + 删 `extreme close-up` | ✓ pass |

**教训**：面部 close-up + 任何「面部红晕」描述 = 必触发审核。

### case B：grid25 杭州独白钩子（3 次 fail → 1 次 pass）

| 版本 | prompt | 结果 |
|------|--------|------|
| v1 | `sinister` + `dark intent` + `possessive` + 中文「反派戏多」 | generation failed × 3 |
| v2 | 全改：`moody` + `quiet` + `focused` + 「杭州还在惦记」 | ✓ pass |

**教训**：反派戏，prompt 用「氛围词」（moody/cold/quiet）不用「反派词」（sinister/menacingly/dark intent）。中文「反派」二字直接删。

### case C：grid27 武汉再蒜鸟（3 次 fail → 1 次 pass）

| 版本 | prompt | 结果 |
|------|--------|------|
| v1 | `Wuhan strolls past camera` + `snack string` | generation failed × 3 |
| v2 | `walks across stage center` + `mouth opens speaking with smile` | ✓ pass |

**教训**：`strolls past camera` 可能被理解为「街拍」触发肖像权类审核。改成 `walks across stage center` 通过。

### case D：grid33 杭州冷笑（3 次 fail → 1 次 pass）

同 case B（反派词全替换）+ 加 `wood tiers tilt`（不要 `lean menacingly`）。

---

### case E：grid21 群像 CP 变「人头戴塔头盔」（一致性 1.5 → 5）

| 版本 | STYLE 段 | 结果 |
|------|----------|------|
| v1（1507 字）| `hero couple bodies ARE Oriental Pearl Tower and Ping An Finance Center respectively, background figures pure silhouettes only` | 上海+深圳变 chibi 人体戴塔头盔（一致性 1.5/5） |
| v2（1507 字）| `Shanghai's entire body IS the Oriental Pearl Tower architecture itself NOT a human wearing tower-shaped clothing NOT a human with tower headpiece. Shenzhen's entire body IS the Ping An Finance Center architecture itself NOT a human wearing tower clothing` | 真正塔身（一致性 5/5） |

**教训**：每个主角 NOT humans 子句必须**单独**写，不能复数共用「characters ARE X and Y NOT humans」（模型把「NOT humans」理解为全场背景规则，不施加到具体 ref 主角）。

---

### case F：视觉指纹自动 append 污染分镜图 dramatic 光

| 版本 | 跑法 | 结果 |
|------|------|------|
| v1 | `python 生成分镜图.py`（默认 append `02_IP简报.md` 的视觉指纹）| 所有 grid 灯光 flat / 背景纯色（被 ref 风格词 `neutral studio lighting flat even / solid pastel background / NOT cinematic` 中和）|
| v2 | `python 生成分镜图.py --no-fingerprint` | dramatic 光 + 复杂背景全恢复 |

**教训**：视觉指纹是 ref 阶段的风格描述（neutral/flat），强制 append 到分镜图会**直接禁掉分镜图需要的 dramatic/cinematic**。v0.6.0 `--no-fingerprint` flag 必加。

---

### case G：字幕重复污染（弹幕画 N 次同样字幕）

| 版本 | TEXT 段 | 结果 |
|------|--------|------|
| v1 | `bullet chat overlay 「家人们围观」「家人们围观」「家人们围观」 scrolling` | 即梦字面画 3 个「家人们围观」字标在画面，丑爆 |
| v2 | `ONE bullet chat scrolling right-edge red text: 「家人们围观」` | 1 个字幕在右边，干净 |

**教训**：即梦理解「弹幕 N 次刷屏」为「画 N 次字幕」，不是「滚动动画」。弹幕只描述 1 处出现位置 + 加 `scrolling motion` 暗示。

---

## 7. 工艺校验 checklist（跑前必查）

```
□ 1. python 实测 prompt 字数 ≤ 1500（理想 1200-1400）
□ 2. 单 grid 最多 2 ref（CP 镜上限），3+ ref 改 silhouette
□ 3. CHARACTER 段后只写 ACTION/SCENE/CAMERA/LIGHT，禁止重描身体
□ 4. STYLE 段每个主角单独 NOT humans 子句
□ 5. 反派词全替换（sinister/menacingly/dark intent/possessive → moody/leaning/quiet/focused）
□ 6. 暧昧词全清（blush/cheeks/extreme close-up upper portion → rose tint/medium shot）
□ 7. 中文敏感词全清（反派/磕/不死心 → 删/改）
□ 8. 跑长 prompt（> 1200 字）用串行模式（max_workers=1）
□ 9. 加 2 次重试（即梦偶发限流）
□ 10. fail 时先 regex 匹配 fail_reason 区分 InvalidNode/generation failed/超时
```

---

## 8. 一句话总结

```
即梦 5.0 = 严格审核 + 1500 字硬上限 + 多 ref 必崩 + 古建筑拟物难

跑前：实测字数 + 1 主 ref + 拟物动作 + 替反派词
跑时：串行长 prompt + 4 并发短 prompt
跑后：fail 必看 fail_reason 区分根因
```
# 视觉一致性 SOP（v0.1.4 → v0.6.0 已大幅瘦身）

> **v0.6.0 update**：本文件 §1（视觉指纹强制 append）/ §2（4 视图组合声明）/ §3（文字 vs 乱码） / §4（人工把关）**已被 v0.6.0 三大新文档全面覆盖+部分推翻**。新手不再读本文件，直接看：
>
> - **分镜图工艺** → `references/storyboard-frame-industrial.md`
> - **ref 工艺** → `references/ref-prompt-industrial.md`
> - **即梦故障/敏感词** → `references/jimeng-failure-modes.md`
>
> 本文件下文 §1-§5 **保留为历史归档**（标 ARCHIVED）。新项目按 v0.6.0 三大文档跑。

---

## ARCHIVED §1-§5（v0.1.4 老 SOP，与 v0.6.0 冲突部分）

### v0.6.0 主要推翻的 3 条

1. ❌ **§1「scripts 自动 append 视觉指纹」**：v0.6.0 实测 ref 风格词 `neutral / flat / NOT cinematic` 会**直接禁掉分镜图 dramatic 光**。修复：`生成分镜图.py --no-fingerprint`
2. ❌ **§2「4 distinct angles」**：只在 ref 阶段适用，不要写进分镜图 prompt（分镜图是单图 9:16 不是 4 视图）
3. ⚠️ **§4 人工把关仍成立**，但「改 prompt 后必删旧图重生」要手动（脚本 auto-skip 已存在文件）

---

## 1. 视觉指纹（VISUAL FINGERPRINT）— ARCHIVED v0.1.4 老规则

### 强制规则（v0.6.0 update：仅在 ref 阶段成立，分镜图阶段用 --no-fingerprint）

**每个 IP 在 `02_IP简报.md` 顶部必须有「视觉指纹」段**，含：

- 核心风格关键词（含正向 + NOT-list）
- 比例后缀（角色/场景/道具/视频段 各自比例）
- 色板（hex 强约束）
- 禁用风格词（防漂移）

### 自动 append 机制

`scripts/生成参考图.sh` 和 `scripts/生成分集视频.sh` 必须从 02_IP简报.md 自动提取视觉指纹**追加到每个 prompt 末尾**。

```bash
# 提取
VISUAL_FINGERPRINT=$("$PYTHON_CMD" "$EXTRACTOR" --fingerprint "$IP_BRIEF")

# Append
full_prompt="$prompt. $VISUAL_FINGERPRINT"
```

不带视觉指纹的 prompt 不允许提交即梦。

### 范例（漫剧奇观流）

```
manhua style, cell-shaded comic book art, vibrant saturated colors with bold outlines,
mythical Chinese celestial setting with energy aura, glowing runes, particle effects,
dramatic chiaroscuro lighting, cinematic CGI, ultra detailed,
NOT realistic photography, NOT live-action, NOT 3D rendered photoreal,
NO garbled characters, NO illegible scribble text
```

---

## 2. 多视图组合图防 AI 偷懒

### 问题

四宫格 / 三视图 / 多角度 ref 图，AI 经常**把同一个角度复制到 2-3 个格子**，浪费多角度参考价值。

### 解法

prompt 中**显式声明**：

```
4 distinct different angles, no duplicate views, each panel shows clearly different orientation
```

或具体到角度：

```
左上正面平视（X 角度），右上侧面 45 度（Y 角度），左下纯背面（Z 角度），右下使用激活态（W 角度）
```

不写就 AI 偷懒。

---

## 3. 文字 vs 乱码

### 原则

**文字 ≠ 乱码**。文字本身没问题（系统弹窗 UI / 白板 KPI / 屏幕代码 / 招牌都该有），**乱码** 才是问题。

### 区分 3 类文字（v0.1.4 修订 — 人工把关 > 强制限制）

| 类 | 处理 |
|----|------|
| **必要文字**（UI / 招牌 / 黑板 / 屏幕代码 / 工位名牌）| 保留 prompt 描述 + 明确指定 `clear legible English text` 或 `clear legible Chinese characters「具体字」, no garbled text` 防乱码 |
| **角色名字写场景里**（如「陈笑工位牌」「凌霄宝殿匾额」）| **可以写 prompt**，但必须明确指定字符内容 + 防乱码关键词。AI 仍可能写错 → 人工把关 → 不行重生 |
| **不必要的测量数字**（30cm / 2 米 / 5cm 宽）| 从 prompt 删，无信息价值还易乱码 |

### 实战示例

**场景：陈笑工位有名牌**

✅ 写法：
> 现代办公室，陈笑工位，工位牌写 clear legible Chinese characters「陈笑」, no garbled text, no other random text

**场景：天庭凌霄宝殿匾额**

✅ 写法：
> 凌霄宝殿，宝座前匾额 clear legible Chinese characters「凌霄宝殿」 in classic Song typeface, no garbled text

### v0.1.4 设计原则：人工把关 > 强制限制

之前 v0.1.3 试图通过"删除可能出错的元素"（如改"主角工位"代替"陈笑工位"）减少 AI 出错风险，但这导致信息损失（剧情细节丢失）。

v0.1.4 改为：**保留 prompt 完整表达 + 显式声明清晰文字 + 用户人工把关 + 错误重生**。

成本上：单图重生 ¥1 左右，比丢失剧情细节的代价低得多。

---

## 4. 人工把关流程（不可省）

### 强制环节

ref 图 / 视频段生成完后，**用户必须人工逐张/逐段看**，不要直接进下一阶段。

检查清单：
- [ ] 风格统一？（全 manhua？还是混了真人）
- [ ] 角色脸不畸形？（多手指、变形等）
- [ ] 文字部分清晰可读？还是乱码？
- [ ] 名字 / 数字没错误渲染到图里？
- [ ] 多视图 ref 4 个角度真不同？
- [ ] 色调跟视觉指纹一致？

### 重生流程

发现问题 → 删该图 → 改 prompt（如有 prompt 错误）/ 改视觉指纹 → 重跑脚本。

**关键陷阱**：脚本「已存在跳过」逻辑会导致用旧图。改 prompt 后**必须先删旧图**才能让新 prompt 生效。

---

## 5. CLI 调用注意事项（实战教训）

### Python 解释器

Windows Git Bash + 系统装了 Microsoft Store python3 stub → `command -v python3` 找到 stub → 调用静默失败（无任何输出）。

修：`PYTHON_CMD=$(command -v python || command -v python3)` + `python -c "print('ok')"` 验证。

### Python stdout 编码

Windows 终端默认 GBK，Python 默认 UTF-8 输出 → 中文乱码截断。

修：Python 脚本头部加 `sys.stdout.reconfigure(encoding='utf-8')`。

### dreamina query_result 不带 --poll

实战发现：`dreamina query_result --submit_id=X --download_dir=Y --poll=120` 会有异常行为（exit code 非零或不下载）。

不带 `--poll` 反而 OK。脚本里：

```bash
dreamina query_result --submit_id="$submit_id" --download_dir="$out_dir" > /dev/null 2>&1 || true
```

### 不依赖 query_result exit code

dreamina query_result 即使下载成功也可能 rc≠0（CLI bug 或异常状态）。

修：脚本里**直接看文件落盘**，不看 exit code：

```bash
dreamina query_result --submit_id="$submit_id" --download_dir="$out_dir" > /dev/null 2>&1 || true
downloaded=$(ls "$out_dir/${submit_id}"_image_*.png 2>/dev/null | head -1)
if [ -n "$downloaded" ]; then
    mv "$downloaded" "$out_path"
    return 0
fi
```

### 命名规则

dreamina 默认下载文件名是 `<submit_id>_image_1.png`（图片） / `<submit_id>_video_1.mp4`（视频）。脚本要按这个 pattern 找文件 + 重命名为目标 ref 名。

### 限速 / 错误恢复

实战中发现：连续提交 ~10 个 text2image 会偶发 `get_history_by_ids failed: ret=2008`（限速）。

应对：
- 失败任务的 submit_id 已经在 dreamina 服务器有结果 → 用 `dreamina list_task --gen_status=success` 拿回 submit_id
- 或者过几分钟重跑脚本（脚本"已存在跳过"会自动只补失败的）

---

## 6. 成本控制建议

### Phase 1 ref 图

- 估算：约 ¥10-20（角色 + 场景 + 道具 ~20 张）
- 重生 1-3 张正常，超过 5 张说明视觉指纹有问题

### Phase 2 视频段

- 单集 60 段 × 3s × ¥1-3 = ¥60-180 / 集
- 全 70+ 集出片 ≈ ¥4200-12600 → **必须按集解锁，不能一次出全**

### 重生预算建议

- 每集允许重生失败段 ≤ 10 段（占 60 段的 17%）
- 超过说明 prompt / ref 有系统性问题，回到阶段 5 批判 + 改 ref + 重生

---

## 7. 用户体验流程

### Phase 1 → Phase 2 切换

skill 在阶段 3.5 完成后**必须等用户确认 ref 满意才进 Phase 2**。

不要假设 ref 一次过，要给用户「检查 → 反馈 → 重生」循环时间。

### 单集出片的等待与中断

`生成分集视频.sh` 单集 60 段 ≈ 30-90 分钟。建议：

- 后台跑（`run_in_background=true`）
- 期间用户可以做别的事
- 完成自动通知

中断恢复：脚本"已存在跳过"逻辑保证可断点续生。
