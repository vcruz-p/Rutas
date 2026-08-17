import { ref, watch } from 'vue'

const STORAGE_KEY = 'fleet-theme'

function getInitialTheme(): 'light' | 'dark' {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark'
  return 'light'
}

const isDark = ref<'light' | 'dark'>(getInitialTheme())

function applyTheme(dark: boolean) {
  if (dark) {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
}

applyTheme(isDark.value === 'dark')

watch(isDark, (val) => {
  applyTheme(val === 'dark')
  localStorage.setItem(STORAGE_KEY, val)
})

export function useTheme() {
  function toggle() {
    isDark.value = isDark.value === 'dark' ? 'light' : 'dark'
  }
  return { isDark, toggle }
}
