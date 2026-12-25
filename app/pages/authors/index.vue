<script setup lang="ts">
import type { AuthorListResponse } from '#shared/types/library'

useHead({ title: '作者' })

const route = useRoute()
const router = useRouter()

const selectedCountry = computed(() => (typeof route.query.country === 'string' ? route.query.country : ''))
const selectedLetter = computed(() => (typeof route.query.letter === 'string' ? route.query.letter.toUpperCase() : ''))
const sort = computed(() => {
  const value = typeof route.query.sort === 'string' ? route.query.sort : 'works'
  return ['works', 'name', 'words'].includes(value) ? value : 'works'
})
const page = computed(() => {
  const value = Number(route.query.page)
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1
})

const searchInput = ref(typeof route.query.q === 'string' ? route.query.q : '')
let searchTimer: ReturnType<typeof setTimeout> | null = null

function updateQuery(patch: Record<string, string>) {
  const merged: Record<string, string> = {
    q: searchInput.value.trim(),
    country: selectedCountry.value,
    letter: selectedLetter.value,
    sort: sort.value === 'works' ? '' : sort.value,
    page: page.value > 1 ? String(page.value) : '',
    ...patch,
  }
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (value) next[key] = value
  }
  router.replace({ path: '/authors', query: next })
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

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

const apiQuery = computed(() => ({
  q: typeof route.query.q === 'string' && route.query.q.trim() ? route.query.q.trim() : undefined,
  country: selectedCountry.value || undefined,
  letter: selectedLetter.value || undefined,
  sort: sort.value,
  page: page.value,
  pageSize: 24,
}))

const { data, pending, error, refresh } = await useFetch<AuthorListResponse>('/api/authors', {
  query: apiQuery,
})

const authors = computed(() => data.value?.items || [])
const facets = computed(() => data.value?.facets || { countries: [], letters: [] })
const stats = computed(() => data.value?.stats || { authors: 0, books: 0 })
const total = computed(() => data.value?.total || 0)
const totalPages = computed(() => data.value?.totalPages || 1)

const activeFilterCount = computed(() => (typeof route.query.q === 'string' && route.query.q.trim() ? 1 : 0)
  + (selectedCountry.value ? 1 : 0)
  + (selectedLetter.value ? 1 : 0))
const hasActiveFilters = computed(() => activeFilterCount.value > 0)

function setCountry(slug: string) {
  updateQuery({ country: slug === selectedCountry.value ? '' : slug, page: '' })
}

function setLetter(letter: string) {
  updateQuery({ letter: letter === selectedLetter.value ? '' : letter, page: '' })
}

function setSort(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  updateQuery({ sort: value === 'works' ? '' : value, page: '' })
}

