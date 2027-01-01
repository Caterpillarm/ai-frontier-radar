<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { motion, useReducedMotion } from 'motion-v';
import { RefreshCw } from '@lucide/vue';
import Toolbar from './components/Toolbar.vue';
import ArticleRow from './components/ArticleRow.vue';
import ReaderView from './components/ReaderView.vue';
import { useArticles } from './composables/useArticles.js';
import { dateTimeStr } from './lib/format.js';

const {
  editions, allArticles, latestEdition, latestDate, updatedAt,
  loading, loadError, refreshing, favs, reads, toggleFav, markRead, refresh,
} = useArticles();
const reduce = useReducedMotion();

// 精选阅读：今日精选 / 中文 / 英文译读 / 全部归档。搜索与收藏保留。
const CATS = [
  ['today', '今日精选'], ['zh', '中文'], ['en', '英文译读'], ['all', '全部归档'],
];
const tab = ref('today');
const query = ref('');
const favOnly = ref(false);
const readerId = ref(null);
const listKey = ref(0);

const counts = computed(() => ({
  today: latestEdition.value?.articles?.length || 0,
  zh: allArticles.value.filter((a) => a.language !== 'en').length,
  en: allArticles.value.filter((a) => a.language === 'en').length,
  all: allArticles.value.length,
}));
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  let list = allArticles.value;
  if (tab.value === 'today' && !q && !favOnly.value)
    list = (latestEdition.value?.articles || []).map((a) => ({ ...a, editionDate: latestDate.value }));
  else if (tab.value === 'zh') list = list.filter((a) => a.language !== 'en');
  else if (tab.value === 'en') list = list.filter((a) => a.language === 'en');
  if (favOnly.value) list = list.filter((a) => favs.value.has(a.id));
  if (q) {
    list = list.filter((a) => {
      const hay = [a.title, a.title_original, a.author, a.source, a.summary,
        ...(a.key_points || []), ...(a.tags || [])].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }
  return list;
});
const readerArticle = computed(() => allArticles.value.find((a) => a.id === readerId.value) || null);
const issueDate = computed(() => {
  const base = latestDate.value ? new Date(latestDate.value + 'T12:00:00') : new Date();
  const wk = ['日', '一', '二', '三', '四', '五', '六'][base.getDay()];
  return `${base.getMonth() + 1} 月 ${base.getDate()} 日 · 星期${wk}`;
});
const feedTitle = computed(() => {
  if (favOnly.value) return '我的收藏';
  if (query.value.trim()) return `搜索「${query.value.trim()}」`;
  return CATS.find(([k]) => k === tab.value)[1];
});
const staleNote = computed(() => {
  if (!latestDate.value) return '';
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (latestDate.value === todayStr) return '';
  return `日期提示：最新一期是 ${latestDate.value.slice(5)} 的，今天的精选尚未发布，先读这一期。`;
});
watch([tab, query, favOnly], () => { listKey.value++; });

// ---- 覆盖层与系统返回键（与旧版一致）：返回先关最上层覆盖层 ----
const toolbarRef = ref(null);
const overlayStack = [];
let pendingOpen = null;
function stateFor(entry) {
  return { __ov: entry.type, __id: entry.id || null, __depth: overlayStack.length };
}
function pushOverlay(entry) {
  if (overlayStack.at(-1)?.closing) { pendingOpen = entry; return; }
  overlayStack.push(entry);
  history.pushState(stateFor(entry), '', location.href);
}
function applyOpen(entry) {
  if (entry.type === 'reader') { readerId.value = entry.id; markRead(entry.id); }
  else toolbarRef.value?.openFromHistory();
}
function applyClose(entry) {
  if (entry.type === 'reader') readerId.value = null;
  else toolbarRef.value?.closeFromHistory();
}
function manualCloseTop(type) {
  const top = overlayStack.at(-1);
  if (!top || top.type !== type || top.closing) return false;
  top.closing = true;
  applyClose(top);
  history.back();
  return true;
}
function onPopState(e) {
  const depth = e.state?.__depth || 0;
  while (overlayStack.length > depth) {
    const top = overlayStack.pop();
    if (!top.closing) applyClose(top);
  }
  if (overlayStack.length < depth && e.state?.__ov) {
    const entry = { type: e.state.__ov, id: e.state.__id };
    overlayStack.push(entry);
    applyOpen(entry);
  }
  if (pendingOpen && !overlayStack.at(-1)?.closing) {
    const entry = pendingOpen;
    pendingOpen = null;
    overlayStack.push(entry);
    history.pushState(stateFor(entry), '', location.href);
  }
}
function openReader(id) {
  if (readerId.value === id) return;
  const alreadyOpen = !!readerId.value;
  readerId.value = id;
  markRead(id);
  if (!alreadyOpen) pushOverlay({ type: 'reader', id });
}
function closeReader() {
  if (!manualCloseTop('reader')) readerId.value = null;
}
function onSearchOpen() { pushOverlay({ type: 'search' }); }
function onSearchCloseManual() { manualCloseTop('search'); }
function resetFilters() { tab.value = 'today'; query.value = ''; favOnly.value = false; }
function onKey(e) {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if (e.key === 'Escape') {
    if (readerId.value) closeReader();
    else if (toolbarRef.value?.isSearchOpen()) toolbarRef.value.closeSearch();
    else if (typing) document.activeElement.blur();
    return;
  }
  if (typing) return;
  if (e.key === '/') {
    e.preventDefault();
    if (window.matchMedia('(max-width: 768px)').matches) toolbarRef.value?.openSearch();
    else document.getElementById('search')?.focus();
  }
}
onMounted(() => {
  document.addEventListener('keydown', onKey);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  history.replaceState({ ...(history.state || {}), __ov: null, __id: null, __depth: 0 }, '', location.href);
  window.addEventListener('popstate', onPopState);
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('popstate', onPopState);
});
watch(readerId, (id) => { document.body.style.overflow = id ? 'hidden' : ''; });

