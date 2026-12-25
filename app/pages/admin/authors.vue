<script setup lang="ts">
import type { AuthorListResponse, AuthorSummary } from '#shared/types/library'

definePageMeta({ layout: 'admin' })
useHead({ title: '作者管理 · 管理后台' })

const { data, error, refresh } = await useFetch<AuthorListResponse>('/api/admin/authors', {
  query: { pageSize: 500 },
})
if (error.value?.statusCode === 401) {
  await navigateTo('/admin/login')
}

const allAuthors = computed(() => data.value?.items || [])
const keyword = ref('')
const filteredAuthors = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return allAuthors.value
  return allAuthors.value.filter(author => [author.name, author.slug, author.country, author.era, ...author.aliases]
    .some(value => value.toLowerCase().includes(q)))
})

const editing = ref<AuthorSummary | null>(null)
const editError = ref('')
const editMessage = ref('')
const saving = ref(false)
const uploadingAvatar = ref(false)
const merging = ref(false)
const avatarInput = ref<HTMLInputElement | null>(null)
const mergeSourceId = ref<number | ''>('')

const form = reactive({
  name: '',
  slug: '',
  country: '',
  era: '',
  bio: '',
  aliasesText: '',
})

const mergeCandidates = computed(() => {
  if (!editing.value) return []
  return allAuthors.value.filter(author => author.id !== editing.value!.id)
})

function openEdit(author: AuthorSummary) {
  editing.value = author
  form.name = author.name
  form.slug = author.slug
  form.country = author.country
  form.era = author.era
  form.bio = author.bio
  form.aliasesText = author.aliases.join('、')
  mergeSourceId.value = ''
  editError.value = ''
  editMessage.value = ''
}

function closeEdit() {
  if (saving.value || uploadingAvatar.value || merging.value) return
  editing.value = null
  editError.value = ''
  editMessage.value = ''
}

function parseAliasesInput() {
  return form.aliasesText.split(/[、,，\n]/).map(item => item.trim()).filter(Boolean)
}

async function saveProfile() {
  if (!editing.value) return
  if (!form.name.trim()) {
    editError.value = '作者姓名不能为空'
    editMessage.value = ''
    return
  }
  saving.value = true
  editError.value = ''
  editMessage.value = ''
  try {
    const updated = await $fetch<AuthorSummary>(`/api/admin/authors/${editing.value.id}`, {
      method: 'PATCH',
      body: {
        name: form.name,
        slug: form.slug,
        country: form.country,
        era: form.era,
        bio: form.bio,
        aliases: parseAliasesInput(),
      },
    })
    editing.value = updated
    await refresh()
    editMessage.value = '已保存作者资料'
  } catch (err: any) {
    editError.value = err?.data?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

function chooseAvatar() {
  avatarInput.value?.click()
}

async function onAvatarChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !editing.value) return
  uploadingAvatar.value = true
  editError.value = ''
  editMessage.value = ''
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await $fetch<{ avatar: string, author: AuthorSummary }>(`/api/admin/authors/${editing.value.id}/avatar`, {
      method: 'POST',
      body: formData,
    })
    editing.value = res.author
    await refresh()
    editMessage.value = '头像已更新'
  } catch (err: any) {
    editError.value = err?.data?.message || '头像上传失败'
  } finally {
    uploadingAvatar.value = false
    input.value = ''
  }
}

