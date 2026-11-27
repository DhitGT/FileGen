import { sha256 } from '@noble/hashes/sha2.js'
import { Zip, ZipPassThrough } from 'fflate'
import { memoryBytes } from './generation'
import { hexOf } from './inspect'
import { packageSizeError } from './package'

export function createZipOutput() {
  const parts: BlobPart[] = []
  const hash = sha256.create()
  let size = 0
  const names = new Set<string>()
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    size += chunk.length
    if (size > memoryBytes) throw new Error(packageSizeError)
    hash.update(chunk)
    parts.push(chunk as Uint8Array<ArrayBuffer>)
  })
  return {
    async add(name: string, blob: Blob, signal: AbortSignal) {
      if (names.has(name)) throw new Error('Nama file dalam ZIP harus unik.')
      if (size + blob.size > memoryBytes) throw new Error(packageSizeError)
      names.add(name)
      const entry = new ZipPassThrough(name)
      zip.add(entry)
      const reader = blob.stream().getReader()
      try {
        for (let next = await reader.read(); !next.done; next = await reader.read()) {
          signal.throwIfAborted()
          entry.push(next.value)
        }
        signal.throwIfAborted()
        entry.push(new Uint8Array(), true)
      } finally {
        await reader.cancel()
      }
    },
    finish() {
      zip.end()
      const blob = new Blob(parts, { type: 'application/zip' })
      return { blob, size, mime: blob.type, sha256: hexOf(hash.digest()).replace(/ /g, '') }
    },
    async verify(blob: Blob) {
      const head = new DataView(await blob.slice(0, 128).arrayBuffer())
      // fflate writes the fixed-size end record without an archive comment.
      const end = new DataView(await blob.slice(-22).arrayBuffer())
      if (head.getUint32(0, true) !== 0x04034b50 || end.getUint32(0, true) !== 0x06054b50
        || end.getUint16(10, true) !== names.size
        || end.getUint32(12, true) + end.getUint32(16, true) !== blob.size - 22) {
        throw new Error('Struktur ZIP tidak valid.')
      }
      return hexOf(new Uint8Array(head.buffer))
    },
  }
}
