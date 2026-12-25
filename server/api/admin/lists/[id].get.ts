export default defineEventHandler((event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的书单 ID' })
  }
  const detail = getAdminBookListDetail(id)
  if (!detail) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '书单不存在' })
  }
  return detail
})
