<script setup lang="ts">
useHead({
  htmlAttrs: { lang: 'zh-CN' },
  titleTemplate: (title) => (title ? `${title} · 名著库` : '名著库 · 在线阅读经典名著'),
  meta: [
    { name: 'description', content: '名著库：收录中外文学经典的在线阅读站，支持目录、主题与阅读进度记录。' },
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
  ],
})
</script>

<template>
  <NuxtLayout>
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </NuxtLayout>
</template>
