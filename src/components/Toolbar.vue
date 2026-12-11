<script setup>
import { motion } from 'motion-v';
import { Search, Star, Rows3, Rows2 } from '@lucide/vue';
import { CATS } from '../lib/signals.js';

defineProps({
  tab: String, win: Number, sort: String, query: String,
  favOnly: Boolean, compact: Boolean, counts: { type: Object, required: true },
});
const emit = defineEmits(['update:tab', 'update:win', 'update:sort', 'update:query', 'update:favOnly', 'update:compact']);
const WINS = [[1, '今日'], [7, '本周'], [30, '本月'], [0, '全部']];
const SORTS = [['heat', '热度'], ['new', '最新'], ['scale', '星标/下载']];
let timer = null;
function onSearch(e) {
  clearTimeout(timer);
  const v = e.target.value;
  timer = setTimeout(() => emit('update:query', v), 160);
}
</script>
<template>
  <div class="toolbar" id="toolbar">
    <nav class="tabs" role="tablist" aria-label="信号分类">
      <button
        v-for="(c, key) in CATS" :key="key" class="tab" role="tab"
        :aria-selected="tab === key" @click="emit('update:tab', key)"
      >
        {{ c.label }}<span class="cnt">{{ counts[key] ?? 0 }}</span>
        <motion.span
          v-if="tab === key" class="ind" layout-id="tab-indicator"
          :transition="{ type: 'spring', stiffness: 500, damping: 42 }"
        />
      </button>
    </nav>
    <div class="toolrow">
      <span class="seg-label">时间窗</span>
      <div class="seg" role="group" aria-label="时间窗">
        <button v-for="[v, label] in WINS" :key="v" :aria-pressed="win === v" @click="emit('update:win', v)">{{ label }}</button>
      </div>
      <span class="seg-label">排序</span>
      <div class="seg" role="group" aria-label="排序方式">
        <button v-for="[v, label] in SORTS" :key="v" :aria-pressed="sort === v" @click="emit('update:sort', v)">{{ label }}</button>
      </div>
      <div class="searchbox">
        <Search :size="15" aria-hidden="true" />
        <input id="search" type="search" placeholder="搜索标题、简介、标签…" aria-label="搜索信号"
               :value="query" @input="onSearch">
        <kbd>/</kbd>
      </div>
      <button class="toggle" :aria-pressed="favOnly" @click="emit('update:favOnly', !favOnly)">
        <Star :size="14" :fill="favOnly ? 'currentColor' : 'none'" />只看收藏
      </button>
      <button class="toggle" :aria-pressed="compact" @click="emit('update:compact', !compact)">
        <component :is="compact ? Rows2 : Rows3" :size="14" />{{ compact ? '舒展阅读' : '紧凑扫描' }}
      </button>
    </div>
  </div>
</template>
