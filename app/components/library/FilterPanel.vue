<script setup lang="ts">
import type { LibraryFacets, LibraryFilters } from '#shared/types/library'

const props = defineProps<{
  facets: LibraryFacets
  filters: LibraryFilters
  totalBooks: number
}>()

const emit = defineEmits<{
  (e: 'update', value: LibraryFilters): void
  (e: 'clear'): void
}>()

const statusOptions = [
  { value: '', label: '全部' },
  { value: 'reading', label: '在读' },
  { value: 'finished', label: '已读完' },
  { value: 'unread', label: '未开始' },
]

function toggle(list: string[], slug: string) {
  return list.includes(slug) ? list.filter(item => item !== slug) : [...list, slug]
}

function setCategory(slug: string) {
  if (slug === props.filters.category) return
  emit('update', { ...props.filters, category: slug, subs: [], regions: [], themes: [], authors: [] })
}

function toggleSub(slug: string) {
  emit('update', { ...props.filters, subs: toggle(props.filters.subs, slug), regions: [], themes: [], authors: [] })
}

function toggleRegion(slug: string) {
  emit('update', { ...props.filters, regions: toggle(props.filters.regions, slug), themes: [], authors: [] })
}

function toggleTheme(slug: string) {
  emit('update', { ...props.filters, themes: toggle(props.filters.themes, slug), authors: [] })
}

function setAuthors(authors: string[]) {
  emit('update', { ...props.filters, authors })
}

function setStatus(value: string) {
  emit('update', { ...props.filters, status: value })
}

const hasActive = computed(() => !!(
  props.filters.category
  || props.filters.subs.length
  || props.filters.regions.length
  || props.filters.themes.length
  || props.filters.authors.length
  || props.filters.status
))
</script>

<template>
  <div class="space-y-5">
    <section>
      <h3 class="mb-2 text-xs font-medium tracking-wider text-ink-soft">阅读状态</h3>
      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-for="opt in statusOptions"
          :key="opt.value"
          type="button"
          class="rounded-lg border px-2 py-1.5 text-xs transition"
          :class="filters.status === opt.value
            ? 'border-brand/60 bg-brand/10 font-medium text-brand'
            : 'border-line text-ink-soft hover:border-brand/30 hover:text-ink'"
          @click="setStatus(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </section>

    <section>
      <h3 class="mb-2 text-xs font-medium tracking-wider text-ink-soft">分类</h3>
      <div class="space-y-0.5">
        <button
          type="button"
          class="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition"
          :class="!filters.category ? 'bg-brand/10 font-medium text-brand' : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink'"
          @click="setCategory('')"
        >
          <span>全部</span>
          <span class="text-[11px] opacity-70">{{ totalBooks }}</span>
        </button>
        <button
          v-for="cat in facets.categories"
          :key="cat.slug"
          type="button"
          class="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition"
          :class="filters.category === cat.slug ? 'bg-brand/10 font-medium text-brand' : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink'"
          @click="setCategory(cat.slug)"
        >
          <span>{{ cat.name }}</span>
          <span class="text-[11px] opacity-70">{{ cat.count }}</span>
        </button>
      </div>
    </section>

    <section v-if="filters.category && facets.subcategories.length">
      <h3 class="mb-2 text-xs font-medium tracking-wider text-ink-soft">二级分类</h3>
      <div class="space-y-0.5">
        <button
          v-for="opt in facets.subcategories"
          :key="opt.slug"
          type="button"
          class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition"
          :class="filters.subs.includes(opt.slug) ? 'font-medium text-brand' : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink'"
          @click="toggleSub(opt.slug)"
        >
          <span
            class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition"
            :class="filters.subs.includes(opt.slug) ? 'border-brand bg-brand text-white' : 'border-line bg-white/60'"
          >
            <svg v-if="filters.subs.includes(opt.slug)" viewBox="0 0 24 24" class="h-2.5 w-2.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="m5 12 4.5 4.5L19 7" />
            </svg>
          </span>
          <span class="min-w-0 flex-1 truncate">{{ opt.name }}</span>
          <span class="text-[11px] opacity-70">{{ opt.count }}</span>
        </button>
      </div>
    </section>

    <section v-if="facets.regions.length">
      <h3 class="mb-2 text-xs font-medium tracking-wider text-ink-soft">国别</h3>
      <div class="space-y-0.5">
        <button
          v-for="opt in facets.regions"
          :key="opt.slug"
          type="button"
          class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition"
          :class="filters.regions.includes(opt.slug) ? 'font-medium text-brand' : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink'"
          @click="toggleRegion(opt.slug)"
        >
          <span
            class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition"
            :class="filters.regions.includes(opt.slug) ? 'border-brand bg-brand text-white' : 'border-line bg-white/60'"
          >
            <svg v-if="filters.regions.includes(opt.slug)" viewBox="0 0 24 24" class="h-2.5 w-2.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="m5 12 4.5 4.5L19 7" />
            </svg>
          </span>
          <span class="min-w-0 flex-1 truncate">{{ opt.name }}</span>
          <span class="text-[11px] opacity-70">{{ opt.count }}</span>
        </button>
      </div>
    </section>

    <section v-if="facets.themes.length">
      <h3 class="mb-2 text-xs font-medium tracking-wider text-ink-soft">专题</h3>
      <div class="space-y-0.5">
        <button
          v-for="opt in facets.themes"
          :key="opt.slug"
          type="button"
          class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition"
          :class="filters.themes.includes(opt.slug) ? 'font-medium text-brand' : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink'"
          @click="toggleTheme(opt.slug)"
        >
          <span
            class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition"
            :class="filters.themes.includes(opt.slug) ? 'border-brand bg-brand text-white' : 'border-line bg-white/60'"
          >
            <svg v-if="filters.themes.includes(opt.slug)" viewBox="0 0 24 24" class="h-2.5 w-2.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="m5 12 4.5 4.5L19 7" />
            </svg>
          </span>
          <span class="min-w-0 flex-1 truncate">{{ opt.name }}</span>
          <span class="text-[11px] opacity-70">{{ opt.count }}</span>
        </button>
      </div>
    </section>

    <section>
      <h3 class="mb-2 text-xs font-medium tracking-wider text-ink-soft">作者</h3>
      <LibraryAuthorSelector
        :selected="filters.authors"
        :options="facets.authors"
        @change="setAuthors"
      />
    </section>

    <button
      v-if="hasActive"
      type="button"
      class="w-full rounded-lg border border-line px-3 py-1.5 text-xs text-ink-soft transition hover:border-brand/40 hover:text-brand"
      @click="emit('clear')"
    >
      清空筛选
    </button>
  </div>
</template>
