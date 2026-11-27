import { open, readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'

const automaticFilename = (extension: string) => new RegExp(`^dummy-file-[a-f0-9]{8}-[a-f0-9]{4}\\.${extension.toLowerCase()}$`)

async function select(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}
async function create(page: Page) {
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await expect(page.locator('#boss-phone').getByText('File siap', { exact: true })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Buka Storage', exact: true }).click()
  return page.getByRole('link', { name: 'Unduh file' })
}

async function configure(page: Page, category?: string) {
  const phone = page.locator('#boss-phone')
  if (await phone.isVisible()) await phone.getByRole('button', { name: 'Layar utama HP' }).click()
  else await page.getByRole('button', { name: 'Buka HP', exact: true }).click()
  await phone.getByRole('button', { name: 'Pesan file', exact: true }).click()
  if (category) await phone.getByRole('button', { name: category, exact: true }).click()
}

async function configurePackage(page: Page) {
  await expect(page.getByRole('region', { name: 'Peta kantor interaktif' })).toBeVisible()
  const phone = page.locator('#boss-phone')
  if (await phone.isVisible()) await phone.getByRole('button', { name: 'Layar utama HP' }).click()
  else await page.getByRole('button', { name: 'Buka HP', exact: true }).click()
  await phone.getByRole('button', { name: 'Paket', exact: true }).click()
}

async function downloadPackage(page: Page) {
  await page.getByRole('button', { name: 'Buat ZIP', exact: true }).click()
  await expect(page.locator('#boss-phone').getByText('ZIP siap', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Buka Storage', exact: true }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Unduh ZIP' }).click()])
  const bytes = await readFile((await download.path())!)
  return { name: download.suggestedFilename(), entries: unzipSync(bytes) }
}

test('downloads a custom mixed ZIP with exact raw sizes and fresh names on repeat', async ({ page }) => {
  await page.goto('/')
  await configurePackage(page)
  await select(page, 'Format', 'Kustom')
  await page.getByLabel('Ekstensi', { exact: true }).fill('fixture')
  await page.getByLabel('Ukuran per file', { exact: true }).fill('123')
  await select(page, 'Satuan', 'B')
  await page.getByLabel('Jumlah file', { exact: true }).fill('2')
  await page.getByRole('button', { name: 'Tambah item', exact: true }).click()
  await page.getByRole('region', { name: 'Item 2' }).getByRole('combobox', { name: 'Kategori', exact: true }).click()
  await page.getByRole('option', { name: 'Dokumen', exact: true }).click()
  await page.getByLabel('Jumlah karakter', { exact: true }).fill('53')

  const first = await downloadPackage(page)
  await expect(page.getByRole('list', { name: 'Daftar file dalam ZIP' }).getByRole('listitem')).toHaveCount(3)
  expect(first.name).toMatch(/^paket-[a-f0-9-]+\.zip$/)
  expect(Object.entries(first.entries).map(([name, bytes]) => [name.split('.').at(-1), bytes.length]))
    .toEqual([['fixture', 123], ['fixture', 123], ['txt', 53]])
  await configurePackage(page)
  const second = await downloadPackage(page)
  expect(second.name).not.toBe(first.name)
  expect(Object.keys(second.entries).some(name => name in first.entries)).toBe(false)
})

test('video package supports a chosen extension, custom dimensions and random settings', async ({ page }) => {
  await page.goto('/')
  await configurePackage(page)
  await select(page, 'Template paket', 'Khusus video')
  await expect(page.getByText('Memeriksa encoder video di browser…')).toBeHidden()
  await select(page, 'Pilihan format', 'Pilih satu format')
  await select(page, 'Format', 'WebM')
  await page.getByLabel('Durasi (detik)', { exact: true }).fill('0.25')
  await page.getByLabel('Lebar (px)', { exact: true }).fill('160')
  await page.getByLabel('Tinggi (px)', { exact: true }).fill('90')
  const { entries } = await downloadPackage(page)
  expect(Object.keys(entries)).toEqual([expect.stringMatching(/\.webm$/)])
  expect(Buffer.from(Object.values(entries)[0]!.slice(0, 4)).toString('hex')).toBe('1a45dfa3')
  await configurePackage(page)
  await select(page, 'Pilihan format', 'Format acak')
  await page.getByRole('switch', { name: 'Acak ukuran' }).click()
  await expect(page.getByLabel('Lebar (px)', { exact: true })).toHaveCount(0)
  await page.getByLabel('Jumlah file', { exact: true }).fill('2')
  const random = await downloadPackage(page)
  expect(Object.keys(random.entries)).toEqual([expect.stringMatching(/\.(webm|mp4)$/), expect.stringMatching(/\.(webm|mp4)$/)])
})

