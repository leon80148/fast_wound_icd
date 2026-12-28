<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CopyDocument, RefreshLeft, Search } from '@element-plus/icons-vue'
import { categories, caution, cautionReason, nodes, rows, zones } from '../../data/catalog'
import { facetLabels, facetsOf, inZone, searchTrauma, type Facet } from '../../data/search'

const props = defineProps<{
  initialQuery?: string
  initialKind?: string
  initialZone?: string
}>()
const emit = defineEmits<{ copy: [code: string] }>()

const pageSize = 30
const queryInput = ref<HTMLInputElement>()
const query = ref('')
const kind = ref('')
const zone = ref('')
const path = ref<string[]>([])
const blankFacets: Record<Facet, string> = {
  side: '', phase: '', degree: '', fractureStatus: '', displacement: '', healing: ''
}
const facets = ref({ ...blankFacets })
const hasFilters = computed(() =>
  Boolean(kind.value || zone.value || path.value.length || Object.values(facets.value).some(Boolean))
)
const limit = ref(pageSize)
const clearedForCode = ref(false)

const facetNames: Record<Facet, string> = {
  side: '側別',
  phase: '照護階段',
  fractureStatus: '開放或閉鎖',
  displacement: '骨折移位',
  healing: '骨折癒合情況',
  degree: '燒傷或腐蝕傷程度'
}
const visibleFacets = computed<Facet[]>(() => {
  const keys: Facet[] = ['side', 'phase']
  if (kind.value === 'fracture') keys.push('fractureStatus', 'displacement', 'healing')
  if (kind.value === 'burn' || kind.value === 'corrosion') keys.push('degree')
  return keys
})

function resetDetails() {
  facets.value = { ...blankFacets }
  path.value = []
  clearedForCode.value = false
}

function resetFilters() {
  kind.value = ''
  zone.value = ''
  resetDetails()
}

function focus() {
  queryInput.value?.focus()
}

function reset() {
  resetFilters()
  query.value = ''
  focus()
}

defineExpose({ focus })
onMounted(focus)

// Only complete codes can bypass filters. A prefix like S52.501 can still
// be refined by open/closed fracture and encounter stage.
const compactCode = (code: string) => code.trim().toUpperCase().replace('.', '')
const completeCodes = new Set(rows.map(([code]) => compactCode(code)))
function checkCode(value: string) {
  clearedForCode.value = false
  if (!hasFilters.value) return
  if (!completeCodes.has(compactCode(value))) return
  resetFilters()
  clearedForCode.value = true
}

watch(query, checkCode, { flush: 'sync' })
watch(() => [props.initialQuery, props.initialKind, props.initialZone], () => {
  resetDetails()
  kind.value = props.initialKind || ''
  zone.value = props.initialZone || ''
  const value = props.initialQuery || ''
  if (query.value === value) checkCode(value)
  else query.value = value
}, { immediate: true })

const availableZones = computed(() => {
  if (!kind.value) return Object.keys(zones)
  const byKind = rows.filter(row => row[3] === kind.value)
  return Object.keys(zones).filter(key => byKind.some(row => inZone(row, key)))
})

function changeKind() {
  if (!availableZones.value.includes(zone.value)) zone.value = ''
  resetDetails()
}

// Rebuild only when the anatomy or injury type changes. Typing a keyword
// never removes an active option or generates a diagnosis from a heading.
const choices = computed(() => {
  const children = new Map<string, Set<string>>()
  const options = new Map<Facet, Set<string>>()
  for (const key of visibleFacets.value) options.set(key, new Set())
  for (const row of rows) {
    if (kind.value && kind.value !== row[3]) continue
    if (zone.value && !inZone(row, zone.value)) continue
    const values = facetsOf(row[1])
    for (const [key, seen] of options) seen.add(values[key])
    let parent = ''
    for (let length = 3; length < row[0].length; length++) {
      const prefix = row[0].slice(0, length)
      if (!nodes[prefix]) continue
      if (!children.has(parent)) children.set(parent, new Set())
      children.get(parent)!.add(prefix)
      parent = prefix
    }
  }
  return { children, options }
})
const levels = computed(() => ['', ...path.value]
  .map(parent => Array.from(choices.value.children.get(parent) ?? []))
  .filter(level => level.length))
function selectPrefix(depth: number, event: Event) {
  const code = (event.target as HTMLSelectElement).value
  path.value = path.value.slice(0, depth)
  if (code) path.value.push(code)
  clearedForCode.value = false
}

