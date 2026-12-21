<script setup lang="ts">
import type { LibraryResponse } from '#shared/types/library'

const { data } = await useFetch<LibraryResponse>('/api/library')
const allBooks = computed(() => data.value?.books || [])

const { shelf, hydrate: hydrateShelf, remove: removeShelf } = useShelf()
const { recent, hydrate: hydrateProgress, removeProgress } = useProgress()
onMounted(() => {
  hydrateShelf()
  hydrateProgress()
})

const shelfBooks = computed(() => shelf.value.items
  .map(item => allBooks.value.find(book => book.slug === item.slug))
  .filter((book): book is NonNullable<typeof book> => !!book))

const recentItems = computed(() => recent.value
  .map(item => ({ ...item, book: allBooks.value.find(book => book.slug === item.slug) }))
  .filter(item => !!item.book))

useHead({ title: '我的书架' })
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-10 sm:px-6">
    <h1 class="font-serif-cn text-2xl font-semibold tracking-wide text-ink">我的书架</h1>
    <p class="mt-2 text-xs text-ink-soft">
      书架与阅读进度保存在当前浏览器本地，不会上传到服务器。
    </p>

    <section class="mt-9">
      <div class="mb-4 flex items-end justify-between">
        <h2 class="font-serif-cn text-lg font-semibold text-ink">收藏的书籍</h2>
        <span class="text-xs text-ink-soft">{{ shelfBooks.length }} 部</span>
      </div>
      <div v-if="shelfBooks.length" class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        <div v-for="book in shelfBooks" :key="book.id" class="group relative">
          <BookCard :book="book" />
          <button
            type="button"
            class="absolute right-1.5 top-1.5 rounded-full bg-black/45 px-2 py-0.5 text-[11px] text-white opacity-0 transition hover:bg-black/65 group-hover:opacity-100"
            @click="removeShelf(book.slug)"
          >
            移出
          </button>
        </div>
      </div>
      <div v-else class="rounded-xl border border-dashed border-line py-14 text-center">
        <p class="text-sm text-ink-soft">书架还是空的，去挑一本喜欢的书吧。</p>
        <NuxtLink to="/" class="btn-primary mt-5">去逛逛</NuxtLink>
      </div>
    </section>

    <section class="mt-14">
      <div class="mb-4 flex items-end justify-between">
        <h2 class="font-serif-cn text-lg font-semibold text-ink">阅读记录</h2>
        <span class="text-xs text-ink-soft">{{ recentItems.length }} 条</span>
      </div>
      <div v-if="recentItems.length" class="space-y-3">
        <div
          v-for="item in recentItems"
          :key="item.slug"
          class="flex items-center gap-4 rounded-xl border border-line bg-white/50 p-3 sm:p-4"
        >
          <div class="h-[78px] w-[52px] shrink-0 overflow-hidden rounded-md border border-line bg-paper-deep">
            <img v-if="item.book?.cover" :src="item.book.cover" :alt="item.book.title" class="h-full w-full object-cover">
          </div>
          <div class="min-w-0 flex-1">
            <p class="line-clamp-1 font-serif-cn text-base font-semibold text-ink">{{ item.book?.title }}</p>
            <p class="mt-1 line-clamp-1 text-xs text-ink-soft">
              读到：{{ item.chapterTitle }}<span v-if="item.totalChapters"> · 共 {{ item.totalChapters }} 章</span>
            </p>
            <div class="mt-2 flex items-center gap-3">
              <div class="h-1 w-32 max-w-full overflow-hidden rounded-full bg-paper-deep sm:w-48">
                <div class="h-full rounded-full bg-brand/70" :style="{ width: `${Math.round((item.percent || 0) * 100)}%` }" />
              </div>
              <span class="text-[11px] text-ink-soft">{{ Math.round((item.percent || 0) * 100) }}%</span>
            </div>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
            <NuxtLink :to="`/read/${item.slug}/${item.chapterIndex}`" class="btn-primary h-9 px-4 text-xs">
              继续阅读
            </NuxtLink>
            <button
              type="button"
              class="text-xs text-ink-soft transition hover:text-brand"
              @click="removeProgress(item.slug)"
            >
              清除
            </button>
          </div>
        </div>
      </div>
      <div v-else class="rounded-xl border border-dashed border-line py-12 text-center text-sm text-ink-soft">
        还没有阅读记录，打开任意一本书开始阅读吧。
      </div>
    </section>
  </div>
</template>
