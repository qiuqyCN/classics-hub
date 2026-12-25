import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join, relative, resolve } from 'node:path'
import sharp from 'sharp'
import { booksSourceDir, dataDir, mediaDir, overridesPath, uploadsDir } from './paths'
import { parseEpub } from './epub-parser'
import { slugify } from './slug'
import { nowIso, useDb } from './db'
import { syncBookAuthors } from './authors'

export interface BookOverride {
  title?: string
  author?: string
  category?: string
  subcategory?: string
  region?: string
  theme?: string
  description?: string
  slug?: string
}

export interface OverridesFile {
  books: Record<string, BookOverride>
}

export interface ImportResult {
  status: 'imported' | 'updated'
  id: number
  slug: string
  title: string
  author: string
  chapterCount: number
  imageCount: number
  wordCount: number
  diagnostics: string[]
}

export interface ScanItemResult {
  file: string
  status: 'imported' | 'updated' | 'skipped' | 'error'
  title?: string
  slug?: string
  chapters?: number
  error?: string
  diagnostics?: string[]
}

export interface ScanResult {
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
  results: ScanItemResult[]
}

export function loadOverrides(): OverridesFile {
  try {
    if (!existsSync(overridesPath())) return { books: {} }
    const raw = JSON.parse(readFileSync(overridesPath(), 'utf8'))
    return { books: raw?.books || {} }
  } catch {
    return { books: {} }
  }
}

function stripNumericPrefix(name: string): string {
  return name.replace(/^\d+\s*[-_、.．]\s*/, '').trim()
}

export function derivePathMeta(relPath: string) {
  const normalized = relPath.replace(/\\/g, '/')
  const parts = normalized.split('/').filter(Boolean)
  const fileName = parts[parts.length - 1] || ''
  const dirs = parts.slice(0, -1).map(stripNumericPrefix).filter(Boolean)
  let authorDir = ''
  let hierarchy = dirs
  if (dirs.length >= 2) {
    authorDir = dirs[dirs.length - 1]!
    hierarchy = dirs.slice(0, -1)
  }
  const category = hierarchy[0] || ''
  const subcategory = hierarchy[1] || ''
  const third = hierarchy[2] || ''
  const isForeignNovel = category === '小说' && subcategory === '外国小说'
  const region = isForeignNovel ? third.replace(/小说$/, '') : ''
  const theme = third && !isForeignNovel ? third : ''
  const title = fileName.replace(/\.epub$/i, '').trim()
  return { title, authorDir, category, subcategory, region, theme }
}

function uniqueSlug(base: string, excludeId?: number) {
  const db = useDb()
  let candidate = slugify(base)
  let suffix = 2
  while (true) {
    const row = excludeId
      ? db.prepare('SELECT id FROM books WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM books WHERE slug = ?').get(candidate)
    if (!row) return candidate
    candidate = `${slugify(base)}-${suffix++}`
  }
}

interface ImportSource {
  filePath: string
  sourceKey: string
  relPath: string
  override: BookOverride
}

