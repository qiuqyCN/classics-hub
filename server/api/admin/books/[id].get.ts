export default defineEventHandler((event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const book = Number.isInteger(id) ? getBookById(id) : null
  if (!book) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书籍不存在' })
  }
  return book
})
