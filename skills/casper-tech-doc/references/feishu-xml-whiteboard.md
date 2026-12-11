# 飞书 XML、暖米色 SVG 画板与发布核验手册

> 操作飞书文档一律通过本机 `lark-cli --as user`（遵循 `lark-cli` skill），严禁改用浏览器点选代替。

## 1. 飞书 XML 写作避坑清单

1. **防双重编号**：`<h1 seq="auto">`、`<h2>`、`<h3>` 一律不手写 `1.`、`1.1`、`5.2 ` 前缀；飞书启用 `seq="auto"` 时会自动编号，手写前缀会导致 `5.2 5.2 xxx`。
2. **禁止裸文本长段落**：超过 3 条要点的说明改用 `<ul><li>...</li></ul>` 或 `<ol><li>...</li></ol>` 嵌套分条，重点关键词加 `<b>`。
3. **相对路径更新**：`lark-cli docs +update --content @./file.xml` 仅认相对当前工作目录的路径，执行前必须先 `cd` 到 XML 所在目录。
4. **仅允许通用文本／HTML5／SVG**：协议样例如有 JSON 代码块，使用 `<pre lang="json" caption="..."><code>...</code></pre>` 包裹；文档内 JSON 示例不可直接贴真实密钥、内网凭证或未脱敏数据。

## 2. 暖米色编辑风 SVG 画板规范

```xml
<whiteboard type="svg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 620" width="1160" height="620">
  <rect x="0" y="0" width="1160" height="620" rx="10" fill="#FAF9F6"/>
  <!-- 顶栏英文副标 + 右上角一句话定位 + 主标题 -->
  <text x="36" y="34" font-size="11" font-weight="600" fill="#78756E">DOMAIN · DIAGRAM SUBTITLE</text>
  <text x="1124" y="34" text-anchor="end" font-size="12" fill="#78756E">核心原则一句话</text>
  <text x="36" y="66" font-size="22" font-weight="700" fill="#1C1B18">中文图表主标题</text>
  <!-- 分组背景卡 fill="#F3F2EE" stroke="#D6D3CD" -->
  <!-- 普通白色节点 fill="#FFFFFF" stroke="#D5D2CC" -->
  <!-- 核心主控节点（赤陶强调）fill="#FCF5F3" stroke="#A84A3B" 文字 #8F3426 -->
  <!-- 外部引擎节点（石板蓝）fill="#EFF3F7" stroke="#9CB6D4" 文字 #1E3A5F -->
</svg></whiteboard>
```

- **字号与防溢字**：卡片主标题 `13~15px`、说明文字 `11~12px`；中文字符宽约等于字号，每行字符数须留足左右 `16px` 内边距，宁简勿挤。
- **连线正交**：所有连接线用水平／垂直折线（`<line>` / `<polyline>`），箭头精确止于目标矩形外框，箭头标签用背景小矩形遮底，严禁斜线穿框或线压文字。

## 3. 发布前后强制校验流程

1. **发布前本地脚本校验**：
   - XML 语法解析通过：`xml.etree.ElementTree.fromstring("<root>" + txt + "</root>")`；
   - 文档内所有 `<pre lang="json">` 代码块通过 `json.loads()`，且对算术样例做真实数字复算核验（防规则改了但样例数值／状态没跟着改）；
   - 扫描黑名单旧术语、残留废话或重复编号。
2. **发布后必须验图＋验大纲**：
   - 检查更新回执 `ok == true`、`warnings == []`、`new_blocks` 画板数齐全；
   - 如有新建或改动 SVG 画板，等待约 2 秒后调用：
     ```bash
     lark-cli docs +media-download --token <block_token> --type whiteboard --output check_wb.png --overwrite --as user
     ```
     （注意参数是 `--type whiteboard`；刚更新完可能偶发瞬时 HTTP 400，间隔 2 秒重试最多 4 次）；再用 `read_file` 肉眼查看下载的 PNG，确认无溢字、无遮挡、无箭头错位；
   - 调用 `lark-cli docs +fetch --doc <url> --doc-format markdown --scope outline --as user` 确认标题大纲层级干净。