async function importEpubInternal(source: ImportSource): Promise<ImportResult> {
  const db = useDb()
  const existing = db.prepare('SELECT id, slug, description, published, sort_order FROM books WHERE source_key = ?').get(source.sourceKey) as
    | { id: number, slug: string, description: string, published: number, sort_order: number }
    | undefined

  const pathMeta = derivePathMeta(source.relPath)
  const stat = statSync(source.filePath)
  const override = source.override || {}

  const title = (override.title || pathMeta.title || '').trim() || '未命名书籍'
  const authorFromDir = pathMeta.authorDir && pathMeta.authorDir !== pathMeta.category ? pathMeta.authorDir : ''
  const author = (override.author || authorFromDir || '').trim()
  const category = (override.category ?? pathMeta.category).trim()
  const subcategory = (override.subcategory ?? pathMeta.subcategory).trim()
  const region = (override.region ?? pathMeta.region).trim()
  const theme = (override.theme ?? pathMeta.theme).trim()
  const description = (override.description ?? existing?.description ?? '').trim()

  const slug = existing?.slug || uniqueSlug(override.slug || title, existing?.id)
  const parsed = parseEpub(source.filePath, { slug })
  const finalTitle = title === '未命名书籍' && parsed.title ? parsed.title : title
  const finalAuthor = author || parsed.author

  const mediaRoot = join(mediaDir(), slug)
  rmSync(mediaRoot, { recursive: true, force: true })
  mkdirSync(mediaRoot, { recursive: true })

  for (const image of parsed.images) {
    const dest = join(mediaRoot, image.path)
    mkdirSync(join(dest, '..'), { recursive: true })
    writeFileSync(dest, image.data)
  }

  let cover = ''
  if (parsed.cover) {
    try {
      await sharp(parsed.cover.data)
        .rotate()
        .resize(600, 900, { fit: 'cover', position: 'centre' })
        .webp({ quality: 82 })
        .toFile(join(mediaRoot, 'cover.webp'))
      cover = `/media/${slug}/cover.webp`
    } catch (err) {
      parsed.diagnostics.push(`封面处理失败: ${(err as Error).message}`)
    }
  }

  const now = nowIso()
  db.exec('BEGIN')
  try {
    let bookId: number
    if (existing) {
      db.prepare(`UPDATE books SET
        title = ?, author = ?, category = ?, subcategory = ?, region = ?, theme = ?, description = ?, cover = ?,
        source_path = ?, file_size = ?, file_mtime = ?, chapter_count = ?, word_count = ?, updated_at = ?
        WHERE id = ?`).run(
        finalTitle,
        finalAuthor,
        category,
        subcategory,
        region,
        theme,
        description,
        cover,
        source.filePath,
        stat.size,
        Math.round(stat.mtimeMs),
        parsed.chapters.length,
        parsed.wordCount,
        now,
        existing.id,
      )
      bookId = existing.id
      db.prepare('DELETE FROM chapters WHERE book_id = ?').run(bookId)
    } else {
      const insert = db.prepare(`INSERT INTO books
        (slug, title, author, category, subcategory, region, theme, description, cover, source_path, source_key,
         file_size, file_mtime, chapter_count, word_count, published, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        slug,
        finalTitle,
        finalAuthor,
        category,
        subcategory,
        region,
        theme,
        description,
        cover,
        source.filePath,
        source.sourceKey,
        stat.size,
        Math.round(stat.mtimeMs),
        parsed.chapters.length,
        parsed.wordCount,
        1,
        0,
        now,
        now,
      )
      bookId = Number(insert.lastInsertRowid)
    }

    const insertChapter = db.prepare('INSERT INTO chapters (book_id, idx, level, title, html, word_count) VALUES (?, ?, ?, ?, ?, ?)')
    parsed.chapters.forEach((chapter, i) => {
      insertChapter.run(bookId, i + 1, chapter.level, chapter.title, chapter.html, chapter.wordCount)
    })
    const authorNames = syncBookAuthors(bookId, finalAuthor ? [finalAuthor] : [], db)
    db.exec('COMMIT')

    return {
      status: existing ? 'updated' : 'imported',
      id: bookId,
      slug,
      title: finalTitle,
      author: authorNames.join('、') || finalAuthor,
      chapterCount: parsed.chapters.length,
      imageCount: parsed.images.length,
      wordCount: parsed.wordCount,
      diagnostics: parsed.diagnostics,
    }
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

function walkEpubs(dir: string, base = dir): string[] {
  const out: string[] = []
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    let stats
    try {
      stats = statSync(full)
    } catch {
      continue
    }
    if (stats.isDirectory()) {
      out.push(...walkEpubs(full, base))
    } else if (stats.isFile() && /\.epub$/i.test(name)) {
      out.push(relative(base, full).replace(/\\/g, '/'))
    }
  }
  return out.sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
}

export async function scanLibrary(options: { force?: boolean } = {}): Promise<ScanResult> {
  const db = useDb()
  const sourceDir = booksSourceDir()
  const overrides = loadOverrides()
  const files = walkEpubs(sourceDir)
  const result: ScanResult = { total: files.length, imported: 0, updated: 0, skipped: 0, failed: 0, results: [] }

  for (const relPath of files) {
    const existing = db.prepare('SELECT id FROM books WHERE source_key = ?').get(relPath)
    if (existing && !options.force) {
      result.skipped++
      result.results.push({ file: relPath, status: 'skipped' })
      continue
    }
    try {
      const imported = await importEpubInternal({
        filePath: resolve(sourceDir, relPath),
        sourceKey: relPath,
        relPath,
        override: overrides.books[relPath] || {},
      })
      if (imported.status === 'imported') result.imported++
      else result.updated++
      result.results.push({
        file: relPath,
        status: imported.status,
        title: imported.title,
        slug: imported.slug,
        chapters: imported.chapterCount,
        diagnostics: imported.diagnostics.length ? imported.diagnostics : undefined,
      })
    } catch (err) {
      result.failed++
      result.results.push({ file: relPath, status: 'error', error: (err as Error).message })
    }
  }
  return result
}

export async function reimportBookById(id: number): Promise<ImportResult> {
  const db = useDb()
  const row = db.prepare('SELECT source_key, source_path FROM books WHERE id = ?').get(id) as
    | { source_key: string, source_path: string }
    | undefined
  if (!row) throw new Error('书籍不存在')
  if (!row.source_path || !existsSync(row.source_path)) throw new Error(`源文件不存在: ${row.source_path}`)
  const overrides = loadOverrides()
  const relPath = row.source_key.startsWith('upload:')
    ? basename(row.source_path)
    : row.source_key
  return importEpubInternal({
    filePath: row.source_path,
    sourceKey: row.source_key,
    relPath,
    override: overrides.books[relPath] || overrides.books[row.source_key] || {},
  })
}

export function saveUploadedEpub(fileName: string, data: Buffer): { storedPath: string, originalName: string } {
  const dir = uploadsDir()
  mkdirSync(dir, { recursive: true })
  const safeOriginal = basename(fileName || 'book.epub')
  const stem = safeOriginal.replace(/\.epub$/i, '')
  const storedName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.epub`
  const storedPath = join(dir, storedName)
  writeFileSync(storedPath, data)
  return { storedPath, originalName: stem ? `${stem}${extname(safeOriginal) || '.epub'}` : 'book.epub' }
}

export async function importUploadedEpub(storedPath: string, originalName: string): Promise<ImportResult> {
  return importEpubInternal({
    filePath: storedPath,
    sourceKey: `upload:${basename(storedPath)}`,
    relPath: originalName,
    override: {},
  })
}

export function reportUploadsDir() {
  return join(dataDir(), 'uploads')
}
