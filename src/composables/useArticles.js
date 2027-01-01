// 数据层：同源 articles.json（editions 按日期归档）。
// 精选文章阅读版：导读 + 关键摘录 + 原文链接，不展示信号流。
import { ref, computed } from 'vue';

const FAV_KEY = 'frontier-articles-favs-v1';
const READ_KEY = 'frontier-articles-read-v1';
function lsGet(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

async function fetchJSON(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

export function useArticles() {
  const editions = ref([]); // [{date, articles:[...]}] 新→旧
  const updatedAt = ref(null);
  const loading = ref(true);
  const loadError = ref('');
  const refreshing = ref(false);
  const favs = ref(new Set(lsGet(FAV_KEY, [])));
  const reads = ref(new Set(lsGet(READ_KEY, [])));

  const allArticles = computed(() =>
    editions.value.flatMap((e) => (e.articles || []).map((a) => ({ ...a, editionDate: e.date }))));
  const latestEdition = computed(() => editions.value[0] || null);
  const latestDate = computed(() => latestEdition.value?.date || '');

  async function load() {
    try {
      const data = await fetchJSON('./articles.json');
      const eds = Array.isArray(data?.editions) ? data.editions : [];
      editions.value = eds
        .filter((e) => e && e.date && Array.isArray(e.articles))
        .sort((a, b) => b.date.localeCompare(a.date));
      updatedAt.value = data?.generated_at ? Date.parse(data.generated_at) : null;
      loadError.value = editions.value.length ? '' : '暂无精选文章';
    } catch {
      if (!editions.value.length) loadError.value = '精选文章加载失败，稍后刷新试试';
    } finally {
      loading.value = false;
    }
  }
  async function refresh() {
    if (refreshing.value) return;
    refreshing.value = true;
    try { await load(); } finally { refreshing.value = false; }
  }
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
    lsSet(READ_KEY, [...s].slice(-600));
  }
  load();
  return {
    editions, allArticles, latestEdition, latestDate, updatedAt,
    loading, loadError, refreshing, favs, reads, toggleFav, markRead, refresh,
  };
}
