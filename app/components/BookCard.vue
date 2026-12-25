<script setup lang="ts">
import type { BookSummary } from '#shared/types/library'

const props = withDefaults(defineProps<{
  book: BookSummary
  showShelfAction?: boolean
}>(), {
  showShelfAction: false,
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
</script>

<template>
  <div class="group relative">
    <NuxtLink :to="`/books/${book.slug}`" class="block">
      <div class="relative aspect-2/3 overflow-hidden rounded-lg border border-line bg-paper-deep shadow-sm transition duration-300 group-hover:-translate-y-0.5 group-hover:shadow-lg">
        <img
          v-if="book.cover"
          :src="book.cover"
          :alt="`《${book.title}》封面`"
          loading="lazy"
          class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        >
        <div v-else class="flex h-full w-full items-center justify-center p-4">
          <span class="font-serif-cn text-lg leading-relaxed text-ink-soft">{{ book.title }}</span>
        </div>
        <span
          v-if="book.theme || book.region || book.category"
          class="absolute left-2 top-2 rounded-md bg-paper/85 px-1.5 py-0.5 text-[10px] tracking-wide text-ink-soft backdrop-blur-sm"
        >
          {{ book.theme || book.region || book.category }}
        </span>
        <div v-if="percent > 0" class="absolute inset-x-0 bottom-0 h-1 bg-black/15">
          <div class="h-full bg-brand" :style="{ width: `${Math.round(percent * 100)}%` }" />
        </div>
      </div>
      <div class="mt-2.5 px-0.5">
        <h3 class="line-clamp-1 font-serif-cn text-base font-semibold text-ink transition group-hover:text-brand">
          {{ book.title }}
        </h3>
        <p class="mt-1 line-clamp-1 text-xs text-ink-soft">
          {{ book.author || '佚名' }}<span v-if="book.theme || book.region"> · {{ book.theme || book.region }}</span>
        </p>
      </div>
    </NuxtLink>

    <button
      v-if="showShelfAction"
      type="button"
      class="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100 focus-visible:opacity-100"
      :class="shelfActive ? 'bg-brand/90 opacity-100 hover:bg-brand' : 'bg-black/45 hover:bg-black/65'"
      :title="shelfActive ? '移出书架' : '加入书架'"
      :aria-label="shelfActive ? '移出书架' : '加入书架'"
      @click.prevent.stop="toggleShelf(book.slug)"
    >
      <svg v-if="shelfActive" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m5 12 4.5 4.5L19 7" />
      </svg>
      <svg v-else viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </button>
  </div>
</template>
