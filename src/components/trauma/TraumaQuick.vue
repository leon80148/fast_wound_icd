<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElDialog } from 'element-plus'
import { Aim, ArrowRight, Check, CopyDocument, Document, Grid, InfoFilled } from '@element-plus/icons-vue'
import { categories, caution, quickMatches, rows, sites } from '../../data/catalog'
import TraumaMap from './TraumaMap.vue'

const emit = defineEmits<{ copy: [code: string]; search: [kind: string, site: string] }>()
const site = ref('')
const kind = ref('')
const foreign = ref<boolean | null>(null)
const nail = ref<boolean | null>(null)
const compare = ref(false)

const injuries = [
  ['contusion', '挫傷', '#694faf', 'M10 8q3-4 7-2l5 2q5 3 3 8t-7 7q-6 3-10-2-5-6 2-13Z M11 14l2 2m5 2h.4m1.6-6h.3m-6-2h.3m-3 10h.3m5-6h.2'],
  ['abrasion', '擦傷', '#b74631', 'M7 17 17 7m-7 15L23 9M15 25l10-10M8 11l2-2m12 14 2-2'],
  ['laceration', '撕裂傷', '#b14460', 'M6 23 25 9M7 16l5 7m0-11 5 7m0-11 5 7'],
  ['puncture', '穿刺傷', '#376aa2', 'M14 18 22 5 27 9 12 20M9 15a8 5 0 1 0 10 3'],
  ['open', '開放傷', '#a95623', 'M5 19q8-10 22-7-8 11-22 7zM7 14 4 11m7 0-1-4m6 2 1-4m2 17 1 4m3-7 4 2m-13 2-1 4'],
  ['bite', '咬傷', '#ad4d36', 'M6 16Q6 5 16 5t10 11M9 21q7 9 14 0'],
  ['foreign', '表淺異物', '#316f84', 'M11 21 18 6 23 10 11 21zM4 18h5m9 0h10M5 23q8 4 22 0'],
  ['insect', '昆蟲咬傷', '#487742', 'M16 12v13m-4-10-6-3m6 7H5m7 4-5 3m13-11 6-3m-6 7h7m-7 4 5 3M12 11a4 4 0 0 1 8 0m-6-4-3-3m7 3 3-3M10 17a6 6 0 0 1 12 0v3a6 6 0 0 1-12 0z'],
]
const more = [['fracture', '骨折'], ['sprain', '扭傷'], ['strain', '拉傷'], ['dislocation', '脫臼'], ['burn', '燒傷']]
const stages = [
  ['初期照護', '接受積極治療'],
  ['後續照護', '恢復期例行照護'],
  ['後遺症', '需併列後遺病況碼'],
]

function select(nextSite: string, nextKind: string) {
  if (nextSite === site.value && nextKind === kind.value) return
  site.value = nextSite
  kind.value = nextKind
  foreign.value = null
  nail.value = null
  compare.value = false
}

const matches = computed(() => quickMatches(site.value, kind.value, foreign.value, nail.value))
const diagnosis = computed(() => {
  const { askForeign, askNail, groups } = matches.value
  if ((askForeign && foreign.value === null) || (askNail && nail.value === null) || groups.length !== 1) return
  return groups[0].map(index => rows[index])
})
const nailLabel = computed(() => site.value.endsWith('_toe') ? '趾甲受損' : '指甲受損')
const includesCaution = computed(() => diagnosis.value?.some(([code]) => caution(code)))
</script>

