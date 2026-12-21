export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event).catch(() => null)
  const force = !!body?.force
  return await scanLibrary({ force })
})
