<script setup lang="ts">
import type { LibraryBooksResponse, LibraryFilters } from '#shared/types/library'

useHead({ title: '书库' })

const route = useRoute()
const router = useRouter()

function parseList(value: unknown): string[] {
  if (typeof value !== 'string') return []
  return value.split(',').map(item => item.trim()).filter(Boolean)
}

function toggleList(list: string[], slug: string) {
  return list.includes(slug) ? list.filter(item => item !== slug) : [...list, slug]
}

const selectedCategory = computed(() => (typeof route.query.category === 'string' ? route.query.category : ''))
const selectedSubs = computed(() => parseList(route.query.sub))
const selectedRegions = computed(() => parseList(route.query.region))
const selectedThemes = computed(() => parseList(route.query.theme))
const selectedAuthors = computed(() => parseList(route.query.author))
const selectedStatus = computed(() => {
  const value = typeof route.query.status === 'string' ? route.query.status : ''
  return ['reading', 'finished', 'unread'].includes(value) ? value : ''
})
const sort = computed(() => {
  const value = typeof route.query.sort === 'string' ? route.query.sort : 'default'
  return ['default', 'title', 'words', 'updated'].includes(value) ? value : 'default'
})
const page = computed(() => {
  const value = Number(route.query.page)
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1
})

const VIEW_STORAGE_KEY = 'classics-hub:library-view:v1'
const storedView = ref<'grid' | 'list'>('grid')
const urlView = computed<'grid' | 'list' | ''>(() => {
  const value = typeof route.query.view === 'string' ? route.query.view : ''
  return value === 'list' || value === 'grid' ? value : ''
})
const view = computed<'grid' | 'list'>(() => urlView.value || storedView.value)

const { progressMap, hydrate: hydrateProgress } = useProgress()
onMounted(() => {
  hydrateProgress()
  try {
    const saved = localStorage.getItem(VIEW_STORAGE_KEY)
    if (saved === 'list' || saved === 'grid') storedView.value = saved
  } catch {
    // 忽略本地存储异常
  }
})

const apiQuery = computed(() => ({
  category: selectedCategory.value || undefined,
  sub: selectedSubs.value.length ? selectedSubs.value.join(',') : undefined,
  region: selectedRegions.value.length ? selectedRegions.value.join(',') : undefined,
  theme: selectedThemes.value.length ? selectedThemes.value.join(',') : undefined,
  author: selectedAuthors.value.length ? selectedAuthors.value.join(',') : undefined,
  sort: sort.value,
  page: 1,
  // 阅读状态只存在浏览器本地，所以取回全部筛选结果后在本地做状态过滤与分页
  pageSize: 500,
}))

const { data, pending, error, refresh } = await useFetch<LibraryBooksResponse>('/api/books', {
  query: apiQuery,
})

const emptyFacets = { categories: [], subcategories: [], regions: [], themes: [], authors: [] }
const facets = computed(() => data.value?.facets || emptyFacets)
const stats = computed(() => data.value?.stats || { books: 0, chapters: 0, words: 0 })

const filters = computed<LibraryFilters>(() => ({
  category: selectedCategory.value,
  subs: selectedSubs.value,
  regions: selectedRegions.value,
  themes: selectedThemes.value,
  authors: selectedAuthors.value,
  status: selectedStatus.value,
}))

const PAGE_SIZE = 24

const filteredItems = computed(() => {
  const items = data.value?.items || []
  if (!selectedStatus.value) return items
  return items.filter(book => getBookReadingStatus(progressMap.value.items[book.slug]) === selectedStatus.value)
})
const total = computed(() => filteredItems.value.length)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const currentPage = computed(() => Math.min(page.value, totalPages.value))
const pagedItems = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredItems.value.slice(start, start + PAGE_SIZE)
})

const activeFilterCount = computed(() => (selectedCategory.value ? 1 : 0)
  + selectedSubs.value.length
  + selectedRegions.value.length
  + selectedThemes.value.length
  + selectedAuthors.value.length
  + (selectedStatus.value ? 1 : 0))
const hasActiveFilters = computed(() => activeFilterCount.value > 0)

function updateQuery(patch: Record<string, string>) {
  const merged: Record<string, string> = {
    category: selectedCategory.value,
    sub: selectedSubs.value.join(','),
    region: selectedRegions.value.join(','),
    theme: selectedThemes.value.join(','),
    author: selectedAuthors.value.join(','),
    status: selectedStatus.value,
    sort: sort.value === 'default' ? '' : sort.value,
    view: urlView.value,
    page: page.value > 1 ? String(page.value) : '',
    ...patch,
  }
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (value) next[key] = value
  }
  router.replace({ path: '/library', query: next })
}

function applyFilters(next: LibraryFilters) {
  updateQuery({
    category: next.category,
    sub: next.subs.join(','),
    region: next.regions.join(','),
    theme: next.themes.join(','),
    author: next.authors.join(','),
    status: next.status,
    page: '',
  })
}

function clearFilters() {
  updateQuery({ category: '', sub: '', region: '', theme: '', author: '', status: '', page: '' })
}

function clearAll() {
  router.replace({ path: '/library' })
}

