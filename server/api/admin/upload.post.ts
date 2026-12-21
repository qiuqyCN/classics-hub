export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const parts = await readMultipartFormData(event).catch(() => null)
  const filePart = parts?.find(part => part.name === 'file' && part.filename)
  if (!filePart || !filePart.data?.length) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '请选择要上传的 EPUB 文件' })
  }
  if (!/\.epub$/i.test(filePart.filename || '')) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '仅支持 .epub 格式的电子书' })
  }
  try {
    const { storedPath, originalName } = saveUploadedEpub(filePart.filename!, filePart.data)
    const result = await importUploadedEpub(storedPath, originalName)
    return { result, book: getBookById(result.id) }
  } catch (err) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: (err as Error).message })
  }
})
