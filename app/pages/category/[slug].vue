<script setup lang="ts">
const route = useRoute()
const slug = String(route.params.slug || '')

await navigateTo(
  slug ? { path: '/library', query: { category: slug } } : '/library',
  { redirectCode: 302, replace: true },
)
</script>

<template>
  <div />
</template>
