import { open, readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'

const automaticFilename = (extension: string) => new RegExp(`^dummy-file-[a-f0-9]{8}-[a-f0-9]{4}\\.${extension.toLowerCase()}$`)

async function openGenerator(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Buka generator', exact: true }).click()
}

async function select(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}
async function chooseCard(page: Page, label: string, option: string) {
  await page.getByRole('group', { name: label, exact: true }).getByRole('radio', { name: option, exact: true }).check()
}
async function create(page: Page) {
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Status pembuatan' }).getByText('File siap', { exact: true })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Lihat detail', exact: true }).click()
  return page.getByRole('link', { name: 'Unduh file' })
}

async function configure(page: Page, category?: string) {
  await page.getByRole('button', { name: 'File tunggal', exact: true }).click()
  if (category) await page.getByRole('button', { name: category, exact: true }).click()
}

async function configurePackage(page: Page) {
  await page.getByRole('button', { name: 'Paket ZIP', exact: true }).click()
}

async function downloadPackage(page: Page) {
  await page.getByRole('button', { name: 'Buat ZIP', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Status pembuatan' }).getByText('ZIP siap', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lihat detail', exact: true }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Unduh ZIP' }).click()])
  const bytes = await readFile((await download.path())!)
  return { name: download.suggestedFilename(), entries: unzipSync(bytes) }
}

test('downloads a custom mixed ZIP with exact raw sizes and fresh names on repeat', async ({ page }) => {
  await openGenerator(page)
  await configurePackage(page)
  await select(page, 'Format', 'Kustom')
  await page.getByLabel('Ekstensi', { exact: true }).fill('fixture')
  await page.getByLabel('Ukuran per file', { exact: true }).fill('123')
  await select(page, 'Satuan', 'B')
  await page.getByLabel('Jumlah file', { exact: true }).fill('2')
  const firstItem = page.getByRole('button', { name: /^Item 1 · Biner/ })
  await firstItem.click()
  await expect(firstItem).toHaveAttribute('aria-expanded', 'false')
  await expect(firstItem).toContainText('fixture · 2 file')
  await expect(page.getByLabel('Ekstensi', { exact: true })).toBeHidden()
  await firstItem.press('Enter')
  await expect(page.getByLabel('Ekstensi', { exact: true })).toHaveValue('fixture')
  await page.getByRole('button', { name: 'Tambah item', exact: true }).click()
  await expect(firstItem).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('button', { name: /^Item 2 · Biner/ })).toBeFocused()
  await select(page, 'Kategori', 'Dokumen')
  await page.getByLabel('Jumlah karakter', { exact: true }).fill('53')

  const first = await downloadPackage(page)
  const archive = page.locator('.package-result-card')
  const binaryFiles = archive.getByRole('list', { name: 'Isi folder Biner' })
  const documents = archive.getByRole('list', { name: 'Isi folder Dokumen' })
  await expect(binaryFiles).toBeHidden()
  await archive.locator('summary').filter({ hasText: 'Biner' }).click()
  await expect(binaryFiles.getByRole('listitem')).toHaveCount(2)
  await archive.locator('summary').filter({ hasText: 'Dokumen' }).click()
  await expect(documents.getByRole('listitem')).toHaveCount(1)
  expect(first.name).toMatch(/^paket-[a-f0-9-]+\.zip$/)
  expect(Object.entries(first.entries).map(([name, bytes]) => [name.split('/')[0], name.split('.').at(-1), bytes.length]))
    .toEqual([['biner', 'fixture', 123], ['biner', 'fixture', 123], ['dokumen', 'txt', 53]])
  await configurePackage(page)
  const second = await downloadPackage(page)
  expect(second.name).not.toBe(first.name)
  expect(Object.keys(second.entries).some(name => name in first.entries)).toBe(false)
})

