# AI 电影级转场技法库与全维度导演主控手册（Cinema Transitions & 8-Pillar Director Craft）

> **铁律**：做漫剧／AI 短剧绝不能只靠“生硬硬切”，也绝不能靠用户一个个提醒导演基本功！每集动工拆场时，AI 必须主动从下方 **12 大电影级丝滑转场技法** 与 **8 维导演主控清单** 中按剧情情绪精准配型，并直接写成可复制喂给 Google Flow（Veo / Omni 1.2 Flash）、Seedance、Kling 的原生视觉指令。

---

## 一、12 大电影级丝滑转场技法库（含可直接复用的英文 Prompt 句式）

### 1. 水面／杯中倒影转场（Water / Cup Reflection Match Cut）
- **适用场景**：切入回忆、情绪沉淀、人物内心波澜、雨夜换场（如推入保温杯茶水倒影 / 桌面积水 / 雨夜水洼 / 玻璃反光，涟漪荡开后倒影变成下一场实景并拉出）。
- **核心 Prompt 句式**：
  ```text
  Macro slow push-in toward the dark liquid surface inside the mug (or rain puddle on wet asphalt). Ripples expand across the reflection; inside the rippling reflection, the mirrored scene seamlessly morphs into [NEXT LOCATION / MEMORY SCENE], then the camera pulls smoothly up out of the reflection into the new full live-action environment. Ray-traced water physics, unbroken continuous take.
  ```

### 2. 前景遮挡无痕转场（Foreground Occlusion / Wipe Cut）
- **适用场景**：同一建筑内换区域、时间流逝、角色退场接新角色登场（如路人黑衣、混凝土柱、推开的门扇、挥过的手臂贴近镜头造成 0.3s 瞬间遮黑，物体划过离开镜头时场景已切换完毕）。
- **核心 Prompt 句式**：
  ```text
  Continuous tracking shot. A [dark silhouette / concrete pillar / passing commuter / sliding door] sweeps closely across the camera lens, causing brief total foreground occlusion for half a second. As it clears the frame, the environment has seamlessly shifted to [NEXT SCENE / NEW TIME OF DAY], preserving exact camera direction and motion inertia.
  ```

### 3. 动作同轴匹配剪辑（Action Match Cut）
- **适用场景**：强节奏爽点衔接、跨时空双线并置（如印章重砸纸面 → 同方向力道匹配切到下一场铁锤砸机械臂；沈念玉足轻踩钢琴踏板 → 同轴切到宋知微红底细高跟踏击大理石）。
- **核心 Prompt 句式**：
  ```text
  Action match cut: matching the exact downward velocity and screen position of [OBJECT A striking surface], seamlessly cut on impact to [OBJECT B executing the identical motion in the new location], continuous kinetic energy and sharp synchronized impact SFX.
  ```

### 4. 几何形状匹配转场（Graphic / Shape Match Cut）
- **适用场景**：隐喻对比、世界观升华（如鲜红圆形印章 → 匹配切到圆形复古指南针表盘 → 圆形地铁隧道口 / 芯片菱形微光 → 菱形玻璃大厦穹顶）。
- **核心 Prompt 句式**：
  ```text
  Graphic shape match cut: holding dead-center on the circular [OBJECT A], seamlessly dissolve/match its exact geometric silhouette and frame position into the circular [OBJECT B] in the next scene, identical framing scale and centered eye-trace.
  ```

### 5. 急甩镜动态模糊转场（Whip Pan / Swish Pan）
- **适用场景**：冲突骤起、群戏切换、喜剧吐槽反差（高速度横甩或竖甩镜头拉出运动模糊，以同方向同速度甩停在新人物或新危机上）。
- **核心 Prompt 句式**：
  ```text
  Sudden high-speed horizontal whip pan to the right, stretching background lights into directional motion blur, snapping cleanly into razor-sharp focus on [NEW SUBJECT / THREAT] with subtle handheld settle.
  ```

### 6. 瞳孔／微孔钻镜转场（Pupil / Portal Push-Through）
- **适用场景**：进入主观视角、切入脑内神经世界或深层回忆（推近人物瞳孔黑洞、玻璃缝隙、颈侧芯片菱形切面，穿透后进入另一空间）。
- **核心 Prompt 句式**：
  ```text
  Extreme macro push-in straight into the dark pupil of [CHARACTER'S] eye (or translucent crystal edge of the neck microchip); the reflected light expands to fill the frame as the camera passes seamlessly through into [INNER WORLD / FLASHBACK SCENE].
  ```

