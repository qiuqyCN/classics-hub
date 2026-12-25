function splitList(value: unknown): string[] {
  if (typeof value !== 'string') return []
  return value.split(',').map(item => item.trim()).filter(Boolean)
}

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const sortValue = String(query.sort || 'default')
  const sort = ['default', 'title', 'words', 'updated'].includes(sortValue) ? sortValue : 'default'
  return queryLibraryBooks({
    category: typeof query.category === 'string' ? query.category : '',
    subs: splitList(query.sub),
    regions: splitList(query.region),
    themes: splitList(query.theme),
    authors: splitList(query.author),
    sort,
    page: Number(query.page) || 1,
    pageSize: Number(query.pageSize) || 24,
  })
})
