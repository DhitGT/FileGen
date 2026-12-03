import { sha256 } from '@noble/hashes/sha2.js'
import { compressedAudioRate, mimeFor, targetBytes, type Inspection, type Settings } from './generation'
import type { Progress } from './encode'
import { inspectAudio } from './inspect-audio'

export const hexOf = (array: ArrayLike<number>) => Array.from(array, byte => byte.toString(16).padStart(2, '0')).join(' ')

function datasetParser(s: Settings) {
  let lineIndex = 0
  let rows = 0
  let ended = false
  const table: string[][] = []
  const delim = s.format === 'TSV' ? '\t' : ','
  const fail = () => { throw new Error(`Struktur atau jumlah baris ${s.format} tidak sesuai.`) }
  return {
    table,
    line(value: string) {
      const index = lineIndex++
      if (ended) return fail()
      if (s.format === 'CSV' || s.format === 'TSV') {
        const cells = value.split(delim)
        if (cells.length !== s.columns) return fail()
        if (table.length < 8) table.push(cells)
        if (index) rows++
        return
      }
      if (s.format === 'JSON' || s.format === 'JSONL') {
        if (s.format === 'JSON' && !index) { if (value !== '[') fail(); return }
        if (s.format === 'JSON' && value === ']') { ended = true; return }
        const expectsComma = s.format === 'JSON' && rows + 1 < s.rows
        if (value.endsWith(',') !== expectsComma) return fail()
        const object = JSON.parse(expectsComma ? value.slice(0, -1) : value)
        if (!object || typeof object !== 'object' || Array.isArray(object) || Object.keys(object).length !== s.columns) return fail()
      }
      if (s.format === 'XML') {
        if (index === 0) { if (value !== '<?xml version="1.0" encoding="UTF-8"?>') fail(); return }
        if (index === 1) { if (value !== '<dataset>') fail(); return }
        if (value === '</dataset>') { ended = true; return }
        const content = /^<row>(.*)<\/row>$/.exec(value)?.[1]
        const cell = /<([a-z_\d]+)(?:\/>|>[^<]*<\/\1>)/gy
        if (content === undefined) return fail()
        let consumed = 0, columns = 0
        for (const match of content.matchAll(cell)) {
          consumed += match[0].length
          columns++
        }
        if (columns !== s.columns || consumed !== content.length) return fail()
      }
      if (s.format === 'SQL') {
        if (!index) { if (!/^CREATE TABLE sample_data \(.+\);$/.test(value)) fail(); return }
        if (!/^INSERT INTO sample_data VALUES \(.+\);$/.test(value)) return fail()
      }
      rows++
    },
    finish(remaining: string) {
      if (remaining || rows !== s.rows || (['JSON', 'XML'].includes(s.format) && !ended)
        || (['CSV', 'TSV', 'SQL'].includes(s.format) && !lineIndex)) fail()
      return rows
    },
  }
}

