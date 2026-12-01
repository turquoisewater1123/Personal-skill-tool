---
name: chinese-copyright-application
description: 用于生成中国软件著作权申请材料的完整工具包。支持从项目代码、文档等自动提取信息，生成软件登记信息表、源代码文档（前后各30页）、软件说明书，并可选转换为PDF文件。适用于微信小程序、Web应用、移动App、桌面应用等各类软件项目。当用户需要申请中国软件著作权时使用此skill。
---

# 中国软件著作权申请材料生成

## 工具支持

源代码文档提取使用 `copyright-code-extractor`（已全局安装，`pip install copyright-code-extractor`）。

基本用法：

```bash
# 提取项目源代码，生成 extracted_code.docx
copyright-code-extractor /path/to/project

# 提取全量代码（前30页+后30页规则）
copyright-code-extractor /path/to/project --all -o 源代码文档.docx

# 指定行数和输出路径
copyright-code-extractor /path/to/project -l 3000 -o copyright-application-materials/源代码文档.docx
```

项目根目录可放 `.copyright-extractor.json` 自定义配置：

```json
{
  "output_file": "源代码文档.docx",
  "lines_to_extract": 3000,
  "extract_all": false,
  "ignore_patterns": [".git", "node_modules", "dist", "build", "__pycache__", ".venv"],
  "include_extensions": [".py", ".ts", ".tsx", ".js", ".vue", ".java", ".go"]
}
```

## 触发条件

用户提到以下关键词时使用本 skill：

- 软著 / 软件著作权 / 著作权登记
- 软著申请材料 / 软著材料生成
- 软件登记信息表 / 源代码文档 / 软件说明书
- 申请中国软件著作权

## 快速开始

1. 询问著作权人的名称
2. 分析项目结构和配置文件
3. 提取项目基本信息（名称、版本、描述等）
4. 生成申请材料：
   - 软件登记信息表
   - 源代码文档（前后各 30 页）
   - 软件说明书
5. 生成 PDF 文件

## 工作流程

### 1. 著作权人信息收集

询问用户著作权人的名称。确保在每一个生成的文档开头都包含著作权人名称。

### 2. 项目信息收集

从以下位置收集项目信息：

**微信小程序项目：**
- `app.json` — 获取软件名称（`navigationBarTitleText`）
- `project.config.json` — 获取 `appid`、`libVersion`
- `package.json` — 获取版本号、描述、作者
- `README.md` — 获取详细描述、功能特性

**Web/Node.js 项目：**
- `package.json` — 获取名称、版本、描述、作者
- `README.md` — 获取详细描述、功能特性

**其他项目：**
- 查找配置文件（如 `pom.xml`、`build.gradle`、`Cargo.toml` 等）
- 查找 README 文档

### 3. 生成申请表

使用本 skill 目录下的 `application-form-template.md` 模板生成申请表。

**格式要求：**
- 软件全称：应当有辨识度，应该叫"xxx软件"
- 版本号：保留两位，例如"1.0"、"1.1"等

**必填字段：**
- 软件全称
- 分类号
- 版本号
- 开发完成日期
- 发表状态
- 若发表，发表日期
- 发表地点（城市）
- 软件作品说明
- 权利取得方式
- 权利范围
- 软件分类
- 开发的硬件环境
- 运行的硬件环境
- 开发该软件的操作系统
- 软件开发环境/开发工具
- 该软件的运行平台/操作系统
- 软件运行支撑环境/支持软件
- 编程语言
- 源程序量
- 开发目的
- 面向领域/行业
- 软件的主要功能
- 软件的技术特点
- 软件所属类别
- 姓名/单位名称
- 证件号码
- 详细地址
- 邮政编码
- 联系人
- 电话号码
- E-mail
- 手机号码

### 4. 生成源代码文档

**要求：**
- 前后各 30 页，每页 50 行
- 总共 3000 行源代码
- 如果代码不足 3000 行，全部提供

**使用 copyright-code-extractor 提取：**

```bash
# 在项目根目录执行，生成前后各30页的源代码文档
copyright-code-extractor /path/to/project --all \
  -o copyright-application-materials/源代码文档.docx -v
```

**提取策略（工具不可用时手动提取）：**
- 优先提取核心业务逻辑代码
- 按文件重要性排序（主要文件在前）
- 每个文件添加文件头注释（文件名、路径、行数）
- 格式化为标准页格式（每页 50 行，添加页码）

