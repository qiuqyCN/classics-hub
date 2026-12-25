export default defineEventHandler((event) => {
  const query = getQuery(event)
  const sortValue = String(query.sort || 'works')
  const sort = ['works', 'name', 'words'].includes(sortValue) ? sortValue : 'works'
  const rawSize = Number(query.pageSize || query.limit || 24)
  const pageSize = Math.min(100, Math.max(1, Math.round(Number.isFinite(rawSize) ? rawSize : 24)))

  return queryAuthors({
    q: typeof query.q === 'string' ? query.q : '',
    country: typeof query.country === 'string' ? query.country : '',
    letter: typeof query.letter === 'string' ? query.letter : '',
    sort,
    page: Number(query.page) || 1,
    pageSize,
  })
})
