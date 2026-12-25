<script setup lang="ts">
import type { AdminBookListDetail, AdminBookListsResponse, AdminBookListSummary } from '#shared/types/library'

definePageMeta({ layout: 'admin' })
useHead({ title: '书单管理 · 管理后台' })

interface AdminBook {
  id: number
  slug: string
  title: string
  author: string
  cover: string
  published: boolean
}

interface PickedBook {
  bookId: number
  title: string
  author: string
  cover: string
  note: string
}

const { data, error, refresh } = await useFetch<AdminBookListsResponse>('/api/admin/lists')
if (error.value?.statusCode === 401) {
  await navigateTo('/admin/login')
}
const { data: booksData } = await useFetch<{ books: AdminBook[] }>('/api/admin/books')

const lists = computed(() => data.value?.lists || [])
const allBooks = computed(() => booksData.value?.books || [])

const actionMessage = ref('')
const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const loadingDetail = ref(false)
const saving = ref(false)
const formError = ref('')
const bookQuery = ref('')

const form = reactive({
  title: '',
  slug: '',
  description: '',
  curator: '',
  sortOrder: 0,
  published: true,
})
const pickedBooks = ref<PickedBook[]>([])

const availableBooks = computed(() => {
  const q = bookQuery.value.trim().toLowerCase()
  return allBooks.value
    .filter(book => !pickedBooks.value.some(item => item.bookId === book.id))
    .filter(book => !q || [book.title, book.author, book.slug].some(value => (value || '').toLowerCase().includes(q)))
})

function resetForm() {
  form.title = ''
  form.slug = ''
  form.description = ''
  form.curator = '名著库编辑部'
  form.sortOrder = lists.value.length + 1
  form.published = true
  pickedBooks.value = []
  bookQuery.value = ''
  formError.value = ''
}

function applyDetail(detail: AdminBookListDetail) {
  form.title = detail.title
  form.slug = detail.slug
  form.description = detail.description
  form.curator = detail.curator
  form.sortOrder = detail.sortOrder
  form.published = detail.published
  pickedBooks.value = detail.items.map(item => ({
    bookId: item.book.id,
    title: item.book.title,
    author: item.book.author,
    cover: item.book.cover,
    note: item.note,
  }))
}

function openCreate() {
  editingId.value = null
  resetForm()
  modalOpen.value = true
}

async function openEdit(item: AdminBookListSummary) {
  editingId.value = item.id
  resetForm()
  modalOpen.value = true
  loadingDetail.value = true
  form.title = item.title
  form.slug = item.slug
  form.description = item.description
  form.curator = item.curator
  form.sortOrder = item.sortOrder
  form.published = item.published
  try {
    const detail = await $fetch<AdminBookListDetail>(`/api/admin/lists/${item.id}`)
    applyDetail(detail)
  } catch (err: any) {
    formError.value = err?.data?.message || '加载书单详情失败'
  } finally {
    loadingDetail.value = false
  }
}

function closeModal() {
  if (saving.value || loadingDetail.value) return
  modalOpen.value = false
}

function addBook(book: AdminBook) {
  if (pickedBooks.value.some(item => item.bookId === book.id)) return
  pickedBooks.value.push({
    bookId: book.id,
    title: book.title,
    author: book.author || '',
    cover: book.cover || '',
    note: '',
  })
  bookQuery.value = ''
}

function removeBook(index: number) {
  pickedBooks.value.splice(index, 1)
}

function moveBook(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= pickedBooks.value.length) return
  const next = [...pickedBooks.value]
  const current = next[index]!
  next[index] = next[target]!
  next[target] = current
  pickedBooks.value = next
}

