import { drawImage, documentContent, escapeMarkup, type Progress } from './encode'
import { mimeFor, randomWithSeed, type Settings } from './generation'

function svgImage(s: Settings) {
  const { width, height, color, transparent } = s
  const rect = (fill: string, extra = '') => `<rect width="100%" height="100%" fill="${fill}" ${extra}/>`
  const base = transparent ? '' : rect(color)
  const unit = Math.max(4, Math.ceil(Math.min(width, height) / 10))
  let body: string
  switch (s.pattern) {
    case 'Kotak-kotak':
      body = `<defs><pattern id="tiles" width="${unit * 2}" height="${unit * 2}" patternUnits="userSpaceOnUse"><path fill="${transparent ? color : '#fff1cb'}" d="M0 0h${unit}v${unit}H0zM${unit} ${unit}h${unit}v${unit}H${unit}z"/></pattern></defs>${base}${rect('url(#tiles)')}`
      break
    case 'Gradasi':
      body = `<defs><linearGradient id="shade" x2="100%" y2="100%"><stop stop-color="${color}"/><stop offset="1" stop-color="#ffc782" stop-opacity="${transparent ? 0 : 1}"/></linearGradient></defs>${rect('url(#shade)')}`
      break
    case 'Noise':
      body = `<defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="${Math.floor(randomWithSeed(s.seed)() * 65536)}"/><feColorMatrix type="saturate" values="0"/><feBlend in2="SourceGraphic" mode="multiply"/></filter></defs>${rect(color, `filter="url(#grain)" opacity="${transparent ? 0.6 : 1}"`)}`
      break
    case 'Geometris':
      body = `${base}<circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 3}" fill="${transparent ? color : '#fff1cb'}"/>`
      break
    case 'Teks': case 'Label resolusi': {
      const label = s.pattern === 'Teks' ? s.text.slice(0, 100) : `${width} × ${height}`
      const fontSize = Math.max(1, Math.min(width, height) / 7)
      body = `${base}<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="monospace" font-weight="bold" font-size="${fontSize}" fill="${transparent ? color : '#ffffff'}">${escapeMarkup(label)}</text>`
      break
    }
    default: body = rect(color, transparent ? 'opacity=".5"' : '')
  }
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`], { type: mimeFor(s.format) })
}

export async function encodeImage(s: Settings, progress: Progress, encoding: () => void) {
  if (s.format === 'SVG') {
    encoding()
    return svgImage(s)
  }
  const raster = s.format === 'JPG' ? { ...s, format: 'JPEG' }
    : s.format === 'BMP' ? { ...s, transparent: false } : s
  const canvas = drawImage(raster, progress)
  encoding()
  if (s.format === 'TIFF' || s.format === 'HEIC') {
    const { encodeSpecialImage } = await import('./special-image')
    return encodeSpecialImage(canvas, s)
  }
  if (s.format === 'BMP') {
    const { width, height } = canvas
    const context = canvas.getContext('2d')!
    const stride = Math.ceil(width * 3 / 4) * 4
    const header = new Uint8Array(54)
    const view = new DataView(header.buffer)
    header.set([66, 77])
    view.setUint32(2, header.length + stride * height, true)
    view.setUint32(10, header.length, true)
    view.setUint32(14, 40, true)
    view.setInt32(18, width, true)
    view.setInt32(22, -height, true)
    view.setUint16(26, 1, true)
    view.setUint16(28, 24, true)
    view.setUint32(34, stride * height, true)
    const parts = [header]
    for (let y = 0; y < height; y += 32) {
      const rows = Math.min(32, height - y)
      const pixels = context.getImageData(0, y, width, rows).data
      const out = new Uint8Array(stride * rows)
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < width; i++) {
          const source = (j * width + i) * 4
          const destination = j * stride + i * 3
          out[destination] = pixels[source + 2]!
          out[destination + 1] = pixels[source + 1]!
          out[destination + 2] = pixels[source]!
        }
      }
      parts.push(out)
    }
    return new Blob(parts, { type: mimeFor(s.format) })
  }
  if (s.format === 'GIF') {
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc')
    const { width, height } = canvas
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
    const format = s.transparent ? 'rgba4444' : 'rgb565'
    const palette = quantize(pixels, 256, { format, oneBitAlpha: s.transparent })
    const indices = applyPalette(pixels, palette, format)
    const transparentIndex = palette.findIndex(color => color[3] === 0)
    const gif = GIFEncoder()
    gif.writeFrame(indices, width, height, { palette, transparent: transparentIndex !== -1, transparentIndex })
    gif.finish()
    return new Blob([gif.bytes()], { type: mimeFor(s.format) })
  }
  return canvas.convertToBlob({ type: mimeFor(s.format), quality: s.quality / 100 })
}

export async function encodeRichDocument(s: Settings) {
  const text = documentContent(s)
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  if (s.format === 'DOCX') {
    const { Document, Packer, Paragraph } = await import('docx')
    const document = new Document({ sections: [{ children: lines.map(line => new Paragraph(line)) }] })
    return new Blob([await Packer.toArrayBuffer(document)], { type: mimeFor(s.format) })
  }
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const charset = new Set(font.getCharacterSet())
  for (const ch of text) {
    if (ch !== '\r' && ch !== '\n' && ch !== '\t' && !charset.has(ch.codePointAt(0)!))
      throw new Error('Font PDF ini tidak mendukung salah satu karakter. Pilih DOCX, TXT, atau ubah teks.')
  }
  let page = pdf.addPage([595, 842])
  let y = 790
  for (const line of lines) {
    // Fixed-width wrapping also handles words longer than the page.
    const parts = line.replace(/\t/g, '    ').match(/.{1,70}/gu) ?? ['']
    for (const part of parts) {
      if (y < 54) { page = pdf.addPage([595, 842]); y = 790 }
      page.drawText(part, { x: 44, y, size: 10, font })
      y -= 14
    }
  }
  const pdfBytes = await pdf.save()
  return new Blob([new Uint8Array(pdfBytes)], { type: mimeFor(s.format) })
}
