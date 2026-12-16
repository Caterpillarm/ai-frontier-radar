// 每日抓取 6 个数据源，生成同源 data.json 供页面读取（GitHub Actions 运行）。
// 零依赖，Node >= 18。GITHUB_TOKEN 可选（Actions 内自动注入，提高限流额度）。
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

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

/* ---------- 原文简介回填（资讯/模型源数据无 desc 时） ----------
   前端在 Pages 上不能跨域抓原文，故在抓取流水线补：
   资讯抓原文页 meta/og description 或正文首段；模型抓模型卡 README 首段。
   全部带超时、并发限流、失败静默跳过，绝不拖垮主抓取。 */
const PAGE_UA = "Mozilla/5.0 (compatible; ai-frontier-radar/1.0; +https://github.com/Caterpillarm/ai-frontier-radar)";

function decodeEntities(s) {
  return String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&apos;|&#39;/gi, "'")
    .replace(/&rsquo;/gi, "’").replace(/&lsquo;/gi, "‘")
    .replace(/&rdquo;/gi, "”").replace(/&ldquo;/gi, "“")
    .replace(/&mdash;/gi, "—").replace(/&ndash;/gi, "–").replace(/&hellip;/gi, "…");
}
export function cleanText(s, max = 300) {
  let t = decodeEntities(String(s || ""))
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_`#>~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length > max) {
    const cut = t.slice(0, max);
    const at = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("。"), cut.lastIndexOf(" "));
    t = (at > max * 0.55 ? cut.slice(0, at + 1) : cut).trim() + "…";
  }
  return t;
}
async function fetchTextCapped(url, { timeout = 8000, maxBytes = 600_000, accept = "text/html,*/*" } = {}) {
  const r = await fetch(url, {
    headers: { "User-Agent": PAGE_UA, Accept: accept },
    redirect: "follow",
    signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok || !r.body) return "";
  const reader = r.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
    if (total >= maxBytes) { try { await reader.cancel(); } catch {} break; }
  }
  return Buffer.concat(chunks).toString("utf8");
}
async function pool(items, limit, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; await fn(items[idx], idx); }
  }));
}
const BOILER = /^(menu|expand|skip to|toggle|home|sign in|log in|subscribe|cookie|advertisement|share|follow us|©|copyright|all rights reserved)/i;
export function extractPageDesc(html) {
  if (!html) return "";
  const meta = (key) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i");
    const tag = html.match(re)?.[0] || "";
    return tag.match(/content=["']([^"']+)["']/i)?.[1] || "";
  };
  for (const key of ["og:description", "twitter:description", "description"]) {
    const v = cleanText(meta(key));
    if (v.length >= 40) return v;
  }
  // 正文首段：优先 article/main 区域，拼前几段有实质内容的 <p>
  const region = html.match(/<article[\s\S]*?<\/article>/i)?.[0]
    || html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html;
  const paras = [...region.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => cleanText(m[1], 600))
    .filter((t) => t.length >= 40 && !BOILER.test(t) && !/light mode|dark mode|navigation sidebar/i.test(t));
  if (!paras.length) return "";
  let out = paras[0];
  for (let k = 1; k < paras.length && out.length < 220; k++) out += " " + paras[k];
  return cleanText(out);
}
export function extractReadmeDesc(md) {
  if (!md) return "";
  const body = md.replace(/^---[\s\S]*?---/, " ")           // YAML front matter
    .replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<div[\s\S]*?<\/div>/gi, " ")                  // 徽章/居中块
    .replace(/<[^>]+>/g, " ");
  const paras = body.split(/\n\s*\n/)
    .map((p) => cleanText(p.replace(/^#{1,6}\s+.*$/gm, " "), 600))
    .filter((t) => t.length >= 60 && !/^(table of contents|contents|license|acknowledg)/i.test(t)
      && !t.startsWith('- ') && (t.match(/ - /g) || []).length < 3);
  return paras.length ? cleanText(paras[0]) : "";
}
async function fillDescriptions(items, getDesc) {
  await pool(items.filter((it) => !it.description), 4, async (it) => {
    try { it.description = cleanText(await getDesc(it)) || ""; } catch { it.description = ""; }
  });
  return items;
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
    const items = d.map((m) => ({
      id: `model:${m.id}`,
      source: "model",
      title: m.id,
      url: `https://huggingface.co/${m.id}`,
      description: m.cardData?.description || "",
      created_at: m.createdAt || "",
      updated_at: m.lastModified || "",
      pipeline_tag: m.pipeline_tag || "",
      topics: m.tags || [],
      metrics: { downloads: m.downloads || 0, likes: m.likes || 0 },
    }));
    // 模型卡简介：抓 README 首段（失败静默，如 gated 模型）
    return fillDescriptions(items, async (it) =>
      extractReadmeDesc(await fetchTextCapped(
        `https://huggingface.co/${it.title}/raw/main/README.md`, { accept: "text/plain,*/*" })));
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
    const items = [...a.hits, ...b.hits]
      .filter((h) => (h.url || h.story_text) && !seen.has(h.objectID) && seen.add(h.objectID))
      .slice(0, 20)
      .map((h) => ({
        id: `news:${h.objectID}`,
        source: "news",
        title: h.title,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        // HN 自帖直接用 story text；外链帖下方抓原文页回填
        description: h.story_text ? cleanText(h.story_text) : "",
        created_at: h.created_at,
        updated_at: h.created_at,
        topics: [],
        metrics: { points: h.points || 0, comments: h.num_comments || 0 },
      }));
    return fillDescriptions(items, async (it) =>
      extractPageDesc(await fetchTextCapped(it.url)));
  },
};

// 本地调试：node scripts/fetch-data.mjs --only=news,model --out=/tmp/data-test.json
async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",").filter(Boolean);
  const outArg = process.argv.find((a) => a.startsWith("--out="))?.slice(6);
  const sources = {};
  for (const [name, fn] of Object.entries(fetchers)) {
    if (onlyArg && !onlyArg.includes(name)) continue;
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
    outArg || new URL("../data.json", import.meta.url),
    JSON.stringify({ generated_at: now.toISOString(), sources }, null, 1)
  );
  console.log((outArg || "data.json") + " written,", okCount, "sources ok");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
