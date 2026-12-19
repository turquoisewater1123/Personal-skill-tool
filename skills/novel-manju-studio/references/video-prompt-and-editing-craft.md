# 漫剧视频提示词、多镜合生与成片精剪实务规范（开源融合版）

> **开源融合来源与归属**：
> - 融合 `zenstory-ai/drama-skills`（MIT：`short-drama-video-prompts` / `short-drama-storyboard` / `short-drama-edit` 的多镜合生 `GROUP-...`、标秒卡点、表演发力先后与 `CUT-...` 剪辑单入出点精裁规范）；
> - 融合 `smixs/visual-skills`（CC-BY-4.0, Serge Shima, `github.com/smixs/visual-skills`：`video/SKILL.md`、`universal-rules.md`、`veo.md` 的三细节铁律、非递进防死镜自检、I2V 禁复述静态图、Google Veo/Omni 官方音频语法）；
> - 结合本机 Google Flow（`Gemini Omni 1.2 Flash` / `Veo 3.1 Lite`）实拍压测结论。

---

## 一、五条防废片铁律（动笔写任何一条视频提示词前必查）

1. **非递进淘汰测试（防 2 秒动作硬撑 5 秒）**：
   - 检查每条镜头第 1 帧与最后 1 帧的「观众情绪状态」与「剧情信息状态」——**只要两者都没推进，或一个 2 秒动作被硬拉成 5 秒，立刻判定不合格！**
   - 2025–2026 爆款漫剧节奏基准：**每 2–3 秒必有一次景别切换、情绪反转或明确物理动作推进**。
2. **多镜合生（`GROUP-...`）与精确标秒分段（`Omni 1.2 Flash` 杀手锏）**：
   - `Gemini Omni 1.2 Flash` 原生支持在一条 `5–10 秒` 成片里直接切镜（且 `≤ 10 秒` 的 `720p → 1080p` 超分依然 **`0 积分免费`**）。
   - 相邻同场快切镜头（如 `2.5s + 2.5s` 或 `2.5s + 3.0s + 2.5s`）优先合生为 **1 条 `5–8–10 秒` 多镜提示词**，用互不重叠的时间码铺满总时长，**严禁留空白余秒导致模型慢放拖戏**：
     ```text
     [0.0–2.5s | Shot 1: 镜头景别与运镜] 起手状态 → 核心动作触发 → 物理后果
     [2.5–5.5s | Shot 2: Cut to 反打/特写] 感官截获停顿 → 微表情渗出 → 决断动作
     [5.5–8.0s | Shot 3: Cut to 终局落幅] 情绪落定终帧（供下一镜无缝承接）
     ```
3. **图生视频（I2V）铁律：禁止复述首帧静态外观**：
   - 已由首帧锁住的服装、发色、背景陈设**绝不重复堆砌**！开头用一句 `Maintain the subject, outfit, and style from the first frame.` 锚定身份后，把 **100% 词数预算**全部花在：**运镜焦段（如 50mm slow push-in）＋ 动作发力先后 ＋ 物理后果（水花飞溅、纸张皱起、杯体震跳）＋ 光影变化 ＋ 终点画面**。
4. **三细节法则（彻底禁用空洞废词）**：
   - 严禁使用 `cinematic / masterpiece / high quality / stunning / dynamic camera / intense moment` 等不渲染任何物理画面的懒人形容词；
   - 每镜必带 **3 个具体物理细节**：① 环境压力（冷蓝屏光、滚烫蒸汽、湿滑水渍）；② 身体微动作（下颌绷紧、指节泛白、眼皮轻跳、喉结滚动）；③ 声音或视觉母题锚点。
5. **微表情发力先后顺序**：
   - 严禁所有部位一齐乱动；遵循 **「感官截获（眼神骤定 / 手顿半拍）→ 情绪渗出（眉心微蹙 / 笑意僵死）→ 重心与决断动作 → 落定保持」**。

---

## 二、声音与防杂音铁律（治好模型原生怪声/爆音）

1. **必须显式分栏写清音频指令（Google `Omni 1.2 / Veo 3` 官方语法）**：
   - 不写音频约束时，视频模型极易自己脑补刺啦电流声、怪异环境杂音甚至削波爆音（`max 0.0 dB`）。
   - 每条提示词末尾必须按路线显式声明：
     - **后期独立配音路线（`separate` · 推荐用于锁定角色音色主戏）**：
       ```text
       Audio: Clean quiet room tone only, NO speech, NO human voice, NO random radio static or harsh distortion.
       SFX: (single crisp mechanical click at 1.2s), (dull rubber thud at 3.8s).
       ```
     - **音画同出路线（`same_pass` · 需模型直接对口型时）**：
       ```text
       Says: Character says in a calm weary voice: "Exact short line fitting within 8 seconds."
       Audio: subtle office air-conditioning hum.
       SFX: (sharp button beep at 0.8s).
       ```
