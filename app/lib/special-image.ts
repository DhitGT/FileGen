import { mimeFor, type Settings } from './generation'

export async function encodeSpecialImage(canvas: OffscreenCanvas, s: Settings) {
  const pixels = canvas.getContext('2d')!.getImageData(0, 0, s.width, s.height)
  if (s.format === 'TIFF') {
    const { default: tiff } = await import('utif')
    // Canvas returns straight alpha. TIFF tag 338 value 2 records unassociated alpha.
    return new Blob([tiff.encodeImage(pixels.data.buffer, s.width, s.height, { t338: [2] })], { type: mimeFor(s.format) })
  }
  const [{ heic }, { default: wasm }] = await Promise.all([
    import('@pbk20191/icodec'), import('@pbk20191/icodec/heic-enc.wasm?url'),
  ])
  await heic.loadEncoder(wasm)
  const chroma = s.width % 2 || s.height % 2 ? '444' : '420'
  const encoded = heic.encode({ width: s.width, height: s.height, data: pixels.data, depth: 8 }, { quality: s.quality, preset: 'ultrafast', chroma })
  return new Blob([new Uint8Array(encoded)], { type: mimeFor(s.format) })
}

export async function inspectSpecialImage(blob: Blob, s: Settings) {
  const bytes = await blob.arrayBuffer()
  let width: number | undefined
  let height: number | undefined
  if (s.format === 'TIFF') {
    const { default: tiff } = await import('utif')
    const page = tiff.decode(bytes)[0]
    if (page && page.t273?.[0] === 1000 && page.t279?.[0] === bytes.byteLength - 1000) {
      width = page.t256?.[0]
      height = page.t257?.[0]
      if (width === s.width && height === s.height) tiff.decodeImage(bytes, page)
    }
  } else {
    const [{ heic }, { default: wasm }] = await Promise.all([
      import('@pbk20191/icodec'), import('@pbk20191/icodec/heic-dec.wasm?url'),
    ])
    await heic.loadDecoder(wasm)
    const decoded = heic.decode(bytes)
    width = decoded.width
    height = decoded.height
  }
  if (width !== s.width || height !== s.height) throw new Error('Struktur atau resolusi gambar tidak sesuai.')
  return { signature: s.format, width, height, codec: s.format }
}
