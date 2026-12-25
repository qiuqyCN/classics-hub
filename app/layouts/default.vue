<template>
  <div class="flex min-h-screen flex-col">
    <SiteHeader />
    <main class="flex-1">
      <slot />
    </main>
    <footer class="mt-16 border-t border-line/70 py-8">
      <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-ink-soft sm:flex-row sm:px-6">
        <p class="font-serif-cn tracking-wider">名著库 · 个人经典阅读空间</p>
        <div class="flex items-center gap-4">
          <NuxtLink to="/library" class="transition hover:text-brand">书库</NuxtLink>
          <NuxtLink to="/authors" class="transition hover:text-brand">作者</NuxtLink>
          <NuxtLink to="/lists" class="transition hover:text-brand">书单</NuxtLink>
          <NuxtLink to="/shelf" class="transition hover:text-brand">我的书架</NuxtLink>
          <NuxtLink to="/admin" class="transition hover:text-brand">管理后台</NuxtLink>
        </div>
      </div>
    </footer>
  </div>
</template>
