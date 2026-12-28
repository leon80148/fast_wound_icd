<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { ElDialog, ElMessage } from 'element-plus'
import { Aim, Moon, QuestionFilled, RefreshLeft, Search, Sunny } from '@element-plus/icons-vue'
import { TRAUMA_SEARCH_SHORTCUT } from '../data/shortcuts'
import { attribution, caution } from '../data/catalog'
import { zoneForSite } from '../data/search'
import { useClipboard } from '../composables/useClipboard'
import { useTheme } from '../composables/useTheme'
import TraumaQuick from '../components/trauma/TraumaQuick.vue'
import TraumaSearch from '../components/trauma/TraumaSearch.vue'

const mode = ref<'quick' | 'search'>('quick')
const seed = ref({ kind: '', zone: '' })
const resetKey = ref(0)
const about = ref(false)
const search = ref<InstanceType<typeof TraumaSearch>>()
const { copy } = useClipboard()
const { isDark, toggleTheme } = useTheme()
const copying = ref(false)

function openSearch(kind = '', site = '') {
  seed.value = { kind, zone: zoneForSite(site, kind) }
  mode.value = 'search'
  nextTick(() => search.value?.focus())
}

function onKey(event: KeyboardEvent) {
  if (event.key !== TRAUMA_SEARCH_SHORTCUT.key || event.ctrlKey || event.metaKey || event.altKey ||
      event.shiftKey || event.repeat || event.defaultPrevented || event.isComposing ||
      document.body.classList.contains('el-popup-parent--hidden') ||
      (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))) return
  event.preventDefault()
  if (mode.value === 'search') search.value?.focus()
  else openSearch()
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))

async function copyCode(code: string) {
  if (copying.value || caution(code)) return
  copying.value = true
  try {
    if (await copy(code)) ElMessage.success('已複製 ' + code)
    else ElMessage.error('複製失敗，請選取畫面上的代碼手動複製。')
  } finally {
    copying.value = false
  }
}

function reset() {
  seed.value = { kind: '', zone: '' }
  resetKey.value++
  mode.value = 'quick'
}
</script>

<template>
  <div class="atlas" data-testid="trauma-atlas">
    <header class="toolbar">
      <h1>外傷快查 <small>ICD-10-CM</small></h1>
      <div class="modes" role="group" aria-label="查詢模式">
        <button data-testid="trauma-quick" :aria-pressed="mode === 'quick'" @click="mode = 'quick'">
          <Aim />人體圖快查
        </button>
        <button data-testid="trauma-open-search" :aria-pressed="mode === 'search'"
          @click="mode === 'search' ? search?.focus() : openSearch()">
          <Search />全部外傷搜尋 <kbd>{{ TRAUMA_SEARCH_SHORTCUT.keyLabel }}</kbd>
        </button>
      </div>
      <div class="tools">
        <button
          data-testid="trauma-theme-toggle"
          :aria-label="isDark ? '切換為淺色主題' : '切換為深色主題'"
          :title="isDark ? '切換為淺色主題' : '切換為深色主題'"
          @click="toggleTheme"
        >
          <Sunny v-if="isDark" />
          <Moon v-else />
        </button>
        <button @click="about = true"><QuestionFilled />使用說明</button>
        <button data-testid="trauma-reset" @click="reset"><RefreshLeft />重設</button>
      </div>
    </header>

    <TraumaQuick v-show="mode === 'quick'" :key="resetKey" @search="openSearch" @copy="copyCode" />
    <TraumaSearch v-if="mode === 'search'" ref="search"
      :initial-kind="seed.kind" :initial-zone="seed.zone" @copy="copyCode" />

    <footer>
      <span>
        健保署 ICD-10-CM 2023 年版 · 中譯更新 2026-08-27 ·
        <a href="https://github.com/leon80148/fast_wound_icd" target="_blank" rel="noopener noreferrer">GitHub</a>
      </span>
      <span>請依病歷核對完整診斷與照護階段，部分情況需合併其他代碼。</span>
    </footer>
    <ElDialog v-model="about" title="外傷快查使用說明" width="min(630px, 90vw)" destroy-on-close>
      <div class="guide">
        <h3>人體圖快查</h3>
        <p>依病人自身左右側選擇部位。手足可以放大，細部位置也可從部位清單選取。快查提供八種常見外傷，未明示開放傷、開放性咬傷及非毒性昆蟲咬傷各有獨立按鈕。胸腹開放傷只列未穿入體腔者。</p>
        <h3>全部外傷搜尋</h3>
        <p>在圖上選好部位，從「其他外傷」帶入解剖區域，或按上方「全部外傷搜尋」查完整範圍。可輸入代碼、中英文關鍵字並逐層篩選。圖形和分類只供定位，請核對正式名稱。</p>
        <h3>第七碼的使用</h3>
        <p>一般外傷的 A 代表接受積極治療，D 表示恢復期的例行照護，S 用於後遺症。請依治療階段選碼，骨折另有開放、閉鎖與癒合等細分。詳見健保署疾病分類編碼指引第十六節。</p>
        <h3>資料來源與範圍</h3>
        <p>收錄 S 類、T07、T14、T20–T32 的完整碼，不含外因碼。查詢完全在瀏覽器本機完成，無外部請求，也不保存查詢紀錄。按「複製」僅將所選代碼寫入系統剪貼簿。</p>
        <p>{{ attribution }}</p>
      </div>
    </ElDialog>
  </div>
</template>

<style scoped>
.atlas {
  --atlas-ink: var(--opd-header-tab-fg);
  --atlas-tint: color-mix(in srgb, var(--opd-brand) 11%, var(--opd-panel));
  --atlas-gap: clamp(12px, 1.2vw, 18px);
  color: var(--opd-text-primary);
}
.toolbar, .tools, .modes, button, h1, footer {
  display: flex;
  align-items: center;
}
.toolbar, footer { justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.toolbar { margin-bottom: var(--atlas-gap); }
h1 { font-size: 22px; gap: 12px; }
small { font-size: 13px; color: var(--opd-muted); letter-spacing: .04em; }
.modes, .tools { gap: 4px; }
.modes {
  background: var(--opd-panel);
  border: 1px solid var(--opd-panel-border);
  border-radius: var(--opd-radius-md);
  padding: 3px;
}
button {
  gap: 7px;
  min-height: 36px;
  padding: 6px 14px;
  background: transparent;
  color: var(--opd-muted);
  border-radius: var(--opd-radius-sm);
  border: 0;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}
button svg { width: 17px; height: 17px; }
button:hover { background: var(--atlas-tint); color: var(--atlas-ink); }
button[aria-pressed=true] { background: var(--opd-header-bg); color: var(--opd-header-fg); }
kbd { font: 13px var(--opd-font-family-mono); padding: 1px 5px; border: 1px solid currentColor; border-radius: 4px; }
footer { font-size: 12px; color: var(--opd-text-muted); margin-top: 10px; }
footer a { color: var(--atlas-ink); font-weight: 600; }
.guide { display: grid; gap: 8px; line-height: 1.7; color: var(--opd-text-secondary); }
.guide h3 { font-size: 16px; color: var(--atlas-ink); }
@media (max-width: 910px) {
  button { padding-inline: 8px; font-size: 13px; }
  h1 { font-size: 18px; }
}
@media (max-width: 799px) {
  .modes { order: 3; width: 100%; }
  .modes button { flex: 1; justify-content: center; }
}
</style>
