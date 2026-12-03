<script setup lang="ts">
import { automaticName, byteLabel, catalog, compressedAudioDuration, compressedAudioRate, defaults, estimate, filename, mimeTypes, nativeImages, needsDisk, patterns, units, validate, videoFormats, videoLimits, videoRates, type Category, type Stage } from './lib/generation'
import { createPackageDraft, type PackageRequest } from './lib/package'
import { id as locale } from '@nuxt/ui/locale'

const settings = reactive({ ...defaults, name: '' })
const nextFileName = ref(defaults.name)
const singleFile = computed(() => ({ ...settings, name: settings.name.trim() ? settings.name : nextFileName.value }))
const packageDraft = ref(createPackageDraft())
const categoryKeys = Object.keys(catalog) as Category[]
const defaultsVideoFormat = videoFormats[0]
const { job, busy, resultUrl, start, cancel, keepDownload } = useGenerationJob()
const advanced = ref(false)
const capabilities = shallowRef(new Set<string>())
const videoCapabilities = shallowRef<string[]>()
let checkingVideo = false
const checked = ref(false)
const oggSupported = ref<boolean>()
const hydrated = ref(false)
const ready = ref(true)
const diskReady = ref(false)
const durationUnits = { Detik: 1, Menit: 60, Jam: 3600 }
const durationUnit = ref<keyof typeof durationUnits>('Detik')
const durationAmount = ref(settings.duration)
watch([durationAmount, durationUnit], ([amount, unit]) => {
  settings.duration = Number(amount) * durationUnits[unit]
}, { flush: 'sync' })
const category = computed(() => catalog[settings.category])
const encoderAvailable = (category: Category, format: string) => {
  if (category === 'image') return !checked.value || capabilities.value.has(format)
  if (category === 'video') return videoCapabilities.value?.includes(format) ?? true
  if (format === 'OGG') return oggSupported.value !== false
  return true
}
const unsupportedFormat = (format: string) => !encoderAvailable(settings.category, format)
const fixedAudioRate = computed(() => compressedAudioRate(settings.format))
const audioSliderLimit = computed(() => (fixedAudioRate.value ? compressedAudioDuration : 600) / durationUnits[durationUnit.value])
const audioSliderStep = computed(() => durationUnit.value === 'Detik' ? .1 : .001)
const channelItems = [{ label: 'Mono', value: 1 }, { label: 'Stereo', value: 2 }]
const contentItems = computed(() => settings.format === 'AMR'
  ? patterns.audio.filter(pattern => pattern !== 'Uji stereo') : patterns[settings.category])
watch(() => settings.format, () => {
  if (!contentItems.value.includes(settings.pattern)) settings.pattern = contentItems.value[0]!
})
const formatItems = computed(() => category.value.formats.map(format => ({
  label: format + (unsupportedFormat(format) ? ' · tidak tersedia' : ''),
  value: format,
  disabled: unsupportedFormat(format),
})))
const knownSize = computed(() => estimate(settings))
const error = computed(() => validate(singleFile.value)
  || (settings.category === 'video' && videoCapabilities.value === undefined ? 'Memeriksa encoder video di browser…' : null)
  || (settings.format === 'OGG' && oggSupported.value === undefined ? 'Memeriksa encoder Opus di browser…' : null)
  || (unsupportedFormat(settings.format) ? 'Pilih format yang encoder-nya tersedia di browser ini.' : null)
  || (!ready.value ? 'Buka aplikasi melalui HTTPS atau localhost agar worker tersedia.' : null)
  || (hydrated.value && needsDisk(settings) && !diskReady.value ? 'File ini membutuhkan penyimpanan browser (OPFS). Gunakan browser yang mendukung fitur itu atau kurangi ukuran.' : null))
