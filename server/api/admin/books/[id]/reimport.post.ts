export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的书籍 ID' })
  }
  try {
    const result = await reimportBookById(id)
    return { book: getBookById(id), result }
  } catch (err) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: (err as Error).message })
  }
})
