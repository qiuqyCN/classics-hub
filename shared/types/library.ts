export interface TocItem {
  idx: number
  title: string
  level: number
}

export interface AuthorRef {
  id: number
  slug: string
  name: string
}

export interface AuthorInput {
  id?: number
  name?: string
}

export interface AuthorBookRef {
  slug: string
  title: string
  cover: string
}

export interface AuthorSummary {
  id: number
  slug: string
  name: string
  country: string
  era: string
  bio: string
  avatar: string
  aliases: string[]
  letter: string
  bookCount: number
  chapterCount: number
  wordCount: number
  representativeBook: AuthorBookRef | null
}

export interface AuthorDetail extends AuthorSummary {
  books: BookSummary[]
}

export interface AuthorLetterFacet {
  letter: string
  count: number
}

export interface AuthorListResponse {
  items: AuthorSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  facets: {
    countries: FacetOption[]
    letters: AuthorLetterFacet[]
  }
  stats: {
    authors: number
    books: number
  }
}

export interface BookSummary {
  id: number
  slug: string
  title: string
  author: string
  authors: AuthorRef[]
  category: string
  categorySlug: string
  subcategory: string
  region: string
  theme: string
  description: string
  cover: string
  chapterCount: number
  wordCount: number
  published: boolean
  sortOrder: number
  updatedAt: string
}

export interface BookListBrief {
  slug: string
  title: string
}

export interface BookDetail extends BookSummary {
  sourcePath: string
  toc: TocItem[]
  lists: BookListBrief[]
  createdAt: string
}

export interface BookListPreviewBook {
  slug: string
  title: string
  cover: string
}

export interface BookListSummary {
  id: number
  slug: string
  title: string
  description: string
  curator: string
  cover: string
  bookCount: number
  previewBooks: BookListPreviewBook[]
  updatedAt: string
}

export interface BookListIndexResponse {
  items: BookListSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface BookListItemDetail {
  position: number
  note: string
  book: BookSummary
}

export interface BookListDetail extends BookListSummary {
  items: BookListItemDetail[]
}

export interface AdminBookListSummary extends BookListSummary {
  published: boolean
  sortOrder: number
}

export interface AdminBookListDetail extends BookListDetail {
  published: boolean
  sortOrder: number
}

export interface AdminBookListsResponse {
  lists: AdminBookListSummary[]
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

export interface FacetOption {
  name: string
  slug: string
  count: number
}

export interface LibraryFacets {
  categories: FacetOption[]
  subcategories: FacetOption[]
  regions: FacetOption[]
  themes: FacetOption[]
  authors: FacetOption[]
}

export interface LibraryStats {
  books: number
  chapters: number
  words: number
}

export interface LibraryFilters {
  category: string
  subs: string[]
  regions: string[]
  themes: string[]
  authors: string[]
  status: string
}

export interface LibraryBooksResponse {
  items: BookSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  facets: LibraryFacets
  stats: LibraryStats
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
