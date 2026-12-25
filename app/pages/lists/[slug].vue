<script setup lang="ts">
import type { BookListDetail, BookListIndexResponse } from '#shared/types/library'

const route = useRoute()
const slug = computed(() => String(route.params.slug || ''))

const { data: list, error } = await useFetch<BookListDetail>(() => `/api/lists/${slug.value}`, {
  watch: [slug],
})

const { data: allLists } = await useFetch<BookListIndexResponse>('/api/lists', {
  query: { pageSize: 6 },
})

const moreLists = computed(() => (allLists.value?.items || [])
  .filter(item => item.slug !== slug.value)
  .slice(0, 3))

const { progressMap, hydrate: hydrateProgress } = useProgress()
const { has: inShelf, toggle: toggleShelf, hydrate: hydrateShelf } = useShelf()

const FAVORITES_KEY = 'classics-hub:list-favorites:v1'
const favoriteSlugs = ref<string[]>([])
const isFavorite = computed(() => !!list.value && favoriteSlugs.value.includes(list.value.slug))

onMounted(() => {
  hydrateProgress()
  hydrateShelf()
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]')
    if (Array.isArray(parsed)) favoriteSlugs.value = parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    // 忽略本地存储异常
  }
})

function toggleFavorite() {
  if (!list.value) return
  const target = list.value.slug
  const next = favoriteSlugs.value.includes(target)
    ? favoriteSlugs.value.filter(item => item !== target)
    : [...favoriteSlugs.value, target]
  favoriteSlugs.value = next
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
  } catch {
    // 忽略本地存储异常
  }
}

function progressFor(bookSlug: string) {
  return progressMap.value.items[bookSlug]
}

function readLink(bookSlug: string) {
  const progress = progressFor(bookSlug)
  return `/read/${bookSlug}/${progress?.chapterIndex || 1}`
}

