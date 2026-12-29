<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'
import { fetchHouses } from '../api/endpoints'
import { useAppStore } from '../stores/app'
import { fmtNumber } from '../utils/format'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const loading = ref(false)
const loadError = ref(false)
const rows = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const sort = ref('-trade_date')
const districts = ref([])
const drawer = ref(false)
const filterDrawer = ref(false)
const detail = ref(null)

const filters = reactive({
  district: '', min_price: undefined, max_price: undefined,
  min_square: undefined, max_square: undefined, subway: '', elevator: ''
})

const filterLabels = { district: '区域', min_price: '最低总价', max_price: '最高总价', min_square: '最小面积', max_square: '最大面积', subway: '地铁', elevator: '电梯' }
const activeFilters = computed(() => Object.entries(filters)
  .filter(([, value]) => value !== '' && value !== undefined && value !== null)
  .map(([key, value]) => ({ key, label: filterLabels[key], value: String(value) })))
const activeFilterCount = computed(() => activeFilters.value.length)

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const params = { page: page.value, page_size: pageSize.value }
    Object.entries(filters).forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null) params[k] = v })
    if (sort.value) params.ordering = sort.value
    const data = await fetchHouses(params)
    rows.value = data.results
    total.value = data.count
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function readQuery() {
  const q = route.query
  if (q.district) filters.district = String(q.district)
  for (const k of ['min_price', 'max_price', 'min_square', 'max_square']) {
    if (q[k]) filters[k] = Number(q[k])
  }
  if (q.subway !== undefined) filters.subway = String(q.subway)
  if (q.elevator !== undefined) filters.elevator = String(q.elevator)
  if (q.ordering) sort.value = String(q.ordering)
}

function syncQuery() {
  const q = {}
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== '' && v !== undefined && v !== null) q[k] = String(v)
  })
  if (sort.value) q.ordering = sort.value
  router.replace({ query: q })
}

function onSortChange({ prop, order }) {
  sort.value = !order ? '-trade_date' : (order === 'descending' ? '-' : '') + prop
  syncQuery()
  page.value = 1
  load()
}

async function search() {
  page.value = 1
  syncQuery()
  filterDrawer.value = false
  await load()
}

async function reset() {
  Object.assign(filters, {
    district: '', min_price: undefined, max_price: undefined,
    min_square: undefined, max_square: undefined, subway: '', elevator: ''
  })
  sort.value = '-trade_date'
  page.value = 1
  syncQuery()
  filterDrawer.value = false
  await load()
}

async function removeFilter(key) {
  filters[key] = ['min_price', 'max_price', 'min_square', 'max_square'].includes(key) ? undefined : ''
  await search()
}

function onSizeChange() {
  if (page.value === 1) load()
  else page.value = 1
}

function openDetail(row) {
  detail.value = row
  drawer.value = true
}

function onRowKeydown(event, row) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openDetail(row)
  }
}

onMounted(async () => {
  try { districts.value = (await store.loadMeta()).districts } catch { districts.value = [] }
  readQuery()
  await load()
})

watch(() => route.query.district, v => {
  if (v && v !== filters.district) {
    filters.district = String(v)
    page.value = 1
    load()
  }
})
</script>

