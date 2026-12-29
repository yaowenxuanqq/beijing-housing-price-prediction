<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '../components/PageHeader.vue'
import { useAppStore } from '../stores/app'
import { explainPrediction, fetchSimilarHouses, runScenarioAnalysis } from '../api/endpoints'
import { fmtNumber } from '../utils/format'

const store = useAppStore()
const formRef = ref()
const resultWrap = ref()
const loading = ref(false)
const metaLoading = ref(true)
const similarLoading = ref(false)
const similarError = ref(false)
const result = ref(null)
const explanation = ref(null)
const similar = ref([])
const similarCriteria = ref(null)
const scenarioLoading = ref(false)
const scenarioError = ref(false)
const scenarioResult = ref(null)
const scenarioSelection = ref(['age', 'area'])

const form = reactive({
  district_name: '',
  square: 89.5,
  rooms: 2,
  halls: 1,
  bathrooms: 1,
  floor_position: '中',
  total_floors: 18,
  house_age: 12,
  renovation: 3,
  elevator: true,
  subway: true,
  five_years: true,
  market_median_unit_price: null
})

const rules = {
  district_name: [{ required: true, message: '请选择区域', trigger: 'change' }],
  square: [{ required: true, message: '请输入面积', trigger: 'blur' }],
  market_median_unit_price: [{ required: true, message: '请输入当期行情中位单价', trigger: 'blur' }]
}

const presets = [
  { key: 'starter', label: '刚需两居', values: { square: 70, rooms: 2, halls: 1, bathrooms: 1, floor_position: '中', total_floors: 18, house_age: 15, renovation: 2, elevator: true, subway: false, five_years: true } },
  { key: 'improve', label: '改善三居', values: { square: 110, rooms: 3, halls: 2, bathrooms: 2, floor_position: '中', total_floors: 12, house_age: 8, renovation: 3, elevator: true, subway: true, five_years: true } },
  { key: 'school', label: '学区房', values: { square: 60, rooms: 2, halls: 1, bathrooms: 1, floor_position: '低', total_floors: 6, house_age: 25, renovation: 3, elevator: false, subway: true, five_years: true } }
]

const renovationOptions = [
  { value: 1, label: '1 级（简装）' },
  { value: 2, label: '2 级' },
  { value: 3, label: '3 级（精装）' },
  { value: 4, label: '4 级（豪装）' }
]

onMounted(async () => {
  try {
    await store.loadMeta()
  } catch {
    // 错误已由 axios 拦截器提示
  } finally {
    metaLoading.value = false
  }
})

watch(() => form.district_name, (d) => {
  const m = store.meta?.market_median_unit_price?.[d]
  if (m) form.market_median_unit_price = m
})

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    loading.value = true
    similarLoading.value = true
    similarError.value = false
    explanation.value = null
    similar.value = []
    try {
      const payload = { ...form }
      const similarPayload = {
        district_name: form.district_name,
        square: form.square,
        rooms: form.rooms,
        floor_position: form.floor_position,
        subway: form.subway,
        elevator: form.elevator,
        limit: 6
      }
      const [predictionResult, similarResult] = await Promise.allSettled([
        explainPrediction(payload),
        fetchSimilarHouses(similarPayload)
      ])
      if (predictionResult.status === 'rejected') return

      result.value = predictionResult.value
      explanation.value = predictionResult.value.explanation || null
      if (similarResult.status === 'fulfilled') {
        similar.value = similarResult.value.results || []
        similarCriteria.value = similarResult.value.criteria || null
      } else {
        similarError.value = true
      }
      if (window.innerWidth < 1000) {
        await nextTick()
        resultWrap.value?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
      }
      ElMessage.success('估价与解释生成完成')
    } finally {
      loading.value = false
      similarLoading.value = false
    }
  })
}

function reset() {
  formRef.value?.resetFields()
  result.value = null
  explanation.value = null
  similar.value = []
  similarCriteria.value = null
  similarError.value = false
  scenarioResult.value = null
}

function applyPreset(preset) {
  Object.assign(form, preset.values)
  result.value = null
  explanation.value = null
  similar.value = []
  similarCriteria.value = null
  similarError.value = false
  scenarioResult.value = null
}

