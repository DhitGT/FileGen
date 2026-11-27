<script setup lang="ts">
import { byteLabel, catalog, defaults, estimate, filename, mimeTypes, nativeImages, needsDisk, patterns, units, validate, type Category, type Stage } from './lib/generation'
import { stations } from './lib/office'
import type { PhoneApp } from './components/OfficePhone.vue'
import { id as locale } from '@nuxt/ui/locale'

const settings = reactive({ ...defaults })
const categoryKeys = Object.keys(catalog) as Category[]
const { job, busy, resultUrl, start, cancel, subscribe, keepDownload } = useGenerationJob()
const advanced = ref(false)
const paused = ref(false)
const particles = ref(true)
const capabilities = shallowRef(new Set<string>())
const checked = ref(false)
const hydrated = ref(false)
const ready = ref(true)
const diskReady = ref(false)
const durationUnits = { Detik: 1, Menit: 60, Jam: 3600 }
const durationUnit = ref<keyof typeof durationUnits>('Detik')
const durationInput = computed({
  get: () => settings.duration / durationUnits[durationUnit.value],
  set: value => { settings.duration = Number(value) * durationUnits[durationUnit.value] },
})
const category = computed(() => catalog[settings.category])
const unsupportedImage = (format: string) => checked.value && settings.category === 'image' && !capabilities.value.has(format)
const formatItems = computed(() => category.value.formats.map(format => ({
  label: format + (unsupportedImage(format) ? ' · tidak tersedia' : ''),
  value: format,
  disabled: unsupportedImage(format),
})))
const knownSize = computed(() => estimate(settings))
const error = computed(() => validate(settings)
  || (unsupportedImage(settings.format) ? 'Pilih encoder gambar yang didukung browser ini.' : null)
  || (!ready.value ? 'Buka aplikasi melalui HTTPS atau localhost agar worker tersedia.' : null)
  || (hydrated.value && needsDisk(settings) && !diskReady.value ? 'File ini membutuhkan penyimpanan browser (OPFS). Gunakan browser yang mendukung fitur itu atau kurangi ukuran.' : null))
const states: Record<Stage, { label: string, info: string }> = {
  idle: { label: 'Siap menerima', info: 'Kantor sedang beristirahat.' },
  validating: { label: 'Memvalidasi', info: 'Mochi memeriksa konfigurasi file.' },
  generating: { label: 'Membuat file', info: 'File sedang dibuat di browser.' },
  encoding: { label: 'Mengodekan', info: 'Data disimpan ke format pilihan.' },
  verifying: { label: 'Memverifikasi', info: 'Struktur file diperiksa dan SHA-256 dihitung.' },
  completed: { label: 'File siap', info: 'File sudah diverifikasi dan siap diunduh.' },
  failed: { label: 'Gagal', info: 'File tidak berhasil dibuat.' },
  cancelled: { label: 'Dibatalkan', info: 'File sementara dibersihkan di latar belakang.' },
}
const status = computed(() => states[job.value.stage])
const reachedStages = shallowRef<Stage[]>([])
watch(job, (next, previous) => {
  if (next.id !== previous.id) reachedStages.value = []
  if (!['idle', 'failed', 'cancelled'].includes(next.stage) && !reachedStages.value.includes(next.stage))
    reachedStages.value = [...reachedStages.value, next.stage]
}, { flush: 'sync' })
const numericItems = (values: number[], unit = '') => values.map(value => ({ label: value.toLocaleString('id-ID') + unit, value }))
const phone = ref<{ focusScreen: () => void }>()
const phoneButton = ref<HTMLButtonElement>()
const phoneOpen = ref(false)
const compact = ref(false)
const screen = ref<PhoneApp>('home')
const recipient = ref(0)
const station = computed(() => stations[recipient.value]!)
const diskEstimate = ref<StorageEstimate>()
let phoneTrigger: HTMLElement | undefined
let phoneMedia: MediaQueryList | undefined
function updatePhoneMode() {
  compact.value = phoneMedia?.matches ?? false
  if (!compact.value) phoneOpen.value = false
}
function openApp(next: PhoneApp) {
  screen.value = next === 'order' && busy.value ? 'progress' : next
  phoneOpen.value = compact.value
  void nextTick(() => phone.value?.focusScreen())
}
function launchPhone(next: PhoneApp, trigger: HTMLElement) {
  if (!phoneOpen.value) phoneTrigger = trigger
  openApp(next)
}
function closePhone() {
  phoneOpen.value = false
  void nextTick(() => {
    if (phoneTrigger?.isConnected) phoneTrigger.focus({ preventScroll: true })
    else phoneButton.value?.focus({ preventScroll: true })
  })
}
function talk(id: number, trigger: HTMLElement) {
  recipient.value = id
  launchPhone(id < 2 ? 'order' : id < 4 ? 'progress' : 'storage', trigger)
}
function orderWithMochi() {
  recipient.value = 0
  openApp('order')
}
function navigatePhone(next: PhoneApp) {
  if (next === 'order') orderWithMochi()
  else openApp(next)
}

