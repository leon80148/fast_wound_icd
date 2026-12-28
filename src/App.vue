<script setup lang="ts">
import { ElConfigProvider } from 'element-plus'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import TraumaAtlasView from './views/TraumaAtlasView.vue'
</script>

<template>
  <ElConfigProvider :locale="zhTw" :z-index="3000">
    <main class="app-shell">
      <TraumaAtlasView />
    </main>
  </ElConfigProvider>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  max-width: 1400px;
  width: 100%;
  margin: 0 auto;
  padding: var(--opd-spacing-lg);
}

@media (max-width: 720px) {
  .app-shell {
    padding: var(--opd-spacing-md) 12px 32px;
  }
}
</style>
