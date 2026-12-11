<script setup>
defineProps({ item: { type: Object, required: true }, deep: { type: Object, default: null } });
</script>
<template>
  <span v-if="deep" class="ed-badge deep">深度加工</span>
  <span v-else class="ed-badge" :class="{ manual: item.ed.src === '编辑加工' }">{{ item.ed.src }}</span>
</template>
