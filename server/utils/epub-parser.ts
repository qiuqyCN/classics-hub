import AdmZip from 'adm-zip'
import { XMLParser } from 'fast-xml-parser'
import * as cheerio from 'cheerio'
import { createHash } from 'node:crypto'
import { posix as p } from 'node:path'

export interface ParsedChapter {
  title: string
  level: number
  html: string
  wordCount: number
}

export interface ParsedImage {
  path: string
  data: Buffer
}

export interface ParsedBook {
  title: string
  author: string
  language: string
  publisher: string
  chapters: ParsedChapter[]
  images: ParsedImage[]
  cover: { data: Buffer; ext: string } | null
  wordCount: number
  diagnostics: string[]
}

interface ManifestItem {
  id: string
  href: string
  file: string
  mediaType: string
  properties: string
}

interface TocEntry {
  label: string
  file: string
  anchor: string
  level: number
}

interface RawChapter {
  title: string
  level: number
  anchor: string
  fragments: { docPath: string; html: string }[]
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  processEntities: true,
})

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'])
const DROP_TAGS = 'script, style, link, iframe, frame, frameset, object, embed, form, input, button, select, textarea, meta, base, audio, video, source, track, canvas, noscript, template'
const ALLOWED_ATTRS = new Set(['id', 'href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'dir', 'lang', 'datetime', 'cite', 'start', 'value', 'target', 'rel'])
const GENERIC_DOC_TITLES = /^(封面|版权|版权信息|版权页|目录|目\s*录|cover|table of contents|contents|书名页|扉页|nav|navigation|toc)$/i

function toArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

function nodeText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map(nodeText).filter(Boolean).join(' ')
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return nodeText(obj['#text'] ?? obj._ ?? '')
  }
  return ''
}

