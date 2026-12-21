<script setup lang="ts">
import type { LibraryResponse } from '#shared/types/library'

const route = useRoute()
const router = useRouter()
const keyword = ref(String(route.query.q || ''))

const { data } = await useFetch<LibraryResponse>('/api/library', {
  query: computed(() => ({ q: String(route.query.q || '') })),
})

const books = computed(() => data.value?.books || [])
const queryText = computed(() => String(route.query.q || '').trim())

function submitSearch() {
  const q = keyword.value.trim()
  router.replace(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
}

watch(() => route.query.q, (value) => {
  keyword.value = String(value || '')
})

useHead({ title: () => (queryText.value ? `搜索：${queryText.value}` : '搜索') })
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-10 sm:px-6">
    <div class="mx-auto max-w-xl">
      <h1 class="text-center font-serif-cn text-2xl font-semibold text-ink">搜索书库</h1>
      <form class="mt-6 flex items-center gap-2" role="search" @submit.prevent="submitSearch">
        <input
          v-model="keyword"
          type="search"
          placeholder="输入书名、作者或分类"
          aria-label="搜索关键词"
          class="input h-11 rounded-full px-5"
        >
        <button type="submit" class="btn-primary h-11 shrink-0 rounded-full px-6">搜索</button>
      </form>
    </div>

    <div class="mt-10">
      <template v-if="queryText">
        <p class="mb-6 text-sm text-ink-soft">
          关键词「<span class="text-ink">{{ queryText }}</span>」共找到 {{ books.length }} 部书籍
        </p>
        <div v-if="books.length" class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <BookCard v-for="book in books" :key="book.id" :book="book" />
        </div>
        <div v-else class="rounded-xl border border-dashed border-line py-16 text-center text-sm text-ink-soft">
          没有找到相关书籍，换个关键词试试吧。
        </div>
      </template>
      <template v-else>
        <div class="rounded-xl border border-dashed border-line py-16 text-center text-sm text-ink-soft">
          输入关键词即可检索全部藏书。
        </div>
      </template>
    </div>
  </div>
</template>