const gaugeLeft = computed(() => {
  const r = Number(result.value?.ratio || 1)
  return Math.max(0, Math.min(100, ((r - 0.7) / 0.6) * 100))
})

const ratioTone = computed(() => {
  const ratio = Number(result.value?.ratio || 1)
  if (ratio < 0.98) return 'low'
  if (ratio > 1.02) return 'high'
  return 'near'
})

const ratioLabel = computed(() => ({ low: '低于行情', near: '接近行情', high: '高于行情' }[ratioTone.value]))
const scenarioOptions = computed(() => [
  { key: 'elevator', label: '加装电梯', changes: { elevator: true } },
  { key: 'subway', label: '变为近地铁', changes: { subway: true } },
  { key: 'age', label: '房龄减少 5 年', changes: { house_age: Math.max(0, Number(form.house_age || 0) - 5) } },
  { key: 'area', label: '面积增加 10㎡', changes: { square: Math.min(500, Number(form.square || 10) + 10) } }
])

const scenarioRows = computed(() => {
  if (!scenarioResult.value) return []
  const baseline = scenarioResult.value.baseline || {}
  return [
    { ...baseline, name: '当前方案', delta_unit_price: 0, delta_total_price: 0, delta_pct: 0, isBaseline: true },
    ...(scenarioResult.value.scenarios || [])
  ]
})

const maxFactor = computed(() => {
  const values = (explanation.value?.features || []).map(x => Math.abs(Number(x.contribution_unit_price || 0)))
  return Math.max(1, ...values)
})

function factorWidth(value) {
  return Math.max(6, Math.abs(Number(value || 0)) / maxFactor.value * 100) + '%'
}

function factorTone(value) {
  return Number(value || 0) >= 0 ? 'positive' : 'negative'
}

function signedPrice(value) {
  const number = Number(value || 0)
  return (number >= 0 ? '+' : '') + fmtNumber(Math.round(number)) + ' 元/㎡'
}

function formatReason(row) {
  return (row.match_reasons || []).join(' · ')
}
async function runScenarios() {
  const chosen = scenarioOptions.value.filter(item => scenarioSelection.value.includes(item.key))
  if (!chosen.length) {
    ElMessage.warning('请至少选择一个情景')
    return
  }
  scenarioLoading.value = true
  scenarioError.value = false
  try {
    scenarioResult.value = await runScenarioAnalysis({
      base: { ...form },
      scenarios: chosen.map(item => ({ name: item.label, changes: item.changes }))
    })
    ElMessage.success('情景对比完成')
  } catch {
    scenarioError.value = true
  } finally {
    scenarioLoading.value = false
  }
}

function formatChanges(changes) {
  const labels = { elevator: '电梯', subway: '地铁', house_age: '房龄', square: '面积' }
  return Object.keys(changes || {}).map(key => labels[key] || key).join('、') || '-'
}

