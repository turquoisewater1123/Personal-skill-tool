---
name: novel-manju-studio
description: Use when creating, structuring, writing, storyboarding, or auditing a dual-track Novel + AI Manju (short anime video) cross-media IP project, including canon locking, pure-reader clarity, de-AI prose, unified 3A cinema assets, causal single-event storytelling, last-frame chaining (Action-Delta), AI-native in-scene visuals, and independent review.
---

# Novel + AI Manju Cross-Media Studio（小说与 AI 漫剧双轨总控规范）

> 本 Skill 作为跨媒介原创 IP（小说 + AI 漫剧）的总控路由，与 4 个精简王牌原件 Skill 协同工作：**`short-drama-write`（盲评第一单集因果剧本）**、**`visual-video-director`（剧作公式/Murch 剪辑/Veo 语法/留存检查）**、**`short-drama-assets`（角色场景连戏锁）**、**`short-drama-review`（独立红队连戏与因果审查）**。开工必读电影转场与 8 维导演主控库：[references/cinema-transitions-and-director-craft.md](references/cinema-transitions-and-director-craft.md)（12 大丝滑转场技法：杯中水面/反光转场、前景遮挡、动作/形状匹配剪辑、急甩镜、瞳孔钻镜、J-Cut 声音桥、光影漫溢、真实尾帧接力等），其余细则见 `references/` 目录。

## 0. 开工前强门禁自检表（缺一条禁止开机花点数！）

0. **【最高铁律】充分找 Skill ＋ 真正读盘用透 Skill ＋ AGV ⇄ Codex 双脑开拍前强制共审打磨（严禁单脑闷头漏项！）**：
   - 凡涉及漫剧全链路任一环节（剧本、开场世界观、空间站位 `staging`、字体样式母图、12 大电影转场、核心角色首秀运镜、尾帧接力、音效/BGM、VFX、防穿帮质检），**绝不凭直觉硬干或等用户手把手教常识**；必须主动检索并复用全网高星开源 Skill／工具，且对已安装的 Skill（`short-drama-write`、`visual-video-director` 全部 `references/`、`short-drama-assets`、`short-drama-review` 及本 Skill 的 `cinema-transitions-and-director-craft.md`）**强制真实读盘执行，严禁装了不用、看了目录就跳过！**
   - **开拍前双脑强制对抗共审（绑定 `dual-agent-collab`）**：每次写完或改动漫剧剧本、分镜运镜、角色首秀方案、转场方案或 Flow 视频提示词，**严禁 AGV 单脑直出直接进 Flow 花点数！** 必须先调用本机 **Codex CLI（锁 `gpt-6.3-astra` `max` 只读模式 `-s read-only`）** 对照 `SKILL.md`、`cinema-transitions-and-director-craft.md` 与项目 `CANON_LOCK` 逐条交叉核查与打磨——专门抓漏项（是否忘给新角色设计高张力首秀运镜、是否忘挂 `#1–#12` 转场技法、是否漏掉道具/服装连戏锁、台词是否还有 AI 味、节奏是否平淡），吸收打磨意见并收敛定稿后再进 Flow 生成！