2. **保留模型真实原生拟音（Foley）＋ 严禁代码手搓假电子配乐**：
   - Google Flow `Omni 1.2 Flash` 原生能生成帧级精准的真实物理细节拟音（踹轮胎、活鱼拍水、刮鳞刷刷声、大理石高跟鞋踏响）——**严禁一刀切静音并用 Python 正弦波手搓假音效或假背景音乐**，否则细节全丢且听感极怪！
   - 正确工业三步法：
     1. **源头控音**：在提示词里直接告诉模型要哪些干净细节拟音、并明确禁止哪些杂音（如 `NO harsh static, NO unscripted gibberish`）；
     2. **保留并洁净原生拟音轨**：FFmpeg 精剪时完整保留模型原生音轨（匹配变速用 `atempo`），仅加轻度防削波与去噪滤镜（`highpass=f=45,lowpass=f=15000,afftdn=nr=10:nf=-30,loudnorm=I=-16:TP=-1.5:LRA=11` ＋ 切点 `30ms` 微淡入淡出防爆音），**100% 保留真实物理细节声音**；
     3. **真实配乐与锁定音色配音**：全集统一情绪 BGM 一律走 **Google Flow Music（`Lyria 3.5`，Ultra 免费）** 或免版权真实曲库整首铺底（压在 `-18 dB` 下不抢戏，避免每 3 秒切镜配乐断掉），再叠挂 4 主角锁定音色配音干声！

---

## 三、Google Flow 首帧 vs 漫画动作条路由经验（实拍验证）

- **同一人物远→近连续戏**（如角色走近 → 推脸扶眼镜）：两格漫画条喂 Flow **`素材`（参考）模式**，并在提示词开头明确 `Single full-bleed continuous 16:9 shot, NO split-screen, NO white borders`，可拍出极其丝滑的一镜到底；
- **多物体/分离主体戏**（如左格活鱼拍台、右格独立保温杯）：漫画条易残留斜拼缝，**一律绘制无分屏满幅单帧喂 `帧`（首帧）模式**；
- **高密度省分策略**：`Gemini Omni 1.2 Flash` `720p` 出片后，**`≤ 10 秒` 成片点「1080p 已高清重塑」实测 `0 积分免费`**；因此把 2–3 个紧邻 2.5s 短镜合并成 1 条 `8–10 秒` 多镜提示词，既更紧凑，又直接 `0 分` 免费拿 `1080p`！

---

## 四、剪辑单精裁（`CUT-...`）与 6 维实拍审片台前端（必做交付）

1. **严禁 5 秒生肉直接头尾拼接**：
   - 每条下载回来的 1080p 素材必须先抽帧＋测 `volumedetect`，标出真正高能可用的 **`入点` / `出点`**（砍掉开头呆立帧和结尾漂移帧），裁成 **`1.8s–3.5s` 高能有效段** 再做硬切 / J-Cut 拼合。
2. **每拍完一批必须同步更新本地 6 维实拍审片台前端**（`clip_qa_registry.json` → `EPxx_16x9_storyboard.html`）：
   - 顶部挂接**最新精剪＋脱噪混音后的连播成片**；
   - 逐镜内嵌真实 `<video>` 播放器（支持一键切换对比原首帧图）并写清 **6 维把关**：① 导演意图 → ② 实拍结果 → ③ 原生音效与响度实测 → ④ 角色音色绑定与配音方案 → ⑤ 锁脸/五指/道具/动效偏差清单 → ⑥ 放行/拦截重拍裁决。

---

## 五、2026-12-19 实拍血泪铁律（防死板硬凑、闭嘴心声、逐词字幕、芯片固定、爆燃特效与随手清库）

1. **二元分界法（该套枷锁处严锁，不该套枷锁处彻底放手！）＋ 90% 叙事镜头走 `/video`（严禁滥用 `/animate` 首尾帧硬凑）**：
   - 强行把两张不同场景或无关动作的静图塞进首尾帧，必然导致三大废片灾难：① 中途出现廉价“鬼影透明叠化瞬移（场景跃迁）”；② 视频提前到达静态尾帧后最后 2–3 秒原地卡死成 PPT；③ 把无关道具/配角硬凑进回忆独白里。
   - **黄金参考图法则**：优先挂载 **1 张带中景/全身环境的定妆图**（避免紧贴脸大头贴触发平台 `prominent person` 误判；若远景图脸太小导致走形，可叠挂 1 张中景七分身原脸图补足五官锁）。
   - **Prompt 必须显式划清「硬枷锁区」与「自由发挥区」分界线**：
     - **🔒 硬枷锁区（STRICT LOCKS，绝不妥协）**：人物精准骨相五官/眼镜/发型/标志穿搭、核心工业道具（如极简 1.2cm 菱形芯片 `LOCK-PROP-CHIP`、单右手手套＋光左腕旧表）、同一场戏建筑与昼夜光影一致、闭嘴心声零口型；
     - **🕊️ 自由发挥区（CREATIVE FREEDOM，把主动权交给 AI 导演与演员）**：绝不写死 `[0.0–3.2s]` 机械秒表；运镜节奏、群演争执、安保走位、以及台词里的停顿/气口/短促重音只给**情绪意图与人物气场**，让模型自然演绎出真实鲜活的电影调度与表演！
