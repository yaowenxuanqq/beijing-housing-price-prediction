<script setup>
import EmptyState from './EmptyState.vue'

defineProps({
  title: { type: String, required: true },
  summary: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  empty: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无可展示数据' },
  error: { type: Boolean, default: false },
  errorText: { type: String, default: '数据加载失败' }
})
defineEmits(['retry'])
</script>

<template>
  <section class="card chart-card" role="region" :aria-label="title">
    <div class="chart-head">
      <h3 class="card-title">{{ title }}</h3>
      <slot name="extra" />
    </div>
    <p v-if="summary && !loading && !error && !empty" class="chart-summary">{{ summary }}</p>
    <el-skeleton v-if="loading" :rows="5" animated aria-label="图表加载中" />
    <div v-else-if="error" class="chart-error" role="alert">
      <span>{{ errorText }}</span>
      <el-button size="small" type="primary" link @click="$emit('retry')">重新加载</el-button>
    </div>
    <EmptyState v-else-if="empty" :text="emptyText" />
    <slot v-else />
  </section>
</template>

<style scoped>
.chart-card { display: flex; flex-direction: column; min-width: 0; }
.chart-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.chart-head .card-title { margin-bottom: 4px; }
.chart-summary {
  margin: 2px 0 12px; color: var(--text-secondary); font-size: 12px;
  line-height: 1.65; max-width: 66ch;
}
.chart-error {
  min-height: 180px; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 8px; color: var(--color-danger); font-size: 13px;
}
</style>