function decodeEntities(input: string): string {
  let out = input
  for (let round = 0; round < 2; round++) {
    out = out
      .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
  }
  return out
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function normalizeZipPath(value: string): string {
  return value.replace(/\\/g, '/').replace(/^\/+/, '')
}

function splitHref(href: string): [string, string] {
  const idx = href.indexOf('#')
  if (idx < 0) return [href, '']
  return [href.slice(0, idx), safeDecode(href.slice(idx + 1))]
}

function joinZipHref(baseFile: string, rawHref: string): { file: string; anchor: string } {
  const [filePart, anchor] = splitHref(rawHref.trim())
  if (!filePart) return { file: normalizeZipPath(baseFile), anchor }
  const dir = p.dirname(normalizeZipPath(baseFile))
  const joined = p.normalize(p.join(dir, safeDecode(filePart))).replace(/^\/+/, '')
  return { file: joined, anchor }
}

export function countWords(text: string): number {
  const cjkPattern = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g
  const cjk = (text.match(cjkPattern) || []).length
  const latin = (text.replace(cjkPattern, ' ').match(/[A-Za-z0-9]+/g) || []).length
  return cjk + latin
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u3000，。、；：！？·,.:;!?《》"'“”‘’（）()【】[\]—\-…]/g, '')
}

function cleanOpfTitle(raw: string): string {
  const text = decodeEntities(raw || '').trim()
  if (!text) return ''
  const cut = text.search(/[（(]/)
  if (cut > 0) {
    const inside = text.slice(cut)
    if (/[；;，,、]|版|全集|精选|套装|丛书|名著|名著导读|典藏|彩皮/.test(inside)) {
      return text.slice(0, cut).trim()
    }
  }
  return text
}

export function parseEpub(filePath: string, options: { slug: string }): ParsedBook {
  const diagnostics: string[] = []
  const zip = new AdmZip(filePath)
  const entryMap = new Map<string, AdmZip.IZipEntry>()
  const lowerMap = new Map<string, AdmZip.IZipEntry>()
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue
    const key = normalizeZipPath(entry.entryName)
    entryMap.set(key, entry)
    lowerMap.set(key.toLowerCase(), entry)
  }

  const findEntry = (path: string) => {
    const key = normalizeZipPath(path)
    return entryMap.get(key)
      || entryMap.get(safeDecode(key))
      || entryMap.get(encodeURI(safeDecode(key)))
      || lowerMap.get(key.toLowerCase())
      || lowerMap.get(safeDecode(key).toLowerCase())
  }

  const readEntryText = (entry: AdmZip.IZipEntry) => entry.getData().toString('utf8').replace(/^\uFEFF/, '')

  // 1. container.xml -> OPF
  const containerEntry = findEntry('META-INF/container.xml')
  if (!containerEntry) throw new Error('EPUB 缺少 META-INF/container.xml')
  const containerDoc = xmlParser.parse(readEntryText(containerEntry)) as any
  const rootfiles = toArray(containerDoc?.container?.rootfiles?.rootfile)
  const opfPathRaw = rootfiles[0]?.['@_full-path'] as string | undefined
  if (!opfPathRaw) throw new Error('EPUB 的 container.xml 未找到 OPF 路径')
  const opfEntry = findEntry(opfPathRaw)
  if (!opfEntry) throw new Error(`EPUB 内未找到 OPF 文件: ${opfPathRaw}`)
  const opfPath = normalizeZipPath(opfEntry.entryName)

  const pkg = xmlParser.parse(readEntryText(opfEntry)) as any
  const pkgNode = pkg?.package || pkg
  const metadata = pkgNode?.metadata || {}
  const manifestRaw = toArray(pkgNode?.manifest?.item)
  const spineRaw = toArray(pkgNode?.spine?.itemref)

  const manifestItems: ManifestItem[] = manifestRaw
    .filter((item: any) => item && item['@_id'] && item['@_href'])
    .map((item: any) => {
      const href = safeDecode(String(item['@_href']))
      return {
        id: String(item['@_id']),
        href,
        file: joinZipHref(opfPath, href).file,
        mediaType: String(item['@_media-type'] || ''),
        properties: String(item['@_properties'] || ''),
      }
    })
  const manifestById = new Map(manifestItems.map(item => [item.id, item]))

  const opfTitle = cleanOpfTitle(nodeText(metadata.title))
  const creators = toArray(metadata.creator)
    .map((c: any) => decodeEntities(nodeText(c)).trim())
    .filter(Boolean)
  const language = nodeText(metadata.language).trim()
  const publisher = decodeEntities(nodeText(metadata.publisher)).trim()

  // 2. Navigation (EPUB3 nav > EPUB2 ncx)
  let toc: TocEntry[] = []
  const navItem = manifestItems.find(item => item.properties.split(/\s+/).includes('nav'))
  if (navItem) {
    const navEntry = findEntry(navItem.file)
    if (navEntry) {
      const $ = cheerio.load(readEntryText(navEntry))
      const navEls = $('nav').toArray()
      const tocNav = navEls.find((el) => {
        const attribs = (el as any).attribs || {}
        return Object.entries(attribs).some(([k, v]) => /(^|:)type$/i.test(k) && String(v).toLowerCase() === 'toc')
      }) || navEls[0]
      if (tocNav) {
        const walkNavList = (listEl: any, level: number) => {
          $(listEl).children('li').each((_, li) => {
            const link = $(li).children('a').first()
            if (link.length) {
              const href = (link.attr('href') || '').trim()
              const label = link.text().replace(/\s+/g, ' ').trim()
              if (href && label) {
                const { file, anchor } = joinZipHref(navItem.file, href)
                toc.push({ label, file, anchor, level })
              }
            }
            const sub = $(li).children('ol, ul').first()
            if (sub.length) walkNavList(sub, level + 1)
          })
        }
        const topList = $(tocNav).children('ol, ul').first()
        if (topList.length) walkNavList(topList, 0)
      }
    }
  }

  if (!toc.length) {
    const ncxItem = manifestItems.find(item => item.mediaType === 'application/x-dtbncx+xml')
      || manifestById.get(String(pkgNode?.spine?.['@_toc'] || ''))
    const ncxEntry = ncxItem ? findEntry(ncxItem.file) : findEntry('toc.ncx')
    if (ncxEntry) {
      const ncxPath = normalizeZipPath(ncxEntry.entryName)
      const ncx = xmlParser.parse(readEntryText(ncxEntry)) as any
      const walkPoints = (points: any, level: number) => {
        for (const point of toArray(points)) {
          if (!point) continue
          const label = decodeEntities(nodeText(point?.navLabel?.text)).replace(/\s+/g, ' ').trim()
          const src = String(point?.content?.['@_src'] || '').trim()
          if (label && src) {
            const { file, anchor } = joinZipHref(ncxPath, src)
            toc.push({ label, file, anchor, level })
          }
          if (point?.navPoint) walkPoints(point.navPoint, level + 1)
        }
      }
      walkPoints(ncx?.ncx?.navMap?.navPoint, 0)
    }
  }

  // 3. Spine documents
  const spineDocs: string[] = []
  for (const ref of spineRaw) {
    if (!ref) continue
    if (String(ref['@_linear'] || '').toLowerCase() === 'no') continue
    const item = manifestById.get(String(ref['@_idref'] || ''))
    if (!item) continue
    if (item.properties.split(/\s+/).includes('nav')) continue
    if (!/html?$/i.test(item.file) && !item.mediaType.includes('html')) continue
    spineDocs.push(item.file)
  }
  if (!spineDocs.length) throw new Error('EPUB 中没有可读的正文文档')

  // group TOC entries by file
  const tocByFile = new Map<string, TocEntry[]>()
  for (const entry of toc) {
    const key = entry.file.toLowerCase()
    if (!tocByFile.has(key)) tocByFile.set(key, [])
    tocByFile.get(key)!.push(entry)
  }

  // 4. Build raw chapters from spine
  let rawChapters: RawChapter[] = []
  const mediaPrefix = `/media/${options.slug}`
  const readPrefix = `/read/${options.slug}`
  const images = new Map<string, ParsedImage>()

  const exportImage = (docPath: string, src: string): string | null => {
    if (!src) return null
    if (src.startsWith('data:')) return src
    if (/^(https?:)?\/\//i.test(src)) return null
    const { file } = joinZipHref(docPath, src)
    const entry = findEntry(file)
    if (!entry) return null
    const entryName = normalizeZipPath(entry.entryName)
    const ext = p.extname(entryName).toLowerCase()
    if (!IMAGE_EXT.has(ext)) return null
    const hash = createHash('sha1').update(entryName).digest('hex').slice(0, 16)
    const rel = `img/${hash}${ext}`
    if (!images.has(rel)) {
      try {
        images.set(rel, { path: rel, data: entry.getData() })
      } catch {
        return null
      }
    }
    return `${mediaPrefix}/${rel}`
  }

  const findDocEntry = (docPath: string) => {
    const entry = findEntry(docPath)
    if (!entry) return null
    return { entry, realPath: normalizeZipPath(entry.entryName) }
  }

  const docContents = new Map<string, { path: string; $: cheerio.CheerioAPI; body: any }>()
  const loadDoc = (docPath: string) => {
    const key = docPath.toLowerCase()
    if (docContents.has(key)) return docContents.get(key)!
    const found = findDocEntry(docPath)
    if (!found) return null
    const $ = cheerio.load(readEntryText(found.entry))
    const body = $('body').length ? $('body') : $('html').length ? $('html') : $.root()
    const doc = { path: found.realPath, $, body }
    docContents.set(key, doc)
    return doc
  }

  const splitByAnchors = (doc: { $: cheerio.CheerioAPI; body: any }, entries: TocEntry[]) => {
    const { $, body } = doc
    const idNodes = body.find('[id]').toArray()
    const idSet = new Set<string>()
    for (const node of idNodes) {
      const id = $(node).attr('id')
      if (id) idSet.add(id)
    }
    const resolved: { entry: TocEntry; anchor: string }[] = []
    const usedAnchors = new Set<string>()
    for (const entry of entries) {
      if (!entry.anchor || usedAnchors.has(entry.anchor)) continue
      if (idSet.has(entry.anchor)) {
        resolved.push({ entry, anchor: entry.anchor })
        usedAnchors.add(entry.anchor)
      }
    }
    if (!resolved.length) return null
    const buckets: string[][] = resolved.map(() => [])
    let current = 0
    const nodeHasAnchor = (node: any, anchor: string) => {
      if (!node || node.type !== 'tag') return false
      if (node.attribs?.id === anchor) return true
      return $(node).find('[id]').toArray().some(n => $(n).attr('id') === anchor)
    }
    for (const node of body.contents().toArray()) {
      while (current < resolved.length - 1 && nodeHasAnchor(node, resolved[current + 1].anchor)) {
        current++
      }
      const html = $.html(node)
      if (html) buckets[current].push(html)
    }
    return resolved
      .map((item, i) => ({ entry: item.entry, anchor: item.anchor, html: buckets[i].join('') }))
      .filter(seg => seg.html.trim().length > 0 || entries.length === 1)
  }

  const docTitle = (doc: { $: cheerio.CheerioAPI; body: any }) => {
    const titleTag = doc.$('title').first().text().replace(/\s+/g, ' ').trim()
    if (titleTag) return titleTag
    const heading = doc.body.find('h1, h2, h3, h4').first().text().replace(/\s+/g, ' ').trim()
    return heading
  }

  for (const docPath of spineDocs) {
    const doc = loadDoc(docPath)
    if (!doc) {
      diagnostics.push(`缺少正文文件: ${docPath}`)
      continue
    }
    const entries = tocByFile.get(docPath.toLowerCase()) || tocByFile.get(doc.path.toLowerCase()) || []
    if (entries.length) {
      const segments = splitByAnchors(doc, entries)
      if (segments) {
        for (const seg of segments) {
          rawChapters.push({
            title: seg.entry.label,
            level: seg.entry.level,
            anchor: seg.anchor,
            fragments: [{ docPath: doc.path, html: seg.html }],
          })
        }
      } else {
        rawChapters.push({
          title: entries[0]!.label,
          level: entries[0]!.level,
          anchor: '',
          fragments: [{ docPath: doc.path, html: doc.body.html() || '' }],
        })
      }
      continue
    }

    const text = doc.body.text().replace(/\s+/g, '')
    const imgCount = doc.body.find('img').length
    const title = docTitle(doc)
    if (text.length < 5 && imgCount > 0) {
      // 纯图片页（通常是封面或插图页），跳过
      continue
    }
    if (text.length < 1 && imgCount === 0) continue
    if (GENERIC_DOC_TITLES.test(title)) continue

    if (title) {
      rawChapters.push({
        title,
        level: 0,
        anchor: '',
        fragments: [{ docPath: doc.path, html: doc.body.html() || '' }],
      })
    } else if (rawChapters.length) {
      rawChapters[rawChapters.length - 1]!.fragments.push({ docPath: doc.path, html: doc.body.html() || '' })
    } else {
      rawChapters.push({
        title: '正文',
        level: 0,
        anchor: '',
        fragments: [{ docPath: doc.path, html: doc.body.html() || '' }],
      })
    }
  }

  // 过滤纯图片页（封面、折页、封底等）与版权页、目录页等版式页面
  const BOILERPLATE_TITLE = /^(总目录|目录|目\s*录|版权信息|版权页|制作信息|书名页|封面|封底|前折页|后折页|扉页|文前页)$/i
  const PROMO_TITLE = /(推荐词|书目)$/
  rawChapters = rawChapters.filter((chapter) => {
    const plain = chapter.fragments
      .map(f => f.html.replace(/<[^>]+>/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ''))
      .join('')
    if (!plain.length) return false
    const title = chapter.title.trim()
    if (BOILERPLATE_TITLE.test(title)) return false
    if (PROMO_TITLE.test(title) && plain.length < 800) return false
    return true
  })

  // 5. Chapter lookup maps for internal links
  const fileToChapter = new Map<string, number>()
  const anchorToChapter = new Map<string, number>()
  rawChapters.forEach((chapter, i) => {
    const idx = i + 1
    for (const fragment of chapter.fragments) {
      const key = fragment.docPath.toLowerCase()
      if (!fileToChapter.has(key)) fileToChapter.set(key, idx)
      if (chapter.anchor) anchorToChapter.set(`${key}#${chapter.anchor}`, idx)
    }
  })
  const lookupChapter = (file: string, anchor: string) => {
    const key = file.toLowerCase()
    if (anchor) {
      const found = anchorToChapter.get(`${key}#${anchor}`)
      if (found) return found
      const decoded = anchorToChapter.get(`${key}#${safeDecode(anchor)}`)
      if (decoded) return decoded
    }
    return fileToChapter.get(key) || null
  }

  // 6. Sanitize + rewrite each fragment
  const processFragment = (docPath: string, html: string, chapterIdx: number, chapterTitle: string) => {
    const $ = cheerio.load(`<div id="__root">${html}</div>`)
    const root = $('#__root')

    root.find(DROP_TAGS).remove()

    root.find('img').each((_, el) => {
      const $img = $(el)
      const src = ($img.attr('src') || '').trim()
      const next = exportImage(docPath, src)
      if (!next) {
        $img.remove()
        return
      }
      $img.attr('src', next)
      $img.attr('loading', 'lazy')
    })

    root.find('a[href]').each((_, el) => {
      const $a = $(el)
      const href = ($a.attr('href') || '').trim()
      if (!href) return
      if (href.startsWith('#')) return
      if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
        $a.attr('target', '_blank')
        $a.attr('rel', 'noopener noreferrer nofollow')
        return
      }
      const { file, anchor } = joinZipHref(docPath, href)
      const target = lookupChapter(file, anchor)
      if (!target) {
        $a.replaceWith($a.contents())
        return
      }
      if (target === chapterIdx) {
        $a.attr('href', anchor ? `#${anchor}` : '#')
      } else {
        $a.attr('href', `${readPrefix}/${target}${anchor ? `#${anchor}` : ''}`)
      }
    })

    root.find('*').each((_, el) => {
      const attribs = (el as any).attribs as Record<string, string> | undefined
      if (!attribs) return
      for (const name of Object.keys(attribs)) {
        if (name === 'loading') continue
        if (!ALLOWED_ATTRS.has(name)) {
          $(el).removeAttr(name)
        }
      }
    })

    // 去掉没有意义的空 span
    root.find('span').each((_, el) => {
      const $span = $(el)
      const attrs = (el as any).attribs || {}
      if (Object.keys(attrs).length === 0) {
        $span.replaceWith($span.contents())
      }
    })
    root.find('p:empty, div:empty').remove()

    // 去除与章节标题重复的首个标题，避免阅读页重复
    const firstHeading = root.find('h1, h2, h3, h4, h5').first()
    if (firstHeading.length && chapterTitle) {
      if (normalizeForMatch(firstHeading.text()) === normalizeForMatch(chapterTitle)) {
        firstHeading.remove()
      }
    }

    return (root.html() || '').trim()
  }

  const chapters: ParsedChapter[] = []
  rawChapters.forEach((raw, i) => {
    const idx = i + 1
    const pieces: string[] = []
    for (const fragment of raw.fragments) {
      const processed = processFragment(fragment.docPath, fragment.html, idx, raw.title)
      if (processed) pieces.push(processed)
    }
    const html = pieces.join('\n')
    const $chapter = cheerio.load(`<div id="__c">${html}</div>`)
    const text = $chapter('#__c').text()
    const wordCount = countWords(text)
    const hasImage = html.includes('<img')
    if (wordCount === 0 && !hasImage) return
    chapters.push({
      title: raw.title.replace(/\s+/g, ' ').trim() || `第 ${idx} 节`,
      level: Math.max(0, raw.level),
      html,
      wordCount,
    })
  })

  if (!chapters.length) throw new Error('未能从 EPUB 中解析出任何章节')

  // 7. Cover
  let cover: ParsedBook['cover'] = null
  const coverCandidates: string[] = []
  const metas = toArray(metadata.meta)
  for (const meta of metas) {
    if (meta && meta['@_name'] === 'cover' && meta['@_content']) {
      const item = manifestById.get(String(meta['@_content']))
      if (item) coverCandidates.push(item.file)
    }
  }
  for (const item of manifestItems) {
    if (item.properties.split(/\s+/).includes('cover-image')) coverCandidates.push(item.file)
  }
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue
    const name = normalizeZipPath(entry.entryName)
    const ext = p.extname(name).toLowerCase()
    if (IMAGE_EXT.has(ext) && /cover|封面/i.test(name)) coverCandidates.push(name)
  }
  for (const candidate of coverCandidates) {
    const entry = findEntry(candidate)
    if (!entry) continue
    const name = normalizeZipPath(entry.entryName)
    const ext = p.extname(name).toLowerCase() || '.jpg'
    if (!IMAGE_EXT.has(ext)) continue
    try {
      const data = entry.getData()
      if (data.length > 0) {
        cover = { data, ext }
        break
      }
    } catch {
      // try next
    }
  }

  const wordCount = chapters.reduce((sum, ch) => sum + ch.wordCount, 0)
  const imageList = [...images.values()]

  return {
    title: cleanOpfTitle(opfTitle),
    author: creators[0] || '',
    language,
    publisher,
    chapters,
    images: imageList,
    cover,
    wordCount,
    diagnostics,
  }
}
