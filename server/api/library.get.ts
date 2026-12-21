export default defineEventHandler((event) => {
  const q = String(getQuery(event).q || '')
  return getLibrary(q)
})
