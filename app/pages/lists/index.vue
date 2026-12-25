<script setup lang="ts">
import type { BookListIndexResponse } from '#shared/types/library'

useHead({ title: '书单' })

const route = useRoute()
const router = useRouter()

const q = computed(() => (typeof route.query.q === 'string' ? route.query.q.trim() : ''))
const page = computed(() => {
  const value = Number(route.query.page)
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1
})

const searchInput = ref(q.value)
let searchTimer: ReturnType<typeof setTimeout> | null = null

function updateQuery(patch: Record<string, string>) {
  const merged: Record<string, string> = {
    q: searchInput.value.trim(),
    page: page.value > 1 ? String(page.value) : '',
    ...patch,
  }
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (value) next[key] = value
  }
  router.replace({ path: '/lists', query: next })
}

function applySearchNow() {
  if (searchTimer) clearTimeout(searchTimer)
  updateQuery({ q: searchInput.value.trim(), page: '' })
}

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    updateQuery({ q: value.trim(), page: '' })
  }, 300)
})

watch(q, (value) => {
  if (value !== searchInput.value.trim()) searchInput.value = value
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

const apiQuery = computed(() => ({
  q: q.value || undefined,
  page: page.value,
  pageSize: 12,
}))

const { data, pending, error, refresh } = await useFetch<BookListIndexResponse>('/api/lists', {
  query: apiQuery,
})

const lists = computed(() => data.value?.items || [])
const total = computed(() => data.value?.total || 0)
const totalPages = computed(() => data.value?.totalPages || 1)

function setPage(next: number) {
  const target = Math.min(totalPages.value, Math.max(1, next))
  updateQuery({ page: target > 1 ? String(target) : '' })
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

function clearSearch() {
  searchInput.value = ''
  if (searchTimer) clearTimeout(searchTimer)
  router.replace({ path: '/lists' })
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.35em] text-brand/80">BOOK LISTS</p>
        <h1 class="mt-1.5 font-serif-cn text-3xl font-semibold tracking-wide text-ink">书单</h1>
      </div>
      <p class="text-xs text-ink-soft">由编辑部整理的主题阅读清单，按主题循序读经典</p>
    </div>

    <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <form class="relative w-full sm:max-w-sm" role="search" @submit.prevent="applySearchNow">
        <input
          v-model="searchInput"
          type="search"
          placeholder="搜索书单标题、简介或维护者"
          aria-label="搜索书单"
          class="h-10 w-full rounded-lg border border-line bg-white/70 pl-9 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-brand focus:bg-white"
        >
        <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      </form>
      <span class="text-xs text-ink-soft">共 {{ total }} 个书单<template v-if="q">（搜索：{{ q }}）</template></span>
    </div>

    <div v-if="error && !data" class="mt-8 rounded-xl border border-line bg-white/40 py-16 text-center">
      <p class="text-sm text-ink-soft">书单加载失败，请稍后重试。</p>
      <button type="button" class="btn-ghost mt-5" @click="refresh()">重新加载</button>
    </div>

    <template v-else-if="lists.length">
      <div class="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" :class="pending ? 'opacity-60 transition-opacity' : ''">
        <BookListCard v-for="list in lists" :key="list.id" :list="list" />
      </div>

      <nav v-if="totalPages > 1" class="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="分页">
        <button type="button" class="btn-ghost h-9 px-3 text-xs" :disabled="page <= 1" @click="setPage(page - 1)">
          上一页
        </button>
        <button
          v-for="p in totalPages"
          :key="p"
          type="button"
          class="h-9 min-w-9 rounded-lg border px-2 text-xs transition"
          :class="p === page ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          @click="setPage(p)"
        >
          {{ p }}
        </button>
        <button type="button" class="btn-ghost h-9 px-3 text-xs" :disabled="page >= totalPages" @click="setPage(page + 1)">
          下一页
        </button>
      </nav>
    </template>

    <div v-else-if="pending" class="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="i in 3" :key="i" class="animate-pulse overflow-hidden rounded-xl border border-line bg-white/40">
        <div class="h-36 bg-paper-deep/70" />
        <div class="space-y-2 p-5">
          <div class="h-5 w-2/3 rounded bg-paper-deep/80" />
          <div class="h-3 w-full rounded bg-paper-deep/60" />
          <div class="h-3 w-4/5 rounded bg-paper-deep/50" />
        </div>
      </div>
    </div>

    <div v-else class="mt-8 rounded-xl border border-dashed border-line bg-white/30 py-20 text-center">
      <p class="font-serif-cn text-lg font-semibold text-ink">没有找到相关书单</p>
      <p class="mt-2 text-xs text-ink-soft">换一个关键词试试，或查看全部书单。</p>
      <button type="button" class="btn-primary mt-6" @click="clearSearch">查看全部书单</button>
    </div>
  </div>
</template>
