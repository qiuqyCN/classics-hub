import { createError } from 'h3'
import type {
  AdminBookListDetail,
  AdminBookListSummary,
  AdminBookListsResponse,
  BookListDetail,
  BookListIndexResponse,
  BookListItemDetail,
  BookListSummary,
  BookSummary,
} from '#shared/types/library'
import { nowIso, useDb } from './db'
import { mapBookSummary, type BookRow } from './books'
import { slugify } from './slug'

interface BookListRow {
  id: number
  slug: string
  title: string
  description: string
  curator: string
  cover: string
  is_published: number
  sort_order: number
  created_at: string
  updated_at: string
}

export interface BookListItemInput {
  bookId: number
  note?: string
}

export interface BookListInput {
  title?: string
  slug?: string
  description?: string
  curator?: string
  cover?: string
  published?: boolean
  sortOrder?: number
  items?: BookListItemInput[]
}

function getListPreview(listId: number, includeUnpublishedBooks = false) {
  const db = useDb()
  const bookFilter = includeUnpublishedBooks ? '' : 'AND b.published = 1'
  const countRow = db.prepare(`SELECT COUNT(*) AS c FROM book_list_items bli
    JOIN books b ON b.id = bli.book_id
    WHERE bli.list_id = ? ${bookFilter}`).get(listId) as { c: number } | undefined
  const rows = db.prepare(`SELECT b.slug, b.title, b.cover FROM book_list_items bli
    JOIN books b ON b.id = bli.book_id
    WHERE bli.list_id = ? ${bookFilter}
    ORDER BY bli.sort_order ASC, b.id ASC LIMIT 3`).all(listId) as unknown as { slug: string, title: string, cover: string }[]
  return {
    bookCount: Number(countRow?.c || 0),
    previewBooks: rows.map(row => ({ slug: row.slug, title: row.title, cover: row.cover })),
  }
}

function toSummary(row: BookListRow, includeUnpublishedBooks = false): BookListSummary {
  const preview = getListPreview(row.id, includeUnpublishedBooks)
  const cover = row.cover || preview.previewBooks.find(book => book.cover)?.cover || ''
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    curator: row.curator,
    cover,
    bookCount: preview.bookCount,
    previewBooks: preview.previewBooks,
    updatedAt: row.updated_at,
  }
}

function toAdminSummary(row: BookListRow): AdminBookListSummary {
  return {
    ...toSummary(row, true),
    published: !!row.is_published,
    sortOrder: row.sort_order,
  }
}

function loadListItems(listId: number, publicOnly: boolean): BookListItemDetail[] {
  const db = useDb()
  const rows = db.prepare(`SELECT b.*, bli.note AS item_note FROM book_list_items bli
    JOIN books b ON b.id = bli.book_id
    WHERE bli.list_id = ? ${publicOnly ? 'AND b.published = 1' : ''}
    ORDER BY bli.sort_order ASC, b.id ASC`).all(listId) as unknown as (BookRow & { item_note: string })[]

  return rows.map((row, index) => ({
    position: index + 1,
    note: row.item_note || '',
    book: mapBookSummary(row) as BookSummary,
  }))
}

export function queryPublishedBookLists(options: { q?: string, page?: number, pageSize?: number } = {}): BookListIndexResponse {
  const db = useDb()
  let rows = db.prepare('SELECT * FROM book_lists WHERE is_published = 1 ORDER BY sort_order ASC, id ASC').all() as unknown as BookListRow[]
  const keyword = (options.q || '').trim().toLowerCase()
  if (keyword) {
    rows = rows.filter(row => [row.title, row.description, row.curator].some(value => value.toLowerCase().includes(keyword)))
  }
  const pageSize = Math.min(50, Math.max(1, Math.round(options.pageSize || 12)))
  const total = rows.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, Math.max(1, Math.round(options.page || 1)))
  const start = (page - 1) * pageSize
  return {
    items: rows.slice(start, start + pageSize).map(row => toSummary(row, false)),
    total,
    page,
    pageSize,
    totalPages,
  }
}

export function getPublishedBookListBySlug(slug: string): BookListDetail | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM book_lists WHERE slug = ? AND is_published = 1').get(slug) as unknown as BookListRow | undefined
  if (!row) return null
  return {
    ...toSummary(row, false),
    items: loadListItems(row.id, true),
  }
}

export function queryAdminBookLists(q = ''): AdminBookListsResponse {
  const db = useDb()
  let rows = db.prepare('SELECT * FROM book_lists ORDER BY sort_order ASC, id ASC').all() as unknown as BookListRow[]
  const keyword = q.trim().toLowerCase()
  if (keyword) {
    rows = rows.filter(row => [row.title, row.description, row.curator, row.slug].some(value => value.toLowerCase().includes(keyword)))
  }
  return { lists: rows.map(toAdminSummary) }
}