test('video package supports a chosen extension, custom dimensions and random settings', async ({ page }) => {
  await openGenerator(page)
  await configurePackage(page)
  await chooseCard(page, 'Template paket', 'Satu kategori')
  await select(page, 'Kategori', 'Video')
  await expect(page.getByText('Memeriksa encoder video di browser…')).toBeHidden()
  await page.locator('summary').filter({ hasText: 'Pengaturan paket' }).click()
  await select(page, 'Pilihan format', 'Pilih satu format')
  await select(page, 'Format', 'WebM')
  await page.getByRole('group', { name: 'Folder dalam paket' }).locator('summary').filter({ hasText: 'Video' }).click()
  await page.getByLabel('Durasi (detik)', { exact: true }).fill('0.25')
  await page.getByLabel('Lebar (px)', { exact: true }).fill('160')
  await page.getByLabel('Tinggi (px)', { exact: true }).fill('90')
  const { entries } = await downloadPackage(page)
  expect(Object.keys(entries)).toEqual([expect.stringMatching(/^video\/.+\.webm$/)])
  expect(Buffer.from(Object.values(entries)[0]!.slice(0, 4)).toString('hex')).toBe('1a45dfa3')
  await configurePackage(page)
  await page.locator('summary').filter({ hasText: 'Pengaturan paket' }).click()
  await select(page, 'Pilihan format', 'Format acak')
  await page.getByRole('switch', { name: 'Acak ukuran' }).click()
  await expect(page.getByLabel('Lebar (px)', { exact: true })).toHaveCount(0)
  await page.getByLabel('Jumlah file', { exact: true }).fill('2')
  const random = await downloadPackage(page)
  expect(Object.keys(random.entries)).toEqual([
    expect.stringMatching(/^video\/.+\.(webm|mp4|avi|mov|mkv)$/),
    expect.stringMatching(/^video\/.+\.(webm|mp4|avi|mov|mkv)$/),
  ])
})

test('all-category template exports all supported formats', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await openGenerator(page)
  const reloads: string[] = []
  page.on('request', request => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) reloads.push(request.url())
  })
  await configurePackage(page)
  await chooseCard(page, 'Template paket', 'Semua kategori')
  const preview = page.getByRole('group', { name: 'Folder dalam paket' })
  await expect(preview.locator('summary strong')).toHaveText(['Audio', 'Biner', 'Dataset', 'Dokumen', 'Gambar', 'Video'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await expect(preview.getByRole('list', { name: 'Format Biner' })).toBeHidden()
  await preview.locator('summary').filter({ hasText: 'Biner' }).click()
  await expect(preview.getByRole('list', { name: 'Format Biner' }).getByText('BIN', { exact: true })).toBeVisible()
  const { entries } = await downloadPackage(page)
  expect(reloads).toEqual([])
  const paths = Object.keys(entries)
  const folders = paths.map(path => path.split('/')[0])
  expect(folders).toEqual([...folders].sort())
  expect([...new Set(folders)]).toEqual(['audio', 'biner', 'dataset', 'dokumen', 'gambar', 'video'])
  const extensions = paths.map(name => name.split('.').at(-1))
  expect(extensions).toEqual(expect.arrayContaining(['bin', 'dat', 'wav', 'aiff', 'webm', 'svg', 'png', 'txt', 'docx', 'csv', 'sql']))
  expect(Object.keys(entries).filter(name => name.endsWith('.wav'))).toHaveLength(2)
})

