import { audioHeaderSize, audioSize, datasetHeaders, frames, lorem, mimeFor, randomWithSeed, targetBytes, uint32Max, wavDataSize, type Settings } from './generation'

export type Progress = (completed: number, total: number) => void
const chunkSize = 256 * 1024
const encoder = new TextEncoder()
const bytesOf = (s: string) => encoder.encode(s)

export function* binaryChunks(s: Settings, progress: Progress) {
  const size = targetBytes(s)
  const random = randomWithSeed(s.seed)
  const pattern = s.pattern === 'Hex kustom'
    ? s.hex.replace(/\s/g, '').match(/../g)!.map(value => parseInt(value, 16))
    : [0xAA, 0x55, 0xFF, 0x00]
  const zeros = new Uint8Array(chunkSize)
  for (let offset = 0; offset < size; offset += chunkSize) {
    const length = Math.min(chunkSize, size - offset)
    const chunk = s.pattern === 'Nol' ? zeros.subarray(0, length) : new Uint8Array(length)
    if (s.pattern === 'Acak') {
      for (let i = 0; i < chunk.length; i++) chunk[i] = Math.floor(random() * 256)
    } else if (s.pattern !== 'Nol') {
      for (let i = 0; i < chunk.length; i++) chunk[i] = pattern[(offset + i) % pattern.length]!
    }
    yield chunk
    progress(offset + chunk.length, size)
  }
}

export function binary(s: Settings, progress: Progress) {
  return new Blob([...binaryChunks(s, progress)], { type: mimeFor(s.format) })
}

function audioHeader(s: Settings) {
  const payload = wavDataSize(s)
  const title = bytesOf(s.title.trim())
  const header = new Uint8Array(audioHeaderSize(s))
  const view = new DataView(header.buffer)
  const tag = (offset: number, name: string) => header.set(bytesOf(name), offset)
  const riffSize = audioSize(s) - 8
  if (s.format === 'AU') {
    tag(0, '.snd')
    view.setUint32(4, header.length)
    view.setUint32(8, payload)
    view.setUint32(12, s.depth / 8 + 1)
    view.setUint32(16, s.rate)
    view.setUint32(20, s.channels)
    header.set(title, 24)
    return header
  }
  if (s.format === 'AIFF') {
    tag(0, 'FORM')
    view.setUint32(4, riffSize)
    tag(8, 'AIFFCOMM')
    view.setUint32(16, 18)
    view.setUint16(20, s.channels)
    view.setUint32(22, frames(s))
    view.setUint16(26, s.depth)
    const exponent = Math.floor(Math.log2(s.rate))
    view.setUint16(28, 16383 + exponent)
    view.setBigUint64(30, BigInt(s.rate) << BigInt(63 - exponent))
    if (title.length) {
      tag(38, 'NAME')
      view.setUint32(42, title.length)
      header.set(title, 46)
    }
    tag(header.length - 16, 'SSND')
    view.setUint32(header.length - 12, payload + 8)
    return header
  }
  const rf64 = s.format === 'RF64'
  const fmt = rf64 ? 48 : 12
  tag(0, rf64 ? 'RF64' : 'RIFF')
  view.setUint32(4, rf64 ? uint32Max : riffSize, true)
  tag(8, 'WAVE')
  if (rf64) {
    tag(12, 'ds64')
    view.setUint32(16, 28, true)
    view.setBigUint64(20, BigInt(riffSize), true)
    view.setBigUint64(28, BigInt(payload), true)
    view.setBigUint64(36, BigInt(frames(s)), true)
  }
  const block = s.channels * s.depth / 8
  tag(fmt, 'fmt ')
  view.setUint32(fmt + 4, 16, true)
  view.setUint16(fmt + 8, 1, true)
  view.setUint16(fmt + 10, s.channels, true)
  view.setUint32(fmt + 12, s.rate, true)
  view.setUint32(fmt + 16, s.rate * block, true)
  view.setUint16(fmt + 20, block, true)
  view.setUint16(fmt + 22, s.depth, true)
  if (title.length) {
    const list = fmt + 24
    tag(list, 'LIST')
    view.setUint32(list + 4, header.length - list - 16, true)
    tag(list + 8, 'INFOINAM')
    view.setUint32(list + 16, title.length + 1, true)
    header.set(title, list + 20)
  }
  tag(header.length - 8, 'data')
  view.setUint32(header.length - 4, rf64 ? uint32Max : payload, true)
  return header
}

