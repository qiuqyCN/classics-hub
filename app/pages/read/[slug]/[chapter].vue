<script setup lang="ts">
import type { ChapterResponse } from '#shared/types/library'

definePageMeta({ layout: false })

const route = useRoute()
const router = useRouter()
const slug = computed(() => String(route.params.slug))
const chapterIndex = computed(() => Number(route.params.chapter) || 1)

const { data, error, pending } = await useFetch<ChapterResponse>(
  () => `/api/books/${slug.value}/chapters/${chapterIndex.value}`,
  { watch: [chapterIndex] },
)

const { settings, hydrate: hydrateSettings, reset: resetSettings } = useReaderSettings()
const { saveProgress, hydrate: hydrateProgress } = useProgress()
onMounted(() => {
  hydrateSettings()
  hydrateProgress()
})

const tocOpen = ref(false)
const settingsOpen = ref(false)
const scrollPercent = ref(0)
const tocListRef = ref<HTMLElement | null>(null)

const readerStyle = computed(() => ({
  '--r-font': READER_FONT_STACKS[settings.value.font],
  '--r-size': `${settings.value.fontSize}px`,
  '--r-line-height': String(settings.value.lineHeight),
  '--r-width': `${settings.value.width}px`,
  '--r-para-gap': `${settings.value.paraGap}em`,
}))

const themeClass = computed(() => `reader-theme-${settings.value.theme}`)

const FONT_OPTIONS: { value: 'serif' | 'sans' | 'kai', label: string }[] = [
  { value: 'serif', label: '宋体' },
  { value: 'sans', label: '黑体' },
  { value: 'kai', label: '楷体' },
]
const WIDTH_OPTIONS: { value: number, label: string }[] = [
  { value: 640, label: '窄' },
  { value: 760, label: '标准' },
  { value: 900, label: '宽' },
]

function goTo(index: number, hash?: string) {
  if (!data.value || index < 1 || index > data.value.total) return
  tocOpen.value = false
  settingsOpen.value = false
  router.push(`/read/${slug.value}/${index}${hash ? `#${hash}` : ''}`)
}

function goPrev() {
  if (data.value?.prev) goTo(data.value.prev.index)
}

function goNext() {
  if (data.value?.next) goTo(data.value.next.index)
}

async function openToc() {
  settingsOpen.value = false
  tocOpen.value = !tocOpen.value
  if (tocOpen.value) {
    await nextTick()
    const active = tocListRef.value?.querySelector('[data-active="true"]') as HTMLElement | null
    active?.scrollIntoView({ block: 'center' })
  }
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

let scrollRaf = 0
let progressTimer: ReturnType<typeof setTimeout> | null = null

function updateScrollPercent() {
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  scrollPercent.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1
}

function persistProgress(percent: number) {
  const chapter = data.value
  if (!chapter) return
  saveProgress(slug.value, {
    chapterIndex: chapter.index,
    chapterTitle: chapter.chapter.title,
    percent: Math.round(percent * 1000) / 1000,
    totalChapters: chapter.total,
  })
}

function onScroll() {
  if (scrollRaf) return
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0
    updateScrollPercent()
  })
  if (progressTimer) clearTimeout(progressTimer)
  progressTimer = setTimeout(() => persistProgress(scrollPercent.value), 450)
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
    return
  }
  if (event.key === 'Escape') {
    tocOpen.value = false
    settingsOpen.value = false
  } else if (event.key === 'ArrowLeft') {
    goPrev()
  } else if (event.key === 'ArrowRight') {
    goNext()
  }
}

function onContentClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
  if (!anchor) return
  const href = anchor.getAttribute('href') || ''
  if (href.startsWith(`/read/${slug.value}/`)) {
    event.preventDefault()
    router.push(href)
  }
}

function handleLocationForChapter(indexChanged: boolean) {
  const hash = route.hash ? decodeURIComponent(route.hash.slice(1)) : ''
  if (hash) {
    const el = document.getElementById(hash)
    if (el) {
      el.scrollIntoView({ block: 'start' })
    } else if (indexChanged) {
      window.scrollTo({ top: 0 })
    }
  } else if (indexChanged) {
    window.scrollTo({ top: 0 })
  }
  updateScrollPercent()
  persistProgress(scrollPercent.value)
}

watch(() => data.value?.index, async (idx, old) => {
  if (!idx) return
  await nextTick()
  handleLocationForChapter(old !== undefined)
})

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', onScroll)
  nextTick(() => handleLocationForChapter(false))
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onScroll)
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
  if (progressTimer) {
    clearTimeout(progressTimer)
    persistProgress(scrollPercent.value)
  }
})

useHead(() => ({
  title: data.value ? `${data.value.chapter.title} · ${data.value.book.title}` : '阅读',
}))
</script>

