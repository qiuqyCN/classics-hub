<script setup lang="ts">
import type { AuthorListResponse, FacetOption } from '#shared/types/library'

const props = defineProps<{
  selected: string[]
  options: FacetOption[]
}>()

const emit = defineEmits<{
  (e: 'change', value: string[]): void
}>()

const keyword = ref('')
const results = ref<FacetOption[]>([])
const searching = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null
let requestId = 0

const selectedOptions = computed(() => props.selected.map((slug) => {
  const found = props.options.find(option => option.slug === slug)
  return found || { name: slug, slug, count: 0 }
}))

const hotOptions = computed(() => props.options
  .filter(option => !props.selected.includes(option.slug))
  .slice(0, 5))

const showResults = computed(() => keyword.value.trim().length > 0)

async function search(q: string) {
  const id = ++requestId
  searching.value = true
  try {
    const response = await $fetch<AuthorListResponse>('/api/authors', { query: { q, pageSize: 12 } })
    if (id !== requestId) return
    results.value = response.items.map(item => ({ name: item.name, slug: item.slug, count: item.bookCount }))
  } catch {
    if (id === requestId) results.value = []
  } finally {
    if (id === requestId) searching.value = false
  }
}

watch(keyword, (value) => {
  if (timer) clearTimeout(timer)
  const q = value.trim()
  if (!q) {
    requestId++
    results.value = []
    searching.value = false
    return
  }
  timer = setTimeout(() => search(q), 250)
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

function toggle(slug: string) {
  const next = props.selected.includes(slug)
    ? props.selected.filter(item => item !== slug)
    : [...props.selected, slug]
  emit('change', next)
}

function remove(slug: string) {
  emit('change', props.selected.filter(item => item !== slug))
}
</script>

<template>
  <div class="space-y-2">
    <div v-if="selectedOptions.length" class="flex flex-wrap gap-1.5">
      <span
        v-for="option in selectedOptions"
        :key="option.slug"
        class="inline-flex max-w-full items-center gap-1 rounded-full border border-brand/40 bg-brand/10 py-0.5 pl-2.5 pr-1 text-xs text-brand"
      >
        <NuxtLink :to="`/authors/${option.slug}`" class="max-w-[110px] truncate transition hover:underline" :title="option.name">
          {{ option.name }}
        </NuxtLink>
        <button
          type="button"
          class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-brand/70 transition hover:bg-brand/15 hover:text-brand"
          :aria-label="`移除作者 ${option.name}`"
          @click="remove(option.slug)"
        >
          <svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </span>
    </div>

    <div class="relative">
      <input
        v-model="keyword"
        type="search"
        placeholder="搜索作者姓名 / 别名 / 拼音"
        aria-label="搜索作者"
        class="h-8 w-full rounded-lg border border-line bg-white/60 pl-7 pr-2 text-xs text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-brand focus:bg-white"
      >
      <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft/70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
    </div>

    <div v-if="showResults" class="max-h-52 space-y-0.5 overflow-y-auto rounded-lg border border-line bg-white/70 p-1">
      <p v-if="searching && !results.length" class="px-2 py-2 text-xs text-ink-soft">搜索中…</p>
      <button
        v-for="option in results"
        :key="option.slug"
        type="button"
        class="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition"
        :class="selected.includes(option.slug) ? 'bg-brand/10 font-medium text-brand' : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink'"
        @click="toggle(option.slug)"
      >
        <span class="min-w-0 truncate">{{ option.name }}</span>
        <span class="shrink-0 text-[10px] opacity-70">{{ selected.includes(option.slug) ? '已选' : `${option.count} 部` }}</span>
      </button>
      <p v-if="!searching && !results.length" class="px-2 py-2 text-xs text-ink-soft">没有找到匹配的作者</p>
    </div>

    <div v-else-if="hotOptions.length" class="flex flex-wrap items-center gap-1.5">
      <span class="text-[11px] text-ink-soft/80">热门</span>
      <button
        v-for="option in hotOptions"
        :key="option.slug"
        type="button"
        class="rounded-full border border-line bg-white/40 px-2.5 py-0.5 text-[11px] text-ink-soft transition hover:border-brand/30 hover:text-brand"
        @click="toggle(option.slug)"
      >
        {{ option.name }}<span class="ml-0.5 opacity-60">{{ option.count }}</span>
      </button>
    </div>

    <NuxtLink to="/authors" class="inline-flex items-center gap-1 text-[11px] text-ink-soft transition hover:text-brand">
      查看全部作者 →
    </NuxtLink>
  </div>
</template>