async function saveList() {
  if (!form.title.trim()) {
    formError.value = '书单标题不能为空'
    return
  }
  saving.value = true
  formError.value = ''
  const payload = {
    title: form.title,
    slug: form.slug,
    description: form.description,
    curator: form.curator,
    sortOrder: Number(form.sortOrder) || 0,
    published: form.published,
    items: pickedBooks.value.map(item => ({ bookId: item.bookId, note: item.note })),
  }
  try {
    if (editingId.value) {
      await $fetch(`/api/admin/lists/${editingId.value}`, { method: 'PATCH', body: payload })
    } else {
      await $fetch('/api/admin/lists', { method: 'POST', body: payload })
    }
    await refresh()
    modalOpen.value = false
    actionMessage.value = '书单已保存'
  } catch (err: any) {
    formError.value = err?.data?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function togglePublished(item: AdminBookListSummary) {
  actionMessage.value = ''
  try {
    await $fetch(`/api/admin/lists/${item.id}`, { method: 'PATCH', body: { published: !item.published } })
    await refresh()
  } catch (err: any) {
    actionMessage.value = err?.data?.message || '操作失败'
  }
}

async function removeList(item: AdminBookListSummary) {
  if (!window.confirm(`确定删除书单「${item.title}」吗？书单会被删除，但不会影响书籍本身。`)) return
  actionMessage.value = ''
  try {
    await $fetch(`/api/admin/lists/${item.id}`, { method: 'DELETE' })
    await refresh()
    actionMessage.value = '书单已删除'
  } catch (err: any) {
    actionMessage.value = err?.data?.message || '删除失败'
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-serif-cn text-2xl font-semibold text-ink">书单管理</h1>
        <p class="mt-1 text-xs text-ink-soft">整理主题书单，选择收录书籍、填写推荐语并调整顺序。</p>
      </div>
      <div class="flex items-center gap-3">
        <NuxtLink to="/admin" class="text-xs text-ink-soft transition hover:text-brand">← 返回书目管理</NuxtLink>
        <button type="button" class="btn-primary h-9 px-4 text-xs" @click="openCreate">新建书单</button>
      </div>
    </div>

    <p v-if="actionMessage" class="mt-4 text-xs text-brand">{{ actionMessage }}</p>

    <div class="mt-5 overflow-x-auto rounded-xl border border-line bg-white/55">
      <table class="w-full min-w-[820px] text-left text-sm">
        <thead class="border-b border-line bg-paper-deep/50 text-xs text-ink-soft">
          <tr>
            <th class="px-4 py-3 font-medium">书单</th>
            <th class="px-4 py-3 font-medium">收录</th>
            <th class="px-4 py-3 font-medium">排序值</th>
            <th class="px-4 py-3 font-medium">状态</th>
            <th class="px-4 py-3 font-medium">最近更新</th>
            <th class="px-4 py-3 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line/70">
          <tr v-for="item in lists" :key="item.id" class="align-middle">
            <td class="px-4 py-3">
              <div class="flex items-center gap-3">
                <div class="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-paper-deep">
                  <img v-if="item.previewBooks[0]?.cover" :src="item.previewBooks[0].cover" :alt="item.title" class="h-full w-full object-cover">
                  <span v-else class="font-serif-cn text-xs text-ink-soft">书</span>
                </div>
                <div class="min-w-0">
                  <p class="font-medium text-ink">{{ item.title }}</p>
                  <p class="mt-0.5 line-clamp-1 text-xs text-ink-soft">{{ item.description || '暂无简介' }}</p>
                  <p class="mt-0.5 font-mono text-[11px] text-ink-soft/80">{{ item.slug }}</p>
                </div>
              </div>
            </td>
            <td class="px-4 py-3 text-xs text-ink-soft">{{ item.bookCount }} 部</td>
            <td class="px-4 py-3 text-xs text-ink-soft">{{ item.sortOrder }}</td>
            <td class="px-4 py-3">
              <button
                type="button"
                class="rounded-full px-2.5 py-1 text-xs transition"
                :class="item.published ? 'bg-brand/10 text-brand hover:bg-brand/15' : 'bg-paper-deep text-ink-soft hover:bg-line/70'"
                @click="togglePublished(item)"
              >
                {{ item.published ? '已发布' : '已隐藏' }}
              </button>
            </td>
            <td class="px-4 py-3 text-xs text-ink-soft">{{ formatDate(item.updatedAt) }}</td>
            <td class="px-4 py-3">
              <div class="flex items-center justify-end gap-3 text-xs">
                <button type="button" class="text-brand transition hover:underline" @click="openEdit(item)">编辑</button>
                <NuxtLink
                  v-if="item.published"
                  :to="`/lists/${item.slug}`"
                  target="_blank"
                  class="text-ink-soft transition hover:text-brand"
                >查看 ↗</NuxtLink>
                <button type="button" class="text-red-600 transition hover:underline" @click="removeList(item)">删除</button>
              </div>
            </td>
          </tr>
          <tr v-if="!lists.length">
            <td colspan="6" class="px-4 py-12 text-center text-sm text-ink-soft">
              还没有书单，点击右上角「新建书单」开始整理。
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modalOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeModal" />
      <div class="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl">
        <div class="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 class="font-serif-cn text-base font-semibold text-ink">{{ editingId ? '编辑书单' : '新建书单' }}</h2>
          <button type="button" class="rounded-md px-2 py-1 text-xs text-ink-soft transition hover:text-brand" @click="closeModal">关闭</button>
        </div>

        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <p v-if="loadingDetail" class="text-xs text-ink-soft">正在加载书单详情…</p>

          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label for="list-title" class="mb-1.5 block text-xs text-ink-soft">标题</label>
              <input id="list-title" v-model="form.title" type="text" class="input" placeholder="如：英国文学经典">
            </div>
            <div>
              <label for="list-slug" class="mb-1.5 block text-xs text-ink-soft">URL 标识（slug）</label>
              <input id="list-slug" v-model="form.slug" type="text" class="input font-mono text-xs" placeholder="留空则按标题生成">
            </div>
            <div>
              <label for="list-curator" class="mb-1.5 block text-xs text-ink-soft">维护者</label>
              <input id="list-curator" v-model="form.curator" type="text" class="input" placeholder="如：名著库编辑部">
            </div>
            <div>
              <label for="list-sort" class="mb-1.5 block text-xs text-ink-soft">排序值（越小越靠前）</label>
              <input id="list-sort" v-model.number="form.sortOrder" type="number" class="input">
            </div>
          </div>

          <div>
            <label for="list-desc" class="mb-1.5 block text-xs text-ink-soft">简介</label>
            <textarea id="list-desc" v-model="form.description" rows="3" class="input resize-y leading-7" placeholder="一句话介绍这个书单的主题与看点…" />
          </div>

          <label class="flex items-center gap-2 text-sm text-ink">
            <input v-model="form.published" type="checkbox" class="h-4 w-4 accent-[#8c5b30]">
            在前台发布这个书单
          </label>

          <section class="rounded-lg border border-line bg-white/40 p-4">
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-medium text-ink">收录书籍（{{ pickedBooks.length }}）</h3>
              <span class="text-[11px] text-ink-soft">按顺序展示，可填写每本书的推荐语</span>
            </div>

            <div v-if="pickedBooks.length" class="mt-3 space-y-2">
              <div
                v-for="(item, index) in pickedBooks"
                :key="item.bookId"
                class="flex flex-wrap items-start gap-3 rounded-lg border border-line bg-paper/70 p-3"
              >
                <div class="flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-paper-deep">
                  <img v-if="item.cover" :src="item.cover" :alt="item.title" class="h-full w-full object-cover">
                  <span v-else class="font-serif-cn text-[10px] text-ink-soft">{{ item.title.slice(0, 2) }}</span>
                </div>
                <div class="min-w-0 flex-1 basis-40">
                  <p class="line-clamp-1 text-xs font-medium text-ink">
                    <span class="mr-1.5 font-mono text-[10px] text-ink-soft">{{ String(index + 1).padStart(2, '0') }}</span>{{ item.title }}
                    <span class="ml-1 font-normal text-ink-soft">{{ item.author }}</span>
                  </p>
                  <input
                    v-model="item.note"
                    type="text"
                    class="input mt-2 h-8 py-0 text-xs"
                    placeholder="推荐语（可选）：这本书为什么值得在这个书单里读？"
                  >
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    class="flex h-7 w-7 items-center justify-center rounded border border-line text-xs text-ink-soft transition hover:border-brand/40 hover:text-brand disabled:opacity-30"
                    :disabled="index === 0"
                    title="上移"
                    aria-label="上移"
                    @click="moveBook(index, -1)"
                  >↑</button>
                  <button
                    type="button"
                    class="flex h-7 w-7 items-center justify-center rounded border border-line text-xs text-ink-soft transition hover:border-brand/40 hover:text-brand disabled:opacity-30"
                    :disabled="index === pickedBooks.length - 1"
                    title="下移"
                    aria-label="下移"
                    @click="moveBook(index, 1)"
                  >↓</button>
                  <button
                    type="button"
                    class="flex h-7 items-center justify-center rounded border border-line px-2 text-[11px] text-ink-soft transition hover:border-red-200 hover:text-red-600"
                    @click="removeBook(index)"
                  >移除</button>
                </div>
              </div>
            </div>
            <p v-else class="mt-3 text-xs text-ink-soft">还没有收录书籍，可在下方搜索添加。</p>

            <div class="mt-4 border-t border-line pt-3">
              <label for="list-book-search" class="mb-1.5 block text-xs text-ink-soft">添加书籍</label>
              <input
                id="list-book-search"
                v-model="bookQuery"
                type="search"
                class="input h-9 text-xs"
                placeholder="搜索书名、作者或 slug…"
              >
              <div v-if="availableBooks.length" class="mt-2 max-h-40 space-y-1 overflow-y-auto">
                <button
                  v-for="book in availableBooks"
                  :key="book.id"
                  type="button"
                  class="flex w-full items-center justify-between gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-xs transition hover:border-line hover:bg-white/70"
                  @click="addBook(book)"
                >
                  <span class="min-w-0 truncate text-ink">
                    {{ book.title }}<span class="ml-2 text-ink-soft">{{ book.author || '佚名' }}</span>
                  </span>
                  <span class="shrink-0 text-brand">+ 添加</span>
                </button>
              </div>
              <p v-else class="mt-2 text-xs text-ink-soft">
                {{ allBooks.length ? '没有可添加的书籍。' : '书库里还没有书籍。' }}
              </p>
            </div>
          </section>

          <p v-if="formError" class="text-xs text-red-600">{{ formError }}</p>
        </div>

        <div class="flex flex-col-reverse gap-2 border-t border-line px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
          <button type="button" class="btn-ghost h-9 px-4 text-xs" :disabled="saving" @click="closeModal">取消</button>
          <button type="button" class="btn-primary h-9 px-5 text-xs" :disabled="saving || loadingDetail" @click="saveList">
            {{ saving ? '保存中…' : '保存书单' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
