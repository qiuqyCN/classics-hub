export default defineEventHandler((event) => {
  const slug = String(getRouterParam(event, 'slug') || '')
  const list = getPublishedBookListBySlug(slug)
  if (!list) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书单不存在' })
  }
  return list
})