1. **故事因果完整第一（严禁硬卡 32 秒砍过程！）＋ 宏观直白开篇 ＋ 单元客户动机三要素硬门禁**：
   - **绝不把完整故事硬塞进 24–32 秒而删掉空间过渡、检测可视化过程、角色决定或完整心声**；单幕时长完全服从完整叙事呼吸（如 60–96 秒 / 8–12 镜），让完全没看过小说的陌生人 100% 看懂前因后果；
   - **单元客户交易前动机三要素硬门禁（缺一禁拍！）**：凡每集核心客串／交易客户正式测试前，必须通过画面动作或 1 句贴耳心声交代清三要素——**① 卖什么具体且一听就懂的能力名、② 为什么非今天卖不可（缺什么钱／遇什么难处）、③ 身体或隐情伏笔（如老伤、欠债等）**，严禁在压缩单镜字数时把客户动机砍成光杆来客；
   - **旁白与心声铁律（遵守 `muse-video/references/roles/sound-designer.md`）**：画面已经写出来的建筑/地名，旁白绝不重复念；世界观旁白宏观大白话、零门槛零隐喻、不硬举细碎例子；主角心声必须把话说全绝不说半截；非必要不乱加啰嗦的系统播报女声；
   - **空间连贯、时代感与剪辑防破功**：进大楼先沿同一材质玻璃长廊掠过多个窗口再停目标窗；近未来科幻场景优先用透明玻璃立体 3D 光场 HUD，绝不放老土黑框台式屏或平铺表格；**禁止对人物自然行走镜头强行 `setpts` 慢放（防步态抽帧卡顿）**；**严禁截单帧静态 PNG 做慢推冻结覆盖心声（实测连续 ≥ 0.5s 帧间像素差 `< 2.5` 即判卡顿废片，必须改用真实持续运动画面或无嘴特写）**；跨镜若出现主角「变声期」声纹飘移，须单镜重抽或采用「人声分离保原环境音＋同口型 Voice-to-Voice 音色统一」根治。
   - **因果前后闭环与小人物反差演技硬门禁（缺一禁拍！）**：① **严禁剧透首帧**：凡测试／揭晓类镜头，**测试前／测试中首帧严禁带出最终价格或结果文字**（价格只准在全屏爆发收束后出现）；② **严禁悬空回扣与违背常识话术**：任何后段回扣词（如“那两格”）必须在前面拍过清晰可见的对应微距动作，任何反直觉交易话术（如卖方“不卖不扣钱”）未铺垫条款一律禁写；③ **全屏炫技与回忆区隔**：核心能力测试优先执行「入全身透明容器 → 穿镜爆入全屏 16:9 纯视觉意识奇观炸裂（**全息奇观内部 0 文字、0 价格、0 UI，只享受震撼视觉**）→ 出舱后才在外部玻璃大屏亮出能力名与价格」，回忆闪回与现实主线须在视觉介质或色调上明显拉开反差并保持全程强动态运镜；④ **反差演技**：草根或未测过价值的普通角色初登场必须局促忐忑、不知自己本事值多少钱，严禁未测先装逼自信。
2. **强制真实读盘并运行脚本执行 `short-drama-write` + `muse-video` + `novel-staging` + `visual-video-director` + `核心角色出场专属运镜 & 12 大转场`（绝不等用户提醒！）**：
   - 写任何单集／单幕漫剧剧本前，**必须自动**读取 `short-drama-write`（`script-craft.md`、`dialogue-craft.md`）、`muse-video`（`roles/writer.md`、`roles/sound-designer.md`、`compilers/google-flow-veo.md`）与本 Skill 的 [cinema-transitions-and-director-craft.md](references/cinema-transitions-and-director-craft.md)，落盘标准剧本并**真实运行 `python3 ~/.agents/skills/short-drama-write/scripts/duration_estimate.py` 通过 0 格式报错校验**；
   - **核心角色首秀运镜＋转场硬门禁**：每个重要角色首次出场**严禁平庸中景干走进画**，必须按 `cinema-transitions-and-director-craft.md` 第三节显式设计专属运镜语言与张力揭示（如高定女领导低机位露趾丝袜高跟→仰拍上摇身材曲线→冷眸定格），且每个换场与高潮衔接必须明确绑定 `#1–#12` 电影转场技法（严禁全片只会硬切）；
   - 拍每场戏前必先按 `novel-staging` 锁定空间与 180° 轴线，再读 `visual-video-director/references/`（`dramaturgy.md`、`universal-rules.md`、`veo.md`、`retention.md`），并用 **0 积分 2K `Nano Banana 3` 首帧**先锁关键场景与画内中文 UI！
3. **默认「真实尾帧压首帧接力（Last-Frame Chaining + Action-Delta）」**：
   - **相邻镜头绝不各自独立新对话硬切重启！**
   - 拍完第 $N$ 段 8 秒视频 → 用 `scripts/extract_last_frame.py` 抽取**真实最后一帧 1080p 无损图**上传 Flow，作为第 $N+1$ 段的起始参考图；
   - 第 $N+1$ 段 Prompt 严格采用 **State-Preservation / Action-Delta** 结构：**`[继承上一帧完整人物姿态/表情/光影/空间] + [镜头自然过渡] + [仅描述变化的动作增量 Action-Delta]`**，并划分 **🔒 `STRICT LOCKS`（硬枷锁：原脸、穿搭、固定 1.2cm 菱形芯片 `LOCK-PROP-CHIP`、闭嘴心声零口型、主角近麦无空旷回声）** 与 **🕊️ `CREATIVE FREEDOM`（放权运镜微调、群演反应与台词自然停顿顿挫）**。
