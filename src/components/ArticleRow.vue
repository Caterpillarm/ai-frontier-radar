<script setup>
import { Star, Clock3 } from '@lucide/vue';
defineProps({
  article: { type: Object, required: true },
  rank: { type: Number, required: true },
  fav: Boolean,
  read: Boolean,
  showDate: Boolean,
});
const emit = defineEmits(['open', 'fav']);
const langLabel = (a) => (a.language === 'en' ? 'EN · 译读' : '中文');
const pubLabel = (a) => {
  if (!a.published_at) return '';
  const d = new Date(a.published_at);
  if (Number.isNaN(d.getTime())) return String(a.published_at).slice(0, 10);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
};
</script>
<template>
  <article class="row art-row" :class="{ read }" @click="emit('open', article.id)">
    <div class="rank">{{ String(rank).padStart(2, '0') }}</div>
    <div class="row-main">
      <div class="row-meta">
        <span class="cat-tick"></span>
        <span class="art-source">{{ article.source }}</span>
        <span v-if="article.author && article.author !== article.source">{{ article.author }}</span>
        <span class="badge-lang">{{ langLabel(article) }}</span>
        <span v-if="showDate && article.editionDate">{{ article.editionDate.slice(5) }} 期</span>
        <span v-else-if="pubLabel(article)">{{ pubLabel(article) }}</span>
        <span v-if="read" class="badge-read">已读</span>
      </div>
      <h3>{{ article.title }}</h3>
      <p class="row-pos">{{ article.summary }}</p>
      <div class="row-nums">
        <span v-if="article.read_minutes"><Clock3 :size="12" class="inline-ico" />原文约 <b>{{ article.read_minutes }}</b> 分钟</span>
        <span v-for="t in (article.tags || []).slice(0, 3)" :key="t">#{{ t }}</span>
      </div>
    </div>
    <div class="row-side">
      <button
        class="fav-btn" :class="{ on: fav }" :aria-pressed="fav"
        :aria-label="fav ? '取消收藏' : '收藏这篇'"
        @click.stop="emit('fav', article.id)"
      >
        <Star :size="19" :fill="fav ? 'currentColor' : 'none'" />
      </button>
    </div>
  </article>
</template>