<template>
  <div class="workspace" data-testid="trauma-workspace">
    <TraumaMap :site="site" :kind="kind" @select="select($event, kind)" />
    <div class="controls">
      <section class="card">
        <h2><Grid />外傷類型</h2>
        <div class="injuries">
          <button v-for="[id, label, color, path] in injuries" :key="id"
            :data-testid="'trauma-kind-' + id" :aria-pressed="kind === id"
            :title="categories[id]" @click="select(site, id)">
            <svg viewBox="0 0 32 32" aria-hidden="true" :style="{ color }">
              <rect width="32" height="32" rx="10" fill="currentColor" opacity=".12" />
              <path :d="path" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"
                :stroke-dasharray="id === 'bite' ? '2.25 4' : undefined" :stroke-width="id === 'bite' ? 3.6 : 2" />
            </svg>
            {{ label }}<Check v-if="kind === id" class="check" aria-hidden="true" />
          </button>
        </div>
        <div class="more">
          <span>其他外傷</span>
          <button v-for="[id, label] in more" :key="id" :data-testid="'trauma-more-' + id"
            :title="categories[id]" @click="emit('search', id, site)">{{ label }}</button>
          <button @click="emit('search', '', site)">{{ site ? '同區更多' : '更多' }}<ArrowRight /></button>
        </div>
      </section>
      <section class="card result" data-testid="trauma-result" aria-label="診斷碼">
        <div class="heading">
          <h2><Document />診斷碼</h2>
          <button v-if="site && kind && matches.groups.length" data-testid="trauma-compare"
            @click="compare = true">{{ diagnosis ? '核對完整名稱' : '比較候選碼' }}<ArrowRight /></button>
        </div>
        <div v-if="!site || !kind" class="empty" role="status">
          <Aim />
          <h3>{{ site ? sites[site] : kind ? categories[kind] : '從受傷部位或外傷類型開始' }}</h3>
          <p v-if="site">選擇上方外傷類型，即可核對代碼。</p>
          <p v-else-if="kind">點選圖中部位或使用部位清單。</p>
          <p v-else>需要查詢病名或已有代碼？請使用「全部外傷搜尋」。</p>
        </div>
        <template v-else>
          <div class="diagnosis" aria-live="polite">
            <h3>{{ diagnosis ? diagnosis[0][2].replace(/之初期照護$/, '') : sites[site] + categories[kind] }}</h3>
            <p v-if="diagnosis" lang="en">{{ diagnosis[0][1].split(', initial encounter')[0] }}</p>
          </div>
          <div v-if="matches.askForeign || matches.askNail" class="details">
            <div v-if="matches.askForeign" role="group" aria-label="異物">
              異物
              <button v-for="value in [false, true]" :key="String(value)" :data-testid="'trauma-foreign-' + value"
                :aria-pressed="foreign === value" @click="foreign = foreign === value ? null : value">{{ value ? '有' : '無' }}</button>
            </div>
            <div v-if="matches.askNail" role="group" :aria-label="nailLabel">
              {{ nailLabel }}
              <button v-for="value in [false, true]" :key="String(value)" :data-testid="'trauma-nail-' + value"
                :aria-pressed="nail === value" @click="nail = nail === value ? null : value">{{ value ? '有' : '無' }}</button>
            </div>
          </div>
          <div v-if="!matches.groups.length" class="empty" role="status">
            <h3>這個組合沒有快查對應</h3>
            <p>請確認受傷構造及正式名稱，或查看此類所有部位。</p>
            <button class="copy" @click="emit('search', kind, '')">查看全部{{ categories[kind] }}</button>
          </div>
          <div v-else-if="!diagnosis" class="empty" role="status">
            <h3>請確認傷口細節</h3>
            <p>尚有 {{ matches.groups.length }} 組候選，請依病歷選擇上方條件。</p>
          </div>
          <template v-else>
            <div class="codes">
              <article v-for="([code, en, zh], step) in diagnosis" :key="code" :title="zh + '\n' + en">
                <div class="phase">
                  <strong>{{ stages[step][0] }}</strong>
                  <small>{{ stages[step][1] }}</small>
                </div>
                <code>{{ code.slice(0, -1) }}<b>{{ code.slice(-1) }}</b></code>
                <button v-if="caution(code)" @click="compare = true">核對譯名</button>
                <button v-else class="copy" :data-testid="'trauma-quick-copy-' + code"
                  :aria-label="'複製 ' + code" @click="emit('copy', code)"><CopyDocument />複製</button>
              </article>
            </div>
            <p v-if="includesCaution" class="warning">部分中英文傷勢描述不一致，請先核對正式資料。</p>
            <p v-else class="hint"><InfoFilled />{{ diagnosis[0][1].includes('without penetration')
              ? '限未穿入體腔的傷口，請確認傷勢與正式名稱。'
              : '依照護階段選碼，積極治療可能涵蓋多次就診。' }}</p>
          </template>
        </template>
      </section>
    </div>
    <ElDialog v-model="compare" title="核對完整中英文名稱" width="min(780px, 92vw)" destroy-on-close>
      <div v-for="index in matches.groups.flat()" :key="index" class="comparison">
        <code>{{ rows[index][0] }}</code>
        <div>
          <strong>{{ rows[index][2] }}</strong>
          <p lang="en">{{ rows[index][1] }}</p>
          <p v-if="caution(rows[index][0])" class="warning">中英文傷勢描述不一致，請核對官方資料。</p>
        </div>
        <button v-if="!caution(rows[index][0])" class="copy" :aria-label="'複製 ' + rows[index][0]"
          @click="emit('copy', rows[index][0])"><CopyDocument />複製</button>
      </div>
    </ElDialog>
  </div>
</template>

