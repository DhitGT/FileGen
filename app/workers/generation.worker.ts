import { audioChunks, binaryChunks, datasetChunks, documentChunks } from '../lib/encode'
import { encodeImage, encodeRichDocument } from '../lib/encode-extra'
import { writeDiskOutput } from '../lib/disk-output'
import { filename, mimeFor, needsDisk, targetBytes, validate, type JobEvent, type Settings } from '../lib/generation'
import { verify } from '../lib/inspect'

type Request = { id: string, settings: Settings, disk?: FileSystemFileHandle } | { cancel: true }
let cancellation: AbortController | undefined

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  if ('cancel' in data) { cancellation?.abort(); return }
  const { id, settings, disk } = data
  const signal = (cancellation = new AbortController()).signal
  const start = performance.now()
  const emit = (stage: JobEvent['stage'], values: Partial<JobEvent> = {}) => {
    self.postMessage({ id, stage, progress: null, ...values } satisfies JobEvent)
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
    const error = validate(settings)
    if (error) throw new Error(error)
    if (needsDisk(settings) && !disk) throw new Error('Penyimpanan file besar tidak tersedia.')
    emit('generating')
    const progress = progressFor('generating')
    const encoding = () => emit('encoding')
    let blob: Blob
    if (settings.category === 'image') blob = await encodeImage(settings, progress, encoding)
    else if (settings.category === 'document' && ['PDF', 'DOCX'].includes(settings.format)) {
      encoding()
      blob = await encodeRichDocument(settings)
    } else {
      const writer = { binary: binaryChunks, audio: audioChunks, document: documentChunks, dataset: datasetChunks }[settings.category]
      const chunks = writer(settings, progress)
      blob = disk ? await writeDiskOutput(disk, chunks, settings, signal) : new Blob([...chunks], { type: mimeFor(settings.format) })
    }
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
