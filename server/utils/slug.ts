import { pinyin } from 'pinyin-pro'

export function slugify(input: string): string {
  const text = (input || '').trim()
  if (!text) return 'book'
  const raw = /[\u3400-\u9fff]/.test(text)
    ? pinyin(text, { toneType: 'none', type: 'array' }).join('-')
    : text
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'book'
}