<style scoped>
.workspace {
  display: grid;
  grid-template-columns: minmax(0, .92fr) minmax(0, 1.08fr);
  gap: var(--atlas-gap);
  min-height: clamp(515px, calc(100dvh - 177px), 830px);
}
.card {
  padding: clamp(14px, 1.32vw, 20px);
  border: 1px solid var(--opd-panel-border);
  border-radius: var(--opd-radius-lg);
  background: var(--opd-panel);
  box-shadow: var(--opd-shadow-xs);
}
button, h2, .heading, .more, .details, .details div, .hint, article { display: flex; align-items: center; gap: 8px; }
button {
  cursor: pointer;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: var(--opd-radius-sm);
  color: var(--atlas-ink);
  background: transparent;
  padding: 5px 10px;
  min-height: 32px;
  font-size: 14px;
  font-weight: 600;
}
button:hover { background: var(--atlas-tint); border-color: var(--opd-brand); }
button svg { width: 16px; height: 16px; flex-shrink: 0; }
h2 { font-size: 17px; }
h2 svg { width: 19px; height: 19px; color: var(--atlas-ink); }
.controls, .result, .phase, .empty { display: flex; flex-direction: column; }
.controls { gap: var(--atlas-gap); }
.injuries { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
.injuries button {
  padding: 8px 4px;
  position: relative;
  border: 1px solid var(--opd-panel-border);
  min-height: clamp(50px, 7vh, 70px);
  font-size: 15px;
  color: var(--opd-ink);
}
.injuries svg:first-child { width: 30px; height: 30px; }
html.dark .injuries svg:first-child { filter: brightness(1.65) saturate(.8); }
.injuries .check { position: absolute; top: 3px; right: 3px; width: 14px; height: 14px; }
.injuries button:hover, .injuries button[aria-pressed=true] {
  background: var(--atlas-tint);
  border-color: var(--opd-brand);
  color: var(--atlas-ink);
}
.injuries button[aria-pressed=true] { box-shadow: inset 0 0 0 .5px var(--opd-brand); }
.more { flex-wrap: wrap; gap: 4px; font-size: 13px; color: var(--opd-muted); }
.more span { margin-right: 6px; }
.more button, .heading button { padding: 3px 8px; gap: 3px; }
.more svg, .heading button svg { width: 14px; }
.result { flex: 1; gap: clamp(10px, 1.6vh, 18px); }
.heading { justify-content: space-between; min-height: 32px; }
.diagnosis h3 { font-size: clamp(18px, 1.5vw, 23px); line-height: 1.35; }
.diagnosis p { margin-top: 3px; font-size: 14px; color: var(--opd-muted); }
.details { flex-wrap: wrap; gap: 8px 22px; font-size: 14px; font-weight: 600; }
.details div { gap: 4px; }
.details button { min-width: 44px; background: var(--opd-bg-subtle); padding-block: 3px; }
.details button:first-child { margin-left: 5px; }
.details button[aria-pressed=true] { background: var(--opd-header-bg); color: var(--opd-header-fg); }
.codes { flex: 1; display: grid; gap: 8px; }
article {
  justify-content: space-between;
  border: 1px solid var(--opd-panel-border);
  border-radius: 10px;
  padding: 8px 14px;
}
.phase { min-width: 135px; }
.phase strong { font-size: 15px; }
.phase small, .hint, .warning { font-size: 13px; color: var(--opd-muted); }
.hint svg { color: var(--atlas-ink); height: 16px; width: 16px; }
.warning { color: var(--opd-status-warn-ink); background: var(--opd-status-warn-bg); padding: 5px 8px; }
code { font: 600 22px var(--opd-font-family-mono); user-select: text; }
code b { color: var(--atlas-ink); }
.copy { min-width: 84px; min-height: 38px; background: var(--atlas-tint); }
.copy:hover { color: var(--opd-header-fg); background: var(--opd-header-bg); }
.empty { flex: 1; align-items: center; justify-content: center; gap: 10px; text-align: center; padding-block: 16px; }
.empty svg { width: 36px; height: 36px; color: var(--opd-brand); }
.empty h3 { font-size: 18px; }
.empty p, .comparison p { font-size: 14px; color: var(--opd-muted); }
.comparison { display: grid; grid-template-columns: 104px 1fr auto; gap: 14px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--opd-panel-border); }
.comparison code { font-size: 18px; }
@media (max-height: 800px) {
  .card { padding: 12px 16px; }
  .result { gap: 8px; }
  article { padding: 6px 12px; }
  .injuries { gap: 8px; margin: 8px 0; }
  .injuries button { min-height: 48px; }
}
@media (max-width: 1150px) {
  .injuries button { gap: 5px; font-size: 14px; }
  .injuries svg:first-child { width: 24px; height: 24px; }
  .more button { padding-inline: 6px; }
  .more { gap: 2px; }
}
@media (min-width: 800px) and (max-width: 960px) {
  .workspace { grid-template-columns: minmax(340px, .9fr) minmax(0, 1.1fr); }
  .card { padding: 10px; }
  .injuries { gap: 5px; }
  .injuries button { font-size: 13px; gap: 3px; }
  .injuries svg:first-child { width: 20px; height: 20px; }
  .injuries .check { width: 10px; height: 10px; right: 1px; top: 1px; }
  .more button { font-size: 13px; padding-inline: 4px; }
  .more span { display: none; }
  article { padding: 6px 9px; }
  .phase { min-width: 104px; }
  .phase small { font-size: 12px; }
  code { font-size: 19px; }
  .copy { min-width: 68px; padding-inline: 6px; }
}
@media (max-width: 799px) {
  .workspace { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
  .injuries { grid-template-columns: repeat(2, 1fr); }
  article { padding: 6px; }
  .phase { min-width: 0; }
  code { font-size: 17px; }
  .copy { min-width: 0; padding-inline: 5px; }
  .comparison { grid-template-columns: 1fr auto; }
  .comparison div { grid-row: 2; grid-column: 1 / -1; }
}
</style>
