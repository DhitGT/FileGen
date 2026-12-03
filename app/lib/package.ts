import { catalog, defaults, estimate, memoryBytes, needsDisk, patterns, validate, type Category, type Settings } from './generation'

export const packageCategories = (Object.keys(catalog) as Category[])
  .sort((first, second) => catalog[first].label.localeCompare(catalog[second].label, 'id'))
export const maxPackageFiles = 100
export const packageSizeError = 'Ukuran total satu paket ZIP maksimal 64 MiB.'
export type PackagePreset = 'custom' | 'all' | Category
export type PackageMode = 'choose' | 'random' | 'all'

export interface PackageSize {
  amount: number
  unit: Settings['unit']
  duration: number
  width: number
  height: number
  characters: number
  rows: number
}
export interface PackageRow {
  id: number
  category: Category
  format: string
  extension: string
  count: number
  size: PackageSize
}
interface FormatChoice {
  category: Category
  format: string
}
export interface PackageDraft {
  preset: PackagePreset
  mode: PackageMode
  choice: string
  count: number
  randomSize: boolean
  sizes: Record<Category, PackageSize>
  rows: PackageRow[]
}
export interface PackageRequest {
  name: string
  files: Settings[]
}
export type CanUseFormat = (category: Category, format: string) => boolean

const defaultSize = (): PackageSize => ({ amount: 128, unit: 'KiB', duration: 1, width: 320, height: 180, characters: 1000, rows: 100 })
export const packageRow = (id: number, category: Category = 'binary'): PackageRow => ({
  id, category, format: catalog[category].formats[0]!, extension: defaults.extension, count: 1, size: defaultSize(),
})
export function createPackageDraft(): PackageDraft {
  return {
    preset: 'custom', mode: 'all', choice: '', count: 1, randomSize: false,
    sizes: { binary: defaultSize(), audio: defaultSize(), video: defaultSize(), image: defaultSize(), document: defaultSize(), dataset: defaultSize() },
    rows: [packageRow(0)],
  }
}

export const formatKey = ({ category, format }: FormatChoice) => category + ':' + format
export const packageFolder = (category: Category) => catalog[category].label.toLowerCase()
export function templateFormats(preset: PackagePreset, supported: CanUseFormat): FormatChoice[] {
  if (preset === 'custom') return []
  return (preset === 'all' ? packageCategories : [preset]).flatMap(category =>
    catalog[category].formats
      .filter(format => format !== 'Kustom' && supported(category, format))
      .map(format => ({ category, format })))
}

function settingsFor({ category, format }: FormatChoice, size: PackageSize, extension = defaults.extension): Settings {
  return {
    ...defaults, category, format, extension, pattern: patterns[category][0]!,
    amount: size.amount, unit: size.unit, duration: size.duration, videoDuration: size.duration,
    width: size.width, height: size.height, videoWidth: size.width, videoHeight: size.height,
    characters: size.characters, rows: size.rows,
  }
}

const randomSizes = [
  { amount: 32, duration: .5, width: 160, height: 90, characters: 250, rows: 25 },
  { amount: 128, duration: 1, width: 320, height: 180, characters: 1000, rows: 100 },
  { amount: 256, duration: 2, width: 640, height: 360, characters: 2500, rows: 250 },
] as const

interface FileGroup {
  choices: Settings[]
  count: number
}
export function planPackage(draft: PackageDraft, supported: CanUseFormat): { groups: FileGroup[], count: number, error: string | null } {
  const fail = (error: string) => ({ groups: [], count: 0, error })
  let groups: FileGroup[]
  if (draft.preset === 'custom') {
    if (draft.rows.some(({ category, format }) => !supported(category, format))) return fail('Pilih format yang tersedia di browser ini.')
    groups = draft.rows.map(row => ({ choices: [settingsFor(row, row.size, row.extension)], count: row.count }))
  } else {
    const formats = templateFormats(draft.preset, supported)
    const selected = draft.mode === 'choose' ? formats.filter(format => formatKey(format) === draft.choice) : formats
    if (!selected.length) return fail('Pilih format yang tersedia untuk template ini.')
    const choicesFor = (choice: FormatChoice) => draft.randomSize
      ? randomSizes.map(size => settingsFor(choice, { ...size, unit: 'KiB' }))
      : [settingsFor(choice, draft.sizes[choice.category])]
    groups = draft.mode === 'all'
      ? selected.map(choice => ({ choices: choicesFor(choice), count: draft.count }))
      : [{ choices: selected.flatMap(choicesFor), count: draft.count }]
  }
  const count = groups.reduce((sum, group) => sum + group.count, 0)
  if (groups.some(group => !Number.isInteger(group.count) || group.count < 1) || count < 1 || count > maxPackageFiles)
    return fail(`Masukkan jumlah antara 1 dan ${maxPackageFiles} file per paket.`)

  let knownBytes = 0
  for (const group of groups) {
    let largest = 0
    for (const settings of group.choices) {
      const error = validate(settings)
      if (error) return fail(`${settings.format} · ${error}`)
      if (needsDisk(settings)) return fail(packageSizeError)
      const exact = ['binary', 'audio'].includes(settings.category) ? estimate(settings) : null
      largest = Math.max(largest, exact ?? 0)
    }
    knownBytes += largest * group.count
  }
  if (knownBytes > memoryBytes) return fail(packageSizeError)
  return { groups, count, error: null }
}

export function packageRequest(groups: FileGroup[], name: string, random = Math.random): PackageRequest {
  const files: Settings[] = []
  for (const { choices, count } of groups) {
    for (let index = 0; index < count; index++) {
      files.push(choices[Math.floor(random() * choices.length)]!)
    }
  }
  files.sort((first, second) => packageFolder(first.category).localeCompare(packageFolder(second.category), 'id')
    || first.format.localeCompare(second.format, 'id'))
  return {
    name: name + '.zip',
    files: files.map((settings, index) => ({ ...settings, name: `${name}-${index + 1}-${settings.format.toLowerCase()}` })),
  }
}