### 7. 声画先行声音桥（J-Cut / L-Cut Audio Bridge）
- **适用场景**：几乎所有换场都能用的顶级电影粘合剂——画面还在旧场景停留最后 1 秒，下一场最具辨识度的声音（高跟鞋敲击大理石、钢琴单音、地铁鸣笛、雨声）提前切入把观众耳朵先拽进下一场（J-Cut），或旧场台词尾音拖入新场空镜（L-Cut）。
- **实操铁律**：在尾帧交接的最后 1–1.5 秒 Prompt 的 `Audio:` 里显式写明下一场先导音效（如 `distant crisp stiletto heels clicking on marble cutting through the noise in the final second`），或后期音频轨做 0.5–1.2s 交叉叠音。

### 8. 光影色彩漫溢转场（Lighting / Color Wash Transition）
- **适用场景**：情绪冷暖大翻转（如扫描槽冷血红光铺满画面 → 柔和过渡为六零二暖金夕阳光；鎏金爆屏强光短暂过曝白屏 → 落入大厅强逆光）。
- **核心 Prompt 句式**：
  ```text
  The [crimson / molten-gold] volumetric light swells to flood the lens in a natural brief optical flare; as the warm exposure settles, the scene reveals [NEXT ENVIRONMENT] bathed in matching directional key light.
  ```

### 9. 真实尾帧物理接力（Last-Frame Chaining + Action-Delta）
- **同场连续动作**：先读总控「逐镜连戏」。用源视频实际剪辑出点前最后保留帧对照，不固定取倒数 0.08 秒。原生延续也要逐帧验收。需要指定起点时，将该帧放入下一段 `Start`，不要误放进 `Ingredients` 或 `End`。先交代原机位与姿态，按表演节奏移动到新构图。

### 10. 屏幕／全息钻入转场（Screen-In / Hologram Dive）
- **适用场景**：从现实界面切入监控画面、直播间或数据流世界（推近透明平板/手机屏幕直至屏幕边框出画，屏幕内画面无缝变成全屏实景）。

### 11. 前后景拉焦转场（Rack Focus Reveal）
- **适用场景**：同空间内制造偷听、暗中观察、宿命对视压迫感（前景物体或人物虚化，焦点丝滑拉向玻璃另一侧或走廊尽头新出场的核心人物）。

### 12. 喧闹刀切真空静音（Hard Cut to Silence / Smash Cut）
- **适用场景**：压场大佬登场、高能惊悚反转、绝望时刻（把人群喧闹/重低音推到顶峰后瞬间一刀切进 1.5–2.5 秒近乎真空的绝对静音，仅留单点滴答或清脆脚步）。

---

## 二、每集开工前 AI 主动承担的「8 维导演主控自查表」（绝不靠用户逐项提醒！）

在写任何一段可拍摄剧本／视频 Prompt 前，AI 必须自己先一次性补齐以下 8 维方案再交审：

1. **故事因果（`short-drama-write` + `retention.md`）**：陌生人 1 句话前提清晰？谁来、干嘛、怎么过程、为何出此结果、如何反应，零缺块拼图？
2. **场间与镜间粘合剂**：同场戏走 **#9 真实尾帧接力**；跨场/换时空明确从 **#1–#12 转场库** 里挑最契合的 1 种（如杯中水面、前景遮挡、形状匹配、J-Cut 声音桥），**禁止全片只会干巴巴硬切**！
3. **画内原生视觉与字体样式母图锁（`LOCK-UI-TYPOGRAPHY`）**：建资产库阶段即生成「场景时空介绍样式母图」与「人物出场介绍样式母图」（2K 零积分），每次拍切场或新人出场视频时直接挂作样式参考图，确保全剧 20 集的原生片头字、时空字、人物出场字、全息屏估值（`¥300`）字体与光影质感 100% 统一高级，**零后期丑黑框贴纸**。
4. **运镜与焦段纪律（`visual-video-director`）**：每镜 1 个有动机的核心运镜 + 明确焦段（`24mm/35mm/50mm/85mm/100mm macro`），写清环境压迫、身体微动作与声音母题 3 细节。
5. **人物与道具状态链（`short-drama-assets`）**：脸模/穿搭/单手套/1.2cm 菱形芯片（`LOCK-PROP-CHIP`）及关键道具（膏药→撕掉→空手掌→按槽）连续无跳步。
6. **声场弧线设计**：心声 100% 闭嘴零口型＋近麦干声；对白 `≤ 3.2 字/秒`＋近麦实心演员质感（无空旷回声）；明确每段 BGM 进出点、让位静音点（真实琴声/真空静音）与 J-Cut 声桥。
7. **视觉高光自然寄生**：高审美特写/奇观特效长在因果链关键情绪点上，绝不为凑占比硬插打断剧情。
8. **连戏验收**：六格只做初筛。每处生成接缝和最终剪点前后各 1 秒按帧序查看并原速直听。按 [逐镜检查说明](continuity.md) 留证，通过后再续拍、交片。

