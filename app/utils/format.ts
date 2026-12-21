export function formatWordCount(count: number): string {
  if (!count) return '0 字'
  if (count >= 10000) {
    return `${(count / 10000).toFixed(1).replace(/\.0$/, '')} 万字`
  }
  return `${count} 字`
}

export function formatDate(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
