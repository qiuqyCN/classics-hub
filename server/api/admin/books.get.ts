export default defineEventHandler((event) => {
  requireAdmin(event)
  return {
    books: listAllBooks(),
    stats: getAdminStats(),
  }
})
