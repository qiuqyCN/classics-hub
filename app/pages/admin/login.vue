<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: '管理后台登录' })

const password = ref('')
const submitting = ref(false)
const errorMsg = ref('')

async function login() {
  if (!password.value) {
    errorMsg.value = '请输入管理员密码'
    return
  }
  submitting.value = true
  errorMsg.value = ''
  try {
    await $fetch('/api/admin/login', { method: 'POST', body: { password: password.value } })
    await navigateTo('/admin')
  } catch (err: any) {
    errorMsg.value = err?.data?.message || '登录失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-gradient-to-b from-paper-deep/80 to-paper px-4">
    <div class="w-full max-w-sm rounded-2xl border border-line bg-white/75 p-8 shadow-sm">
      <div class="text-center">
        <span class="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-brand font-serif-cn text-xl text-paper">名</span>
        <h1 class="mt-4 font-serif-cn text-xl font-semibold tracking-wider text-ink">名著库 · 管理后台</h1>
        <p class="mt-1.5 text-xs text-ink-soft">请输入管理员密码以继续</p>
      </div>

      <form class="mt-7 space-y-4" @submit.prevent="login">
        <div>
          <label for="admin-password" class="mb-1.5 block text-xs text-ink-soft">管理员密码</label>
          <input
            id="admin-password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="请输入密码"
            class="input h-10"
            autofocus
          >
        </div>
        <p v-if="errorMsg" class="text-xs text-red-600">{{ errorMsg }}</p>
        <button type="submit" class="btn-primary h-10 w-full" :disabled="submitting">
          {{ submitting ? '登录中…' : '登录' }}
        </button>
      </form>

      <div class="mt-5 text-center">
        <NuxtLink to="/" class="text-xs text-ink-soft transition hover:text-brand">← 返回站点首页</NuxtLink>
      </div>
    </div>
  </div>
</template>
