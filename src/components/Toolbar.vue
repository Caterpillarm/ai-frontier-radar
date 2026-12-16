<script setup>
import { nextTick, ref } from 'vue';
import { motion } from 'motion-v';
import { Search, Star, X } from '@lucide/vue';

const props = defineProps({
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

// 移动端搜索收成图标按钮，点击展开覆盖整栏的输入（桌面端始终展开，行为不变）
const searchOpen = ref(false);
const inputRef = ref(null);
async function openSearch() {
  searchOpen.value = true;
  await nextTick();
  inputRef.value?.focus();
}
function closeSearch(clear = false) {
  if (clear) {
    clearTimeout(timer);
    emit('update:query', '');
  }
  searchOpen.value = false;
}
function onBlur() {
  // 移动端展开态失焦且无内容时自动收起，避免遮住分类胶囊
  if (!props.query) searchOpen.value = false;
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
      <div class="searchbox" :class="{ open: searchOpen || query }">
        <button
          type="button" class="search-icon-btn" aria-label="搜索信号"
          :aria-expanded="searchOpen || !!query" @click="openSearch"
        >
          <Search :size="15" aria-hidden="true" />
        </button>
        <input id="search" ref="inputRef" type="search" placeholder="搜索…" aria-label="搜索信号"
               :value="query" @input="onSearch" @blur="onBlur"
               @keydown.esc="closeSearch(true)">
        <button
          type="button" class="search-close" aria-label="关闭搜索"
          @click="closeSearch(true)"
        >
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
      <button
        class="fav-toggle" :aria-pressed="favOnly" aria-label="只看收藏"
        @click="emit('update:favOnly', !favOnly)"
      >
        <Star :size="14" :fill="favOnly ? 'currentColor' : 'none'" /><span class="fav-label">收藏</span><span v-if="favCount" class="fav-cnt">{{ favCount }}</span>
      </button>
    </div>
  </div>
</template>