const states: Record<Stage, { label: string, info: string }> = {
  idle: { label: 'Belum ada file', info: 'Hasil muncul di sini setelah file dibuat.' },
  validating: { label: 'Memvalidasi', info: 'Konfigurasi file sedang diperiksa.' },
  generating: { label: 'Membuat file', info: 'File sedang dibuat di browser.' },
  encoding: { label: 'Mengodekan', info: 'Data disimpan ke format pilihan.' },
  verifying: { label: 'Memverifikasi', info: 'Struktur file diperiksa dan SHA-256 dihitung.' },
  completed: { label: 'File siap', info: 'File sudah diverifikasi dan siap diunduh.' },
  failed: { label: 'Gagal', info: 'File tidak berhasil dibuat.' },
  cancelled: { label: 'Dibatalkan', info: 'File sementara dibersihkan di latar belakang.' },
}
const packageStates: Partial<typeof states> = {
  validating: { label: 'Memvalidasi', info: 'Konfigurasi paket sedang diperiksa.' },
  generating: { label: 'Membuat isi paket', info: 'File sedang dibuat dan diverifikasi.' },
  encoding: { label: 'Mengemas ZIP', info: 'Arsip ZIP sedang diselesaikan.' },
  verifying: { label: 'Memverifikasi ZIP', info: 'Daftar isi arsip diperiksa.' },
  completed: { label: 'ZIP siap', info: 'Paket sudah diverifikasi dan siap diunduh.' },
  failed: { label: 'Gagal', info: 'Paket tidak berhasil dibuat.' },
}
const status = computed(() => (job.value.package && packageStates[job.value.stage]) || states[job.value.stage])
const numericItems = (values: number[], unit = '') => values.map(value => ({ label: value.toLocaleString('id-ID') + unit, value }))
const tabs = [
  { id: 'single', label: 'File tunggal', icon: 'i-lucide-file-plus-2', title: 'Buat file dummy', description: 'Pilih tipe file dan atur format, ukuran, serta kontennya.' },
  { id: 'package', label: 'Paket ZIP', icon: 'i-lucide-package', title: 'Buat paket ZIP', description: 'Gabungkan beberapa file dummy dalam satu arsip.' },
  { id: 'results', label: 'Hasil', icon: 'i-lucide-folder-open', title: 'Hasil pembuatan', description: 'Unduh file dan periksa metadata serta pratinjaunya.' },
] as const
type View = typeof tabs[number]['id']
const view = ref<View>('single')
const landing = ref(true)
const landingPage = ref<{ focusHeading: () => void }>()
const motionPaused = ref(false)
const activityBars = [22, 55, 36, 77, 44, 93, 64, 39, 83, 52, 29, 72, 45, 61, 24]
const activeView = computed(() => tabs.find(tab => tab.id === view.value)!)
const pageTitle = ref<HTMLHeadingElement>()
const statusTitle = ref<HTMLHeadingElement>()
const diskEstimate = ref<StorageEstimate>()
const sizeLabel = computed(() => error.value ? '—' : knownSize.value === null ? 'Setelah encoding'
  : (settings.category === 'dataset' ? '≈ ' : '') + byteLabel(knownSize.value))
const hasAdvanced = computed(() => !['document', 'video'].includes(settings.category))
const statusIcon = computed(() => {
  if (busy.value) return 'i-lucide-loader-circle'
  if (job.value.result) return 'i-lucide-check'
  if (job.value.stage === 'failed' || job.value.stage === 'cancelled') return 'i-lucide-circle-alert'
  return 'i-lucide-inbox'
})

function navigate(next: View) {
  if (!landing.value && view.value === next) return
  landing.value = false
  view.value = next
  void nextTick(() => pageTitle.value?.focus())
}

function openLanding() {
  if (landing.value) return
  landing.value = true
  void nextTick(() => landingPage.value?.focusHeading())
}

function openLandingCategory(category: Category, format?: string) {
  navigate('single')
  select(category)
  if (format && encoderAvailable(category, format)) settings.format = format
}

function focusStatus() {
  void nextTick(() => statusTitle.value?.focus())
}

