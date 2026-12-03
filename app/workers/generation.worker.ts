import { audioChunks, binaryChunks, datasetChunks, documentChunks, type Progress } from '../lib/encode'
import { encodeImage, encodeRichDocument } from '../lib/encode-extra'
import { writeDiskOutput } from '../lib/disk-output'
import { compressedAudioRate, filename, mimeFor, needsDisk, targetBytes, validate, type JobEvent, type Settings } from '../lib/generation'
import { verify } from '../lib/inspect'
import { maxPackageFiles, packageFolder, packageSizeError, type PackageRequest } from '../lib/package'

type Request = { id: string, settings: Settings, disk?: FileSystemFileHandle } | { id: string, archive: PackageRequest } | { cancel: true }
let cancellation: AbortController | undefined

async function generate(settings: Settings, progress: Progress, encoding: () => void, signal: AbortSignal, disk?: FileSystemFileHandle) {
  if (settings.category === 'image') return encodeImage(settings, progress, encoding)
  if (settings.category === 'video') {
    const { encodeVideo } = await import('../lib/video')
    return encodeVideo(settings, progress, encoding, signal)
  }
  if (settings.category === 'audio' && compressedAudioRate(settings.format)) {
    const { encodeCompressedAudio } = await import('../lib/compressed-audio')
    return encodeCompressedAudio(settings, progress, encoding, signal)
  }
  if (settings.category === 'document' && ['PDF', 'DOCX'].includes(settings.format)) {
    encoding()
    return encodeRichDocument(settings)
  }
  const writer = { binary: binaryChunks, audio: audioChunks, document: documentChunks, dataset: datasetChunks }[settings.category]
  const chunks = writer(settings, progress)
  return disk ? writeDiskOutput(disk, chunks, settings, signal) : new Blob([...chunks], { type: mimeFor(settings.format) })
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  if ('cancel' in data) { cancellation?.abort(); return }
  const { id } = data
  const signal = (cancellation = new AbortController()).signal
  const start = performance.now()
  const emit = (stage: JobEvent['stage'], values: Partial<JobEvent> = {}) => {
    self.postMessage({ id, stage, progress: null, package: 'archive' in data, ...values } satisfies JobEvent)
  }
  const progressFor = (stage: 'generating' | 'verifying') => {
    let last = -4
    return (completed: number, total: number) => {
      const percent = Math.floor(completed / total * 100)
      if (percent < last + 4 && completed !== total) return
      last = percent
      emit(stage, { progress: percent, completedUnits: completed })
    }
  }
  try {
    if ('archive' in data) {
      const { files, name } = data.archive
      if (!files.length || files.length > maxPackageFiles) throw new Error('Jumlah file dalam paket tidak valid.')
      emit('generating', { progress: 0, completedUnits: 0 })
      const { createZipOutput } = await import('../lib/zip-output')
      const zip = createZipOutput()
      const entries = []
      let lastProgress = 0
      const updateProgress = (fraction: number) => {
        const progress = Math.floor((entries.length + fraction) / files.length * 98)
        if (progress === lastProgress && fraction !== 0) return
        lastProgress = progress
        emit('generating', { progress, completedUnits: entries.length })
      }
      for (const settings of files) {
        const entry = `${packageFolder(settings.category)}/${filename(settings)}`
        try {
          signal.throwIfAborted()
          const error = validate(settings)
          if (error) throw new Error(error)
          if (needsDisk(settings)) throw new Error(packageSizeError)
          const blob = await generate(settings, (done, total) => updateProgress(.7 * done / total), () => {}, signal)
          await verify(blob, settings, (done, total) => updateProgress(.7 + .2 * done / total), signal)
          await zip.add(entry, blob, signal)
          entries.push({ filename: entry, size: blob.size })
          updateProgress(0)
        } catch (error) {
          throw new Error(`${entry} · ${error instanceof Error ? error.message : 'Gagal membuat file.'}`)
        }
      }
      emit('encoding', { progress: 99, completedUnits: entries.length })
      const output = zip.finish()
      emit('verifying', { progress: 99, completedUnits: entries.length })
      const hex = await zip.verify(output.blob)
      emit('completed', {
        progress: 100,
        result: { ...output, entries, filename: name, signature: 'PK / ZIP', hex, target: null, elapsed: performance.now() - start },
      })
      return
    }
    const { settings, disk } = data
    const error = validate(settings)
    if (error) throw new Error(error)
    if (needsDisk(settings) && !disk) throw new Error('Penyimpanan file besar tidak tersedia.')
    emit('generating')
    const progress = progressFor('generating')
    const encoding = () => emit('encoding')
    const blob = await generate(settings, progress, encoding, signal, disk)
    emit('verifying')
    const inspection = await verify(blob, settings, progressFor('verifying'), disk ? signal : undefined)
    emit('completed', {
      progress: 100,
      result: {
        ...inspection, blob, filename: filename(settings),
        elapsed: performance.now() - start,
        target: settings.category === 'binary' ? targetBytes(settings) : null,
      },
    })
  } catch (error) {
    if (signal.aborted) { emit('cancelled'); return }
    emit('failed', { error: error instanceof DOMException && error.name === 'QuotaExceededError'
      ? 'Penyimpanan browser penuh. Kosongkan ruang atau kurangi ukuran file.'
      : error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses file.' })
  }
}
