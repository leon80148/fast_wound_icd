<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowLeft, ArrowRight, Close, FullScreen, List, Switch } from '@element-plus/icons-vue'
import { lookup, sites } from '../../data/catalog'
import TraumaFigure from './TraumaFigure.vue'
import { mapGeometry } from './trauma-geometry'

const props = defineProps<{ site: string; kind: string }>()
const emit = defineEmits<{ select: [site: string] }>()

const siteIds = Object.keys(sites)
const sections = [
  { id: '@head', name: '頭臉與頸部', keys: siteIds.filter(k => /head|scalp|nose|lip|oral_cavity|neck|eyelid|_ear|cheek/.test(k)) },
  { id: '@torso', name: '胸腹與背部', keys: siteIds.filter(k => /torso|abdomen|region|lower_back/.test(k)) },
  { id: 'upper', name: '上肢與手指', keys: siteIds.filter(k => /arm|shoulder|elbow|wrist|hand|thumb|finger/.test(k)) },
  { id: 'lower', name: '下肢與腳趾', keys: siteIds.filter(k => /hip|thigh|knee|leg|ankle|foot|toe/.test(k)) },
  { id: '@pelvis', name: '會陰部', keys: ['penis', 'scrotum', 'vagina', 'anus'] },
]

function detailFor(site: string) {
  const side = site.split('_')[0]
  if (/finger|thumb|_hand$/.test(site)) return side + '_hand'
  if (/toe|_foot$/.test(site)) return side + '_foot'
  return ''
}

function torsoView(site: string) {
  if (/back|buttock/.test(site)) return 'back'
  if (/torso|abdomen|region/.test(site)) return 'front'
}

const back = ref(torsoView(props.site) === 'back')
const detail = ref(detailFor(props.site))
const hovered = ref('')
const stage = ref<HTMLElement>()
const size = ref({ width: 460, height: 440 })
const geometry = computed(() => mapGeometry(size.value.width, size.value.height, back.value, detail.value))
const side = computed(() => detail.value.startsWith('right') ? '右' : '左')
const isHand = computed(() => detail.value.endsWith('_hand'))
const selected = computed(() => {
  const key = props.site
  if (detail.value || !key || key === 'neck') return key
  const zoom = detailFor(key)
  if (zoom) return '@' + zoom
  return sections.find(s => s.id.startsWith('@') && s.keys.includes(key))?.id ?? key
})
const picker = ref<HTMLDialogElement>()
const search = ref<HTMLInputElement>()
const section = ref('')
const query = ref('')
const visibleGroups = computed(() => sections
  .filter(s => !section.value || s.id === section.value)
  .map(s => ({ ...s, keys: s.keys.filter(k => sites[k].includes(query.value.trim())) }))
  .filter(s => s.keys.length))

function available(key: string) {
  return !props.kind || key.startsWith('@') || !!lookup[key]?.[props.kind]?.length
}

function pinTitle(id: string, label: string) {
  if (!id.startsWith('@')) return sites[id] + (available(id) ? '' : '，此傷型無快查碼')
  if (id.endsWith('_hand') || id.endsWith('_foot')) {
    return '放大' + (id.startsWith('@right') ? '右' : '左') + (id.endsWith('_hand') ? '手與手指' : '足與足趾')
  }
  return '展開' + label + '部位'
}

async function openPicker(id = '') {
  section.value = id
  query.value = ''
  await nextTick()
  picker.value?.showModal()
  search.value?.focus()
}

function chooseFromList(key: string) {
  picker.value?.close()
  detail.value = detailFor(key)
  const view = torsoView(key)
  if (view) back.value = view === 'back'
  emit('select', key)
}

function changeView(showBack: boolean) {
  // The same trunk shape opens different sites. Do not highlight a front wound on the back.
  if (showBack !== back.value && torsoView(props.site)) emit('select', '')
  back.value = showBack
}

async function zoom(next: string) {
  hovered.value = ''
  detail.value = next
  if (next) emit('select', '')
  await nextTick()
  const target = stage.value?.querySelector<HTMLButtonElement>('.pin.selected')
    ?? stage.value?.querySelector<HTMLButtonElement>('.pin')
  target?.focus({ preventScroll: true })
}

function choose(id: string) {
  if (sections.some(s => s.id === id)) return openPicker(id)
  if (id.startsWith('@')) return zoom(id.slice(1))
  emit('select', id)
}

function hit(event: Event) {
  return (event.target as Element).closest<SVGElement>('[data-part]')?.dataset.part ?? ''
}

function selectShape(event: Event) {
  const id = hit(event)
  if (id) choose(id)
}

