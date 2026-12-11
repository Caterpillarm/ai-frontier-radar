# 前沿观测日志 · AI FRONTIER

每天打开即看的 AI 前沿信号看板：GitHub 新生与活跃 AI 项目、Agent Skill 仓库、Hugging Face 热门模型 / Spaces / 每日论文、Hacker News AI 资讯。中文解读，源工程名称保持原样。

线上访问：https://caterpillarm.github.io/ai-frontier-radar/

## 架构（v2，2026-12-11 起）

Vue 3 + Vite 工程化，动画由 Motion（motion-v）驱动，图标用 Lucide（@lucide/vue）。v1 纯 HTML 单文件版保存在备份分支 `backup/v1-static-2026-12-11`。

```
app/index.html          Vite 入口（构建产物同步为根目录 index.html）
src/
  main.js / App.vue / style.css
  components/           Essence（今日精华）/ Toolbar / SignalRow / Rail / DetailDrawer 等
  composables/useSignals.js   数据层：快照先渲染 → 同源 data.json / editorial.json 覆盖
  lib/signals.js        分类、热度评分、中文加工/自动摘要、精华与观察
  lib/format.js         数字/时间格式化
  data/                 内嵌快照 seed.json、中文编辑加工表、标签词典
scripts/fetch-data.mjs  每日抓取 6 源生成 data.json（GitHub Actions 运行）
scripts/sync-dist.mjs   构建产物同步到仓库根目录（index.html + assets/）
docs/                   编辑部规范、设计规范
data.json               Actions 每日抓取的原始信号（勿手工改）
editorial.json          编辑部每日深度加工（勿手工改）
```

部署形态不变：GitHub Pages 从 `main` 根目录部署，所以构建产物落在仓库根（`index.html` + `assets/`），`data.json` / `editorial.json` 同源相对路径读取，取不到或深度加工过期（>72 小时）时静默降级到内嵌快照，首屏不空白。

## 本地开发

```bash
npm install
npm run dev        # 开发服务器（数据文件不在 dev 根目录时显示内嵌快照）
npm run build      # vite build + 同步产物到根目录 index.html / assets/
npm run fetch-data # 手动抓取 6 源生成 data.json（GITHUB_TOKEN 可选）
```

改完源码务必 `npm run build` 并把根目录产物一并提交，Pages 只认根目录。

## 数据流

1. 北京时间每天 08:30，GitHub Actions 运行 `scripts/fetch-data.mjs` 抓 6 个数据源，生成 `data.json` 提交到 main（也可手动触发「每日更新资讯数据」）。
2. 每天约 09:25，编辑部深读一手材料（README / 模型卡 / 论文 / 原文与评论）产出 `editorial.json`：今日精华选序、逐条判断/机制/硬证据/优势/局限/适合谁/上手/观察信号、今日观察。规范见 `docs/editorial-service.md`。
3. 页面打开先渲染内嵌快照，再用同源 `data.json` + `editorial.json` 覆盖；收藏与已读保存在浏览器 localStorage。

## 设计思路与原则

这些是内部约定，不在页面上向访客展示：

- **概念**：「天文台日志 × 市场终端 × 每日特刊」。墨色底 + 信号橙单强调色、发丝线分隔、等宽数字、编号信号列表与页边数据栏。禁用紫蓝渐变、玻璃拟态卡片汤、三列等高卡、emoji 图标。完整规范见 `docs/frontier-dashboard-design.SKILL.md`。
- **动效**：入场 stagger、页签指示线滑动、抽屉进出、热度条与数字滚动，全部由 Motion 驱动；尊重 `prefers-reduced-motion`。
- **移动端**：≤768px 与 ≤480px 两档专门适配——单列、精华纵向堆叠、页签横向滑动、触控目标 ≥44px、详情抽屉底部 sheet、安全区 padding、无横向溢出。
- **数据诚实**：页面标注数据更新时间与条数；快照与每日数据明确区分；营销宣称在深度加工中降格标注「官方宣称，未独立验证」。
- **热度评分可解释**：0–100 分由真实字段按对数刻度合成（星标规模/增速代理/复刻/活跃/新生加成，下载/点赞/趋势分，HN 分/评论等），构成在详情抽屉逐项展示，无黑箱项；增速为「总量÷年龄」的代理指标，非官方数据。
- **精华选序**：优先编辑部 picks，不足 5 条按精选分（热度×60% + 新颖度 + 分类权重 + 编辑加权，含同分类/同主题去重惩罚）补齐。
- **选题侧重点**：偏普通人感兴趣、自己能上手尝试的内容（可试玩的工具/应用/Space/skill、消费级硬件可跑的模型、与日常工作生活相关的应用、有趣有话题性的资讯）；纯论文方法、训练/推理基础设施、基准刷分、数据中心级模型、企业遥测与行业报告降权或跳过。每日精华至少三分之二为普通人可尝试或强相关条目。写作先讲「这是什么、能拿它干什么、怎么试」。
- **中文加工分级**：「深度加工」为编辑部深读一手材料后的判断；「编辑加工」为人工中文解读（定位/优势/适合谁/上手/注意事项）；「自动摘要」为规则生成的中文摘要。英文原文只在详情里折叠保留。

## 功能

- 分类页签：全部信号 / GitHub 项目 / SKILL / 开源模型 / Spaces 与论文 / AI 资讯
- 时间窗（今日 / 本周 / 本月 / 全部，按最近活动时间过滤；「新生」为 7 天内创建）、排序（热度 / 最新 / 星标或下载量）、搜索、只看收藏、密度切换
- 今日精华 Top 5 + 今日观察；详情抽屉含深度加工全文、热度评分构成、可复制的 `git clone` / `hf download` 命令
- 键盘：`/` 搜索、`j`/`k` 移动、`Enter` 详情、`f` 收藏、`Esc` 关闭

## 数据源

- GitHub Search API
- Hugging Face API：models / spaces / daily_papers
- Hacker News Algolia API
