# 📓 Lab Notes · 实验日志

一个配合 Codex 使用的个人设计/实验日志系统：在 Codex 对话里说「记一下」「存档」，对话关键内容就会被整理成 Markdown 文档按天归档；本地弹窗小程序按天浏览、全文搜索、Obsidian 风格关系图谱。

## 功能

- **按天归档**：文档存为 `YYYY-MM-DD/HHmm-标题.md`，纯 Markdown，随时可拷走
- **列表视图**：按天分组的卡片式文档列表 + 全文搜索
- **图谱视图**：Obsidian 风格网状图，`[[wiki 引用]]` 实线相连、共同标签虚线相连，支持拖拽/缩放/点击打开
- **弹窗形态**：一键启动，以独立小窗口打开（无地址栏，像桌面小程序）
- **零依赖**：Node.js 原生 http 模块 + 单文件 HTML，无需联网、无需 npm install

## 快速开始

1. 安装 [Node.js](https://nodejs.org/)（v16+ 即可）
2. 双击 `启动日志浏览器.bat`，自动启动服务并弹出窗口
3. 在浏览器访问 <http://localhost:7788>

## 配合 Codex 使用

把 `app/` 同级目录作为日志库根目录，在 Codex 里配置 lab-log 技能（SKILL.md 见仓库 `lab-log.skill.md`），说「记一下」即可自动存档当前对话。

## 目录结构

```
lab-notes/
├── 启动日志浏览器.bat   # 一键启动（Windows）
├── app/
│   ├── server.js       # 零依赖本地服务（端口 7788）
│   └── index.html      # 全部前端界面（列表 + 图谱）
└── YYYY-MM-DD/         # 每天的文档（gitignore 已排除，不会上传）
```

## 文档格式

```markdown
---
type: 设计 | 实验 | 调研 | 排障 | 杂记
date: YYYY-MM-DD HH:mm
tags: [标签1, 标签2]
---

# 标题

## 相关记录
- [[另一篇文档的标题]]
```

共同标签与 `[[引用]]` 会在图谱中自动连线。
