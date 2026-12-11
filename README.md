# 前沿观测日志 · AI FRONTIER

每天打开即看的 AI 前沿信号看板：GitHub 新生与活跃 AI 项目、Agent Skill 仓库、Hugging Face 热门模型 / Spaces / 每日论文、Hacker News AI 资讯。

## 使用

- 直接用浏览器打开 `index.html`，或把本仓库开启 GitHub Pages 后访问站点根目录。
- 零依赖、单文件。打开页面时在浏览器端实时拉取各数据源的公开 API，无需后端、无需密钥。
- 收藏与已读状态保存在浏览器 localStorage；数据源失败时逐源提示重试，并回退到最近一次缓存快照（标注时间）。

## 功能

- 分类页签：全部信号 / GitHub 项目 / SKILL / 开源模型 / Spaces 与论文 / AI 资讯
- 时间窗（今日 / 本周 / 本月）、排序（热度 / 最新 / 星标或下载量）、搜索、只看收藏、密度切换
- 键盘：`/` 搜索、`j`/`k` 移动、`Enter` 详情、`f` 收藏、`Esc` 关闭
- 详情抽屉展示可解释的热度评分构成、为什么值得看，以及可复制的 `git clone` / `hf download` 命令

## 数据源

- GitHub Search API（未认证限流，页面已做请求合并与 20 分钟缓存）
- Hugging Face API：models / spaces / daily_papers
- Hacker News Algolia API

## 设计

概念为「天文台日志 × 市场终端 × 每日特刊」：墨色底 + 信号橙单强调色、发丝线分隔、等宽数字、编号信号列表与页边数据栏。设计规范见 `docs/frontier-dashboard-design.SKILL.md`。
