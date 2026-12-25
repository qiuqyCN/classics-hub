<script setup lang="ts">
import type { BookSummary } from '#shared/types/library'

definePageMeta({ layout: 'admin' })
useHead({ title: '书目管理 · 管理后台' })

interface AdminBook extends BookSummary {
  sourcePath: string
  fileSize: number
}

interface AdminBooksResponse {
  books: AdminBook[]
  stats: { books: number, published: number, words: number, chapters: number }
}

interface ScanResultItem {
  file: string
  status: 'imported' | 'updated' | 'skipped' | 'error'
  title?: string
  slug?: string
  chapters?: number
  error?: string
}

interface ScanResult {
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
  results: ScanResultItem[]
}

const { data, error, refresh } = await useFetch<AdminBooksResponse>('/api/admin/books')
if (error.value?.statusCode === 401) {
  await navigateTo('/admin/login')
}

const books = computed(() => data.value?.books || [])
const stats = computed(() => data.value?.stats || { books: 0, published: 0, words: 0, chapters: 0 })

const scanning = ref(false)
const scanResult = ref<ScanResult | null>(null)
const scanError = ref('')

async function runScan(force: boolean) {
  if (force && !window.confirm('将强制重新解析书库目录中的全部 EPUB，手动修改过的元数据会被文件与 overrides 覆盖，确定继续？')) return
  scanning.value = true
  scanError.value = ''
  scanResult.value = null
  try {
    scanResult.value = await $fetch<ScanResult>('/api/admin/scan', { method: 'POST', body: { force } })
    await refresh()
  } catch (err: any) {
    scanError.value = err?.data?.message || '扫描失败'
  } finally {
    scanning.value = false
  }
}

const uploadInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const uploadError = ref('')

async function uploadBook() {
  const file = uploadInput.value?.files?.[0]
  if (!file) {
    uploadError.value = '请先选择一个 EPUB 文件'
    return
  }
  uploading.value = true
  uploadError.value = ''
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await $fetch<{ book: { id: number, title: string } }>('/api/admin/upload', { method: 'POST', body: formData })
    if (uploadInput.value) uploadInput.value.value = ''
    await refresh()
    await navigateTo(`/admin/books/${res.book.id}`)
  } catch (err: any) {
    uploadError.value = err?.data?.message || '上传导入失败'
  } finally {
    uploading.value = false
  }
}

const actionMessage = ref('')
async function togglePublished(book: AdminBook) {
  actionMessage.value = ''
  try {
    await $fetch(`/api/admin/books/${book.id}`, { method: 'PATCH', body: { published: !book.published } })
    await refresh()
  } catch (err: any) {
    actionMessage.value = err?.data?.message || '操作失败'
  }
}

