import { createLocalStore } from './useLocalStore'

export type ReaderTheme = 'paper' | 'sepia' | 'green' | 'dark'
export type ReaderFont = 'serif' | 'sans' | 'kai'

export interface ReaderSettings {
  theme: ReaderTheme
  fontSize: number
  lineHeight: number
  font: ReaderFont
  width: number
  paraGap: number
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  theme: 'paper',
  fontSize: 19,
  lineHeight: 1.95,
  font: 'serif',
  width: 760,
  paraGap: 0.9,
}

export const READER_FONT_STACKS: Record<ReaderFont, string> = {
  serif: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif',
  sans: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif',
  kai: '"Kaiti SC", "STKaiti", "KaiTi", "FangSong", serif',
}

export const READER_THEME_OPTIONS: { value: ReaderTheme, label: string, swatch: string, dot: string }[] = [
  { value: 'paper', label: '纸白', swatch: '#f8f5ee', dot: '#2c2a25' },
  { value: 'sepia', label: '米黄', swatch: '#f1e3c8', dot: '#43372a' },
  { value: 'green', label: '护眼', swatch: '#dfe8d8', dot: '#2f3a2c' },
  { value: 'dark', label: '夜间', swatch: '#17181a', dot: '#c9c6bf' },
]

const store = createLocalStore<ReaderSettings>('classics-hub:reader-settings:v1', () => ({ ...DEFAULT_READER_SETTINGS }))

export function useReaderSettings() {
  const { state, hydrate } = store

  function reset() {
    state.value = { ...DEFAULT_READER_SETTINGS }
  }

  return { settings: state, hydrate, reset }
}
