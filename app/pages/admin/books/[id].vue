<script setup lang="ts">
import type { BookDetail } from '#shared/types/library'

definePageMeta({ layout: 'admin' })

const route = useRoute()
const id = String(route.params.id)

interface AdminBookDetail extends BookDetail {
  sourcePath: string
}

const { data: book, error, refresh } = await useFetch<AdminBookDetail>(() => `/api/admin/books/${id}`)
if (error.value?.statusCode === 401) {
  await navigateTo('/admin/login')
}

useHead(() => ({ title: `${book.value?.title || '书籍编辑'} · 管理后台` }))

const form = reactive({
  title: book.value?.title || '',
  author: book.value?.author || '',
  category: book.value?.category || '',
  subcategory: book.value?.subcategory || '',
  region: book.value?.region || '',
  description: book.value?.description || '',
  published: book.value?.published ?? true,
  sortOrder: book.value?.sortOrder ?? 0,
})

function applyBook(next: AdminBookDetail) {
  form.title = next.title
  form.author = next.author
  form.category = next.category
  form.subcategory = next.subcategory
  form.region = next.region
  form.description = next.description
  form.published = next.published
  form.sortOrder = next.sortOrder
}

const saving = ref(false)
const message = ref('')
const errorMsg = ref('')
const busyAction = ref<'' | 'reimport' | 'delete'>('')