function moveHero(event: PointerEvent) {
  if (motionPaused.value || event.pointerType !== 'mouse') return
  const hero = event.currentTarget as HTMLElement
  const { left, top, width, height } = hero.getBoundingClientRect()
  hero.style.setProperty('--pointer-x', `${((event.clientX - left) / width - .5) * 20}px`)
  hero.style.setProperty('--pointer-y', `${((event.clientY - top) / height - .5) * 14}px`)
}

function resetHero(event: PointerEvent) {
  const hero = event.currentTarget as HTMLElement
  hero.style.removeProperty('--pointer-x')
  hero.style.removeProperty('--pointer-y')
}

function backToTop() {
  pageTitle.value?.focus({ preventScroll: true })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: motionPaused.value || reduced ? 'instant' : 'smooth' })
}

function submit() {
  if (!hydrated.value || error.value || busy.value) return
  void start(singleFile.value)
  if (!settings.name.trim()) nextFileName.value = automaticName(defaults.name)
  focusStatus()
}

const packageUses = (category: Category) => packageDraft.value.preset === 'all' || packageDraft.value.preset === category
  || packageDraft.value.preset === 'custom' && packageDraft.value.rows.some(row => row.category === category)
const packageChecking = computed(() => {
  if (packageUses('video') && videoCapabilities.value === undefined) return 'Memeriksa encoder video di browser…'
  if (packageUses('image') && !checked.value) return 'Memeriksa encoder gambar di browser…'
  if (packageUses('audio') && oggSupported.value === undefined) return 'Memeriksa encoder Opus di browser…'
  return null
})
const packageUnavailable = computed(() => ready.value ? null : 'Buka aplikasi melalui HTTPS atau localhost agar worker tersedia.')
watch(() => view.value === 'package' && packageUses('video'), needed => { if (needed) void checkVideoFormats() })
function submitPackage(request: PackageRequest) {
  if (!hydrated.value || packageUnavailable.value || packageChecking.value || busy.value) return
  void start(request)
  focusStatus()
}

watch([view, () => job.value.stage], async ([current]) => {
  if (current !== 'results') return
  try {
    diskEstimate.value = await navigator.storage?.estimate?.()
  } catch {
    diskEstimate.value = undefined
  }
})
async function checkVideoFormats() {
  if (checkingVideo || videoCapabilities.value) return
  checkingVideo = true
  try {
    const { supportsVideo } = await import('./lib/video')
    const supported = await Promise.all(videoFormats.map(format => supportsVideo(defaults, format)))
    videoCapabilities.value = videoFormats.filter((_, index) => supported[index])
    if (settings.category === 'video' && settings.format === defaultsVideoFormat && unsupportedFormat(settings.format) && videoCapabilities.value[0]) {
      settings.format = videoCapabilities.value[0]
    }
  } catch {
    videoCapabilities.value = []
  } finally {
    checkingVideo = false
  }
}

function select(next: Category) {
  if (busy.value || next === settings.category) return
  settings.category = next
  settings.format = next === 'image' && checked.value
    ? catalog.image.formats.find(format => capabilities.value.has(format)) ?? 'PNG'
    : (next === 'video' ? videoCapabilities.value?.[0] : undefined) ?? catalog[next].formats[0]!
  settings.pattern = patterns[next][0]!
  advanced.value = false
  if (next === 'video') void checkVideoFormats()
}
onMounted(async () => {
  ready.value = Boolean(globalThis.isSecureContext && typeof Worker !== 'undefined')
  if (ready.value) nextFileName.value = automaticName(defaults.name)
  diskReady.value = typeof navigator.storage?.getDirectory === 'function'
  hydrated.value = true
  void (async () => {
    try {
      const config = { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }
      oggSupported.value = typeof AudioEncoder !== 'undefined' && Boolean((await AudioEncoder.isConfigSupported(config)).supported)
    } catch {
      oggSupported.value = false
    }
  })()
  const available = new Set(['SVG'])
  if (typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined') {
    const canvas = new OffscreenCanvas(1, 1)
    canvas.getContext('2d')?.fillRect(0, 0, 1, 1)
    available.add('BMP').add('GIF').add('TIFF')
    if (typeof WebAssembly !== 'undefined') available.add('HEIC')
    const supported = await Promise.allSettled(nativeImages.map(async (format) => {
      const blob = await canvas.convertToBlob({ type: mimeTypes[format] })
      if (blob.type !== mimeTypes[format]) return null
      const decoded = await createImageBitmap(blob)
      decoded.close()
      return format
    }))
    for (const item of supported) if (item.status === 'fulfilled' && item.value) available.add(item.value)
  }
  capabilities.value = available
  checked.value = true
  if (settings.category === 'image' && !capabilities.value.has(settings.format) && capabilities.value.size)
    settings.format = [...capabilities.value][0]!
})
</script>

