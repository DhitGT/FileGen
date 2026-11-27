import assert from 'node:assert/strict'
import { test } from 'node:test'
import { binary, dataset, documentText, wav } from '../app/lib/encode'
import { audioSize, defaults, estimate, filename, needsDisk, validate, type Settings } from '../app/lib/generation'
import { encodeRichDocument } from '../app/lib/encode-extra'
import { verify } from '../app/lib/inspect'

const noop = () => {}
test('raw bytes are exact across chunk boundaries and zero-byte files verify', async () => {
  const raw: Settings = { ...defaults, amount: 262_147, unit: 'B', pattern: 'Hex kustom', hex: '0a 0b 0c' }
  const file = binary(raw, noop)
  assert.equal((await verify(file, raw)).size, 262_147)
  assert.deepEqual([...new Uint8Array(await file.slice(262_143).arrayBuffer())], [10, 11, 12, 10])
  const empty = { ...raw, amount: 0 }
  assert.equal((await verify(binary(empty, noop), empty)).sha256, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  assert.equal(validate({ ...raw, amount: 0.01, unit: 'B' }) !== null, true)
  assert.equal(binary({ ...raw, amount: 1.001, unit: 'KB' }, noop).size, 1001)
  assert.equal(validate({ ...raw, format: 'Kustom', extension: 'exe' }) !== null, true)
  assert.equal(filename({ ...raw, name: 'CON' }), '_CON.bin')
})

test('WAV has a compliant RIFF chunk pad, INFO title and verified frame duration', async () => {
  const settings: Settings = { ...defaults, category: 'audio', format: 'WAV', pattern: 'Hening', rate: 8000, duration: 81 / 8000, channels: 1, depth: 8, title: 'Kantor' }
  const file = wav(settings, noop)
  assert.equal(validate(settings), null)
  assert.equal(file.size, estimate(settings))
  const result = await verify(file, settings)
  assert.equal(result.duration, 81 / 8000)
  assert.equal(result.bitrate, 64_000)
  assert.equal(result.title, 'Kantor')
  assert.ok(result.waveform?.every(peak => peak === 0))
  assert.match(new TextDecoder().decode(await file.slice(36, 63).arrayBuffer()), /LIST.*INFOINAM.*Kantor/s)
  assert.equal(new Uint8Array(await file.slice(-2).arrayBuffer())[0], 128)
  await assert.rejects(verify(file.slice(0, -2, file.type), settings))
  assert.equal(validate({ ...settings, duration: 3000, rate: 48000, channels: 2, depth: 24 }), null)
  assert.match(validate({ ...settings, duration: 15000, rate: 48000, channels: 2, depth: 24 })!, /RF64/)
})

test('TXT preserves Unicode and CSV is deterministic, typed and verifies all rows', async () => {
  const txt: Settings = { ...defaults, category: 'document', format: 'TXT', pattern: 'Teks kustom', text: 'Boba ☕\nSelesai.' }
  assert.equal((await verify(documentText(txt), txt)).preview, txt.text)
  const csv: Settings = { ...defaults, category: 'dataset', format: 'CSV', pattern: 'Data sintetis', rows: 1300, columns: 20 }
  const first = await verify(dataset(csv, noop), csv)
  const second = await verify(dataset(csv, noop), csv)
  assert.equal(first.sha256, second.sha256)
  assert.equal(first.table?.[0]?.length, 20)
  assert.match(first.preview!, /@example\.test/)
  await assert.rejects(verify(new Blob(['id,nama\r\n1\r\n'], { type: 'text/csv' }), csv))
})

test('large WAV settings are valid, RF64 removes the 32-bit container ceiling, and PCM variants parse', async () => {
  const audio: Settings = { ...defaults, category: 'audio', format: 'WAV', pattern: 'Hening', duration: 3000 }
  assert.equal(validate(audio), null)
  assert.equal(needsDisk(audio), true)
  assert.equal(audioSize(audio), 529_200_044)
  assert.match(validate({ ...audio, duration: 30000 })!, /RF64/)
  assert.equal(validate({ ...audio, duration: 30000, format: 'RF64' }), null)
  assert.equal(filename({ ...audio, format: 'RF64' }), 'dummy-file.wav')
  for (const format of ['WAV', 'RF64', 'AIFF', 'AU']) {
    const settings = { ...audio, format, duration: 81 / 8000, channels: 1, rate: 8000, depth: 8, title: 'Kantor' }
    const file = wav(settings, noop)
    const output = await verify(file, settings)
    assert.equal(file.size, audioSize(settings))
    assert.equal(output.duration, settings.duration)
    assert.equal(output.title, 'Kantor')
    assert.ok(output.waveform?.every(peak => peak === 0))
    const header = new DataView(await file.slice(0, 80).arrayBuffer())
    if (format === 'RF64') {
      assert.equal(header.getUint32(4, true), 0xffffffff)
      assert.equal(header.getBigUint64(28, true), 81n)
    }
    if (format === 'AIFF' || format === 'AU') assert.equal(new Uint8Array(await file.slice(-2).arrayBuffer())[0], 0)
  }
})

test('dataset encoders preserve row counts and typed JSON with nulls', async () => {
  const settings: Settings = { ...defaults, category: 'dataset', format: 'JSON', pattern: 'Data sintetis', rows: 5, columns: 5, nulls: 100 }
  for (const format of ['TSV', 'JSON', 'JSONL', 'XML', 'SQL']) {
    const options = { ...settings, format }
    const blob = dataset(options, noop)
    const output = await verify(blob, options)
    assert.equal(output.rows, 5, format)
    if (format === 'JSON') assert.deepEqual(JSON.parse(await blob.text())[0], { id: 1, nama: null, email: null, aktif: null, tanggal: null })
    if (format === 'TSV') assert.deepEqual(output.table?.[1], ['1', '', '', '', ''])
    const empty = { ...options, rows: 0 }
    assert.equal((await verify(dataset(empty, noop), empty)).rows, 0)
  }
})

test('documents encode PDF, DOCX and passive text containers', async () => {
  const settings: Settings = { ...defaults, category: 'document', format: 'TXT', pattern: 'Teks kustom', text: 'é & <script>\nTes' }
  for (const format of ['MD', 'RTF', 'HTML', 'PDF', 'DOCX']) {
    const options = { ...settings, format }
    const blob = ['PDF', 'DOCX'].includes(format) ? await encodeRichDocument(options) : documentText(options)
    const output = await verify(blob, options)
    if (format === 'PDF') assert.equal(output.pages, 1)
    if (format === 'DOCX') assert.equal(output.signature, 'PK / OOXML')
    if (format === 'HTML') assert.ok(output.preview?.includes('&lt;script&gt;'))
    if (format === 'RTF') assert.ok(output.preview?.includes('\\u233?'))
  }
})
