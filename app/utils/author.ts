const AUTHOR_BADGE_CLASSES = [
  'bg-[#cdd8d0] text-[#3c5045]',
  'bg-[#d6dce8] text-[#3f4e66]',
  'bg-[#e2d9cd] text-[#5c4d3c]',
  'bg-[#d9d4e3] text-[#4e4560]',
  'bg-[#d4dfe2] text-[#3c5359]',
  'bg-[#e0d7d0] text-[#5a4a41]',
]

export function authorInitial(name: string): string {
  const trimmed = (name || '').trim()
  return trimmed ? trimmed.charAt(0) : '?'
}

export function authorBadgeClass(slug: string): string {
  let hash = 0
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0
  }
  return AUTHOR_BADGE_CLASSES[hash % AUTHOR_BADGE_CLASSES.length]!
}