function selectCategory(slug: string) {
  if (slug === selectedCategory.value) return
  updateQuery({ category: slug, sub: '', region: '', theme: '', author: '', page: '' })
}

function toggleSub(slug: string) {
  updateQuery({ sub: toggleList(selectedSubs.value, slug).join(','), region: '', theme: '', author: '', page: '' })
}

function toggleRegion(slug: string) {
  updateQuery({ region: toggleList(selectedRegions.value, slug).join(','), theme: '', author: '', page: '' })
}

function toggleTheme(slug: string) {
  updateQuery({ theme: toggleList(selectedThemes.value, slug).join(','), author: '', page: '' })
}

function setSort(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  updateQuery({ sort: value === 'default' ? '' : value, page: '' })
}

function setView(next: 'grid' | 'list') {
  storedView.value = next
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, next)
  } catch {
    // 忽略本地存储异常
  }
  updateQuery({ view: next === 'grid' ? '' : next })
}

function setPage(next: number) {
  const target = Math.min(totalPages.value, Math.max(1, next))
  updateQuery({ page: target > 1 ? String(target) : '' })
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

const mobileFilterOpen = ref(false)
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.35em] text-brand/80">LIBRARY</p>
        <h1 class="mt-1.5 font-serif-cn text-3xl font-semibold tracking-wide text-ink">书库</h1>
      </div>
      <p class="text-xs text-ink-soft">
        共 {{ stats.books }} 部 · {{ stats.chapters }} 章 · {{ formatWordCount(stats.words) }}
      </p>
    </div>

    <div class="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <button
          type="button"
          class="shrink-0 rounded-full border px-4 py-1.5 text-sm transition"
          :class="!selectedCategory ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          @click="selectCategory('')"
        >
          全部<span class="ml-1 text-[11px] opacity-70">{{ stats.books }}</span>
        </button>
        <button
          v-for="cat in facets.categories"
          :key="cat.slug"
          type="button"
          class="shrink-0 rounded-full border px-4 py-1.5 text-sm transition"
          :class="selectedCategory === cat.slug ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
          @click="selectCategory(cat.slug)"
        >
          {{ cat.name }}<span class="ml-1 text-[11px] opacity-70">{{ cat.count }}</span>
        </button>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          class="btn-ghost h-9 px-3 text-xs lg:hidden"
          @click="mobileFilterOpen = true"
        >
          筛选
          <span
            v-if="activeFilterCount"
            class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] text-white"
          >{{ activeFilterCount }}</span>
        </button>

        <select
          :value="sort"
          class="h-9 rounded-lg border border-line bg-white/60 px-3 text-xs text-ink outline-none transition focus:border-brand"
          aria-label="排序方式"
          @change="setSort"
        >
          <option value="default">默认排序</option>
          <option value="title">书名（拼音）</option>
          <option value="words">字数（多到少）</option>
          <option value="updated">最近更新</option>
        </select>

        <div class="inline-flex rounded-lg border border-line bg-paper-deep/50 p-0.5">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-md transition"
            :class="view === 'grid' ? 'bg-white text-brand shadow-sm' : 'text-ink-soft hover:text-ink'"
            title="网格视图"
            aria-label="网格视图"
            @click="setView('grid')"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
              <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
              <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
              <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
              <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
            </svg>
          </button>
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-md transition"
            :class="view === 'list' ? 'bg-white text-brand shadow-sm' : 'text-ink-soft hover:text-ink'"
            title="列表视图"
            aria-label="列表视图"
            @click="setView('list')"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M9 6h11M9 12h11M9 18h11" />
              <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
              <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
              <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div v-if="selectedCategory && facets.subcategories.length" class="mt-3 flex flex-wrap items-center gap-2">
      <span class="text-xs text-ink-soft">二级分类</span>
      <button
        v-for="opt in facets.subcategories"
        :key="opt.slug"
        type="button"
        class="rounded-full border px-3 py-1 text-xs transition"
        :class="selectedSubs.includes(opt.slug) ? 'border-brand bg-brand/10 font-medium text-brand' : 'border-line bg-white/40 text-ink-soft hover:border-brand/30 hover:text-ink'"
        @click="toggleSub(opt.slug)"
      >
        {{ opt.name }}<span class="ml-1 opacity-60">{{ opt.count }}</span>
      </button>
    </div>

    <div v-if="facets.regions.length" class="mt-2 flex flex-wrap items-center gap-2">
      <span class="text-xs text-ink-soft">国别</span>
      <button
        v-for="opt in facets.regions"
        :key="opt.slug"
        type="button"
        class="rounded-full border px-3 py-1 text-xs transition"
        :class="selectedRegions.includes(opt.slug) ? 'border-brand bg-brand/10 font-medium text-brand' : 'border-line bg-white/40 text-ink-soft hover:border-brand/30 hover:text-ink'"
        @click="toggleRegion(opt.slug)"
      >
        {{ opt.name }}<span class="ml-1 opacity-60">{{ opt.count }}</span>
      </button>
    </div>

    <div v-if="facets.themes.length" class="mt-2 flex flex-wrap items-center gap-2">
      <span class="text-xs text-ink-soft">专题</span>
      <button
        v-for="opt in facets.themes"
        :key="opt.slug"
        type="button"
        class="rounded-full border px-3 py-1 text-xs transition"
        :class="selectedThemes.includes(opt.slug) ? 'border-brand bg-brand/10 font-medium text-brand' : 'border-line bg-white/40 text-ink-soft hover:border-brand/30 hover:text-ink'"
        @click="toggleTheme(opt.slug)"
      >
        {{ opt.name }}<span class="ml-1 opacity-60">{{ opt.count }}</span>
      </button>
    </div>

    <div class="mt-6 grid gap-6 lg:grid-cols-[230px_1fr]">
      <aside class="hidden lg:block">
        <div class="sticky top-20 rounded-xl border border-line bg-white/45 p-4">
          <LibraryFilterPanel
            :facets="facets"
            :filters="filters"
            :total-books="stats.books"
            @update="applyFilters"
            @clear="clearFilters"
          />
        </div>
      </aside>

      <section :class="pending && data ? 'opacity-60 transition-opacity' : ''">
        <div class="mb-4 flex items-center justify-between gap-3 text-xs text-ink-soft">
          <span>
            共 {{ total }} 部书籍<span v-if="hasActiveFilters">（已筛选，全部 {{ stats.books }} 部）</span>
          </span>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="shrink-0 text-brand/80 transition hover:text-brand"
            @click="clearFilters"
          >
            清空筛选
          </button>
        </div>

        <div v-if="error && !data" class="rounded-xl border border-line bg-white/40 py-16 text-center">
          <p class="text-sm text-ink-soft">书库加载失败，请稍后重试。</p>
          <button type="button" class="btn-ghost mt-5" @click="refresh()">重新加载</button>
        </div>

        <template v-else-if="pagedItems.length">
          <div v-if="view === 'grid'" class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            <BookCard v-for="book in pagedItems" :key="book.id" :book="book" show-shelf-action />
          </div>
          <div v-else class="space-y-3">
            <LibraryBookListItem v-for="book in pagedItems" :key="book.id" :book="book" />
          </div>

          <nav v-if="totalPages > 1" class="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="分页">
            <button
              type="button"
              class="btn-ghost h-9 px-3 text-xs"
              :disabled="currentPage <= 1"
              @click="setPage(currentPage - 1)"
            >
              上一页
            </button>
            <button
              v-for="p in totalPages"
              :key="p"
              type="button"
              class="h-9 min-w-9 rounded-lg border px-2 text-xs transition"
              :class="p === currentPage ? 'border-brand bg-brand text-white' : 'border-line bg-white/50 text-ink-soft hover:border-brand/40 hover:text-brand'"
              @click="setPage(p)"
            >
              {{ p }}
            </button>
            <button
              type="button"
              class="btn-ghost h-9 px-3 text-xs"
              :disabled="currentPage >= totalPages"
              @click="setPage(currentPage + 1)"
            >
              下一页
            </button>
          </nav>
        </template>

        <div v-else-if="pending" class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          <div v-for="i in 8" :key="i" class="animate-pulse">
            <div class="aspect-2/3 rounded-lg border border-line bg-paper-deep/70" />
            <div class="mt-3 h-4 w-3/4 rounded bg-paper-deep/80" />
            <div class="mt-2 h-3 w-1/2 rounded bg-paper-deep/60" />
          </div>
        </div>

        <div v-else class="rounded-xl border border-dashed border-line bg-white/30 py-20 text-center">
          <p class="font-serif-cn text-lg font-semibold text-ink">没有符合条件的书籍</p>
          <p class="mt-2 text-xs text-ink-soft">可以试试减少筛选条件，或回到全部书库看看。</p>
          <div class="mt-6 flex justify-center gap-3">
            <button type="button" class="btn-primary" @click="clearAll">回到全部书库</button>
            <button v-if="hasActiveFilters" type="button" class="btn-ghost" @click="clearFilters">清空筛选</button>
          </div>
        </div>
      </section>
    </div>

    <Transition
      enter-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150"
      leave-to-class="opacity-0"
    >
      <div v-if="mobileFilterOpen" class="fixed inset-0 z-40 lg:hidden">
        <div class="absolute inset-0 bg-black/35" @click="mobileFilterOpen = false" />
        <div class="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-2xl border-t border-line bg-paper shadow-2xl">
          <div class="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 class="font-serif-cn text-base font-semibold text-ink">筛选</h2>
            <button
              type="button"
              class="rounded-md px-2 py-1 text-xs text-ink-soft transition hover:text-brand"
              @click="mobileFilterOpen = false"
            >
              关闭
            </button>
          </div>
          <div class="flex-1 overflow-y-auto px-5 py-4">
            <LibraryFilterPanel
              :facets="facets"
              :filters="filters"
              :total-books="stats.books"
              @update="applyFilters"
              @clear="clearFilters"
            />
          </div>
          <div class="border-t border-line px-5 py-3">
            <button type="button" class="btn-primary h-10 w-full" @click="mobileFilterOpen = false">
              查看 {{ total }} 部书籍
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