export function* audioChunks(s: Settings, progress: Progress) {
  const frameCount = frames(s)
  const stride = s.depth / 8
  const block = s.channels * stride
  const littleEndian = s.format === 'WAV' || s.format === 'RF64'
  yield audioHeader(s)
  const random = randomWithSeed(s.seed)
  const pink = [0, 0, 0]
  let brown = 0
  const chunkFrames = Math.floor(chunkSize / block)
  const silence = s.pattern === 'Hening' || s.volume === 0
  const silentChunk = new Uint8Array(chunkFrames * block).fill(s.depth === 8 && littleEndian ? 128 : 0)
  for (let offset = 0; offset < frameCount; offset += chunkFrames) {
    const count = Math.min(chunkFrames, frameCount - offset)
    if (silence) {
      yield silentChunk.subarray(0, count * block)
      progress(offset + count, frameCount)
      continue
    }
    const chunk = new Uint8Array(count * block)
    const samples = new DataView(chunk.buffer)
    for (let i = 0; i < count; i++) {
      const t = (offset + i) / s.rate
      const phase = t * s.frequency
      let wave = 0
      switch (s.pattern) {
        case 'Sinus': case 'Uji stereo': wave = Math.sin(2 * Math.PI * phase); break
        case 'Persegi': wave = phase % 1 < 0.5 ? 1 : -1; break
        case 'Segitiga': wave = 1 - 4 * Math.abs(phase % 1 - 0.5); break
        case 'Noise putih': wave = random() * 2 - 1; break
        case 'Noise merah muda': {
          const white = random() * 2 - 1
          pink[0] = 0.99765 * pink[0]! + white * 0.099046
          pink[1] = 0.963 * pink[1]! + white * 0.2965164
          pink[2] = 0.57 * pink[2]! + white * 1.0526913
          wave = (pink[0]! + pink[1]! + pink[2]! + white * 0.1848) * 0.19
          break
        }
        case 'Noise cokelat':
          brown = (brown + 0.02 * (random() * 2 - 1)) / 1.02
          wave = brown * 3.5
          break
        case 'Sweep': wave = Math.sin(2 * Math.PI * (phase / 4 + 0.375 * s.frequency * t * t / s.duration)); break
        case 'Beep': wave = t % 1 < 0.15 ? Math.sin(2 * Math.PI * phase) : 0; break
      }
      const amplitude = Math.max(-1, Math.min(1, wave * s.volume / 100))
      for (let channel = 0; channel < s.channels; channel++) {
        const signal = s.pattern === 'Uji stereo' && Math.floor(t) % 2 !== channel ? 0 : amplitude
        const at = i * block + channel * stride
        if (s.depth === 8) chunk[at] = Math.round((littleEndian ? 128 : 0) + 127 * signal) & 255
        else if (s.depth === 16) samples.setInt16(at, Math.round(32767 * signal), littleEndian)
        else if (s.depth === 32) samples.setInt32(at, Math.round(2147483647 * signal), littleEndian)
        else {
          const sample = Math.round(8388607 * signal)
          chunk[at + (littleEndian ? 0 : 2)] = sample & 255
          chunk[at + 1] = sample >>> 8 & 255
          chunk[at + (littleEndian ? 2 : 0)] = sample >>> 16 & 255
        }
      }
    }
    yield chunk
    progress(offset + count, frameCount)
  }
  if (s.format !== 'AU' && wavDataSize(s) % 2) yield new Uint8Array(1)
}

export function wav(s: Settings, progress: Progress) {
  return new Blob([...audioChunks(s, progress)], { type: mimeFor(s.format) })
}

