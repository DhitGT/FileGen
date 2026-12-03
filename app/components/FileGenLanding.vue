<script setup lang="ts">
import { catalog, type Category } from '../lib/generation'
import donerDisplayUrl from '../assets/fonts/doner-black-display.woff2?url'

const props = defineProps<{ ready: boolean, busy: boolean }>()
useHead({
  link: [{ rel: 'preload', href: donerDisplayUrl, as: 'font', type: 'font/woff2', crossorigin: 'anonymous' }],
})
const emit = defineEmits<{
  open: [view: 'single' | 'package' | 'results']
  category: [category: Category, format?: string]
}>()

const title = ref<HTMLHeadingElement>()
const paused = ref(false)
const bars = [32, 70, 46, 81, 53, 91, 65, 43, 78, 57, 35, 86, 50, 66, 30]
const samples = [
  { label: 'PNG', icon: 'i-lucide-image', category: 'image' },
  { label: 'MP3', icon: 'i-lucide-audio-lines', category: 'audio' },
  { label: 'MP4', icon: 'i-lucide-video', category: 'video' },
  { label: 'CSV', icon: 'i-lucide-table-2', category: 'dataset' },
] as const satisfies readonly { label: string, icon: string, category: Category }[]
const categories = Object.keys(catalog) as Category[]
const aboutActions = [
  { view: 'single', label: 'File tunggal', detail: 'Atur format, ukuran, dan konten.', icon: 'i-lucide-file-plus-2' },
  { view: 'package', label: 'Paket ZIP', detail: 'Gabungkan beberapa file dalam satu arsip.', icon: 'i-lucide-package' },
  { view: 'results', label: 'Lihat hasil', detail: 'Cek metadata, pratinjau, dan SHA-256.', icon: 'i-lucide-file-check-2' },
] as const

function focusHeading() {
  window.scrollTo({ top: 0, behavior: 'instant' })
  title.value?.focus({ preventScroll: true })
}

defineExpose({ focusHeading })
</script>

<template>
  <div class="fg-landing" :data-paused="paused">
    <div class="fg-shell">
      <div class="fg-rail" aria-hidden="true"><span /></div>
      <header class="fg-header">
        <button type="button" class="fg-logo" aria-label="FileGen, kembali ke atas" @click="focusHeading">
          <UIcon name="i-lucide-files" aria-hidden="true" />
        </button>
        <nav aria-label="Navigasi landing">
          <a href="#format">Format</a>
          <button type="button" :disabled="!props.ready" @click="emit('open', 'single')">Generator</button>
          <a href="#about">Tentang FileGen</a>
        </nav>
        <button type="button" class="fg-motion" aria-label="Jeda animasi" :aria-pressed="paused" @click="paused = !paused">
          <UIcon :name="paused ? 'i-lucide-play' : 'i-lucide-pause'" aria-hidden="true" />
        </button>
      </header>
      <div class="fg-rail" aria-hidden="true"><span /></div>

      <main aria-labelledby="fg-title">
        <section class="fg-hero">
          <div class="fg-hero-copy">
            <h1 id="fg-title" ref="title" tabindex="-1">
              <span class="fg-glitch" data-text="File">File</span>
              <span class="fg-glitch" data-text="Generator">Generator</span>
            </h1>
            <p>Buat file dummy untuk kebutuhan tes.</p>
            <div class="fg-actions">
              <button type="button" class="fg-action-primary" :disabled="!props.ready" @click="emit('open', 'single')">Buka generator</button>
              <button type="button" :disabled="!props.ready" @click="emit('open', 'package')">Buat paket ZIP</button>
            </div>
          </div>
          <button v-for="sample in samples" :key="sample.label" type="button" class="fg-sample"
            :data-category="sample.category" :aria-label="'Buat ' + sample.label" :disabled="!props.ready || props.busy"
            @click="emit('category', sample.category, sample.label)"
          >
            <UIcon :name="sample.icon" aria-hidden="true" />
            <strong>{{ sample.label }}</strong>
          </button>
        </section>
        <div class="fg-scroll-row">
          <svg class="fg-route" viewBox="0 0 1120 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path class="fg-route-branch" d="M0 24H156L194 58H333M786 38H930L967 72H1120" />
            <path id="fg-route-main" pathLength="100" d="M0 72H162L201 38H345L379 65H741L775 38H919L958 24H1120" />
            <use href="#fg-route-main" class="fg-route-signal" />
            <circle cx="201" cy="38" r="6" />
            <circle cx="379" cy="65" r="6" />
            <circle cx="741" cy="65" r="6" />
            <circle cx="958" cy="24" r="6" />
          </svg>
          <a href="#format">Jelajahi format</a>
        </div>

        <section id="format" class="fg-format" aria-labelledby="fg-format-title">
          <h2 id="fg-format-title"><span class="fg-glitch" data-text="Pilih tipe file">Pilih tipe file</span></h2>
          <div class="fg-types">
            <button v-for="category in categories" :key="category" type="button" :disabled="!props.ready || props.busy"
              @click="emit('category', category)"
            >
              <UIcon :name="'i-lucide-' + catalog[category].icon" aria-hidden="true" />
              <span><strong>{{ catalog[category].label }}</strong><small>{{ catalog[category].formats.slice(0, 3).join(' / ') }}</small></span>
            </button>
          </div>
        </section>

        <section id="about" class="fg-about" aria-labelledby="fg-about-title" tabindex="-1">
          <div class="fg-about-copy">
            <h2 id="fg-about-title">Tentang <span class="fg-glitch" data-text="FileGen">FileGen</span></h2>
            <p>Butuh file untuk menguji unggahan, pemutar media, atau pemrosesan data? Buat file dummy sesuai kebutuhanmu langsung di browser.</p>
          </div>
          <ul class="fg-about-actions">
            <li v-for="action in aboutActions" :key="action.view" :data-view="action.view">
              <button type="button" :disabled="!props.ready" @click="emit('open', action.view)">
                <UIcon :name="action.icon" class="fg-about-icon" aria-hidden="true" />
                <span><strong>{{ action.label }}</strong><span>{{ action.detail }}</span></span>
              </button>
            </li>
          </ul>
        </section>
      </main>

      <footer class="fg-footer">
        <div class="fg-reel" aria-hidden="true" />
        <div class="fg-footer-center">
          <div class="fg-wave" aria-hidden="true">
            <span v-for="(bar, index) in bars" :key="index" :style="{ '--bar': bar + '%', '--beat': index * -85 + 'ms' }" />
          </div>
          <button type="button" @click="focusHeading">Kembali ke atas</button>
        </div>
        <div class="fg-reel" aria-hidden="true" />
      </footer>
      <div class="fg-rail" aria-hidden="true"><span /></div>
    </div>
  </div>
</template>

<style src="../assets/css/filegen-landing.css"></style>