async function save() {
  if (!form.title.trim()) {
    errorMsg.value = '书名不能为空'
    message.value = ''
    return
  }
  saving.value = true
  errorMsg.value = ''
  message.value = ''
  try {
    await $fetch(`/api/admin/books/${id}`, {
      method: 'PATCH',
      body: {
        title: form.title,
        author: form.author,
        category: form.category,
        subcategory: form.subcategory,
        region: form.region,
        description: form.description,
        published: form.published,
        sortOrder: Number(form.sortOrder) || 0,
      },
    })
    await refresh()
    message.value = '已保存修改'
  } catch (err: any) {
    errorMsg.value = err?.data?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function reimport() {
  if (!window.confirm('重新解析将按源 EPUB 重新生成章节与封面，并覆盖当前书名、作者、简介等元数据，确定继续？')) return
  busyAction.value = 'reimport'
  errorMsg.value = ''
  message.value = ''
  try {
    const res = await $fetch<{ book: AdminBookDetail }>(`/api/admin/books/${id}/reimport`, { method: 'POST' })
    applyBook(res.book)
    await refresh()
    message.value = '已按源文件重新解析'
  } catch (err: any) {
    errorMsg.value = err?.data?.message || '重新解析失败'
  } finally {
    busyAction.value = ''
  }
}

async function removeBook() {
  if (!window.confirm(`确定永久删除《${book.value?.title || form.title}》吗？章节与图片会一并删除且无法恢复。`)) return
  busyAction.value = 'delete'
  errorMsg.value = ''
  try {
    await $fetch(`/api/admin/books/${id}`, { method: 'DELETE' })
    await navigateTo('/admin')
  } catch (err: any) {
    errorMsg.value = err?.data?.message || '删除失败'
    busyAction.value = ''
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <NuxtLink to="/admin" class="text-xs text-ink-soft transition hover:text-brand">← 返回书目管理</NuxtLink>
        <h1 class="mt-2 font-serif-cn text-2xl font-semibold text-ink">
          {{ book?.title || '书籍编辑' }}
        </h1>
      </div>
      <NuxtLink
        v-if="book?.published"
        :to="`/books/${book?.slug}`"
        target="_blank"
        class="btn-ghost"
      >
        查看前台页面 ↗
      </NuxtLink>
    </div>

    <div v-if="!book" class="mt-10 rounded-xl border border-dashed border-line py-16 text-center text-sm text-ink-soft">
      {{ error ? '书籍不存在或已被删除。' : '加载中…' }}
      <div class="mt-5">
        <NuxtLink to="/admin" class="btn-ghost">返回列表</NuxtLink>
      </div>
    </div>

    <div v-else class="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside class="space-y-4">
        <div class="rounded-xl border border-line bg-white/55 p-4">
          <div class="mx-auto aspect-2/3 w-40 overflow-hidden rounded-lg border border-line bg-paper-deep shadow-sm">
            <img v-if="book.cover" :src="book.cover" :alt="book.title" class="h-full w-full object-cover">
            <div v-else class="flex h-full items-center justify-center p-4 text-center text-sm text-ink-soft">暂无封面</div>
          </div>
          <dl class="mt-4 space-y-2 text-xs">
            <div class="flex justify-between gap-2">
              <dt class="text-ink-soft">URL 标识</dt>
              <dd class="truncate font-mono text-ink">{{ book.slug }}</dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-ink-soft">章节 / 字数</dt>
              <dd class="text-ink">{{ book.chapterCount }} 章 · {{ formatWordCount(book.wordCount) }}</dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-ink-soft">源文件</dt>
              <dd class="min-w-0 break-all text-right text-ink">{{ book.sourcePath || '—' }}</dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-ink-soft">最近更新</dt>
              <dd class="text-ink">{{ formatDate(book.updatedAt) }}</dd>
            </div>
          </dl>
        </div>

        <details class="rounded-xl border border-line bg-white/55 p-4">
          <summary class="text-sm font-medium text-ink">章节目录（{{ book.toc.length }}）</summary>
          <ol class="mt-3 max-h-80 space-y-1 overflow-y-auto text-xs text-ink-soft">
            <li
              v-for="item in book.toc"
              :key="item.idx"
              class="truncate"
              :style="{ paddingLeft: `${Math.min(item.level, 2) * 12}px` }"
            >
              <span class="mr-1.5 font-mono text-[10px] opacity-60">{{ item.idx }}</span>{{ item.title }}
            </li>
          </ol>
        </details>
      </aside>

      <form class="rounded-xl border border-line bg-white/55 p-5 sm:p-6" @submit.prevent="save">
        <h2 class="font-serif-cn text-base font-semibold text-ink">书籍信息</h2>

        <div class="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label for="book-title" class="mb-1.5 block text-xs text-ink-soft">书名</label>
            <input id="book-title" v-model="form.title" type="text" class="input" required>
          </div>
          <div>
            <label for="book-author" class="mb-1.5 block text-xs text-ink-soft">作者</label>
            <input id="book-author" v-model="form.author" type="text" class="input">
          </div>
          <div>
            <label for="book-category" class="mb-1.5 block text-xs text-ink-soft">一级分类</label>
            <input id="book-category" v-model="form.category" type="text" class="input" placeholder="如：小说、诗歌、戏剧">
          </div>
          <div>
            <label for="book-subcategory" class="mb-1.5 block text-xs text-ink-soft">二级分类</label>
            <input id="book-subcategory" v-model="form.subcategory" type="text" class="input" placeholder="如：中国古典小说、外国小说">
          </div>
          <div>
            <label for="book-region" class="mb-1.5 block text-xs text-ink-soft">国别 / 分组</label>
            <input id="book-region" v-model="form.region" type="text" class="input" placeholder="如：英国、法国">
          </div>
          <div>
            <label for="book-sort" class="mb-1.5 block text-xs text-ink-soft">排序值（越小越靠前）</label>
            <input id="book-sort" v-model.number="form.sortOrder" type="number" class="input">
          </div>
        </div>

        <div class="mt-4">
          <label for="book-desc" class="mb-1.5 block text-xs text-ink-soft">简介</label>
          <textarea id="book-desc" v-model="form.description" rows="4" class="input resize-y leading-7" placeholder="介绍这本书的内容与看点…" />
        </div>

        <label class="mt-4 flex items-center gap-2 text-sm text-ink">
          <input v-model="form.published" type="checkbox" class="h-4 w-4 accent-[#8c5b30]">
          在前台站点发布（取消勾选则隐藏此书）
        </label>

        <p v-if="message" class="mt-4 text-xs text-emerald-700">{{ message }}</p>
        <p v-if="errorMsg" class="mt-4 text-xs text-red-600">{{ errorMsg }}</p>

        <div class="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <button type="submit" class="btn-primary" :disabled="saving">
            {{ saving ? '保存中…' : '保存修改' }}
          </button>
          <button type="button" class="btn-ghost" :disabled="busyAction !== ''" @click="reimport">
            {{ busyAction === 'reimport' ? '解析中…' : '按源文件重新解析' }}
          </button>
          <button
            type="button"
            class="ml-auto rounded-lg px-3 py-2 text-xs text-red-600 transition hover:bg-red-50 disabled:opacity-50"
            :disabled="busyAction !== ''"
            @click="removeBook"
          >
            {{ busyAction === 'delete' ? '删除中…' : '删除这本书' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
