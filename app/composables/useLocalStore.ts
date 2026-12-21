import { ref, watch, type Ref } from 'vue'

export function createLocalStore<T extends object>(key: string, initial: () => T) {
  const state = ref(initial()) as Ref<T>
  let hydrated = false
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  function hydrate() {
    if (hydrated || !import.meta.client) return
    hydrated = true
    try {
      const raw = localStorage.getItem(key)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
          state.value = { ...initial(), ...parsed }
        }
      }
    } catch {
      // 忽略损坏的本地数据
    }
    watch(state, (value) => {
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        try {
          localStorage.setItem(key, JSON.stringify(value))
        } catch {
          // 存储空间不足时静默失败
        }
      }, 120)
    }, { deep: true })
  }

  return { state, hydrate }
}