export function getAdminBookListDetail(id: number): AdminBookListDetail | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM book_lists WHERE id = ?').get(id) as unknown as BookListRow | undefined
  if (!row) return null
  return {
    ...toAdminSummary(row),
    items: loadListItems(row.id, false),
  }
}

function normalizeItems(items: BookListItemInput[]): Array<{ bookId: number, note: string }> {
  const db = useDb()
  const seen = new Set<number>()
  const result: Array<{ bookId: number, note: string }> = []
  for (const item of items || []) {
    const bookId = Number(item?.bookId)
    if (!Number.isInteger(bookId) || seen.has(bookId)) continue
    if (!db.prepare('SELECT id FROM books WHERE id = ?').get(bookId)) continue
    seen.add(bookId)
    result.push({ bookId, note: String(item?.note || '').trim() })
  }
  return result
}

function replaceListItems(listId: number, items: Array<{ bookId: number, note: string }>) {
  const db = useDb()
  db.prepare('DELETE FROM book_list_items WHERE list_id = ?').run(listId)
  const insert = db.prepare('INSERT INTO book_list_items (list_id, book_id, note, sort_order) VALUES (?, ?, ?, ?)')
  items.forEach((item, index) => insert.run(listId, item.bookId, item.note, index))
}

function uniqueListSlug(base: string, excludeId?: number): string {
  const db = useDb()
  const root = slugify(base || 'book-list')
  let candidate = root
  let attempt = 2
  while (true) {
    const row = excludeId
      ? db.prepare('SELECT id FROM book_lists WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM book_lists WHERE slug = ?').get(candidate)
    if (!row) return candidate
    candidate = `${root}-${attempt++}`
  }
}

export function createBookList(input: BookListInput): AdminBookListDetail {
  const db = useDb()
  const title = String(input.title || '').trim()
  if (!title) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '书单标题不能为空' })
  }
  const slug = uniqueListSlug(String(input.slug || '').trim() || title)
  const items = normalizeItems(input.items || [])
  const now = nowIso()
  let listId = 0

  db.exec('BEGIN')
  try {
    const inserted = db.prepare(`INSERT INTO book_lists (slug, title, description, curator, cover, is_published, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      slug,
      title,
      String(input.description || '').trim(),
      String(input.curator || '').trim() || '名著库编辑部',
      String(input.cover || '').trim(),
      input.published === false ? 0 : 1,
      Number.isFinite(Number(input.sortOrder)) ? Math.round(Number(input.sortOrder)) : 0,
      now,
      now,
    )
    listId = Number(inserted.lastInsertRowid)
    replaceListItems(listId, items)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  return getAdminBookListDetail(listId)!
}

export function updateBookList(id: number, input: BookListInput): AdminBookListDetail | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM book_lists WHERE id = ?').get(id) as unknown as BookListRow | undefined
  if (!row) return null

  const title = input.title !== undefined ? String(input.title).trim() : row.title
  if (!title) {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request', message: '书单标题不能为空' })
  }
  const slug = input.slug !== undefined
    ? uniqueListSlug(String(input.slug).trim() || title, id)
    : row.slug
  const items = input.items !== undefined ? normalizeItems(input.items) : null

  db.exec('BEGIN')
  try {
    db.prepare(`UPDATE book_lists SET slug = ?, title = ?, description = ?, curator = ?, cover = ?, is_published = ?, sort_order = ?, updated_at = ?
      WHERE id = ?`).run(
      slug,
      title,
      input.description !== undefined ? String(input.description).trim() : row.description,
      input.curator !== undefined ? (String(input.curator).trim() || '名著库编辑部') : row.curator,
      input.cover !== undefined ? String(input.cover).trim() : row.cover,
      input.published !== undefined ? (input.published ? 1 : 0) : row.is_published,
      input.sortOrder !== undefined && Number.isFinite(Number(input.sortOrder)) ? Math.round(Number(input.sortOrder)) : row.sort_order,
      nowIso(),
      id,
    )
    if (items !== null) replaceListItems(id, items)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  return getAdminBookListDetail(id)
}

export function deleteBookList(id: number): boolean {
  const db = useDb()
  const row = db.prepare('SELECT id FROM book_lists WHERE id = ?').get(id)
  if (!row) return false
  db.prepare('DELETE FROM book_lists WHERE id = ?').run(id)
  return true
}
