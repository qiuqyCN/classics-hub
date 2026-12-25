<script setup lang="ts">
import type { BookSummary } from '#shared/types/library'

const props = withDefaults(defineProps<{
  book: BookSummary
  showShelfAction?: boolean
}>(), {
  showShelfAction: true,
})

const { progressMap, hydrate: hydrateProgress } = useProgress()
const { has: inShelf, toggle: toggleShelf, hydrate: hydrateShelf } = useShelf()
onMounted(() => {
  hydrateProgress()
  hydrateShelf()
})

const progress = computed(() => progressMap.value.items[props.book.slug])
const shelfActive = computed(() => inShelf(props.book.slug))
const percent = computed(() => getBookPercent(progress.value))
const status = computed(() => getBookReadingStatus(progress.value))
const readLink = computed(() => `/read/${props.book.slug}/${progress.value?.chapterIndex || 1}`)
</script>

<template>
  <article class="flex flex-wrap gap-4 rounded-xl border border-line bg-white/45 p-4 transition hover:border-brand/35 hover:bg-white/75 hover:shadow-sm">
    <NuxtLink
      :to="`/books/${book.slug}`"
      class="relative block h-[132px] w-[88px] shrink-0 overflow-hidden rounded-md border border-line bg-paper-deep shadow-sm sm:h-[150px] sm:w-[100px]"
    >
      <img
        v-if="book.cover"
        :src="book.cover"
        :alt="`《${book.title}》封面`"
        loading="lazy"
        class="h-full w-full object-cover"
      >
      <div v-else class="flex h-full w-full items-center justify-center p-2 text-center font-serif-cn text-sm leading-relaxed text-ink-soft">
        {{ book.title }}
      </div>
    </NuxtLink>

    <div class="min-w-0 flex-1 basis-52">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <NuxtLink
            :to="`/books/${book.slug}`"
            class="line-clamp-1 font-serif-cn text-lg font-semibold text-ink transition hover:text-brand"
          >
            {{ book.title }}
          </NuxtLink>
          <p class="mt-1 text-xs text-ink-soft">
            <template v-if="book.authors.length">
              <template v-for="(item, index) in book.authors" :key="item.id">
                <span v-if="index">、</span>
                <NuxtLink :to="`/authors/${item.slug}`" class="transition hover:text-brand">{{ item.name }}</NuxtLink>
              </template>
              <template v-if="book.theme || book.region"> · {{ book.theme || book.region }}</template>
            </template>
            <template v-else>
              {{ book.author || '佚名' }}<template v-if="book.theme || book.region"> · {{ book.theme || book.region }}</template>
            </template>
          </p>
        </div>
        <span
          v-if="book.subcategory || book.category"
          class="hidden shrink-0 rounded-full border border-line px-2.5 py-0.5 text-[11px] text-ink-soft sm:inline"
        >
          {{ book.subcategory || book.category }}
        </span>
      </div>

      <p v-if="book.description" class="mt-2 line-clamp-2 text-xs leading-6 text-ink-soft sm:text-[13px]">
        {{ book.description }}
      </p>

      <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-soft">
        <span>{{ book.chapterCount }} 章</span>
        <span>{{ formatWordCount(book.wordCount) }}</span>
        <span v-if="progress" class="line-clamp-1 text-brand/80">读到：{{ progress.chapterTitle }}</span>
      </div>

      <div v-if="progress" class="mt-2 flex items-center gap-2">
        <div class="h-1 w-40 max-w-full overflow-hidden rounded-full bg-paper-deep">
          <div class="h-full rounded-full bg-brand/75" :style="{ width: `${Math.round(percent * 100)}%` }" />
        </div>
        <span class="text-[10px] text-ink-soft">
          {{ status === 'finished' ? '已读完' : `已读 ${Math.round(percent * 100)}%` }}
        </span>
      </div>
    </div>

    <div class="flex w-full items-center gap-2 sm:w-auto sm:flex-col sm:items-end sm:justify-center">
      <NuxtLink :to="readLink" class="btn-primary h-9 flex-1 whitespace-nowrap px-4 text-xs sm:flex-none">
        {{ progress ? '继续阅读' : '开始阅读' }}
      </NuxtLink>
      <button
        v-if="showShelfAction"
        type="button"
        class="btn-ghost h-9 flex-1 whitespace-nowrap px-3 text-xs sm:flex-none"
        @click="toggleShelf(book.slug)"
      >
        {{ shelfActive ? '已加入书架' : '加入书架' }}
      </button>
    </div>
  </article>
</template>
