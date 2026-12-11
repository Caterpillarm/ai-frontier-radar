<script setup>
import { computed } from 'vue';
import { SOURCE_DEFS, CATS, isNew, TOPIC_ZH } from '../lib/signals.js';

const props = defineProps({
  items: { type: Array, required: true },
  observations: { type: Array, required: true },
  sources: { type: Object, required: true },
  favCount: Number, readCount: Number, deepCount: Number,
});
const emit = defineEmits(['word']);
const counts = computed(() => {
  const c = { all: props.items.length };
  Object.keys(CATS).forEach((k) => { if (k !== 'all') c[k] = props.items.filter((i) => i.cat === k).length; });
  return c;
});
const newCount = computed(() => props.items.filter(isNew).length);
const hotwords = computed(() => {
  const m = new Map();
  props.items.forEach((it) => (it.tags || []).forEach((t) => {
    const z = TOPIC_ZH[String(t).toLowerCase()];
    if (z) m.set(z, (m.get(z) || 0) + 1);
  }));
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
});
</script>
<template>
  <aside class="rail" aria-label="页边数据栏">
    <div>
      <h3>今日观察</h3>
      <article v-for="(o, i) in observations" :key="i" class="obs">
        <h4>{{ o.t }}</h4>
        <p>{{ o.p }}</p>
        <div v-if="o.basis" class="basis">{{ o.basis }}</div>
      </article>
    </div>
    <div>
      <h3>本期计数</h3>
      <div class="stat"><span>全部信号</span><b>{{ counts.all }}</b></div>
      <div v-for="(c, key) in CATS" :key="key" v-show="key !== 'all'" class="stat">
        <span>{{ c.label }}</span><b>{{ counts[key] }}</b>
      </div>
      <div class="stat"><span>新生信号（7 天内）</span><b>{{ newCount }}</b></div>
      <div v-if="deepCount" class="stat"><span>深度加工</span><b>{{ deepCount }} 条</b></div>
      <div class="stat"><span>收藏 / 已读</span><b>{{ favCount }} / {{ readCount }}</b></div>
    </div>
    <div>
      <h3>数据源</h3>
      <div v-for="s in SOURCE_DEFS" :key="s.id" class="src-row">
        <span><span class="dot"></span>{{ s.label }}</span>
        <span>{{ sources[s.id]?.count ?? 0 }} 条</span>
      </div>
    </div>
    <div v-if="hotwords.length">
      <h3>本期热词</h3>
      <div class="hotwords">
        <button v-for="[w, n] in hotwords" :key="w" class="hotword" @click="emit('word', w)">
          {{ w }} <b>{{ n }}</b>
        </button>
      </div>
    </div>
    <div class="keys-box">
      <h3>键盘</h3>
      <div class="keys">
        <kbd>/</kbd> 搜索 &nbsp;<kbd>j</kbd>/<kbd>k</kbd> 上下移动<br>
        <kbd>Enter</kbd> 打开详情 &nbsp;<kbd>f</kbd> 收藏<br>
        <kbd>Esc</kbd> 关闭详情
      </div>
    </div>
  </aside>
</template>
