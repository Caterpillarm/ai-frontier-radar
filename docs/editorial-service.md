# 深度加工服务（编辑部）规范

目标：不是翻译简介，而是替读者读完一手材料后给出可决策的判断。

## 每日流水线（北京时间）
1. 08:30 GitHub Actions 抓取 6 源 → `data.json`（原始信号）。
2. 09:10 Muse 编辑部任务：读取 `data.json`，跨分类选出精华候选（Top 12，深挖其中 8–12 条）。
3. 逐条深读一手材料：GitHub 仓库 README / Releases / 近期提交与 Issue 活跃度；HF 模型卡 / Space 说明；论文摘要与方法要点；HN 原文与高赞评论。只用读到的证据，读不到的明确标注。
4. 产出 `editorial.json` 推送到仓库，页面同源合并展示；今日精华顺序以编辑部 picks 为准。

## editorial.json 格式
```json
{
  "generated_at": "ISO8601",
  "date": "YYYY-MM-DD",
  "picks": ["<item id>", "..."],
  "observations": [{"title": "今日观察", "body": "…", "evidence": "依据数字/条目"}],
  "items": {
    "<item id>": {
      "verdict": "一句话判断（值不值得关注、为什么）",
      "positioning": "一句话定位",
      "what": "它到底做什么（2-4 句，说清输入/输出/使用者）",
      "how_it_works": "核心机制/技术路线（与同类有何不同）",
      "evidence": ["硬证据：基准、用户量、增速、背书，注明来源"],
      "advantages": ["相对同类替代方案的真实优势"],
      "limitations": ["局限、风险、成熟度、license/成本/硬件门槛"],
      "who_should_care": "适合谁、不适合谁",
      "try_it": "上手路径与成本（命令/链接/预计时间）",
      "watch_signals": ["后续观察信号：什么变化说明它成了/凉了"],
      "confidence": "high|medium|low",
      "sources": [{"label": "README", "url": "…"}]
    }
  }
}
```

## 质量红线
- 每条判断必须有证据支撑；营销话术要降格转述并标注「官方宣称，未独立验证」。
- 优势必须写对照物（比 X 好在哪），不写「强大、领先、高效」类空词。
- 局限与风险必填，写不出说明没读够，回去再读。
- 数字注明口径与时间；星标/下载增速异常要提示刷量可能。
- 中文写作，源名/专有名词保留原文；不确定就降 confidence，不编造。
