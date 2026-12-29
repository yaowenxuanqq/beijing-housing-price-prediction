<script setup>
import { computed, onMounted, ref } from 'vue'
import ChartCard from '../components/ChartCard.vue'
import PageHeader from '../components/PageHeader.vue'
import BaseChart from '../components/BaseChart.vue'
import { fetchCurrentModel, fetchModelMetrics } from '../api/endpoints'
import { useAsync } from '../composables/useAsync'
import { fmtNumber, fmtR2, fmtPct } from '../utils/format'
import { chartPalette } from '../utils/echartsTheme'

const experiment = ref('ES3_time_ratio')
const modelInfo = ref(null)
const { data: metrics, loading, run: loadMetrics } = useAsync(fetchModelMetrics)

const experiments = [
  { value: 'ES1_random_logtotal', label: 'ES-1 随机 + 总价' },
  { value: 'ES2_time_logtotal', label: 'ES-2 时序 + 总价' },
  { value: 'ES3_time_ratio', label: 'ES-3 时序 + ratio（部署）' },
  { value: 'ES4_random_ratio', label: 'ES-4 随机 + ratio（对照）' }
]

const modelNames = { baseline: '朴素基线', linear: '线性回归', tree: '决策树', rf: '随机森林', xgboost: 'XGBoost', mlp: 'MLP' }

const experimentMeta = computed(() => {
  if (experiment.value === 'ES2_time_logtotal') {
    return {
      type: 'warning',
      title: 'ES-2 的负 R² 属于预期结果',
      description: '该实验不使用当期行情中位价。时间外推时价格水平发生漂移，树模型无法外推，因此负 R² 说明绝对价格外推失败，而不是代码实现错误。'
    }
  }
  if (experiment.value === 'ES4_random_ratio') {
    return {
      type: 'info',
      title: 'ES-4 仅作乐观上界对照',
      description: '随机划分会让测试集包含与训练期相同的年份。该结果不能代表真实时间外推能力，也未纳入调参范围。'
    }
  }
  return null
})

onMounted(async () => {
  loadMetrics()
  try {
    modelInfo.value = await fetchCurrentModel()
  } catch {
    modelInfo.value = null
  }
})

const baseExp = computed(() => metrics.value?.baseline?.experiments?.find(e => e.experiment === experiment.value))

const maeDisplay = (row) => row.mae_unit_price ?? row.mae
const noTunedData = computed(() => tunedRows.value.length === 0)
const bestBaseR2 = computed(() => Math.max(...baseRows.value.filter(r => r.model !== '朴素基线').map(r => r.r2_unit)))
const bestTunedR2 = computed(() => Math.max(...tunedRows.value.map(r => r.r2_unit)))
const baselineByModel = computed(() => Object.fromEntries(baseRows.value.map(r => [r.model, r.r2_unit])))

function deltaFor(row) {
  const b = baselineByModel.value[row.model]
  return b == null ? null : row.r2_unit - b
}
function deltaText(row) {
  const d = deltaFor(row)
  if (d == null) return '—'
  return (d >= 0 ? '↑ +' : '↓ ') + (d * 100).toFixed(2) + ' pp'
}
function deltaClass(row) {
  const d = deltaFor(row)
  return d == null ? '' : (d >= 0 ? 'up' : 'down')
}

const baseRows = computed(() => {
  const e = baseExp.value
  if (!e) return []
  return Object.entries(e.models).map(([k, v]) => ({ model: modelNames[k] || k, ...v, isBaseline: k === 'baseline' }))
})

const tunedRows = computed(() => {
  const list = metrics.value?.tuned?.experiments || []
  return list.filter(e => e.metrics[experiment.value]).map(e => ({
    model: modelNames[e.model] || e.model,
    ...e.metrics[experiment.value]
  }))
})

const compareOption = computed(() => {
  const base = baseRows.value.filter(r => !r.isBaseline)
  const tuned = tunedRows.value
  return {
    toolbox: { right: 4, top: 0, feature: { saveAsImage: { title: '保存图片', pixelRatio: 2, backgroundColor: '#ffffff' } } },
    grid: { left: 50, right: 20, top: 48, bottom: 28 },
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    xAxis: { type: 'category', data: base.map(r => r.model) },
    yAxis: { type: 'value', min: -0.6, max: 1, name: 'R²（单价）' },
    series: [
      { name: '基线参数', type: 'bar', data: base.map(r => r.r2_unit), itemStyle: { color: '#d8cbbd', borderRadius: [4, 4, 0, 0] } },
      { name: '调参后', type: 'bar', data: base.map(r => {
          const t = tuned.find(x => x.model === r.model)
          return t ? t.r2_unit : null
        }), itemStyle: { color: chartPalette.primary, borderRadius: [4, 4, 0, 0] } }
    ]
  }
})


