<script setup lang="ts">
const router = useRouter()

async function logout() {
  try {
    await $fetch('/api/admin/logout', { method: 'POST' })
  } catch {
    // 忽略退出接口异常
  }
  await router.push('/admin/login')
}
</script>

<template>
  <div class="flex min-h-screen flex-col bg-paper">
    <header class="border-b border-line bg-white/60">
      <div class="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <NuxtLink to="/admin" class="flex items-center gap-2 font-serif-cn text-base font-semibold tracking-wider text-ink">
          <span class="flex h-6 w-6 items-center justify-center rounded bg-brand font-serif-cn text-sm text-paper">名</span>
          名著库 · 管理后台
        </NuxtLink>
        <div class="ml-auto flex items-center gap-4 text-sm">
          <NuxtLink to="/admin" class="text-ink-soft transition hover:text-brand">书目管理</NuxtLink>
          <NuxtLink to="/admin/authors" class="text-ink-soft transition hover:text-brand">作者管理</NuxtLink>
          <NuxtLink to="/admin/lists" class="text-ink-soft transition hover:text-brand">书单管理</NuxtLink>
          <NuxtLink to="/" target="_blank" class="text-ink-soft transition hover:text-brand">查看站点 ↗</NuxtLink>
          <button type="button" class="text-ink-soft transition hover:text-brand" @click="logout">退出登录</button>
        </div>
      </div>
    </header>
    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <slot />
    </main>
  </div>
</template>
