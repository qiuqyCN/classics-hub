<script setup lang="ts">
const route = useRoute()
const keyword = ref('')

function submitSearch() {
  const q = keyword.value.trim()
  navigateTo(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
}

const navItems = [
  { label: '首页', to: '/' },
  { label: '书库', to: '/library' },
  { label: '作者', to: '/authors' },
  { label: '书单', to: '/lists' },
  { label: '书架', to: '/shelf' },
]

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  return route.path.startsWith(to)
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
      <NuxtLink to="/" class="flex shrink-0 items-center gap-2.5">
        <img src="/logo-mark.svg" alt="" width="32" height="32" class="h-8 w-8 rounded-md">
        <span class="font-serif-cn text-xl font-semibold tracking-widest text-ink">名著库</span>
      </NuxtLink>

      <nav class="ml-2 hidden items-center gap-1 sm:flex">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="rounded-md px-3 py-1.5 text-sm transition"
          :class="isActive(item.to) ? 'bg-paper-deep font-medium text-brand' : 'text-ink-soft hover:text-ink'"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <form class="ml-auto flex w-full max-w-xs items-center" role="search" @submit.prevent="submitSearch">
        <div class="relative w-full">
          <input
            v-model="keyword"
            type="search"
            placeholder="搜索书名、作者"
            aria-label="搜索书籍"
            class="h-9 w-full rounded-full border border-line bg-white/60 pl-4 pr-10 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/10"
          >
          <button
            type="submit"
            aria-label="搜索"
            class="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft transition hover:text-brand"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </button>
        </div>
      </form>
    </div>
    <nav class="flex items-center gap-1 border-t border-line/60 px-4 py-1.5 sm:hidden">
      <NuxtLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="rounded-md px-3 py-1.5 text-sm transition"
        :class="isActive(item.to) ? 'bg-paper-deep font-medium text-brand' : 'text-ink-soft'"
      >
        {{ item.label }}
      </NuxtLink>
    </nav>
  </header>
</template>