export function drawImage(s: Settings, progress: Progress) {
  const canvas = new OffscreenCanvas(s.width, s.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.')
  const { width, height } = canvas
  ctx.fillStyle = s.color
  if (!s.transparent || s.format === 'JPEG') ctx.fillRect(0, 0, width, height)
  const step = Math.max(4, Math.ceil(Math.min(width, height) / 10))
  if (s.pattern === 'Kotak-kotak') {
    ctx.fillStyle = s.color
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if ((x / step + y / step) % 2 === 0) {
          ctx.fillStyle = s.transparent && s.format !== 'JPEG' ? s.color : '#fff1cb'
          ctx.fillRect(x, y, step, step)
        }
      }
      progress(Math.min(y + step, height), height)
    }
  } else if (s.pattern === 'Gradasi') {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, s.color)
    gradient.addColorStop(1, s.transparent && s.format !== 'JPEG' ? '#ffc78200' : '#ffc782')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  } else if (s.pattern === 'Noise') {
    const random = randomWithSeed(s.seed)
    const color = parseInt(s.color.slice(1), 16)
    for (let y = 0; y < height; y += 32) {
      const rows = Math.min(32, height - y)
      const pixels = ctx.createImageData(width, rows)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const shade = random()
        pixels.data[i] = (color >>> 16) * shade + 255 * (1 - shade)
        pixels.data[i + 1] = (color >>> 8 & 255) * shade + 255 * (1 - shade)
        pixels.data[i + 2] = (color & 255) * shade + 255 * (1 - shade)
        pixels.data[i + 3] = s.transparent && s.format !== 'JPEG' ? Math.round(shade * 255) : 255
      }
      ctx.putImageData(pixels, 0, y)
      progress(y + rows, height)
    }
  } else if (s.pattern === 'Geometris') {
    ctx.fillStyle = s.transparent && s.format !== 'JPEG' ? s.color : '#fff1cb'
    ctx.beginPath()
    ctx.arc(width / 2, height / 2, Math.min(width, height) / 3, 0, Math.PI * 2)
    ctx.fill()
  } else if (s.pattern === 'Teks' || s.pattern === 'Label resolusi') {
    ctx.fillStyle = s.transparent && s.format !== 'JPEG' ? s.color : '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `bold ${Math.max(1, Math.floor(Math.min(width, height) / 7))}px monospace`
    const label = s.pattern === 'Teks' ? s.text.slice(0, 100) : `${width} × ${height}`
    if (label) ctx.fillText(label, width / 2, height / 2, width * 0.9)
  } else {
    ctx.globalAlpha = s.transparent && s.format !== 'JPEG' ? 0.5 : 1
    ctx.fillRect(0, 0, width, height)
  }
  return canvas
}

