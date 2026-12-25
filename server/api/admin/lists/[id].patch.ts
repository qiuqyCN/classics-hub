export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的书单 ID' })
  }
  const body = await readBody(event).catch(() => null)
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '请求内容无效' })
  }
  const input: BookListInput = {}
  for (const field of ['title', 'slug', 'description', 'curator', 'cover'] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string') {
        throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: `字段 ${field} 必须是字符串` })
      }
      input[field] = body[field]
    }
  }
  if (body.published !== undefined) input.published = !!body.published
  if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) input.sortOrder = Number(body.sortOrder)
  if (body.items !== undefined) {
    if (!Array.isArray(body.items)) {
      throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: 'items 必须是数组' })
    }
    input.items = body.items.map((item: unknown) => {
      if (!item || typeof item !== 'object') {
        throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '书单条目格式无效' })
      }
      const record = item as Record<string, unknown>
      return {
        bookId: Number(record.bookId),
        note: typeof record.note === 'string' ? record.note : '',
      }
    })
  }
  const updated = updateBookList(id, input)
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书单不存在' })
  }
  return updated
})
