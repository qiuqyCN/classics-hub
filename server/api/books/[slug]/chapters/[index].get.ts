export default defineEventHandler((event) => {
  const slug = getRouterParam(event, 'slug') || ''
  const index = Number(getRouterParam(event, 'index'))
  if (!Number.isInteger(index) || index < 1) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '章节不存在' })
  }
  const chapter = getChapter(slug, index)
  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '章节不存在' })
  }
  return chapter
})
