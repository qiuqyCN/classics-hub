import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { BookDetail, BookSummary, CategoryInfo, ChapterResponse, LibraryResponse, TocItem } from '#shared/types/library'
import { useDb, nowIso } from './db'
import { mediaDir } from './paths'
import { slugify } from './slug'

interface BookRow {
  id: number
  slug: string
  title: string
  author: string
  category: string
  subcategory: string
  region: string
  description: string
  cover: string
  source_path: string
  source_key: string
  file_size: number
  file_mtime: number
  chapter_count: number
  word_count: number
  published: number
  sort_order: number
  created_at: string
  updated_at: string
}

interface ChapterRow {
  idx: number
  level: number
  title: string
  html: string
  word_count: number
}

export function mapBookSummary(row: BookRow): BookSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    author: row.author,
    category: row.category,
    categorySlug: slugify(row.category),
    subcategory: row.subcategory,
    region: row.region,
    description: row.description,
    cover: row.cover,
    chapterCount: row.chapter_count,
    wordCount: row.word_count,
    published: !!row.published,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  }
}

function mapBookDetail(row: BookRow): BookDetail {
  const db = useDb()
  const toc = (db.prepare('SELECT idx, title, level FROM chapters WHERE book_id = ? ORDER BY idx').all(row.id) as unknown as TocItem[])
    .map(item => ({ idx: Number(item.idx), title: item.title, level: Number(item.level) }))
  return {
    ...mapBookSummary(row),
    sourcePath: row.source_path,
    toc,
    createdAt: row.created_at,
  }
}

function likePattern(input: string) {
  return `%${input.replace(/[\\%_]/g, m => `\\${m}`)}%`
}

export function listPublishedBooks(q = ''): BookSummary[] {
  const db = useDb()
  const keyword = q.trim()
  const rows = keyword
    ? db.prepare(`SELECT * FROM books WHERE published = 1 AND (
        title LIKE ? ESCAPE '\\' OR author LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\'
        OR subcategory LIKE ? ESCAPE '\\' OR region LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\'
      ) ORDER BY sort_order ASC, id ASC`).all(...Array(6).fill(likePattern(keyword))) as unknown as BookRow[]
    : db.prepare('SELECT * FROM books WHERE published = 1 ORDER BY sort_order ASC, id ASC').all() as unknown as BookRow[]
  return rows.map(mapBookSummary)
}

export function buildCategories(books: BookSummary[]): CategoryInfo[] {
  const map = new Map<string, CategoryInfo>()
  for (const book of books) {
    if (!book.category) continue
    let cat = map.get(book.category)
    if (!cat) {
      cat = { name: book.category, slug: slugify(book.category), count: 0, groups: [] }
      map.set(book.category, cat)
    }
    cat.count++
    const groupName = book.subcategory || '其他'
    let group = cat.groups.find(g => g.name === groupName)
    if (!group) {
      group = { name: groupName, count: 0 }
      cat.groups.push(group)
    }
    group.count++
  }
  return [...map.values()]
}

export function getLibrary(q = ''): LibraryResponse {
  const allPublished = listPublishedBooks()
  const books = q.trim() ? listPublishedBooks(q) : allPublished
  return {
    categories: buildCategories(allPublished),
    books,
    total: books.length,
  }
}

export function getBookBySlug(slug: string, includeUnpublished = false): BookDetail | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM books WHERE slug = ?').get(slug) as unknown as BookRow | undefined
  if (!row) return null
  if (!row.published && !includeUnpublished) return null
  return mapBookDetail(row)
}

