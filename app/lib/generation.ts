export type Category = 'binary' | 'audio' | 'video' | 'image' | 'document' | 'dataset'
export type Stage = 'idle' | 'validating' | 'generating' | 'encoding' | 'verifying' | 'completed' | 'failed' | 'cancelled'
export type Unit = keyof typeof units

export const units = { B: 1, KB: 1000, MB: 1000000, GB: 1000000000, TB: 1000000000000, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 }
export const memoryBytes = 64 * units.MiB
export const uint32Max = 0xffffffff
export const maxRows = Math.floor(Number.MAX_SAFE_INTEGER / 2048)
export const maxDocumentCharacters = Math.floor(Number.MAX_SAFE_INTEGER / 8)
export const nativeImages = ['PNG', 'JPEG', 'JPG', 'WebP', 'AVIF']
export const videoFormats = ['WebM', 'MP4', 'AVI', 'MOV', 'MKV']
const compressedAudioRates: Record<string, number> = { MP3: 44100, M4A: 48000, AMR: 8000, OGG: 48000 }
export const compressedAudioRate = (format: string): number | undefined => compressedAudioRates[format]
export const audioChannelCount = (s: Settings) => s.format === 'AMR' ? 1 : s.channels
export const compressedAudioDuration = 300
export const videoRates = [15, 24, 30]
export const videoLimits = { width: 1920, height: 1080, duration: 30 }
export const catalog = {
  binary: { label: 'Biner', icon: 'binary', formats: ['BIN', 'DAT', 'RAW', 'IMG', 'DMP', 'BLOB', 'PAD', 'Kustom'] },
  audio: { label: 'Audio', icon: 'audio-lines', formats: ['WAV', 'RF64', 'AIFF', 'AU', 'MP3', 'M4A', 'AMR', 'OGG'] },
  video: { label: 'Video', icon: 'video', formats: videoFormats },
  image: { label: 'Gambar', icon: 'image', formats: ['PNG', 'JPEG', 'JPG', 'WebP', 'GIF', 'BMP', 'HEIC', 'SVG', 'TIFF', 'AVIF'] },
  document: { label: 'Dokumen', icon: 'file-text', formats: ['TXT', 'MD', 'RTF', 'HTML', 'PDF', 'DOCX'] },
  dataset: { label: 'Dataset', icon: 'table-2', formats: ['CSV', 'TSV', 'JSON', 'JSONL', 'XML', 'SQL'] },
}
export const patterns: Record<Category, string[]> = {
  binary: ['Nol', 'Acak', 'Berulang', 'Hex kustom'],
  audio: ['Hening', 'Sinus', 'Persegi', 'Segitiga', 'Noise putih', 'Noise merah muda', 'Noise cokelat', 'Sweep', 'Beep', 'Uji stereo'],
  video: ['Bilah warna', 'Kotak bergerak', 'Warna solid'],
  image: ['Kotak-kotak', 'Warna solid', 'Gradasi', 'Noise', 'Geometris', 'Teks', 'Label resolusi'],
  document: ['Lorem ipsum', 'Teks kustom', 'Kosong'],
  dataset: ['Data sintetis'],
}
export const mimeTypes: Record<string, string> = {
  WAV: 'audio/wav', RF64: 'audio/wav', AIFF: 'audio/aiff', AU: 'audio/basic',
  MP3: 'audio/mpeg', M4A: 'audio/mp4', AMR: 'audio/amr', OGG: 'audio/ogg',
  WebM: 'video/webm', MP4: 'video/mp4', AVI: 'video/x-msvideo', MOV: 'video/quicktime', MKV: 'video/x-matroska',
  PNG: 'image/png', JPEG: 'image/jpeg', JPG: 'image/jpeg', WebP: 'image/webp', AVIF: 'image/avif',
  HEIC: 'image/heic', TIFF: 'image/tiff',
  GIF: 'image/gif', BMP: 'image/bmp', SVG: 'image/svg+xml',
  TXT: 'text/plain', MD: 'text/markdown', RTF: 'application/rtf', HTML: 'text/html',
  PDF: 'application/pdf', DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  CSV: 'text/csv', TSV: 'text/tab-separated-values', JSON: 'application/json',
  JSONL: 'application/x-ndjson', XML: 'application/xml', SQL: 'application/sql',
}
export const mimeFor = (format: string) => mimeTypes[format] ?? 'application/octet-stream'
const columnNames = ['id', 'nama', 'email', 'aktif', 'tanggal', 'nilai', 'url', 'kategori', 'uuid']
export const datasetHeaders = (columns: number) => Array.from({ length: columns }, (_, i) => columnNames[i] ?? `kolom_${i + 1}`)

