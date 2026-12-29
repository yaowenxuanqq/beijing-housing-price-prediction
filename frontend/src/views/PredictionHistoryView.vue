<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '../components/PageHeader.vue'
import { fetchPredictionExport, fetchPredictionHistory } from '../api/endpoints'
import { fmtNumber } from '../utils/format'

const loading = ref(false)
const loadError = ref(false)
const rows = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const drawer = ref(false)
const detail = ref(null)
const exporting = ref(false)
const filters = reactive({ model_version: '', source: '', date_from: '', date_to: '' })

const sourceNames = { single: '单条估价', explain: '可解释估价', scenario: '情景对比', batch: '批量估价' }
const sourceTypes = { single: 'primary', explain: 'success', scenario: 'warning', batch: 'info' }

function queryParams() {
  const params = { page: page.value, page_size: pageSize.value }
  Object.entries(filters).forEach(([key, value]) => { if (value) params[key] = value })
  return params
}

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const data = await fetchPredictionHistory(queryParams())
    rows.value = data.results || []
    total.value = data.count || 0
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  load()
}

function reset() {
  Object.assign(filters, { model_version: '', source: '', date_from: '', date_to: '' })
  page.value = 1
  load()
}

function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function setRecentRange(days) {
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - (days - 1))
  filters.date_from = formatDate(start)
  filters.date_to = formatDate(end)
  search()
}

function openDetail(row) {
  detail.value = row
  drawer.value = true
}

async function copyId(value) {
  if (!value) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      textarea.remove()
    }
    ElMessage.success('请求编号已复制')
  } catch {
    ElMessage.warning('复制失败，请手动选择编号')
  }
}

async function exportCsv() {
  exporting.value = true
  try {
    const params = {}
    Object.entries(filters).forEach(([key, value]) => { if (value) params[key] = value })
    const blob = await fetchPredictionExport(params)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'prediction_history.csv'
    link.click()
    URL.revokeObjectURL(url)
    ElMessage.success('预测记录已导出')
  } finally {
    exporting.value = false
  }
}

function shortId(value) {
  return value ? String(value).slice(0, 8) : '-'
}

function formatTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '-'
}

function openRowKeydown(event, row) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openDetail(row)
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <PageHeader
      title="预测记录"
      description="查看每次估价的可追溯记录，核对模型版本、价格区间与推理耗时。"
      eyebrow="History · 估价审计"
    >
      <template #actions>
        <el-tag type="info" effect="plain" round>共 {{ fmtNumber(total) }} 条</el-tag>
        <el-button type="primary" :loading="exporting" @click="exportCsv">导出 CSV</el-button>
      </template>
    </PageHeader>

    <section class="card filter-bar">
      <div class="filter-fields">
        <el-input v-model="filters.model_version" clearable placeholder="模型版本" />
        <el-select v-model="filters.source" clearable placeholder="记录来源">
          <el-option label="单条估价" value="single" />
          <el-option label="可解释估价" value="explain" />
          <el-option label="情景对比" value="scenario" />
          <el-option label="批量估价" value="batch" />
        </el-select>
        <el-date-picker v-model="filters.date_from" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" />
        <el-date-picker v-model="filters.date_to" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" />
      </div>
      <div class="filter-actions">
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
      <div class="quick-ranges" aria-label="快捷日期筛选">
        <span>快捷范围</span>
        <el-button link type="primary" @click="setRecentRange(7)">最近 7 天</el-button>
        <el-button link type="primary" @click="setRecentRange(30)">最近 30 天</el-button>
      </div>
    </section>

    <div v-if="loadError" class="card error-banner mt-16">
      预测记录加载失败。
      <el-button size="small" type="primary" link @click="load">重新加载</el-button>
    </div>

    <section class="card mt-16 table-shell" aria-label="预测记录列表">
      <el-table class="desktop-history-table" :data="rows" v-loading="loading" stripe height="580" style="cursor: pointer" @row-click="openDetail">
        <el-table-column label="请求编号" width="120">
          <template #default="{ row }"><button class="request-id" type="button" title="复制完整编号" @click.stop="copyId(row.request_id)">{{ shortId(row.request_id) }}</button></template>
        </el-table-column>
        <el-table-column label="时间" width="170"><template #default="{ row }">{{ formatTime(row.created_at) }}</template></el-table-column>
        <el-table-column label="来源" width="105"><template #default="{ row }"><el-tag size="small" :type="sourceTypes[row.source] || 'info'" effect="plain">{{ sourceNames[row.source] || row.source }}</el-tag></template></el-table-column>
        <el-table-column label="区域" width="95"><template #default="{ row }">{{ row.input_json?.district_name || '-' }}</template></el-table-column>
        <el-table-column label="面积" width="90" align="right"><template #default="{ row }">{{ row.input_json?.square || '-' }}㎡</template></el-table-column>
        <el-table-column label="预测单价" width="125" align="right"><template #default="{ row }">{{ fmtNumber(Math.round(row.predicted_unit_price || 0)) }} 元/㎡</template></el-table-column>
        <el-table-column label="预测总价" width="110" align="right"><template #default="{ row }">{{ fmtNumber(row.predicted_total_price) }} 万</template></el-table-column>
        <el-table-column label="校准区间" min-width="210"><template #default="{ row }">{{ fmtNumber(row.interval_low) }} – {{ fmtNumber(row.interval_high) }} 元/㎡</template></el-table-column>
        <el-table-column label="模型" width="150" prop="model_version" />
        <el-table-column label="耗时" width="90" align="right"><template #default="{ row }">{{ row.duration_ms == null ? '-' : Number(row.duration_ms).toFixed(0) + ' ms' }}</template></el-table-column>
      </el-table>

      <div v-if="!loading && rows.length" class="mobile-history-list">
        <article v-for="row in rows" :key="row.request_id" class="history-card" role="button" tabindex="0" @click="openDetail(row)" @keydown="openRowKeydown($event, row)">
          <div class="history-card-head">
            <span>{{ formatTime(row.created_at) }}</span>
            <el-tag size="small" :type="sourceTypes[row.source] || 'info'" effect="plain">{{ sourceNames[row.source] || row.source }}</el-tag>
          </div>
          <div class="history-price num">{{ fmtNumber(Math.round(row.predicted_unit_price || 0)) }} <small>元/㎡</small></div>
          <div class="history-meta">{{ row.input_json?.district_name || '-' }} · {{ row.input_json?.square || '-' }} ㎡ · {{ fmtNumber(row.predicted_total_price) }} 万</div>
          <div class="history-foot"><span>耗时 {{ row.duration_ms == null ? '-' : Number(row.duration_ms).toFixed(0) + ' ms' }}</span><span class="mono">{{ shortId(row.request_id) }}</span></div>
        </article>
      </div>
      <p class="table-scroll-note">表格可左右滑动查看完整字段。</p>

      <div class="pager">
        <el-pagination
          v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[20, 50, 100]"
          :total="total" layout="total, sizes, prev, pager, next, jumper"
          @current-change="load" @size-change="() => { page = 1; load() }"
        />
      </div>
    </section>

    <el-drawer v-model="drawer" title="预测记录详情" size="min(480px, 100vw)">
      <template v-if="detail">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="请求编号">
            <button class="request-id full" type="button" title="复制完整编号" @click="copyId(detail.request_id)">{{ detail.request_id }}</button>
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ formatTime(detail.created_at) }}</el-descriptions-item>
          <el-descriptions-item label="记录来源">{{ sourceNames[detail.source] || detail.source }}</el-descriptions-item>
          <el-descriptions-item label="批次编号"><span class="mono">{{ detail.batch_id || '-' }}</span></el-descriptions-item>
          <el-descriptions-item label="模型版本">{{ detail.model_version }}</el-descriptions-item>
          <el-descriptions-item label="预测单价">{{ fmtNumber(detail.predicted_unit_price) }} 元/㎡</el-descriptions-item>
          <el-descriptions-item label="预测总价">{{ fmtNumber(detail.predicted_total_price) }} 万元</el-descriptions-item>
          <el-descriptions-item label="校准区间">{{ fmtNumber(detail.interval_low) }} – {{ fmtNumber(detail.interval_high) }} 元/㎡</el-descriptions-item>
          <el-descriptions-item label="区间方法">{{ detail.interval_method || '-' }}</el-descriptions-item>
          <el-descriptions-item label="推理耗时">{{ detail.duration_ms == null ? '-' : Number(detail.duration_ms).toFixed(0) + ' ms' }}</el-descriptions-item>
        </el-descriptions>
        <h4 class="json-title">输入特征</h4>
        <pre class="json-block">{{ JSON.stringify(detail.input_json, null, 2) }}</pre>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped>