async function inspectImage(blob: Blob, s: Settings, head: Uint8Array<ArrayBuffer>) {
  if (s.format === 'TIFF' || s.format === 'HEIC') {
    const { inspectSpecialImage } = await import('./special-image')
    return inspectSpecialImage(blob, s)
  }
  const tag = (position: number, length: number) => String.fromCharCode(...head.subarray(position, position + length))
  if (s.format === 'SVG') {
    const svg = await blob.text()
    if (!svg.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" width="${s.width}" height="${s.height}" `) || !svg.endsWith('</svg>'))
      throw new Error('Struktur atau resolusi SVG tidak sesuai.')
    return { signature: 'SVG / XML', width: s.width, height: s.height, codec: s.format }
  }
  const matches = s.format === 'PNG' ? hexOf(head.slice(0, 8)) === '89 50 4e 47 0d 0a 1a 0a'
    : mimeFor(s.format) === 'image/jpeg' ? hexOf(head.slice(0, 3)) === 'ff d8 ff'
      : s.format === 'GIF' ? /^GIF8[79]a$/.test(tag(0, 6))
        : s.format === 'BMP' ? tag(0, 2) === 'BM' && new DataView(head.buffer).getUint32(2, true) === blob.size
          : s.format === 'AVIF' ? tag(4, 4) === 'ftyp' && /avi[fs]/.test(tag(8, 36))
            : tag(0, 4) === 'RIFF' && tag(8, 4) === 'WEBP'
  if (!matches) throw new Error('Signature gambar tidak sesuai.')
  const image = await createImageBitmap(blob)
  const { width, height } = image
  image.close()
  if (width !== s.width || height !== s.height) throw new Error('Resolusi gambar tidak sesuai.')
  return { signature: s.format, width, height, codec: s.format }
}

export async function verify(blob: Blob, s: Settings, progress: Progress = () => {}, signal?: AbortSignal) {
  const head = new Uint8Array(await blob.slice(0, 1024).arrayBuffer())
  const expectedMime = mimeFor(s.format)
  if (blob.type !== expectedMime) throw new Error('Encoder format ini tidak tersedia di browser.')
  let metadata: Partial<Inspection> = { signature: '—' }
  if (s.category === 'binary' && blob.size !== targetBytes(s)) throw new Error('Ukuran byte tidak sesuai.')
  if (s.category === 'audio') {
    if (compressedAudioRate(s.format)) {
      const { inspectCompressedAudio } = await import('./compressed-audio')
      metadata = await inspectCompressedAudio(blob, s)
    } else {
      metadata = await inspectAudio(blob, s, head)
    }
  }
  if (s.category === 'image') metadata = await inspectImage(blob, s, head)
  if (s.category === 'video') {
    const { inspectVideo } = await import('./video')
    metadata = await inspectVideo(blob, s)
  }
  const isPdf = s.format === 'PDF'
  const isDocx = s.format === 'DOCX'
  if (isPdf) {
    const { PDFDocument } = await import('pdf-lib')
    const pdf = await PDFDocument.load(await blob.arrayBuffer())
    metadata = { signature: '%PDF', pages: pdf.getPageCount() }
  }
  if (isDocx) {
    const { unzipSync } = await import('fflate')
    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()))
    if (!entries['[Content_Types].xml'] || !entries['_rels/.rels'] || !entries['word/document.xml']) throw new Error('Paket DOCX tidak valid.')
    metadata.signature = 'PK / OOXML'
  }
  const textual = s.category === 'dataset' || s.category === 'document' && !isPdf && !isDocx
  const decoder = textual ? new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }) : undefined
  const parser = s.category === 'dataset' ? datasetParser(s) : undefined
  const hash = sha256.create()
  const reader = blob.stream().getReader()
  let preview = '', remaining = '', tail = '', consumed = 0
  let nextYield = 8 * 1024 * 1024
  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      signal?.throwIfAborted()
      hash.update(next.value)
      consumed += next.value.length
      progress(consumed, blob.size)
      if (signal && consumed >= nextYield) {
        nextYield = consumed + 8 * 1024 * 1024
        await new Promise(resolve => setTimeout(resolve, 0))
      }
      if (!decoder) continue
      const text = decoder.decode(next.value, { stream: true })
      if (preview.length < 3500) preview = (preview + text).slice(0, 3500)
      tail = (tail + text).slice(-32)
      if (parser) {
        const lines = (remaining + text).split('\r\n')
        remaining = lines.pop() ?? ''
        for (const line of lines) parser.line(line)
      }
    }
    decoder?.decode()
  } finally {
    await reader.cancel()
  }
  signal?.throwIfAborted()
  if (consumed !== blob.size) throw new Error('File tidak terbaca hingga akhir.')
  if (textual) {
    if (s.format === 'HTML' && (!preview.startsWith('<!doctype html>') || !tail.endsWith('</pre></body></html>'))) throw new Error('Struktur HTML tidak valid.')
    if (s.format === 'RTF' && (!preview.startsWith('{\\rtf1') || !tail.endsWith('}'))) throw new Error('Struktur RTF tidak valid.')
    metadata.signature = s.format === 'RTF' ? '{\\rtf1' : s.format === 'HTML' ? '<!doctype html>' : 'UTF-8'
    metadata.preview = preview
    if (parser) {
      metadata.rows = parser.finish(remaining)
      metadata.table = parser.table
    }
  }
  return {
    ...metadata, mime: blob.type, signature: metadata.signature!, size: blob.size,
    sha256: hexOf(hash.digest()).replace(/ /g, ''), hex: hexOf(head.slice(0, 128)),
  }
}
