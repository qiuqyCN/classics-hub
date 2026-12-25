import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createError } from 'h3'
import { pinyin } from 'pinyin-pro'
import sharp from 'sharp'
import type {
  AuthorInput,
  AuthorLetterFacet,
  AuthorListResponse,
  AuthorRef,
  AuthorSummary,
  FacetOption,
} from '#shared/types/library'
import { useDb, nowIso } from './db'
import { loadAuthorProfiles, parseAliases, profileFieldsForName, splitAuthorNames } from './author-profile'
import { mediaDir } from './paths'
import { slugify } from './slug'

interface AuthorRow {
  id: number
  slug: string
  name: string
  country: string
  era: string
  bio: string
  avatar: string
  aliases: string
  sort_order: number
}

interface AuthorAggRow extends AuthorRow {
  book_count: number
  chapter_count: number
  word_count: number
}

interface CachedAuthor {
  id: number
  slug: string
  name: string
  aliases: string[]
}

export interface AuthorQuery {
  q?: string
  country?: string
  letter?: string
  sort?: string
  page?: number
  pageSize?: number
  includeUnpublished?: boolean
  includeEmpty?: boolean
}

export interface AuthorPatch {
  name?: string
  slug?: string
  country?: string
  era?: string
  bio?: string
  avatar?: string
  aliases?: string[]
  sortOrder?: number
}

export function authorLetter(name: string): string {
  const trimmed = (name || '').trim()
  if (!trimmed) return '#'
  const first = trimmed[0]!
  if (/[a-zA-Z]/.test(first)) return first.toUpperCase()
  if (/[\u3400-\u9fff]/.test(first)) {
    const letters = pinyin(first, { toneType: 'none', type: 'array' })
    const letter = String(letters[0] || '').charAt(0).toUpperCase()
    if (/^[A-Z]$/.test(letter)) return letter
  }
  return '#'
}

function pinyinKeys(text: string): string[] {
  const value = (text || '').trim()
  if (!value) return []
  const keys = [value.toLowerCase()]
  if (/[\u3400-\u9fff]/.test(value)) {
    const syllables = pinyin(value, { toneType: 'none', type: 'array' }) as string[]
    const full = syllables.join('').toLowerCase()
    const initials = syllables.map(item => item.charAt(0)).join('').toLowerCase()
    keys.push(full, initials)
  }
  return keys
}

function authorSearchKeys(author: Pick<AuthorSummary, 'name' | 'aliases' | 'slug'>): string[] {
  const keys = new Set<string>()
  for (const text of [author.name, ...author.aliases, author.slug.replace(/-/g, '')]) {
    const lower = text.trim().toLowerCase()
    if (!lower) continue
    keys.add(lower)
    keys.add(lower.replace(/\s+/g, ''))
    for (const key of pinyinKeys(text)) keys.add(key)
  }
  return [...keys]
}

function loadAuthorCache(db = useDb()): CachedAuthor[] {
  const rows = db.prepare('SELECT id, slug, name, aliases FROM authors ORDER BY id').all() as unknown as {
    id: number
    slug: string
    name: string
    aliases: string
  }[]
  return rows.map(row => ({
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    aliases: parseAliases(row.aliases),
  }))
}

