<script setup>
import { computed, ref } from 'vue';
import { motion, AnimatePresence, useReducedMotion } from 'motion-v';
import { X, Star, ExternalLink, Copy, Check } from '@lucide/vue';
import EdBadge from './EdBadge.vue';
import { catLabel, isNew, whyHotText, maturityNotes, TOPIC_ZH, PIPE_ZH } from '../lib/signals.js';
import { fmt, fmtFull, ago, dateStr } from '../lib/format.js';

const props = defineProps({
  item: { type: Object, default: null },
  deep: { type: Object, default: null },
  fav: Boolean, essence: Boolean,
});
const emit = defineEmits(['close', 'fav']);
const reduce = useReducedMotion();
const copied = ref(false);
const it = computed(() => props.item);
const notes = computed(() => (it.value ? [...(it.value.ed.note ? [it.value.ed.note] : []), ...maturityNotes(it.value)] : []));
const cmdLabel = computed(() => (it.value?.cat === 'news' ? '原文链接' : it.value?.sub === 'paper' ? 'arXiv 链接' : '一键获取命令'));
const confMap = { high: '高', medium: '中', low: '低' };
const srcs = computed(() => (props.deep?.sources || []).filter((x) => x && /^https?:\/\//.test(x.url || '')));
// 新结构：是什么 / 为什么现在火 / 精华提炼。旧 editorial 无新字段时用 verdict+advantages 映射，不空白；
// 旧字段 who_should_care/try_it 不再渲染。
const deepWhy = computed(() => props.deep?.why_hot || (it.value ? whyHotText(it.value) : ''));
const deepEssence = computed(() => {
  const d = props.deep; if (!d) return [];
  if (Array.isArray(d.essence) && d.essence.length) return d.essence.slice(0, 4);
  return [...(d.advantages || [])].slice(0, 4);
});
const nums = computed(() => {
  const x = it.value;
  if (!x) return [];
  if (x.cat === 'gh' || x.cat === 'skill')
    return [['星标', fmtFull(x.stars)], ['复刻（Fork）', fmtFull(x.forks)], ['语言', x.language || '—'], ['作者', x.owner || '—'], ['创建', dateStr(x.createdAt)], ['最近推送', ago(x.activityAt)]];
  if (x.cat === 'model')
    return [['下载（30天）', fmtFull(x.downloads)], ['点赞', fmtFull(x.likes)], ['趋势分', fmt(Math.round(x.trending || 0))], ['任务', PIPE_ZH[x.pipeline] || x.pipeline || '—'], ['创建', dateStr(x.createdAt)], ['更新', ago(x.activityAt)]];
  if (x.sub === 'space')
    return [['点赞', fmtFull(x.likes)], ['趋势分', fmt(Math.round(x.trending || 0))], ['创建', dateStr(x.createdAt)], ['更新', ago(x.activityAt)]];
  if (x.sub === 'paper')
    return [['点赞', fmtFull(x.likes)], ...(x.authors ? [['作者数', fmtFull(x.authors)]] : []), ['发表', dateStr(x.createdAt)], ['入选每日', ago(x.activityAt)]];
  return [['HN 分', fmtFull(x.points)], ['评论', fmtFull(x.comments)], ['来源', x.domain || '—'], ['发布', ago(x.activityAt)]];
});
async function copyCmd() {
  try { await navigator.clipboard.writeText(it.value.cmd); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = it.value.cmd; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
  copied.value = true;
  setTimeout(() => { copied.value = false; }, 1600);
}
const isMobile = () => window.matchMedia('(max-width: 768px)').matches;
</script>
<template>
  <AnimatePresence>
    <motion.div
      v-if="item" key="scrim" class="scrim"
      :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0 }"
      :transition="{ duration: reduce ? 0 : 0.18, ease: 'easeOut' }"
      @click="emit('close')"
    />
    <motion.aside
      v-if="item" key="drawer" class="drawer" role="dialog" aria-modal="true" aria-label="信号详情"
      :initial="reduce ? { opacity: 0 } : (isMobile() ? { y: '100%' } : { x: '100%' })"
      :animate="reduce ? { opacity: 1 } : { x: 0, y: 0 }"
      :exit="reduce
        ? { opacity: 0, transition: { duration: 0 } }
        : { ...(isMobile() ? { y: '100%' } : { x: '100%' }),
            transition: { type: 'spring', stiffness: 460, damping: 42, mass: 0.9 } }"
      :transition="{ type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }"
    >
      <button class="drawer-close" aria-label="关闭详情" @click="emit('close')"><X :size="18" /></button>
      <div class="row-meta">
        <span class="cat-tick" :class="item.cat"></span><span>{{ catLabel(item) }}</span>
        <span v-if="essence" class="badge-ess">今日精华</span>
        <span v-if="isNew(item)" class="badge-new">新生</span>
        <EdBadge :item="item" :deep="deep" />
        <span>创建 {{ dateStr(item.createdAt) }}</span><span>活动 {{ ago(item.activityAt) }}</span>
      </div>
      <h2>{{ item.title }}</h2>

      <template v-if="deep">
        <div v-if="deep.verdict" class="d-verdict">
          <span class="vlabel">编辑部判断</span><p>{{ deep.verdict }}</p>
        </div>
        <h4>这是什么</h4>
        <p v-if="deep.positioning" class="d-positioning">{{ deep.positioning }}</p>
        <p v-if="deep.what" class="d-sec">{{ deep.what }}</p>
        <h4>为什么现在火</h4>
        <p class="d-sec">{{ deepWhy }}</p>
        <template v-if="deepEssence.length">
          <h4>精华提炼</h4>
          <ul class="adv-list"><li v-for="(x, i) in deepEssence" :key="i">{{ x }}</li></ul>
        </template>
        <template v-if="deep.how_it_works"><h4>核心机制 · 与同类有何不同</h4><p class="d-sec">{{ deep.how_it_works }}</p></template>
        <template v-if="deep.evidence?.length">
          <h4>硬证据</h4>
          <ul class="ev-list"><li v-for="(x, i) in deep.evidence" :key="i">{{ x }}</li></ul>
        </template>
        <template v-if="deep.limitations?.length">
          <h4>局限与争议</h4>
          <ul class="lim-list"><li v-for="(x, i) in deep.limitations" :key="i">{{ x }}</li></ul>
        </template>
        <template v-if="deep.watch_signals?.length">
          <h4>观察信号</h4>
          <ul class="watch-list"><li v-for="(x, i) in deep.watch_signals" :key="i">{{ x }}</li></ul>
        </template>
        <h4>置信度与来源</h4>
        <div class="conf-row">
          <span v-if="deep.confidence" class="conf-chip" :class="deep.confidence">置信度 {{ confMap[deep.confidence] || deep.confidence }}</span>
        </div>
        <div v-if="srcs.length" class="src-links">
          <a v-for="(s, i) in srcs" :key="i" :href="s.url" target="_blank" rel="noopener">{{ s.label || s.url }} <ExternalLink :size="12" /></a>
        </div>
      </template>
      <template v-else>
        <h4>这是什么</h4>
        <p class="d-pos">{{ item.ed.what }}</p>
        <h4>为什么现在火</h4>
        <p class="d-sec">{{ item.ed.whyHot }}</p>
        <template v-if="item.ed.essence?.length">
          <h4>精华提炼</h4>
          <ul class="adv-list"><li v-for="(a, i) in item.ed.essence" :key="i">{{ a }}</li></ul>
        </template>
      </template>

      <h4>{{ cmdLabel }}</h4>
      <div class="cmd">
        <code>{{ item.cmd }}</code>
        <button @click="copyCmd">
          <component :is="copied ? Check : Copy" :size="13" />{{ copied ? '已复制' : '复制' }}
        </button>
      </div>

      <template v-if="notes.length">
        <h4>注意事项</h4>
        <ul class="note-list"><li v-for="(n, i) in notes" :key="i">{{ n }}</li></ul>
      </template>

      <details class="orig">
        <summary>原文简介</summary>
        <p>{{ item.desc }}</p>
        <div v-if="item.tags?.length" class="tags">
          <span v-for="t in item.tags" :key="t" class="tag">{{ TOPIC_ZH[String(t).toLowerCase()] || t }}</span>
        </div>
      </details>

      <h4>关键数字</h4>
      <div class="d-nums">
        <div v-for="([k, v]) in nums" :key="k"><div class="v">{{ v }}</div><div class="k">{{ k }}</div></div>
      </div>

      <h4>热度评分构成 · 总分 {{ item.heat }} / 100</h4>
      <div v-for="(p, i) in item.scoreParts" :key="i" class="score-row">
        <span>{{ p.label }}<br><span class="raw">原始值：{{ p.raw }}</span></span>
        <span class="pts">+{{ p.pts }} / {{ p.max }}</span>
        <span class="score-bar">
          <motion.i
            :initial="{ width: reduce ? Math.min(100, p.max ? p.pts / p.max * 100 : 0) + '%' : '0%' }"
            :animate="{ width: Math.min(100, p.max ? p.pts / p.max * 100 : 0) + '%' }"
            :transition="{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : 0.15 + i * 0.06, ease: [0.22, 1, 0.36, 1] }"
          />
        </span>
      </div>

      <div class="drawer-actions">
        <a class="btn primary" :href="item.url" target="_blank" rel="noopener">打开原站 <ExternalLink :size="13" /></a>
        <a v-if="item.hnUrl" class="btn" :href="item.hnUrl" target="_blank" rel="noopener">HN 讨论 <ExternalLink :size="13" /></a>
        <button class="btn" :aria-pressed="fav" @click="emit('fav', item.id)">
          <Star :size="14" :fill="fav ? 'currentColor' : 'none'" />{{ fav ? '已收藏' : '收藏' }}
        </button>
      </div>
    </motion.aside>
  </AnimatePresence>
</template>
