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
const emit = defineEmits(['update:tab', 'update:query', 'update:favOnly', 'search-open', 'search-close']);
let timer = null;
function onSearch(e) {
  clearTimeout(timer);
  const v = e.target.value;
  timer = setTimeout(() => emit('update:query', v), 160);
}

// 移动端搜索收成图标按钮，点击展开覆盖整栏的输入（桌面端始终展开，行为不变）
// 展开态是覆盖层：打开时通知 App pushState，系统返回先收起搜索；
// 手动收起（X/Esc/失焦）通知 App 同步 history，不留空状态。
const searchOpen = ref(false);
const inputRef = ref(null);
let historyPushed = false;
const isMobile = () => window.matchMedia('(max-width: 768px)').matches;
async function openSearch() {
  if (!searchOpen.value) {
    searchOpen.value = true;
    if (isMobile() && !historyPushed) {
      historyPushed = true;
      emit('search-open');
    }
  }
  await nextTick();
  inputRef.value?.focus();
}
function closeSearch(clear = false) {
  if (clear) {
    clearTimeout(timer);
    emit('update:query', '');
  }
  if (!searchOpen.value) return;
  searchOpen.value = false;
  if (historyPushed) {
    historyPushed = false;
    emit('search-close');
  }
}
function onBlur() {
  // 移动端展开态失焦且无内容时自动收起，避免遮住分类胶囊
  if (!props.query) closeSearch(false);
}
// App 侧 history 驱动的开合（返回键收起 / 前进键重开），不回发事件避免循环
function closeFromHistory() {
  searchOpen.value = false;
  historyPushed = false;
  inputRef.value?.blur();
}
function openFromHistory() {
  searchOpen.value = true;
  historyPushed = true;
}
defineExpose({
  openSearch,
  closeSearch: () => closeSearch(true),
  isSearchOpen: () => searchOpen.value,
  closeFromHistory,
  openFromHistory,
});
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
            :transition="{ type: 'spring', stiffness: 560, damping: 40, mass: 0.8 }"
          />
          <span>{{ label }}<span class="cnt">{{ counts[key] ?? 0 }}</span></span>
        </button>
      </nav>
      <div class="searchbox" :class="{ open: searchOpen, 'has-query': !!query }">
        <button
          type="button" class="search-icon-btn" aria-label="搜索信号"
          :aria-expanded="searchOpen" @click="openSearch"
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