export function getChapter(slug: string, index: number): ChapterResponse | null {
  const db = useDb()
  const book = db.prepare('SELECT * FROM books WHERE slug = ? AND published = 1').get(slug) as unknown as BookRow | undefined
  if (!book) return null
  const chapter = db.prepare('SELECT idx, level, title, html FROM chapters WHERE book_id = ? AND idx = ?').get(book.id, index) as unknown as ChapterRow | undefined
  if (!chapter) return null
  const total = book.chapter_count
  const prev = index > 1
    ? db.prepare('SELECT idx, title FROM chapters WHERE book_id = ? AND idx = ?').get(book.id, index - 1) as { idx: number, title: string } | undefined
    : undefined
  const next = index < total
    ? db.prepare('SELECT idx, title FROM chapters WHERE book_id = ? AND idx = ?').get(book.id, index + 1) as { idx: number, title: string } | undefined
    : undefined
  const toc = (db.prepare('SELECT idx, title, level FROM chapters WHERE book_id = ? ORDER BY idx').all(book.id) as unknown as TocItem[])
    .map(item => ({ idx: Number(item.idx), title: item.title, level: Number(item.level) }))
  return {
    book: { slug: book.slug, title: book.title, author: book.author },
    index,
    total,
    chapter: { title: chapter.title, level: chapter.level, html: chapter.html },
    prev: prev ? { index: prev.idx, title: prev.title } : null,
    next: next ? { index: next.idx, title: next.title } : null,
    toc,
  }
}

export interface AdminBookSummary extends BookSummary {
  sourcePath: string
  fileSize: number
}

export function listAllBooks(): AdminBookSummary[] {
  const db = useDb()
  const rows = db.prepare('SELECT * FROM books ORDER BY sort_order ASC, id ASC').all() as unknown as BookRow[]
  return rows.map(row => ({
    ...mapBookSummary(row),
    sourcePath: row.source_path,
    fileSize: row.file_size,
  }))
}

export function getBookById(id: number): BookDetail | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRow | undefined
  if (!row) return null
  return mapBookDetail(row)
}

export interface BookMetaPatch {
  title?: string
  author?: string
  category?: string
  subcategory?: string
  region?: string
  description?: string
  published?: boolean
  sortOrder?: number
}

export function updateBookMeta(id: number, patch: BookMetaPatch): BookDetail | null {
  const db = useDb()
  const row = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as unknown as BookRow | undefined
  if (!row) return null
  const next = {
    title: patch.title !== undefined ? String(patch.title).trim() : row.title,
    author: patch.author !== undefined ? String(patch.author).trim() : row.author,
    category: patch.category !== undefined ? String(patch.category).trim() : row.category,
    subcategory: patch.subcategory !== undefined ? String(patch.subcategory).trim() : row.subcategory,
    region: patch.region !== undefined ? String(patch.region).trim() : row.region,
    description: patch.description !== undefined ? String(patch.description).trim() : row.description,
    published: patch.published !== undefined ? (patch.published ? 1 : 0) : row.published,
    sort_order: patch.sortOrder !== undefined && Number.isFinite(Number(patch.sortOrder)) ? Math.round(Number(patch.sortOrder)) : row.sort_order,
  }
  db.prepare(`UPDATE books SET title = ?, author = ?, category = ?, subcategory = ?, region = ?, description = ?,
    published = ?, sort_order = ?, updated_at = ? WHERE id = ?`).run(
    next.title,
    next.author,
    next.category,
    next.subcategory,
    next.region,
    next.description,
    next.published,
    next.sort_order,
    nowIso(),
    id,
  )
  return getBookById(id)
}

export function deleteBookById(id: number): boolean {
  const db = useDb()
  const row = db.prepare('SELECT slug FROM books WHERE id = ?').get(id) as { slug: string } | undefined
  if (!row) return false
  db.prepare('DELETE FROM books WHERE id = ?').run(id)
  try {
    rmSync(join(mediaDir(), row.slug), { recursive: true, force: true })
  } catch {
    // 媒体清理失败不影响删除记录
  }
  return true
}

export function getAdminStats() {
  const db = useDb()
  const books = db.prepare('SELECT COUNT(*) AS c, SUM(published) AS p, SUM(word_count) AS w FROM books').get() as { c: number, p: number | null, w: number | null }
  const chapters = db.prepare('SELECT COUNT(*) AS c FROM chapters').get() as { c: number }
  return {
    books: Number(books.c || 0),
    published: Number(books.p || 0),
    words: Number(books.w || 0),
    chapters: Number(chapters.c || 0),
  }
}
