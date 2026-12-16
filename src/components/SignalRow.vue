<script setup>
import { computed } from 'vue';
import { motion, useReducedMotion } from 'motion-v';
import { Star } from '@lucide/vue';
import HeatBadge from './HeatBadge.vue';
import EdBadge from './EdBadge.vue';
import { catLabel, isNew, PIPE_ZH } from '../lib/signals.js';
import { fmt, ago, dateStr } from '../lib/format.js';

const props = defineProps({
  item: { type: Object, required: true },
  rank: { type: Number, required: true },
  deep: { type: Object, default: null },
  fav: Boolean, read: Boolean, focused: Boolean, essence: Boolean, dup: { type: String, default: '' },
  index: { type: Number, default: 0 },
});
const emit = defineEmits(['open', 'fav']);
const reduce = useReducedMotion();
const it = computed(() => props.item);
const nums = computed(() => {
  const x = it.value, out = [];
  if (x.cat === 'gh' || x.cat === 'skill') {
    out.push({ html: `<b>${fmt(x.stars)}</b> ★` }, { html: `<b>${fmt(x.forks)}</b> 复刻` });
    if (x.language) out.push({ text: x.language });
    out.push({ text: ago(x.activityAt) + '推送', hl: true });
  } else if (x.cat === 'model') {
    out.push({ html: `下载 <b>${fmt(x.downloads)}</b>` }, { html: `<b>${fmt(x.likes)}</b> ♥` });
    if (x.pipeline) out.push({ text: PIPE_ZH[x.pipeline] || x.pipeline });
    out.push({ text: ago(x.activityAt) + '更新', hl: true });
  } else if (x.sub === 'space') {
    out.push({ html: `<b>${fmt(x.likes)}</b> ♥` }, { text: '浏览器可试玩' }, { text: ago(x.activityAt) + '更新', hl: true });
  } else if (x.sub === 'paper') {
    out.push({ html: `<b>${fmt(x.likes)}</b> ♥` }); if (x.authors) out.push({ text: fmt(x.authors) + ' 位作者' }); out.push({ text: ago(x.activityAt) + '入选', hl: true });
  } else {
    out.push({ html: `<b>${fmt(x.points)}</b> HN 分` }, { html: `<b>${fmt(x.comments)}</b> 评论` });
    if (x.domain) out.push({ text: x.domain });
    out.push({ text: ago(x.activityAt), hl: true });
  }
  return out;
});
</script>
<template>
  <motion.article
    class="row" :class="{ read, focused }"
    :data-idx="index" :aria-label="item.title" tabindex="0"
    :initial="{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 14 }"
    :while-in-view="{ opacity: read ? 0.5 : 1, y: 0 }"
    :while-tap="reduce ? undefined : { scale: 0.995 }"
    :in-view-options="{ once: true, margin: '-30px' }"
    :transition="{
      duration: reduce ? 0 : 0.38,
      delay: reduce ? 0 : Math.min(index, 8) * 0.03,
      ease: [0.22, 1, 0.36, 1],
    }"
    @click="emit('open', item.id)" @keydown.enter="emit('open', item.id)"
  >
    <div class="rank">{{ String(rank).padStart(2, '0') }}</div>
    <div>
      <div class="row-meta">
        <span class="cat-tick" :class="item.cat"></span><span>{{ catLabel(item) }}</span>
        <span v-if="essence" class="badge-ess">今日精华</span>
        <span v-if="isNew(item)" class="badge-new">新生</span>
        <span v-if="dup" class="badge-dup">{{ dup }}</span>
        <EdBadge :item="item" :deep="deep" />
      </div>
      <h3>{{ item.title }}</h3>
      <p v-if="deep?.verdict" class="row-pos"><span class="vlabel">判断</span>{{ deep.verdict }}</p>
      <p v-else class="row-pos">{{ item.ed.pos }}</p>
      <div class="row-nums">
        <span v-for="(n, i) in nums" :key="i" :class="{ hl: n.hl }">
          <span v-if="n.html" v-html="n.html"></span><template v-else>{{ n.text }}</template>
        </span>
      </div>
    </div>
    <div class="row-side">
      <HeatBadge :heat="item.heat" />
      <button
        class="fav-btn" :class="{ on: fav }" :aria-pressed="fav"
        :aria-label="(fav ? '取消收藏 ' : '收藏 ') + item.title"
        @click.stop="emit('fav', item.id)"
      ><Star :size="18" :fill="fav ? 'currentColor' : 'none'" /></button>
    </div>
  </motion.article>
</template>