let observer: ResizeObserver | undefined
onMounted(() => {
  if (!stage.value) return
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (width && height) size.value = { width, height }
  })
  observer.observe(stage.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="trauma-map" data-testid="trauma-map" aria-label="受傷部位">
    <div class="map-bar">
      <h2><FullScreen aria-hidden="true" />受傷部位</h2>
      <button v-if="detail" type="button" data-testid="trauma-overview" @click="zoom('')">
        <ArrowLeft aria-hidden="true" />返回全身
      </button>
      <div v-else class="views" role="group" aria-label="人體方向">
        <button type="button" data-testid="trauma-front" :aria-pressed="!back" @click="changeView(false)">正面</button>
        <button type="button" data-testid="trauma-back" :aria-pressed="back" @click="changeView(true)">背面</button>
      </div>
      <button type="button" data-testid="trauma-parts" aria-haspopup="dialog" @click="openPicker()">
        <List aria-hidden="true" />部位清單
      </button>
    </div>

    <div ref="stage" class="stage">
      <TraumaFigure
        class="figure"
        :style="{ top: geometry.top + 'px', height: geometry.height + 'px' }"
        :back="back"
        :detail="detail"
        :selected="selected"
        :hovered="hovered"
        @pointerover="hovered = hit($event)"
        @pointerleave="hovered = ''"
        @click="selectShape"
      />
      <svg class="leaders" aria-hidden="true">
        <template v-for="pin in geometry.pins" :key="pin.id">
          <g v-if="pin.path" :class="{ active: selected === pin.id, over: hovered === pin.id }">
            <path :d="pin.path" />
            <circle v-if="selected === pin.id" :cx="pin.x" :cy="pin.y" r="11" class="ring" />
            <circle :cx="pin.x" :cy="pin.y" :r="selected === pin.id ? 4.5 : 2.7" class="point" />
          </g>
        </template>
      </svg>
      <div v-if="detail" class="orientation" aria-live="polite">
        病人{{ side }}{{ isHand ? '手 · 掌面' : '足 · 足背' }}
      </div>
      <div v-else class="orientation" aria-live="polite">
        <span><b>{{ back ? 'L' : 'R' }}</b>病人{{ back ? '左' : '右' }}側</span>
        <span>病人{{ back ? '右' : '左' }}側<b>{{ back ? 'R' : 'L' }}</b></span>
      </div>
      <button
        v-for="pin in geometry.pins"
        :key="pin.id"
        type="button"
        class="pin"
        :class="{
          central: pin.anchor === 'center', selected: selected === pin.id,
          hovered: hovered === pin.id, unavailable: !available(pin.id)
        }"
        :style="{
          top: pin.top + 'px',
          left: pin.anchor === 'center' ? '50%' : pin.anchor === 'left' ? geometry.inset + 'px' : undefined,
          right: pin.anchor === 'right' ? geometry.inset + 'px' : undefined
        }"
        :data-site="pin.id"
        :data-testid="'trauma-part-' + pin.id"
        :aria-label="pinTitle(pin.id, pin.label)"
        :aria-pressed="selected === pin.id"
        :title="pinTitle(pin.id, pin.label)"
        @click="choose(pin.id)"
        @pointerenter="hovered = pin.id"
        @pointerleave="hovered = ''"
        @focus="hovered = pin.id"
        @blur="hovered = ''"
      >
        {{ pin.label }}<ArrowRight v-if="pin.id.startsWith('@')" aria-hidden="true" />
      </button>
    </div>

    <div class="map-note">
      <button
        v-if="detail" type="button" data-testid="trauma-swap"
        @click="zoom((side === '右' ? 'left' : 'right') + (isHand ? '_hand' : '_foot'))"
      >
        <Switch aria-hidden="true" />切換至病人{{ side === '右' ? '左' : '右' }}{{ isHand ? '手' : '足' }}
      </button>
      <span v-else>點選人體或文字，手、足可放大選取</span>
    </div>

    <dialog ref="picker" aria-labelledby="trauma-site-title" @keydown.stop>
      <div class="dialog-heading">
        <h3 id="trauma-site-title">{{ sections.find(s => s.id === section)?.name ?? '部位清單' }}</h3>
        <button type="button" aria-label="關閉部位清單" @click="picker?.close()"><Close aria-hidden="true" /></button>
      </div>
      <input ref="search" v-model="query" type="search" placeholder="搜尋部位，例如右手腕" aria-label="搜尋部位" />
      <div class="choices">
        <p v-if="!visibleGroups.length">查無相符部位，請縮短關鍵字。</p>
        <div v-for="group in visibleGroups" :key="group.id">
          <h4 v-if="!section">{{ group.name }}</h4>
          <button
            v-for="key in group.keys" :key="key" type="button"
            :data-testid="'trauma-site-' + key" :aria-pressed="site === key"
            @click="chooseFromList(key)"
          >
            {{ sites[key] }}<small v-if="!available(key)">無快查碼</small>
          </button>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.trauma-map {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 490px;
  color: var(--opd-ink);
  background: var(--opd-panel);
  border: 1px solid var(--opd-panel-border);
  border-radius: var(--opd-radius-lg);
  overflow: hidden;
  box-shadow: var(--opd-shadow-xs);
  container-type: inline-size;
}

