export default defineEventHandler((event) => {
  const query = getQuery(event)
  const rawSize = Number(query.pageSize || query.limit || 12)
  const pageSize = Math.min(50, Math.max(1, Math.round(Number.isFinite(rawSize) ? rawSize : 12)))
  return queryPublishedBookLists({
    q: typeof query.q === 'string' ? query.q : '',
    page: Number(query.page) || 1,
    pageSize,
  })
})
