export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '无效的作者 ID' })
  }
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.data?.length)
  if (!file) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '请选择要上传的头像图片' })
  }
  if (file.data.length > 5 * 1024 * 1024) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '头像图片不能超过 5MB' })
  }
  try {
    const avatar = await saveAuthorAvatar(id, file.data)
    if (!avatar) {
      throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '作者不存在' })
    }
    return { avatar, author: getAuthorById(id, true) }
  } catch (err: any) {
    if (err?.statusCode) throw err
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '图片解析失败，请上传 JPG / PNG / WebP 图片' })
  }
})
