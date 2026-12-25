export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的作者 ID' })
  }
  const body = await readBody(event).catch(() => null)
  const sourceId = Number(body?.sourceId)
  if (!Number.isInteger(sourceId) || sourceId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '请选择要合并进来的作者' })
  }
  const merged = mergeAuthors(id, sourceId)
  if (!merged) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '作者不存在' })
  }
  return merged
})