function signedDelta(value) {
  const number = Number(value || 0)
  return (number >= 0 ? '+' : '') + fmtNumber(Math.round(number))
}
</script>
<template>
  <div class="page">
    <PageHeader
      title="房价预测"
      description="输入房屋特征与当期区域行情，输出相对行情估值、价格区间、模型解释与相似历史成交。"
      eyebrow="Prediction · 可解释估价"
    >
      <template #actions>
        <el-tag type="success" effect="plain" round>{{ store.modelVersion }}</el-tag>
      </template>
    </PageHeader>

    <div class="predict-grid">
      <section class="card predict-form-card">
        <div class="form-card-head">
          <div>
            <h3 class="card-title">房屋信息</h3>
            <p class="muted">按位置、楼栋、配套与行情完整填写，估价结果会同步给出解释。</p>
          </div>
          <span class="feature-count">17 个模型特征</span>
        </div>

        <div class="preset-row" aria-label="快速填充示例">
          <span class="preset-label">快速填充</span>
          <el-button v-for="p in presets" :key="p.key" size="small" @click="applyPreset(p)">{{ p.label }}</el-button>
        </div>

        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="predict-form" @keyup.enter="submit">
          <div class="form-section">
            <div class="form-section-title"><span>01</span><b>位置与面积</b></div>
            <el-row :gutter="12">
              <el-col :xs="24" :sm="12">
                <el-form-item label="区域" prop="district_name">
                  <el-select v-model="form.district_name" placeholder="请选择区域" filterable style="width: 100%">
                    <el-option v-for="d in store.meta?.districts || []" :key="d" :label="d" :value="d" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="建筑面积（㎡）">
                  <el-input-number v-model="form.square" :min="10" :max="500" :step="1" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="8">
                <el-form-item label="卧室">
                  <el-input-number v-model="form.rooms" :min="0" :max="20" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="8">
                <el-form-item label="客厅">
                  <el-input-number v-model="form.halls" :min="0" :max="20" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="8">
                <el-form-item label="卫生间">
                  <el-input-number v-model="form.bathrooms" :min="0" :max="10" style="width: 100%" />
                </el-form-item>
              </el-col>
            </el-row>
          </div>

          <div class="form-section">
            <div class="form-section-title"><span>02</span><b>楼栋条件</b></div>
            <el-row :gutter="12">
              <el-col :xs="24" :sm="12">
                <el-form-item label="楼层位置">
                  <el-select v-model="form.floor_position" style="width: 100%">
                    <el-option v-for="p in store.meta?.floor_positions || []" :key="p" :label="p" :value="p" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="总层数">
                  <el-input-number v-model="form.total_floors" :min="1" :max="100" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="房龄（年）">
                  <el-input-number v-model="form.house_age" :min="0" :max="70" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="装修">
                  <el-select v-model="form.renovation" style="width: 100%">
                    <el-option v-for="o in renovationOptions" :key="o.value" :label="o.label" :value="o.value" />
                  </el-select>
                </el-form-item>
              </el-col>
            </el-row>
          </div>

          <div class="form-section">
            <div class="form-section-title"><span>03</span><b>配套与行情</b></div>
            <el-form-item label="配套条件">
              <div class="checkbox-row">
                <el-checkbox v-model="form.elevator">有电梯</el-checkbox>
                <el-checkbox v-model="form.subway">近地铁</el-checkbox>
                <el-checkbox v-model="form.five_years">满五年</el-checkbox>
              </div>
            </el-form-item>
            <el-form-item label="当期区域成交中位单价（元/㎡）" prop="market_median_unit_price">
              <el-input-number
                v-model="form.market_median_unit_price" :min="1000" :max="300000" :step="1000"
                :disabled="metaLoading" style="width: 100%"
              />
              <div class="field-hint">选择区域后自动带出 2017 年行情；该参数是模型换算基准，不是预测目标本身。</div>
            </el-form-item>
          </div>

          <div class="form-actions">
            <el-button type="primary" size="large" :loading="loading" @click="submit">开始估价</el-button>
            <el-button size="large" @click="reset">重置</el-button>
          </div>
        </el-form>
      </section>

      <section ref="resultWrap" class="result-wrap" aria-live="polite">
        <div v-if="!result" class="card result-empty">
          <div class="empty-mark" aria-hidden="true">京</div>
          <b>等待估价</b>
          <span>填写房屋信息后，右侧将显示相对行情估值、区间、解释和相似成交。</span>
          <div class="empty-steps"><span>01 填写</span><span>02 估价</span><span>03 解释</span></div>
        </div>
        <div v-else class="card result-card" :class="`tone-${ratioTone}`">
          <div class="result-kicker">
            <span>相对行情估值</span>
            <el-tag :type="ratioTone === 'near' ? 'success' : ratioTone === 'low' ? 'info' : 'warning'" effect="plain">{{ ratioLabel }}</el-tag>
          </div>
          <div class="result-price num">
            {{ fmtNumber(Math.round(result.predicted_unit_price)) }}<span class="unit">元/㎡</span>
          </div>
          <div class="result-total">折算总价 <b class="num">{{ fmtNumber(result.predicted_total_price) }} 万元</b></div>

          <div class="interval-panel">
            <div class="interval-head">
              <span>{{ Math.round((result.interval_level || 0.8) * 100) }}% 校准区间</span>
              <b class="num">{{ fmtNumber(result.interval_low) }} – {{ fmtNumber(result.interval_high) }} 元/㎡</b>
            </div>
            <div class="interval-track" aria-hidden="true"><span /></div>
            <div class="interval-total">总价区间 {{ fmtNumber(result.interval_total_low) }} – {{ fmtNumber(result.interval_total_high) }} 万元</div>
            <div v-if="result.interval_note" class="interval-note">{{ result.interval_note }}</div>
          </div>

          <div class="gauge">
            <div class="gauge-head"><span>行情位置</span><b class="num">ratio {{ result.ratio }}</b></div>
            <div class="gauge-track">
              <div class="gauge-zone"></div>
              <div class="gauge-marker" :style="{ left: gaugeLeft + '%' }"></div>
            </div>
            <div class="gauge-labels"><span>0.9 偏低</span><span>1.0 行情</span><span>1.1 偏高</span></div>
          </div>

          <div class="result-meta">
            <div class="kv"><span>当期区中位单价</span><b class="num">{{ fmtNumber(result.market_median_unit_price) }} 元/㎡</b></div>
            <div class="kv"><span>模型版本</span><el-tag size="small" type="success" effect="plain">{{ result.model_version }}</el-tag></div>
          </div>
          <div class="result-note">{{ result.note }}</div>
        </div>
      </section>
    </div>

    <section v-if="explanation" class="card explanation-card mt-16">
      <div class="section-head">
        <div>
          <h3 class="card-title">为什么是这个价格？</h3>
          <div class="muted">TreeSHAP 局部贡献 · 以当期区中位单价为换算基准</div>
        </div>
        <el-tag type="info" effect="plain">{{ explanation.method }}</el-tag>
      </div>
      <div class="explain-base">
        模型基准估值 <b class="num">{{ fmtNumber(explanation.base_unit_price) }} 元/㎡</b>
        <span class="muted">，当前估价相对基准 {{ explanation.predicted_ratio >= explanation.base_ratio ? '上浮' : '下调' }}</span>
      </div>
      <div class="factor-list">
        <div v-for="item in explanation.features" :key="item.feature" class="factor-row">
          <div class="factor-name"><b>{{ item.label }}</b><small>{{ item.value }}</small></div>
          <div class="factor-track"><div class="factor-bar" :class="factorTone(item.contribution_unit_price)" :style="{ width: factorWidth(item.contribution_unit_price) }"></div></div>
          <div class="factor-value" :class="factorTone(item.contribution_unit_price)">{{ signedPrice(item.contribution_unit_price) }}</div>
        </div>
      </div>
      <div class="explain-note">{{ explanation.method_note }}</div>
    </section>

    <section class="card mt-16" v-if="result">
      <div class="section-head">
        <div>
          <h3 class="card-title">相似历史成交</h3>
          <div class="muted" v-if="similarCriteria">同区域 · 面积上下 30% · 近两年优先 · 候选 {{ similarCriteria.candidate_count }} 条</div>
        </div>
        <el-tag type="success" effect="plain" round>{{ similar.length }} 条参考</el-tag>
      </div>
      <el-skeleton v-if="similarLoading" :rows="4" animated />
      <div v-else-if="similarError" class="section-error">相似成交加载失败，不影响本次估价。</div>
      <el-empty v-else-if="!similar.length" description="暂无满足条件的相似成交" :image-size="60" />
      <template v-else>
        <div class="desktop-similar">
          <el-table :data="similar" size="small" stripe>
            <el-table-column prop="district_name" label="区域" width="90" />
            <el-table-column prop="trade_date" label="成交日期" width="110" />
            <el-table-column label="面积" width="100" align="right"><template #default="{ row }">{{ Number(row.square).toFixed(1) }}㎡</template></el-table-column>
            <el-table-column label="总价" width="110" align="right"><template #default="{ row }">{{ fmtNumber(row.total_price) }} 万</template></el-table-column>
            <el-table-column label="单价" width="130" align="right"><template #default="{ row }">{{ fmtNumber(Math.round(row.unit_price)) }} 元/㎡</template></el-table-column>
            <el-table-column label="相似度" width="90" align="center"><template #default="{ row }"><el-tag type="success" effect="plain">{{ row.similarity_score }}</el-tag></template></el-table-column>
            <el-table-column label="匹配原因" min-width="220"><template #default="{ row }">{{ formatReason(row) }}</template></el-table-column>
            <el-table-column label="来源" width="80" align="center"><template #default="{ row }"><a v-if="row.url" :href="row.url" target="_blank" rel="noreferrer">查看</a><span v-else>-</span></template></el-table-column>
          </el-table>
        </div>
        <div class="mobile-similar">
          <article v-for="row in similar" :key="row.id || row.trade_date + row.unit_price" class="similar-card">
            <div class="similar-head"><b>{{ row.district_name }}</b><span>{{ row.trade_date }}</span></div>
            <div class="similar-values">
              <div><span>面积</span><b class="num">{{ Number(row.square).toFixed(1) }} ㎡</b></div>
              <div><span>总价</span><b class="num">{{ fmtNumber(row.total_price) }} 万</b></div>
              <div><span>单价</span><b class="num">{{ fmtNumber(Math.round(row.unit_price)) }} 元/㎡</b></div>
            </div>
            <div class="similar-foot"><span>{{ formatReason(row) }}</span><el-tag size="small" type="success" effect="plain">相似度 {{ row.similarity_score }}</el-tag></div>
          </article>
        </div>
      </template>
    </section>

    <section class="card mt-16 scenario-card" v-if="result">
      <div class="section-head">
        <div>
          <h3 class="card-title">What-if 情景对比</h3>
          <div class="muted">切换配套或房龄，观察模型输出变化；这里是敏感性分析，不是因果推断。</div>
        </div>
        <el-button type="primary" :loading="scenarioLoading" @click="runScenarios">运行对比</el-button>
      </div>
      <el-checkbox-group v-model="scenarioSelection" class="scenario-options">
        <el-checkbox v-for="item in scenarioOptions" :key="item.key" :value="item.key">{{ item.label }}</el-checkbox>
      </el-checkbox-group>
      <el-alert v-if="scenarioError" type="warning" :closable="false" show-icon title="情景对比加载失败，请稍后重试" />
      <template v-if="scenarioRows.length">
        <div class="desktop-scenario">
          <el-table :data="scenarioRows" stripe size="small" class="mt-16">
            <el-table-column label="方案" min-width="150"><template #default="{ row }">{{ row.name }}<el-tag v-if="row.isBaseline" size="small" type="info" effect="plain" class="scenario-tag">基准</el-tag></template></el-table-column>
            <el-table-column label="预测单价" width="140" align="right"><template #default="{ row }">{{ fmtNumber(Math.round(row.predicted_unit_price)) }} 元/㎡</template></el-table-column>
            <el-table-column label="预测总价" width="120" align="right"><template #default="{ row }">{{ fmtNumber(row.predicted_total_price) }} 万</template></el-table-column>
            <el-table-column label="总价变化" width="150" align="right"><template #default="{ row }"><span :class="Number(row.delta_total_price) >= 0 ? 'delta-up' : 'delta-down'">{{ signedDelta(row.delta_total_price) }} 万</span></template></el-table-column>
            <el-table-column label="变化幅度" width="110" align="right"><template #default="{ row }">{{ row.delta_pct == null ? '-' : Number(row.delta_pct).toFixed(2) + '%' }}</template></el-table-column>
            <el-table-column label="改动" min-width="180"><template #default="{ row }">{{ formatChanges(row.changes) }}</template></el-table-column>
          </el-table>
        </div>
        <div class="mobile-scenario mt-16">
          <article v-for="row in scenarioRows" :key="row.name" class="scenario-row">
            <div class="scenario-row-head"><b>{{ row.name }}</b><span :class="Number(row.delta_total_price) >= 0 ? 'delta-up' : 'delta-down'">{{ signedDelta(row.delta_total_price) }} 万</span></div>
            <div class="scenario-row-meta">{{ fmtNumber(Math.round(row.predicted_unit_price)) }} 元/㎡ · {{ fmtNumber(row.predicted_total_price) }} 万 · {{ formatChanges(row.changes) }}</div>
          </article>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.predict-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(310px, .85fr); gap: 18px; align-items: start; }