test('generates a fresh automatic name for repeated single file jobs', async ({ page }) => {
  await openGenerator(page)
  await configure(page)
  await page.getByLabel('Ukuran presisi', { exact: true }).fill('1')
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
    await openGenerator(page)
    await configure(page, 'Video')
    await expect(page.getByText('Memeriksa encoder video di browser…')).toBeHidden()
    const unavailable = page.getByRole('radio', { name: `${format} · tidak tersedia`, exact: true })
    if (format === 'MP4') test.skip(await unavailable.count() > 0, 'Browser ini tidak menyediakan encoder H.264.')
    await chooseCard(page, 'Format', format)
    await chooseCard(page, 'Konten', 'Kotak bergerak')
    await page.getByLabel('Durasi video (detik)', { exact: true }).fill('1.3')
    await page.getByLabel('Lebar (px)', { exact: true }).fill('320')
    await page.getByLabel('Tinggi (px)', { exact: true }).fill('180')
    await chooseCard(page, 'Frame per detik', '15 FPS')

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

test('landing motion follows pause and reduced motion settings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const title = page.getByRole('heading', { name: 'File Generator', exact: true })
  const sample = page.getByRole('button', { name: 'Buat PNG', exact: true })
  const signal = page.locator('.fg-route-signal')
  await expect(title).toBeVisible()
  await expect(title).toHaveCSS('font-family', '"Doner Display", "Arial Black", sans-serif')
  const loadedFonts = await title.evaluate(async () => (await document.fonts.load('900 32px "Doner Display"')).length)
  expect(loadedFonts).toBeGreaterThan(0)
  const titleLayer = title.locator('.fg-glitch').first()
  await expect.poll(() => titleLayer.evaluate(element => getComputedStyle(element, '::before').animationName)).toBe('fg-glitch')
  await expect(sample).toHaveCSS('animation-name', 'fg-float')
  await expect(signal).toHaveCSS('animation-name', 'fg-route-run')
  const offset = await signal.evaluate(element => getComputedStyle(element).strokeDashoffset)
  await expect.poll(() => signal.evaluate(element => getComputedStyle(element).strokeDashoffset)).not.toBe(offset)

  const pause = page.getByRole('button', { name: 'Jeda animasi' })
  await pause.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  await expect(signal).toHaveCSS('animation-play-state', 'paused')
  await expect(sample).toHaveCSS('animation-play-state', 'paused')
  await expect.poll(() => titleLayer.evaluate(element => getComputedStyle(element, '::before').visibility)).toBe('hidden')

  await pause.click()
  await expect(signal).toHaveCSS('animation-play-state', 'running')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(signal).toHaveCSS('animation-name', 'none')
  await expect(sample).toHaveCSS('animation-name', 'none')
  await expect.poll(() => titleLayer.evaluate(element => getComputedStyle(element, '::after').animationName)).toBe('none')
})

test('About deep link and shortcuts work on desktop and mobile', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: 'Tentang FileGen', exact: true }).click()
  await expect(page).toHaveURL(/#about$/)
  const about = page.getByRole('region', { name: 'Tentang FileGen', exact: true })
  await expect(about.getByRole('heading')).toBeInViewport()
  await about.getByRole('button', { name: /^File tunggal/ }).click()
  await expect(page.getByRole('heading', { name: 'Buat file dummy' })).toBeFocused()

  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/?ref=test#about', { waitUntil: 'domcontentloaded' })
  await expect(about.getByRole('heading')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await about.getByRole('button', { name: /^Paket ZIP/ }).click()
  await expect(page.getByRole('heading', { name: 'Buat paket ZIP' })).toBeFocused()

  await page.getByRole('button', { name: 'FileGen, beranda' }).click()
  await about.getByRole('button', { name: /^Lihat hasil/ }).click()
  await expect(page.getByRole('heading', { name: 'Hasil pembuatan' })).toBeFocused()
})

