<script setup>
import { computed } from 'vue';
import { motion, useReducedMotion } from 'motion-v';
import { Star, ArrowRight } from '@lucide/vue';
import EdBadge from './EdBadge.vue';
import { catLabel, isNew, leadNums } from '../lib/signals.js';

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

const rise = (delay) => ({
  initial: { opacity: reduce.value ? 1 : 0, y: reduce.value ? 0 : 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: reduce.value ? 0 : 0.45, delay: reduce.value ? 0 : delay, ease: [0.22, 1, 0.36, 1] },
});
</script>
<template>
  <section v-if="lead" class="essence" aria-label="今日精华">
    <div class="sec-head">
      <span class="no">01</span><h2>今日精华</h2><span class="tail"></span>
      <span class="note">先看这 5 条</span>
    </div>
    <div class="lead">
      <motion.article
        class="lead-main" v-bind="rise(0.06)" :while-tap="reduce ? undefined : { scale: 0.997 }"
        tabindex="0" role="button"
        :aria-label="'打开精华头条详情 ' + lead.title"
        @click="emit('open', lead.id)" @keydown.enter="emit('open', lead.id)"
      >
        <div class="ghost" aria-hidden="true">01</div>
        <div class="lead-kicker">
          <span>头条</span><span>{{ catLabel(lead) }}</span>
          <span v-if="isNew(lead)" class="badge-new">新生</span>
          <EdBadge :item="lead" :deep="leadDeep" />
        </div>
        <h3>{{ lead.title }}</h3>
        <p class="verdict"><span v-if="leadDeep" class="vlabel">判断</span>{{ leadPos }}</p>
        <ul class="lead-adv"><li v-for="(a, i) in leadAdv.slice(0, 3)" :key="i">{{ a }}</li></ul>
        <div class="lead-foot">
          <div class="lead-nums">
            <div v-for="([k, v]) in leadNums(lead).slice(0, 2)" :key="k">
              <div class="v">{{ v }}</div><div class="k">{{ k }}</div>
            </div>
            <div><div class="v"><em>{{ lead.heat }}</em></div><div class="k">热度 / 100</div></div>
          </div>
          <span style="flex:1"></span>
          <button class="btn" :aria-pressed="favs.has(lead.id)" @click.stop="emit('fav', lead.id)">
            <Star :size="14" :fill="favs.has(lead.id) ? 'currentColor' : 'none'" />{{ favs.has(lead.id) ? '已收藏' : '收藏' }}
          </button>
          <span class="btn primary">看完整解读 <ArrowRight :size="14" /></span>
        </div>
      </motion.article>
      <div class="ess-side">
        <motion.article
          v-for="(p, i) in rest" :key="p.id" class="ess-item" v-bind="rise(0.12 + i * 0.07)"
          :while-tap="reduce ? undefined : { scale: 0.995 }"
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
            <h4>{{ p.title }}</h4>
            <p class="pos">{{ deepOf(p)?.verdict || p.ed.pos }}</p>
          </div>
          <div class="heat-n">{{ p.heat }}</div>
        </motion.article>
      </div>
    </div>
  </section>
</template>
