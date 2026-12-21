import { isAdmin } from '../utils/auth'

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0] || ''
  const isAdminApi = path.startsWith('/api/admin')
  const isAdminPage = path === '/admin' || path.startsWith('/admin/')
  if (!isAdminApi && !isAdminPage) return
  if (path === '/api/admin/login' || path === '/admin/login') return
  if (!isAdmin(event)) {
    if (isAdminApi) {
      throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: '请先登录管理后台' })
    }
    return sendRedirect(event, '/admin/login')
  }
})
