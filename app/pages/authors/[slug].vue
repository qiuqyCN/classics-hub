<script setup lang="ts">
import type { AuthorDetail } from '#shared/types/library'

const route = useRoute()
const slug = computed(() => String(route.params.slug || ''))
const { data: author, error } = await useFetch<AuthorDetail>(() => `/api/authors/${slug.value}`, {
  watch: [slug],
})

useHead(() => ({
  title: author.value ? `${author.value.name} · 作者` : '作者',
  meta: author.value?.bio ? [{ name: 'description', content: author.value.bio }] : [],
}))
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
    <template v-if="author">
      <nav class="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
        <NuxtLink to="/" class="transition hover:text-brand">首页</NuxtLink>
        <span>/</span>
        <NuxtLink to="/authors" class="transition hover:text-brand">作者</NuxtLink>
        <span>/</span>
        <span class="text-ink">{{ author.name }}</span>
      </nav>

      <header class="mt-6 flex flex-col gap-6 rounded-2xl border border-line bg-white/45 p-5 sm:flex-row sm:items-start sm:p-7">
        <div class="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-white/80 shadow-sm sm:h-28 sm:w-28">
          <img v-if="author.avatar" :src="author.avatar" :alt="author.name" class="h-full w-full object-cover">
          <div v-else class="flex h-full w-full items-center justify-center font-serif-cn text-4xl" :class="authorBadgeClass(author.slug)">
            {{ authorInitial(author.name) }}
          </div>
        </div>

        <div class="min-w-0 flex-1">
          <h1 class="font-serif-cn text-3xl font-semibold tracking-wide text-ink sm:text-4xl">
            {{ author.name }}
          </h1>
          <p v-if="author.aliases.length" class="mt-2 text-xs leading-6 text-ink-soft">
            别名：{{ author.aliases.join('、') }}
          </p>
          <div class="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span v-if="author.country" class="rounded-full border border-line bg-white/60 px-2.5 py-0.5 text-ink-soft">{{ author.country }}</span>
            <span v-if="author.era" class="rounded-full border border-line bg-white/60 px-2.5 py-0.5 text-ink-soft">{{ author.era }}</span>
            <span class="text-ink-soft">{{ author.bookCount }} 部作品 · {{ author.chapterCount }} 章 · {{ formatWordCount(author.wordCount) }}</span>
          </div>
          <p v-if="author.bio" class="mt-4 max-w-3xl text-sm leading-8 text-ink/85">
            {{ author.bio }}
          </p>
        </div>
      </header>

      <section class="mt-10">
        <div class="mb-5 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-3">
          <h2 class="font-serif-cn text-xl font-semibold text-ink">
            作品<span class="ml-2 text-sm font-normal text-ink-soft">{{ author.books.length }} 部</span>
          </h2>
          <NuxtLink :to="`/library?author=${author.slug}`" class="text-xs text-ink-soft transition hover:text-brand">
            在书库中筛选这位作者 →
          </NuxtLink>
        </div>

        <div v-if="author.books.length" class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <BookCard v-for="book in author.books" :key="book.id" :book="book" show-shelf-action />
        </div>
        <div v-else class="rounded-xl border border-dashed border-line bg-white/30 py-16 text-center text-sm text-ink-soft">
          这位作者的作品尚未发布。
        </div>
      </section>
    </template>

    <div v-else class="py-24 text-center">
      <p class="font-serif-cn text-xl text-ink">未找到这位作者</p>
      <p class="mt-2 text-sm text-ink-soft">{{ error ? '这位作者可能不存在，或暂无已发布的作品。' : '请检查链接是否正确。' }}</p>
      <NuxtLink to="/authors" class="btn-ghost mt-6">返回作者列表</NuxtLink>
    </div>
  </div>
</template>
