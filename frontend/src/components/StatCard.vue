<script setup>
import NumberTicker from './fx/NumberTicker.vue'

defineProps({
  label: { type: String, required: true },
  value: { type: Number, default: 0 },
  unit: { type: String, default: '' },
  hint: { type: String, default: '' },
  decimals: { type: Number, default: 0 },
  accent: { type: String, default: 'var(--color-primary)' },
  loading: { type: Boolean, default: false },
  unavailable: { type: Boolean, default: false }
})
</script>

<template>
  <article class="card stat" :aria-busy="loading">
    <div class="stat-label">{{ label }}</div>
    <div v-if="loading" class="stat-skeleton" aria-label="数据加载中">
      <el-skeleton :rows="1" animated />
    </div>
    <div v-else-if="unavailable" class="stat-value stat-unknown" aria-label="数据暂不可用">—</div>
    <div v-else class="stat-value" :style="{ color: accent }">
      <NumberTicker :value="value" :decimals="decimals" />
      <span v-if="unit" class="stat-unit">{{ unit }}</span>
    </div>
    <div v-if="hint" class="stat-hint">{{ hint }}</div>
  </article>
</template>

<style scoped>
.stat {
  position: relative; display: flex; flex-direction: column; gap: 7px;
  min-height: 116px; justify-content: center; overflow: hidden;
}
.stat::before {
  content: ''; position: absolute; left: 0; top: 16px; bottom: 16px;
  width: 3px; background: var(--color-primary); opacity: .75;
}
.stat-label { font-size: var(--font-13); color: var(--text-secondary); }
.stat-value { font-family: var(--font-mono); font-size: var(--font-28); font-weight: 700; line-height: 1.15; letter-spacing: .2px; }
.stat-unit { font-family: var(--font-sans); font-size: var(--font-13); font-weight: 500; margin-left: 4px; color: var(--text-secondary); }
.stat-hint { font-size: var(--font-12); color: var(--text-muted); }
.stat-unknown { color: var(--text-muted); }
.stat-skeleton { height: 34px; width: 70%; }
.stat-skeleton :deep(.el-skeleton__item) { height: 30px; }
</style>