import { resolve, sep } from 'node:path'

function projectRoot() {
  return process.env.LIBRARY_ROOT || process.cwd()
}

export function dataDir() {
  return process.env.LIBRARY_DATA_DIR || resolve(projectRoot(), 'data')
}

export function mediaDir() {
  return resolve(dataDir(), 'media')
}

export function uploadsDir() {
  return resolve(dataDir(), 'uploads')
}

export function dbPath() {
  return resolve(dataDir(), 'classics.db')
}

export function overridesPath() {
  return resolve(dataDir(), 'overrides.json')
}

export function booksSourceDir() {
  return process.env.BOOKS_DIR || 'D:\\Data\\名著库'
}

export function assertInside(base: string, target: string) {
  const normalizedBase = resolve(base)
  const normalizedTarget = resolve(target)
  if (normalizedTarget !== normalizedBase && !normalizedTarget.startsWith(normalizedBase + sep)) {
    throw new Error('Path escapes base directory')
  }
  return normalizedTarget
}
