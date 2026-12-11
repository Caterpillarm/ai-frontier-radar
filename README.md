# 前沿观测日志 · AI FRONTIER

每天打开即看的 AI 前沿信号看板：GitHub 新生与活跃 AI 项目、Agent Skill 仓库、Hugging Face 热门模型 / Spaces / 每日论文、Hacker News AI 资讯。

## 使用

- 线上访问：GitHub Pages 站点根目录（仓库 Settings → Pages → Deploy from a branch `main` / root）。
- 数据更新：GitHub Actions 每天北京时间 08:30 运行 `scripts/fetch-data.mjs` 抓取 6 个数据源，生成同源 `data.json` 并提交；也可在 Actions 页手动触发「每日更新资讯数据」。
- 页面优先读取同源 `data.json`，取不到时显示内嵌快照（标注抓取时间），外部 API 直连仅作静默增强。
- 直接用浏览器打开 `index.html` 也可看内嵌快照。收藏与已读状态保存在浏览器 localStorage。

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
