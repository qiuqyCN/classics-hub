export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的书籍 ID' })
  }
  const body = await readBody(event).catch(() => null)
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '请求内容无效' })
  }
  const patch: BookMetaPatch = {}
  const stringFields: (keyof BookMetaPatch)[] = ['title', 'author', 'category', 'subcategory', 'region', 'theme', 'description']
  for (const field of stringFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string') {
        throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: `字段 ${field} 必须是字符串` })
      }
      ;(patch as Record<string, unknown>)[field] = body[field]
    }
  }
  if (body.authors !== undefined) {
    if (!Array.isArray(body.authors)) {
      throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: 'authors 必须是数组' })
    }
    patch.authors = body.authors.map((item: unknown) => {
      if (!item || typeof item !== 'object') {
        throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '作者信息格式无效' })
      }
      const record = item as Record<string, unknown>
      const authorId = Number(record.id) || undefined
      const name = typeof record.name === 'string' ? record.name.trim() : ''
      if (!authorId && !name) {
        throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '作者 ID 与姓名不能同时为空' })
      }
      return { id: authorId, name }
    })
  }
  if (patch.title !== undefined && !patch.title.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '书名不能为空' })
  }
  if (body.published !== undefined) patch.published = !!body.published
  if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) patch.sortOrder = Number(body.sortOrder)

  const updated = updateBookMeta(id, patch)
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书籍不存在' })
  }
  return updated
})
