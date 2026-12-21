<script setup lang="ts">
import type { BookSummary, LibraryResponse } from '#shared/types/library'

const route = useRoute()
const { data } = await useFetch<LibraryResponse>('/api/library')
const categories = computed(() => data.value?.categories || [])
const allBooks = computed(() => data.value?.books || [])

const category = computed(() => categories.value.find(cat => cat.slug === route.params.slug))
const books = computed(() => category.value
  ? allBooks.value.filter(book => book.category === category.value!.name)
  : [])

const grouped = computed(() => {
  const map = new Map<string, Map<string, BookSummary[]>>()
  for (const book of books.value) {
    const groupName = book.subcategory || '其他'
    if (!map.has(groupName)) map.set(groupName, new Map())
    const regionMap = map.get(groupName)!
    const regionName = book.region || ''
    if (!regionMap.has(regionName)) regionMap.set(regionName, [])
    regionMap.get(regionName)!.push(book)
  }
  return [...map.entries()].map(([name, regionMap]) => ({
    name,
    regions: [...regionMap.entries()].map(([region, items]) => ({ region, books: items })),
  }))
})

useHead({ title: () => category.value?.name || '分类' })
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-10 sm:px-6">
    <template v-if="category">
      <nav class="flex items-center gap-2 text-xs text-ink-soft">
        <NuxtLink to="/" class="transition hover:text-brand">首页</NuxtLink>
        <span>/</span>
        <span class="text-ink">{{ category.name }}</span>
      </nav>
      <div class="mt-4 flex flex-wrap items-end justify-between gap-3">
        <h1 class="font-serif-cn text-3xl font-semibold tracking-wide text-ink">{{ category.name }}</h1>
        <span class="text-sm text-ink-soft">共 {{ category.count }} 部</span>
      </div>

      <div class="mt-8 space-y-12">
        <section v-for="group in grouped" :key="group.name">
          <h2 v-if="group.name && group.name !== '其他'" class="mb-5 flex items-center gap-2.5 font-serif-cn text-lg font-semibold text-ink">
            <span class="inline-block h-4 w-1 rounded-full bg-brand/70" />
            {{ group.name }}
            <span class="text-xs font-normal text-ink-soft">{{ group.regions.reduce((sum, r) => sum + r.books.length, 0) }} 部</span>
          </h2>

          <div v-for="region in group.regions" :key="region.region" :class="region.region ? 'mt-6 first:mt-0' : ''">
            <h3 v-if="region.region" class="mb-4 text-sm font-medium text-ink-soft">{{ region.region }}</h3>
            <div class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              <BookCard v-for="book in region.books" :key="book.id" :book="book" />
            </div>
          </div>
        </section>
      </div>
    </template>

    <div v-else class="py-20 text-center">
      <p class="text-sm text-ink-soft">没有找到该分类。</p>
      <NuxtLink to="/" class="btn-ghost mt-5">返回首页</NuxtLink>
    </div>
  </div>
</template>