test('all-category template exports all supported formats', async ({ page }) => {
  await page.goto('/')
  await configurePackage(page)
  await select(page, 'Template paket', 'Semua kategori')
  const { entries } = await downloadPackage(page)
  const extensions = Object.keys(entries).map(name => name.split('.').at(-1))
  expect(extensions).toEqual(expect.arrayContaining(['bin', 'dat', 'wav', 'aiff', 'webm', 'svg', 'png', 'txt', 'docx', 'csv', 'sql']))
  expect(Object.keys(entries).filter(name => name.endsWith('.wav'))).toHaveLength(2)
})

test('generates a fresh automatic name for repeated single file jobs', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Peta kantor interaktif' })).toBeVisible()
  await configure(page)
  await page.getByLabel('Ukuran presisi').fill('1')
  await select(page, 'Satuan ukuran', 'B')
  const first = await (await create(page)).getAttribute('download')
  await configure(page)
  const second = await (await create(page)).getAttribute('download')
  expect(first).toMatch(automaticFilename('bin'))
  expect(second).toMatch(automaticFilename('bin'))
  expect(second).not.toBe(first)
})

for (const { format, codec, signature, offset } of [
  { format: 'WebM', codec: 'VP8', signature: '1a45dfa3', offset: 0 },
  { format: 'MP4', codec: 'H.264', signature: '66747970', offset: 4 },
]) {
  test(`creates, plays and downloads a dummy ${format} video`, async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('region', { name: 'Peta kantor interaktif' })).toBeVisible()
    await configure(page, 'Video')
    await expect(page.getByText('Memeriksa encoder video di browser…')).toBeHidden()
    await page.getByRole('combobox', { name: 'Format', exact: true }).click()
    const unavailable = page.getByRole('option', { name: `${format} · tidak tersedia`, exact: true })
    if (format === 'MP4') test.skip(await unavailable.count() > 0, 'Browser ini tidak menyediakan encoder H.264.')
    await page.getByRole('option', { name: format, exact: true }).click()
    await select(page, 'Konten', 'Kotak bergerak')
    await page.getByLabel('Durasi video (detik)', { exact: true }).fill('1.3')
    await page.getByLabel('Lebar (px)', { exact: true }).fill('320')
    await page.getByLabel('Tinggi (px)', { exact: true }).fill('180')
    await select(page, 'Frame per detik', '15 FPS')

    const link = await create(page)
    const video = page.getByLabel('Pratinjau video', { exact: true })
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => [element.videoWidth, element.videoHeight])).toEqual([320, 180])
    expect(await video.evaluate((element: HTMLVideoElement) => element.duration)).toBeCloseTo(20 / 15, 2)
    await expect(page.getByText(codec, { exact: true })).toBeVisible()
    await video.evaluate(async (element: HTMLVideoElement) => {
      element.muted = true
      await element.play()
    })
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(.1)

    const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
    expect(download.suggestedFilename()).toMatch(automaticFilename(format))
    const file = await open(await download.path(), 'r')
    try {
      const head = Buffer.alloc(4)
      await file.read(head, 0, head.length, offset)
      expect(head.toString('hex')).toBe(signature)
    } finally {
      await file.close()
    }
  })
}

test('lists six CCTV feeds in one scrollable column and tracks staff separately from the main camera', async ({ page }) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image: CanvasImageSource, ...coordinates: number[]) {
      if (this.canvas.closest('.staff-feed')) this.canvas.dataset.crop = coordinates.join(',')
      Reflect.apply(draw, this, [image, ...coordinates])
    }
  })
  await page.goto('/')
  await expect(page.getByRole('banner')).toHaveCount(0)
  const panel = page.getByRole('complementary', { name: 'CCTV maskot' })
  const list = panel.getByRole('list', { name: 'Daftar kamera' })
  const feeds = panel.getByRole('figure', { name: /^CCTV / })
  await expect(feeds).toHaveCount(6)
  const first = (await feeds.first().boundingBox())!
  const second = (await feeds.nth(1).boundingBox())!
  expect(second.x).toBe(first.x)
  expect(second.y).toBeGreaterThan(first.y)
  await expect(feeds.last()).not.toBeInViewport({ ratio: 1 })
  await list.hover()
  await page.mouse.wheel(0, 450)
  await expect(feeds.last()).toBeInViewport({ ratio: 1 })
  await expect(page.getByLabel('Tingkat zoom')).toHaveText('100%')
  const crops = () => feeds.locator('canvas').evaluateAll(elements => elements.map(element => (element as HTMLCanvasElement).dataset.crop))
  await expect.poll(async () => new Set((await crops()).filter(Boolean)).size).toBe(6)
  const before = await crops()
  await expect.poll(crops).not.toEqual(before)

  await page.getByRole('button', { name: 'Jeda animasi' }).click()
  await expect(panel.getByText('Kamera dijeda')).toBeVisible()
  const paused = await crops()
  await page.getByRole('button', { name: 'Perbesar' }).click()
  expect(await crops()).toEqual(paused)
})