function insertAuthorRow(
  fields: ReturnType<typeof profileFieldsForName>,
  db = useDb(),
  cache: CachedAuthor[] = loadAuthorCache(db),
): CachedAuthor {
  let slug = fields.preferredSlug
  let attempt = 2
  while (db.prepare('SELECT id FROM authors WHERE slug = ?').get(slug)) {
    slug = `${fields.preferredSlug}-${attempt++}`
  }
  const now = nowIso()
  const inserted = db.prepare(`INSERT INTO authors (slug, name, country, era, bio, avatar, aliases, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).run(
    slug,
    fields.name,
    fields.country,
    fields.era,
    fields.bio,
    fields.avatar,
    JSON.stringify(fields.aliases),
    now,
    now,
  )
  const created: CachedAuthor = { id: Number(inserted.lastInsertRowid), slug, name: fields.name, aliases: fields.aliases }
  cache.push(created)
  return created
}

function replaceBookAuthorRelations(bookId: number, authors: CachedAuthor[], db = useDb()) {
  db.prepare("DELETE FROM book_authors WHERE book_id = ? AND role = 'author'").run(bookId)
  const insert = db.prepare("INSERT OR IGNORE INTO book_authors (book_id, author_id, role, position) VALUES (?, ?, 'author', ?)")
  authors.forEach((author, index) => insert.run(bookId, author.id, index))
  const display = authors.map(author => author.name).join('、')
  db.prepare('UPDATE books SET author = ? WHERE id = ?').run(display, bookId)
  return authors.map(author => author.name)
}

export function getBookAuthors(bookId: number): AuthorRef[] {
  const db = useDb()
  const rows = db.prepare(`SELECT a.id, a.slug, a.name FROM book_authors ba
    JOIN authors a ON a.id = ba.author_id
    WHERE ba.book_id = ? AND ba.role = 'author'
    ORDER BY ba.position ASC, a.id ASC`).all(bookId) as unknown as { id: number, slug: string, name: string }[]
  return rows.map(row => ({ id: Number(row.id), slug: row.slug, name: row.name }))
}

export function syncBookAuthors(bookId: number, rawNames: string[], db = useDb()): string[] {
  const names = [...new Set(rawNames.flatMap(name => splitAuthorNames(name)))]
  const profiles = loadAuthorProfiles()
  const cache = loadAuthorCache(db)
  const chosen: CachedAuthor[] = []

  for (const name of names) {
    const fields = profileFieldsForName(name, profiles)
    let found = cache.find(author => author.slug === fields.preferredSlug
      || author.name === fields.name
      || author.name === name
      || author.aliases.includes(name)
      || author.aliases.includes(fields.name))
    if (!found) {
      found = insertAuthorRow(fields, db, cache)
    }
    if (!chosen.some(author => author.id === found!.id)) chosen.push(found)
  }

  return replaceBookAuthorRelations(bookId, chosen, db)
}

export function updateBookAuthors(bookId: number, inputs: AuthorInput[], db = useDb()): string[] {
  const profiles = loadAuthorProfiles()
  const cache = loadAuthorCache(db)
  const chosen: CachedAuthor[] = []

  for (const input of inputs) {
    let found: CachedAuthor | undefined
    if (input.id) {
      found = cache.find(author => author.id === Number(input.id))
    }
    const name = (input.name || '').trim()
    if (!found && name) {
      const fields = profileFieldsForName(name, profiles)
      found = cache.find(author => author.slug === fields.preferredSlug
        || author.name === fields.name
        || author.name === name
        || author.aliases.includes(name)
        || author.aliases.includes(fields.name))
      if (!found) found = insertAuthorRow(fields, db, cache)
    }
    if (found && !chosen.some(author => author.id === found!.id)) chosen.push(found)
  }

  return replaceBookAuthorRelations(bookId, chosen, db)
}

export function refreshBookDisplayAuthor(bookId: number, db = useDb()) {
  const rows = db.prepare(`SELECT a.name FROM book_authors ba
    JOIN authors a ON a.id = ba.author_id
    WHERE ba.book_id = ? AND ba.role = 'author'
    ORDER BY ba.position ASC, a.id ASC`).all(bookId) as unknown as { name: string }[]
  db.prepare('UPDATE books SET author = ? WHERE id = ?').run(rows.map(row => row.name).join('、'), bookId)
}

function fallbackCountry(authorId: number, includeUnpublished: boolean, db = useDb()): string {
  const row = db.prepare(`SELECT b.region FROM book_authors ba
    JOIN books b ON b.id = ba.book_id
    WHERE ba.author_id = ? AND ba.role = 'author' AND b.region != ''
    ${includeUnpublished ? '' : 'AND b.published = 1'}
    ORDER BY b.sort_order ASC, b.id ASC LIMIT 1`).get(authorId) as { region: string } | undefined
  return row?.region || ''
}

function queryAuthorAggregates(includeUnpublished: boolean, db = useDb()): AuthorSummary[] {
  const joinCondition = includeUnpublished ? 'b.id = ba.book_id' : 'b.id = ba.book_id AND b.published = 1'
  const rows = db.prepare(`SELECT a.id, a.slug, a.name, a.country, a.era, a.bio, a.avatar, a.aliases, a.sort_order,
      COUNT(b.id) AS book_count,
      COALESCE(SUM(b.chapter_count), 0) AS chapter_count,
      COALESCE(SUM(b.word_count), 0) AS word_count
    FROM authors a
    LEFT JOIN book_authors ba ON ba.author_id = a.id AND ba.role = 'author'
    LEFT JOIN books b ON ${joinCondition}
    GROUP BY a.id
    ORDER BY a.sort_order ASC, a.id ASC`).all() as unknown as AuthorAggRow[]

  const repStmt = db.prepare(`SELECT b.slug, b.title, b.cover FROM book_authors ba
    JOIN books b ON b.id = ba.book_id
    WHERE ba.author_id = ? AND ba.role = 'author'
    ${includeUnpublished ? '' : 'AND b.published = 1'}
    ORDER BY b.sort_order ASC, b.id ASC LIMIT 1`)

  return rows.map((row) => {
    const id = Number(row.id)
    const bookCount = Number(row.book_count || 0)
    const aliases = parseAliases(row.aliases)
    let country = row.country.trim()
    if (!country && bookCount > 0) country = fallbackCountry(id, includeUnpublished, db)
    const rep = bookCount > 0
      ? repStmt.get(id) as { slug: string, title: string, cover: string } | undefined
      : undefined
    return {
      id,
      slug: row.slug,
      name: row.name,
      country,
      era: row.era.trim(),
      bio: row.bio.trim(),
      avatar: row.avatar.trim(),
      aliases,
      letter: authorLetter(row.name),
      bookCount,
      chapterCount: Number(row.chapter_count || 0),
      wordCount: Number(row.word_count || 0),
      representativeBook: rep ? { slug: rep.slug, title: rep.title, cover: rep.cover } : null,
    }
  })
}

export function queryAuthors(options: AuthorQuery = {}): AuthorListResponse {
  const db = useDb()
  const includeUnpublished = !!options.includeUnpublished
  const includeEmpty = options.includeEmpty ?? includeUnpublished
  const all = queryAuthorAggregates(includeUnpublished, db)
  const base = includeEmpty ? all : all.filter(author => author.bookCount > 0)

  let filtered = base
  const keyword = (options.q || '').trim().toLowerCase()
  if (keyword) {
    filtered = filtered.filter(author => authorSearchKeys(author).some(key => key.includes(keyword)))
  }
  if (options.country) {
    const target = options.country
    filtered = filtered.filter(author => slugify(author.country) === target)
  }
  if (options.letter) {
    const target = options.letter.toUpperCase()
    filtered = filtered.filter(author => author.letter === target)
  }

  const sorted = [...filtered]
  if (options.sort === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN') || a.id - b.id)
  } else if (options.sort === 'words') {
    sorted.sort((a, b) => b.wordCount - a.wordCount || a.id - b.id)
  } else {
    sorted.sort((a, b) => b.bookCount - a.bookCount || a.name.localeCompare(b.name, 'zh-Hans-CN') || a.id - b.id)
  }

  const countryMap = new Map<string, FacetOption>()
  for (const author of base) {
    if (!author.country) continue
    const slug = slugify(author.country)
    let option = countryMap.get(slug)
    if (!option) {
      option = { name: author.country, slug, count: 0 }
      countryMap.set(slug, option)
    }
    option.count++
  }
  const countries = [...countryMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hans-CN'))

  const letterMap = new Map<string, number>()
  for (const author of base) {
    letterMap.set(author.letter, (letterMap.get(author.letter) || 0) + 1)
  }
  const letters: AuthorLetterFacet[] = [...letterMap.entries()]
    .map(([letter, count]) => ({ letter, count }))
    .sort((a, b) => a.letter.localeCompare(b.letter))

  const pageSize = Math.min(500, Math.max(1, Math.round(options.pageSize || 24)))
  const total = sorted.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, Math.max(1, Math.round(options.page || 1)))

  const bookStats = includeUnpublished
    ? db.prepare('SELECT COUNT(*) AS c FROM books').get() as { c: number }
    : db.prepare('SELECT COUNT(*) AS c FROM books WHERE published = 1').get() as { c: number }

  return {
    items: sorted.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages,
    facets: { countries, letters },
    stats: {
      authors: base.length,
      books: Number(bookStats.c || 0),
    },
  }
}

export function getAuthorBySlug(slug: string, includeUnpublished = false): AuthorSummary | null {
  const result = queryAuthors({ includeUnpublished, includeEmpty: includeUnpublished, pageSize: 500 })
  return result.items.find(author => author.slug === slug) || null
}

export function getAuthorById(id: number, includeUnpublished = true): AuthorSummary | null {
  const result = queryAuthors({ includeUnpublished, includeEmpty: includeUnpublished, pageSize: 500 })
  return result.items.find(author => author.id === id) || null
}

export function getAuthorOptionsBySlugs(slugs: string[]): FacetOption[] {
  if (!slugs.length) return []
  const authors = queryAuthorAggregates(false)
  const map = new Map(authors.map(author => [author.slug, author]))
  return slugs.map((slug) => {
    const author = map.get(slug)
    return author
      ? { name: author.name, slug: author.slug, count: author.bookCount }
      : { name: slug, slug, count: 0 }
  })
}

export function getAuthorIdsForBook(bookId: number): number[] {
  const db = useDb()
  const rows = db.prepare("SELECT author_id FROM book_authors WHERE book_id = ? AND role = 'author'").all(bookId) as unknown as { author_id: number }[]
  return rows.map(row => Number(row.author_id))
}

export function updateAuthor(id: number, patch: AuthorPatch): AuthorSummary | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM authors WHERE id = ?').get(id) as unknown as AuthorRow | undefined
  if (!row) return null

  const nextName = patch.name !== undefined ? String(patch.name).trim() : row.name
  if (!nextName) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '作者姓名不能为空' })
  }
  const nextSlug = patch.slug !== undefined ? slugify(String(patch.slug).trim() || nextName) : row.slug
  const conflict = db.prepare('SELECT id FROM authors WHERE slug = ? AND id != ?').get(nextSlug, id)
  if (conflict) {
    throw createError({ statusCode: 409, statusMessage: 'Conflict', message: '作者 URL 标识已被其他作者使用' })
  }

  const nextAliases = patch.aliases !== undefined
    ? [...new Set(patch.aliases.map(item => String(item || '').trim()).filter(item => item && item !== nextName))]
    : parseAliases(row.aliases)

  db.prepare(`UPDATE authors SET slug = ?, name = ?, country = ?, era = ?, bio = ?, avatar = ?, aliases = ?, sort_order = ?, updated_at = ?
    WHERE id = ?`).run(
    nextSlug,
    nextName,
    patch.country !== undefined ? String(patch.country).trim() : row.country,
    patch.era !== undefined ? String(patch.era).trim() : row.era,
    patch.bio !== undefined ? String(patch.bio).trim() : row.bio,
    patch.avatar !== undefined ? String(patch.avatar).trim() : row.avatar,
    JSON.stringify(nextAliases),
    patch.sortOrder !== undefined && Number.isFinite(Number(patch.sortOrder)) ? Math.round(Number(patch.sortOrder)) : row.sort_order,
    nowIso(),
    id,
  )

  if (nextName !== row.name) {
    const books = db.prepare("SELECT DISTINCT book_id FROM book_authors WHERE author_id = ? AND role = 'author'").all(id) as unknown as { book_id: number }[]
    for (const book of books) refreshBookDisplayAuthor(Number(book.book_id), db)
  }

  return getAuthorById(id, true)
}

export function mergeAuthors(targetId: number, sourceId: number): AuthorSummary | null {
  if (targetId === sourceId) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '不能将作者合并到自身' })
  }
  const db = useDb()
  const target = db.prepare('SELECT * FROM authors WHERE id = ?').get(targetId) as unknown as AuthorRow | undefined
  const source = db.prepare('SELECT * FROM authors WHERE id = ?').get(sourceId) as unknown as AuthorRow | undefined
  if (!target || !source) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: '作者不存在' })
  }

  const affectedBooks = db.prepare('SELECT DISTINCT book_id FROM book_authors WHERE author_id = ?').all(sourceId) as unknown as { book_id: number }[]
  db.exec('BEGIN')
  try {
    db.prepare(`INSERT OR IGNORE INTO book_authors (book_id, author_id, role, position)
      SELECT book_id, ?, role, position FROM book_authors WHERE author_id = ?`).run(targetId, sourceId)
    db.prepare('DELETE FROM book_authors WHERE author_id = ?').run(sourceId)
    const aliases = [...new Set([
      ...parseAliases(target.aliases),
      source.name,
      ...parseAliases(source.aliases),
    ].filter(alias => alias && alias !== target.name))]
    db.prepare('DELETE FROM authors WHERE id = ?').run(sourceId)
    db.prepare('UPDATE authors SET aliases = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(aliases), nowIso(), targetId)
    for (const book of affectedBooks) refreshBookDisplayAuthor(Number(book.book_id), db)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  return getAuthorById(targetId, true)
}

export async function saveAuthorAvatar(id: number, data: Buffer): Promise<string | null> {
  const db = useDb()
  const row = db.prepare('SELECT id FROM authors WHERE id = ?').get(id)
  if (!row) return null
  const dir = join(mediaDir(), 'authors')
  mkdirSync(dir, { recursive: true })
  const fileName = `${id}.webp`
  await sharp(data)
    .rotate()
    .resize(320, 320, { fit: 'cover', position: 'centre' })
    .webp({ quality: 84 })
    .toFile(join(dir, fileName))
  const url = `/media/authors/${fileName}?v=${Date.now()}`
  db.prepare('UPDATE authors SET avatar = ?, updated_at = ? WHERE id = ?').run(url, nowIso(), id)
  return url
}
