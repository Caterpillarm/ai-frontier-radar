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
      let hay = (it.title + ' ' + it.desc + ' ' + it.ed.pos + ' ' + it.ed.adv.join(' ') + ' ' + it.ed.who
        + ' ' + (it.tags || []).join(' ') + ' ' + (it.language || '') + ' ' + (it.pipeline || '')).toLowerCase();
      const dp = deepOf(it);
      if (dp) hay += ' ' + [dp.verdict, dp.positioning, dp.what, dp.how_it_works, dp.who_should_care].join(' ').toLowerCase();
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
const feedTitle = computed(() => {
  if (favOnly.value) return '我的收藏';
  if (query.value.trim()) return `搜索「${query.value.trim()}」`;
  return tab.value === 'all' ? '今日信号流' : CATS.find(([k]) => k === tab.value)[1];
});

function resetList() { shown.value = 30; focusIdx.value = -1; listKey.value++; }
watch([tab, query, favOnly], resetList);
function openDrawer(id) { drawerId.value = id; markRead(id); }
function closeDrawer() { drawerId.value = null; }
function resetFilters() { tab.value = 'all'; query.value = ''; favOnly.value = false; }
function onKey(e) {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if (e.key === 'Escape') {
    if (drawerId.value) closeDrawer();
    else if (typing) document.activeElement.blur();
    return;
  }
  if (typing) return;
  if (e.key === '/') { e.preventDefault(); document.getElementById('search')?.focus(); return; }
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
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
watch(drawerId, (id) => { document.body.style.overflow = id ? 'hidden' : ''; });

const rise = (delay) => ({
  initial: { opacity: reduce.value ? 1 : 0, y: reduce.value ? 0 : 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: reduce.value ? 0 : 0.55, delay: reduce.value ? 0 : delay, ease: [0.22, 1, 0.36, 1] },
});
</script>
<template>
  <div class="wrap">
    <header class="mast">
      <div class="mast-top">
        <span>AI Frontier · <b>每日晨刊</b></span>
        <span class="srcs">GitHub / Hugging Face / Hacker News</span>
        <span>{{ origin === 'actions' ? '今日数据' : '快照数据' }} · {{ items.length }} 条信号</span>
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
      v-model:tab="tab" v-model:query="query" v-model:fav-only="favOnly"
      :cats="CATS" :counts="counts" :fav-count="favs.size"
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
      <div :key="listKey">
        <SignalRow
          v-for="(it, i) in filtered.slice(0, shown)" :key="it.id"
          :item="it" :rank="i + 1" :index="i" :deep="deepOf(it)"
          :fav="favs.has(it.id)" :read="reads.has(it.id)"
          :focused="focusIdx === i" :essence="essenceIds.has(it.id)"
          @open="openDrawer" @fav="toggleFav"
        />
      </div>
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
