import { computed } from 'vue'
import { createLocalStore } from './useLocalStore'

export interface ReadingProgress {
  chapterIndex: number
  chapterTitle: string
  percent: number
  totalChapters?: number
  updatedAt: number
}

interface ProgressState {
  items: Record<string, ReadingProgress>
}

const store = createLocalStore<ProgressState>('classics-hub:progress:v1', () => ({ items: {} }))

export function useProgress() {
  const { state, hydrate } = store

  function saveProgress(slug: string, data: Omit<ReadingProgress, 'updatedAt'>) {
    state.value.items = {
      ...state.value.items,
      [slug]: { ...data, updatedAt: Date.now() },
    }
  }

  function removeProgress(slug: string) {
    const next = { ...state.value.items }
    delete next[slug]
    state.value.items = next
  }

  function getProgress(slug: string): ReadingProgress | undefined {
    return state.value.items[slug]
  }

  const recent = computed(() => Object.entries(state.value.items)
    .map(([slug, progress]) => ({ slug, ...progress }))
    .sort((a, b) => b.updatedAt - a.updatedAt))

  return { progressMap: state, hydrate, saveProgress, removeProgress, getProgress, recent }
}
