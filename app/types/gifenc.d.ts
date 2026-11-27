declare module 'gifenc' {
  type PaletteFormat = 'rgb565' | 'rgba4444'
  export function quantize(data: Uint8ClampedArray, colors: number, options: { format: PaletteFormat, oneBitAlpha?: boolean }): number[][]
  export function applyPalette(data: Uint8ClampedArray, palette: number[][], format: PaletteFormat): Uint8Array<ArrayBuffer>
  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, width: number, height: number, options: { palette: number[][], transparent?: boolean, transparentIndex?: number }): void
    finish(): void
    bytes(): Uint8Array<ArrayBuffer>
  }
}