.filter-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 14px 16px; }
.filter-fields { display: grid; grid-template-columns: minmax(140px, 1.2fr) minmax(120px, .8fr) minmax(135px, 1fr) minmax(135px, 1fr); gap: 9px; flex: 1; min-width: 560px; }
.filter-fields :deep(.el-input), .filter-fields :deep(.el-select), .filter-fields :deep(.el-date-editor) { width: 100%; }
.filter-actions { display: flex; gap: 8px; }
.quick-ranges { display: flex; align-items: center; gap: 2px; width: 100%; border-top: 1px solid var(--border-subtle); padding-top: 9px; }
.quick-ranges > span { margin-right: 7px; color: var(--text-muted); font-size: 10px; }
.pager { display: flex; justify-content: flex-end; padding-top: 14px; }
.mono { font-family: var(--font-mono); font-size: 12px; }
.request-id { padding: 0; border: 0; background: transparent; color: var(--color-info); font-family: var(--font-mono); font-size: 12px; cursor: pointer; text-align: left; }
.request-id:hover { color: var(--color-primary); text-decoration: underline; text-underline-offset: 3px; }
.request-id.full { overflow-wrap: anywhere; }
.json-title { margin: 20px 0 8px; font-size: 13px; }
.json-block { padding: 12px; border-radius: 7px; background: var(--bg-surface-alt); color: var(--text-primary); font-size: 12px; line-height: 1.6; overflow: auto; }
.mobile-history-list { display: none; }
.history-card { padding: 13px; border: 1px solid var(--border-subtle); border-radius: 7px; }
.history-card-head, .history-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--text-muted); font-size: 10px; }
.history-price { margin: 10px 0 4px; color: var(--color-primary); font-size: 24px; font-weight: 700; }
.history-price small { color: var(--text-secondary); font-family: var(--font-sans); font-size: 10px; }
.history-meta { color: var(--text-secondary); font-size: 11px; line-height: 1.55; }
.history-foot { margin-top: 9px; padding-top: 8px; border-top: 1px solid var(--border-subtle); }
@media (max-width: 900px) {
  .filter-bar { align-items: stretch; flex-direction: column; }
  .filter-fields { min-width: 0; grid-template-columns: 1fr 1fr; }
  .filter-actions { justify-content: flex-end; }
}
@media (max-width: 767px) {
  .desktop-history-table { display: none; }
  .mobile-history-list { display: flex; flex-direction: column; gap: 9px; }
  .filter-fields { grid-template-columns: 1fr; }
  .filter-actions :deep(.el-button) { flex: 1; }
  .quick-ranges { flex-wrap: wrap; }
}
</style>