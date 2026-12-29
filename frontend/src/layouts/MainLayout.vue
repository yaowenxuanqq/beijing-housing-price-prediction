<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '../stores/app'

const route = useRoute()
const store = useAppStore()
const mobileNavOpen = ref(false)

const groups = [
  {
    title: '数据分析',
    items: [
      { path: '/dashboard', label: '概览大屏', icon: '◫' },
      { path: '/houses', label: '数据管理', icon: '▤' },
      { path: '/analysis', label: '可视化分析', icon: '◔' }
    ]
  },
  {
    title: '模型应用',
    items: [
      { path: '/models', label: '模型对比', icon: '◎' },
      { path: '/predict', label: '房价预测', icon: '✦' },
      { path: '/batch', label: '批量估价', icon: '⇪' },
      { path: '/predictions', label: '预测记录', icon: '◷' }
    ]
  }
]

const pageTitle = computed(() => route.meta.title || '')
function refresh() { window.location.reload() }
watch(() => route.fullPath, () => { mobileNavOpen.value = false })
</script>

<template>
  <div class="layout">
    <aside class="sidebar" aria-label="主导航">
      <div class="brand">
        <div class="logo" aria-hidden="true">京</div>
        <div class="brand-text">
          <b>北京二手房</b>
          <small>城市住房数据档案</small>
        </div>
      </div>

      <nav class="nav">
        <template v-for="group in groups" :key="group.title">
          <div class="nav-group">{{ group.title }}</div>
          <router-link
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            active-class="active"
            :title="item.label"
            :aria-label="item.label"
          >
            <span class="nav-icon" aria-hidden="true">{{ item.icon }}</span>
            <span class="nav-label">{{ item.label }}</span>
          </router-link>
        </template>
      </nav>

      <div class="sidebar-footer">
        <div class="archive-label">数据档案</div>
        <div>北京 · 2011—2017</div>
        <div>317,718 条清洗记录</div>
        <div class="sidebar-version">v1.8 / ARCHIVE 01</div>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="topbar-left">
          <button class="menu-trigger" type="button" aria-label="打开导航菜单" @click="mobileNavOpen = true">
            <span></span><span></span><span></span>
          </button>
          <span class="crumb-root">北京二手房</span>
          <span class="crumb-separator" aria-hidden="true">/</span>
          <span class="topbar-title">{{ pageTitle }}</span>
        </div>
        <div class="topbar-right">
          <div class="model-state" title="当前部署模型">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="model-label">模型</span>
            <b>{{ store.modelVersion }}</b>
          </div>
          <el-button size="small" plain @click="refresh">刷新数据</el-button>
        </div>
      </header>

      <main class="content">
        <router-view v-slot="{ Component, route: currentRoute }">
          <transition name="page" mode="out-in">
            <component :is="Component" :key="currentRoute.path" />
          </transition>
        </router-view>
      </main>
    </div>

    <el-drawer
      v-model="mobileNavOpen"
      direction="ltr"
      size="min(86vw, 320px)"
      :with-header="false"
      class="mobile-nav-drawer"
    >
      <div class="mobile-nav-head">
        <div class="brand">
          <div class="logo" aria-hidden="true">京</div>
          <div class="brand-text">
            <b>北京二手房</b>
            <small>城市住房数据档案</small>
          </div>
        </div>
        <button class="drawer-close" type="button" aria-label="关闭导航菜单" @click="mobileNavOpen = false">×</button>
      </div>
      <nav class="nav mobile-nav" aria-label="移动端主导航">
        <template v-for="group in groups" :key="group.title">
          <div class="nav-group">{{ group.title }}</div>
          <router-link
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            active-class="active"
            :aria-label="item.label"
          >
            <span class="nav-icon" aria-hidden="true">{{ item.icon }}</span>
            <span>{{ item.label }}</span>
          </router-link>
        </template>
      </nav>
      <div class="mobile-archive-note">北京 · 2011—2017<br>317,718 条清洗成交记录</div>
    </el-drawer>
  </div>
</template>

