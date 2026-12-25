<script setup lang="ts">
import type { BookListSummary } from '#shared/types/library'

defineProps<{
  list: BookListSummary
}>()
</script>

<template>
  <NuxtLink
    :to="`/lists/${list.slug}`"
    class="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white/45 transition duration-200 hover:-translate-y-0.5 hover:border-brand/35 hover:bg-white/75 hover:shadow-sm"
  >
    <div class="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-b from-paper-deep/70 to-paper-deep/30">
      <div v-if="list.previewBooks.length" class="flex items-center">
        <div
          v-for="(book, idx) in list.previewBooks"
          :key="book.slug"
          class="h-[112px] w-[78px] overflow-hidden rounded-md border border-white/70 bg-paper shadow-md transition duration-300"
          :class="idx === 0 ? '' : '-ml-7'"
          :style="{
            zIndex: 10 - idx,
            transform: idx === 0 ? 'rotate(-4deg)' : idx === 1 ? 'rotate(0deg)' : 'rotate(4deg)',
          }"
        >
          <img v-if="book.cover" :src="book.cover" :alt="book.title" loading="lazy" class="h-full w-full object-cover">
          <div v-else class="flex h-full w-full items-center justify-center p-2 text-center font-serif-cn text-[11px] leading-relaxed text-ink-soft">
            {{ book.title }}
          </div>
        </div>
      </div>
      <div v-else class="flex h-16 w-12 items-center justify-center rounded border border-line bg-white/50 font-serif-cn text-sm text-ink-soft">
        书
      </div>
      <span class="absolute right-3 top-3 rounded-full bg-paper/85 px-2.5 py-0.5 text-[11px] text-ink-soft backdrop-blur-sm">
        收录 {{ list.bookCount }} 部
      </span>
    </div>
    <div class="flex flex-1 flex-col p-5">
      <h3 class="font-serif-cn text-lg font-semibold text-ink transition group-hover:text-brand">
        {{ list.title }}
      </h3>
      <p class="mt-2 line-clamp-2 text-xs leading-6 text-ink-soft">
        {{ list.description || '暂无简介' }}
      </p>
      <div class="mt-auto flex items-center justify-between gap-2 pt-4 text-[11px] text-ink-soft">
        <span class="truncate">{{ list.curator || '名著库编辑部' }}</span>
        <span class="shrink-0">{{ formatDate(list.updatedAt) }}</span>
      </div>
    </div>
  </NuxtLink>
</template>