test('camera pans independently and staff open the right app on the boss phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Peta kantor interaktif' })
  const office = page.getByRole('img', { name: /kantor isometrik/i })
  const percentage = page.getByLabel('Tingkat zoom')
  await expect(office).toBeVisible()
  const original = (await office.boundingBox())!
  const city = page.locator('.office-city canvas[data-layer="city"]')
  const sky = page.locator('.office-city canvas[data-layer="sky"]')
  await expect(page.locator('.office-city canvas')).toHaveCount(2)
  const originalCity = (await city.boundingBox())!

  await page.getByRole('button', { name: 'Perbesar' }).click()
  await expect(percentage).toHaveText('125%')
  await map.focus()
  const beforePan = (await office.boundingBox())!
  const cityBeforePan = (await city.boundingBox())!
  const skyBeforePan = (await sky.boundingBox())!
  expect(cityBeforePan.width).toBeGreaterThan(originalCity.width)
  await page.keyboard.press('ArrowRight')
  expect((await office.boundingBox())!.x).toBeLessThan(beforePan.x)
  const cityShift = cityBeforePan.x - (await city.boundingBox())!.x
  const skyShift = skyBeforePan.x - (await sky.boundingBox())!.x
  expect(skyShift).toBeGreaterThan(0)
  expect(cityShift).toBeGreaterThan(skyShift)
  await page.keyboard.press('0')
  await expect(percentage).toHaveText('100%')
  expect(await office.boundingBox()).toEqual(original)
  expect(await city.boundingBox()).toEqual(originalCity)

  const mochi = page.getByRole('button', { name: 'Mochi, Pesan file' })
  const marker = (await mochi.boundingBox())!
  await page.mouse.move(marker.x + marker.width / 2, marker.y + marker.height / 2)
  await page.mouse.down()
  await page.mouse.move(marker.x + marker.width / 2 + 64, marker.y + marker.height / 2, { steps: 5 })
  await page.mouse.up()
  expect((await office.boundingBox())!.x).toBeGreaterThan(original.x)
  await expect(page.getByRole('heading', { name: 'HP Bos' })).toBeVisible()
  await page.mouse.wheel(0, -160)
  await expect(percentage).not.toHaveText('100%')
  await page.getByRole('button', { name: 'Reset kamera' }).click()
  await expect(percentage).toHaveText('100%')

  await mochi.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Pesan file', exact: true })).toBeFocused()
  await expect(page.getByText('Untuk Mochi · Penerimaan')).toBeVisible()
  await page.getByRole('button', { name: 'Ollie, Periksa hasil' }).click()
  await expect(page.getByRole('heading', { name: 'Storage', exact: true })).toBeFocused()
})

test.describe('touch controls', () => {
  test.use({ viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('pinching and dragging move the office, and tapping a staff badge opens the phone', async ({ page }) => {
    await page.goto('/')
    const office = page.getByRole('img', { name: /kantor isometrik/i })
    await expect(office).toBeVisible()
    const map = (await page.getByRole('region', { name: 'Peta kantor interaktif' }).boundingBox())!
    const touch = await page.context().newCDPSession(page)
    const x = map.x + map.width / 2
    const y = map.y + map.height / 2
    const points = (distance: number) => [{ x: x - distance, y, id: 1 }, { x: x + distance, y, id: 2 }]
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(25) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(70) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.getByLabel('Tingkat zoom')).not.toHaveText('100%')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset kamera' }).tap()
    const beforePan = (await office.boundingBox())!
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 100, y: y - 98 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 40, y: y - 98 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    expect((await office.boundingBox())!.x).toBeGreaterThan(beforePan.x)
    await page.getByRole('button', { name: 'Reset kamera' }).tap()

    const badge = (await page.getByRole('button', { name: 'Mochi, Pesan file' }).locator('.staff-badge').boundingBox())!
    await page.touchscreen.tap(badge.x + badge.width / 2, badge.y + badge.height / 2)
    await expect(page.getByRole('dialog', { name: 'HP bos' }).getByRole('heading', { name: 'Pesan file' })).toBeVisible()
    await page.getByRole('button', { name: 'Tutup HP' }).tap()
    await page.getByRole('button', { name: 'CCTV', exact: true }).tap()
    const cameras = page.getByRole('list', { name: 'Daftar kamera' })
    await expect(cameras.locator('canvas')).toHaveCount(6)
    const list = (await cameras.boundingBox())!
    const start = { x: list.x + list.width / 2, y: list.y + list.height - 14 }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, y: start.y - 140 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.getByRole('figure', { name: 'CCTV Pudding' })).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'Perkecil' }).tap()
    await expect(page.getByLabel('Tingkat zoom')).toHaveText('80%')
  })
})

