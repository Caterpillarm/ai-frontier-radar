// 每日抓取 6 个数据源，生成同源 data.json 供页面读取（GitHub Actions 运行）。
// 零依赖，Node >= 18。GITHUB_TOKEN 可选（Actions 内自动注入，提高限流额度）。
import { writeFileSync } from "node:fs";

const now = new Date();
const isoDaysAgo = (d) => new Date(now - d * 864e5).toISOString().slice(0, 10);
const ghHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "ai-frontier-radar",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function getJSON(url, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

const ghItem = (source) => (r) => ({
  id: `${source}:${r.full_name}`,
  source,
  title: r.full_name,
  url: r.html_url,
  description: r.description || "",
  created_at: r.created_at,
  updated_at: r.pushed_at || r.updated_at,
  language: r.language || "",
  topics: r.topics || [],
  metrics: { stars: r.stargazers_count, forks: r.forks_count },
});

async function githubSearch(q, perPage = 20) {
  const u = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${perPage}`;
  const d = await getJSON(u, ghHeaders);
  return d.items || [];
}

const fetchers = {
  async github() {
    const [fresh, active] = await Promise.all([
      githubSearch(`topic:llm created:>${isoDaysAgo(30)}`),
      githubSearch(`topic:agent pushed:>${isoDaysAgo(7)} stars:>500`),
    ]);
    const seen = new Set();
    return [...fresh, ...active]
      .filter((r) => !seen.has(r.full_name) && seen.add(r.full_name))
      .slice(0, 24)
      .map(ghItem("github"));
  },
  async skill() {
    const [a, b] = await Promise.all([
      githubSearch(`"agent skills" in:name,description stars:>50`),
      githubSearch(`"claude skills" in:name,description stars:>50`),
    ]);
    const seen = new Set();
    return [...a, ...b]
      .filter((r) => !seen.has(r.full_name) && seen.add(r.full_name))
      .slice(0, 20)
      .map(ghItem("skill"));
  },
  async model() {
    const d = await getJSON(
      "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=24&full=false"
    );
    return d.map((m) => ({
      id: `model:${m.id}`,
      source: "model",
      title: m.id,
      url: `https://huggingface.co/${m.id}`,
      description: "",
      created_at: m.createdAt || "",
      updated_at: m.lastModified || "",
      pipeline_tag: m.pipeline_tag || "",
      topics: m.tags || [],
      metrics: { downloads: m.downloads || 0, likes: m.likes || 0 },
    }));
  },
  async spaces() {
    const d = await getJSON(
      "https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=16&full=false"
    );
    return d.map((s) => ({
      id: `spaces:${s.id}`,
      source: "spaces",
      title: s.id,
      url: `https://huggingface.co/spaces/${s.id}`,
      description: s.cardData?.short_description || "",
      created_at: s.createdAt || "",
      updated_at: s.lastModified || "",
      topics: s.tags || [],
      metrics: { likes: s.likes || 0 },
    }));
  },
  async papers() {
    const d = await getJSON("https://huggingface.co/api/daily_papers?limit=16");
    return d.map((p) => ({
      id: `papers:${p.paper.id}`,
      source: "papers",
      title: p.paper.title,
      url: `https://huggingface.co/papers/${p.paper.id}`,
      description: p.paper.summary || "",
      created_at: p.publishedAt || p.paper.publishedAt || "",
      updated_at: p.publishedAt || "",
      topics: [],
      metrics: { likes: p.paper.upvotes || 0, comments: p.numComments || 0 },
    }));
  },
  async news() {
    const since = Math.floor((now - 3 * 864e5) / 1000);
    const q = (term) =>
      getJSON(
        `https://hn.algolia.com/api/v1/search?query=${term}&tags=story&numericFilters=created_at_i>${since},points>30&hitsPerPage=20`
      );
    const [a, b] = await Promise.all([q("AI"), q("LLM")]);
    const seen = new Set();
    return [...a.hits, ...b.hits]
      .filter((h) => h.url && !seen.has(h.objectID) && seen.add(h.objectID))
      .slice(0, 20)
      .map((h) => ({
        id: `news:${h.objectID}`,
        source: "news",
        title: h.title,
        url: h.url,
        description: "",
        created_at: h.created_at,
        updated_at: h.created_at,
        topics: [],
        metrics: { points: h.points || 0, comments: h.num_comments || 0 },
      }));
  },
};

const sources = {};
for (const [name, fn] of Object.entries(fetchers)) {
  try {
    const items = await fn();
    sources[name] = { status: "ok", items };
    console.log(name, items.length);
  } catch (e) {
    sources[name] = { status: "error", error: String(e.message || e), items: [] };
    console.error(name, "FAILED", e.message);
  }
}

const okCount = Object.values(sources).filter((s) => s.status === "ok" && s.items.length).length;
if (okCount === 0) {
  console.error("All sources failed; keeping previous data.json");
  process.exit(1);
}

writeFileSync(
  new URL("../data.json", import.meta.url),
  JSON.stringify({ generated_at: now.toISOString(), sources }, null, 1)
);
console.log("data.json written,", okCount, "sources ok");
