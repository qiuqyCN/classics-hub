export interface TocItem {
  idx: number
  title: string
  level: number
}

export interface BookSummary {
  id: number
  slug: string
  title: string
  author: string
  category: string
  categorySlug: string
  subcategory: string
  region: string
  description: string
  cover: string
  chapterCount: number
  wordCount: number
  published: boolean
  sortOrder: number
  updatedAt: string
}

export interface BookDetail extends BookSummary {
  sourcePath: string
  toc: TocItem[]
  createdAt: string
}

export interface CategoryGroup {
  name: string
  count: number
}

export interface CategoryInfo {
  name: string
  slug: string
  count: number
  groups: CategoryGroup[]
}

export interface LibraryResponse {
  categories: CategoryInfo[]
  books: BookSummary[]
  total: number
}

export interface ChapterNavItem {
  index: number
  title: string
}

export interface ChapterResponse {
  book: {
    slug: string
    title: string
    author: string
  }
  index: number
  total: number
  chapter: {
    title: string
    level: number
    html: string
  }
  prev: ChapterNavItem | null
  next: ChapterNavItem | null
  toc: TocItem[]
}