function submit() {
  if (error.value || busy.value) return
  void start(settings)
  openApp('progress')
}

watch([screen, () => job.value.stage], async ([current]) => {
  if (current !== 'storage') return
  try {
    diskEstimate.value = await navigator.storage?.estimate?.()
  } catch {
    diskEstimate.value = undefined
  }
})
watch([paused, particles], () => {
  try {
    localStorage.setItem('filegen-office-display', JSON.stringify({ paused: paused.value, particles: particles.value }))
  } catch { /* The switches still work for the current visit. */ }
})
onBeforeUnmount(() => phoneMedia?.removeEventListener('change', updatePhoneMode))

function select(next: Category) {
  if (busy.value || next === settings.category) return
  settings.category = next
  settings.format = next === 'image' && checked.value
    ? catalog.image.formats.find(format => capabilities.value.has(format)) ?? 'PNG'
    : catalog[next].formats[0]!
  settings.pattern = patterns[next][0]!
  advanced.value = false
}
onMounted(async () => {
  phoneMedia = matchMedia('(max-width: 1099px)')
  updatePhoneMode()
  phoneMedia.addEventListener('change', updatePhoneMode)
  try {
    const preference = JSON.parse(localStorage.getItem('filegen-office-display') ?? 'null')
    if (typeof preference?.paused === 'boolean') paused.value = preference.paused
    if (typeof preference?.particles === 'boolean') particles.value = preference.particles
  } catch { /* Keep the defaults when preferences cannot be read. */ }
  ready.value = Boolean(globalThis.isSecureContext && typeof Worker !== 'undefined')
  diskReady.value = typeof navigator.storage?.getDirectory === 'function'
  hydrated.value = true
  const available = new Set(['SVG'])
  if (typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined') {
    const canvas = new OffscreenCanvas(1, 1)
    canvas.getContext('2d')?.fillRect(0, 0, 1, 1)
    available.add('BMP').add('GIF')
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
    <main class="office-world" aria-labelledby="office-title">
      <div class="world-heading" :inert="phoneOpen">
        <div>
          <h1 id="office-title">Kantor FileGen</h1>
          <p>Klik staf atau buka HP untuk memberi tugas.</p>
        </div>
        <button ref="phoneButton" type="button" class="world-action phone-launch" aria-controls="boss-phone"
          aria-haspopup="dialog" :aria-expanded="phoneOpen" @click="launchPhone('home', $event.currentTarget as HTMLElement)"
        >
          <UIcon name="i-lucide-smartphone" /> Buka HP
        </button>
      </div>

      <div class="world-map" :inert="phoneOpen">
        <ClientOnly>
          <PixelOffice v-model:paused="paused" :particles="particles" :subscribe="subscribe" :category="settings.category"
            :job="job" :has-result="Boolean(job.result)" @staff="talk"
          />
          <template #fallback><div class="office-map" /></template>
        </ClientOnly>
      </div>

      <div v-if="busy" class="world-footer" :inert="phoneOpen">
        <OfficeJobTimeline :stage="job.stage" :reached="reachedStages" :progress="job.progress"
          :status="status.label" :detail="status.info"
        >
          <template #action>
            <button type="button" class="world-action timeline-action" aria-controls="boss-phone"
              @click="launchPhone('progress', $event.currentTarget as HTMLElement)"
            >
              <UIcon name="i-lucide-activity" /> Lihat progres
            </button>
          </template>
        </OfficeJobTimeline>
      </div>

      <OfficePhone ref="phone" :screen="screen" :open="phoneOpen" :compact="compact" :busy="busy"
        :has-result="Boolean(job.result)" :status="status.label" @navigate="navigatePhone" @close="closePhone"
      >
        <template #order>
          <p class="phone-recipient"><span class="staff-swatch" :style="{ background: station.outfit }" /> Untuk {{ station.name }} · {{ station.role }}</p>
          <form class="config" @submit.prevent="submit">
            <div class="categories" role="group" aria-label="Kategori file">
              <UButton
                v-for="key in categoryKeys" :key="key" type="button" color="neutral" variant="outline"
                class="category-button" :class="{ selected: settings.category === key }"
                :aria-pressed="settings.category === key" :disabled="busy" @click="select(key)"
              >
                <UIcon :name="'i-lucide-' + catalog[key].icon" />
                {{ catalog[key].label }}
              </UButton>
            </div>
            <fieldset :disabled="busy" class="field-grid">
              <UFormField label="Format" name="format">
                <USelect v-model="settings.format" :items="formatItems" class="control" :disabled="busy" />
              </UFormField>
              <UFormField label="Konten" name="pattern">
                <USelect v-model="settings.pattern" :items="patterns[settings.category]" class="control" :disabled="busy" />
              </UFormField>
              <UFormField label="Nama file" name="filename" class="full">
                <UInput v-model="settings.name" class="control" placeholder="dummy-file" maxlength="96" icon="i-lucide-file" />
              </UFormField>
              <template v-if="settings.category === 'binary'">
                <UFormField label="Ukuran presisi" name="amount" :class="settings.format !== 'Kustom' && 'full'">
                  <div class="size-inputs">
                    <UInput v-model.number="settings.amount" type="number" min="0" step="any" class="control" />
                    <USelect v-model="settings.unit" :items="Object.keys(units)" aria-label="Satuan ukuran" :disabled="busy" />
                  </div>
                </UFormField>
                <UFormField v-if="settings.format === 'Kustom'" label="Ekstensi" name="extension">
                  <UInput v-model="settings.extension" maxlength="33" class="control" placeholder="test" />
                </UFormField>
                <UFormField v-if="settings.pattern === 'Hex kustom'" label="Pola hex" name="hex" class="full">
                  <UInput v-model="settings.hex" class="control" maxlength="384" placeholder="CA FE" />
                </UFormField>
              </template>
              <template v-else-if="settings.category === 'audio'">
                <UFormField :label="'Durasi (' + durationUnit.toLowerCase() + ')'" name="duration">
                  <div class="size-inputs">
                    <UInput v-model.number="durationInput" type="number" :min="0.01 / durationUnits[durationUnit]" step="any" class="control" />
                    <USelect v-model="durationUnit" :items="Object.keys(durationUnits)" aria-label="Satuan durasi" :disabled="busy" />
                  </div>
                </UFormField>
                <UFormField label="Kanal" name="channels">
                  <USelect v-model="settings.channels" :items="[{ label: 'Mono', value: 1 }, { label: 'Stereo', value: 2 }]" class="control" :disabled="busy" />
                </UFormField>
              </template>
              <template v-else-if="settings.category === 'image'">
                <UFormField label="Lebar (px)" name="width">
                  <UInput v-model.number="settings.width" type="number" min="1" max="4096" class="control" />
                </UFormField>
                <UFormField label="Tinggi (px)" name="height">
                  <UInput v-model.number="settings.height" type="number" min="1" max="4096" class="control" />
                </UFormField>
              </template>
              <template v-else-if="settings.category === 'document' && settings.pattern === 'Lorem ipsum'">
                <UFormField label="Jumlah karakter" name="characters" class="full">
                  <UInput v-model.number="settings.characters" type="number" min="0" class="control" />
                </UFormField>
              </template>
              <UFormField v-if="settings.pattern === 'Teks kustom' || settings.pattern === 'Teks'" label="Teks file" name="text" class="full">
                <UTextarea v-model="settings.text" :maxlength="settings.pattern === 'Teks' ? 100 : 100000" class="control" :rows="3" />
              </UFormField>
              <template v-if="settings.category === 'dataset'">
                <UFormField label="Baris data" name="rows">
                  <UInput v-model.number="settings.rows" type="number" min="0" class="control" />
                </UFormField>
                <UFormField label="Kolom" name="columns">
                  <UInput v-model.number="settings.columns" type="number" min="1" max="20" class="control" />
                </UFormField>
              </template>
            </fieldset>

            <UButton
              v-if="settings.category !== 'document'" type="button" variant="ghost" color="neutral" class="advanced-button"
              :aria-expanded="advanced" aria-controls="advanced-settings" :disabled="busy" @click="advanced = !advanced"
            >
              <UIcon :name="advanced ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" /> Pengaturan lanjutan
            </UButton>
            <fieldset v-if="advanced" id="advanced-settings" :disabled="busy" class="field-grid more-fields">
              <UFormField
                v-if="settings.category === 'binary' || settings.category === 'dataset' || settings.category === 'audio'"
                label="Seed" name="seed" class="full" description="Gunakan seed yang sama untuk mengulang pola acak."
              >
                <UInput v-model="settings.seed" maxlength="120" class="control" />
              </UFormField>
              <template v-if="settings.category === 'audio'">
                <UFormField label="Sample rate" name="rate">
                  <USelect v-model="settings.rate" :items="numericItems([8000, 16000, 22050, 44100, 48000, 88200, 96000, 192000], ' Hz')" class="control" :disabled="busy" />
                </UFormField>
                <UFormField label="Bit depth" name="bit-depth">
                  <USelect v-model="settings.depth" :items="numericItems([8, 16, 24, 32], ' bit')" class="control" :disabled="busy" />
                </UFormField>
                <UFormField label="Frekuensi (Hz)" name="frequency">
                  <UInput v-model.number="settings.frequency" type="number" min="1" :max="settings.rate / 2" step="any" class="control" />
                </UFormField>
                <UFormField label="Volume (%)" name="volume">
                  <UInput v-model.number="settings.volume" type="number" min="0" max="100" step="any" class="control" />
                </UFormField>
                <UFormField label="Judul metadata" name="title" class="full">
                  <UInput v-model="settings.title" maxlength="120" class="control" />
                </UFormField>
              </template>
              <template v-else-if="settings.category === 'image'">
                <UFormField label="Warna utama" name="color">
                  <UInput v-model="settings.color" type="color" class="control color-input" />
                </UFormField>
                <UFormField v-if="['JPEG', 'WebP', 'AVIF'].includes(settings.format)" label="Kualitas (%)" name="quality">
                  <UInput v-model.number="settings.quality" type="number" min="1" max="100" class="control" />
                </UFormField>
                <USwitch v-if="!['JPEG', 'BMP'].includes(settings.format)" v-model="settings.transparent" label="Transparansi" class="full" :disabled="busy" />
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
            <div class="quick-preview">
              <span class="preview-icon"><UIcon name="i-lucide-file-output" /></span>
              <div><strong>{{ filename(settings) }}</strong><span>{{ settings.category === 'binary' ? 'Raw · ukuran presisi' : 'Valid · ukuran alami' }}</span></div>
              <span class="preview-size">{{ error ? '—' : knownSize === null ? 'Setelah encoding' : (settings.category === 'dataset' ? '≈ ' : '') + byteLabel(knownSize) }}</span>
            </div>
            <UButton type="submit" icon="i-lucide-hammer" :disabled="!hydrated || Boolean(error)" class="generate-button">Buat file</UButton>
          </form>
        </template>

        <template #progress>
          <div class="phone-app-stack">
            <section class="phone-card" aria-label="Status pesanan">
              <strong aria-live="polite">{{ status.label }}</strong>
              <p>{{ job.error || status.info }}</p>
              <UProgress v-if="busy" :model-value="job.progress ?? null" aria-label="Progres pekerjaan" />
              <small v-if="busy && job.progress !== null">{{ job.progress }}%</small>
            </section>
            <UButton v-if="busy" type="button" variant="outline" color="neutral" icon="i-lucide-square" @click="cancel">Batalkan pekerjaan</UButton>
            <UButton v-else-if="job.result" type="button" icon="i-lucide-folder-open" @click="openApp('storage')">Buka Storage</UButton>
            <UButton v-else type="button" icon="i-lucide-file-plus" @click="orderWithMochi">Pesan file ke Mochi</UButton>
          </div>
        </template>

        <template #storage>
          <div class="phone-app-stack">
            <div v-if="diskEstimate?.quota && diskEstimate.usage !== undefined" class="phone-card">
              <strong>Penyimpanan browser</strong>
              <p>{{ byteLabel(diskEstimate.usage) }} terpakai dari {{ byteLabel(diskEstimate.quota) }}</p>
              <UProgress :model-value="Math.min(100, 100 * diskEstimate.usage / diskEstimate.quota)" aria-label="Pemakaian penyimpanan" />
            </div>
            <h3 class="phone-section-title">Hasil terbaru</h3>
            <FileInspection :result="job.result" :url="resultUrl" @download="keepDownload" />
          </div>
        </template>

        <template #settings>
          <div class="phone-app-stack">
            <div class="phone-card">
              <USwitch v-model="paused" label="Jeda animasi kantor" />
              <p>Menghentikan gerakan maskot dan CCTV.</p>
            </div>
            <div class="phone-card">
              <USwitch v-model="particles" label="Efek partikel maskot" />
              <p>Menampilkan efek sesuai aktivitas staf.</p>
            </div>
          </div>
        </template>

        <template #team>
          <ul class="phone-team">
            <li v-for="(member, id) in stations" :key="member.name">
              <button type="button" @click="talk(id, $event.currentTarget as HTMLElement)">
                <span class="staff-swatch" :style="{ background: member.outfit }" />
                <span><strong>{{ member.name }}</strong><small>{{ member.role }}</small></span>
                <UIcon name="i-lucide-chevron-right" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </template>
      </OfficePhone>
    </main>
  </UApp>
</template>