<template>
  <div class="page">
    <PageHeader
      title="房源数据管理"
      description="检索清洗后的成交明细，支持区域、价格、面积、地铁与电梯条件组合筛选。"
      eyebrow="Dataset · 数据管理"
    >
      <template #actions>
        <el-tag type="info" effect="plain" round>共 {{ fmtNumber(total) }} 条</el-tag>
        <el-button class="mobile-filter-button" @click="filterDrawer = true">
          筛选<span v-if="activeFilterCount">（{{ activeFilterCount }}）</span>
        </el-button>
      </template>
    </PageHeader>

    <section class="card filter-bar desktop-filter">
      <div class="filter-fields">
        <el-select v-model="filters.district" placeholder="全部区域" clearable>
          <el-option v-for="d in districts" :key="d" :label="d" :value="d" />
        </el-select>
        <el-input-number v-model="filters.min_price" :min="0" :controls="false" placeholder="最低总价（万）" />
        <el-input-number v-model="filters.max_price" :min="0" :controls="false" placeholder="最高总价（万）" />
        <el-input-number v-model="filters.min_square" :min="0" :controls="false" placeholder="最小面积（㎡）" />
        <el-select v-model="filters.subway" placeholder="地铁" clearable>
          <el-option label="近地铁" value="1" /><el-option label="非地铁" value="0" />
        </el-select>
        <el-select v-model="filters.elevator" placeholder="电梯" clearable>
          <el-option label="有电梯" value="1" /><el-option label="无电梯" value="0" />
        </el-select>
      </div>
      <div class="filter-actions">
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </section>

    <div v-if="activeFilters.length" class="active-filters" aria-label="当前生效筛选条件">
      <span class="filter-caption">当前条件</span>
      <el-tag v-for="item in activeFilters" :key="item.key" closable effect="plain" @close="removeFilter(item.key)">
        {{ item.label }}：{{ item.value }}
      </el-tag>
    </div>

    <div v-if="loadError" class="card error-banner mt-16">
      房源数据加载失败。
      <el-button size="small" type="primary" link @click="load">重新加载</el-button>
    </div>

    <section class="card mt-16 table-shell" aria-label="房源列表">
      <el-table
        v-loading="loading" :data="rows" stripe height="560" class="desktop-table"
        :default-sort="{ prop: 'trade_date', order: 'descending' }" style="cursor: pointer"
        @row-click="openDetail" @sort-change="onSortChange"
      >
        <el-table-column prop="district_name" label="区域" width="100" />
        <el-table-column prop="square" label="面积（㎡）" width="110" align="right" sortable="custom">
          <template #default="{ row }">{{ Number(row.square).toFixed(1) }}</template>
        </el-table-column>
        <el-table-column label="户型" width="100">
          <template #default="{ row }">{{ row.rooms }}室{{ row.halls }}厅</template>
        </el-table-column>
        <el-table-column prop="floor_position" label="楼层" width="80" />
        <el-table-column prop="trade_date" label="成交日期" width="120" sortable="custom" />
        <el-table-column prop="total_price" label="总价（万）" width="110" align="right" sortable="custom">
          <template #default="{ row }">{{ fmtNumber(row.total_price) }}</template>
        </el-table-column>
        <el-table-column prop="unit_price" label="单价（元/㎡）" min-width="140" align="right" sortable="custom">
          <template #default="{ row }">{{ fmtNumber(row.unit_price) }}</template>
        </el-table-column>
        <el-table-column label="配套" min-width="140">
          <template #default="{ row }">
            <el-tag v-if="row.elevator" size="small" type="success" effect="plain">电梯</el-tag>
            <el-tag v-if="row.subway" size="small" type="primary" effect="plain" class="tag-gap">地铁</el-tag>
            <el-tag v-if="row.five_years" size="small" type="warning" effect="plain" class="tag-gap">满五</el-tag>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="!loading && rows.length" class="mobile-records">
        <article
          v-for="row in rows" :key="row.id" class="record-card" role="button" tabindex="0"
          @click="openDetail(row)" @keydown="onRowKeydown($event, row)"
        >
          <div class="record-top">
            <b>{{ row.district_name }}</b>
            <span>{{ row.trade_date }}</span>
          </div>
          <div class="record-main">
            <div><span>总价</span><strong class="num">{{ fmtNumber(row.total_price) }} 万</strong></div>
            <div><span>面积</span><strong class="num">{{ Number(row.square).toFixed(1) }} ㎡</strong></div>
            <div><span>单价</span><strong class="num">{{ fmtNumber(row.unit_price) }} 元/㎡</strong></div>
          </div>
          <div class="record-tags">
            <el-tag size="small" effect="plain">{{ row.rooms }}室{{ row.halls }}厅</el-tag>
            <el-tag v-if="row.elevator" size="small" type="success" effect="plain">电梯</el-tag>
            <el-tag v-if="row.subway" size="small" type="primary" effect="plain">地铁</el-tag>
            <el-tag v-if="row.five_years" size="small" type="warning" effect="plain">满五</el-tag>
          </div>
        </article>
      </div>
      <p class="table-scroll-note desktop-only-note">表格可左右滑动查看完整字段。</p>

      <div class="pager">
        <el-pagination
          v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[20, 50, 100]"
          :total="total" layout="total, sizes, prev, pager, next, jumper"
          @current-change="load" @size-change="onSizeChange"
        />
      </div>
    </section>

    <el-drawer v-model="filterDrawer" title="筛选房源" direction="rtl" size="min(92vw, 380px)">
      <div class="drawer-filter-form">
        <el-select v-model="filters.district" placeholder="全部区域" clearable>
          <el-option v-for="d in districts" :key="d" :label="d" :value="d" />
        </el-select>
        <el-input-number v-model="filters.min_price" :min="0" :controls="false" placeholder="最低总价（万）" />
        <el-input-number v-model="filters.max_price" :min="0" :controls="false" placeholder="最高总价（万）" />
        <el-input-number v-model="filters.min_square" :min="0" :controls="false" placeholder="最小面积（㎡）" />
        <el-select v-model="filters.subway" placeholder="地铁" clearable>
          <el-option label="近地铁" value="1" /><el-option label="非地铁" value="0" />
        </el-select>
        <el-select v-model="filters.elevator" placeholder="电梯" clearable>
          <el-option label="有电梯" value="1" /><el-option label="无电梯" value="0" />
        </el-select>
      </div>
      <div class="drawer-actions">
        <el-button @click="reset">重置</el-button>
        <el-button type="primary" @click="search">应用筛选</el-button>
      </div>
    </el-drawer>

    <el-drawer v-model="drawer" title="房源详情" size="min(420px, 100vw)">
      <el-descriptions v-if="detail" :column="1" border>
        <el-descriptions-item label="区域">{{ detail.district_name }}</el-descriptions-item>
        <el-descriptions-item label="成交日期">{{ detail.trade_date }}</el-descriptions-item>
        <el-descriptions-item label="面积">{{ detail.square }} ㎡</el-descriptions-item>
        <el-descriptions-item label="户型">{{ detail.rooms }}室{{ detail.halls }}厅{{ detail.bathrooms }}卫</el-descriptions-item>
        <el-descriptions-item label="楼层">{{ detail.floor_position }} / 共 {{ detail.total_floors ?? '-' }} 层</el-descriptions-item>
        <el-descriptions-item label="房龄">{{ detail.house_age ?? '-' }} 年</el-descriptions-item>
        <el-descriptions-item label="总价">{{ fmtNumber(detail.total_price) }} 万</el-descriptions-item>
        <el-descriptions-item label="单价">{{ fmtNumber(detail.unit_price) }} 元/㎡</el-descriptions-item>
        <el-descriptions-item label="小区均价">{{ fmtNumber(detail.community_average) }} 元/㎡</el-descriptions-item>
        <el-descriptions-item label="原始链接">
          <a v-if="detail.url" :href="detail.url" target="_blank" rel="noreferrer">链家房源页</a>
          <span v-else>-</span>
        </el-descriptions-item>
      </el-descriptions>
    </el-drawer>
  </div>
