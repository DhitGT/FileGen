import { diskBytes, filename, mimeFor, type Settings } from './generation'

export interface DiskTarget {
  handle: FileSystemFileHandle
  name: string
  release: () => void
}

const folder = () => navigator.storage.getDirectory().then(root => root.getDirectoryHandle('filegen-output', { create: true }))
const lockName = (name: string) => 'filegen-output:' + name
const retentionMs = 24 * 60 * 60 * 1000

function holdEntry(name: string): Promise<() => void> {
  if (!navigator.locks) return Promise.resolve(() => {})
  return new Promise((resolve, reject) => {
    void navigator.locks.request(lockName(name), () => new Promise<void>(release => resolve(release))).catch(reject)
  })
}

export function markDiskDownload(name: string) {
  try { localStorage.setItem(lockName(name), String(Date.now())) } catch { /* Storage may be restricted. */ }
}

async function pruneDiskOutputs(directory: FileSystemDirectoryHandle) {
  const iterable = directory as FileSystemDirectoryHandle & { entries?: () => AsyncIterable<[string, FileSystemHandle]> }
  if (!navigator.locks || !iterable.entries) return
  for await (const [name, entry] of iterable.entries()) {
    if (entry.kind !== 'file') continue
    await navigator.locks.request(lockName(name), { ifAvailable: true }, async (lock) => {
      if (!lock) return
      try {
        let downloadedAt = 0
        try { downloadedAt = Number(localStorage.getItem(lockName(name))) || 0 } catch { /* Optional timestamp. */ }
        const modifiedAt = (await (entry as FileSystemFileHandle).getFile()).lastModified
        if (Date.now() - Math.max(downloadedAt, modifiedAt) < retentionMs) return
        await directory.removeEntry(name)
        try { localStorage.removeItem(lockName(name)) } catch { /* Optional timestamp. */ }
      } catch {
        // Another tab may have removed the entry while the directory was being read.
      }
    })
  }
}

export async function openDiskTarget(id: string, settings: Settings): Promise<DiskTarget> {
  if (!navigator.storage?.getDirectory) throw new Error('Browser ini tidak menyediakan penyimpanan file besar.')
  const directory = await folder()
  await pruneDiskOutputs(directory).catch(() => {})
  const required = diskBytes(settings)
  const storage = await navigator.storage.estimate().catch(() => ({} as StorageEstimate))
  if (required !== null && storage.quota !== undefined && storage.usage !== undefined && required > storage.quota - storage.usage)
    throw new DOMException('Ruang penyimpanan browser yang tersedia lebih kecil dari ukuran file.', 'QuotaExceededError')
  const name = id + '.' + filename(settings).split('.').at(-1)
  const release = await holdEntry(name)
  try {
    return { name, handle: await directory.getFileHandle(name, { create: true }), release }
  } catch (error) {
    release()
    throw error
  }
}

export async function removeDiskTarget(name: string) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await (await folder()).removeEntry(name)
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') return
      // The browser may still be releasing the terminated worker's file lock.
      await new Promise(resolve => setTimeout(resolve, 80 * (attempt + 1)))
    }
  }
}

export async function writeDiskOutput(handle: FileSystemFileHandle, chunks: Iterable<Uint8Array<ArrayBuffer>>, settings: Settings, signal: AbortSignal) {
  signal.throwIfAborted()
  if (typeof handle.createSyncAccessHandle === 'function') {
    const writer = await handle.createSyncAccessHandle()
    try {
      let offset = 0
      let nextYield = 8 * 1024 * 1024
      for (const chunk of chunks) {
        signal.throwIfAborted()
        for (let written = 0; written < chunk.length;) {
          const count = writer.write(chunk.subarray(written), { at: offset })
          if (count < 1) throw new Error('Penyimpanan berhenti menerima data.')
          written += count
          offset += count
        }
        if (offset >= nextYield) {
          nextYield = offset + 8 * 1024 * 1024
          await new Promise(resolve => setTimeout(resolve, 0))
        }
      }
      signal.throwIfAborted()
      writer.flush()
    } finally {
      writer.close()
    }
  } else {
    const writer = await handle.createWritable()
    try {
      for (const chunk of chunks) {
        signal.throwIfAborted()
        await writer.write(chunk)
      }
      signal.throwIfAborted()
      await writer.close()
    } catch (error) {
      await writer.abort().catch(() => {})
      throw error
    }
  }
  signal.throwIfAborted()
  const file = await handle.getFile()
  return file.slice(0, file.size, mimeFor(settings.format))
}