useHead(() => ({
  title: list.value ? `${list.value.title} · 书单` : '书单',
  meta: list.value?.description ? [{ name: 'description', content: list.value.description }] : [],
}))
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
    <template v-if="list">
      <nav class="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
        <NuxtLink to="/" class="transition hover:text-brand">首页</NuxtLink>
        <span>/</span>
        <NuxtLink to="/lists" class="transition hover:text-brand">书单</NuxtLink>
        <span>/</span>
        <span class="text-ink">{{ list.title }}</span>
      </nav>

      <header class="mt-6 rounded-2xl border border-line bg-white/45 p-6 sm:p-8">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="text-[11px] tracking-[0.35em] text-brand/80">BOOK LIST</p>
            <h1 class="mt-2 font-serif-cn text-2xl font-semibold leading-snug tracking-wide text-ink sm:text-3xl">
              {{ list.title }}
            </h1>
          </div>
          <button
            type="button"
            class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs transition"
            :class="isFavorite
              ? 'border-brand/50 bg-brand/10 font-medium text-brand hover:bg-brand/15'
              : 'border-line bg-white/50 text-ink-soft hover:border-brand/35 hover:text-brand'"
            @click="toggleFavorite"
          >
            <svg viewBox="0 0 24 24" class="h-3.5 w-3.5" :fill="isFavorite ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
              <path d="M6 4h12v16l-6-4-6 4z" />
            </svg>
            {{ isFavorite ? '已收藏书单' : '收藏书单' }}
          </button>
        </div>

        <p v-if="list.description" class="mt-4 max-w-3xl text-sm leading-8 text-ink/85">
          {{ list.description }}
        </p>

        <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
          <span>维护：{{ list.curator || '名著库编辑部' }}</span>
          <span>收录 {{ list.bookCount }} 部</span>
          <span>更新于 {{ formatDate(list.updatedAt) }}</span>
        </div>
      </header>

      <section class="mt-8">
        <div class="mb-4 flex flex-wrap items-end justify-between border-b border-line pb-3">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">书单书目</h2>
          <span class="text-xs text-ink-soft">共 {{ list.items.length }} 部</span>
        </div>

        <div v-if="list.items.length" class="space-y-3">
          <article
            v-for="item in list.items"
            :key="item.book.id"
            class="flex flex-wrap gap-4 rounded-xl border border-line bg-white/45 p-4 transition hover:border-brand/30 hover:bg-white/70 hover:shadow-sm sm:p-5"
          >
            <NuxtLink
              :to="`/books/${item.book.slug}`"
              class="relative block h-[138px] w-[92px] shrink-0 overflow-hidden rounded-md border border-line bg-paper-deep shadow-sm sm:h-[156px] sm:w-[104px]"
            >
              <img
                v-if="item.book.cover"
                :src="item.book.cover"
                :alt="`《${item.book.title}》封面`"
                loading="lazy"
                class="h-full w-full object-cover"
              >
              <div v-else class="flex h-full w-full items-center justify-center p-2 text-center font-serif-cn text-sm leading-relaxed text-ink-soft">
                {{ item.book.title }}
              </div>
              <span class="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-md bg-paper/90 px-1.5 font-serif-cn text-sm font-semibold text-brand shadow-sm">
                {{ String(item.position).padStart(2, '0') }}
              </span>
            </NuxtLink>

            <div class="min-w-0 flex-1 basis-52">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <NuxtLink
                    :to="`/books/${item.book.slug}`"
                    class="line-clamp-1 font-serif-cn text-lg font-semibold text-ink transition hover:text-brand"
                  >
                    {{ item.book.title }}
                  </NuxtLink>
                  <p class="mt-1 text-xs text-ink-soft">
                    <template v-if="item.book.authors.length">
                      <template v-for="(author, index) in item.book.authors" :key="author.id">
                        <span v-if="index">、</span>
                        <NuxtLink :to="`/authors/${author.slug}`" class="transition hover:text-brand">{{ author.name }}</NuxtLink>
                      </template>
                    </template>
                    <template v-else>
                      {{ item.book.author || '佚名' }}
                    </template>
                    <template v-if="item.book.theme || item.book.region"> · {{ item.book.theme || item.book.region }}</template>
                  </p>
                </div>
                <span
                  v-if="item.book.subcategory || item.book.category"
                  class="hidden shrink-0 rounded-full border border-line px-2.5 py-0.5 text-[11px] text-ink-soft sm:inline"
                >
                  {{ item.book.subcategory || item.book.category }}
                </span>
              </div>

              <p
                v-if="item.note"
                class="mt-3 border-l-2 border-brand/40 pl-3 text-xs leading-6 text-ink/85 sm:text-[13px]"
              >
                {{ item.note }}
              </p>

              <p v-if="item.book.description" class="mt-2 line-clamp-2 text-xs leading-6 text-ink-soft">
                {{ item.book.description }}
              </p>

              <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-soft">
                <span>{{ item.book.chapterCount }} 章</span>
                <span>{{ formatWordCount(item.book.wordCount) }}</span>
                <span v-if="progressFor(item.book.slug)" class="line-clamp-1 text-brand/80">
                  读到：{{ progressFor(item.book.slug)?.chapterTitle }}
                </span>
              </div>

              <div v-if="progressFor(item.book.slug)" class="mt-2 flex items-center gap-2">
                <div class="h-1 w-40 max-w-full overflow-hidden rounded-full bg-paper-deep">
                  <div
                    class="h-full rounded-full bg-brand/75"
                    :style="{ width: `${Math.round(getBookPercent(progressFor(item.book.slug)) * 100)}%` }"
                  />
                </div>
                <span class="text-[10px] text-ink-soft">
                  {{ getBookReadingStatus(progressFor(item.book.slug)) === 'finished' ? '已读完' : `已读 ${Math.round(getBookPercent(progressFor(item.book.slug)) * 100)}%` }}
                </span>
              </div>
            </div>

            <div class="flex w-full items-center gap-2 sm:w-auto sm:flex-col sm:items-end sm:justify-center">
              <NuxtLink :to="readLink(item.book.slug)" class="btn-primary h-9 flex-1 whitespace-nowrap px-4 text-xs sm:flex-none">
                {{ progressFor(item.book.slug) ? '继续阅读' : '开始阅读' }}
              </NuxtLink>
              <button
                type="button"
                class="btn-ghost h-9 flex-1 whitespace-nowrap px-3 text-xs sm:flex-none"
                @click="toggleShelf(item.book.slug)"
              >
                {{ inShelf(item.book.slug) ? '已加入书架' : '加入书架' }}
              </button>
            </div>
          </article>
        </div>

        <div v-else class="rounded-xl border border-dashed border-line bg-white/30 py-16 text-center text-sm text-ink-soft">
          这个书单暂时还没有收录已发布的书籍。
        </div>
      </section>

      <section v-if="moreLists.length" class="mt-12">
        <div class="mb-5 flex items-end justify-between">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">更多书单</h2>
          <NuxtLink to="/lists" class="text-xs text-ink-soft transition hover:text-brand">全部书单 →</NuxtLink>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <BookListCard v-for="item in moreLists" :key="item.id" :list="item" />
        </div>
      </section>
    </template>

    <div v-else class="py-24 text-center">
      <p class="font-serif-cn text-xl text-ink">未找到这个书单</p>
      <p class="mt-2 text-sm text-ink-soft">{{ error ? '它可能尚未发布，或已被移除。' : '请检查链接是否正确。' }}</p>
      <NuxtLink to="/lists" class="btn-ghost mt-6">返回书单列表</NuxtLink>
    </div>
  </div>
</template>