test('desktop generates exact raw bytes and verifies the download', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await page.goto('/')
  await expect(page.getByRole('img', { name: /kantor isometrik/i })).toBeVisible()
  await page.getByRole('button', { name: 'Jeda animasi' }).click()
  await expect(page.getByRole('button', { name: 'Lanjutkan animasi' })).toBeVisible()
  await page.getByRole('button', { name: 'Mochi, Pesan file' }).click()
  await select(page, 'Format', 'Kustom')
  await select(page, 'Konten', 'Hex kustom')
  await page.getByLabel('Ekstensi').fill('blob')
  await page.getByLabel('Nama file').fill('exact')
  await page.getByLabel('Pola hex').fill('AB CD')
  await page.getByLabel('Ukuran presisi').fill('7')
  await select(page, 'Satuan ukuran', 'B')
  const link = await create(page)
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  expect(download.suggestedFilename()).toBe('exact.blob')
  expect([...await readFile((await download.path())!)]).toEqual([171, 205, 171, 205, 171, 205, 171])
  await page.getByRole('button', { name: 'Pratinjau hex' }).click()
  await expect(page.getByText('ab cd ab cd ab cd ab')).toBeVisible()
  expect(errors).toEqual([])
})

test('keeps the entered audio duration when switching units', async ({ page }) => {
  await page.goto('/')
  await configure(page, 'Audio')
  await expect(page.getByLabel('Durasi (detik)')).toHaveValue('5')
  await select(page, 'Satuan durasi', 'Jam')
  await expect(page.getByLabel('Durasi (jam)')).toHaveValue('5')
  await select(page, 'Satuan durasi', 'Menit')
  const duration = page.getByLabel('Durasi (menit)')
  await expect(duration).toHaveValue('5')
  await select(page, 'Satuan durasi', 'Detik')
  await page.getByLabel('Durasi (detik)').fill('0.025')
  await select(page, 'Satuan durasi', 'Menit')
  await expect(duration).toHaveValue('0.025')
  await create(page)
  await expect.poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.duration)).toBe(1.5)
})