test('mobile navigation and rotation preserve the file configuration', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'File Generator', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Konfigurasi file' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Buka generator', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Buat file', exact: true })).toBeEnabled()
  await expect(page.getByRole('heading', { name: 'Buat file dummy' })).toBeVisible()
  const filename = page.getByLabel('Nama file')
  await filename.fill('contoh')
  await expect(page.getByRole('region', { name: 'Ringkasan file' }).getByText('contoh.bin')).toBeVisible()
  await page.getByRole('slider', { name: 'Geser ukuran presisi' }).press('ArrowRight')
  await expect(page.getByRole('spinbutton', { name: 'Ukuran presisi' })).toHaveValue('11')
  await expect(page.getByRole('region', { name: 'Ringkasan file' }).getByText('11 MB')).toBeVisible()

  await configurePackage(page)
  await expect(page.getByRole('heading', { name: 'Buat paket ZIP' })).toBeFocused()
  await configure(page)
  await expect(page.getByRole('heading', { name: 'Buat file dummy' })).toBeFocused()
  await page.setViewportSize({ width: 800, height: 375 })
  await expect(filename).toHaveValue('contoh')
  await page.setViewportSize({ width: 375, height: 800 })
  await expect(filename).toHaveValue('contoh')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('generates requested formats with matching container signatures', async ({ page }) => {
  const cases = [
    { category: 'Gambar', format: 'JPG', offset: 0, header: 'ffd8ff' },
    { category: 'Gambar', format: 'TIFF', offset: 0, header: '4d4d002a' },
    { category: 'Gambar', format: 'HEIC', offset: 4, header: '66747970' },
    { category: 'Video', format: 'AVI', offset: 8, header: '41564920' },
    { category: 'Video', format: 'MOV', offset: 8, header: '71742020' },
    { category: 'Video', format: 'MKV', offset: 0, header: '1a45dfa3' },
    { category: 'Audio', format: 'MP3', offset: 0, header: '494433' },
    { category: 'Audio', format: 'M4A', offset: 4, header: '66747970' },
    { category: 'Audio', format: 'AMR', offset: 0, header: '2321414d520a' },
    { category: 'Audio', format: 'OGG', offset: 0, header: '4f676753' },
  ]
  await openGenerator(page)
  for (const { category, format, offset, header } of cases) {
    await test.step(format, async () => {
      await configure(page, category)
      await expect(page.getByText(/Memeriksa encoder (video|Opus) di browser/)).toBeHidden()
      if (['MOV', 'OGG'].includes(format) && await page.getByRole('radio', { name: format + ' · tidak tersedia', exact: true }).count()) return
      await chooseCard(page, 'Format', format)
      if (category === 'Audio') {
        await page.getByLabel('Durasi (detik)', { exact: true }).fill('0.25')
        await chooseCard(page, 'Konten', 'Sinus')
        if (format === 'MP3') {
          await page.getByRole('button', { name: 'Pengaturan lanjutan' }).click()
          await page.getByLabel('Judul metadata').fill('FileGen')
        }
      } else {
        await page.getByLabel('Lebar (px)', { exact: true }).fill('80')
        await page.getByLabel('Tinggi (px)', { exact: true }).fill('64')
        if (category === 'Video') await page.getByLabel('Durasi video (detik)', { exact: true }).fill('0.25')
      }
      const link = await create(page)
      const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
      expect(download.suggestedFilename()).toMatch(automaticFilename(format))
      const bytes = await readFile((await download.path())!)
      expect(bytes.subarray(offset, offset + header.length / 2).toString('hex')).toBe(header)
    })
  }
})

test('desktop generates exact raw bytes and verifies the download', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await openGenerator(page)
  await chooseCard(page, 'Format', 'Kustom')
  await chooseCard(page, 'Konten', 'Hex kustom')
  await page.getByLabel('Ekstensi').fill('blob')
  await page.getByLabel('Nama file').fill('exact')
  await page.getByLabel('Pola hex').fill('AB CD')
  await page.getByLabel('Ukuran presisi', { exact: true }).fill('7')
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
  await openGenerator(page)
  await configure(page, 'Audio')
  await expect(page.getByLabel('Durasi (detik)', { exact: true })).toHaveValue('5')
  await select(page, 'Satuan durasi', 'Jam')
  await expect(page.getByLabel('Durasi (jam)', { exact: true })).toHaveValue('5')
  await select(page, 'Satuan durasi', 'Menit')
  const duration = page.getByLabel('Durasi (menit)', { exact: true })
  await expect(duration).toHaveValue('5')
  await select(page, 'Satuan durasi', 'Detik')
  await page.getByLabel('Durasi (detik)', { exact: true }).fill('0.025')
  await select(page, 'Satuan durasi', 'Menit')
  await expect(duration).toHaveValue('0.025')
  await create(page)
  await expect.poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.duration)).toBe(1.5)
})

