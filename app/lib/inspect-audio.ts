import { audioSize, frames, uint32Max, type Settings } from './generation'

export async function inspectAudio(blob: Blob, s: Settings, head: Uint8Array<ArrayBuffer>) {
  const bytes = new DataView(head.buffer)
  const tag = (offset: number, length: number) => String.fromCharCode(...head.subarray(offset, offset + length))
  const decode = (offset: number, length: number) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(head.slice(offset, offset + length))
  const require = (condition: boolean) => { if (!condition) throw new Error(`Struktur atau durasi ${s.format} tidak valid.`) }
  let payload = 0, offset = 0, rate = 0, channels = 0, depth = 0
  let title: string | undefined
  let signature: string
  const littleEndian = s.format === 'WAV' || s.format === 'RF64'
  if (s.format === 'AU') {
    signature = '.snd'
    require(tag(0, 4) === signature)
    offset = bytes.getUint32(4)
    require(offset >= 24 && offset <= head.length)
    payload = bytes.getUint32(8)
    depth = (bytes.getUint32(12) - 1) * 8
    rate = bytes.getUint32(16)
    channels = bytes.getUint32(20)
    const end = head.indexOf(0, 24)
    if (end > 24 && end < offset) title = decode(24, end - 24)
  } else if (s.format === 'AIFF') {
    signature = 'FORM / AIFF'
    require(tag(0, 4) === 'FORM' && tag(8, 8) === 'AIFFCOMM' && bytes.getUint32(4) + 8 === blob.size && bytes.getUint32(16) === 18)
    channels = bytes.getUint16(20)
    depth = bytes.getUint16(26)
    rate = Number(bytes.getBigUint64(30)) * 2 ** (bytes.getUint16(28) - 16383 - 63)
    require(bytes.getUint32(22) === frames(s))
    offset = 38
    if (tag(offset, 4) === 'NAME') {
      const length = bytes.getUint32(offset + 4)
      require(offset + 8 + length <= head.length)
      title = decode(offset + 8, length)
      offset += 8 + length + length % 2
    }
    require(tag(offset, 4) === 'SSND' && bytes.getUint32(offset + 8) === 0 && bytes.getUint32(offset + 12) === 0)
    payload = bytes.getUint32(offset + 4) - 8
    offset += 16
  } else {
    const rf64 = s.format === 'RF64'
    signature = rf64 ? 'RF64 / WAVE' : 'RIFF / WAVE'
    const fmt = rf64 ? 48 : 12
    require(tag(0, 4) === (rf64 ? 'RF64' : 'RIFF') && tag(8, 4) === 'WAVE'
      && bytes.getUint32(4, true) === (rf64 ? uint32Max : blob.size - 8)
      && tag(fmt, 4) === 'fmt ' && bytes.getUint32(fmt + 4, true) === 16 && bytes.getUint16(fmt + 8, true) === 1)
    if (rf64) {
      require(tag(12, 4) === 'ds64' && bytes.getUint32(16, true) === 28 && bytes.getBigUint64(20, true) === BigInt(blob.size - 8)
        && bytes.getBigUint64(36, true) === BigInt(frames(s)) && bytes.getUint32(44, true) === 0)
    }
    channels = bytes.getUint16(fmt + 10, true)
    rate = bytes.getUint32(fmt + 12, true)
    depth = bytes.getUint16(fmt + 22, true)
    const align = channels * depth / 8
    require(bytes.getUint16(fmt + 20, true) === align && bytes.getUint32(fmt + 16, true) === rate * align)
    offset = fmt + 24
    if (tag(offset, 4) === 'LIST' && tag(offset + 8, 8) === 'INFOINAM') {
      const size = bytes.getUint32(offset + 4, true)
      const length = bytes.getUint32(offset + 16, true)
      require(length > 0 && 12 + length <= size && offset + 8 + size <= head.length && head[offset + 19 + length] === 0)
      title = decode(offset + 20, length - 1)
      offset += 8 + size + size % 2
    }
    require(tag(offset, 4) === 'data')
    const value = bytes.getUint32(offset + 4, true)
    require(!rf64 || value === uint32Max)
    payload = rf64 ? Number(bytes.getBigUint64(28, true)) : value
    offset += 8
  }
  const bytesPerSample = depth / 8
  const block = channels * bytesPerSample
  require(rate === s.rate && channels === s.channels && depth === s.depth && payload === frames(s) * block
    && blob.size === audioSize(s) && offset + payload + (s.format === 'AU' ? 0 : payload % 2) === blob.size && (title ?? '') === s.title.trim())
  const sampleFrames = payload / block
  const window = Math.min(192, Math.max(1, Math.floor(sampleFrames / 48)))
  const waveform = await Promise.all(Array.from({ length: 48 }, async (_, point) => {
    const start = Math.floor((sampleFrames - window) * (point / 47)) * block + offset
    const samples = new DataView(await blob.slice(start, start + window * block).arrayBuffer())
    let peak = 0
    for (let i = 0; i < samples.byteLength; i += bytesPerSample) {
      const sample = depth === 8 ? (littleEndian ? samples.getUint8(i) - 128 : samples.getInt8(i)) / 128
        : depth === 16 ? samples.getInt16(i, littleEndian) / 32768
          : depth === 32 ? samples.getInt32(i, littleEndian) / 2147483648
            : (littleEndian ? samples.getUint16(i, true) + samples.getInt8(i + 2) * 65536
              : samples.getInt8(i) * 65536 + samples.getUint16(i + 1)) / 8388608
      peak = Math.max(peak, Math.abs(sample))
    }
    return peak
  }))
  return { signature, duration: sampleFrames / rate, bitrate: rate * block * 8, codec: `PCM ${depth}-bit`, title, waveform }
}