---

## 三、核心角色首次出场专属运镜语法（Signature Character Entrance Grammar · 硬门禁）

> **铁律**：任何重要角色首次登场，**严禁平庸中景干站着走进画面！** 每个主要角色的首次出场都必须设计一套与其身份、欲望、气场高度绑定的「专属运镜语言＋视觉张力钩子」，先用局部细节、声音先入（J-Cut）或构图反差把观众的注意力死死吸住，再层层揭示全貌与脸部定格，配合 AI 原生无框悬浮名牌完成高定亮相。

### 5 类高频角色出场电影运镜模板（拍前必选并写入分镜 Prompt）

1. **冷艳权力型／高定女领导（如集团风控总监宋知微）——「贴地高跟仰拍上摇揭示（Low-Angle Heel-to-Eyes Tilt-Up）」**
   - **声场先入**：先用 `#12 喧闹刀切真空静音`＋`#7 J-Cut 声音桥`——把喧嚣人群瞬间压低，清脆孤立的细高跟敲击大理石声「哒、哒、哒」提前抢入。
   - **运镜语法**：低机位贴地微距起幅（85mm/50mm 低角度），先特写**黑丝透肤脚背／露趾细高跟鞋尖**踩过光洁地面倒影（人群左右自动退开让道）；随后镜头沿着**修长丝袜美腿、利落收腰西装套裙曲线**平滑缓慢仰拍上摇（`slow low-angle tilt-up / crane reveal`），掠过冷金属审批板与纤手细节，最终定格在链条眼镜后冷冽压场的双眸＋无框悬浮名牌。
   - **核心张力**：视觉吸引力与上位者压迫感同步拉满，0 句废话即立住“全场话事人”气场。

2. **高颜值治愈／脆弱感女主（如沈念）——「逆光发丝／局部美感微距＋缓推呼吸镜（Backlit Silhouette & Macro Push-In）」**
   - **运镜语法**：金色逆光打亮发丝轮廓，先从**精致白皙赤足／袜足轻踩琴键或指尖微颤**切入，顺着光束缓推至微扬睫毛与情绪眼波，保留 1–2 秒大银幕壁纸级呼吸停留。

3. **市井反差／烟火气小人物（如鱼贩老陈）——「高动态环境动作＋大尺度反差仰拍（Kinetic Action-to-Scale Reveal）」**
   - **运镜语法**：不靠干站介绍，直接以逆光甩鱼炸水花、敲铁锅、擦汗等高动势细节开局，随后顺动作急升或大广角反打，把小人物扔进冰冷宏大的未来巨塔反差里。

4. **克制深沉主角（如评估员沈渡）——「屏障隔断微推＋标志性私物锚点（Framed Barrier Push-In + Prop Anchor）」**
   - **运镜语法**：透过防窥玻璃、栏杆或冷光反射缓慢推进，用关键随身旧物（黑露指手套、父亲旧银指南针表、掉漆保温杯）与 0 口型贴耳心声交代底色。

5. **深藏不露／反差大佬或酷飒奇才（如许安、19 岁阿棘）——「反节奏前景遮挡＋拉焦揭示（Foreground Wipe + Rack Focus / Smash Reveal）」**
   - **运镜语法**：利用人群走过的前景遮挡或焦段急拉，在最吵闹的背景里定格最松弛的静物感（许安干净无贴片颈侧＋闭眼三秒静水），或用疾速滑轨＋冷酷逆光剪影炸出反叛酷飒感（阿棘）。

### 执行硬校验（写分镜与 Prompt 前必检）
- 每个核心角色**首秀镜头**必须在分镜卡片中显式标出：**`[出场运镜类型]`**（如 `低机位高跟仰拍上摇`）＋**`[转场技法编号 #1–#12]`**；缺项直接打回重写，禁止平铺直叙站桩入画。