test('mobile verifies audio and supports PNG, TXT and CSV with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGenerator(page)
  await configure(page, 'Audio')
  await page.getByLabel('Durasi (detik)', { exact: true }).fill('0.5')
  await chooseCard(page, 'Konten', 'Sinus')
  await create(page)
  const audio = page.locator('audio')
  await expect(audio).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBe(0.5)
  await configure(page, 'Gambar')
  await page.getByLabel('Lebar (px)', { exact: true }).fill('80')
  await page.getByLabel('Tinggi (px)', { exact: true }).fill('50')
  await create(page)
  const image = page.getByRole('img', { name: 'Pratinjau gambar hasil generator' })
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => [element.naturalWidth, element.naturalHeight])).toEqual([80, 50])
  for (const [format, mime] of [['JPEG', 'image/jpeg'], ['WebP', 'image/webp']]) {
    await configure(page)
    await chooseCard(page, 'Format', format!)
    await create(page)
    await expect(page.getByText(mime!, { exact: true })).toBeVisible()
  }
  await configure(page, 'Dokumen')
  await chooseCard(page, 'Konten', 'Teks kustom')
  await page.getByLabel('Teks file').fill('Tes UTF-8 ☕')
  await create(page)
  await expect(page.getByText('Tes UTF-8 ☕', { exact: true })).toBeVisible()
  await configure(page, 'Dataset')
  await page.getByLabel('Baris data', { exact: true }).fill('5')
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
  await openGenerator(page)
  await configure(page)
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await page.getByRole('button', { name: 'Batalkan pekerjaan' }).click()
  await expect(page.getByRole('region', { name: 'Status pembuatan' }).getByText('Dibatalkan', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Unduh file' })).toHaveCount(0)
  await configure(page)
  await create(page)
})

test('creates and downloads a 3,000-second stereo WAV through browser storage', async ({ page }) => {
  test.setTimeout(120_000)
  await openGenerator(page)
  await configure(page, 'Audio')
  await select(page, 'Satuan durasi', 'Menit')
  await page.getByLabel('Durasi (menit)', { exact: true }).fill('50')
  await expect(page.getByLabel('Durasi (menit)', { exact: true })).toHaveValue('50')
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Status pembuatan' }).getByText('File siap', { exact: true })).toBeVisible({ timeout: 75_000 })
  await page.getByRole('button', { name: 'Lihat detail', exact: true }).click()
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
  await openGenerator(page)
  await configure(page, 'Gambar')
  await page.getByLabel('Lebar (px)', { exact: true }).fill('63')
  await page.getByLabel('Tinggi (px)', { exact: true }).fill('48')
  for (const format of ['GIF', 'BMP', 'SVG']) {
    if (format !== 'GIF') await configure(page)
    await chooseCard(page, 'Format', format)
    await create(page)
    await expect(page.getByText(automaticFilename(format)).last()).toBeVisible()
    await expect.poll(() => page.getByRole('img', { name: 'Pratinjau gambar hasil generator' }).evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(63)
  }
  await configure(page, 'Dokumen')
  for (const format of ['PDF', 'DOCX']) {
    if (format !== 'PDF') await configure(page)
    await chooseCard(page, 'Format', format)
    const link = await create(page)
    await expect(link).toHaveAttribute('download', automaticFilename(format))
  }
})

test('cancelling a disk-backed job removes the temporary file and a later large raw file downloads exactly', async ({ page }) => {
  await openGenerator(page)
  const fileCount = () => page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const directory = await root.getDirectoryHandle('filegen-output', { create: true })
    let count = 0
    for await (const entry of directory.values()) if (entry.kind === 'file') count++
    return count
  })
  await configure(page)
  await page.getByLabel('Ukuran presisi', { exact: true }).fill('1024')
  await select(page, 'Satuan ukuran', 'MiB')
  await chooseCard(page, 'Konten', 'Acak')
  await page.getByRole('button', { name: 'Buat file', exact: true }).click()
  await expect.poll(fileCount).toBe(1)
  await page.getByRole('button', { name: 'Batalkan pekerjaan' }).click()
  await expect.poll(fileCount).toBe(0)
  await expect(page.getByRole('region', { name: 'Status pembuatan' }).getByText('Dibatalkan', { exact: true })).toBeVisible()
  await configure(page)
  await page.getByLabel('Ukuran presisi', { exact: true }).fill('80')
  await chooseCard(page, 'Konten', 'Nol')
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