const runtimeOption = computed(() => {
  const daily = modelInfo.value?.runtime?.recent_daily || []
  return {
    grid: { left: 46, right: 48, top: 34, bottom: 32 },
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    xAxis: { type: 'category', data: daily.map(x => x.date.slice(5)) },
    yAxis: [
      { type: 'value', name: '次数', minInterval: 1 },
      { type: 'value', name: 'ms', axisLabel: { formatter: v => Math.round(v) } }
    ],
    series: [
      { name: '估价次数', type: 'bar', data: daily.map(x => x.count), barWidth: 16, itemStyle: { color: chartPalette.primary, borderRadius: [4, 4, 0, 0] } },
      { name: '平均耗时', type: 'line', yAxisIndex: 1, data: daily.map(x => x.avg_duration_ms), symbolSize: 6, lineStyle: { color: chartPalette.warning }, itemStyle: { color: chartPalette.warning } }
    ]
  }
})

const stability = computed(() => metrics.value?.stability)
const runtimeDaily = computed(() => modelInfo.value?.runtime?.recent_daily || [])
const runtimeHasActivity = computed(() => runtimeDaily.value.some(item => Number(item.count || 0) > 0))
const runtimeSummary = computed(() => {
  const total = runtimeDaily.value.reduce((sum, item) => sum + Number(item.count || 0), 0)
  return runtimeDaily.value.length ? `近 ${runtimeDaily.value.length} 天共完成 ${fmtNumber(total)} 次估价；柱形为次数，折线为平均耗时。` : '近期暂无估价请求。'
})
</script>