export function escapeMarkup(value: string) {
  return value.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '�')
    .replace(/[<>&"']/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

function rtf(value: string) {
  return value.replace(/\r\n?|\n/g, '\n').replace(/[\\{}\t\n\u0000-\u001f\u007f-\uffff]/g, (ch) => {
    if ('\\{}'.includes(ch)) return '\\' + ch
    if (ch === '\n') return '\\par\n'
    if (ch === '\t') return '\\tab '
    const code = ch.charCodeAt(0)
    return code >= 32 ? `\\u${code > 32767 ? code - 65536 : code}?` : ''
  })
}

export function documentContent(s: Settings) {
  if (s.pattern === 'Kosong') return ''
  return s.pattern === 'Teks kustom' ? s.text : lorem.repeat(Math.ceil(s.characters / lorem.length)).slice(0, s.characters)
}

export function* documentChunks(s: Settings, progress: Progress) {
  if (s.format === 'HTML') yield bytesOf('<!doctype html><html lang="id"><head><meta charset="utf-8"><title>File dummy</title></head><body><pre>')
  if (s.format === 'RTF') yield bytesOf('{\\rtf1\\ansi\\uc1 ')
  const encodeText = (value: string) => bytesOf(s.format === 'HTML' ? escapeMarkup(value) : s.format === 'RTF' ? rtf(value) : value)
  if (s.pattern === 'Teks kustom') yield encodeText(s.text)
  if (s.pattern === 'Lorem ipsum' && s.characters) {
    const words = lorem.repeat(Math.ceil(chunkSize / lorem.length))
    for (let offset = 0; offset < s.characters; offset += words.length) {
      const count = Math.min(words.length, s.characters - offset)
      yield encodeText(words.slice(0, count))
      progress(offset + count, s.characters)
    }
  }
  if (s.format === 'HTML') yield bytesOf('</pre></body></html>')
  if (s.format === 'RTF') yield bytesOf('}')
}

export function documentText(s: Settings, progress: Progress = () => {}) {
  return new Blob([...documentChunks(s, progress)], { type: mimeFor(s.format) })
}

const names = ['Ari', 'Bima', 'Citra', 'Dewi', 'Eka', 'Fajar', 'Gita', 'Hana', 'Indra', 'Jati']
type Cell = string | boolean | number | null
export function* datasetChunks(s: Settings, progress: Progress) {
  const random = randomWithSeed(s.seed)
  const makeRow = (index: number) => {
    return Array.from({ length: s.columns }, (_, i): Cell => {
      if (i && random() * 100 < s.nulls) return null
      switch (i) {
        case 0: return index + 1
        case 1: return names[Math.floor(random() * names.length)] + ' Sample'
        case 2: return `user${index + 1}@example.test`
        case 3: return random() < 0.5
        case 4: return new Date(Date.UTC(2024, 0, 1 + Math.floor(random() * 730))).toISOString().slice(0, 10)
        case 5: return Math.round(random() * 10000) / 100
        case 6: return `https://example.test/items/${index + 1}`
        case 7: return ['alpha', 'beta', 'gamma'][Math.floor(random() * 3)]!
        case 8: return '00000000-0000-4000-8000-' + (index + 1).toString(16).padStart(12, '0')
        default: return Math.floor(random() * 100_000)
      }
    })
  }
  const header = datasetHeaders(s.columns)
  const separator = s.format === 'TSV' ? '\t' : ','
  let initial = ''
  let final = ''
  if (s.format === 'CSV' || s.format === 'TSV') initial = header.join(separator) + '\r\n'
  if (s.format === 'JSON') { initial = '[\r\n'; final = ']\r\n' }
  if (s.format === 'XML') { initial = '<?xml version="1.0" encoding="UTF-8"?>\r\n<dataset>\r\n'; final = '</dataset>\r\n' }
  if (s.format === 'SQL') {
    const types = ['BIGINT', 'VARCHAR(64)', 'VARCHAR(120)', 'BOOLEAN', 'DATE', 'DECIMAL(6,2)', 'VARCHAR(160)', 'VARCHAR(32)', 'CHAR(36)']
    initial = 'CREATE TABLE sample_data (' + header.map((name, i) => `${name} ${types[i] ?? 'INTEGER'}`).join(', ') + ');\r\n'
  }
  yield bytesOf(initial)
  let previous: Cell[] = []
  const json = (row: Cell[]) => JSON.stringify(Object.fromEntries(header.map((name, index) => [name, row[index]])))
  const sql = (value: Cell) => typeof value === 'string' ? "'" + value.replace(/'/g, "''") + "'" : value === null ? 'NULL' : String(value).toUpperCase()
  for (let start = 0; start < s.rows; start += 512) {
    const end = Math.min(start + 512, s.rows)
    const lines: string[] = []
    for (let index = start; index < end; index++) {
      if (index === 0 || random() * 100 >= s.duplicates) previous = makeRow(index)
      switch (s.format) {
        case 'JSON': lines.push(json(previous) + (index + 1 < s.rows ? ',' : '')); break
        case 'JSONL': lines.push(json(previous)); break
        case 'XML': lines.push('<row>' + header.map((name, i) => {
          const value = previous[i]
          return value === null ? `<${name}/>` : `<${name}>${escapeMarkup(String(value))}</${name}>`
        }).join('') + '</row>'); break
        case 'SQL': lines.push(`INSERT INTO sample_data VALUES (${previous.map(sql).join(', ')});`); break
        default: lines.push(previous.map((value, i) => s.format === 'CSV' && i === 5 && typeof value === 'number' ? value.toFixed(2) : value ?? '').join(separator))
      }
    }
    yield bytesOf(lines.join('\r\n') + '\r\n')
    progress(end, s.rows)
  }
  if (final) yield bytesOf(final)
}

export function dataset(s: Settings, progress: Progress) {
  return new Blob([...datasetChunks(s, progress)], { type: mimeFor(s.format) })
}
