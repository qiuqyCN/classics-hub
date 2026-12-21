export default defineEventHandler((event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || !deleteBookById(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书籍不存在' })
  }
  return { ok: true }
})
