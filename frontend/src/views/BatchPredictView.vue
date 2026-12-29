<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '../components/PageHeader.vue'
import { fetchBatchTemplate, uploadBatchPredictions } from '../api/endpoints'
import { fmtNumber } from '../utils/format'

const fileInput = ref()
const selectedFile = ref(null)
const dragActive = ref(false)
const loading = ref(false)
const result = ref(null)

const resultRows = computed(() => (result.value?.results || []).slice(0, 50))
const resultSummary = computed(() => result.value
  ? `共处理 ${result.value.total} 行，成功 ${result.value.success} 行，失败 ${result.value.failed} 行。`
  : '')

function acceptFile(file) {
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.csv')) {
    ElMessage.warning('请选择 CSV 文件')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.warning('文件不能超过 5 MB')
    return
  }
  selectedFile.value = file
  result.value = null
}

function onFileChange(event) {
  acceptFile(event.target.files?.[0])
}

function onDrop(event) {
  dragActive.value = false
  acceptFile(event.dataTransfer?.files?.[0])
}

function chooseFile() {
  fileInput.value?.click()
}

function clearFile() {
  selectedFile.value = null
  result.value = null
  if (fileInput.value) fileInput.value.value = ''
}

function formatBytes(size) {
  if (size == null) return '-'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(2)} MB`
}

async function submit() {
  if (!selectedFile.value) {
    ElMessage.warning('请先选择 CSV 文件')
    return
  }
  loading.value = true
  try {
    result.value = await uploadBatchPredictions(selectedFile.value)
    ElMessage.success(`批量估价完成：成功 ${result.value.success} 条`)
  } catch {
    result.value = null
  } finally {
    loading.value = false
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

async function downloadTemplate() {
  try {
    downloadBlob(await fetchBatchTemplate(), 'batch_prediction_template.csv')
  } catch {
    // 拦截器已提示
  }
}

function csvCell(value) {
  const text = String(value ?? '')
  return '"' + text.replaceAll('"', '""') + '"'
}

function downloadResults() {
  if (!result.value?.results?.length) {
    ElMessage.warning('没有可导出的成功结果')
    return
  }
  const headers = ['row', 'request_id', 'district_name', 'square', 'predicted_unit_price', 'predicted_total_price', 'interval_low', 'interval_high', 'model_version']
  const lines = [headers.join(',')]
  result.value.results.forEach(row => {
    const input = row.input_json || {}
    lines.push([
      row.row, row.request_id, input.district_name ?? '', input.square ?? '',
      row.predicted_unit_price, row.predicted_total_price, row.interval_low,
      row.interval_high, row.model_version
    ].map(csvCell).join(','))
  })
  downloadBlob(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), 'batch_prediction_results.csv')
}
</script>

<template>
  <div class="page">
    <PageHeader
      title="批量估价"
      description="上传 CSV，一次完成最多 200 条房源的相对行情估值与区间计算。同步处理，无需启动额外服务。"
      eyebrow="Batch · 批量计算"
    >
      <template #actions>
        <el-button @click="downloadTemplate">下载 CSV 模板</el-button>
      </template>
    </PageHeader>

    <section class="card upload-card">
      <div
        class="drop-zone" :class="{ active: dragActive }" role="button" tabindex="0"
        aria-label="选择或拖入 CSV 文件"
        @click="chooseFile" @keydown.enter="chooseFile" @keydown.space.prevent="chooseFile"
        @dragover.prevent="dragActive = true" @dragleave.prevent="dragActive = false" @drop.prevent="onDrop"
      >
        <div class="upload-icon" aria-hidden="true">⇪</div>
        <div class="upload-copy">
          <h3>拖入 CSV，或点击选择文件</h3>
          <p>UTF-8 编码 · 不超过 5 MB · 最多 200 行</p>
        </div>
        <input ref="fileInput" class="hidden-input" type="file" accept=".csv,text/csv" @change="onFileChange" />
      </div>

      <div v-if="selectedFile" class="file-summary">
        <div>
          <b>{{ selectedFile.name }}</b>
          <span>{{ formatBytes(selectedFile.size) }} · 待校验</span>
        </div>
        <el-button link type="danger" @click.stop="clearFile">移除</el-button>
      </div>

      <div class="format-note">
        <b>必填列</b>
        <span>district_name</span><span>square</span><span>market_median_unit_price</span>
      </div>
    </section>

    <div class="action-row">
      <el-button type="primary" size="large" :loading="loading" :disabled="!selectedFile" @click="submit">开始批量估价</el-button>
      <el-button size="large" :disabled="!result?.results?.length" @click="downloadResults">导出全部成功结果</el-button>
    </div>

    <template v-if="result">
      <p class="result-summary" role="status">{{ resultSummary }}</p>
      <div class="grid grid-3 mt-16">
        <div class="card metric"><span>总行数</span><b class="num">{{ result.total }}</b></div>
        <div class="card metric"><span>成功</span><b class="num success">{{ result.success }}</b></div>
        <div class="card metric"><span>失败</span><b class="num" :class="{ danger: result.failed }">{{ result.failed }}</b></div>
      </div>

      <div class="card mt-16" v-if="result.errors?.length">
        <h3 class="card-title">失败行</h3>
        <div class="error-list">
          <article v-for="row in result.errors" :key="row.row" class="error-row">
            <b>CSV 第 {{ row.row }} 行</b>
            <pre>{{ JSON.stringify(row.errors, null, 2) }}</pre>
          </article>
        </div>
      </div>

      <div class="card mt-16 table-shell" v-if="resultRows.length">
        <div class="section-head">
          <div>
            <h3 class="card-title">成功结果</h3>
            <div class="muted">页面展示前 {{ resultRows.length }} 条，导出包含全部成功结果</div>
          </div>
          <el-tag type="success" effect="plain">{{ result.success }} 条成功</el-tag>
        </div>
        <el-table class="desktop-result-table" :data="resultRows" size="small" stripe height="500">
          <el-table-column prop="row" label="行号" width="75" />
          <el-table-column label="区域" width="95"><template #default="{ row }">{{ row.input_json?.district_name || '-' }}</template></el-table-column>
          <el-table-column label="面积" width="95" align="right"><template #default="{ row }">{{ row.input_json?.square || '-' }}㎡</template></el-table-column>
          <el-table-column label="单价" width="145" align="right"><template #default="{ row }">{{ fmtNumber(Math.round(row.predicted_unit_price)) }} 元/㎡</template></el-table-column>
          <el-table-column label="总价" width="125" align="right"><template #default="{ row }">{{ fmtNumber(row.predicted_total_price) }} 万</template></el-table-column>
          <el-table-column label="80% 校准区间" min-width="200"><template #default="{ row }">{{ fmtNumber(row.interval_low) }} – {{ fmtNumber(row.interval_high) }} 元/㎡</template></el-table-column>
          <el-table-column prop="model_version" label="模型" width="150" />
        </el-table>
        <div class="mobile-result-list">
          <article v-for="row in resultRows" :key="row.request_id" class="batch-result-card">
            <div class="batch-card-head"><b>CSV 第 {{ row.row }} 行 · {{ row.input_json?.district_name || '-' }}</b><span>{{ row.input_json?.square || '-' }} ㎡</span></div>
            <div class="batch-price num">{{ fmtNumber(Math.round(row.predicted_unit_price)) }} <small>元/㎡</small></div>
            <div class="batch-meta">总价 {{ fmtNumber(row.predicted_total_price) }} 万 · 区间 {{ fmtNumber(row.interval_low) }}–{{ fmtNumber(row.interval_high) }}</div>
          </article>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.upload-card { padding: 18px; }
.drop-zone {
  display: flex; align-items: center; gap: 16px; padding: 24px; border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md); background: var(--bg-surface-alt); cursor: pointer;
  transition: border-color .2s ease, background .2s ease;
}
.drop-zone:hover, .drop-zone.active { border-color: var(--color-primary); background: var(--color-primary-soft); }
.upload-icon {
  width: 48px; height: 48px; flex: 0 0 48px; border-radius: 10px; display: grid; place-items: center;
  background: var(--color-primary); color: #fff; font-size: 24px;
}
.upload-copy h3 { margin: 0 0 5px; font-size: 15px; }
.upload-copy p { margin: 0; color: var(--text-secondary); font-size: 12px; }
.hidden-input { display: none; }
.file-summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; padding: 10px 12px; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 7px; }
.file-summary div { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.file-summary b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
.file-summary span { color: var(--text-muted); font-size: 11px; }
.format-note { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin-top: 12px; color: var(--text-muted); font-size: 11px; }
.format-note b { color: var(--text-secondary); }
.format-note span { padding: 3px 6px; background: var(--bg-surface-muted); border-radius: 4px; font-family: var(--font-mono); }
.action-row { display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
.result-summary { margin: 14px 0 0; color: var(--text-secondary); font-size: 12px; }
.metric { padding: 18px 20px; display: flex; flex-direction: column; gap: 7px; }
.metric span { color: var(--text-muted); font-size: 11px; }
.metric b { font-size: 28px; color: var(--color-primary); }
.metric b.success { color: var(--color-success); }
.metric b.danger { color: var(--color-danger); }
.error-list { display: flex; flex-direction: column; gap: 9px; }
.error-row { padding: 11px 12px; border-left: 3px solid var(--color-danger); border-radius: 0 6px 6px 0; background: var(--color-danger-soft); }
.error-row b { font-size: 12px; color: var(--color-danger); }
.error-row pre { margin: 6px 0 0; white-space: pre-wrap; color: var(--text-primary); font-size: 11px; line-height: 1.55; }
.mobile-result-list { display: none; }
.batch-result-card { padding: 13px; border: 1px solid var(--border-subtle); border-radius: 7px; }
.batch-card-head { display: flex; justify-content: space-between; gap: 10px; color: var(--text-secondary); font-size: 11px; }
.batch-card-head b { color: var(--text-primary); font-size: 12px; }
.batch-price { margin: 10px 0 4px; color: var(--color-primary); font-size: 24px; font-weight: 700; }
.batch-price small { color: var(--text-secondary); font-size: 10px; font-family: var(--font-sans); }
.batch-meta { color: var(--text-secondary); font-size: 10px; line-height: 1.55; }
@media (max-width: 760px) {
  .drop-zone { align-items: flex-start; padding: 18px; }
  .action-row :deep(.el-button) { flex: 1; }
  .desktop-result-table { display: none; }
  .mobile-result-list { display: flex; flex-direction: column; gap: 9px; margin-top: 14px; }
}
</style>