**代码文件优先级：**
1. 主要业务逻辑文件（如 `app.js`、`main.js`、`index.js`）
2. 工具函数文件（`utils/`、`helpers/`）
3. 页面/组件文件（`pages/`、`components/`）
4. 配置文件（`config/`）

**排除目录：** `.git`、`node_modules`、`dist`、`build`、`__pycache__`、`.venv`、生成物目录。

### 5. 生成软件说明书

> **说明：** 本步骤产出为**软件说明书**（面向登记的技术说明文档；侧重原理、功能与使用边界）。不是面向终端逐步操作的「用户手册」，二者勿混用。

严格按本 skill 目录下 `design-doc-template.md` 的章节标题与小节编号输出正文。

**必须与模板一致的正文结构（共四章）：**

**第 1 章 概述**
- 正文：用一段话概括软件定位与核心价值（事实优先，禁止编造）
- `### 1.1 背景`
- `### 1.2 应用领域`
- `### 1.3 参考资料`（可列 README、OpenAPI、对接平台文档等可核验来源）

**第 2 章 软件综述**
- 开篇综述段落
- `### 2.1 软件原理`（架构分层、技术栈、数据流等与代码相符的描述）
- `### 2.2 软件功能`（按模块或服务罗列）
- `### 2.3 软件流程图`（推荐辅以 Mermaid 流程图 + 简短文字说明）

**第 3 章 软件使用详细说明**
- 正文：部署前提、服务启动顺序、调用方式等（以仓库与 README 为准）
- `### 3.1 输入语句`：API/调用层面的输入语义（如参数、接口等），非某种编程语言的语法定义

**第 4 章 说明**
- 与其他登记材料的一致性声明、待确认字段提示、免责或修订说明等

**信息来源（撰写时必须对照）：**
- 仓库目录与各子服务 README.md
- 路由与入口源码（如 `app/main.py`、各 router.py）
- 配置文件与 requirements.txt 所反映的技术栈

**原则：** 事实优先，禁止编造。无法核实的内容统一标注**待确认**。

## 输出格式

所有文档以 Markdown 格式生成，并自动转换为 PDF 文件（使用 `textutil` 或 `pandoc`）。所有输出文件放置在专门的文件夹中。

**输出文件夹：** `copyright-application-materials/`

**输出文件：**
- `copyright-application-materials/软件登记信息表.md`
- `copyright-application-materials/软件登记信息表.pdf`
- `copyright-application-materials/源代码文档.md`（工具输出 `.docx`，此为可读草稿）
- `copyright-application-materials/源代码文档.docx`（copyright-code-extractor 直接输出）
- `copyright-application-materials/软件说明书.md`
- `copyright-application-materials/软件说明书.pdf`

## 特殊处理

| 软件类型 | 软件分类 | 平台 | 技术特点 |
|---------|---------|------|---------|
| 微信小程序 | 移动应用软件-小程序 | 微信小程序平台 | 微信小程序原生框架 |
| Web 应用 | 应用软件-Web 应用 | 浏览器 | 前端框架 + 后端技术 |
| 移动 App | 移动应用软件-App | iOS/Android | 原生/跨平台框架 |
| 桌面应用 | 应用软件-桌面应用 | Windows/macOS/Linux | 桌面框架（Electron/Qt 等） |

## 质量要求

- 使用清晰、正式的中文，适合申请材料
- 强调软件独创性、技术特点、模块完整性和实用价值
- 各文档之间术语保持一致
- 优先使用具体的模块名、工作流程和数据对象，避免模糊表述
- 不得声称不支持的专利、认证、算法或专有技术
- 不得捏造申请人身份、日期、登记号或法律事实
- 对现有代码库，生成材料须与实际文件、模块、路由、API 和数据结构一致
- 清楚标注假设和需要用户确认的字段

## 最终检查

交付前确认：

- [ ] 软件全称在所有文档中一致
- [ ] 版本号在所有文档中一致
- [ ] 目标用户和应用场景清晰
- [ ] 主要模块完整且无矛盾
- [ ] 架构与实际或用户声明的实现一致
- [ ] 源代码文档共 60 页（前 30 + 后 30），每页 50 行；代码不足 60 页则全部提供
- [ ] 软件说明书章节结构与 design-doc-template.md 一致
- [ ] 登记信息表不含捏造的法律信息
- [ ] 创新点合理，不夸大
- [ ] 所有未知内容标注为**待确认**
