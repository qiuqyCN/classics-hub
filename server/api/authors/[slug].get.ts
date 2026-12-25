import type { AuthorDetail } from '#shared/types/library'

export default defineEventHandler((event) => {
  const slug = String(getRouterParam(event, 'slug') || '')
  const author = getAuthorBySlug(slug)
  if (!author) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '作者不存在' })
  }
  const books = listPublishedBooks().filter(book => book.authors.some(item => item.slug === author.slug))
  const detail: AuthorDetail = { ...author, books }
  return detail
})
