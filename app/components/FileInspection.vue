<script setup lang="ts">
import { byteLabel, type Inspection } from '../lib/generation'
const props = defineProps<{ result?: Inspection, url: string }>()
const emit = defineEmits<{ download: [] }>()
const showHex = ref(false)
const playbackError = ref(false)
watch(() => props.url, () => { showHex.value = false; playbackError.value = false })
const folders = computed(() => {
  const groups = new Map<string, { name: string, size: number }[]>()
  for (const entry of props.result?.entries ?? []) {
    const separator = entry.filename.lastIndexOf('/')
    const folder = separator < 0 ? '' : entry.filename.slice(0, separator)
    const files = groups.get(folder) ?? []
    files.push({ name: entry.filename.slice(separator + 1), size: entry.size })
    groups.set(folder, files)
  }
  return Array.from(groups, ([path, files]) => ({
    path,
    label: path ? path.charAt(0).toUpperCase() + path.slice(1) : 'File dalam ZIP',
    files,
  }))
})
const output = computed(() => {
  const file = props.result
  if (!file) return []
  const metadata = [
    ['Ukuran aktual', `${file.size.toLocaleString('id-ID')} byte`],
    ['MIME', file.mime],
    ['Signature', file.signature],
    ['Waktu proses', `${Math.round(file.elapsed)} ms`],
  ]
  if (file.target !== null) {
    metadata.push(['Target', `${file.target.toLocaleString('id-ID')} byte`], ['Deviasi', `${file.size - file.target} byte`])
  }
  if (file.duration !== undefined) metadata.push(['Durasi', `${file.duration.toLocaleString('id-ID', { maximumFractionDigits: 5 })} dtk`])
  if (file.bitrate !== undefined) metadata.push(['Bitrate', `${file.bitrate / 1000} kbps`])
  if (file.width) metadata.push(['Resolusi', `${file.width} × ${file.height} px`])
  if (file.codec) metadata.push(['Codec', file.codec])
  if (file.fps !== undefined) metadata.push(['Frame per detik', String(file.fps)])
  if (file.title) metadata.push(['Judul metadata', file.title])
  if (file.pages !== undefined) metadata.push(['Halaman', String(file.pages)])
  if (file.rows !== undefined) metadata.push(['Baris data', file.rows.toLocaleString('id-ID')])
  return metadata
})
</script>

<template>
  <div>
    <div v-if="!result" class="empty-output">
      <UIcon name="i-lucide-inbox" />
      <span>File yang dibuat akan muncul di sini.</span>
    </div>
    <div v-else class="result-body">
      <UButton :href="url" :download="result.filename" icon="i-lucide-download" class="download-button" @click="emit('download')">{{ result.entries ? 'Unduh ZIP' : 'Unduh file' }}</UButton>
      <details v-if="result.entries" :key="url" class="package-disclosure package-result-card" open>
        <summary class="package-card-heading">
          <span class="package-card-icon"><UIcon name="i-lucide-package" aria-hidden="true" /></span>
          <span class="package-card-copy">
            <strong>{{ result.filename }}</strong>
            <span>{{ result.entries.length }} file · {{ byteLabel(result.size) }} · Terverifikasi</span>
          </span>
          <UIcon name="i-lucide-chevron-down" class="package-card-chevron" aria-hidden="true" />
        </summary>
        <div class="package-card-content package-folder-grid">
          <PackageFolderCard v-for="folder in folders" :key="folder.path" :title="folder.label" :description="`${folder.files.length} file`">
            <ul class="package-entries" :aria-label="`Isi folder ${folder.label}`">
              <li v-for="file in folder.files" :key="file.name">
                <span :title="file.name">{{ file.name }}</span>
                <small>{{ byteLabel(file.size) }}</small>
              </li>
            </ul>
          </PackageFolderCard>
        </div>
      </details>
      <div v-else class="file-line">
        <UIcon name="i-lucide-file-check-2" />
        <strong>{{ result.filename }}</strong>
        <span>{{ byteLabel(result.size) }}</span>
        <span class="verified">Terverifikasi</span>
      </div>
      <dl class="file-metadata">
        <div v-for="[label, value] in output" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
        <div class="digest"><dt>SHA-256</dt><dd>{{ result.sha256 }}</dd></div>
      </dl>
      <div v-if="result.table?.length" class="table-preview">
        <table aria-label="Pratinjau hingga tujuh baris data">
          <thead><tr><th v-for="(cell, i) in result.table[0]" :key="i" scope="col">{{ cell }}</th></tr></thead>
          <tbody><tr v-for="(row, i) in result.table.slice(1)" :key="i"><td v-for="(cell, j) in row" :key="j">{{ cell }}</td></tr></tbody>
        </table>
      </div>
      <pre v-else-if="result.preview" class="text-preview">{{ result.preview }}</pre>
      <div v-else-if="result.mime.startsWith('audio/')" class="audio-preview">
        <div v-if="result.waveform" class="waveform" role="img" aria-label="Pratinjau amplitudo audio">
          <span v-for="(peak, index) in result.waveform" :key="index" :style="{ height: Math.max(2, peak * 38) + 'px' }" />
        </div>
        <audio v-if="!playbackError" :key="url" controls :src="url" preload="metadata" aria-label="Pratinjau audio" @error="playbackError = true" />
        <p v-else class="size-note">Putar file dengan pemutar yang mendukung format ini setelah diunduh.</p>
      </div>
      <div v-else-if="result.mime.startsWith('video/')">
        <video v-if="!playbackError" :key="url" class="video-preview" controls playsinline :src="url" preload="metadata" aria-label="Pratinjau video" @error="playbackError = true" />
        <p v-else class="size-note">Putar file dengan pemutar yang mendukung format ini setelah diunduh.</p>
      </div>
      <template v-else-if="result.mime.startsWith('image/')">
        <img v-if="!playbackError" :key="url" class="image-preview" :src="url" alt="Pratinjau gambar hasil generator" @error="playbackError = true">
        <p v-else class="size-note">Unduh file untuk membukanya di aplikasi yang mendukung format ini.</p>
      </template>
      <UButton variant="outline" color="neutral" icon="i-lucide-binary" :aria-expanded="showHex" @click="showHex = !showHex">Pratinjau hex</UButton>
      <pre v-if="showHex" class="text-preview">{{ result.hex || 'File kosong.' }}</pre>
    </div>
  </div>
</template>

<style scoped>
.package-entries { display: grid; max-height: 20rem; margin: 0; padding: .3rem 1rem; overflow: auto; font-size: .875rem; }
.package-entries li { display: flex; align-items: baseline; justify-content: space-between; gap: .75rem; padding-block: .6rem; }
.package-entries li + li { border-block-start: 1px solid var(--line); }
.package-entries span { min-width: 0; overflow-wrap: anywhere; }
.package-entries small { flex-shrink: 0; color: var(--muted); }
</style>
