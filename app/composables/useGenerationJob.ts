import { toRaw } from 'vue'
import { needsDisk, validate, type JobEvent, type Settings } from '../lib/generation'
import { markDiskDownload, openDiskTarget, removeDiskTarget, type DiskTarget } from '../lib/disk-output'
import type { PackageRequest } from '../lib/package'

export function useGenerationJob() {
  const job = shallowRef<JobEvent>({ id: '', stage: 'idle', progress: null })
  const resultUrl = ref('')
  const busy = computed(() => ['validating', 'generating', 'encoding', 'verifying'].includes(job.value.stage))
  const listeners = new Set<(event: JobEvent) => void>()
  let worker: Worker | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  let diskTarget: DiskTarget | undefined
  const downloading = new Map<string, DiskTarget>()
  function releaseWorker() {
    worker?.terminate()
    worker = undefined
    clearTimeout(timeout)
  }
  function clearUrl() {
    if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
    resultUrl.value = ''
  }
  function clearDisk() {
    if (diskTarget && !downloading.has(diskTarget.name)) {
      diskTarget.release()
      void removeDiskTarget(diskTarget.name)
    }
    diskTarget = undefined
  }
  function update(event: JobEvent) {
    job.value = event
    for (const listener of listeners) listener(event)
  }
  async function start(request: Settings | PackageRequest) {
    if (busy.value) return
    clearUrl()
    clearDisk()
    const id = crypto.randomUUID()
    const archive = 'files' in request ? request : undefined
    const input = 'files' in request ? undefined : { ...toRaw(request) }
    update({ id, stage: 'validating', progress: null, package: Boolean(archive) })
    function fail(error: string) {
      releaseWorker()
      clearDisk()
      update({ id, stage: 'failed', progress: null, error, package: Boolean(archive) })
    }
    const error = input && validate(input)
    if (error) { fail(error); return }
    try {
      const disk = input && needsDisk(input) ? await openDiskTarget(id, input) : undefined
      if (job.value.id !== id || !busy.value) {
        if (disk) {
          disk.release()
          void removeDiskTarget(disk.name)
        }
        return
      }
      diskTarget = disk
      const current = new Worker(new URL('../workers/generation.worker.ts', import.meta.url), { type: 'module' })
      worker = current
      current.onmessage = ({ data }: MessageEvent<JobEvent>) => {
        if (worker !== current || data.id !== id) return
        if (data.result) resultUrl.value = URL.createObjectURL(data.result.blob)
        update(data)
        if (data.stage === 'completed' || data.stage === 'failed') releaseWorker()
        if (data.stage === 'failed') clearDisk()
      }
      current.onerror = () => { if (worker === current) fail('Worker gagal dimuat atau berhenti.') }
      current.onmessageerror = () => { if (worker === current) fail('Hasil dari worker tidak bisa dibaca.') }
      if (!disk && !archive) timeout = setTimeout(() => fail('Pekerjaan melampaui batas waktu 60 detik.'), 60_000)
      current.postMessage(archive ? { id, archive } : { id, settings: input, disk: disk?.handle })
    } catch (cause) {
      if (job.value.id === id && busy.value) fail(cause instanceof Error ? cause.message : 'Browser tidak dapat menyiapkan pekerjaan.')
    }
  }
  function cancel() {
    if (!busy.value) return
    const id = job.value.id
    const current = worker
    const target = diskTarget
    if (current && target) {
      worker = undefined
      diskTarget = undefined
      clearTimeout(timeout)
      let closed = false
      const cleanup = () => {
        if (closed) return
        closed = true
        clearTimeout(deadline)
        current.terminate()
        target.release()
        void removeDiskTarget(target.name)
      }
      const deadline = setTimeout(cleanup, 15_000)
      // The worker closes its OPFS writer before acknowledging cancellation.
      current.onmessage = ({ data }: MessageEvent<JobEvent>) => {
        if (data.id === id && ['cancelled', 'completed', 'failed'].includes(data.stage)) cleanup()
      }
      current.onerror = cleanup
      current.onmessageerror = cleanup
      current.postMessage({ cancel: true })
    } else {
      releaseWorker()
      clearDisk()
    }
    update({ id, stage: 'cancelled', progress: null, package: job.value.package })
  }
  function subscribe(listener: (event: JobEvent) => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  function keepDownload() {
    if (!diskTarget) return
    markDiskDownload(diskTarget.name)
    downloading.set(diskTarget.name, diskTarget)
  }
  function dispose() {
    cancel()
    clearUrl()
    clearDisk()
    for (const target of downloading.values()) target.release()
    downloading.clear()
  }
  function pagehide(event: PageTransitionEvent) { if (!event.persisted) dispose() }
  onMounted(() => window.addEventListener('pagehide', pagehide))
  onBeforeUnmount(() => { window.removeEventListener('pagehide', pagehide); dispose(); listeners.clear() })
  return { job, busy, resultUrl, start, cancel, subscribe, keepDownload }
}