4. **画面视觉与字体样式 100% 由 AI 原生生成＋字体样式母图锁（`LOCK-UI-TYPOGRAPHY`）**：
   - 开机建资产库时，必须与角色／场景母图同步生成 **2 张「原生字体与出场介绍样式参考母图」（0 积分 `Nano Banana 3` 2K）**：① **场景时空介绍样式母图**（电影级无框冷白细线＋空气景深排版）；② **人物出场名牌样式母图**（悬浮空间景深的高定字体＋微光引导线）。
   - 凡涉及新场景切入或核心角色首次出场时，**直接把对应字体样式母图挂作视频参考图（Style Reference）**，让视频模型按全剧统一的高级字体与光影样式原生生成开场字、窗口标牌、人物出场名牌与全息报价（`¥300`）；**彻底废弃 FFmpeg 后期往画面糊黑底方块字卡／铭牌**！后期仅做音频混音、`-16 LUFS` 标准化与按需无框底边字幕。
5. **从 `00:00` 严格顺序连拍 ＋ 6 项硬核逐帧自检（带穿帮严禁交片！）＋ 云端随手清回收站**：
   - 严格按剧情时间轴从 `00:00` 逐段向后拍；每条出片必须由 AI **先自主完成 6 项硬核逐帧＋直听尸检**，**命中任何一项当场移入 Flow 回收站自废重拍，严禁带着已知穿帮甩给用户抓虫**：
     1. **空间物理站位**：玻璃隔断／门窗内外是否严格隔离（如工作人员在窗内、顾客在窗外，严禁两人钻到玻璃同一侧）？
     2. **芯片数量与归属**：有贴片角色是否仅右颈 1 枚固定 1.2cm 菱形芯片（严禁左右颈双芯片，也严禁该戴芯片的人漏掉芯片）？
     3. **道具守恒与状态推进**：撕掉的膏药是否彻底消失不复原？台面物件（如保温杯）是否保持唯一不凭空多出一个？
     4. **穿搭连戏锁**：单手露指手套／光腕旧银表／围裙毛巾等是否全程一致？
     5. **声音与口型**：旁白／心声是否 100% 无真人张嘴穿帮？对白是否近麦清晰无空旷回声？
     6. **画内原生文字**：字样是否清晰无乱码且符合全剧字体样式母图？
6. **交付路径铁律 ＋ 内置浏览器展示 ＋ 手机审片台自动更新清旧片**：凡涉及让用户找文件、看图、看片、下载或上传，必须直接贴出可一键复制的**完整本机绝对路径**与目标页面链接；每合成完新版成片并自检通过后，**自动同步更新私有手机审片台并删除远端及本地已被替代的历史旧视频**，同时在内置浏览器里打开展示（**严禁调用 `open` 拉起外置系统浏览器**）。
7. **每日雷达知识库自动吸收与漫剧工具自主安全合并（已获长期授权）**：每次启动漫剧制作前，**必须自动读取 [references/daily-radar-knowledge.md](references/daily-radar-knowledge.md)**；每日 10:00 本窗口巡检发现的高价值漫剧纯知识与**通过 `dependency-guard` 安全审计且适配本机环境的轻量开源工具／Skill 精华**，可直接自主吸收合并或安装至项目隔离 `.venv` 并完成 `sync.sh` 全端同步，无需逐次打断用户授权（不盲装无宿主软件支撑或重型垃圾依赖）。

---

## 1. 总控架构：宪章定盘 ＋ 同根分轨 ＋ 资产锁版

