<script setup>
import { computed, onMounted, ref } from 'vue'
import ChartCard from '../components/ChartCard.vue'
import PageHeader from '../components/PageHeader.vue'
import BaseChart from '../components/BaseChart.vue'
import { fetchCorrelation, fetchDistribution, fetchImportance } from '../api/endpoints'
import { fmtNumber } from '../utils/format'
import { chartPalette } from '../utils/echartsTheme'

const loading = ref(true)
const distError = ref(false)
const corrError = ref(false)
const importanceError = ref(false)
const dist = ref(null)
const corr = ref(null)
const importance = ref([])
const showAllImportance = ref(false)

const failedLabels = computed(() => [
  distError.value && '分布与散点',
  corrError.value && '相关性',
  importanceError.value && '特征重要性'
].filter(Boolean))

async function load() {
  loading.value = true
  distError.value = false
  corrError.value = false
  importanceError.value = false

  const [distResult, corrResult, importanceResult] = await Promise.allSettled([
    fetchDistribution(), fetchCorrelation(), fetchImportance()
  ])

  if (distResult.status === 'fulfilled') dist.value = distResult.value
  else distError.value = true

  if (corrResult.status === 'fulfilled') corr.value = corrResult.value
  else corrError.value = true

  if (importanceResult.status === 'fulfilled') importance.value = importanceResult.value
  else importanceError.value = true

  loading.value = false
}

const featureNames = {
  unit_price: '单价', total_price: '总价', square: '面积', rooms: '卧室', halls: '客厅',
  bathrooms: '卫生间', total_floors: '总层数', house_age: '房龄', construction_year: '建成年份',
  ladder_ratio: '梯户比', community_average: '小区均价', lng: '经度', lat: '纬度',
  dist_to_center: '距市中心', district_name: '区域', subway: '地铁', building_type: '建筑类型',
  floor_position: '楼层位置', renovation: '装修', building_structure: '建筑结构', elevator: '电梯',
  five_years: '满五年', kitchen: '厨房'
}
function featureLabel(name) { return featureNames[name] || name }
onMounted(load)

const toolbox = {
  right: 4, top: 0,
  feature: { saveAsImage: { title: '保存图片', pixelRatio: 2, backgroundColor: '#ffffff' } }
}

const histOption = computed(() => {
  const bins = dist.value?.histogram?.bins || []
  const counts = dist.value?.histogram?.counts || []
  const labels = counts.map((_, i) => ((bins[i] + bins[i + 1]) / 2).toFixed(0))
  return {
    toolbox,
    grid: { left: 50, right: 20, top: 30, bottom: 36 },
    tooltip: { trigger: 'axis', formatter: p => `总价约 ${p[0].name} 万<br/>房源数：${fmtNumber(p[0].value)}` },
    xAxis: { type: 'category', data: labels, axisLabel: { fontSize: 10, interval: 4 } },
    yAxis: { type: 'value' },
    series: [{ type: 'bar', data: counts, barWidth: '82%', itemStyle: { color: chartPalette.primary, borderRadius: [3, 3, 0, 0] } }]
  }
})

const scatterOption = computed(() => ({
  toolbox,
  grid: { left: 56, right: 24, top: 30, bottom: 42 },
  tooltip: { formatter: p => `${p.data[0]}㎡ / ${fmtNumber(p.data[1])}万` },
  xAxis: { type: 'value', name: '面积（㎡）' },
  yAxis: { type: 'value', name: '总价（万元）' },
  series: [{
    type: 'scatter', symbolSize: 5, data: (dist.value?.scatter || []).map(r => [r.square, r.total_price]),
    itemStyle: { color: 'rgba(181,71,50,.42)' }
  }]
}))

