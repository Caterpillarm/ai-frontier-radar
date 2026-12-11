<script setup>
import { motion, useReducedMotion } from 'motion-v';
defineProps({ heat: { type: Number, required: true }, count: { type: Boolean, default: false } });
const reduce = useReducedMotion();
</script>
<template>
  <div class="heat">
    <div class="n">{{ heat }}</div>
    <div class="k">热度</div>
    <div class="heatbar">
      <motion.i
        :initial="{ width: reduce ? Math.min(100, heat) + '%' : '0%' }"
        :animate="{ width: Math.min(100, heat) + '%' }"
        :transition="{ duration: reduce ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }"
      />
    </div>
  </div>
</template>