function statusLabel(status: ScanResultItem['status']) {
  if (status === 'imported') return '新增'
  if (status === 'updated') return '更新'
  if (status === 'skipped') return '跳过'
  return '失败'
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-serif-cn text-2xl font-semibold text-ink">书目管理</h1>
        <p class="mt-1 text-xs text-ink-soft">从书库目录扫描导入 EPUB，或上传单本电子书，并管理元数据与发布状态。</p>
      </div>
    </div>

    <div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-xl border border-line bg-white/55 p-4">
        <p class="text-xs text-ink-soft">藏书总数</p>
        <p class="mt-1.5 font-serif-cn text-2xl font-semibold text-ink">{{ stats.books }}</p>
      </div>
      <div class="rounded-xl border border-line bg-white/55 p-4">
        <p class="text-xs text-ink-soft">已发布</p>
        <p class="mt-1.5 font-serif-cn text-2xl font-semibold text-ink">{{ stats.published }}</p>
      </div>
      <div class="rounded-xl border border-line bg-white/55 p-4">
        <p class="text-xs text-ink-soft">章节总数</p>
        <p class="mt-1.5 font-serif-cn text-2xl font-semibold text-ink">{{ stats.chapters }}</p>
      </div>
      <div class="rounded-xl border border-line bg-white/55 p-4">
        <p class="text-xs text-ink-soft">总字数</p>
        <p class="mt-1.5 font-serif-cn text-2xl font-semibold text-ink">{{ formatWordCount(stats.words) }}</p>
      </div>
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-2">
      <section class="rounded-xl border border-line bg-white/55 p-5">
        <h2 class="font-serif-cn text-base font-semibold text-ink">扫描书库目录</h2>
        <p class="mt-1.5 text-xs leading-6 text-ink-soft">
          扫描默认书库目录（可通过环境变量 BOOKS_DIR 修改），自动识别新增的 EPUB 并导入；已存在的书籍默认跳过。
        </p>
        <div class="mt-4 flex flex-wrap gap-2.5">
          <button type="button" class="btn-primary" :disabled="scanning" @click="runScan(false)">
            {{ scanning ? '扫描解析中…' : '扫描新增书籍' }}
          </button>
          <button type="button" class="btn-ghost" :disabled="scanning" @click="runScan(true)">
            强制重新解析全部
          </button>
        </div>
        <p v-if="scanError" class="mt-3 text-xs text-red-600">{{ scanError }}</p>
        <div v-if="scanResult" class="mt-4 rounded-lg border border-line bg-paper/60 p-3 text-xs">
          <p class="text-ink">
            共扫描 {{ scanResult.total }} 本：新增 {{ scanResult.imported }}，更新 {{ scanResult.updated }}，跳过 {{ scanResult.skipped }}，失败 {{ scanResult.failed }}
          </p>
          <ul v-if="scanResult.results.length" class="mt-2 max-h-48 space-y-1 overflow-y-auto text-ink-soft">
            <li v-for="item in scanResult.results" :key="item.file" class="flex items-start gap-2">
              <span
                class="mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px]"
                :class="item.status === 'error' ? 'bg-red-50 text-red-600' : item.status === 'skipped' ? 'bg-paper-deep text-ink-soft' : 'bg-brand/10 text-brand'"
              >{{ statusLabel(item.status) }}</span>
              <span class="min-w-0 break-all">
                {{ item.file }}<template v-if="item.title"> → {{ item.title }}</template><template v-if="item.chapters">（{{ item.chapters }} 章）</template><template v-if="item.error">：{{ item.error }}</template>
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section class="rounded-xl border border-line bg-white/55 p-5">
        <h2 class="font-serif-cn text-base font-semibold text-ink">上传 EPUB</h2>
        <p class="mt-1.5 text-xs leading-6 text-ink-soft">
          直接上传一本新的 EPUB 文件，导入后可进入编辑页补充分类、作者与简介。
        </p>
        <div class="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            ref="uploadInput"
            type="file"
            accept=".epub,application/epub+zip"
            class="block w-full flex-1 text-xs text-ink-soft file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-paper-deep file:px-3.5 file:py-2 file:text-xs file:text-ink hover:file:bg-line/70"
          >
          <button type="button" class="btn-primary shrink-0" :disabled="uploading" @click="uploadBook">
            {{ uploading ? '上传解析中…' : '上传并导入' }}
          </button>
        </div>
        <p v-if="uploadError" class="mt-3 text-xs text-red-600">{{ uploadError }}</p>
      </section>
    </div>

    <p v-if="actionMessage" class="mt-4 text-xs text-red-600">{{ actionMessage }}</p>

    <section class="mt-8">
      <div class="mb-3 flex items-end justify-between">
        <h2 class="font-serif-cn text-lg font-semibold text-ink">全部书籍</h2>
        <span class="text-xs text-ink-soft">{{ books.length }} 部</span>
      </div>

      <div class="overflow-x-auto rounded-xl border border-line bg-white/55">
        <table class="w-full min-w-[820px] text-left text-sm">
          <thead class="border-b border-line bg-paper-deep/50 text-xs text-ink-soft">
            <tr>
              <th class="px-4 py-3 font-medium">书籍</th>
              <th class="px-4 py-3 font-medium">分类</th>
              <th class="px-4 py-3 font-medium">章节</th>
              <th class="px-4 py-3 font-medium">字数</th>
              <th class="px-4 py-3 font-medium">状态</th>
              <th class="px-4 py-3 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line/70">
            <tr v-for="book in books" :key="book.id" class="align-middle">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div class="h-[60px] w-10 shrink-0 overflow-hidden rounded border border-line bg-paper-deep">
                    <img v-if="book.cover" :src="book.cover" :alt="book.title" class="h-full w-full object-cover">
                  </div>
                  <div class="min-w-0">
                    <NuxtLink :to="`/admin/books/${book.id}`" class="font-medium text-ink transition hover:text-brand">
                      {{ book.title }}
                    </NuxtLink>
                    <p class="mt-0.5 text-xs text-ink-soft">{{ book.author || '佚名' }} · <span class="font-mono">{{ book.slug }}</span></p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-xs text-ink-soft">
                <p>{{ book.category || '未分类' }}<template v-if="book.subcategory"> / {{ book.subcategory }}</template></p>
                <p v-if="book.theme || book.region" class="mt-0.5">{{ [book.theme, book.region].filter(Boolean).join(' · ') }}</p>
              </td>
              <td class="px-4 py-3 text-xs text-ink-soft">{{ book.chapterCount }} 章</td>
              <td class="px-4 py-3 text-xs text-ink-soft">{{ formatWordCount(book.wordCount) }}</td>
              <td class="px-4 py-3">
                <button
                  type="button"
                  class="rounded-full px-2.5 py-1 text-xs transition"
                  :class="book.published ? 'bg-brand/10 text-brand hover:bg-brand/15' : 'bg-paper-deep text-ink-soft hover:bg-line/70'"
                  @click="togglePublished(book)"
                >
                  {{ book.published ? '已发布' : '已隐藏' }}
                </button>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-3 text-xs">
                  <NuxtLink :to="`/admin/books/${book.id}`" class="text-brand transition hover:underline">编辑</NuxtLink>
                  <a
                    v-if="book.published"
                    :href="`/books/${book.slug}`"
                    target="_blank"
                    rel="noopener"
                    class="text-ink-soft transition hover:text-brand"
                  >查看 ↗</a>
                </div>
              </td>
            </tr>
            <tr v-if="!books.length">
              <td colspan="6" class="px-4 py-12 text-center text-sm text-ink-soft">
                还没有书籍。点击上方「扫描新增书籍」导入书库目录中的 EPUB。
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
