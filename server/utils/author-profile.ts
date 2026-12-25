import { existsSync, readFileSync } from 'node:fs'
import { overridesPath } from './paths'
import { slugify } from './slug'

export interface AuthorProfileOverride {
  name?: string
  slug?: string
  country?: string
  era?: string
  bio?: string
  avatar?: string
  aliases?: string[]
}

export type AuthorProfileMap = Record<string, AuthorProfileOverride>

export function loadAuthorProfiles(): AuthorProfileMap {
  try {
    if (!existsSync(overridesPath())) return {}
    const raw = JSON.parse(readFileSync(overridesPath(), 'utf8'))
    const authors = raw?.authors
    return authors && typeof authors === 'object' ? authors as AuthorProfileMap : {}
  } catch {
    return {}
  }
}

export function splitAuthorNames(raw: string): string[] {
  const parts = (raw || '').split(/[、,，;；/]+/).map(item => item.trim()).filter(Boolean)
  return [...new Set(parts)]
}

export function matchAuthorProfile(inputName: string, profiles: AuthorProfileMap = loadAuthorProfiles()) {
  const name = inputName.trim()
  if (!name) return null
  const lower = name.toLowerCase()
  for (const [key, profile] of Object.entries(profiles)) {
    const slug = slugify(profile.slug || key)
    const candidates = [profile.name, ...(profile.aliases || [])].filter(Boolean) as string[]
    const matched = candidates.some(candidate => candidate.trim().toLowerCase() === lower)
      || slugify(name) === slugify(profile.name || key)
      || slugify(name) === slugify(key)
    if (matched) return { slug, profile }
  }
  return null
}

export function profileFieldsForName(inputName: string, profiles: AuthorProfileMap = loadAuthorProfiles()) {
  const match = matchAuthorProfile(inputName, profiles)
  const profile = match?.profile
  const trimmed = inputName.trim()
  const displayName = (profile?.name || trimmed).trim()
  const aliases = new Set<string>()
  if (trimmed && trimmed !== displayName) aliases.add(trimmed)
  for (const alias of profile?.aliases || []) {
    const value = String(alias || '').trim()
    if (value && value !== displayName) aliases.add(value)
  }
  return {
    name: displayName,
    country: (profile?.country || '').trim(),
    era: (profile?.era || '').trim(),
    bio: (profile?.bio || '').trim(),
    avatar: (profile?.avatar || '').trim(),
    aliases: [...aliases],
    preferredSlug: match?.slug || slugify(displayName),
  }
}

export function parseAliases(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw || '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string' && !!item.trim()) : []
  } catch {
    return []
  }
}
