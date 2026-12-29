<script setup>
defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  eyebrow: { type: String, default: '北京二手房数据平台' },
  flush: { type: Boolean, default: false }
})
</script>

<template>
  <div class="page-header" :class="{ flush }">
    <div class="heading">
      <div class="eyebrow"><span class="eyebrow-rule" aria-hidden="true" />{{ eyebrow }}</div>
      <div class="title-row">
        <h2>{{ title }}</h2>
        <slot name="badge" />
      </div>
      <p v-if="description" class="description">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.page-header {
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: var(--space-6); margin-bottom: 18px;
}
.page-header.flush { margin-bottom: 0; }
.heading { min-width: 0; }
.eyebrow {
  display: flex; align-items: center; gap: 8px; margin-bottom: 8px;
  color: var(--color-primary); font-family: var(--font-mono);
  font-size: 11px; font-weight: 650; letter-spacing: .08em; text-transform: uppercase;
}
.eyebrow-rule { width: 22px; height: 2px; background: var(--color-primary); }
.title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
h2 {
  margin: 0; color: var(--text-primary); font-size: clamp(22px, 2vw, 28px);
  line-height: 1.28; font-weight: 700; letter-spacing: -.025em;
}
.description {
  max-width: 780px; margin: 8px 0 0; color: var(--text-secondary);
  font-size: var(--font-13); line-height: 1.7;
}
.actions { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; padding-bottom: 2px; flex-wrap: wrap; }
@media (max-width: 720px) {
  .page-header { align-items: flex-start; flex-direction: column; gap: 12px; margin-bottom: 14px; }
  .actions { padding-bottom: 0; }
}
</style>