<script setup>
import { motion } from 'motion-v';
import { Search, Star } from '@lucide/vue';

defineProps({
  tab: String, query: String, favOnly: Boolean,
  cats: { type: Array, required: true },
  counts: { type: Object, required: true },
  favCount: { type: Number, default: 0 },
});
const emit = defineEmits(['update:tab', 'update:query', 'update:favOnly']);
let timer = null;
function onSearch(e) {
  clearTimeout(timer);
  const v = e.target.value;
  timer = setTimeout(() => emit('update:query', v), 160);
}
</script>
<template>
  <div class="bar" id="toolbar">
    <div class="bar-in">
      <nav class="cats" role="tablist" aria-label="信号分类">
        <button
          v-for="[key, label] in cats" :key="key" class="cat" role="tab"
          :aria-selected="tab === key" @click="emit('update:tab', key)"
        >
          <motion.span
            v-if="tab === key" class="pill" layout-id="cat-pill"
            :transition="{ type: 'spring', stiffness: 520, damping: 42 }"
          />
          <span>{{ label }}<span class="cnt">{{ counts[key] ?? 0 }}</span></span>
        </button>
      </nav>
      <div class="searchbox">
        <Search :size="15" aria-hidden="true" />
        <input id="search" type="search" placeholder="搜索…" aria-label="搜索信号"
               :value="query" @input="onSearch">
      </div>
      <button class="fav-toggle" :aria-pressed="favOnly" @click="emit('update:favOnly', !favOnly)">
        <Star :size="14" :fill="favOnly ? 'currentColor' : 'none'" />收藏<template v-if="favCount"> {{ favCount }}</template>
      </button>
    </div>
  </div>
</template>
