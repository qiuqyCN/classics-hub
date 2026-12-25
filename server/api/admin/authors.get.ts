export default defineEventHandler((event) => {
  requireAdmin(event)
  const query = getQuery(event)
  const rawSize = Number(query.pageSize || query.limit || 200)
  const pageSize = Math.min(500, Math.max(1, Math.round(Number.isFinite(rawSize) ? rawSize : 200)))
  return queryAuthors({
    q: typeof query.q === 'string' ? query.q : '',
    sort: typeof query.sort === 'string' ? query.sort : 'works',
    page: Number(query.page) || 1,
    pageSize,
    includeUnpublished: true,
    includeEmpty: true,
  })
})
