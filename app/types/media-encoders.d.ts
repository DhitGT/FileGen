declare module 'utif' {
  interface ImageDirectory {
    t256?: number[]
    t257?: number[]
    t273?: number[]
    t279?: number[]
  }
  const tiff: {
    encodeImage(rgba: ArrayBuffer, width: number, height: number, metadata?: Record<string, number[]>): ArrayBuffer
    decode(data: ArrayBuffer): ImageDirectory[]
    decodeImage(data: ArrayBuffer, directory: ImageDirectory): void
  }
  export default tiff
}

declare module 'benz-amr-recorder/src/amrnb.js' {
  export default function startAmrWorker(): void
}
