import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { assertInside, mediaDir } from '../../utils/paths'

const MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
}

export default defineEventHandler((event) => {
  const raw = getRouterParam(event, 'path') || ''
  if (!raw || raw.includes('..') || raw.includes('\\')) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
  const base = mediaDir()
  const file = assertInside(base, resolve(base, raw))
  if (!existsSync(file) || !statSync(file).isFile()) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
  setHeader(event, 'Content-Type', MIME[extname(file).toLowerCase()] || 'application/octet-stream')
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return sendStream(event, createReadStream(file))
})
