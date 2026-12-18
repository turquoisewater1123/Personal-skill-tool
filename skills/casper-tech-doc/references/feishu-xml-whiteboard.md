# 飞书 XML、暖米色 SVG 转高清 PNG 插图与发布核验手册

> 操作飞书文档一律通过本机 `lark-cli --as user`（遵循 `lark-cli` skill），严禁改用浏览器点选代替。

## 1. 飞书 XML 写作避坑清单

1. **防双重编号**：`<h1 seq="auto">`、`<h2>`、`<h3>` 一律不手写 `1.`、`1.1`、`5.2 ` 前缀；飞书启用 `seq="auto"` 时会自动编号，手写前缀会导致 `5.2 5.2 xxx`。
2. **禁止裸文本长段落**：超过 3 条要点的说明改用 `<ul><li>...</li></ul>` 或 `<ol><li>...</li></ol>` 嵌套分条，重点关键词加 `<b>`。
3. **相对路径更新**：`lark-cli docs +update --content @./file.xml` 与 `<img path="@./diagram.png"/>` 仅认相对当前工作目录的路径，执行前必须先 `cd` 到 XML 与 PNG 所在目录。
4. **受众克制与脱敏**：面向人阅读的飞书架构方案不堆砌大段物理库表 JSON、接口编号或秒级限流细节（数据存储用 3～4 条要点说清即可）；确属接口协议文档需贴 JSON 示例时，使用 `<pre lang="json" caption="..."><code>...</code></pre>` 包裹，严禁贴入真实密钥或未脱敏数据。

## 2. 暖米色编辑风 SVG 转 2x 高清 PNG 插图规范（默认必用）

所有文档配图统一采用**「先写暖米色 SVG → 本机转为 2x Retina 紧凑 PNG → `<img path="@./diagram.png"/>` 上传」**，默认**不直接用 `<whiteboard type="svg">`**（避免飞书画板底部大片空白与字体重排）：

```xml
<!-- diagram.svg：viewBox 按 1x 坐标排版，width/height 设为 2x 输出高清 PNG，显式声明 PingFang SC 无衬线字体 -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 540" width="2320" height="1080"
     font-family="'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, sans-serif">
  <rect x="0" y="0" width="1160" height="540" rx="10" fill="#FAF9F6"/>
  <!-- 顶栏英文副标 + 右上角一句话定位 + 主标题 -->
  <text x="36" y="34" font-size="11" font-weight="600" fill="#78756E">DOMAIN · DIAGRAM SUBTITLE</text>
  <text x="1124" y="34" text-anchor="end" font-size="12" fill="#78756E">核心原则一句话</text>
  <text x="36" y="64" font-size="21" font-weight="700" fill="#1C1B18">中文图表主标题</text>
  <!-- 分组背景卡 fill="#F3F2EE" stroke="#D6D3CD" -->
  <!-- 普通白色节点 fill="#FFFFFF" stroke="#D5D2CC" -->
  <!-- 核心主控节点（赤陶强调）fill="#FCF5F3" stroke="#A84A3B" 文字 #8F3426 -->
  <!-- 外部引擎节点（石板蓝）fill="#EFF3F7" stroke="#9CB6D4" 文字 #1E3A5F -->
</svg>
```

- **本机零依赖 2x PNG 转换命令（macOS 内置 `sips`）**：
  ```bash
  /usr/bin/sips -s format png diagram.svg --out diagram.png
  ```
- **飞书 XML 引用写法**：
  ```xml
  <img path="@./diagram.png"/>
  ```
- **字号与防溢字**：卡片主标题 `12.5~14px`、说明文字 `11~12px`；中文字符宽约等于字号，每行字符数须留足左右 `16px` 内边距，宁简勿挤。
- **连线正交与实心箭头**：所有连接线用水平／垂直折线（`<line>` / `<polyline>`），箭头用 `<polygon>` 精确止于目标矩形外框，箭头标签用 `#FAF9F6` 背景小矩形遮底，严禁斜线穿框或线压文字。

## 3. 发布前后强制校验流程

1. **发布前本地校验（必做）**：
   - 导出 PNG 后，**必须先调用 `read_file` 肉眼查看每一张本地 `.png`**，确认无衬线字体清晰、无溢字、无穿线、无多余白边；
   - XML 语法解析通过：`xml.etree.ElementTree.fromstring("<root>" + txt + "</root>")`；
   - 如有 `<pre lang="json">` 代码块，通过 `json.loads()` 校验；
   - 扫描黑名单八股词、历史包袱词、括号套括号或标题重复手写编号。
2. **发布后回读核验**：
   - 检查 `lark-cli docs +update` 回执 `ok == true`、`warnings == []`、`new_blocks` 中 `image` 块数齐全；
   - 调用 `lark-cli docs +fetch --doc <url> --doc-format markdown --scope outline --as user` 确认标题大纲层级干净。