function setPage(next: number) {
  const target = Math.min(totalPages.value, Math.max(1, next))
  updateQuery({ page: target > 1 ? String(target) : '' })
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

function clearAll() {
  searchInput.value = ''
  router.replace({ path: '/authors' })
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.35em] text-brand/80">AUTHORS</p>
        <h1 class="mt-1.5 font-serif-cn text-3xl font-semibold tracking-wide text-ink">作者</h1>
      </div>
      <p class="text-xs text-ink-soft">
        共 {{ stats.authors }} 位作者 · {{ stats.books }} 部作品
      </p>
    </div>

    <div class="mt-6 rounded-xl border border-line bg-white/45 p-4 sm:p-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form class="relative flex-1" role="search" @submit.prevent="applySearchNow">
          <input
            v-model="searchInput"
            type="search"
            placeholder="搜索作者姓名、别名或拼音（如 digengsi / dgs）"
            aria-label="搜索作者"
            class="h-10 w-full rounded-lg border border-line bg-white/70 pl-9 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-brand focus:bg-white"
          >
          <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" />
          </svg>
        </form>
        <select
          :value="sort"
          class="h-10 rounded-lg border border-line bg-white/70 px-3 text-xs text-ink outline-none transition focus:border-brand"
          aria-label="作者排序"
          @change="setSort"
        >
          <option value="works">作品数（多到少）</option>
          <option value="words">总字数（多到少）</option>
          <option value="name">姓名（拼音）</option>
        </select>
      </div>

      <div v-if="facets.countries.length" class="mt-4 flex flex-wrap items-center gap-2">
        <span class="text-xs text-ink-soft">国别</span>
        <button
          type="button"
          class="rounded-full border px-3 py-1 text-xs transition"
          :class="!selectedCountry ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          @click="setCountry('')"
        >
          全部
        </button>
        <button
          v-for="opt in facets.countries"
          :key="opt.slug"
          type="button"
          class="rounded-full border px-3 py-1 text-xs transition"
          :class="selectedCountry === opt.slug ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          @click="setCountry(opt.slug)"
        >
          {{ opt.name }}<span class="ml-1 opacity-70">{{ opt.count }}</span>
        </button>
      </div>

      <div v-if="facets.letters.length" class="mt-3 flex flex-wrap items-center gap-1.5">
        <span class="mr-1 text-xs text-ink-soft">索引</span>
        <button
          type="button"
          class="flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 text-xs transition"
          :class="!selectedLetter ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          @click="setLetter('')"
        >
          全部
        </button>
        <button
          v-for="item in facets.letters"
          :key="item.letter"
          type="button"
          class="flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 text-xs transition"
          :class="selectedLetter === item.letter ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          :title="`${item.letter} · ${item.count} 位作者`"
          @click="setLetter(item.letter)"
        >
          {{ item.letter }}
        </button>
      </div>
    </div>

    <div class="mt-5 flex items-center justify-between gap-3 text-xs text-ink-soft">
      <span>共 {{ total }} 位作者<span v-if="hasActiveFilters">（已筛选，全部 {{ stats.authors }} 位）</span></span>
      <button
        v-if="hasActiveFilters"
        type="button"
        class="shrink-0 text-brand/80 transition hover:text-brand"
        @click="clearAll"
      >
        清空筛选
      </button>
    </div>

    <div v-if="error && !data" class="mt-6 rounded-xl border border-line bg-white/40 py-16 text-center">
      <p class="text-sm text-ink-soft">作者列表加载失败，请稍后重试。</p>
      <button type="button" class="btn-ghost mt-5" @click="refresh()">重新加载</button>
    </div>

    <template v-else-if="authors.length">
      <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" :class="pending ? 'opacity-60 transition-opacity' : ''">
        <NuxtLink
          v-for="author in authors"
          :key="author.id"
          :to="`/authors/${author.slug}`"
          class="group flex gap-4 rounded-xl border border-line bg-white/45 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-brand/35 hover:bg-white/75 hover:shadow-sm"
        >
          <div class="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-white/70 shadow-sm">
            <img v-if="author.avatar" :src="author.avatar" :alt="author.name" loading="lazy" class="h-full w-full object-cover">
            <div v-else class="flex h-full w-full items-center justify-center font-serif-cn text-2xl" :class="authorBadgeClass(author.slug)">
              {{ authorInitial(author.name) }}
            </div>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline justify-between gap-2">
              <h2 class="line-clamp-1 font-serif-cn text-lg font-semibold text-ink transition group-hover:text-brand">
                {{ author.name }}
              </h2>
              <span class="shrink-0 rounded-full bg-paper-deep/70 px-2 py-0.5 text-[10px] text-ink-soft">{{ author.letter }}</span>
            </div>
            <p class="mt-1 text-xs text-ink-soft">
              {{ [author.country, author.era].filter(Boolean).join(' · ') || '生平信息待补充' }}
            </p>
            <p class="mt-2 line-clamp-2 text-xs leading-6 text-ink-soft/90">
              {{ author.bio || '暂无简介' }}
            </p>
            <div class="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-soft">
              <span class="shrink-0">作品 {{ author.bookCount }} 部</span>
              <span v-if="author.representativeBook" class="truncate text-brand/80">《{{ author.representativeBook.title }}》</span>
            </div>
          </div>
        </NuxtLink>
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

    <div v-else-if="pending" class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="i in 6" :key="i" class="flex animate-pulse gap-4 rounded-xl border border-line bg-white/40 p-4">
        <div class="h-16 w-16 shrink-0 rounded-full bg-paper-deep/70" />
        <div class="flex-1 space-y-2">
          <div class="h-4 w-1/2 rounded bg-paper-deep/80" />
          <div class="h-3 w-1/3 rounded bg-paper-deep/60" />
          <div class="h-3 w-full rounded bg-paper-deep/50" />
        </div>
      </div>
    </div>

    <div v-else class="mt-5 rounded-xl border border-dashed border-line bg-white/30 py-20 text-center">
      <p class="font-serif-cn text-lg font-semibold text-ink">没有符合条件的作者</p>
      <p class="mt-2 text-xs text-ink-soft">可以试试换一个关键词，或清空筛选查看全部作者。</p>
      <div class="mt-6 flex justify-center gap-3">
        <button type="button" class="btn-primary" @click="clearAll">回到全部作者</button>
        <button v-if="hasActiveFilters" type="button" class="btn-ghost" @click="clearAll">清空筛选</button>
      </div>
    </div>
  </div>
</template>
