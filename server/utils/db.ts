import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { dbPath } from './paths'
import { loadAuthorProfiles, parseAliases, profileFieldsForName, splitAuthorNames } from './author-profile'

let instance: DatabaseSync | null = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS authors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  era TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  aliases TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  subcategory TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  theme TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  source_path TEXT NOT NULL DEFAULT '',
  source_key TEXT NOT NULL UNIQUE,
  file_size INTEGER NOT NULL DEFAULT 0,
  file_mtime INTEGER NOT NULL DEFAULT 0,
  chapter_count INTEGER NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  level INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE(book_id, idx)
);

CREATE TABLE IF NOT EXISTS book_authors (
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'author',
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (book_id, author_id, role)
);

CREATE TABLE IF NOT EXISTS book_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  curator TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  is_published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS book_list_items (
  list_id INTEGER NOT NULL REFERENCES book_lists(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (list_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_chapters_book ON chapters(book_id, idx);
CREATE INDEX IF NOT EXISTS idx_books_published ON books(published, sort_order);
CREATE INDEX IF NOT EXISTS idx_book_authors_author ON book_authors(author_id, role);
CREATE INDEX IF NOT EXISTS idx_book_list_items_list ON book_list_items(list_id, sort_order);
`

const DEFAULT_BOOK_LISTS = [
  {
    slug: 'zhong-guo-gu-dian-zhang-hui-xiao-shuo',
    title: '中国古典章回小说精选',
    description: '从世情、英雄传奇到神魔想象，五部古典章回小说带你看明清小说的多样面貌。',
    curator: '名著库编辑部',
    sortOrder: 1,
    items: [
      { bookSlug: 'hong-lou-meng', note: '中国古典章回小说的巅峰，写尽世家繁华与幻灭。' },
      { bookSlug: 'jin-ping-mei', note: '明代世情小说的代表，细看晚明市井与人情。' },
      { bookSlug: 'shui-hu-zhuan', note: '一百零八位好汉聚义梁山，英雄传奇的集大成之作。' },
      { bookSlug: 'er-nv-ying-xiong-zhuan', note: '侠气与儿女情长并写，京味白话生动风趣。' },
      { bookSlug: 'feng-shen-yan-yi', note: '阐截二教斗法，神魔小说中的瑰丽想象。' },
    ],
  },
  {
    slug: 'ying-guo-wen-xue-jing-dian',
    title: '英国文学经典',
    description: '从勃朗特姐妹到狄更斯、奥斯丁与萨克雷，六部十九世纪英国小说勾勒出时代的人心与社会。',
    curator: '名著库编辑部',
    sortOrder: 2,
    items: [
      { bookSlug: 'jian-ai', note: '孤女简·爱在磨难中坚守自尊与独立，追求平等而纯粹的爱情。' },
      { bookSlug: 'shuang-cheng-ji', note: '伦敦与巴黎双城舞台，法国大革命洪流中的爱与牺牲。' },
      { bookSlug: 'yuan-da-qian-cheng', note: '孤儿匹普在虚幻的远大前程中经历迷惘与醒悟。' },
      { bookSlug: 'hu-xiao-shan-zhuang', note: '约克郡荒原上的爱恨纠葛，英国文学中最独特的爱情悲剧之一。' },
      { bookSlug: 'ao-man-yu-pian-jian', note: '伊丽莎白与达西在傲慢与偏见之间渐生情愫，机智风趣。' },
      { bookSlug: 'ming-li-chang', note: '冷峻诙谐地描摹十九世纪英国上流社会的虚荣与功利。' },
    ],
  },
  {
    slug: 'fa-guo-xian-shi-zhu-yi-jing-dian',
    title: '法国现实主义经典',
    description: '从司汤达的野心与爱情到雨果的苦难与救赎，两部法国小说照见十九世纪的社会与人心。',
    curator: '名著库编辑部',
    sortOrder: 3,
    items: [
      { bookSlug: 'hong-yu-hei', note: '木匠之子于连的野心与挣扎，法国批判现实主义的奠基之作。' },
      { bookSlug: 'bei-can-shi-jie', note: '冉·阿让一生行善却屡遭追捕，雨果笔下的苦难、不公与救赎。' },
    ],
  },
]

function seedBookLists(db: DatabaseSync) {
  const listCount = Number((db.prepare('SELECT COUNT(*) AS c FROM book_lists').get() as { c: number }).c || 0)
  if (listCount > 0) return
  const bookCount = Number((db.prepare('SELECT COUNT(*) AS c FROM books').get() as { c: number }).c || 0)
  if (!bookCount) return

  const now = nowIso()
  const insertList = db.prepare(`INSERT INTO book_lists (slug, title, description, curator, cover, is_published, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, '', 1, ?, ?, ?)`)
  const findBook = db.prepare('SELECT id FROM books WHERE slug = ?')
  const insertItem = db.prepare('INSERT OR IGNORE INTO book_list_items (list_id, book_id, note, sort_order) VALUES (?, ?, ?, ?)')

  db.exec('BEGIN')
  try {
    for (const list of DEFAULT_BOOK_LISTS) {
      const inserted = insertList.run(list.slug, list.title, list.description, list.curator, list.sortOrder, now, now)
      const listId = Number(inserted.lastInsertRowid)
      list.items.forEach((item, index) => {
        const book = findBook.get(item.bookSlug) as { id: number } | undefined
        if (book) insertItem.run(listId, book.id, item.note, index)
      })
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

interface CachedAuthor {
  id: number
  slug: string
  name: string
  aliases: string[]
}

function backfillAuthors(db: DatabaseSync) {
  const bookCount = Number((db.prepare('SELECT COUNT(*) AS c FROM books').get() as { c: number }).c || 0)
  if (!bookCount) return
  const relationCount = Number((db.prepare('SELECT COUNT(*) AS c FROM book_authors').get() as { c: number }).c || 0)
  if (relationCount > 0) return

  const books = db.prepare("SELECT id, author FROM books WHERE TRIM(author) != '' ORDER BY id").all() as unknown as { id: number, author: string }[]
  if (!books.length) return

  const profiles = loadAuthorProfiles()
  const cache: CachedAuthor[] = (db.prepare('SELECT id, slug, name, aliases FROM authors').all() as unknown as {
    id: number
    slug: string
    name: string
    aliases: string
  }[]).map(row => ({
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    aliases: parseAliases(row.aliases),
  }))

  const findCached = (name: string, preferredSlug: string) => cache.find(author => author.slug === preferredSlug || author.name === name || author.aliases.includes(name))
  const insertAuthor = db.prepare(`INSERT INTO authors (slug, name, country, era, bio, avatar, aliases, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`)
  const insertRelation = db.prepare("INSERT OR IGNORE INTO book_authors (book_id, author_id, role, position) VALUES (?, ?, 'author', ?)")
  const updateBookAuthor = db.prepare('UPDATE books SET author = ? WHERE id = ?')
  const now = nowIso()

  db.exec('BEGIN')
  try {
    for (const book of books) {
      const names = splitAuthorNames(book.author)
      const displayNames: string[] = []
      names.forEach((name, index) => {
        const fields = profileFieldsForName(name, profiles)
        let cached = findCached(fields.name, fields.preferredSlug) || findCached(name, fields.preferredSlug)
        if (!cached) {
          let slug = fields.preferredSlug
          let attempt = 2
          while (cache.some(author => author.slug === slug)) {
            slug = `${fields.preferredSlug}-${attempt++}`
          }
          const inserted = insertAuthor.run(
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
          cached = { id: Number(inserted.lastInsertRowid), slug, name: fields.name, aliases: fields.aliases }
          cache.push(cached)
        }
        insertRelation.run(book.id, cached.id, index)
        displayNames.push(cached.name)
      })
      if (displayNames.length) updateBookAuthor.run(displayNames.join('、'), book.id)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

function ensureBookColumns(db: DatabaseSync) {
  const columns = db.prepare('PRAGMA table_info(books)').all() as unknown as { name: string }[]
  if (!columns.some(column => column.name === 'theme')) {
    db.exec("ALTER TABLE books ADD COLUMN theme TEXT NOT NULL DEFAULT ''")
  }
}

export function useDb() {
  if (instance) return instance
  const file = dbPath()
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  ensureBookColumns(db)
  backfillAuthors(db)
  seedBookLists(db)
  instance = db
  return db
}

export function nowIso() {
  return new Date().toISOString()
}