const matches = computed(() => searchTrauma({
  kind: kind.value,
  zone: zone.value,
  query: query.value,
  prefix: path.value[path.value.length - 1],
  ...facets.value
}))
const visibleRows = computed(() => matches.value.slice(0, limit.value).map(index => rows[index]))
watch(matches, () => { limit.value = pageSize })
</script>

<template>
  <section class="trauma-search" data-testid="trauma-search-panel" aria-label="外傷碼進階搜尋">
    <div class="query-row" role="search" aria-label="搜尋外傷碼">
      <label class="query-box">
        <Search aria-hidden="true" />
        <input
          ref="queryInput" v-model="query" type="search" maxlength="160" autocomplete="off"
          spellcheck="false" data-testid="trauma-search-query" aria-label="外傷診斷名稱或代碼"
          placeholder="輸入診斷名稱、英文或代碼，例如 右側 橈骨、radius、S52.501"
        />
      </label>
      <button type="button" data-testid="trauma-search-clear" @click="reset">
        <RefreshLeft aria-hidden="true" /> 清除全部
      </button>
    </div>

    <div class="search-body">
      <aside class="filters" aria-label="外傷篩選">
        <h2>篩選條件</h2>
        <div class="fields">
          <label class="wide">外傷類型
            <select v-model="kind" data-testid="trauma-filter-kind" @change="changeKind">
              <option value="">全部外傷</option>
              <option v-for="(label, key) in categories" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
          <label class="wide">解剖區域
            <select v-model="zone" data-testid="trauma-filter-zone" @change="resetDetails">
              <option value="">全部區域</option>
              <option v-for="key in availableZones" :key="key" :value="key">{{ zones[key] }}</option>
            </select>
          </label>
          <label v-for="key in visibleFacets" :key="key" :class="{ wide: key === 'healing' || key === 'degree' }">
            {{ facetNames[key] }}
            <select
              v-model="facets[key]" :title="facetLabels[key][facets[key]]"
              :data-testid="`trauma-filter-${key}`" @change="clearedForCode = false"
            >
              <option value="">全部</option>
              <template v-for="(label, value) in facetLabels[key]" :key="value">
                <option v-if="choices.options.get(key)?.has(value)" :value="value">{{ label }}</option>
              </template>
            </select>
          </label>
        </div>
        <template v-if="levels.length">
          <h3>依 ICD-10-CM 分類細查</h3>
          <div class="fields">
            <label v-for="(level, depth) in levels" :key="depth" class="wide">
              <select
                :value="path[depth] || ''" :title="nodes[path[depth]]"
                :aria-label="`第 ${depth + 1} 層分類`" :data-testid="`trauma-filter-prefix-${depth}`"
                @change="selectPrefix(depth, $event)"
              >
                <option value="">{{ depth ? '全部細項' : '全部分類' }}</option>
                <option v-for="prefix in level" :key="prefix" :value="prefix">
                  {{ prefix }} · {{ nodes[prefix] }}
                </option>
              </select>
            </label>
          </div>
        </template>
        <p class="note">分類標題僅供篩選。請依病歷核對中英文名稱、側別與照護階段後再複製。</p>
      </aside>

      <section class="results" aria-label="相符診斷碼">
        <div class="summary" role="status" data-testid="trauma-search-count">
          <h2>找到 {{ matches.length.toLocaleString() }} 個完整碼</h2>
          <span v-if="clearedForCode">已依完整碼清除其他篩選條件</span>
          <span v-else-if="matches.length > visibleRows.length">已顯示前 {{ visibleRows.length }} 筆</span>
        </div>
        <div v-if="!matches.length" class="empty">
          <h3>沒有符合條件的外傷碼</h3>
          <p>請縮短關鍵字或調整篩選條件。可輸入完整碼直接跨類別搜尋。</p>
          <button v-if="hasFilters" type="button" @click="resetFilters">清除篩選，保留關鍵字</button>
        </div>
        <article v-for="[code, en, zh] in visibleRows" :key="code" :data-testid="`trauma-row-${code}`">
          <code>{{ code }}</code>
          <div class="diagnosis">
            <strong>{{ zh }}</strong>
            <p lang="en">{{ en }}</p>
            <p v-if="caution(code)" class="warning">{{ cautionReason(code) }}，請先核對健保署資料。</p>
          </div>
          <button
            v-if="!caution(code)" type="button" :aria-label="`複製 ${code}`"
            :data-testid="`trauma-copy-${code}`" @click="emit('copy', code)"
          >
            <CopyDocument aria-hidden="true" /> 複製
          </button>
        </article>
        <div v-if="matches.length > pageSize" class="more">
          <button v-if="matches.length > limit" type="button" data-testid="trauma-search-more" @click="limit += pageSize">
            再顯示 {{ Math.min(matches.length - limit, pageSize) }} 筆
          </button>
          <button type="button" @click="focus">回到搜尋</button>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.trauma-search { color: var(--opd-text-primary); font-size: var(--font-size-base); }