2. **心声／旁白绝不张嘴 ＋ 主角人声严禁加空旷大厅回声**：
   - 凡内心独白／旁白段，Prompt 必须显式写明 **`lips COMPLETELY CLOSED, silent contemplative expression, ZERO mouth movement`** 且区隔近麦私密旁白声场（`intimate dry close-mic internal voiceover`）；只有角色真正当面与人说话才张嘴有口型。
   - **防空旷假声铁律**：给主角写语音指令时，必须强调 **`crisp close-mic cinema actor voice, intimate rich vocal presence, NO hollow room echo, NO cavernous hall reverb`**——把空间混响留给脚步声和背景人群，绝不把主角人声做成发虚发飘的空旷大厅回声！
   - 严禁在 3.5 秒开口镜头里硬塞 20+ 字长台词（按 **≤ 3.2 汉字/秒** 控字防口型漂移）。
3. **跨集固定工业道具／芯片外观铁律**：
   - 高频科幻标志物（如颈侧神经贴片／芯片）必须锁定**唯一尺寸、形状与发光边界**（例如极简 1.2cm 半透明哑光菱形微晶片＋极细柔和冰蓝描边，严禁乱长出蜘蛛网发光电路触须或随镜头变大变方）。
4. **写实 3A 镜头严禁在 Prompt 里硬贴二次元漫画框**：
   - 让视频模型在写实画面里自行画 `black-and-white manga impact frames` 容易在写实物体周围乱贴廉价二次元漫画分格贴纸。
   - **爆燃特效正确组合（3 步出院线级爽感）**：
     - **源头 Flow / Veo 物理光影 Prompt**：写清 `expanding atmospheric shockwave ring bending light`（空气折光冲击波环）＋ `casting dynamic colored reflections on wet ground & glass`（强制光效反射进真实环境）＋ `high shutter speed flying sparks/debris`；
     - **后期 FFmpeg 确定性透明叠层**：高潮踩拍的黑白冲击帧／集中线／作画雷电气浪，优先用开源零版权透明特效资产（`spellbound-labs/vfx.lab` Manga Kit、`Tokyo AI Visuals SAKUGA VFX` MIT、`Ar9av/framesmith`）在 FFmpeg 精准踩在音乐鼓点上 `overlay`，零抽卡随机性、100% 踩拍。
5. **真人级固定音色 ＋ 爆款免费商用 BGM ＋ 逐词毫秒字幕**：
   - **音色锁**：先用 Google AI Studio `Generate Speech`（免费）为每位主角捏 10 秒带自然呼吸感的电影真人口吻母带 `.wav`，挂载进 Google Flow `/video` 的 **`语音`（Voice）参考 Tab** 锁死跨镜音色（若仍漂移，走音轨分离保留原生拟音＋替换锁定人声轨）。
   - **BGM 策略**：学习爆款漫剧节奏，优先叠加免费商用热门神曲库（`White Bat Audio` / `PeriTune` / `Pixabay` 免版权悬疑高燃曲目）铺底压在 `-18 dB`，专属主题曲或角色唱段用 **Google Flow Music（`Lyria`）** / **MIT `ACE-Step 1.5`** 原创生成。
   - **逐词毫秒字幕 ＋ 安全区名牌**：严禁手写盲猜字幕时间轴，也严禁按整段字数平摊；必须基于 `faster-whisper` 的 **逐词（`word.start` / `word.end`）** 真实时间点对齐规范脚本文字（停顿处自动清屏），右侧名牌统一 `MarginR≥96` 防贴边裁字。
6. **拼片交付与云端随手清理习惯**：
   - 交付审片必须给**完整连贯故事流**（严禁东跳西跳拼孤立碎片）；
   - 每轮在 Flow 选定定稿或重拍替换废片后，**当场随手把淘汰的 `x2` 副图、旧版废图、失败会话与旧版废片移入 Flow 回收站**，保持云端素材库永远清爽唯一！
