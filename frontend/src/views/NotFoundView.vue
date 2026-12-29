<template>
  <div class="notfound page">
    <div class="archive-code">ARCHIVE / 404</div>
    <div class="code num">404</div>
    <h2>页面不存在</h2>
    <p>该档案地址可能已被移动、删除，或从未建立。</p>
    <el-button type="primary" @click="$router.push('/dashboard')">返回概览</el-button>
  </div>
</template>

<style scoped>
.notfound {
  min-height: 72vh; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 10px; text-align: center;
}
.archive-code { color: var(--color-primary); font-family: var(--font-mono); font-size: 10px; letter-spacing: .14em; }
.code { font-size: 96px; font-weight: 700; color: var(--color-primary); line-height: 1; opacity: .16; }
h2 { margin: 0; font-size: var(--font-20); }
p { margin: 0 0 8px; color: var(--text-secondary); font-size: 13px; }
</style>