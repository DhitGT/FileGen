import {
  AudioSample, AudioSampleSource, BlobSource, BufferTarget, canEncodeAudio, Input,
  MP3, MP4, OGG, Mp3OutputFormat, Mp4OutputFormat, OggOutputFormat, Output,
} from 'mediabunny'
import { audioChunks, type Progress } from './encode'
import { audioChannelCount, compressedAudioRate, frames, mimeFor, type Settings } from './generation'

const formats = {
  MP3: { codec: 'mp3', input: MP3, output: () => new Mp3OutputFormat(), signature: 'MPEG audio', label: 'MP3' },
  M4A: { codec: 'aac', input: MP4, output: () => new Mp4OutputFormat(), signature: 'M4A / ISOBMFF', label: 'AAC' },
  OGG: { codec: 'opus', input: OGG, output: () => new OggOutputFormat(), signature: 'OggS', label: 'Opus' },
} as const
const amrRate = 8000
const amrFrameSamples = 160
const amrFrameBytes = 32
const amrDuration = (s: Settings) => Math.ceil(s.duration * 50) / 50

async function encodeAmr(s: Settings, progress: Progress, encoding: () => void, signal: AbortSignal) {
  const duration = amrDuration(s)
  const pcm = audioChunks({ ...s, duration, format: 'WAV', channels: 1, rate: amrRate, depth: 16 }, progress)
  pcm.next()
  // The encoder needs one extra input frame to emit its final complete frame.
  const samples = new Float32Array(Math.round(duration * amrRate) + amrFrameSamples)
  let offset = 0
  for (const chunk of pcm) {
    const bytes = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength)
    for (let i = 0; i < chunk.length; i += 2) samples[offset++] = bytes.getInt16(i, true) / 32768
  }
  encoding()
  signal.throwIfAborted()
  const worker = new Worker(new URL('../workers/amr.worker.ts', import.meta.url), { type: 'module' })
  try {
    const encoded = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<{ amr?: Uint8Array<ArrayBuffer> }>) => {
        if (data.amr?.length) resolve(data.amr)
        else reject(new Error('Encoder AMR tidak menghasilkan data.'))
      }
      worker.onerror = () => reject(new Error('Encoder AMR gagal dimuat atau berhenti.'))
      worker.postMessage({ command: 'encode', samples, sampleRate: amrRate }, [samples.buffer])
    })
    return new Blob([encoded], { type: mimeFor(s.format) })
  } finally {
    worker.terminate()
  }
}

export async function encodeCompressedAudio(s: Settings, progress: Progress, encoding: () => void, signal: AbortSignal) {
  if (s.format === 'AMR') return encodeAmr(s, progress, encoding, signal)
  const format = formats[s.format as keyof typeof formats]
  const rate = compressedAudioRate(s.format)!
  const channels = audioChannelCount(s)
  const bitrate = channels === 1 ? 64000 : 128000
  if (format.codec === 'mp3') {
    const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder')
    registerMp3Encoder()
  } else if (format.codec === 'aac' && !await canEncodeAudio('aac', { sampleRate: rate, numberOfChannels: channels, bitrate })) {
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
    registerAacEncoder()
  }
  if (!await canEncodeAudio(format.codec, { sampleRate: rate, numberOfChannels: channels, bitrate }))
    throw new Error(`Encoder ${s.format} tidak tersedia di browser ini.`)

  const target = new BufferTarget()
  const output = new Output({ format: format.output(), target })
  const source = new AudioSampleSource({ codec: format.codec, bitrate })
  output.addAudioTrack(source)
  if (s.title.trim()) output.setMetadataTags({ title: s.title.trim() })
  const pcm = audioChunks({ ...s, format: 'WAV', rate, channels, depth: 16 }, progress)
  pcm.next()
  let timestamp = 0
  try {
    await output.start()
    for (const chunk of pcm) {
      signal.throwIfAborted()
      const sample = new AudioSample({ data: chunk, format: 's16', sampleRate: rate, numberOfChannels: channels, timestamp })
      try {
        await source.add(sample)
        timestamp += sample.duration
      } finally {
        sample.close()
      }
    }
    encoding()
    await output.finalize()
    if (!target.buffer?.byteLength) throw new Error('Encoder menghasilkan audio kosong.')
    return new Blob([target.buffer], { type: mimeFor(s.format) })
  } catch (error) {
    await output.cancel()
    throw error
  }
}

export async function inspectCompressedAudio(blob: Blob, s: Settings) {
  if (s.format === 'AMR') {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const duration = (bytes.length - 6) / amrFrameBytes / 50
    if (new TextDecoder().decode(bytes.subarray(0, 6)) !== '#!AMR\n' || duration !== amrDuration(s))
      throw new Error('Struktur atau durasi AMR tidak valid.')
    for (let offset = 6; offset < bytes.length; offset += amrFrameBytes) {
      if (bytes[offset] !== 0x3c) throw new Error('Frame AMR-NB tidak valid.')
    }
    return { signature: '#!AMR', codec: 'AMR-NB', duration, bitrate: 12200 }
  }
  const format = formats[s.format as keyof typeof formats]
  const input = new Input({ source: new BlobSource(blob), formats: [format.input] })
  try {
    const track = await input.getPrimaryAudioTrack()
    if (!track) throw new Error('Trek audio tidak ditemukan.')
    const [codec, rate, channels, duration, tags] = await Promise.all([
      track.getCodec(), track.getSampleRate(), track.getNumberOfChannels(), track.computeDuration(), input.getMetadataTags(),
    ])
    const expectedRate = compressedAudioRate(s.format)!
    const expectedDuration = frames({ ...s, rate: expectedRate }) / expectedRate
    if (codec !== format.codec || rate !== expectedRate || channels !== audioChannelCount(s)
      || !Number.isFinite(duration) || duration <= 0 || Math.abs(duration - expectedDuration) > .12)
      throw new Error('Codec, kanal, sample rate, atau durasi audio tidak sesuai.')
    return { signature: format.signature, codec: format.label, duration, title: tags.title }
  } finally {
    input.dispose()
  }
}
