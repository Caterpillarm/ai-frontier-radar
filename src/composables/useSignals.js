// 数据层：内嵌快照先渲染 → 同源 data.json / editorial.json 覆盖。
// 取不到或过期时静默保留现有数据，首屏永不空白。
import { ref, computed, reactive } from 'vue';
import SEED from '../data/seed.json';
import { scoreItem, SOURCE_DEFS, pickEssence, buildObservations, idVariants } from '../lib/signals.js';

const FAV_KEY = 'frontier-observatory-favs-v1';
const READ_KEY = 'frontier-observatory-read-v1';
function lsGet(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

const DATA_SOURCE_MAP = {
  github: ['gh', 'gh'], gh: ['gh', 'gh'], skill: ['skill', 'skill'],
  model: ['model', 'model'], spaces: ['space', 'space'], space: ['space', 'space'],
  papers: ['space', 'paper'], paper: ['space', 'paper'], news: ['news', 'news'],
};

function dataItem(raw, cat, sub, urlToId) {
  const m = raw.metrics || {};
  let id = raw.id && String(raw.id).includes(':') ? String(raw.id) : sub + ':' + (raw.id || raw.title);
  if (urlToId[raw.url]) id = urlToId[raw.url];
  let domain = raw.domain || '';
  if (!domain && cat === 'news') { try { domain = new URL(raw.url).hostname.replace(/^www\./, ''); } catch { /* ignore */ } }
  let cmd = raw.cmd || raw.command || '';
  if (!cmd) {
    if (cat === 'gh' || cat === 'skill') cmd = 'git clone ' + raw.url + '.git';
    else if (cat === 'model') cmd = 'hf download ' + raw.title;
    else if (sub === 'space') cmd = 'git clone ' + raw.url;
    else cmd = raw.url;
  }
  return scoreItem({
    id, cat, sub, title: raw.title,
    desc: raw.description || raw.desc || '（未填写简介）', url: raw.url,
    hnUrl: raw.hn_url || raw.hnUrl || '',
    createdAt: raw.created_at || raw.createdAt,
    activityAt: raw.updated_at || raw.updatedAt || raw.created_at,
    stars: m.stars || 0, forks: m.forks || 0, downloads: m.downloads || 0, likes: m.likes || 0,
    points: m.points || 0, comments: m.comments || 0,
    trending: m.trending || raw.trending_score || 0, authors: raw.authors || 0,
    language: raw.language || '', pipeline: raw.pipeline_tag || raw.pipeline || '',
    tags: (raw.topics || raw.tags || []).slice(0, 6), owner: raw.owner || '', domain, cmd,
  });
}

async function fetchJSON(url, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

export function useSignals() {
  const items = ref([]);
  const sources = reactive({});
  const updatedAt = ref(null);
  const origin = ref('snapshot'); // snapshot | actions
  const deep = ref(null);
  const deepAt = ref(null);
  const refreshing = ref(false);
  const favs = ref(new Set(lsGet(FAV_KEY, [])));
  const reads = ref(new Set(lsGet(READ_KEY, [])));

  SOURCE_DEFS.forEach((s) => { sources[s.id] = { count: 0, path: '' }; });

  function loadSeed() {
    items.value = SEED.items.map((it) => scoreItem(JSON.parse(JSON.stringify(it))));
    updatedAt.value = new Date(SEED.fetchedAt).getTime();
    origin.value = 'snapshot';
    SOURCE_DEFS.forEach((s) => {
      sources[s.id] = { count: items.value.filter((it) => it.sub === s.id).length, path: '快照' };
    });
  }

  async function loadDailyData() {
    try {
      const data = await fetchJSON('data.json');
      if (!data || !data.sources) return false;
      const genAt = new Date(data.generated_at).getTime();
      if (isNaN(genAt)) return false;
      if (updatedAt.value && genAt <= updatedAt.value && origin.value === 'actions') return false;
      const urlToId = {};
      SEED.items.forEach((it) => { if (it.url) urlToId[it.url] = it.id; });
      items.value.forEach((it) => { if (it.url && !urlToId[it.url]) urlToId[it.url] = it.id; });
      let applied = 0;
      let next = items.value;
      Object.keys(data.sources).forEach((key) => {
        const map = DATA_SOURCE_MAP[key];
        if (!map) return;
        const rawItems = (data.sources[key] || {}).items || [];
        if (!rawItems.length) return;
        const mapped = rawItems.filter((r) => r && r.title && r.url).map((r) => dataItem(r, map[0], map[1], urlToId));
        if (!mapped.length) return;
        next = next.filter((it) => it.sub !== map[1]).concat(mapped);
        sources[map[1]] = { count: mapped.length, path: '每日抓取' };
        applied++;
      });
      if (!applied) return false;
      items.value = next;
      updatedAt.value = genAt;
      origin.value = 'actions';
      return true;
    } catch { return false; }
  }

  async function loadEditorial() {
    try {
      const data = await fetchJSON('editorial.json');
      if (!data || typeof data !== 'object') return false;
      const genAt = new Date(data.generated_at).getTime();
      if (isNaN(genAt) || Date.now() - genAt > 72 * 3600 * 1000) return false;
      const edItems = data.items && typeof data.items === 'object' ? data.items : {};
      const picks = Array.isArray(data.picks) ? data.picks.filter((x) => typeof x === 'string') : [];
      const obs = Array.isArray(data.observations) ? data.observations.filter((o) => o && (o.title || o.body)) : [];
      if (!Object.keys(edItems).length && !picks.length && !obs.length) return false;
      deep.value = { generated_at: data.generated_at, date: data.date || '', picks, observations: obs, items: edItems };
      deepAt.value = genAt;
      return true;
    } catch { return false; }
  }

  async function refresh() {
    refreshing.value = true;
    try { await Promise.all([loadDailyData(), loadEditorial()]); }
    finally { refreshing.value = false; }
  }

  const essence = computed(() => pickEssence(items.value, deep.value));
  const essenceIds = computed(() => new Set(essence.value.map((p) => p.id)));
  const observations = computed(() => buildObservations(items.value, deep.value));
  const deepOf = (it) => {
    if (!deep.value) return null;
    for (const v of idVariants(it.id)) if (deep.value.items[v]) return deep.value.items[v];
    return null;
  };
  const deepCount = computed(() => items.value.filter((it) => deepOf(it)).length);

  function toggleFav(id) {
    const s = new Set(favs.value);
    if (s.has(id)) s.delete(id); else s.add(id);
    favs.value = s;
    lsSet(FAV_KEY, [...s]);
  }
  function markRead(id) {
    if (reads.value.has(id)) return;
    const s = new Set(reads.value);
    s.add(id);
    reads.value = s;
    lsSet(READ_KEY, [...s]);
  }

  loadSeed();
  refresh();

  return {
    items, sources, updatedAt, origin, deep, deepAt, refreshing,
    favs, reads, essence, essenceIds, observations, deepCount, deepOf,
    toggleFav, markRead, refresh,
  };
}