const corrOption = computed(() => {
  const fields = corr.value?.fields || []
  const matrix = corr.value?.matrix || []
  const data = []
  matrix.forEach((row, i) => row.forEach((v, j) => data.push([j, i, Number(v.toFixed(2))])))
  return {
    toolbox,
    grid: { left: 90, right: 20, top: 28, bottom: 70 },
    tooltip: { formatter: p => `${featureLabel(fields[p.data[0]])} ~ ${featureLabel(fields[p.data[1]])}: ${p.data[2]}` },
    xAxis: { type: 'category', data: fields.map(featureLabel), axisLabel: { rotate: 45, fontSize: 10 } },
    yAxis: { type: 'category', data: fields.map(featureLabel), axisLabel: { fontSize: 10 } },
    visualMap: { min: -1, max: 1, calculable: true, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 80, inRange: { color: ['#285f73', '#ffffff', '#b54732'] } },
    series: [{ type: 'heatmap', data, label: { show: false }, emphasis: { itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0,0,0,.3)' } } }]
  }
})

const impOption = computed(() => {
  const list = showAllImportance.value ? importance.value : importance.value.slice(0, 8)
  const rows = [...list].reverse()
  return {
    toolbox,
    grid: { left: 120, right: 60, top: 28, bottom: 24 },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: rows.map(r => featureLabel(r.feature)), axisLabel: { fontSize: 11 } },
    tooltip: { trigger: 'axis', formatter: p => `${p[0].name}: ${p[0].value}` },
    series: [{ type: 'bar', data: rows.map(r => r.importance), barWidth: 13, itemStyle: { color: chartPalette.info, borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', fontSize: 10, formatter: p => p.value } }]
  }
})
</script>

<template>
  <div class="page">
    <PageHeader
      title="可视化分析"
      description="从价格分布、面积关系、特征相关性与模型重要性四个视角理解北京二手房市场。"
      eyebrow="Analysis · 探索分析"
    >
      <template #actions>
        <el-tag type="info" effect="plain" round>相关性抽样 2 万行</el-tag>
      </template>
    </PageHeader>

    <div v-if="failedLabels.length" class="card error-banner">
      部分数据加载失败：{{ failedLabels.join('、') }}。其他图表仍可查看。
      <el-button size="small" type="primary" link @click="load">重试</el-button>
    </div>

    <div class="grid grid-2 analysis-grid">
      <ChartCard title="总价分布" summary="观察成交总价的集中区间与长尾；柱高表示落入该价格区间的房源数量。" :loading="loading" :error="distError" :empty="!dist?.histogram?.counts?.length"
                 @retry="load">
        <BaseChart :option="histOption" height="320px" aria-label="北京二手房成交总价分布直方图" />
      </ChartCard>
      <ChartCard title="面积与总价关系（抽样 3000）" summary="点越靠右上表示面积越大、总价越高；分散程度反映相同面积下价格差异。" :loading="loading" :error="distError"
                 :empty="!dist?.scatter?.length" @retry="load">
        <BaseChart :option="scatterOption" height="320px" aria-label="北京二手房面积与总价关系散点图" />
      </ChartCard>
      <ChartCard title="特征相关性矩阵" summary="颜色表示相关系数方向和强度；单价、总价、小区均价是泄漏字段，仅用于探索展示。" :loading="loading" :error="corrError" :empty="!corr?.matrix?.length"
                 @retry="load">
        <div v-if="corr?.leakage_fields" class="leakage-note">
          <el-tag size="small" type="warning" effect="plain">泄漏字段</el-tag>
          <span>{{ corr.leakage_fields.join(' / ') }} 不参与建模</span>
        </div>
        <BaseChart :option="corrOption" height="420px" aria-label="北京二手房特征相关性矩阵热力图" />
      </ChartCard>
      <ChartCard title="特征重要性（部署模型）" summary="数值越高，该特征对部署随机森林模型分裂与预测的贡献越大，不代表因果关系。" :loading="loading" :error="importanceError"
                 :empty="!importance.length" @retry="load">
        <template #extra>
          <el-button v-if="importance.length > 8" size="small" link type="primary"
                     @click="showAllImportance = !showAllImportance">
            {{ showAllImportance ? '收起' : `展开全部（${importance.length}）` }}
          </el-button>
        </template>
        <BaseChart :option="impOption" height="420px" :aria-label="`部署模型特征重要性条形图，当前展示 ${showAllImportance ? importance.length : Math.min(8, importance.length)} 项`" />
      </ChartCard>
    </div>

    <div class="card mt-16 note-card">
      <b>说明：</b>相关性矩阵中的单价、总价、小区均价为<b>泄漏字段</b>，仅用于探索性分析，建模时已排除；
      相关性基于随机抽样 2 万行计算并在进程内缓存。
    </div>
  </div>
</template>

<style scoped>
.note-card { font-size: 12px; color: var(--text-secondary); padding: 12px 18px; line-height: 1.7; }
.leakage-note { display: flex; align-items: center; gap: 7px; margin: -2px 0 12px; color: var(--text-muted); font-size: 11px; flex-wrap: wrap; }
@media (max-width: 1199px) { .analysis-grid { grid-template-columns: 1fr; } }
</style>