<style scoped>
.layout { display: flex; height: 100vh; height: 100dvh; overflow: hidden; }
.sidebar {
  width: var(--sidebar-width); flex: 0 0 var(--sidebar-width);
  background:
    linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px) 0 0 / 24px 24px,
    var(--bg-sidebar);
  display: flex; flex-direction: column; color: var(--text-on-dark);
  border-right: 1px solid rgba(255,255,255,.06);
}
.brand { display: flex; align-items: center; gap: 11px; padding: 22px 18px 20px; }
.logo {
  width: 40px; height: 40px; flex: 0 0 40px; border-radius: 8px;
  background: var(--color-primary); border: 1px solid rgba(255,255,255,.16);
  color: #fff; font-family: serif; font-size: 21px; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
}
.brand-text { display: flex; flex-direction: column; line-height: 1.35; min-width: 0; }
.brand-text b { color: var(--text-on-dark); font-size: 15px; letter-spacing: .04em; }
.brand-text small { color: var(--text-on-dark-muted); font-size: 10px; letter-spacing: .08em; }
.nav { padding: 8px 10px; display: flex; flex-direction: column; gap: 3px; }
.nav-group {
  padding: 15px 13px 7px; color: var(--text-on-dark-muted);
  font-size: 10px; font-weight: 600; letter-spacing: .16em;
}
.nav-item {
  position: relative; display: flex; align-items: center; gap: 11px;
  min-height: 42px; padding: 10px 13px; border-radius: 7px;
  color: var(--text-on-dark-muted); text-decoration: none; font-size: 14px;
  transition: background .18s ease, color .18s ease;
}
.nav-item:hover { background: rgba(255,255,255,.055); color: var(--text-on-dark); }
.nav-item.active { background: rgba(255,255,255,.09); color: #fff; }
.nav-item.active::before {
  content: ''; position: absolute; left: 0; top: 9px; bottom: 9px;
  width: 3px; border-radius: 2px; background: var(--color-primary);
}
.nav-icon { width: 17px; text-align: center; color: #d8d2ca; }
.nav-item.active .nav-icon { color: #e48a78; }
.sidebar-footer {
  margin-top: auto; padding: 16px 18px 18px; font-size: 11px; line-height: 1.8;
  color: var(--text-on-dark-muted); border-top: 1px solid rgba(255,255,255,.07);
}
.archive-label { color: #fff; font-weight: 600; letter-spacing: .12em; }
.sidebar-version { margin-top: 6px; color: #8f999e; font-family: var(--font-mono); }
.main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.topbar {
  height: var(--topbar-height); flex: 0 0 var(--topbar-height);
  background: rgba(255,255,255,.88); backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border-subtle);
  display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 24px;
  position: relative; z-index: 20;
}
.topbar-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
.crumb-root { color: var(--text-muted); font-size: var(--font-13); }
.crumb-separator { color: var(--border-strong); font-size: 12px; }
.topbar-title { font-size: var(--font-14); font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.topbar-right { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; }
.model-state {
  display: flex; align-items: center; gap: 7px; padding: 5px 10px;
  border: 1px solid var(--border-subtle); border-radius: var(--radius-pill);
  background: var(--bg-surface-alt); font-size: 11px; color: var(--text-secondary);
}
.model-state b { color: var(--text-primary); font-family: var(--font-mono); font-weight: 600; }
.status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--color-success); }
.menu-trigger {
  display: none; width: 34px; height: 34px; padding: 8px; border: 1px solid var(--border-subtle);
  border-radius: 7px; background: var(--bg-card); cursor: pointer;
}
.menu-trigger span { display: block; height: 1.5px; background: var(--text-primary); margin: 4px 0; }
.mobile-nav-head { display: flex; align-items: flex-start; justify-content: space-between; background: var(--bg-sidebar); margin: -20px -20px 0; }
.mobile-nav-head .brand { padding-right: 8px; }
.drawer-close { width: 34px; height: 34px; margin: 20px 14px 0 0; border: 0; background: transparent; color: #fff; font-size: 25px; cursor: pointer; }
.mobile-nav { background: var(--bg-sidebar); margin: 0 -20px; min-height: calc(100vh - 128px); }
.mobile-archive-note { margin: 16px -20px -20px; padding: 16px 20px; background: #172026; color: var(--text-on-dark-muted); font-size: 11px; line-height: 1.8; }
.content { flex: 1; overflow: auto; scroll-behavior: smooth; }
.page-enter-active, .page-leave-active { transition: opacity .2s ease, transform .2s ease; }
.page-enter-from { opacity: 0; transform: translateY(5px); }
.page-leave-to { opacity: 0; transform: translateY(-3px); }

@media (max-width: 1024px) and (min-width: 768px) {
  .sidebar { width: var(--sidebar-compact); flex-basis: var(--sidebar-compact); }
  .brand { justify-content: center; padding: 18px 0 16px; }
  .brand-text, .nav-label, .nav-group, .sidebar-footer { display: none; }
  .nav { padding: 10px; }
  .nav-item { justify-content: center; padding: 12px 0; }
  .nav-item.active::before { left: -10px; }
  .topbar { padding: 0 16px; }
}
@media (max-width: 767px) {
  .sidebar { display: none; }
  .menu-trigger { display: block; }
  .topbar { height: 56px; flex-basis: 56px; padding: 0 12px; }
  .crumb-root, .crumb-separator { display: none; }
  .model-label, .topbar-right .el-button { display: none; }
  .model-state { padding: 4px 8px; max-width: 150px; }
  .model-state b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .content { scroll-padding-top: 8px; }
}
@media (max-width: 390px) {
  .model-state { display: none; }
  .topbar-title { font-size: 13px; }
}
@media (prefers-reduced-motion: reduce) {
  .page-enter-active, .page-leave-active { transition: none; }
}
</style>