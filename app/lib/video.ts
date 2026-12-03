import { BlobSource, BufferTarget, CanvasSource, canEncodeVideo, Input, MATROSKA, MkvOutputFormat, MovOutputFormat, MP4, Mp4OutputFormat, Output, QTFF, Quality, WEBM, WebMOutputFormat } from 'mediabunny'
import { mimeFor, videoFrames, type Settings } from './generation'
import type { Progress } from './encode'

const bars = ['#f5f5f5', '#ebd600', '#12d8d8', '#24c84e', '#de34cc', '#e73535', '#3754e8']
const formats = {
  MP4: { codec: 'avc', input: MP4, output: () => new Mp4OutputFormat(), signature: 'MP4 / ISOBMFF' },
  MOV: { codec: 'avc', input: QTFF, output: () => new MovOutputFormat(), signature: 'QuickTime / MOV' },
  MKV: { codec: 'vp8', input: MATROSKA, output: () => new MkvOutputFormat(), signature: 'EBML / Matroska' },
  WebM: { codec: 'vp8', input: WEBM, output: () => new WebMOutputFormat(), signature: 'EBML / WebM' },
} as const
const qualityFor = (s: Settings) => new Quality({ bitrate: Math.max(250_000, Math.round(s.videoWidth * s.videoHeight * s.fps * .1)) })

export async function supportsVideo(s: Settings, format: string) {
  if (format === 'AVI') return typeof OffscreenCanvas !== 'undefined'
  if (typeof VideoEncoder === 'undefined' || typeof OffscreenCanvas === 'undefined') return false
  try {
    return await canEncodeVideo(formats[format as keyof typeof formats].codec, {
      width: s.videoWidth, height: s.videoHeight, frameRate: s.fps, quality: qualityFor(s),
    })
  } catch {
    return false
  }
}

function drawFrame(ctx: OffscreenCanvasRenderingContext2D, s: Settings, frame: number) {
  const { videoWidth: width, videoHeight: height } = s
  if (s.pattern === 'Bilah warna') {
    for (const [index, color] of bars.entries()) {
      const left = Math.floor(index * width / bars.length)
      const right = Math.floor((index + 1) * width / bars.length)
      ctx.fillStyle = color
      ctx.fillRect(left, 0, right - left, height)
    }
    return
  }
  ctx.fillStyle = s.pattern === 'Warna solid' ? s.videoColor : '#202439'
  ctx.fillRect(0, 0, width, height)
  if (s.pattern === 'Kotak bergerak') {
    const size = Math.floor(Math.min(width, height) / 4)
    const position = frame * (width - size) / Math.max(1, videoFrames(s) - 1)
    ctx.fillStyle = s.videoColor
    ctx.fillRect(Math.round(position), Math.floor((height - size) / 2), size, size)
  }
}

export async function encodeVideo(s: Settings, progress: Progress, encoding: () => void, signal: AbortSignal) {
  if (!await supportsVideo(s, s.format)) throw new Error(`Encoder ${s.format} tidak tersedia untuk pengaturan video ini.`)
  const canvas = new OffscreenCanvas(s.videoWidth, s.videoHeight)
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Browser tidak dapat menyiapkan kanvas video.')
  if (s.format === 'AVI') {
    const { muxAvi } = await import('./avi')
    const total = videoFrames(s)
    const frames: Blob[] = []
    let bytes = 0
    for (let frame = 0; frame < total; frame++) {
      signal.throwIfAborted()
      drawFrame(ctx, s, frame)
      const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: .75 })
      if (jpeg.type !== 'image/jpeg') throw new Error('Encoder JPEG untuk AVI tidak tersedia.')
      bytes += jpeg.size
      if (bytes > 256 * 1024 * 1024) throw new Error('Kurangi resolusi atau durasi AVI agar ukurannya di bawah 256 MiB.')
      frames.push(jpeg)
      progress(frame + 1, total)
    }
    encoding()
    return muxAvi(frames, s)
  }
  const format = formats[s.format as keyof typeof formats]
  const target = new BufferTarget()
  const output = new Output({ format: format.output(), target })
  const source = new CanvasSource(canvas, { codec: format.codec, quality: qualityFor(s) })
  output.addVideoTrack(source, { frameRate: s.fps })
  try {
    await output.start()
    const total = videoFrames(s)
    for (let frame = 0; frame < total; frame++) {
      signal.throwIfAborted()
      drawFrame(ctx, s, frame)
      await source.add(frame / s.fps, 1 / s.fps)
      progress(frame + 1, total)
    }
    encoding()
    await output.finalize()
    if (!target.buffer?.byteLength) throw new Error('Encoder menghasilkan video kosong.')
    return new Blob([target.buffer], { type: mimeFor(s.format) })
  } catch (error) {
    await output.cancel()
    throw error
  }
}

export async function inspectVideo(blob: Blob, s: Settings) {
  if (s.format === 'AVI') {
    const { inspectAvi } = await import('./avi')
    return inspectAvi(blob, s)
  }
  const format = formats[s.format as keyof typeof formats]
  const input = new Input({ source: new BlobSource(blob), formats: [format.input] })
  try {
    if (await input.getFormat() !== format.input) throw new Error('Kontainer video tidak sesuai.')
    const track = await input.getPrimaryVideoTrack()
    if (!track) throw new Error('Trek video tidak ditemukan.')
    const [width, height, duration, codec, stats] = await Promise.all([
      track.getDisplayWidth(), track.getDisplayHeight(), track.computeDuration(), track.getCodec(), track.computePacketStats(),
    ])
    if (width !== s.videoWidth || height !== s.videoHeight) throw new Error('Resolusi video tidak sesuai.')
    if (stats.packetCount !== videoFrames(s) || codec !== format.codec) throw new Error('Jumlah frame atau codec video tidak sesuai.')
    if (!Number.isFinite(duration) || Math.abs(duration - videoFrames(s) / s.fps) > .005) throw new Error('Durasi video tidak sesuai.')
    return { signature: format.signature, width, height, duration, codec: codec === 'avc' ? 'H.264' : 'VP8', fps: s.fps }
  } finally {
    input.dispose()
  }
}
