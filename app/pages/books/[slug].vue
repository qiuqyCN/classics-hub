<script setup lang="ts">
import type { BookDetail } from '#shared/types/library'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { data: book, error } = await useFetch<BookDetail>(() => `/api/books/${slug.value}`, {
  watch: [slug],
})

const { getProgress, hydrate: hydrateProgress } = useProgress()
const { has: inShelf, toggle: toggleShelf, hydrate: hydrateShelf } = useShelf()
onMounted(() => {
  hydrateProgress()
  hydrateShelf()
})

const progress = computed(() => getProgress(slug.value))
const shelfActive = computed(() => inShelf(slug.value))
const displayToc = computed(() => (book.value?.toc || []).slice(0, 200))

function startReading() {
  if (!book.value) return
  const target = progress.value?.chapterIndex || 1
  navigateTo(`/read/${book.value.slug}/${target}`)
}

useHead(() => ({
  title: book.value?.title || '书籍详情',
  meta: book.value?.description ? [{ name: 'description', content: book.value.description }] : [],
}))
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
    <template v-if="book">
      <nav class="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
        <NuxtLink to="/" class="transition hover:text-brand">首页</NuxtLink>
        <span>/</span>
        <NuxtLink v-if="book.category" :to="`/library?category=${book.categorySlug}`" class="transition hover:text-brand">
          {{ book.category }}
        </NuxtLink>
        <template v-if="book.subcategory">
          <span>/</span>
          <span>{{ book.subcategory }}</span>
        </template>
        <template v-if="book.theme">
          <span>/</span>
          <span>{{ book.theme }}</span>
        </template>
        <template v-if="book.region">
          <span>/</span>
          <span>{{ book.region }}</span>
        </template>
      </nav>

      <div class="mt-6 flex flex-col gap-7 sm:flex-row sm:gap-9">
        <div class="mx-auto w-44 shrink-0 sm:mx-0 sm:w-56">
          <div class="aspect-2/3 overflow-hidden rounded-xl border border-line bg-paper-deep shadow-md">
            <img v-if="book.cover" :src="book.cover" :alt="`《${book.title}》封面`" class="h-full w-full object-cover">
            <div v-else class="flex h-full items-center justify-center p-6 text-center font-serif-cn text-xl text-ink-soft">
              {{ book.title }}
            </div>
          </div>
        </div>

        <div class="min-w-0 flex-1">
          <h1 class="font-serif-cn text-3xl font-semibold leading-snug tracking-wide text-ink sm:text-4xl">
            {{ book.title }}
          </h1>
          <p class="mt-3 text-base text-ink-soft">
            <template v-if="book.authors?.length">
              <template v-for="(item, index) in book.authors" :key="item.id">
                <span v-if="index">、</span>
                <NuxtLink :to="`/authors/${item.slug}`" class="transition hover:text-brand">{{ item.name }}</NuxtLink>
              </template>
            </template>
            <template v-else>
              {{ book.author || '佚名' }}
            </template>
          </p>

          <p v-if="book.description" class="mt-5 text-[15px] leading-8 text-ink/85">
            {{ book.description }}
          </p>

          <div class="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
            <span>{{ book.chapterCount }} 章</span>
            <span>{{ formatWordCount(book.wordCount) }}</span>
            <span v-if="book.theme">{{ book.theme }}</span>
            <span v-if="book.region">{{ book.region }}</span>
          </div>

          <div class="mt-7 flex flex-wrap items-center gap-3">
            <button type="button" class="btn-primary h-11 px-7" @click="startReading">
              {{ progress ? `继续阅读 · 第 ${progress.chapterIndex} 章` : '开始阅读' }}
            </button>
            <button type="button" class="btn-ghost h-11 px-5" @click="toggleShelf(book.slug)">
              {{ shelfActive ? '已加入书架' : '加入书架' }}
            </button>
          </div>
          <p v-if="progress" class="mt-3 text-xs text-ink-soft">
            上次读到：{{ progress.chapterTitle }}
          </p>
        </div>
      </div>

      <section v-if="book.lists?.length" class="mt-10">
        <h2 class="font-serif-cn text-lg font-semibold text-ink">收录于书单</h2>
        <div class="mt-3 flex flex-wrap gap-2.5">
          <NuxtLink
            v-for="list in book.lists"
            :key="list.slug"
            :to="`/lists/${list.slug}`"
            class="inline-flex items-center gap-2 rounded-xl border border-line bg-white/50 px-4 py-2 text-sm text-ink transition hover:border-brand/35 hover:bg-white/80 hover:text-brand"
          >
            <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 text-brand/70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M5 6h14M5 12h14M5 18h9" />
            </svg>
            {{ list.title }}
            <span class="text-xs text-ink-soft">→</span>
          </NuxtLink>
        </div>
      </section>

      <section class="mt-12">
        <div class="mb-4 flex items-end justify-between border-b border-line pb-3">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">目录</h2>
          <span class="text-xs text-ink-soft">共 {{ book.toc.length }} 章</span>
        </div>
        <div class="rounded-xl border border-line bg-white/45 p-2 sm:p-4">
          <div class="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            <NuxtLink
              v-for="item in displayToc"
              :key="item.idx"
              :to="`/read/${book.slug}/${item.idx}`"
              class="group flex items-baseline gap-2 rounded-lg px-3 py-2 text-sm transition hover:bg-paper-deep/70"
              :style="{ paddingLeft: `${12 + Math.min(item.level, 2) * 14}px` }"
            >
              <span class="w-8 shrink-0 text-right font-mono text-[11px] text-ink-soft/70">{{ item.idx }}</span>
              <span class="min-w-0 truncate text-ink/85 transition group-hover:text-brand">{{ item.title }}</span>
            </NuxtLink>
          </div>
        </div>
        <p v-if="book.toc.length > displayToc.length" class="mt-3 text-center text-xs text-ink-soft">
          仅展示前 {{ displayToc.length }} 章，完整目录请在阅读器中查看。
        </p>
      </section>
    </template>

    <div v-else class="py-24 text-center">
      <p class="font-serif-cn text-xl text-ink">未找到这本书</p>
      <p class="mt-2 text-sm text-ink-soft">{{ error ? '它可能尚未发布，或已被移除。' : '请检查链接是否正确。' }}</p>
      <NuxtLink to="/" class="btn-ghost mt-6">返回首页</NuxtLink>
    </div>
  </div>
</template>