<template>
  <div class="page">
    <PageHeader
      title="模型实验对比"
      description="统一使用还原后的单价 R² 比较模型，兼顾基线、调参、时间外推与部署口径。"
      eyebrow="Models · 实验评估"
    >
      <template #actions>
        <el-tag type="info" effect="plain" round>主指标：单价 R²</el-tag>
      </template>
    </PageHeader>

    <section v-if="modelInfo" class="model-status card mt-16">
      <div class="status-main">
        <div class="status-orb" :class="{ ready: modelInfo.ready }"></div>
        <div>
          <div class="status-title">{{ modelInfo.ready ? '模型服务就绪' : '模型服务未就绪' }}</div>
          <div class="muted">{{ modelInfo.model?.model_class }} · {{ modelInfo.model?.n_estimators }} 棵树 · {{ modelInfo.model?.feature_count }} 个特征</div>
        </div>
      </div>
      <div class="status-grid">
        <div><span>模型版本</span><b>{{ modelInfo.model?.model_version || '-' }}</b></div>
        <div><span>累计估价</span><b class="num">{{ fmtNumber(modelInfo.runtime?.prediction_count || 0) }} 次</b></div>
        <div><span>平均耗时</span><b class="num">{{ modelInfo.runtime?.avg_duration_ms == null ? '-' : Number(modelInfo.runtime.avg_duration_ms).toFixed(0) + ' ms' }}</b></div>
        <div><span>近 7 天</span><b class="num">{{ fmtNumber(modelInfo.runtime?.prediction_count_7d || 0) }} 次</b></div>
        <div><span>P95 耗时</span><b class="num">{{ modelInfo.runtime?.latency_p95_ms == null ? '-' : Number(modelInfo.runtime.latency_p95_ms).toFixed(0) + ' ms' }}</b></div>
        <div><span>文件指纹</span><b class="mono">{{ modelInfo.model?.model_sha256 ? modelInfo.model.model_sha256.slice(0, 12) : '-' }}</b></div>
      </div>
    </section>
    <ChartCard v-if="modelInfo && runtimeHasActivity" title="近 7 天估价运行趋势" :summary="runtimeSummary" :loading="!modelInfo" :empty="!runtimeDaily.length" class="mt-16">
      <BaseChart :option="runtimeOption" height="250px" aria-label="近七天估价次数与平均耗时趋势图" />
    </ChartCard>
    <div v-if="modelInfo && !runtimeHasActivity" class="card runtime-empty mt-16">
      <div>
        <h3 class="card-title">近 7 天估价运行趋势</h3>
        <p>{{ runtimeSummary }}</p>
      </div>
      <el-tag type="info" effect="plain">暂无近期请求</el-tag>
    </div>
    <div class="toolbar card">
      <el-radio-group v-model="experiment" class="experiment-switch" aria-label="选择模型实验">
        <el-radio-button v-for="e in experiments" :key="e.value" :value="e.value">{{ e.label }}</el-radio-button>
      </el-radio-group>
    </div>

    <el-alert
      v-if="experimentMeta"
      class="experiment-note mt-16"
      :type="experimentMeta.type"
      :title="experimentMeta.title"
      :description="experimentMeta.description"
      :closable="false"
      show-icon
    />

    <div class="grid grid-2 models-grid mt-16" v-loading="loading">
      <section class="card table-shell">
        <h3 class="card-title">基线参数结果</h3>
        <el-table :data="baseRows" stripe size="small" height="330">
          <el-table-column label="模型" width="120">
            <template #default="{ row }">
              {{ row.model }}
              <el-tag v-if="row.model !== '朴素基线' && row.r2_unit === bestBaseR2" size="small" type="warning" effect="plain" class="best-tag">{{ experiment === 'ES3_time_ratio' && row.model === '随机森林' ? '部署模型' : '本组最优' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="R²（单价）" width="110" align="right">
            <template #default="{ row }">{{ fmtR2(row.r2_unit) }}</template>
          </el-table-column>
          <el-table-column label="MAE（元/㎡）" width="120" align="right">
            <template #default="{ row }">{{ fmtNumber(Math.round(maeDisplay(row))) }}</template>
          </el-table-column>
          <el-table-column label="MAPE" align="right">
            <template #default="{ row }">{{ fmtPct(row.mape_pct) }}</template>
          </el-table-column>
        </el-table>
      </section>

      <section class="card table-shell">
        <h3 class="card-title">调参后结果</h3>
        <el-empty v-if="noTunedData" description="该实验未纳入调参范围（ES-4 仅作对照）" :image-size="70" />
        <el-table v-else :data="tunedRows" stripe size="small" height="330">
          <el-table-column label="模型" width="120">
            <template #default="{ row }">
              {{ row.model }}
              <el-tag v-if="row.r2_unit === bestTunedR2" size="small" type="warning" effect="plain" class="best-tag">{{ experiment === 'ES3_time_ratio' && row.model === '随机森林' ? '部署模型' : '本组最优' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="R²（单价）" width="100" align="right">
            <template #default="{ row }">{{ fmtR2(row.r2_unit) }}</template>
          </el-table-column>
          <el-table-column label="相对基线" width="110" align="right">
            <template #default="{ row }"><span :class="deltaClass(row)">{{ deltaText(row) }}</span></template>
          </el-table-column>
          <el-table-column label="MAE（元/㎡）" width="110" align="right">
            <template #default="{ row }">{{ fmtNumber(Math.round(maeDisplay(row))) }}</template>
          </el-table-column>
          <el-table-column label="MAPE" align="right">
            <template #default="{ row }">{{ fmtPct(row.mape_pct) }}</template>
          </el-table-column>
        </el-table>
      </section>
    </div>

    <ChartCard title="基线 vs 调参（R² 单价）" summary="比较同一实验下各模型调参前后的单价 R²；部署模型以 ES-3 时序 ratio 口径为准。" :loading="loading" :empty="!baseRows.length" class="mt-16">
      <BaseChart :option="compareOption" height="340px" aria-label="各模型基线参数与调参后的单价 R 方对比图" />
    </ChartCard>

    <div class="card mt-16 stability" v-if="stability">
      <div>
        <div class="muted">部署模型 · 3 种子稳定性</div>
        <div class="big num">{{ fmtR2(stability.r2_mean) }} <span class="pm">± {{ stability.r2_std.toFixed(4) }}</span></div>
        <div class="muted">单价 MAE {{ fmtNumber(Math.round(stability.mae_mean)) }} ± {{ Math.round(stability.mae_std) }} 元/㎡</div>
      </div>
      <div class="model-tag">
        <el-tag type="success" effect="plain">{{ stability.model }}</el-tag>
        <el-tag type="info" effect="plain" style="margin-left: 8px">ratio 口径</el-tag>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toolbar { padding: 12px 16px; overflow-x: auto; }
.experiment-switch { display: flex; flex-wrap: nowrap; }
.experiment-note { border-radius: var(--radius-md); }
.stability { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.big { font-size: 30px; font-weight: 700; color: var(--color-primary); margin: 4px 0; }
.pm { font-size: 15px; color: var(--text-secondary); font-weight: 500; }
.up { color: var(--color-success); font-weight: 650; }
.down { color: var(--color-danger); font-weight: 650; }
.best-tag { margin-left: 4px; }
.model-status { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
.status-main { display: flex; align-items: center; gap: 12px; }
.status-orb { width: 11px; height: 11px; border-radius: 50%; background: var(--color-warning); box-shadow: 0 0 0 5px var(--color-warning-soft); }
.status-orb.ready { background: var(--color-success); box-shadow: 0 0 0 5px var(--color-success-soft); }
.status-title { font-size: 14px; font-weight: 650; margin-bottom: 3px; }
.status-grid { display: flex; gap: 22px; flex-wrap: wrap; }
.status-grid > div { display: flex; flex-direction: column; gap: 3px; }
.status-grid span { font-size: 11px; color: var(--text-muted); }
.status-grid b { font-size: 13px; }
.mono { font-family: var(--font-mono); }
.runtime-empty { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.runtime-empty p { margin: 0; color: var(--text-secondary); font-size: 12px; }
@media (max-width: 1180px) { .models-grid { grid-template-columns: 1fr; } }
@media (max-width: 767px) {
  .toolbar { overflow: visible; }
  .experiment-switch { display: grid; grid-template-columns: 1fr; width: 100%; gap: 6px; }
  .experiment-switch :deep(.el-radio-button) { width: 100%; }
  .experiment-switch :deep(.el-radio-button__inner) { width: 100%; border: 1px solid var(--border-normal); border-radius: 7px; text-align: left; box-shadow: none; }
  .experiment-switch :deep(.el-radio-button.is-active .el-radio-button__inner) { border-color: var(--color-primary); }
  .status-grid { display: grid; grid-template-columns: 1fr 1fr; width: 100%; gap: 14px; }
  .best-tag { margin: 3px 0 0; }
}
</style>
