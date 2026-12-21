import { scanLibrary } from '../server/utils/importer'

const force = process.argv.includes('--force')

const result = await scanLibrary({ force })

const lines: string[] = []
lines.push(`扫描完成: 共 ${result.total} 本 | 新增 ${result.imported} | 更新 ${result.updated} | 跳过 ${result.skipped} | 失败 ${result.failed}`)
for (const item of result.results) {
  if (item.status === 'skipped') {
    lines.push(`- [跳过] ${item.file}`)
    continue
  }
  if (item.status === 'error') {
    lines.push(`- [失败] ${item.file} -> ${item.error}`)
    continue
  }
  const label = item.status === 'imported' ? '新增' : '更新'
  lines.push(`- [${label}] ${item.file} -> ${item.title} (${item.chapters} 章)`)
  for (const diag of item.diagnostics || []) {
    lines.push(`    诊断: ${diag}`)
  }
}
console.log(lines.join('\n'))
