export default defineEventHandler(async (event) => {
  if (!adminPasswordConfigured()) {
    throw createError({ statusCode: 503, statusMessage: 'Service Unavailable', message: '尚未配置管理员密码，请在 .env 中设置 NUXT_ADMIN_PASSWORD' })
  }
  const body = await readBody(event).catch(() => null)
  const password = String(body?.password || '')
  if (!password || !checkAdminPassword(password)) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: '密码不正确' })
  }
  setAdminSession(event)
  return { ok: true }
})
