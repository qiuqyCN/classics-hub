export type BookReadingStatus = 'unread' | 'reading' | 'finished'

export interface ProgressLike {
  chapterIndex: number
  percent: number
  totalChapters?: number
}

export function getBookPercent(progress?: ProgressLike | null): number {
  if (!progress) return 0
  const total = progress.totalChapters || 0
  if (!total) return 0
  const chapter = Math.max(1, progress.chapterIndex)
  const within = Math.min(1, Math.max(0, progress.percent || 0))
  return Math.min(1, ((chapter - 1) + within) / total)
}

export function getBookReadingStatus(progress?: ProgressLike | null): BookReadingStatus {
  if (!progress) return 'unread'
  const total = progress.totalChapters || 0
  if (total && progress.chapterIndex >= total && (progress.percent || 0) >= 0.98) {
    return 'finished'
  }
  return 'reading'
}