.map-bar, .map-note, .views, h2, button, .orientation, .orientation span, .dialog-heading {
  display: flex;
  align-items: center;
  gap: 6px;
}
.map-bar, .orientation, .dialog-heading { justify-content: space-between; }
.map-bar { padding: 10px 16px; border-bottom: 1px solid var(--opd-panel-border); }
h2 { font-size: 17px; }
button {
  justify-content: center;
  background: transparent;
  border: 0;
  cursor: pointer;
  color: var(--opd-muted);
  font-size: 14px;
  font-weight: 600;
  padding: 6px 9px;
  border-radius: var(--opd-radius-sm);
  white-space: nowrap;
}
button:hover, button.hovered { background: var(--opd-brand-50); color: var(--opd-brand-900); }
button svg, h2 svg { width: 17px; height: 17px; }
h2 svg { color: var(--opd-brand); }
.views { gap: 2px; padding: 3px; border-radius: var(--opd-radius-sm); background: var(--opd-bg-subtle); }
.views button { padding: 4px 14px; }
.views [aria-pressed="true"] {
  background: var(--opd-panel);
  color: var(--opd-brand-700);
  box-shadow: var(--opd-shadow-xs);
}
.stage {
  flex: 1;
  position: relative;
  background: radial-gradient(ellipse at center, var(--opd-status-info-bg), transparent 78%);
}
.stage::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(#8fb3c945 0.7px, transparent 1px);
  background-size: 17px 17px;
  mask-image: radial-gradient(ellipse, black 30%, transparent 85%);
}
.figure, .leaders, .orientation, .pin { position: absolute; }
.figure, .leaders { width: 100%; left: 0; }
.leaders { height: 100%; top: 0; pointer-events: none; fill: none; stroke: currentColor; color: #869eac; }
.leaders .over, .leaders .active { color: var(--opd-brand-700); }
.leaders .point { fill: currentColor; stroke: white; stroke-width: 1.2; }
.leaders .active { stroke-width: 1.9; }
.leaders .ring { fill: #30b4a330; }
.orientation {
  inset: 3% 4% auto;
  color: var(--opd-muted);
  font-size: 14px;
  font-weight: 600;
  pointer-events: none;
}
.orientation b {
  background: var(--opd-status-info-bg);
  color: var(--opd-status-info-ink);
  font-size: 13px;
  border-radius: 5px;
  padding: 1px 6px;
}
.pin {
  color: var(--opd-ink);
  transform: translateY(-50%);
  gap: 3px;
  height: clamp(26px, 6.8%, 38px);
  font-size: 15px;
  padding: 0 8px;
}
.pin svg { width: 13px; height: 13px; color: var(--opd-brand-700); }
.pin.central {
  transform: translate(-50%, -50%);
  font-size: 13px;
  background: var(--opd-panel);
  gap: 0;
  padding-inline: 5px;
  height: 26px;
}
.pin.central:hover { background: var(--opd-brand-50); }
.pin.unavailable { text-decoration: underline dotted; text-underline-offset: 4px; }
.pin.selected, .pin.selected:hover, .choices button[aria-pressed="true"] {
  background: #006f66;
  color: white;
  box-shadow: var(--opd-shadow-sm);
}
.pin.selected svg { color: inherit; }
.map-note {
  border-top: 1px solid var(--opd-panel-border);
  min-height: 40px;
  justify-content: center;
  color: var(--opd-muted);
  font-size: 13px;
}
.map-note button { color: var(--opd-brand-700); }
dialog {
  margin: auto;
  width: min(640px, 92vw);
  padding: 18px;
  background: var(--opd-panel);
  color: var(--opd-ink);
  border: 1px solid var(--opd-panel-border);
  border-radius: var(--opd-radius-lg);
  box-shadow: var(--opd-shadow-xl);
}
dialog::backdrop { background: #101c2b66; }
dialog input {
  width: 100%;
  color: var(--opd-ink);
  background: var(--opd-input-bg);
  border: 1px solid var(--opd-border-strong);
  padding: 8px 12px;
  border-radius: var(--opd-radius-sm);
  margin: 12px 0 6px;
}
.choices { overflow-y: auto; max-height: 58vh; padding: 5px; overscroll-behavior: contain; }
.choices h4 { margin-block: 12px 6px; font-size: 15px; }
.choices button { display: inline-flex; margin: 4px 7px 4px 0; border: 1px solid var(--opd-panel-border); }
.choices small { font-weight: 400; }
@container (width < 440px) {
  .map-bar { padding: 8px; }
  .views button { padding-inline: 9px; }
  .map-bar button { font-size: 13px; }
  .map-bar h2 { font-size: 15px; }
  .orientation { font-size: 12px; }
  .pin { font-size: 13px; padding-inline: 5px; }
  .pin.central { padding-inline: 3px; font-size: 12px; }
}
@container (width < 355px) {
  .map-bar svg { display: none; }
  .map-bar button { padding-inline: 5px; }
}
</style>
