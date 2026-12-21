import { computed } from 'vue'
import { createLocalStore } from './useLocalStore'

interface ShelfItem {
  slug: string
  addedAt: number
}

interface ShelfState {
  items: ShelfItem[]
}

const store = createLocalStore<ShelfState>('classics-hub:shelf:v1', () => ({ items: [] }))

export function useShelf() {
  const { state, hydrate } = store

  function has(slug: string) {
    return state.value.items.some(item => item.slug === slug)
  }

  function add(slug: string) {
    if (has(slug)) return
    state.value.items = [{ slug, addedAt: Date.now() }, ...state.value.items]
  }

  function remove(slug: string) {
    state.value.items = state.value.items.filter(item => item.slug !== slug)
  }

  function toggle(slug: string) {
    if (has(slug)) remove(slug)
    else add(slug)
  }

  const slugs = computed(() => state.value.items.map(item => item.slug))

  return { shelf: state, hydrate, has, add, remove, toggle, slugs }
}