.query-row, .query-box, .summary, .trauma-search button { display: flex; align-items: center; gap: 8px; }
.query-row { gap: 12px; margin-bottom: 14px; }
.query-box { flex: 1; position: relative; min-width: 0; }
.query-box svg { position: absolute; left: 14px; color: var(--opd-brand); width: 20px; }
.query-box input, .filters select {
  width: 100%; min-width: 0; color: var(--opd-text-primary); background: var(--opd-input-bg);
  border: 1px solid var(--opd-border-strong); border-radius: var(--opd-radius-sm);
}
.query-box input { font-size: var(--font-size-md); padding: 9px 14px 9px 44px; min-height: 44px; }
.query-box input::placeholder { color: var(--opd-text-muted); }
.trauma-search button {
  white-space: nowrap; justify-content: center; padding: 7px 13px; min-height: 38px; border-radius: var(--opd-radius-sm);
  background: var(--opd-brand-50); color: var(--opd-brand-700); border: 1px solid transparent;
}
.trauma-search button:hover { border-color: var(--opd-brand); box-shadow: none; }
.trauma-search .query-row button { background: var(--opd-panel); border-color: var(--opd-border-strong); min-height: 44px; }
button svg { width: 17px; height: 17px; }
.search-body { display: grid; grid-template-columns: clamp(290px, 26%, 350px) minmax(0, 1fr); gap: 16px; align-items: start; }
.filters, .results {
  background: var(--opd-panel); border: 1px solid var(--opd-border); min-width: 0;
  border-radius: var(--opd-radius-md); box-shadow: var(--opd-shadow-xs);
}
.filters { padding: 15px; }
.fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.filters label { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; min-width: 0; font-weight: 600; font-size: var(--font-size-sm); }
.filters select { font-weight: 400; padding: 7px; min-height: 36px; text-overflow: ellipsis; }
.filters select:has(option:checked:not(:first-child)) { color: var(--opd-brand-700); border-color: var(--opd-brand); }
.wide { grid-column: 1 / -1; }
.filters h2, .filters h3 { margin-bottom: 10px; }
.filters h3 { padding-top: 13px; margin-top: 16px; border-top: 1px solid var(--opd-border); font-size: var(--font-size-base); }
h2 { font-size: var(--font-size-lg); }
.note, .summary span, .diagnosis p, .empty p { font-size: var(--font-size-sm); color: var(--opd-text-secondary); }
.note { margin-top: 14px; }
.summary { justify-content: space-between; flex-wrap: wrap; padding: 15px 18px; border-bottom: 1px solid var(--opd-border); }
article { display: grid; grid-template-columns: 106px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 14px 18px; }
article + article { border-top: 1px solid var(--opd-border); }
article:hover, article:focus-within { background: var(--opd-bg-subtle); }
code { font: 700 var(--font-size-xl)/1.4 var(--opd-font-family-mono); color: var(--opd-brand-700); user-select: all; }
.diagnosis { overflow-wrap: anywhere; }
.diagnosis strong { font-weight: 600; font-size: var(--font-size-md); }
.diagnosis p { margin-top: 3px; line-height: 1.5; }
.diagnosis .warning { color: var(--opd-status-warn-ink); background: var(--opd-status-warn-bg); padding: 5px 9px; border-radius: 6px; }
.empty { text-align: center; padding: 36px 15px; }
.empty p { margin: 8px auto 16px; }
.empty button { margin: auto; }
.more { display: flex; justify-content: center; gap: 12px; margin: 12px; }
.more button:first-child { flex: 1; }
@media (max-width: 900px) {
  .search-body { grid-template-columns: 1fr; }
  .fields { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .wide { grid-column: span 2; }
}
@media (max-width: 600px) {
  .fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  article { grid-template-columns: 1fr auto; gap: 6px; }
  .diagnosis { grid-column: 1 / -1; grid-row: 2; }
}
</style>
