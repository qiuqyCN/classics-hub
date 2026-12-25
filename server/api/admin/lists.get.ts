export default defineEventHandler((event) => {
  requireAdmin(event)
  const query = getQuery(event)
  return queryAdminBookLists(typeof query.q === 'string' ? query.q : '')
})
