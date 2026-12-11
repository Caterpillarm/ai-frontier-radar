<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { motion, useReducedMotion } from 'motion-v';
import { RefreshCw, ChevronDown } from '@lucide/vue';
import Essence from './components/Essence.vue';
import Toolbar from './components/Toolbar.vue';
import SignalRow from './components/SignalRow.vue';
import Rail from './components/Rail.vue';
import DetailDrawer from './components/DetailDrawer.vue';
import { useSignals } from './composables/useSignals.js';
import { CATS, SOURCE_DEFS, isNew } from './lib/signals.js';
import { dateTimeStr } from './lib/format.js';

const {
  items, sources, updatedAt, origin, deep, deepAt, refreshing,
  favs, reads, essence, essenceIds, observations, deepCount, deepOf,
  toggleFav, markRead, refresh,
} = useSignals();
const reduce = useReducedMotion();

const tab = ref('all');
const win = ref(30);
const sort = ref('heat');
const query = ref('');
const favOnly = ref(false);
const compact = ref(false);
const shown = ref(40);
const focusIdx = ref(-1);
const drawerId = ref(null);
const listKey = ref(0);

const counts = computed(() => {
  const c = { all: items.value.length };
  Object.keys(CATS).forEach((k) => { if (k !== 'all') c[k] = items.value.filter((i) => i.cat === k).length; });
  return c;
});
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  const cutoff = win.value ? Date.now() - win.value * 864e5 : 0;
  const list = items.value.filter((it) => {
    if (tab.value !== 'all' && it.cat !== tab.value) return false;
    if (cutoff && new Date(it.activityAt).getTime() < cutoff) return false;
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
  list.sort((a, b) => {
    if (sort.value === 'new') return new Date(b.activityAt) - new Date(a.activityAt);
    if (sort.value === 'scale') return b.scale - a.scale;
    return b.heat - a.heat;
  });
  return list;
});
const drawerItem = computed(() => items.value.find((x) => x.id === drawerId.value) || null);
const issueLine = computed(() => {
  const d = updatedAt.value ? new Date(updatedAt.value) : new Date();
  const wk = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 星期${wk}`;
});
const tickerParts = computed(() => {
  const parts = essence.value.map((p, i) => ({ html: `精华 0${i + 1} <b>${p.title}</b> <b class="up">热度 ${p.heat}</b>` }));
  SOURCE_DEFS.forEach((s) => parts.push({ html: `${s.label} <b>${sources[s.id]?.count ?? 0} 条</b>` }));
  parts.push({ html: `新生信号（7 天内创建）<b class="up">${items.value.filter(isNew).length}</b>` });
  if (deepCount.value) parts.push({ html: `深度加工 <b class="up">${deepCount.value} 条</b>` });
  parts.push({ html: `收藏 <b>${favs.value.size}</b>` });
  return parts;
});
const dataNote = computed(() => {
  const when = updatedAt.value ? new Date(updatedAt.value).toLocaleString('zh-CN') : '—';
  let note = origin.value === 'actions'
    ? `数据更新于 ${when}，共 ${items.value.length} 条。`
    : `快照数据 · 抓取于 ${when}，共 ${items.value.length} 条。`;
  if (deep.value && deepAt.value) note += ` 深度加工更新于 ${new Date(deepAt.value).toLocaleString('zh-CN')}，覆盖 ${deepCount.value} 条。`;
  return note;
});
const listTitle = computed(() =>
  `完整信号 · ${CATS[tab.value].label} · ${win.value === 1 ? '今日' : win.value === 7 ? '本周' : win.value === 30 ? '本月' : '全部时间'}`);

function resetList() { shown.value = 40; focusIdx.value = -1; listKey.value++; }
watch([tab, win, sort, query, favOnly], resetList);
function openDrawer(id) { drawerId.value = id; markRead(id); }
function closeDrawer() { drawerId.value = null; }
function resetFilters() {
  tab.value = 'all'; win.value = 30; query.value = ''; favOnly.value = false;
}
function onWord(w) {
  query.value = w;
  nextTick(() => document.getElementById('toolbar')?.scrollIntoView({ behavior: reduce.value ? 'auto' : 'smooth' }));
}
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
</script>
<template>
  <div class="wrap">
    <header class="mast">
      <div class="mast-top">
        <span>Frontier Observatory · <b>每日特刊</b></span>
        <span>{{ issueLine }}</span>
        <span class="srcs">GitHub / Hugging Face / Hacker News</span>
      </div>
      <motion.h1
        :initial="{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 16 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ duration: reduce ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }"
      >前沿观测日志<span class="dot">.</span><br><span class="en">AI FRONTIER</span></motion.h1>
      <div class="mast-sub">
        <p>GitHub、Hugging Face 与 Hacker News 的每日 AI 信号，中文解读，先看今日精华。</p>
        <div class="updated">
          <div>数据更新于 <span class="t">{{ updatedAt ? dateTimeStr(updatedAt) : '—' }}</span> · 共 {{ items.length }} 条</div>
          <button class="refresh-btn" :disabled="refreshing" aria-label="重新加载每日数据" @click="refresh">
            <RefreshCw :size="13" :class="{ spin: refreshing }" />刷新数据
          </button>
        </div>
      </div>
    </header>

    <div class="ticker" aria-label="数据源状态条">
      <motion.div
        class="ticker-track"
        :animate="reduce ? { x: 0 } : { x: ['0%', '-50%'] }"
        :transition="{ duration: 60, repeat: Infinity, ease: 'linear' }"
      >
        <span v-for="(p, i) in tickerParts" :key="'a' + i" v-html="p.html"></span>
        <span v-for="(p, i) in tickerParts" :key="'b' + i" aria-hidden="true" v-html="p.html"></span>
      </motion.div>
    </div>

    <Essence
      :picks="essence" :items="items" :deep="deep" :deep-of="deepOf" :favs="favs"
      @open="openDrawer" @fav="toggleFav"
    />

    <Toolbar
      v-model:tab="tab" v-model:win="win" v-model:sort="sort" v-model:query="query"
      v-model:fav-only="favOnly" v-model:compact="compact" :counts="counts"
    />

    <div class="main" :class="{ compact }">
      <section aria-label="信号列表">
        <div class="data-note">{{ dataNote }}</div>
        <div class="list-head"><span>{{ listTitle }}</span><span>{{ filtered.length }} 条信号</span></div>
        <div v-if="!filtered.length" class="state">
          <div class="big">这一格暂时没有信号</div>
          <p>{{ favOnly ? '你还没有收藏符合当前条件的信号。'
              : query ? `没有匹配「${query}」的信号，换个关键词试试。`
              : '当前分类与时间窗下没有数据，换个时间窗试试。' }}</p>
          <button class="btn primary" @click="resetFilters">重置全部筛选</button>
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
        <button v-if="filtered.length > shown" class="loadmore" @click="shown += 40">
          展开更多信号（还剩 {{ filtered.length - shown }} 条）<ChevronDown :size="15" />
        </button>
      </section>
      <Rail
        :items="items" :observations="observations" :sources="sources"
        :fav-count="favs.size" :read-count="reads.size" :deep-count="deepCount"
        @word="onWord"
      />
    </div>

    <footer>
      数据源：
      <a href="https://docs.github.com/en/rest/search" target="_blank" rel="noopener">GitHub Search API</a> ·
      <a href="https://huggingface.co/docs/hub/api" target="_blank" rel="noopener">Hugging Face API</a> ·
      <a href="https://hn.algolia.com/api" target="_blank" rel="noopener">Hacker News Algolia API</a><br>
      收藏与已读仅保存在本机浏览器。
    </footer>
  </div>

  <DetailDrawer
    :item="drawerItem" :deep="drawerItem ? deepOf(drawerItem) : null"
    :fav="drawerItem ? favs.has(drawerItem.id) : false"
    :essence="drawerItem ? essenceIds.has(drawerItem.id) : false"
    @close="closeDrawer" @fav="toggleFav"
  />
</template>
