import { ref } from 'vue'

const STORAGE_KEY = 'fast-wound-icd-theme'
const isDark = ref(false)

function applyTheme(dark: boolean) {
  isDark.value = dark
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark)
  }
}

export function initTheme() {
  if (typeof window === 'undefined') return
  let saved: string | null = null
  try {
    saved = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    saved = null
  }
  if (saved === 'dark' || saved === 'light') {
    applyTheme(saved === 'dark')
    return
  }
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  applyTheme(prefersDark)
}

export function useTheme() {
  function toggleTheme() {
    const next = !isDark.value
    applyTheme(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }

  return { isDark, toggleTheme }
}
