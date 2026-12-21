export default defineEventHandler((event) => {
  const slug = getRouterParam(event, 'slug') || ''
  const book = getBookBySlug(slug)
  if (!book) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书籍不存在或尚未发布' })
  }
  return book
})