<template>
  <div class="reader-shell min-h-screen transition-colors duration-300" :class="themeClass" :style="readerStyle">
    <div
      class="fixed left-0 top-0 z-50 h-0.5 bg-[var(--r-accent)] transition-[width] duration-150"
      :style="{ width: `${scrollPercent * 100}%` }"
    />

    <header class="reader-bar sticky top-0 z-30 border-b backdrop-blur">
      <div class="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-4">
        <NuxtLink
          :to="`/books/${slug}`"
          class="flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm reader-muted transition hover:bg-[var(--r-bg)] hover:text-[var(--r-text)]"
          aria-label="返回书籍详情"
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="m15 5-7 7 7 7" />
          </svg>
          <span class="hidden sm:inline">详情</span>
        </NuxtLink>

        <div class="min-w-0 flex-1 text-center">
          <p class="truncate text-[11px] reader-muted">{{ data?.book.title || '名著库' }}</p>
          <p class="truncate text-sm font-medium">{{ data?.chapter.title || '正在加载…' }}</p>
        </div>

        <button
          type="button"
          class="shrink-0 rounded-md px-2.5 py-1.5 text-sm reader-muted transition hover:bg-[var(--r-bg)] hover:text-[var(--r-text)]"
          @click="openToc"
        >
          目录
        </button>
        <button
          type="button"
          class="shrink-0 rounded-md px-2.5 py-1.5 text-sm reader-muted transition hover:bg-[var(--r-bg)] hover:text-[var(--r-text)]"
          @click="settingsOpen = !settingsOpen; tocOpen = false"
        >
          设置
        </button>
      </div>
    </header>

    <div v-if="error || (!data && !pending)" class="mx-auto max-w-md px-4 py-28 text-center">
      <p class="font-serif-cn text-xl font-semibold">章节不存在或尚未发布</p>
      <p class="mt-2 text-sm reader-muted">请返回书籍详情查看可用章节。</p>
      <NuxtLink
        :to="`/books/${slug}`"
        class="reader-panel mt-6 inline-flex items-center rounded-lg border px-5 py-2 text-sm transition hover:opacity-80"
      >
        返回书籍详情
      </NuxtLink>
    </div>

    <main v-else-if="data" class="px-5 pb-20 pt-9 sm:px-8 sm:pt-14">
      <article class="reader-content">
        <header class="mb-8 border-b pb-6 text-center" style="border-color: var(--r-border)">
          <p class="text-[11px] tracking-[0.3em] reader-muted">{{ data.index }} / {{ data.total }}</p>
          <h1 class="mt-3 text-2xl font-semibold leading-snug sm:text-3xl" style="font-family: var(--r-font)">
            {{ data.chapter.title }}
          </h1>
        </header>

        <div
          v-if="data.chapter.html"
          class="reader-body"
          @click="onContentClick"
          v-html="data.chapter.html"
        />
        <p v-else class="py-14 text-center text-sm reader-muted">（本章暂无正文内容）</p>
      </article>

      <nav class="reader-content mt-14 grid grid-cols-2 gap-4 border-t pt-8" style="border-color: var(--r-border)">
        <button
          v-if="data.prev"
          type="button"
          class="reader-panel rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
          @click="goPrev"
        >
          <span class="text-[11px] reader-muted">上一章</span>
          <p class="mt-1 line-clamp-1 text-sm">← {{ data.prev.title }}</p>
        </button>
        <div v-else />

        <button
          v-if="data.next"
          type="button"
          class="reader-panel rounded-xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-md"
          @click="goNext"
        >
          <span class="text-[11px] reader-muted">下一章</span>
          <p class="mt-1 line-clamp-1 text-sm">{{ data.next.title }} →</p>
        </button>
      </nav>

      <div class="mt-8 text-center">
        <button type="button" class="text-xs reader-muted transition hover:text-[var(--r-text)]" @click="scrollToTop">
          回到顶部 ↑
        </button>
      </div>
    </main>

    <div v-else class="py-28 text-center text-sm reader-muted">
      正在加载章节…
    </div>

    <!-- 目录抽屉 -->
    <Transition
      enter-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150"
      leave-to-class="opacity-0"
    >
      <div v-if="tocOpen" class="fixed inset-0 z-40 flex">
        <div class="absolute inset-0 bg-black/35" @click="tocOpen = false" />
        <aside class="reader-panel relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r shadow-2xl">
          <div class="flex items-center justify-between border-b px-4 py-3.5" style="border-color: var(--r-border)">
            <h2 class="font-serif-cn text-base font-semibold">目录</h2>
            <button
              type="button"
              class="rounded-md px-2 py-1 text-xs reader-muted transition hover:bg-[var(--r-bg)] hover:text-[var(--r-text)]"
              @click="tocOpen = false"
            >
              关闭
            </button>
          </div>
          <nav ref="tocListRef" class="flex-1 overflow-y-auto px-2 py-3">
            <button
              v-for="item in data?.toc || []"
              :key="item.idx"
              type="button"
              :data-active="item.idx === chapterIndex"
              class="block w-full truncate rounded-md py-2 pr-2 text-left text-[13px] transition"
              :class="item.idx === chapterIndex ? 'bg-[var(--r-bg)] font-medium text-[var(--r-accent)]' : 'reader-muted hover:text-[var(--r-text)]'"
              :style="{ paddingLeft: `${10 + Math.min(item.level, 2) * 14}px` }"
              @click="goTo(item.idx)"
            >
              <span class="mr-1.5 inline-block w-7 text-right font-mono text-[10px] opacity-60">{{ item.idx }}</span>{{ item.title }}
            </button>
          </nav>
        </aside>
      </div>
    </Transition>

    <!-- 设置面板 -->
    <div v-if="settingsOpen" class="fixed inset-0 z-40" @click.self="settingsOpen = false">
      <div class="reader-panel absolute right-3 top-16 w-[300px] max-w-[calc(100vw-24px)] rounded-2xl border p-5 shadow-2xl sm:right-6">
        <div class="flex items-center justify-between">
          <h2 class="font-serif-cn text-base font-semibold">阅读设置</h2>
          <button
            type="button"
            class="rounded-md px-2 py-1 text-xs reader-muted transition hover:bg-[var(--r-bg)] hover:text-[var(--r-text)]"
            @click="settingsOpen = false"
          >
            关闭
          </button>
        </div>

        <div class="mt-5 space-y-5">
          <div>
            <p class="mb-2 text-xs reader-muted">主题</p>
            <div class="grid grid-cols-4 gap-2">
              <button
                v-for="opt in READER_THEME_OPTIONS"
                :key="opt.value"
                type="button"
                class="flex flex-col items-center gap-1.5 rounded-lg border py-2 text-[11px] transition"
                :class="settings.theme === opt.value ? 'border-[var(--r-accent)] font-medium text-[var(--r-accent)]' : 'reader-muted'"
                style="border-color: var(--r-border)"
                @click="settings.theme = opt.value"
              >
                <span
                  class="flex h-7 w-7 items-center justify-center rounded-full border"
                  :style="{ background: opt.swatch, borderColor: 'var(--r-border)' }"
                >
                  <span class="h-2.5 w-2.5 rounded-full" :style="{ background: opt.dot }" />
                </span>
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between">
            <p class="text-xs reader-muted">字号</p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition hover:bg-[var(--r-bg)]"
                style="border-color: var(--r-border)"
                :disabled="settings.fontSize <= 15"
                @click="settings.fontSize = Math.max(15, settings.fontSize - 1)"
              >
                A-
              </button>
              <span class="w-10 text-center text-sm tabular-nums">{{ settings.fontSize }}</span>
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition hover:bg-[var(--r-bg)]"
                style="border-color: var(--r-border)"
                :disabled="settings.fontSize >= 28"
                @click="settings.fontSize = Math.min(28, settings.fontSize + 1)"
              >
                A+
              </button>
            </div>
          </div>

          <div>
            <div class="mb-2 flex items-center justify-between">
              <p class="text-xs reader-muted">行距</p>
              <span class="text-xs tabular-nums reader-muted">{{ settings.lineHeight.toFixed(2) }}</span>
            </div>
            <input
              v-model.number="settings.lineHeight"
              type="range"
              min="1.5"
              max="2.4"
              step="0.05"
              class="w-full accent-[var(--r-accent)]"
              aria-label="行距"
            >
          </div>

          <div>
            <p class="mb-2 text-xs reader-muted">字体</p>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="font in FONT_OPTIONS"
                :key="font.value"
                type="button"
                class="rounded-lg border py-2 text-xs transition"
                :class="settings.font === font.value ? 'border-[var(--r-accent)] font-medium text-[var(--r-accent)]' : 'reader-muted'"
                style="border-color: var(--r-border)"
                @click="settings.font = font.value"
              >
                {{ font.label }}
              </button>
            </div>
          </div>

          <div>
            <p class="mb-2 text-xs reader-muted">版心宽度</p>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="width in WIDTH_OPTIONS"
                :key="width.value"
                type="button"
                class="rounded-lg border py-2 text-xs transition"
                :class="settings.width === width.value ? 'border-[var(--r-accent)] font-medium text-[var(--r-accent)]' : 'reader-muted'"
                style="border-color: var(--r-border)"
                @click="settings.width = width.value"
              >
                {{ width.label }}
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between border-t pt-4" style="border-color: var(--r-border)">
            <button type="button" class="text-xs reader-muted transition hover:text-[var(--r-text)]" @click="resetSettings">
              恢复默认设置
            </button>
            <span class="text-[11px] reader-muted">← / → 翻章</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
