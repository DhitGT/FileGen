export const screenWidth = 28
export const screenHeight = 14
export const screenFrames = 8

type Pixel = (x: number, y: number, width: number, height: number, color: string) => void
type Screen = (pixel: Pixel, frame: number) => void

// Draw the screens at their native pixel size before projecting them onto the desks.
const screens: Record<string, Screen> = {
  intake(pixel, frame) {
    pixel(0, 0, 28, 14, '#56304b')
    pixel(2, 2, 24, 2, '#f7b581')
    for (let row = 0; row < 3; row++) {
      const y = 6 + row * 2
      pixel(3, y, 2, 1, row === Math.floor(frame / 3) ? '#fff2bc' : '#b77d83')
      pixel(7, y, 16 - row * 3, 1, '#e1a89f')
    }
  },
  binary(pixel, frame) {
    pixel(0, 0, 28, 14, '#152f35')
    for (let row = 0; row < 2; row++) {
      for (let column = 0; column < 6; column++) {
        const x = 3 + column * 4
        const y = 2 + row * 6
        const color = column === frame % 6 && row === 1 ? '#d2ffa6' : '#7edca6'
        const zero = ((column * 3 + row * 5 + frame) % 7) < 4
        pixel(x, y, zero ? 3 : 1, 4, color)
        if (zero) pixel(x + 1, y + 1, 1, 2, '#152f35')
      }
    }
  },
  audio(pixel, frame) {
    pixel(0, 0, 28, 14, '#17334f')
    pixel(2, 7, 24, 1, '#406784')
    const wave = [1, 3, 5, 4, 1, 2, 3, 1, 2, 4, 5, 3]
    for (let column = 0; column < wave.length; column++) {
      const height = wave[(column + frame) % wave.length]!
      pixel(3 + column * 2, 7 - height, 1, height * 2 + 1, column < 6 ? '#90ecf5' : '#e4b9ff')
    }
  },
  image(pixel, frame) {
    pixel(0, 0, 28, 14, '#493657')
    pixel(2, 2, 18, 10, '#92d2e8')
    pixel(15, 3, 3, 3, '#ffe4a0')
    pixel(6, 7, 4, 2, '#a186be')
    pixel(4, 9, 8, 2, '#a186be')
    pixel(2, 11, 18, 1, '#77ad93')
    const palette = ['#ffe4a0', '#ee9eb6', '#a18be1', '#90c9a7']
    palette.forEach((color, index) => pixel(22, 2 + index * 3, index === frame % 4 ? 4 : 3, 2, color))
  },
  document(pixel, frame) {
    pixel(0, 0, 28, 14, '#544769')
    pixel(5, 1, 18, 12, '#fff0d0')
    pixel(8, 3, 10, 1, '#a66b81')
    pixel(8, 5, 12, 1, '#ac9ab7')
    pixel(8, 7, 12, 1, '#ac9ab7')
    pixel(8, 9, 5 + frame % 5, 1, '#ac9ab7')
    pixel(14 + frame % 5, 9, 1, 2, '#8c589f')
  },
  dataset(pixel, frame) {
    pixel(0, 0, 28, 14, '#24394a')
    pixel(2, 2, 24, 2, '#77c7a9')
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 4; column++) {
        const active = (row * 4 + column) % 8 === frame
        pixel(2 + column * 6, 5 + row * 3, 5, 2, active ? '#d8eda7' : '#4e8288')
      }
    }
  },
  encode(pixel, frame) {
    pixel(0, 0, 28, 14, '#473344')
    for (let segment = 0; segment < 4; segment++) {
      const x = 2 + segment * 6
      pixel(x, 4, 5, 5, segment === Math.floor(frame / 2) ? '#ffd683' : '#a46c81')
      pixel(x + 1, 10, 3, 1, '#d49e82')
    }
  },
  inspect(pixel, frame) {
    pixel(0, 0, 28, 14, '#223842')
    for (let row = 0; row < 3; row++) {
      const y = 2 + row * 4
      const color = row <= Math.floor(frame / 3) ? '#bdf2a6' : '#64988a'
      pixel(3, y + 1, 1, 1, color)
      pixel(4, y + 2, 1, 1, color)
      pixel(5, y, 1, 2, color)
      pixel(8, y + 1, 15 - row * 2, 1, '#9ac5ca')
    }
  },
  console(pixel, frame) {
    pixel(0, 0, 28, 14, '#472d68')
    pixel(2, 11, 24, 2, '#81d098')
    pixel(14, 7, 9, 1, '#b79cf0')
    pixel(22, 3, 2, 2, '#f9d68c')
    const y = frame >= 2 && frame <= 5 ? 5 : 8
    pixel(4 + frame * 2, y, 3, 3, '#ffbd91')
  },
}

export function createOfficeMonitors() {
  const monitors = new Map<string, HTMLCanvasElement>()
  for (const [kind, draw] of Object.entries(screens)) {
    const atlas = document.createElement('canvas')
    atlas.width = screenWidth * screenFrames
    atlas.height = screenHeight
    const ctx = atlas.getContext('2d')!
    for (let frame = 0; frame < screenFrames; frame++) {
      draw((x, y, width, height, color) => {
        ctx.fillStyle = color
        ctx.fillRect(frame * screenWidth + x, y, width, height)
      }, frame)
    }
    monitors.set(kind, atlas)
  }
  return monitors
}