export interface Settings {
  category: Category
  format: string
  name: string
  extension: string
  pattern: string
  amount: number
  unit: Unit
  hex: string
  seed: string
  duration: number
  videoDuration: number
  videoWidth: number
  videoHeight: number
  videoColor: string
  fps: number
  rate: number
  channels: number
  depth: number
  frequency: number
  volume: number
  title: string
  width: number
  height: number
  quality: number
  color: string
  transparent: boolean
  text: string
  characters: number
  rows: number
  columns: number
  nulls: number
  duplicates: number
}
export const defaults: Settings = {
  category: 'binary', format: 'BIN', name: 'dummy-file', extension: 'test',
  pattern: 'Nol', amount: 10, unit: 'MB', hex: 'CA FE', seed: 'filegen',
  duration: 5, rate: 44100, channels: 2, depth: 16, frequency: 440, volume: 30, title: '',
  videoDuration: 5, videoWidth: 1280, videoHeight: 720, videoColor: '#7c59bf', fps: 24,
  width: 1280, height: 720, quality: 90, color: '#7c59bf', transparent: false,
  text: 'File dummy dari FileGen Office.', characters: 1000,
  rows: 1000, columns: 5, nulls: 0, duplicates: 0,
}
export interface Inspection {
  filename: string
  entries?: { filename: string, size: number }[]
  mime: string
  signature: string
  size: number
  target: number | null
  sha256: string
  elapsed: number
  duration?: number
  width?: number
  height?: number
  bitrate?: number
  codec?: string
  fps?: number
  title?: string
  waveform?: number[]
  preview?: string
  table?: string[][]
  pages?: number
  rows?: number
  hex: string
  blob: Blob
}
export interface JobEvent {
  id: string
  stage: Stage
  progress: number | null
  completedUnits?: number
  package?: boolean
  result?: Inspection
  error?: string
}

