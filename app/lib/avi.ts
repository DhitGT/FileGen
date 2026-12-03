import { mimeFor, videoFrames, type Settings } from './generation'

const tag = new TextEncoder()
const fourCC = (bytes: Uint8Array, offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4))
const padded = (length: number) => length + length % 2

function header(name: string, size: number, listType?: string) {
  const bytes = new Uint8Array(listType ? 12 : 8)
  bytes.set(tag.encode(name))
  new DataView(bytes.buffer).setUint32(4, size, true)
  if (listType) bytes.set(tag.encode(listType), 8)
  return bytes
}

function fields(size: number, write: (bytes: Uint8Array<ArrayBuffer>, view: DataView<ArrayBuffer>) => void) {
  const bytes = new Uint8Array(size)
  write(bytes, new DataView(bytes.buffer))
  return bytes
}

export function muxAvi(frames: Blob[], s: Settings) {
  const maxFrame = Math.max(...frames.map(frame => frame.size))
  const main = fields(56, (_, view) => {
    view.setUint32(0, Math.round(1_000_000 / s.fps), true)
    view.setUint32(4, (maxFrame + 8) * s.fps, true)
    view.setUint32(12, 0x10, true) // AVIF_HASINDEX
    view.setUint32(16, frames.length, true)
    view.setUint32(24, 1, true)
    view.setUint32(28, maxFrame, true)
    view.setUint32(32, s.videoWidth, true)
    view.setUint32(36, s.videoHeight, true)
  })
  const stream = fields(56, (bytes, view) => {
    bytes.set(tag.encode('vidsMJPG'))
    view.setUint32(20, 1, true)
    view.setUint32(24, s.fps, true)
    view.setUint32(32, frames.length, true)
    view.setUint32(36, maxFrame, true)
    view.setUint32(40, 0xffffffff, true)
    view.setUint16(52, s.videoWidth, true)
    view.setUint16(54, s.videoHeight, true)
  })
  const bitmap = fields(40, (bytes, view) => {
    view.setUint32(0, 40, true)
    view.setInt32(4, s.videoWidth, true)
    view.setInt32(8, s.videoHeight, true)
    view.setUint16(12, 1, true)
    view.setUint16(14, 24, true)
    bytes.set(tag.encode('MJPG'), 16)
    view.setUint32(20, s.videoWidth * s.videoHeight * 3, true)
  })
  const streams = new Blob([header('strh', stream.length), stream, header('strf', bitmap.length), bitmap])
  const headers = new Blob([
    header('avih', main.length), main,
    header('LIST', streams.size + 4, 'strl'), streams,
  ])
  const movie: BlobPart[] = []
  let movieSize = 4
  const index = fields(frames.length * 16, (bytes, view) => {
    for (const [i, frame] of frames.entries()) {
      movie.push(header('00dc', frame.size), frame)
      if (frame.size % 2) movie.push(new Uint8Array(1))
      const entry = i * 16
      bytes.set(tag.encode('00dc'), entry)
      view.setUint32(entry + 4, 0x10, true) // AVIIF_KEYFRAME
      view.setUint32(entry + 8, movieSize, true)
      view.setUint32(entry + 12, frame.size, true)
      movieSize += 8 + padded(frame.size)
    }
  })
  return new Blob([
    header('RIFF', 4 + 12 + headers.size + 8 + movieSize + 8 + index.length, 'AVI '),
    header('LIST', 4 + headers.size, 'hdrl'), headers,
    header('LIST', movieSize, 'movi'), ...movie,
    header('idx1', index.length), index,
  ], { type: mimeFor('AVI') })
}

export async function inspectAvi(blob: Blob, s: Settings) {
  const head = new Uint8Array(await blob.slice(0, 224).arrayBuffer())
  const view = new DataView(head.buffer)
  const fail = () => { throw new Error('Struktur, resolusi, atau jumlah frame AVI tidak sesuai.') }
  if (head.length !== 224 || fourCC(head, 0) !== 'RIFF' || fourCC(head, 8) !== 'AVI '
    || view.getUint32(4, true) + 8 !== blob.size || fourCC(head, 24) !== 'avih') fail()
  const total = view.getUint32(48, true)
  const width = view.getUint32(64, true)
  const height = view.getUint32(68, true)
  const fps = view.getUint32(132, true)
  if (total !== videoFrames(s) || width !== s.videoWidth || height !== s.videoHeight || fps !== s.fps
    || fourCC(head, 112) !== 'MJPG' || fourCC(head, 220) !== 'movi') fail()
  const indexStart = 220 + view.getUint32(216, true)
  if (indexStart < 224 || indexStart + 8 + total * 16 !== blob.size) fail()
  const index = new Uint8Array(await blob.slice(indexStart).arrayBuffer())
  const entries = new DataView(index.buffer)
  if (fourCC(index, 0) !== 'idx1' || entries.getUint32(4, true) !== total * 16) fail()
  let offset = 4
  for (let i = 0; i < total; i++) {
    const entry = 8 + i * 16
    if (fourCC(index, entry) !== '00dc' || entries.getUint32(entry + 8, true) !== offset) fail()
    const size = entries.getUint32(entry + 12, true)
    if (size < 4) fail()
    offset += 8 + padded(size)
  }
  if (220 + offset !== indexStart) fail()
  const firstFrame = await createImageBitmap(blob.slice(232, 232 + entries.getUint32(20, true), 'image/jpeg'))
  const valid = firstFrame.width === width && firstFrame.height === height
  firstFrame.close()
  if (!valid) fail()
  return { signature: 'RIFF / AVI', width, height, fps, duration: total / fps, codec: 'Motion JPEG' }
}