<template>
  <UApp :locale="locale">
    <FileGenLanding v-if="landing" ref="landingPage" :ready="hydrated" :busy="busy"
      @open="navigate" @category="openLandingCategory"
    />
    <div v-else class="workspace" :data-motion-paused="motionPaused">
      <header class="workspace-header">
        <button type="button" class="brand" aria-label="FileGen, beranda" @click="openLanding">
          <span class="brand-icon"><UIcon name="i-lucide-files" aria-hidden="true" /></span>
          <span>FileGen</span>
        </button>
        <div class="header-tools">
          <div class="privacy-note">
            <UIcon name="i-lucide-shield-check" aria-hidden="true" />
            <span>File diproses di browser</span>
          </div>
          <button type="button" class="motion-button" aria-label="Jeda animasi" :aria-pressed="motionPaused"
            :title="motionPaused ? 'Lanjutkan animasi' : 'Jeda animasi'" @click="motionPaused = !motionPaused"
          >
            <UIcon :name="motionPaused ? 'i-lucide-play' : 'i-lucide-pause'" aria-hidden="true" />
          </button>
        </div>
        <nav class="workspace-nav" aria-label="Navigasi utama">
          <button v-for="tab in tabs" :key="tab.id" type="button" :disabled="!hydrated"
            :aria-current="view === tab.id ? 'page' : undefined" @click="navigate(tab.id)"
          >
            <UIcon :name="tab.icon" aria-hidden="true" />
            {{ tab.label }}
            <span v-if="tab.id === 'results' && job.result" class="result-dot" aria-hidden="true" />
          </button>
        </nav>
      </header>

      <main class="workspace-main" aria-labelledby="page-title">
        <header class="page-heading media-surface"
          @pointermove="moveHero" @pointerleave="resetHero"
        >
          <div aria-hidden="true" class="deck-overlays">
            <div class="deck-reel" />
            <div class="deck-accent" />
          </div>
          <div :key="view" class="heading-copy section-enter">
            <h1 id="page-title" ref="pageTitle" tabindex="-1">{{ activeView.title }}</h1>
            <p>{{ activeView.description }}</p>
          </div>
        </header>

        <div class="workspace-grid">
          <section v-if="view === 'single'" class="panel editor-panel workbench" aria-labelledby="config-title">
            <h2 id="config-title">Konfigurasi file</h2>
            <form class="config workbench-form" @submit.prevent="submit">
              <fieldset :disabled="!hydrated || busy" class="category-field">
                <legend>Tipe file</legend>
                <div class="categories">
                  <button v-for="key in categoryKeys" :key="key" type="button"
                    class="category-button" :aria-pressed="settings.category === key" @click="select(key)"
                  >
                    <UIcon :name="'i-lucide-' + catalog[key].icon" aria-hidden="true" />
                    {{ catalog[key].label }}
                  </button>
                </div>
              </fieldset>
              <div class="workbench-body">
                <div :key="settings.category" class="workbench-settings section-enter">
                  <fieldset :disabled="!hydrated || busy" class="choice-bank">
                    <FileChoices v-model="settings.format" label="Format" :items="formatItems" />
                    <FileChoices v-model="settings.pattern" label="Konten" :items="contentItems" />
                  </fieldset>
                  <fieldset :disabled="!hydrated || busy" class="field-grid">
                    <template v-if="settings.category === 'binary'">
                      <ValueSlider v-model="settings.amount" label="Ukuran presisi" :max="100" class="full">
                        <USelect v-model="settings.unit" :items="Object.keys(units)" aria-label="Satuan ukuran" :disabled="busy" />
                      </ValueSlider>
                      <UFormField v-if="settings.format === 'Kustom'" label="Ekstensi" name="extension" class="full">
                        <UInput v-model="settings.extension" maxlength="33" class="control" placeholder="test" />
                      </UFormField>
                      <UFormField v-if="settings.pattern === 'Hex kustom'" label="Pola hex" name="hex" class="full">
                        <UInput v-model="settings.hex" class="control" maxlength="384" placeholder="CA FE" />
                      </UFormField>
                    </template>
                    <template v-else-if="settings.category === 'audio'">
                      <ValueSlider v-model="durationAmount" :label="'Durasi (' + durationUnit.toLowerCase() + ')'" class="full"
                        :min="0" :max="audioSliderLimit" :limit="fixedAudioRate ? audioSliderLimit : undefined" :slider-step="audioSliderStep"
                      >
                        <USelect v-model="durationUnit" :items="Object.keys(durationUnits)" aria-label="Satuan durasi" :disabled="busy" />
                      </ValueSlider>
                      <FileChoices v-if="settings.format !== 'AMR'" v-model="settings.channels" label="Kanal" :items="channelItems" class="full" />
                    </template>
                    <template v-else-if="settings.category === 'video'">
                      <ValueSlider v-model="settings.videoDuration" label="Durasi video (detik)" :min="0.1"
                        :max="videoLimits.duration" :limit="videoLimits.duration" :slider-step="0.1" class="full" />
                      <FileChoices v-model="settings.fps" label="Frame per detik" :items="numericItems(videoRates, ' FPS')" class="full" />
                      <ValueSlider v-model="settings.videoWidth" label="Lebar (px)" :min="16" :max="videoLimits.width" :limit="videoLimits.width" :input-step="2" :slider-step="2" />
                      <ValueSlider v-model="settings.videoHeight" label="Tinggi (px)" :min="16" :max="videoLimits.height" :limit="videoLimits.height" :input-step="2" :slider-step="2" />
                      <UFormField v-if="settings.pattern !== 'Bilah warna'" label="Warna video" name="videoColor">
                        <UInput v-model="settings.videoColor" type="color" class="control" />
                      </UFormField>
                    </template>
                    <template v-else-if="settings.category === 'image'">
                      <ValueSlider v-model="settings.width" label="Lebar (px)" :min="settings.format === 'HEIC' ? 16 : 1" :max="4096" :limit="4096" :input-step="1" />
                      <ValueSlider v-model="settings.height" label="Tinggi (px)" :min="settings.format === 'HEIC' ? 16 : 1" :max="4096" :limit="4096" :input-step="1" />
                    </template>
                    <template v-else-if="settings.category === 'document' && settings.pattern === 'Lorem ipsum'">
                      <ValueSlider v-model="settings.characters" label="Jumlah karakter" :max="10000" :slider-step="100" :input-step="1" class="full" />
                    </template>
                    <UFormField v-if="settings.pattern === 'Teks kustom' || settings.pattern === 'Teks'" label="Teks file" name="text" class="full">
                      <UTextarea v-model="settings.text" :maxlength="settings.pattern === 'Teks' ? 100 : 100000" class="control" :rows="3" />
                    </UFormField>
                    <template v-if="settings.category === 'dataset'">
                      <ValueSlider v-model="settings.rows" label="Baris data" :max="10000" :slider-step="100" :input-step="1" />
                      <ValueSlider v-model="settings.columns" label="Kolom" :min="1" :max="20" :limit="20" :input-step="1" />
                    </template>
                    <UFormField label="Nama file" name="filename" class="full" description="Kosongkan untuk membuat nama baru setiap kali.">
                      <UInput v-model="settings.name" class="control" :placeholder="nextFileName" maxlength="96" icon="i-lucide-file" />
                    </UFormField>
                  </fieldset>
                </div>

                <UButton
                  v-if="hasAdvanced" type="button" variant="ghost" color="neutral" class="advanced-button"
                  :aria-expanded="advanced" aria-controls="advanced-settings" :disabled="busy" @click="advanced = !advanced"
                >
                  <UIcon :name="advanced ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" /> Pengaturan lanjutan
                </UButton>
                <fieldset v-if="hasAdvanced && advanced" id="advanced-settings" :disabled="busy" class="field-grid more-fields section-enter">
                  <UFormField
                    v-if="settings.category === 'binary' || settings.category === 'dataset' || settings.category === 'audio'"
                    label="Seed" name="seed" class="full" description="Gunakan seed yang sama untuk mengulang pola acak."
                  >
                    <UInput v-model="settings.seed" maxlength="120" class="control" />
                  </UFormField>
                  <template v-if="settings.category === 'audio'">
                    <UFormField v-if="!fixedAudioRate" label="Sample rate" name="rate">
                      <USelect v-model="settings.rate" :items="numericItems([8000, 16000, 22050, 44100, 48000, 88200, 96000, 192000], ' Hz')" class="control" :disabled="busy" />
                    </UFormField>
                    <UFormField v-if="!fixedAudioRate" label="Bit depth" name="bit-depth">
                      <USelect v-model="settings.depth" :items="numericItems([8, 16, 24, 32], ' bit')" class="control" :disabled="busy" />
                    </UFormField>
                    <UFormField label="Frekuensi (Hz)" name="frequency">
                      <UInput v-model.number="settings.frequency" type="number" min="1" :max="(fixedAudioRate ?? settings.rate) / 2" step="any" class="control" />
                    </UFormField>
                    <ValueSlider v-model="settings.volume" label="Volume (%)" :max="100" :limit="100" />
                    <UFormField v-if="settings.format !== 'AMR'" label="Judul metadata" name="title" class="full">
                      <UInput v-model="settings.title" maxlength="120" class="control" />
                    </UFormField>
                  </template>
                  <template v-else-if="settings.category === 'image'">
                    <UFormField label="Warna utama" name="color">
                      <UInput v-model="settings.color" type="color" class="control color-input" />
                    </UFormField>
                    <ValueSlider v-if="['JPEG', 'JPG', 'WebP', 'AVIF', 'HEIC'].includes(settings.format)"
                      v-model="settings.quality" label="Kualitas (%)" :min="1" :max="100" :limit="100" :input-step="1" />
                    <USwitch v-if="!['JPEG', 'JPG', 'BMP'].includes(settings.format)" v-model="settings.transparent" label="Transparansi" class="full" :disabled="busy" />
                    <UFormField v-if="settings.pattern === 'Noise'" label="Seed" name="image-seed" class="full">
                      <UInput v-model="settings.seed" maxlength="120" class="control" />
                    </UFormField>
                  </template>
                  <template v-else-if="settings.category === 'dataset'">
                    <UFormField label="Sel kosong (%)" name="nulls">
                      <UInput v-model.number="settings.nulls" type="number" min="0" max="100" step="any" class="control" />
                    </UFormField>
                    <UFormField label="Baris duplikat (%)" name="duplicates">
                      <UInput v-model.number="settings.duplicates" type="number" min="0" max="100" step="any" class="control" />
                    </UFormField>
                  </template>
                </fieldset>

                <p v-if="error" class="form-error" role="status"><UIcon name="i-lucide-circle-alert" /> {{ error }}</p>
                <p v-else-if="needsDisk(settings)" class="size-note">File besar ditulis bertahap. Kapasitas mengikuti ruang yang disediakan browser.</p>
                <div class="form-actions">
                  <UButton type="submit" icon="i-lucide-file-plus-2" :disabled="!hydrated || busy || Boolean(error)" class="generate-button">Buat file</UButton>
                </div>
              </div>
            </form>
          </section>

          <section v-else-if="view === 'package'" class="panel editor-panel" aria-labelledby="package-title">
            <h2 id="package-title" class="sr-only">Konfigurasi paket</h2>
            <PackageBuilder v-model="packageDraft" :disabled="!hydrated || busy" :unavailable="packageUnavailable" :checking="packageChecking"
              :supported="encoderAvailable" @generate="submitPackage"
            />
          </section>

          <section v-else class="panel editor-panel" aria-labelledby="result-title">
            <h2 id="result-title">File terbaru</h2>
            <FileInspection :result="job.result" :url="resultUrl" @download="keepDownload" />
          </section>

          <aside class="workspace-aside" aria-label="Ringkasan dan status">
            <section v-if="view === 'single'" class="panel summary-panel" aria-labelledby="summary-title">
              <h2 id="summary-title">Ringkasan file</h2>
              <div class="summary-file">
                <span :key="settings.category" class="preview-icon section-enter"><UIcon :name="'i-lucide-' + category.icon" aria-hidden="true" /></span>
                <strong>{{ filename(singleFile) }}</strong>
              </div>
              <dl class="summary-details">
                <div><dt>Format</dt><dd>{{ settings.format }}</dd></div>
                <div><dt>{{ settings.category === 'binary' ? 'Ukuran target' : 'Estimasi ukuran' }}</dt><dd>{{ sizeLabel }}</dd></div>
              </dl>
            </section>

            <section class="panel status-panel" :class="{ 'status-running': busy }" aria-labelledby="status-title">
              <div class="status-heading">
                <h2 id="status-title" ref="statusTitle" tabindex="-1">Status pembuatan</h2>
                <span class="status-lights" :data-stage="job.stage" aria-hidden="true"><span /><span /><span /></span>
              </div>
              <div class="status-content" :data-stage="job.stage">
                <span :key="statusIcon" class="status-icon section-enter"><UIcon :name="statusIcon" aria-hidden="true" /></span>
                <div role="status">
                  <strong>{{ status.label }}</strong>
                  <p v-if="job.result" class="status-filename">{{ job.result.filename }}</p>
                  <p v-else>{{ job.error || status.info }}</p>
                </div>
              </div>
              <template v-if="busy">
                <div class="status-progress">
                  <UProgress :model-value="job.progress ?? null" aria-label="Progres tahap pembuatan" />
                  <span v-if="job.progress !== null">{{ job.progress }}%</span>
                </div>
                <UButton type="button" variant="outline" color="neutral" icon="i-lucide-square" @click="cancel">Batalkan pekerjaan</UButton>
              </template>
              <div v-else-if="job.result && view !== 'results'" class="status-actions">
                <UButton :href="resultUrl" :download="job.result.filename" icon="i-lucide-download" class="download-button" @click="keepDownload">{{ job.result.entries ? 'Unduh ZIP' : 'Unduh file' }}</UButton>
                <UButton type="button" variant="ghost" color="neutral" @click="navigate('results')">Lihat detail</UButton>
              </div>
            </section>

            <section v-if="view === 'results' && diskEstimate?.quota && diskEstimate.usage !== undefined" class="panel storage-panel" aria-labelledby="storage-title">
              <h2 id="storage-title">Penyimpanan browser</h2>
              <p>{{ byteLabel(diskEstimate.usage) }} terpakai dari {{ byteLabel(diskEstimate.quota) }}</p>
              <UProgress :model-value="Math.min(100, 100 * diskEstimate.usage / diskEstimate.quota)" aria-label="Pemakaian penyimpanan" />
            </section>
          </aside>
        </div>
      </main>
      <footer class="workspace-footer">
        <div class="media-surface media-footer">
          <div class="signal-bars" aria-hidden="true">
            <span v-for="(bar, index) in activityBars" :key="index" :style="{ '--bar': bar + '%', '--beat': index * -85 + 'ms' }" />
          </div>
          <button type="button" class="top-button" @click="backToTop">Kembali ke atas</button>
        </div>
      </footer>
    </div>
  </UApp>
</template>