</template>

<style scoped>
.filter-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; }
.filter-fields { display: grid; grid-template-columns: minmax(130px, 1.2fr) repeat(3, minmax(120px, 1fr)) repeat(2, minmax(92px, .8fr)); gap: 9px; flex: 1; min-width: 0; }
.filter-fields :deep(.el-select), .filter-fields :deep(.el-input-number) { width: 100%; }
.filter-actions { display: flex; gap: 8px; flex: 0 0 auto; }
.active-filters { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; margin-top: 12px; }
.filter-caption { font-size: 11px; color: var(--text-muted); }
.mobile-filter-button, .mobile-records, .desktop-only-note { display: none; }
.tag-gap { margin-left: 4px; }
.pager { display: flex; justify-content: flex-end; padding-top: 14px; }
.drawer-filter-form, .drawer-actions { display: flex; flex-direction: column; gap: 12px; }
.drawer-filter-form :deep(.el-select), .drawer-filter-form :deep(.el-input-number) { width: 100%; }
.drawer-actions { flex-direction: row; justify-content: flex-end; margin-top: 24px; }
.mobile-records { display: none; }
@media (max-width: 1180px) {
  .filter-bar { align-items: flex-start; flex-direction: column; }
  .filter-fields { width: 100%; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .filter-actions { align-self: flex-end; }
}
@media (max-width: 767px) {
  .desktop-filter, .desktop-table, .desktop-only-note { display: none; }
  .mobile-filter-button, .mobile-records { display: flex; }
  .mobile-filter-button { margin-left: auto; }
  .active-filters { margin-top: 10px; }
  .mobile-records { flex-direction: column; gap: 10px; }
  .record-card {
    padding: 13px; border: 1px solid var(--border-subtle); border-radius: var(--radius-sm);
    background: var(--bg-card); cursor: pointer;
  }
  .record-card:focus-visible { outline: 3px solid rgba(181, 71, 50, .25); outline-offset: 2px; }
  .record-top { display: flex; justify-content: space-between; gap: 12px; color: var(--text-secondary); font-size: 12px; }
  .record-top b { color: var(--text-primary); font-size: 14px; }
  .record-main { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 12px 0; }
  .record-main > div:last-child { grid-column: 1 / -1; }
  .record-main span { display: block; color: var(--text-muted); font-size: 10px; margin-bottom: 2px; }
  .record-main strong { font-size: 16px; }
  .record-tags { display: flex; flex-wrap: wrap; gap: 5px; }
}
@media (max-width: 480px) {
  .pager :deep(.el-pagination__total) { width: 100%; text-align: center; }
}
</style>