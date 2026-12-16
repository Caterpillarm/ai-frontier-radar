<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { motion, useReducedMotion } from 'motion-v';
import { RefreshCw, ChevronDown } from '@lucide/vue';
import Essence from './components/Essence.vue';
import Toolbar from './components/Toolbar.vue';
import SignalRow from './components/SignalRow.vue';
import DetailDrawer from './components/DetailDrawer.vue';
import { useSignals } from './composables/useSignals.js';
import { dateTimeStr } from './lib/format.js';

const {
  items, updatedAt, origin, deep, deepAt, refreshing,
  favs, reads, essence, essenceIds, observations, deepCount, deepOf,
  toggleFav, markRead, refresh,
} = useSignals();
const reduce = useReducedMotion();

// v3 极简筛选：只有分类 + 搜索 + 只看收藏。默认即编辑精选序成品流。
const CATS = [
  ['all', '全部'], ['gh', '项目'], ['skill', 'SKILL'],
  ['model', '模型'], ['space', '演示与论文'], ['news', '资讯'],
];
const tab = ref('all');
const query = ref('');
const favOnly = ref(false);
const shown = ref(30);
const focusIdx = ref(-1);
const drawerId = ref(null);
const listKey = ref(0);

const counts = computed(() => {
  const c = { all: items.value.length };
  CATS.forEach(([k]) => { if (k !== 'all') c[k] = items.value.filter((i) => i.cat === k).length; });
  return c;
});
// 编辑精选序：精华按 picks 序在前，其余按热度（深度加工条目小幅加权）
const curated = computed(() => {
  const essOrder = new Map(essence.value.map((p, i) => [p.id, i]));
  return items.value.slice().sort((a, b) => {
    const ea = essOrder.has(a.id) ? essOrder.get(a.id) : 99;
    const eb = essOrder.has(b.id) ? essOrder.get(b.id) : 99;
    if (ea !== eb) return ea - eb;
    const sa = a.heat + (deepOf(a) ? 6 : 0);
    const sb = b.heat + (deepOf(b) ? 6 : 0);
    return sb - sa;
  });
});
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return curated.value.filter((it) => {
    if (tab.value !== 'all' && it.cat !== tab.value) return false;
    if (favOnly.value && !favs.value.has(it.id)) return false;
    if (q) {
      let hay = (it.title + ' ' + it.desc + ' ' + it.ed.what + ' ' + it.ed.essence.join(' ') + ' ' + it.ed.whyHot
        + ' ' + (it.tags || []).join(' ') + ' ' + (it.language || '') + ' ' + (it.pipeline || '')).toLowerCase();
      const dp = deepOf(it);
      if (dp) hay += ' ' + [dp.verdict, dp.positioning, dp.what, dp.why_hot, (dp.essence || []).join(' '), dp.how_it_works].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});
const drawerItem = computed(() => items.value.find((x) => x.id === drawerId.value) || null);
const issueDate = computed(() => {
  const d = updatedAt.value ? new Date(updatedAt.value) : new Date();
  const wk = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · 星期${wk}`;
});
// 数据与精华日期错位提示（Actions 定时延迟时实际发生过多次）
const dayStr = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const dataDay = computed(() => (updatedAt.value ? dayStr(updatedAt.value) : ''));
const deepDay = computed(() => deep.value?.date || (deepAt.value ? dayStr(deepAt.value) : ''));
const missingPicks = computed(() => {
  if (!deep.value?.picks?.length) return 0;
  const ids = new Set(items.value.flatMap((i) => [i.id, i.id.replace('github:','gh:').replace('spaces:','space:')]));
  return deep.value.picks.filter((id) => !ids.has(id) && !ids.has(id.replace('github:','gh:').replace('spaces:','space:'))).length;
});
const mismatch = computed(() => {
  if (!dataDay.value) return '';
  const today = dayStr(Date.now());
  const stale = Date.now() - updatedAt.value > 36 * 3600 * 1000;
  if (deepDay.value && deepDay.value !== dataDay.value)
    return `日期提示：今日精华是 ${deepDay.value.slice(5)} 的，信号流数据是 ${dataDay.value.slice(5)} 的（定时抓取延迟落地中）`
      + (missingPicks.value ? `，有 ${missingPicks.value} 条精华要等新数据落地后才在列表显示` : '') + '。';
  if (stale) return `日期提示：信号流数据更新于 ${dataDay.value.slice(5)}，已超过一天半，定时抓取可能延迟。`;
  if (dataDay.value !== today) return `日期提示：信号流是 ${dataDay.value.slice(5)} 的数据，今天的抓取尚未落地。`;
  return '';
});
// 同名跨分类标注（如同一模型既有模型条目又有 Space 演示）
const dupMap = computed(() => {
  const byName = {};
  items.value.forEach((i) => {
    const name = i.title.toLowerCase().split('/').pop().replace(/[^a-z0-9]/g, '');
    if (name.length < 5) return;
    (byName[name] = byName[name] || []).push(i);
  });
  const out = {};
  Object.values(byName).forEach((group) => {
    if (group.length < 2) return;
    group.forEach((i) => {
      const others = group.filter((x) => x.id !== i.id && x.cat !== i.cat)
        .map((x) => CATS.find(([k]) => k === x.cat)?.[1]).filter(Boolean);
      if (others.length) out[i.id] = '另见' + [...new Set(others)].join('/');
    });
  });
  return out;
});
const feedTitle = computed(() => {
  if (favOnly.value) return '我的收藏';
  if (query.value.trim()) return `搜索「${query.value.trim()}」`;
  return tab.value === 'all' ? '今日信号流' : CATS.find(([k]) => k === tab.value)[1];
});

function resetList() { shown.value = 30; focusIdx.value = -1; listKey.value++; }
watch([tab, query, favOnly], resetList);

// ---- 覆盖层与系统返回键 ----
// 原则：覆盖层打开时返回键关最上层覆盖层，全部关完后返回键才离开页面。
// 打开覆盖层 pushState 一个标记；手动关闭（X/遮罩/Esc/失焦）走 history.back()
// 同步栈并标记 closing，popstate 据此区分「手动关闭的回跳」与「用户按返回」；
// 前进键回到标记状态则重开对应覆盖层。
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
  if (entry.type === 'drawer') { drawerId.value = entry.id; markRead(entry.id); }
  else toolbarRef.value?.openFromHistory();
}
function applyClose(entry) {
  if (entry.type === 'drawer') drawerId.value = null;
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
    if (!top.closing) applyClose(top); // 用户按返回：关最上层
  }
  if (overlayStack.length < depth && e.state?.__ov) {
    const entry = { type: e.state.__ov, id: e.state.__id };
    overlayStack.push(entry);
    applyOpen(entry); // 前进键：重开
  }
  if (pendingOpen && !overlayStack.at(-1)?.closing) {
    const entry = pendingOpen;
    pendingOpen = null;
    overlayStack.push(entry);
    history.pushState(stateFor(entry), '', location.href);
  }
}
function openDrawer(id) {
  if (drawerId.value === id) return;
  const alreadyOpen = !!drawerId.value;
  drawerId.value = id;
  markRead(id);
  if (!alreadyOpen) pushOverlay({ type: 'drawer', id });
}
function closeDrawer() {
  if (!manualCloseTop('drawer')) drawerId.value = null;
}
function onSearchOpen() { pushOverlay({ type: 'search' }); }
function onSearchCloseManual() { manualCloseTop('search'); }
function resetFilters() { tab.value = 'all'; query.value = ''; favOnly.value = false; }
function onKey(e) {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if (e.key === 'Escape') {
    if (drawerId.value) closeDrawer();
    else if (toolbarRef.value?.isSearchOpen()) toolbarRef.value.closeSearch();
    else if (typing) document.activeElement.blur();
    return;
  }
  if (typing) return;
  if (e.key === '/') {
    e.preventDefault();
    if (window.matchMedia('(max-width: 768px)').matches) toolbarRef.value?.openSearch();
    else document.getElementById('search')?.focus();
    return;
  }
  const list = filtered.value;
  if (e.key === 'j' || e.key === 'k') {
    e.preventDefault();
    focusIdx.value = e.key === 'j'
      ? Math.min(list.length - 1, focusIdx.value + 1)
      : Math.max(0, focusIdx.value - 1);
    if (focusIdx.value >= shown.value) shown.value = focusIdx.value + 20;
    nextTick(() => document.querySelector(`[data-idx="${focusIdx.value}"]`)
      ?.scrollIntoView({ block: 'center', behavior: reduce.value ? 'auto' : 'smooth' }));
  } else if (e.key === 'Enter' && focusIdx.value >= 0 && list[focusIdx.value]) {
    openDrawer(list[focusIdx.value].id);
  } else if (e.key === 'f' && focusIdx.value >= 0 && list[focusIdx.value]) {
    toggleFav(list[focusIdx.value].id);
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
watch(drawerId, (id) => { document.body.style.overflow = id ? 'hidden' : ''; });

const rise = (delay) => ({
  initial: { opacity: reduce.value ? 1 : 0, y: reduce.value ? 0 : 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: reduce.value ? 0 : 0.45, delay: reduce.value ? 0 : delay, ease: [0.22, 1, 0.36, 1] },
});
</script>
<template>
  <div class="wrap">
    <header class="mast">
      <div class="mast-top">
        <span>AI Frontier · <b>每日晨刊</b></span>
        <span class="srcs">GitHub / Hugging Face / Hacker News</span>
        <span>{{ origin === 'actions' ? (dataDay === dayStr(Date.now()) ? '今日数据' : dataDay.slice(5) + ' 数据') : '快照数据' }} · {{ items.length }} 条信号</span>
      </div>
      <div class="mast-title">
        <motion.h1 v-bind="rise(0)">前沿观测日志<span class="dot">.</span><span class="en">AI FRONTIER</span></motion.h1>
        <motion.div class="mast-side" v-bind="rise(0.1)">
          <div class="date">{{ issueDate }}</div>
          <div class="meta">
            数据更新于 <b>{{ updatedAt ? dateTimeStr(updatedAt) : '—' }}</b><template v-if="deepAt"> · 深度加工 <b>{{ deepCount }} 条</b></template>
          </div>
          <button class="refresh-btn" :disabled="refreshing" aria-label="重新加载每日数据" @click="refresh">
            <RefreshCw :size="13" :class="{ spin: refreshing }" />刷新
          </button>
        </motion.div>
      </div>
      <div class="rule-double"></div>
      <div v-if="mismatch" class="mismatch" role="note">{{ mismatch }}</div>
    </header>

    <Essence
      :picks="essence" :items="items" :deep="deep" :deep-of="deepOf" :favs="favs"
      @open="openDrawer" @fav="toggleFav"
    />

    <section v-if="observations.length" class="obs-strip" aria-label="今日观察">
      <div class="sec-head">
        <span class="no">02</span><h2>今日观察</h2><span class="tail"></span>
        <span class="note">编辑部</span>
      </div>
      <div class="obs-grid">
        <motion.article
          v-for="(o, i) in observations" :key="i" class="obs"
          :initial="{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 18 }"
          :while-in-view="{ opacity: 1, y: 0 }"
          :in-view-options="{ once: true, margin: '-40px' }"
          :transition="{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : i * 0.1, ease: [0.22, 1, 0.36, 1] }"
        >
          <div class="idx">观察 0{{ i + 1 }}</div>
          <h4>{{ o.t }}</h4>
          <p>{{ o.p }}</p>
          <div v-if="o.basis" class="basis">{{ o.basis }}</div>
        </motion.article>
      </div>
    </section>

    <Toolbar
      ref="toolbarRef"
      v-model:tab="tab" v-model:query="query" v-model:fav-only="favOnly"
      :cats="CATS" :counts="counts" :fav-count="favs.size"
      @search-open="onSearchOpen" @search-close="onSearchCloseManual"
    />

    <section class="feed" aria-label="信号流">
      <div class="feed-head">
        <h2>{{ feedTitle }}</h2>
        <span class="cnt">{{ filtered.length }} 条</span>
      </div>
      <div v-if="!filtered.length" class="state">
        <div class="big">这一格暂时没有信号</div>
        <p>{{ favOnly ? '你还没有收藏符合当前条件的信号。'
            : query ? `没有匹配「${query}」的信号，换个关键词试试。`
            : '当前分类下没有数据。' }}</p>
        <button class="btn primary" @click="resetFilters">回到全部信号</button>
      </div>
      <motion.div
        :key="listKey"
        :initial="{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 6 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }"
      >
        <SignalRow
          v-for="(it, i) in filtered.slice(0, shown)" :key="it.id"
          :item="it" :rank="i + 1" :index="i" :deep="deepOf(it)"
          :fav="favs.has(it.id)" :read="reads.has(it.id)" :dup="dupMap[it.id] || ''"
          :focused="focusIdx === i" :essence="essenceIds.has(it.id)"
          @open="openDrawer" @fav="toggleFav"
        />
      </motion.div>
      <button v-if="filtered.length > shown" class="loadmore" @click="shown += 30">
        继续往下看（还剩 {{ filtered.length - shown }} 条）<ChevronDown :size="15" />
      </button>
    </section>

    <footer>
      数据源：
      <a href="https://docs.github.com/en/rest/search" target="_blank" rel="noopener">GitHub</a> ·
      <a href="https://huggingface.co/docs/hub/api" target="_blank" rel="noopener">Hugging Face</a> ·
      <a href="https://hn.algolia.com/api" target="_blank" rel="noopener">Hacker News</a>
      · 收藏与已读仅保存在本机浏览器
    </footer>
  </div>

  <DetailDrawer
    :item="drawerItem" :deep="drawerItem ? deepOf(drawerItem) : null"
    :fav="drawerItem ? favs.has(drawerItem.id) : false"
    :essence="drawerItem ? essenceIds.has(drawerItem.id) : false"
    @close="closeDrawer" @fav="toggleFav"
  />
</template>
