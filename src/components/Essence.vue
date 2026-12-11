<script setup>
import { computed, ref, watch, onMounted } from 'vue';
import { motion, animate, useReducedMotion } from 'motion-v';
import { Star, ExternalLink } from '@lucide/vue';
import HeatBadge from './HeatBadge.vue';
import EdBadge from './EdBadge.vue';
import { catLabel, isNew, essenceReason, leadNums } from '../lib/signals.js';

const props = defineProps({
  picks: { type: Array, required: true },
  items: { type: Array, required: true },
  deep: { type: Object, default: null },
  deepOf: { type: Function, required: true },
  favs: { type: Object, required: true },
});
const emit = defineEmits(['open', 'fav']);
const reduce = useReducedMotion();
const lead = computed(() => props.picks[0]);
const rest = computed(() => props.picks.slice(1));
const leadDeep = computed(() => (lead.value ? props.deepOf(lead.value) : null));
const leadPos = computed(() => leadDeep.value?.verdict || lead.value?.ed.pos || '');
const leadAdv = computed(() => (leadDeep.value?.advantages?.length ? leadDeep.value.advantages : lead.value?.ed.adv) || []);
const leadWho = computed(() => leadDeep.value?.who_should_care || lead.value?.ed.who || '');

const shownHeat = ref(0);
function countUp(target) {
  if (reduce.value) { shownHeat.value = target; return; }
  animate(0, target, { duration: 0.8, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => { shownHeat.value = Math.round(v); } });
}
onMounted(() => lead.value && countUp(lead.value.heat));
watch(() => lead.value?.id, () => lead.value && countUp(lead.value.heat));

const rise = (delay) => ({
  initial: { opacity: reduce.value ? 1 : 0, y: reduce.value ? 0 : 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: reduce.value ? 0 : 0.5, delay: reduce.value ? 0 : delay, ease: [0.22, 1, 0.36, 1] },
});
</script>
<template>
  <section v-if="lead" class="lead" aria-label="今日精华">
    <motion.div v-bind="rise(0.05)">
      <div class="lead-kicker">今日精华 · 第 1 条 / 共 5 条 · {{ catLabel(lead) }}<template v-if="isNew(lead)"> · 新生信号</template></div>
      <h2 tabindex="0" role="button" aria-label="打开精华头条详情"
          @click="emit('open', lead.id)" @keydown.enter="emit('open', lead.id)">{{ lead.title }}</h2>
      <p class="ess-pos"><span v-if="leadDeep" class="vlabel">判断</span>{{ leadPos }}</p>
      <p v-if="leadDeep?.positioning" class="ess-positioning">定位：{{ leadDeep.positioning }}</p>
      <ul class="adv-list"><li v-for="(a, i) in leadAdv" :key="i">{{ a }}</li></ul>
      <div class="lead-nums">
        <div v-for="([k, v]) in leadNums(lead)" :key="k"><div class="v">{{ v }}</div><div class="k">{{ k }}</div></div>
        <div><div class="v"><em>{{ shownHeat }}</em></div><div class="k">热度评分 / 100</div></div>
      </div>
      <p class="reason"><b>入选理由</b>　{{ essenceReason(lead, items, deep) }}。适合：{{ leadWho }}。</p>
      <div class="lead-actions">
        <button class="btn primary" @click="emit('open', lead.id)">看完整解读</button>
        <a class="btn" :href="lead.url" target="_blank" rel="noopener">打开原站 <ExternalLink :size="13" /></a>
        <button class="btn" :aria-pressed="favs.has(lead.id)" @click="emit('fav', lead.id)">
          <Star :size="14" :fill="favs.has(lead.id) ? 'currentColor' : 'none'" />{{ favs.has(lead.id) ? '已收藏' : '收藏' }}
        </button>
        <EdBadge :item="lead" :deep="leadDeep" />
      </div>
    </motion.div>
    <div class="ess-side">
      <div class="ess-side-head"><span>精华续列 · 第 2–5 条</span><span>{{ deep ? '深度加工选序' : '跨分类精选' }}</span></div>
      <motion.article
        v-for="(p, i) in rest" :key="p.id" class="ess-item" v-bind="rise(0.15 + i * 0.09)"
        tabindex="0" role="button" :aria-label="'打开精华详情 ' + p.title"
        @click="emit('open', p.id)" @keydown.enter="emit('open', p.id)"
      >
        <div class="ess-rank">0{{ i + 2 }}</div>
        <div>
          <div class="row-meta">
            <span class="cat-tick" :class="p.cat"></span><span>{{ catLabel(p) }}</span>
            <span v-if="isNew(p)" class="badge-new">新生</span>
            <EdBadge :item="p" :deep="deepOf(p)" />
          </div>
          <h3>{{ p.title }}</h3>
          <p v-if="deepOf(p)?.verdict" class="pos"><span class="vlabel">判断</span>{{ deepOf(p).verdict }}</p>
          <p v-else class="pos">{{ p.ed.pos }}</p>
          <p class="rsn"><b>入选理由</b>{{ essenceReason(p, items, deep) }}</p>
        </div>
        <HeatBadge :heat="p.heat" />
      </motion.article>
    </div>
  </section>
</template>
