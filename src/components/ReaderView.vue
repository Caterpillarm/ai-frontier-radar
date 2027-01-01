<script setup>
import { AnimatePresence, motion, useReducedMotion } from 'motion-v';
import { X, Star, ExternalLink, Clock3 } from '@lucide/vue';
defineProps({
  article: { type: Object, default: null },
  fav: Boolean,
});
const emit = defineEmits(['close', 'fav']);
const reduce = useReducedMotion();
const pubLabel = (a) => {
  if (!a?.published_at) return '';
  const d = new Date(a.published_at);
  if (Number.isNaN(d.getTime())) return String(a.published_at).slice(0, 10);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
};
</script>
<template>
  <AnimatePresence>
    <motion.div
      v-if="article" key="scrim" class="scrim"
      :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0 }"
      :transition="{ duration: reduce ? 0 : 0.2 }"
      @click="emit('close')"
    />
    <motion.aside
      v-if="article" key="reader" class="drawer reader" role="dialog" aria-modal="true"
      :aria-label="article.title"
      :initial="{ x: reduce ? 0 : '6%', opacity: 0 }"
      :animate="{ x: 0, opacity: 1 }"
      :exit="{ x: reduce ? 0 : '6%', opacity: 0 }"
      :transition="{ type: 'spring', stiffness: 320, damping: 34, mass: 0.9 }"
    >
      <button class="drawer-close" aria-label="关闭阅读页" @click="emit('close')">
        <X :size="18" />
      </button>
      <div class="row-meta">
        <span class="cat-tick"></span>
        <span class="art-source">{{ article.source }}</span>
        <span v-if="article.author && article.author !== article.source">{{ article.author }}</span>
        <span class="badge-lang">{{ article.language === 'en' ? 'EN · 译读' : '中文' }}</span>
      </div>
      <h2 class="reader-title">{{ article.title }}</h2>
      <p v-if="article.title_original" class="reader-orig-title">{{ article.title_original }}</p>
      <div class="reader-meta">
        <span v-if="pubLabel(article)">原文发布于 {{ pubLabel(article) }}</span>
        <span v-if="article.read_minutes"><Clock3 :size="12" class="inline-ico" />原文约 {{ article.read_minutes }} 分钟</span>
        <span v-if="article.editionDate">收录于 {{ article.editionDate }} 期</span>
      </div>

      <div class="d-verdict">
        <span class="vlabel">导读</span>
        <p>{{ article.summary }}</p>
      </div>

      <template v-if="article.key_points?.length">
        <h4>核心观点</h4>
        <ul class="adv-list">
          <li v-for="(k, i) in article.key_points" :key="i">{{ k }}</li>
        </ul>
      </template>

      <template v-if="article.excerpts?.length">
        <h4>关键摘录</h4>
        <blockquote v-for="(ex, i) in article.excerpts" :key="i" class="excerpt">
          <p v-if="ex.translation" class="excerpt-trans">{{ ex.translation }}</p>
          <p class="excerpt-text" :class="{ orig: !!ex.translation }">{{ ex.text }}</p>
        </blockquote>
        <p class="excerpt-note">摘录为原文短句片段，完整内容见原文。</p>
      </template>

      <template v-if="article.caveats">
        <h4>局限与争议</h4>
        <p class="d-sec">{{ article.caveats }}</p>
      </template>

      <div v-if="article.tags?.length" class="tags">
        <span v-for="t in article.tags" :key="t" class="tag">#{{ t }}</span>
      </div>

      <div class="drawer-actions">
        <a class="btn primary" :href="article.source_url" target="_blank" rel="noopener">
          读原文<ExternalLink :size="14" />
        </a>
        <button class="btn" :aria-pressed="fav" @click="emit('fav', article.id)">
          <Star :size="14" :fill="fav ? 'currentColor' : 'none'" />{{ fav ? '已收藏' : '收藏' }}
        </button>
      </div>
      <p class="reader-credit">
        来源：{{ article.source }}<template v-if="article.author && article.author !== article.source"> · {{ article.author }}</template>
        · 导读与摘录译文由编辑部整理，版权归原作者所有。
      </p>
    </motion.aside>
  </AnimatePresence>
</template>
