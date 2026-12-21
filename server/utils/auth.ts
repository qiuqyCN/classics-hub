import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'

const COOKIE_NAME = 'classics_admin'
const MAX_AGE_MS = 7 * 24 * 3600 * 1000

function runtimeAuthConfig() {
  const config = useRuntimeConfig()
  return {
    password: String(config.adminPassword || ''),
    secret: String(config.sessionSecret || 'classics-hub-dev-secret'),
  }
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('hex')
}

export function checkAdminPassword(input: string): boolean {
  const { password } = runtimeAuthConfig()
  if (!password) return false
  const a = createHash('sha256').update(String(input || '')).digest()
  const b = createHash('sha256').update(password).digest()
  return timingSafeEqual(a, b)
}

export function adminPasswordConfigured(): boolean {
  return !!runtimeAuthConfig().password
}

export function createSessionToken(): string {
  const { secret } = runtimeAuthConfig()
  const exp = Date.now() + MAX_AGE_MS
  return `${exp}.${sign(String(exp), secret)}`
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false
  const [exp, signature] = token.split('.')
  if (!exp || !signature) return false
  const expires = Number(exp)
  if (!Number.isFinite(expires) || expires < Date.now()) return false
  const expected = sign(exp, runtimeAuthConfig().secret)
  if (expected.length !== signature.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

export function isAdmin(event: H3Event): boolean {
  return verifySessionToken(getCookie(event, COOKIE_NAME))
}

export function setAdminSession(event: H3Event) {
  setCookie(event, COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_MS / 1000,
    secure: false,
  })
}

export function clearAdminSession(event: H3Event) {
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

export function requireAdmin(event: H3Event) {
  if (!isAdmin(event)) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: '请先登录管理后台' })
  }
}