export const lorem = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer vitae risus sed lorem egestas gravida. '
export const frames = (s: Settings) => Math.round(s.duration * s.rate)
export const videoFrames = (s: Settings) => Math.round(s.videoDuration * s.fps)
export const wavDataSize = (s: Settings) => frames(s) * s.channels * s.depth / 8
export function audioHeaderSize(s: Settings) {
  const length = new TextEncoder().encode(s.title.trim()).length
  const even = (n: number) => n + n % 2
  if (s.format === 'AIFF') return 54 + (length ? 8 + even(length) : 0)
  if (s.format === 'AU') return 24 + Math.max(8, Math.ceil((length + 1) / 8) * 8)
  return 44 + (s.format === 'RF64' ? 36 : 0) + (length ? 20 + even(length + 1) : 0)
}
export function audioSize(s: Settings) {
  const payload = wavDataSize(s)
  return audioHeaderSize(s) + payload + (s.format === 'AU' ? 0 : payload % 2)
}
export function targetBytes(s: Settings) {
  if (!Number.isFinite(s.amount)) return NaN
  const bytes = s.amount * units[s.unit]
  const nearest = Math.round(bytes)
  return Math.abs(bytes - nearest) <= Math.abs(bytes) * Number.EPSILON ? nearest : bytes
}
export function estimate(s: Settings): number | null {
  switch (s.category) {
    case 'binary': return targetBytes(s)
    case 'audio': return compressedAudioRate(s.format) ? null : audioSize(s)
    case 'document':
      if (s.format !== 'TXT' && s.format !== 'MD') return null
      if (s.pattern === 'Kosong') return 0
      return s.pattern === 'Teks kustom' ? new TextEncoder().encode(s.text).length : s.characters
    case 'dataset': {
      const lengths = [String(Math.max(1, s.rows)).length, 11, 18 + String(s.rows).length, 5, 10, 5, 26 + String(s.rows).length, 5, 36]
      const expected = lengths.slice(1, s.columns).reduce((sum, n) => sum + n, Math.max(0, s.columns - lengths.length) * 5)
      const base = lengths[0]! + expected * (1 - s.nulls / 100) + s.columns + 1
      const overhead = ['CSV', 'TSV'].includes(s.format) ? 0 : s.format === 'XML' ? s.columns * 19 : s.format === 'SQL' ? 44 + s.columns * 3 : s.columns * 13
      return s.rows * (base + overhead) + s.columns * 7
    }
    default: return null
  }
}
export function needsDisk(s: Settings) {
  if (s.category === 'binary' || s.category === 'audio') return (estimate(s) ?? 0) > memoryBytes
  if (s.category === 'dataset') {
    const digits = String(Math.max(1, s.rows)).length
    const longestValues = [digits, 12, 18 + digits, 5, 10, 6, 28 + digits, 5, 36]
    const worstRow = datasetHeaders(s.columns).reduce((sum, name, i) => {
      const syntax = s.format === 'XML' ? 2 * name.length + 5
        : ['JSON', 'JSONL'].includes(s.format) ? name.length + 6 : s.format === 'SQL' ? 4 : 1
      return sum + (longestValues[i] ?? 5) + syntax
    }, s.format === 'SQL' ? 40 : 16)
    return s.rows * worstRow + 4096 > memoryBytes
  }
  return s.category === 'document' && s.pattern === 'Lorem ipsum' && !['PDF', 'DOCX'].includes(s.format) && s.characters + 256 > memoryBytes
}
export function diskBytes(s: Settings) {
  if (s.category === 'binary' || s.category === 'audio') return estimate(s)
  if (s.category === 'document' && s.pattern === 'Lorem ipsum') return s.characters
  return null
}
export function filename(s: Settings) {
  const ext = (s.format === 'Kustom' ? s.extension.trim() : s.format === 'RF64' ? 'WAV' : s.format).toLowerCase().replace(/^\./, '')
  const base = s.name.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '')
  const stem = base.toLowerCase().endsWith('.' + ext) ? base.slice(0, -ext.length - 1) : base
  return (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem) ? '_' : '') + (stem || 'dummy-file') + '.' + ext
}
export const automaticName = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 13)}`
export function validate(s: Settings): string | null {
  const between = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max
  const integer = (n: number, min: number, max: number) => Number.isInteger(n) && between(n, min, max)
  if (!catalog[s.category]?.formats.includes(s.format) || !patterns[s.category].includes(s.pattern)) return 'Format atau konten tidak didukung.'
  if (!s.name.trim() || s.name.length > 96) return 'Isi nama file dengan 1–96 karakter.'
  if (s.category === 'binary') {
    const ext = s.extension.trim().replace(/^\./, '')
    if (s.format === 'Kustom' && (!/^[a-z\d][a-z\d_-]{0,31}$/i.test(ext) || /^(exe|com|bat|cmd|msi|msp|ps1|sh|scr|vbs|js|mjs|cjs|hta|html?|svg|jar|dll|lnk|reg|wsf|vbe|jse|pif|app)$/i.test(ext))) return 'Gunakan ekstensi data hingga 32 karakter, seperti test atau blob.'
    if (!Number.isSafeInteger(targetBytes(s)) || targetBytes(s) < 0) return 'Pilih ukuran setara bilangan bulat dalam byte yang dapat direpresentasikan secara presisi.'
    if (s.pattern === 'Hex kustom' && !/^(?:[a-f\d]{2}){1,128}$/i.test(s.hex.replace(/\s/g, ''))) return 'Masukkan 1–128 pasang digit hex, misalnya CA FE.'
  }
  if (s.category === 'audio') {
    if (!Number.isFinite(s.duration) || s.duration < 0.01 || ![8000, 16000, 22050, 44100, 48000, 88200, 96000, 192000].includes(s.rate) || ![8, 16, 24, 32].includes(s.depth) || ![1, 2].includes(s.channels)) return 'Atur durasi minimal 0,01 detik dan pilih konfigurasi PCM yang tersedia.'
    if (s.pattern === 'Uji stereo' && audioChannelCount(s) !== 2) return 'Uji stereo memerlukan 2 kanal.'
    if (!between(s.volume, 0, 100) || !between(s.frequency, 1, (compressedAudioRate(s.format) ?? s.rate) / 2)) return 'Gunakan volume 0–100% dan frekuensi hingga setengah sample rate.'
    if (s.title.length > 120 || /\0/.test(s.title)) return 'Gunakan judul metadata hingga 120 karakter.'
    if (compressedAudioRate(s.format)) return s.duration > compressedAudioDuration ? 'Batasi audio terkompresi hingga 300 detik.' : null
    if (!Number.isSafeInteger(audioSize(s))) return 'Ukuran audio melebihi jangkauan angka presisi.'
    if (['WAV', 'AIFF'].includes(s.format) && audioSize(s) - 8 > uint32Max)
      return `${s.format} memakai kontainer 32-bit dengan batas sekitar 4 GiB. Pilih RF64 atau kurangi durasi.`
    if (s.format === 'AU' && wavDataSize(s) >= uint32Max) return 'Payload AU dibatasi sekitar 4 GiB pada aplikasi ini. Pilih RF64 atau kurangi durasi.'
  }
  if (s.category === 'video') {
    if (!between(s.videoDuration, .1, videoLimits.duration) || !videoRates.includes(s.fps)) return 'Atur durasi video antara 0,1 dan 30 detik serta pilih FPS yang tersedia.'
    if (!integer(s.videoWidth, 16, videoLimits.width) || !integer(s.videoHeight, 16, videoLimits.height) || s.videoWidth % 2 || s.videoHeight % 2)
      return 'Gunakan resolusi genap dari 16 × 16 hingga 1920 × 1080 piksel.'
    if (!/^#[a-f\d]{6}$/i.test(s.videoColor)) return 'Periksa warna video.'
  }
  if (s.category === 'image') {
    if (!integer(s.width, 1, 4096) || !integer(s.height, 1, 4096) || s.width * s.height > 16_777_216) return 'Lebar dan tinggi harus antara 1–4.096 piksel.'
    if (s.format === 'HEIC' && (s.width < 16 || s.height < 16)) return 'Gunakan ukuran HEIC minimal 16 × 16 piksel.'
    if (!integer(s.quality, 1, 100) || !/^#[a-f\d]{6}$/i.test(s.color)) return 'Periksa warna dan kualitas gambar.'
  }
  if (s.category === 'document') {
    if (s.pattern === 'Teks kustom' && s.text.length > 100_000) return 'Batasi teks kustom hingga 100.000 karakter.'
    if (s.pattern === 'Lorem ipsum' && !integer(s.characters, 0, ['PDF', 'DOCX'].includes(s.format) ? 100_000 : maxDocumentCharacters))
      return ['PDF', 'DOCX'].includes(s.format) ? 'PDF dan DOCX mendukung hingga 100.000 karakter. Gunakan format teks untuk output yang lebih besar.' : 'Masukkan jumlah karakter dalam jangkauan bilangan bulat presisi.'
  }
  if (s.category === 'dataset' && (!integer(s.rows, 0, maxRows) || !integer(s.columns, 1, 20) || !between(s.nulls, 0, 100) || !between(s.duplicates, 0, 100))) return 'Gunakan jumlah baris bulat, 1–20 kolom, serta persentase 0–100%.'
  return null
}

export function randomWithSeed(seed: string) {
  let state = 2166136261
  for (const ch of seed) state = Math.imul(state ^ ch.codePointAt(0)!, 16777619)
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let value = Math.imul(state ^ state >>> 15, state | 1)
    value ^= value + Math.imul(value ^ value >>> 7, value | 61)
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
}
export function byteLabel(n: number) {
  if (Math.abs(n) < 1000) return `${n} B`
  const unit = Math.abs(n) < 1e6 ? 'KB' : Math.abs(n) < 1e9 ? 'MB' : Math.abs(n) < 1e12 ? 'GB' : 'TB'
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n / units[unit])} ${unit}`
}
