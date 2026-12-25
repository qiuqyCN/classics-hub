export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的作者 ID' })
  }
  const body = await readBody(event).catch(() => null)
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '请求内容无效' })
  }
  const patch: AuthorPatch = {}
  const stringFields: (keyof AuthorPatch)[] = ['name', 'slug', 'country', 'era', 'bio', 'avatar']
  for (const field of stringFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string') {
        throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: `字段 ${field} 必须是字符串` })
      }
      ;(patch as Record<string, unknown>)[field] = body[field]
    }
  }
  if (body.aliases !== undefined) {
    if (!Array.isArray(body.aliases)) {
      throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '别名必须是数组' })
    }
    patch.aliases = body.aliases.map((item: unknown) => String(item || '').trim()).filter(Boolean)
  }
  if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
    patch.sortOrder = Number(body.sortOrder)
  }

  const updated = updateAuthor(id, patch)
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '作者不存在' })
  }
  return updated
})
