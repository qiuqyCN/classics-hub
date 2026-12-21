<script setup lang="ts">
import type { BookSummary } from '#shared/types/library'

defineProps<{
  book: BookSummary
}>()
</script>

<template>
  <NuxtLink :to="`/books/${book.slug}`" class="group block">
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
    </div>
    <div class="mt-2.5 px-0.5">
      <h3 class="line-clamp-1 font-serif-cn text-base font-semibold text-ink transition group-hover:text-brand">
        {{ book.title }}
      </h3>
      <p class="mt-1 line-clamp-1 text-xs text-ink-soft">
        {{ book.author || '佚名' }}<span v-if="book.region"> · {{ book.region }}</span>
      </p>
    </div>
  </NuxtLink>
</template>