test('mobile verifies audio and supports PNG, TXT and CSV with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('img', { name: /kantor isometrik/i })).toBeVisible()
  await expect(page.getByText('Gerakan dikurangi')).toBeVisible()
  await configure(page, 'Audio')
  await page.getByLabel('Durasi (detik)').fill('0.5')
  await select(page, 'Konten', 'Sinus')
  await create(page)
  const audio = page.locator('audio')
  await expect(audio).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBe(0.5)
  await configure(page, 'Gambar')
  await page.getByLabel('Lebar (px)').fill('80')
  await page.getByLabel('Tinggi (px)').fill('50')
  await create(page)
  const image = page.getByRole('img', { name: 'Pratinjau gambar hasil generator' })
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => [element.naturalWidth, element.naturalHeight])).toEqual([80, 50])
  for (const [format, mime] of [['JPEG', 'image/jpeg'], ['WebP', 'image/webp']]) {
    await configure(page)
    await select(page, 'Format', format!)
    await create(page)
    await expect(page.getByText(mime!, { exact: true })).toBeVisible()
  }
  await configure(page, 'Dokumen')
  await select(page, 'Konten', 'Teks kustom')
  await page.getByLabel('Teks file').fill('Tes UTF-8 ☕')
  await create(page)
  await expect(page.getByText('Tes UTF-8 ☕', { exact: true })).toBeVisible()
  await configure(page, 'Dataset')
  await page.getByLabel('Baris data').fill('5')
  await create(page)
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('cancellation terminates the active worker and allows another job', async ({ page }) => {
  await page.addInitScript(() => {
    const OriginalWorker = window.Worker
    let first = true
    window.Worker = class extends OriginalWorker {
      override postMessage(message: unknown) {
        if (!first) { super.postMessage(message); return }
        first = false
        setTimeout(() => super.postMessage(message), 1500)
      }
    }
  })
  await page.goto('/')
  await expect(page.getByRole('img', { name: /kantor isometrik/i })).toBeVisible()
  await configure(page)
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await page.getByRole('button', { name: 'Batalkan pekerjaan' }).click()
  await expect(page.locator('#boss-phone').getByText('Dibatalkan', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Unduh file' })).toHaveCount(0)
  await configure(page)
  await create(page)
})

test('creates and downloads a 3,000-second stereo WAV through browser storage', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await expect(page.getByRole('img', { name: /kantor isometrik/i })).toBeVisible()
  await configure(page, 'Audio')
  const duration = page.getByLabel('Durasi (detik)')
  await duration.fill('3000')
  await select(page, 'Satuan durasi', 'Menit')
  await expect(page.getByLabel('Durasi (menit)')).toHaveValue('50')
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await expect(page.locator('#boss-phone').getByText('File siap', { exact: true })).toBeVisible({ timeout: 75_000 })
  await page.getByRole('button', { name: 'Buka Storage', exact: true }).click()
  await expect(page.getByText('529.200.044 byte', { exact: true })).toBeVisible()
  const audio = page.locator('audio')
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBe(3000)
  await audio.evaluate(async (element: HTMLAudioElement) => { element.muted = true; await element.play() })
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(0)
  await audio.evaluate((element: HTMLAudioElement) => element.pause())
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Unduh file' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(automaticFilename('wav'))
  const file = await open((await download.path())!)
  try {
    const header = Buffer.alloc(44)
    const { bytesRead } = await file.read(header, 0, header.length, 0)
    expect(bytesRead).toBe(44)
    expect(header.toString('ascii', 0, 4)).toBe('RIFF')
    expect(header.readUInt32LE(40)).toBe(529_200_000)
    expect(header.readUInt32LE(40) / header.readUInt32LE(28)).toBe(3000)
    expect((await file.stat()).size).toBe(529_200_044)
  } finally {
    await file.close()
  }
})

test('extra raster and vector encoders make decodable previews and rich formats download', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: /kantor isometrik/i })).toBeVisible()
  await configure(page, 'Gambar')
  await page.getByLabel('Lebar (px)').fill('63')
  await page.getByLabel('Tinggi (px)').fill('48')
  for (const format of ['GIF', 'BMP', 'SVG']) {
    if (format !== 'GIF') await configure(page)
    await select(page, 'Format', format)
    await create(page)
    await expect(page.getByText(automaticFilename(format)).last()).toBeVisible()
    await expect.poll(() => page.getByRole('img', { name: 'Pratinjau gambar hasil generator' }).evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(63)
  }
  await configure(page, 'Dokumen')
  for (const format of ['PDF', 'DOCX']) {
    if (format !== 'PDF') await configure(page)
    await select(page, 'Format', format)
    const link = await create(page)
    await expect(link).toHaveAttribute('download', automaticFilename(format))
  }
})

test('cancelling a disk-backed job removes the temporary file and a later large raw file downloads exactly', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: /kantor isometrik/i })).toBeVisible()
  const fileCount = () => page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const directory = await root.getDirectoryHandle('filegen-output', { create: true })
    let count = 0
    for await (const entry of directory.values()) if (entry.kind === 'file') count++
    return count
  })
  await configure(page)
  await page.getByLabel('Ukuran presisi').fill('1024')
  await select(page, 'Satuan ukuran', 'MiB')
  await select(page, 'Konten', 'Acak')
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await expect.poll(fileCount).toBe(1)
  await page.getByRole('button', { name: 'Batalkan pekerjaan' }).click()
  await expect.poll(fileCount).toBe(0)
  await expect(page.locator('#boss-phone').getByText('Dibatalkan', { exact: true })).toBeVisible()
  await configure(page)
  await page.getByLabel('Ukuran presisi').fill('80')
  await select(page, 'Konten', 'Nol')
  const link = await create(page)
  await expect(page.getByText('83.886.080 byte', { exact: true }).first()).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  const file = await open((await download.path())!)
  try {
    expect((await file.stat()).size).toBe(80 * 1024 * 1024)
    const end = Buffer.alloc(1, 255)
    expect((await file.read(end, 0, 1, 80 * 1024 * 1024 - 1)).bytesRead).toBe(1)
    expect(end[0]).toBe(0)
  } finally {
    await file.close()
  }
})
