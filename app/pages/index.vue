<script setup lang="ts">
import type { BookListIndexResponse, LibraryResponse } from '#shared/types/library'

const { data } = await useFetch<LibraryResponse>('/api/library')
const { data: listsData } = await useFetch<BookListIndexResponse>('/api/lists', {
  query: { pageSize: 3 },
})
const books = computed(() => data.value?.books || [])
const categories = computed(() => data.value?.categories || [])
const total = computed(() => data.value?.total || 0)
const featuredBooks = computed(() => books.value.slice(0, 8))
const featuredLists = computed(() => listsData.value?.items || [])

const keyword = ref('')
function submitSearch() {
  const q = keyword.value.trim()
  navigateTo(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
}

const { recent, hydrate: hydrateProgress } = useProgress()
const { shelf, hydrate: hydrateShelf } = useShelf()
onMounted(() => {
  hydrateProgress()
  hydrateShelf()
})

const continueItems = computed(() => recent.value
  .map(item => ({ ...item, book: books.value.find(b => b.slug === item.slug) }))
  .filter(item => !!item.book)
  .slice(0, 4))
const shelfCount = computed(() => shelf.value.items.length)
</script>

<template>
  <div>
    <section class="border-b border-line/60 bg-gradient-to-b from-paper-deep/80 to-paper">
      <div class="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <p class="text-[11px] tracking-[0.4em] text-brand/80">CLASSICS LIBRARY</p>
        <h1 class="mt-4 font-serif-cn text-4xl font-semibold tracking-[0.2em] text-ink sm:text-5xl">
          名著库
        </h1>
        <p class="mt-4 text-sm text-ink-soft sm:text-base">
          在字里行间，与经典重逢
        </p>

        <form class="mx-auto mt-8 flex max-w-xl items-center gap-2" role="search" @submit.prevent="submitSearch">
          <div class="relative flex-1">
            <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              v-model="keyword"
              type="search"
              placeholder="搜索书名、作者或分类"
              aria-label="搜索书籍"
              class="h-12 w-full rounded-full border border-line bg-white/80 pl-11 pr-4 text-sm text-ink shadow-sm outline-none transition placeholder:text-ink-soft/60 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
            >
          </div>
          <button type="submit" class="btn-primary h-12 rounded-full px-6">
            搜索
          </button>
        </form>

        <div class="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-ink-soft">
          <span>共收录 {{ total }} 部经典</span>
          <span v-for="cat in categories" :key="cat.slug">{{ cat.name }} {{ cat.count }}</span>
        </div>
      </div>
    </section>

    <div class="mx-auto max-w-6xl px-4 sm:px-6">
      <section v-if="continueItems.length" class="pt-10">
        <div class="mb-4 flex items-end justify-between">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">继续阅读</h2>
          <NuxtLink to="/shelf" class="text-xs text-ink-soft transition hover:text-brand">我的书架（{{ shelfCount }}）</NuxtLink>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <NuxtLink
            v-for="item in continueItems"
            :key="item.slug"
            :to="`/read/${item.slug}/${item.chapterIndex}`"
            class="group flex items-center gap-4 rounded-xl border border-line bg-white/50 p-3 transition hover:border-brand/40 hover:bg-white/80 hover:shadow-sm"
          >
            <div class="h-[72px] w-12 shrink-0 overflow-hidden rounded-md border border-line bg-paper-deep">
              <img v-if="item.book?.cover" :src="item.book.cover" :alt="item.book.title" class="h-full w-full object-cover">
            </div>
            <div class="min-w-0 flex-1">
              <p class="line-clamp-1 font-serif-cn text-base font-semibold text-ink group-hover:text-brand">
                {{ item.book?.title }}
              </p>
              <p class="mt-0.5 line-clamp-1 text-xs text-ink-soft">
                读到：{{ item.chapterTitle }}
              </p>
              <div class="mt-2 h-1 overflow-hidden rounded-full bg-paper-deep">
                <div class="h-full rounded-full bg-brand/70" :style="{ width: `${Math.round((item.percent || 0) * 100)}%` }" />
              </div>
            </div>
            <span class="shrink-0 text-xs text-brand opacity-80 transition group-hover:opacity-100">继续 →</span>
          </NuxtLink>
        </div>
      </section>

      <section class="pt-10">
        <h2 class="mb-4 font-serif-cn text-xl font-semibold text-ink">按分类浏览</h2>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NuxtLink
            v-for="cat in categories"
            :key="cat.slug"
            :to="`/library?category=${cat.slug}`"
            class="group rounded-xl border border-line bg-white/40 p-5 transition hover:border-brand/40 hover:bg-white/75 hover:shadow-sm"
          >
            <div class="flex items-baseline justify-between">
              <h3 class="font-serif-cn text-lg font-semibold text-ink transition group-hover:text-brand">{{ cat.name }}</h3>
              <span class="text-xs text-ink-soft">{{ cat.count }} 部</span>
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <span
                v-for="group in cat.groups"
                :key="group.name"
                class="rounded-full border border-line/80 px-2.5 py-0.5 text-xs text-ink-soft"
              >
                {{ group.name }} · {{ group.count }}
              </span>
            </div>
          </NuxtLink>
        </div>
      </section>

      <section class="pt-12">
        <div class="mb-5 flex items-end justify-between">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">精选藏书</h2>
          <NuxtLink to="/library" class="text-xs text-ink-soft transition hover:text-brand">全部 {{ books.length }} 部 →</NuxtLink>
        </div>
        <div v-if="featuredBooks.length" class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <BookCard v-for="book in featuredBooks" :key="book.id" :book="book" />
        </div>
        <div v-else class="rounded-xl border border-dashed border-line py-16 text-center text-sm text-ink-soft">
          书库还没有已发布的书籍，请先到<NuxtLink to="/admin" class="mx-1 text-brand underline">管理后台</NuxtLink>扫描导入。
        </div>
        <div v-if="featuredBooks.length" class="mt-10 text-center">
          <NuxtLink to="/library" class="btn-ghost h-11 px-7">
            进入书库 · 查看全部 {{ books.length }} 部藏书 →
          </NuxtLink>
        </div>
      </section>

      <section v-if="featuredLists.length" class="py-12">
        <div class="mb-5 flex items-end justify-between">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">编辑书单</h2>
          <NuxtLink to="/lists" class="text-xs text-ink-soft transition hover:text-brand">全部书单 →</NuxtLink>
        </div>
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <BookListCard v-for="list in featuredLists" :key="list.id" :list="list" />
        </div>
      </section>
    </div>
  </div>
</template>