async function mergeSource() {
  if (!editing.value || !mergeSourceId.value) return
  const source = allAuthors.value.find(author => author.id === Number(mergeSourceId.value))
  if (!source) return
  if (!window.confirm(`确定把「${source.name}」合并到「${editing.value.name}」吗？其作品与别名会转到当前作者，源作者将被删除。`)) return
  merging.value = true
  editError.value = ''
  editMessage.value = ''
  try {
    const merged = await $fetch<AuthorSummary>(`/api/admin/authors/${editing.value.id}/merge`, {
      method: 'POST',
      body: { sourceId: source.id },
    })
    editing.value = merged
    mergeSourceId.value = ''
    await refresh()
    editMessage.value = `已将「${source.name}」合并到当前作者`
  } catch (err: any) {
    editError.value = err?.data?.message || '合并失败'
  } finally {
    merging.value = false
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-serif-cn text-2xl font-semibold text-ink">作者管理</h1>
        <p class="mt-1 text-xs text-ink-soft">维护作者姓名、国别、年代、简介、头像与别名，或合并重复作者。</p>
      </div>
      <NuxtLink to="/admin" class="text-xs text-ink-soft transition hover:text-brand">← 返回书目管理</NuxtLink>
    </div>

    <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="relative w-full sm:max-w-xs">
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索作者姓名、别名、国别…"
          class="input h-9 pl-8 text-xs"
        >
        <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft/70" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      </div>
      <span class="text-xs text-ink-soft">共 {{ allAuthors.length }} 位作者<template v-if="keyword.trim()">，筛选出 {{ filteredAuthors.length }} 位</template></span>
    </div>

    <div class="mt-4 overflow-x-auto rounded-xl border border-line bg-white/55">
      <table class="w-full min-w-[760px] text-left text-sm">
        <thead class="border-b border-line bg-paper-deep/50 text-xs text-ink-soft">
          <tr>
            <th class="px-4 py-3 font-medium">作者</th>
            <th class="px-4 py-3 font-medium">国别 / 年代</th>
            <th class="px-4 py-3 font-medium">作品</th>
            <th class="px-4 py-3 font-medium">URL 标识</th>
            <th class="px-4 py-3 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line/70">
          <tr v-for="author in filteredAuthors" :key="author.id" class="align-middle">
            <td class="px-4 py-3">
              <div class="flex items-center gap-3">
                <div class="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-line">
                  <img v-if="author.avatar" :src="author.avatar" :alt="author.name" class="h-full w-full object-cover">
                  <div v-else class="flex h-full w-full items-center justify-center font-serif-cn text-base" :class="authorBadgeClass(author.slug)">
                    {{ authorInitial(author.name) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <p class="font-medium text-ink">{{ author.name }}</p>
                  <p v-if="author.aliases.length" class="mt-0.5 line-clamp-1 text-xs text-ink-soft">别名：{{ author.aliases.join('、') }}</p>
                </div>
              </div>
            </td>
            <td class="px-4 py-3 text-xs text-ink-soft">
              {{ [author.country, author.era].filter(Boolean).join(' · ') || '—' }}
            </td>
            <td class="px-4 py-3 text-xs text-ink-soft">
              {{ author.bookCount }} 部
            </td>
            <td class="px-4 py-3 font-mono text-xs text-ink-soft">{{ author.slug }}</td>
            <td class="px-4 py-3">
              <div class="flex items-center justify-end gap-3 text-xs">
                <button type="button" class="text-brand transition hover:underline" @click="openEdit(author)">编辑</button>
                <NuxtLink
                  v-if="author.bookCount > 0"
                  :to="`/authors/${author.slug}`"
                  target="_blank"
                  class="text-ink-soft transition hover:text-brand"
                >
                  查看 ↗
                </NuxtLink>
              </div>
            </td>
          </tr>
          <tr v-if="!filteredAuthors.length">
            <td colspan="5" class="px-4 py-12 text-center text-sm text-ink-soft">
              {{ allAuthors.length ? '没有匹配的作者。' : '还没有作者，导入书籍后会自动创建。' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="editing" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeEdit" />
      <div class="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl">
        <div class="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 class="font-serif-cn text-base font-semibold text-ink">编辑作者</h2>
          <button type="button" class="rounded-md px-2 py-1 text-xs text-ink-soft transition hover:text-brand" @click="closeEdit">关闭</button>
        </div>

        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div class="flex items-center gap-4">
            <div class="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-line">
              <img v-if="editing.avatar" :src="editing.avatar" :alt="editing.name" class="h-full w-full object-cover">
              <div v-else class="flex h-full w-full items-center justify-center font-serif-cn text-3xl" :class="authorBadgeClass(editing.slug)">
                {{ authorInitial(form.name || editing.name) }}
              </div>
            </div>
            <div>
              <button type="button" class="btn-ghost h-9 px-4 text-xs" :disabled="uploadingAvatar" @click="chooseAvatar">
                {{ uploadingAvatar ? '上传中…' : '上传 / 更换头像' }}
              </button>
              <p class="mt-1.5 text-[11px] text-ink-soft">支持 JPG / PNG / WebP，自动裁剪为方形。</p>
              <input ref="avatarInput" type="file" accept="image/*" class="hidden" @change="onAvatarChange">
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label for="author-name" class="mb-1.5 block text-xs text-ink-soft">姓名</label>
              <input id="author-name" v-model="form.name" type="text" class="input">
            </div>
            <div>
              <label for="author-slug" class="mb-1.5 block text-xs text-ink-soft">URL 标识（slug）</label>
              <input id="author-slug" v-model="form.slug" type="text" class="input font-mono text-xs" placeholder="留空则按姓名生成">
            </div>
            <div>
              <label for="author-country" class="mb-1.5 block text-xs text-ink-soft">国别</label>
              <input id="author-country" v-model="form.country" type="text" class="input" placeholder="如：中国、英国、法国">
            </div>
            <div>
              <label for="author-era" class="mb-1.5 block text-xs text-ink-soft">年代</label>
              <input id="author-era" v-model="form.era" type="text" class="input" placeholder="如：清代、19世纪">
            </div>
          </div>

          <div>
            <label for="author-aliases" class="mb-1.5 block text-xs text-ink-soft">别名（顿号或逗号分隔，用于搜索）</label>
            <input id="author-aliases" v-model="form.aliasesText" type="text" class="input" placeholder="如：狄更斯、Charles Dickens">
          </div>

          <div>
            <label for="author-bio" class="mb-1.5 block text-xs text-ink-soft">简介</label>
            <textarea id="author-bio" v-model="form.bio" rows="4" class="input resize-y leading-7" placeholder="作者生平与创作简介…" />
          </div>

          <p v-if="editMessage" class="text-xs text-emerald-700">{{ editMessage }}</p>
          <p v-if="editError" class="text-xs text-red-600">{{ editError }}</p>

          <div class="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" class="btn-ghost h-9 px-4 text-xs" :disabled="saving" @click="closeEdit">取消</button>
            <button type="button" class="btn-primary h-9 px-5 text-xs" :disabled="saving" @click="saveProfile">
              {{ saving ? '保存中…' : '保存资料' }}
            </button>
          </div>

          <div v-if="mergeCandidates.length" class="rounded-lg border border-line bg-white/40 p-4">
            <h3 class="text-xs font-medium text-ink">合并重复作者</h3>
            <p class="mt-1 text-[11px] leading-5 text-ink-soft">
              把另一个作者合并到当前作者：作品、章节关联与别名会转移过来，源作者记录将被删除。
            </p>
            <div class="mt-3 flex flex-col gap-2 sm:flex-row">
              <select v-model="mergeSourceId" class="input h-9 flex-1 py-0 text-xs">
                <option value="">选择要合并进来的作者…</option>
                <option v-for="candidate in mergeCandidates" :key="candidate.id" :value="candidate.id">
                  {{ candidate.name }}（{{ candidate.bookCount }} 部）
                </option>
              </select>
              <button
                type="button"
                class="h-9 shrink-0 rounded-lg border border-line px-4 text-xs text-ink-soft transition hover:border-brand/40 hover:text-brand disabled:opacity-50"
                :disabled="!mergeSourceId || merging"
                @click="mergeSource"
              >
                {{ merging ? '合并中…' : '合并到当前作者' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
