<script setup>
defineProps({
  text: { type: String, default: '暂无可展示数据' },
  hint: { type: String, default: '调整筛选条件后重试' }
})
</script>

<template>
  <div class="empty" role="status">
    <div class="empty-mark" aria-hidden="true">◇</div>
    <div class="empty-text">{{ text }}</div>
    <div v-if="hint" class="empty-hint">{{ hint }}</div>
  </div>
</template>

<style scoped>
.empty {
  min-height: 160px; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 7px; color: var(--text-muted);
  border: 1px dashed var(--border-subtle); border-radius: var(--radius-sm);
  background: var(--bg-surface-alt);
}
.empty-mark { font-size: 28px; color: var(--color-primary); }
.empty-text { font-size: 13px; color: var(--text-secondary); }
.empty-hint { font-size: 11px; color: var(--text-muted); }
</style>