const rise = (delay) => ({
  initial: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: reduce ? 0 : 0.45, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] },
});
</script>
<template>
  <div class="wrap">
    <header class="mast">
      <div class="mast-top">
        <span>AI Frontier · <b>精选阅读</b></span>
        <span class="srcs">中文创作者 / 中文媒体 / 英文译读</span>
        <span>{{ latestDate ? latestDate.slice(5) + ' 期' : '—' }} · 共 {{ allArticles.length }} 篇</span>
      </div>
      <div class="mast-title">
        <motion.h1 v-bind="rise(0)">前沿观测日志<span class="dot">.</span><span class="en">AI FRONTIER · READING</span></motion.h1>
        <motion.div class="mast-side" v-bind="rise(0.1)">
          <div class="date">{{ issueDate }}</div>
          <div class="meta">
            每日精选 5–8 篇 · 导读与摘录译文由编辑部整理
            <template v-if="updatedAt"><br>更新于 <b>{{ dateTimeStr(updatedAt) }}</b></template>
          </div>
          <button class="refresh-btn" :disabled="refreshing" aria-label="重新加载精选文章" @click="refresh">
            <RefreshCw :size="13" :class="{ spin: refreshing }" />刷新
          </button>
        </motion.div>
      </div>
      <div class="rule-double"></div>
      <div v-if="staleNote" class="mismatch" role="note">{{ staleNote }}</div>
    </header>

    <Toolbar
      ref="toolbarRef"
      v-model:tab="tab" v-model:query="query" v-model:fav-only="favOnly"
      :cats="CATS" :counts="counts" :fav-count="favs.size"
      @search-open="onSearchOpen" @search-close="onSearchCloseManual"
    />

    <section class="feed" aria-label="精选文章">
      <div class="feed-head">
        <h2>{{ feedTitle }}</h2>
        <span class="cnt">{{ filtered.length }} 篇</span>
      </div>
      <div v-if="loading" class="state">
        <div class="big">正在取今天的精选…</div>
      </div>
      <div v-else-if="!filtered.length" class="state">
        <div class="big">{{ loadError || '这一格暂时没有文章' }}</div>
        <p>{{ favOnly ? '你还没有收藏符合当前条件的文章。'
            : query ? `没有匹配「${query}」的文章，换个关键词试试。`
            : '当前分类下没有文章。' }}</p>
        <button class="btn primary" @click="resetFilters">回到今日精选</button>
      </div>
      <motion.div
        v-else
        :key="listKey"
        :initial="{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 6 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }"
      >
        <ArticleRow
          v-for="(a, i) in filtered" :key="a.id"
          :article="a" :rank="i + 1"
          :fav="favs.has(a.id)" :read="reads.has(a.id)"
          :show-date="tab !== 'today'"
          @open="openReader" @fav="toggleFav"
        />
      </motion.div>
    </section>

    <footer>
      每篇注明作者与来源，导读与摘录为编辑部整理，版权归原作者所有，完整内容请读原文
      · 收藏与已读仅保存在本机浏览器
    </footer>
  </div>

  <ReaderView
    :article="readerArticle"
    :fav="readerArticle ? favs.has(readerArticle.id) : false"
    @close="closeReader" @fav="toggleFav"
  />
</template>