.predict-form-card { min-width: 0; }
.form-card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.form-card-head .card-title { margin-bottom: 4px; }
.form-card-head .muted { line-height: 1.6; }
.feature-count { flex: 0 0 auto; padding: 4px 8px; color: var(--color-info); background: var(--color-info-soft); border-radius: var(--radius-pill); font-family: var(--font-mono); font-size: 10px; }
.preset-row { display: flex; align-items: center; gap: 7px; margin: 14px 0 4px; overflow-x: auto; padding-bottom: 4px; }
.preset-label { flex: 0 0 auto; color: var(--text-muted); font-size: 11px; }
.preset-row :deep(.el-button) { flex: 0 0 auto; }
.form-section { padding: 16px 0 4px; border-top: 1px solid var(--border-subtle); margin-top: 14px; }
.form-section-title { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.form-section-title span { color: var(--color-primary); font-family: var(--font-mono); font-size: 10px; }
.form-section-title b { font-size: 13px; font-weight: 650; }
.predict-form :deep(.el-form-item) { margin-bottom: 14px; }
.predict-form :deep(.el-form-item__label) { color: var(--text-secondary); font-size: 12px; line-height: 1.5; padding-bottom: 5px; }
.checkbox-row { display: flex; flex-wrap: wrap; gap: 2px 14px; }
.field-hint { margin-top: 5px; color: var(--text-muted); font-size: 11px; line-height: 1.55; }
.form-actions { display: flex; gap: 8px; padding-top: 8px; border-top: 1px solid var(--border-subtle); }
.result-wrap { position: sticky; top: 16px; scroll-margin-top: 16px; }
.result-empty {
  min-height: 250px; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 9px; text-align: center; color: var(--text-secondary); font-size: 13px;
  background: linear-gradient(150deg, #fff 0%, var(--bg-surface-alt) 100%);
}
.result-empty b { color: var(--text-primary); font-size: 16px; }
.result-empty > span { max-width: 28ch; line-height: 1.65; }
.empty-mark {
  width: 46px; height: 46px; display: grid; place-items: center; border: 1px solid #d8c7b9;
  border-radius: 50%; color: var(--color-primary); font-family: serif; font-size: 22px;
}
.empty-steps { display: flex; gap: 6px; margin-top: 8px; }
.empty-steps span { padding: 4px 7px; background: var(--bg-surface-muted); border-radius: 4px; font-family: var(--font-mono); font-size: 9px; color: var(--text-muted); }
.result-card { overflow: hidden; background: linear-gradient(155deg, #fff 0%, #fbf7ef 100%); }
.result-card::before { content: ''; display: block; height: 4px; margin: -20px -20px 18px; background: var(--color-primary); }
.result-kicker { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--text-secondary); font-size: 12px; }
.result-price { font-size: clamp(32px, 3.2vw, 44px); font-weight: 700; color: var(--color-primary); line-height: 1.18; margin-top: 7px; overflow-wrap: anywhere; }
.result-price .unit { font-size: 13px; font-weight: 500; color: var(--text-secondary); margin-left: 6px; }
.result-total { margin-top: 4px; color: var(--text-secondary); font-size: 13px; }
.result-total b { color: var(--text-primary); font-size: 15px; }
.interval-panel { margin-top: 16px; padding: 12px; border: 1px solid var(--border-subtle); border-radius: 8px; background: rgba(255,255,255,.68); }
.interval-head { display: flex; justify-content: space-between; gap: 10px; color: var(--text-secondary); font-size: 11px; }
.interval-head b { color: var(--text-primary); text-align: right; }
.interval-track { height: 4px; margin: 10px 0 7px; border-radius: 4px; background: var(--color-primary-soft); position: relative; }
.interval-track span { position: absolute; inset: 0 18%; border-radius: 4px; background: var(--color-primary); opacity: .6; }
.interval-total, .interval-note { color: var(--text-secondary); font-size: 11px; line-height: 1.55; }
.interval-note { margin-top: 5px; color: var(--text-muted); }
.gauge { margin-top: 16px; }
.gauge-head { display: flex; justify-content: space-between; color: var(--text-secondary); font-size: 11px; margin-bottom: 8px; }
.gauge-track { position: relative; height: 6px; border-radius: 3px; background: #ebe5dc; }
.gauge-zone { position: absolute; left: 33.3%; width: 33.3%; height: 100%; background: #d8c9b8; border-radius: 3px; }
.gauge-marker { position: absolute; top: -3px; width: 12px; height: 12px; border-radius: 50%; background: var(--color-primary); border: 2px solid #fff; box-shadow: 0 1px 4px rgba(28,37,43,.2); transform: translateX(-6px); transition: left .35s ease; }
.gauge-labels { display: flex; justify-content: space-between; margin-top: 6px; font-size: 10px; color: var(--text-muted); }
.result-meta { margin-top: 15px; padding-top: 10px; border-top: 1px solid var(--border-subtle); }
.kv { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 12px; padding: 5px 0; color: var(--text-secondary); }
.kv b { color: var(--text-primary); text-align: right; }
.result-note { margin-top: 10px; font-size: 11px; color: var(--text-muted); line-height: 1.6; }
.explanation-card, .scenario-card { background: linear-gradient(155deg, #fff 0%, var(--bg-surface-alt) 100%); }
.explain-base { margin: 16px 0 12px; padding: 10px 12px; border-left: 3px solid var(--color-info); border-radius: 0 7px 7px 0; background: var(--color-info-soft); color: var(--text-secondary); font-size: 13px; }
.factor-list { display: flex; flex-direction: column; gap: 10px; }
.factor-row { display: grid; grid-template-columns: 160px minmax(0, 1fr) 150px; gap: 12px; align-items: center; font-size: 12px; }
.factor-name { display: flex; flex-direction: column; gap: 2px; }
.factor-name small { color: var(--text-muted); font-size: 11px; }
.factor-track { height: 12px; background: var(--bg-surface-muted); border-radius: 6px; overflow: hidden; }
.factor-bar { height: 100%; min-width: 6px; border-radius: 6px; }
.factor-bar.positive { background: var(--color-info); }
.factor-bar.negative { background: var(--color-danger); }
.factor-value { text-align: right; font-weight: 650; }
.factor-value.positive { color: var(--color-info); }
.factor-value.negative { color: var(--color-danger); }
.explain-note { margin-top: 14px; color: var(--text-muted); font-size: 11px; line-height: 1.7; }
.section-error { padding: 22px 0; text-align: center; color: var(--color-danger); font-size: 13px; }
.desktop-similar, .desktop-scenario { margin-top: 14px; }
.mobile-similar, .mobile-scenario { display: none; }
.similar-card, .scenario-row { padding: 12px; border: 1px solid var(--border-subtle); border-radius: 7px; background: var(--bg-card); }
.similar-head, .scenario-row-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--text-secondary); font-size: 11px; }
.similar-head b, .scenario-row-head b { color: var(--text-primary); font-size: 14px; }
.similar-values { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 11px 0; }
.similar-values span { display: block; color: var(--text-muted); font-size: 9px; }
.similar-values b { font-size: 12px; }
.similar-foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; color: var(--text-muted); font-size: 10px; }
.scenario-options { margin-top: 14px; display: flex; gap: 14px; flex-wrap: wrap; }
.scenario-tag { margin-left: 4px; }
.scenario-row-meta { margin-top: 8px; color: var(--text-secondary); font-size: 11px; line-height: 1.55; }
.delta-up { color: var(--color-primary); font-weight: 650; }
.delta-down { color: var(--color-success); font-weight: 650; }
@media (max-width: 1000px) {
  .predict-grid { grid-template-columns: 1fr; }
  .result-wrap { position: static; }
  .factor-row { grid-template-columns: 120px minmax(0, 1fr) 125px; gap: 8px; }
}
@media (max-width: 767px) {
  .form-card-head { flex-direction: column; }
  .form-section { padding-top: 14px; }
  .preset-row { margin-right: -16px; padding-right: 16px; }
  .result-price { font-size: 34px; }
  .factor-row { grid-template-columns: 92px minmax(0, 1fr); }
  .factor-value { grid-column: 2; text-align: left; }
  .desktop-similar, .desktop-scenario { display: none; }
  .mobile-similar, .mobile-scenario { display: flex; flex-direction: column; gap: 9px; }
  .interval-head { flex-direction: column; }
  .interval-head b { text-align: left; }
  .form-actions :deep(.el-button) { flex: 1; }
}
@media (max-width: 480px) {
  .result-card::before { margin-left: -14px; margin-right: -14px; margin-top: -14px; }
  .similar-values { grid-template-columns: 1fr 1fr; }
  .similar-values > div:last-child { grid-column: 1 / -1; }
}
</style>