- **宪章定盘**：动工前书面锁定画幅（如 `16:9`）、分辨率（默认 `1080p`）、时代纪元与合规要求；严禁私自改大规格。
- **同根不同树**：小说与漫剧仅共享世界观宪法 `CANON_LOCK`、人物总谱 `CHARACTER_BIBLE` 与伏笔账本 `FORESHADOW_LEDGER`，严禁拿同一份正文硬改两用。
- **统一顶级 3A 写实视觉底座**：正片全部锁死同一套 3A 电影超写实 CG 渲染质感（Google Flow `Nano Banana 3` 原生 2K · 0 积分建库），严禁 2D 线稿场景混搭 3D 写实人物，也严禁在写实视频里胡贴 2D 漫画框。角色与固定场景资产按 `short-drama-assets` 维护唯一锁版母图。
- **实用主义 IP 周边**：核心线索道具优先设计成现实中日常可用的实用物品（复古指南针表、保温杯、黄铜印章/钥匙扣等）。

---

## 2. 小说轨硬红线（纯读者友好 ＋ 去 AI 味）

详尽检核见 [references/novel-craft-and-reader-clarity.md](references/novel-craft-and-reader-clarity.md)：
1. **开篇前 200 字「画面钩子 ＋ 2 句极简自我锚定」**：让纯读者 3 秒明白「我是谁、在哪干什么、这个世界最反常的事」，零说教、零大段简历堆砌。
2. **第一人称即时心理真实与伏笔闭环**：对方刚问话必须立刻接话/接动作，严禁原地卡死科普道具；凡写出的异常物理细节必须在《伏笔账本》锁死四段因果链；严禁第一人称越界全知。
3. **禁跨章重复科普同一规则**：核心世界观硬规则只在首次最震撼实景冲突炸响一次。
4. **国内正规小说排版与去 AI 味章名**：100% 中文弯双引号 `“”`，禁 `「」` / `*` / `|` / `¥` / 真实商业 App 名；章名禁“A 与 B”双事件拼盘，只抓一个扎眼细节或悬念疑问。

---

## 3. 漫剧轨精简工业管线（4 大王牌 Skill 闭环）

1. **编剧因果闭环（`short-drama-write`）**：先写出对白简短、动作外化、情绪落在物件上、因果零跳步的 24–30 秒单事件场次稿，通过「陌生人盲看因果门禁」。
2. **资产与连戏锁（`short-drama-assets`）**：锁定人物原脸/穿搭、单手套、固定 1.2cm 菱形颈侧芯片（`LOCK-PROP-CHIP`）及高频场景 2K 母图；所有人物参考优先选全身/七分身/中景（避开纯大头特写触发 Flow 名人拦截）。
3. **导演化尾帧接力拍摄（`visual-video-director` + Last-Frame Chaining）**：
   - 先读 `dramaturgy.md` + `universal-rules.md` + `veo.md` + `retention.md`；
   - 第 1 段走 Flow `/video`（`Omni 1.2 Flash` · `16:9` · `8s` · `x1` · 24 点，免费 1080p），AI 原生生成画内开场氛围字/窗口标牌/全息屏 UI；
   - 拍完立刻抽第 1 段真实最后一帧上传 Flow，作为第 2 段首帧参考图，用 **Action-Delta** 写法无缝续演下一拍，依次串行推进；
   - 声音：心声必须 100% 闭嘴零口型＋近麦干声；对白按 `≤ 3.2 汉字/秒` 控字，主角对白锁定近麦实心电影演员质感（严禁加空旷大厅回声）；单条关随机配乐（`NO background music`），保留真实原生拟音，成片音频后期按需铺免费商用 BGM（`PeriTune`/`White Bat Audio`）或 AI Studio `Lyria 4` 自生成原曲，但**绝不往画面上贴任何后期黑框贴纸**。
4. **独立复审与云端卫生（`short-drama-review`）**：每完成 1 组 24–30 秒闭环，对照因果链、6 格抽帧图与 MP3 直听音频做严格核查；全部过关后随手清理 Flow 淘汰废片进回收站，更新本地 `测试记录/` 与项目仓库。

---

## 4. 经验自进化闭环

每当实战验证出更强的工作流、避坑红线或更优开源 Skill，立即更新 `Personal-skill-tool/skills/novel-manju-studio/`（并清理淘汰过时 Skill），运行 `validate.py` 与 `scripts/sync.sh` 全端同步并推送 `Personal-skill-tool` `main`。
