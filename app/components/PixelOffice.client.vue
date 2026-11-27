<script setup lang="ts">
import { cameraHeight, canvasHeight, canvasWidth, staffPosition } from '../lib/office-art'
import { stations, type Office } from '../lib/office'
import { jobProcess, staffActivity } from '../lib/office-status'
import type { JobEvent } from '../lib/generation'

const props = defineProps<{
  subscribe: (listener: (event: JobEvent) => void) => () => void
  category: string
  job: JobEvent
  hasResult: boolean
  particles: boolean
}>()
const emit = defineEmits<{ staff: [id: number, trigger: HTMLElement] }>()
const paused = defineModel<boolean>('paused', { required: true })
const viewport = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const staffRail = ref<HTMLElement>()
const feeds = new Map<number, CanvasRenderingContext2D>()
const panelOpen = ref(false)
const desktop = ref(false)
const panelInset = ref(0)
const staffState = stations.map(() => ({ activity: 'Siaga', since: 0 }))
const snapshots = shallowRef(stations.map(() => ({ activity: 'Siaga', duration: 0 })))
const now = ref(0)
let nextUpdate = 0
let nextCameraFrame = 0
let lastOffice: Office | undefined
let stageStarted = 0

watch(() => [props.job.id, props.job.stage], () => {
  stageStarted = performance.now()
  now.value = stageStarted
}, { immediate: true })

const details = computed(() => {
  const process = jobProcess(props.job)
  return snapshots.value.map((snapshot, id) => process?.id === id
    ? { ...snapshot, process: process.label, processDuration: (now.value - stageStarted) / 1000, progress: props.job.progress ?? undefined }
    : snapshot)
})

const staff = new Map<number, { button: HTMLButtonElement, x?: number, y?: number }>()
const fit = ref(1)
const zoom = ref(1)
const pan = reactive({ x: 0, y: 0 })
const dragging = ref(false)
const minZoom = 0.8
const maxZoom = 3
const scale = computed(() => fit.value * zoom.value)
const camera = computed(() => ({
  '--camera-x': (pan.x + panelInset.value / 2) + 'px',
  '--camera-y': pan.y + 'px',
  '--world-width': canvasWidth * scale.value + 'px',
  '--world-height': canvasHeight * scale.value + 'px',
  '--frame-height': cameraHeight * scale.value + 'px',
  '--scale': scale.value,
}))

function setFeed(id: number, element: unknown) {
  if (!(element instanceof HTMLCanvasElement)) {
    feeds.delete(id)
  } else if (!feeds.has(id)) {
    const ctx = element.getContext('2d')
    if (ctx) feeds.set(id, ctx)
  }
}

function drawFeeds(office: Office) {
  if (!panelOpen.value || !canvas.value) return
  for (const [id, ctx] of feeds) {
    const [x, y] = staffPosition(office.npcs[id]!)
    const { width, height } = ctx.canvas
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(canvas.value, width / 2 - x, height / 2 + 18 - y)
  }
}

function updateStaff(office: Office) {
  lastOffice = office
  let changed = false
  for (const npc of office.npcs) {
    const info = staffState[npc.id]!
    const activity = staffActivity(npc)
    if (activity !== info.activity) {
      info.activity = activity
      info.since = office.clock
      changed = true
    }
    const marker = staff.get(npc.id)
    if (!marker) continue
    const [x, y] = staffPosition(npc)
    if (marker.x === x && marker.y === y) continue
    marker.x = x
    marker.y = y
    marker.button.style.setProperty('--staff-x', (x - canvasWidth / 2) + 'px')
    marker.button.style.setProperty('--staff-y', (y - cameraHeight / 2) + 'px')
  }
  if (changed || office.clock >= nextUpdate) {
    snapshots.value = staffState.map(({ activity, since }) => ({ activity, duration: office.clock - since }))
    nextUpdate = office.clock + 1
  }
  if (office.clock >= nextCameraFrame) {
    drawFeeds(office)
    nextCameraFrame = office.clock + 1 / 24
  }
}

watch(panelOpen, (open) => {
  if (open && lastOffice) drawFeeds(lastOffice)
}, { flush: 'post' })

const { reduced, unavailable } = useOfficeAnimation(canvas, paused, props.subscribe, () => props.category, () => props.particles, updateStaff)
watch(() => props.particles, () => { if (lastOffice) drawFeeds(lastOffice) }, { flush: 'post' })
const animationLabel = computed(() => paused.value ? 'Lanjutkan animasi' : 'Jeda animasi')

function move(x: number, y: number) {
  const el = viewport.value
  if (!el) return
  const width = el.clientWidth - panelInset.value
  const maxX = Math.max(width * .22, (canvasWidth * scale.value - width) / 2 + 48)
  const maxY = Math.max(el.clientHeight * .22, (cameraHeight * scale.value - el.clientHeight) / 2 + 48)
  pan.x = Math.max(-maxX, Math.min(maxX, x))
  pan.y = Math.max(-maxY, Math.min(maxY, y))
}

function setZoom(next: number, x = 0, y = 0) {
  const previous = zoom.value
  zoom.value = Math.max(minZoom, Math.min(maxZoom, next))
  const ratio = zoom.value / previous
  move(x + (pan.x - x) * ratio, y + (pan.y - y) * ratio)
}

function reset() {
  zoom.value = 1
  move(0, 0)
}

function fitCamera() {
  const el = viewport.value
  if (!el?.clientWidth || !el.clientHeight) return
  panelInset.value = panelOpen.value && desktop.value ? (staffRail.value?.offsetWidth ?? 0) + 20 : 0
  const previous = fit.value
  const usableWidth = el.clientWidth - panelInset.value
  fit.value = Math.max(.1, Math.min((usableWidth - 20) / canvasWidth, (el.clientHeight - 8) / cameraHeight, 2.35))
  const ratio = fit.value / previous
  move(pan.x * ratio, pan.y * ratio)
}

let observer: ResizeObserver | undefined
let media: MediaQueryList | undefined
let timer: ReturnType<typeof setInterval> | undefined
function adaptSidebar() {
  desktop.value = media?.matches ?? false
  panelOpen.value = desktop.value
}
watch([panelOpen, desktop], fitCamera, { flush: 'post' })
onMounted(() => {
  media = matchMedia('(min-width: 861px)')
  adaptSidebar()
  media.addEventListener('change', adaptSidebar)
  observer = new ResizeObserver(fitCamera)
  if (viewport.value) observer.observe(viewport.value)
  if (staffRail.value) observer.observe(staffRail.value)
  timer = setInterval(() => { if (jobProcess(props.job)) now.value = performance.now() }, 1000)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  media?.removeEventListener('change', adaptSidebar)
  clearInterval(timer)
})

function wheel(event: WheelEvent) {
  const { left, top, width, height } = viewport.value!.getBoundingClientRect()
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1)
  setZoom(zoom.value * Math.exp(-delta * .0015), event.clientX - left - (width + panelInset.value) / 2, event.clientY - top - height / 2)
}

type Point = { x: number, y: number }
const pointers = new Map<number, Point>()
let origin: Point | undefined
let suppressClick = false

function pointerDown(event: PointerEvent) {
  if (event.button !== 0 || pointers.size >= 2) return
  if (!pointers.size) {
    suppressClick = false
    origin = { x: event.clientX, y: event.clientY }
  }
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  // Capture drags from the floor immediately. A staff button still gets its tap.
  if (!(event.target instanceof Element && event.target.closest('button')))
    viewport.value!.setPointerCapture(event.pointerId)
}

function pointerMove(event: PointerEvent) {
  const before = pointers.get(event.pointerId)
  if (!before) return
  const next = { x: event.clientX, y: event.clientY }
  const el = viewport.value!
  if (pointers.size === 2) {
    const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
    const distance = Math.hypot(before.x - other.x, before.y - other.y)
    const nextDistance = Math.hypot(next.x - other.x, next.y - other.y)
    const { left, top, width, height } = el.getBoundingClientRect()
    if (distance > 0) setZoom(zoom.value * nextDistance / distance,
      (before.x + other.x) / 2 - left - (width + panelInset.value) / 2,
      (before.y + other.y) / 2 - top - height / 2)
    move(pan.x + (next.x - before.x) / 2, pan.y + (next.y - before.y) / 2)
  } else {
    if (!dragging.value && origin && Math.hypot(next.x - origin.x, next.y - origin.y) < 6) return
    move(pan.x + next.x - before.x, pan.y + next.y - before.y)
  }
  pointers.set(event.pointerId, next)
  if (!dragging.value) {
    dragging.value = true
    suppressClick = true
  }
  for (const id of pointers.keys()) if (!el.hasPointerCapture(id)) el.setPointerCapture(id)
}

function pointerEnd(event: PointerEvent) {
  if (event.type === 'pointerleave' && viewport.value?.hasPointerCapture(event.pointerId)) return
  pointers.delete(event.pointerId)
  if (!pointers.size) dragging.value = false
}

function filterClick(event: MouseEvent) {
  if (!suppressClick || event.detail === 0) return
  event.preventDefault()
  event.stopPropagation()
}

function keyboard(event: KeyboardEvent) {
  const step = 42
  switch (event.key.toLowerCase()) {
    case 'arrowleft': case 'a': move(pan.x + step, pan.y); break
    case 'arrowright': case 'd': move(pan.x - step, pan.y); break
    case 'arrowup': case 'w': move(pan.x, pan.y + step); break
    case 'arrowdown': case 's': move(pan.x, pan.y - step); break
    case '+': case '=': setZoom(zoom.value * 1.25); break
    case '-': setZoom(zoom.value / 1.25); break
    case '0': reset(); break
    default: return
  }
  event.preventDefault()
}

function revealStaff(id: number) {
  const marker = staff.get(id)
  const el = viewport.value
  if (!marker || !el || !marker.button.matches(':focus-visible')) return
  const area = el.getBoundingClientRect()
  const button = marker.button.getBoundingClientRect()
  move(
    pan.x + Math.max(0, area.left + panelInset.value + 12 - button.left) - Math.max(0, button.right - area.right + 12),
    pan.y + Math.max(0, area.top + 36 - button.top) - Math.max(0, button.bottom - area.bottom + 12),
  )
}

const actions = ['Pesan file', 'Pesan file', 'Cek progres', 'Cek progres', 'Periksa hasil', 'Ambil hasil']
</script>

<template>
  <Teleport to=".office-world">
    <OfficeCity :pan-x="pan.x" :pan-y="pan.y" :zoom="zoom" :still="paused || reduced" />
  </Teleport>
  <div class="office-map">
    <div
      ref="viewport" class="office-viewport" :class="{ dragging }" :style="camera"
      role="region" aria-label="Peta kantor interaktif" tabindex="0"
      aria-describedby="camera-help"
      @wheel.prevent="wheel" @keydown.self="keyboard"
      @pointerdown="pointerDown" @pointermove="pointerMove"
      @pointerup="pointerEnd" @pointercancel="pointerEnd" @pointerleave="pointerEnd" @click.capture="filterClick"
      @lostpointercapture.self="pointerEnd"
    >
      <canvas
        ref="canvas" :width="canvasWidth" :height="canvasHeight"
        role="img" aria-label="Kantor isometrik berpiksel di sudut gedung tinggi, dengan enam staf hewan dan kota jauh di bawah"
      />
      <button
        v-for="(station, id) in stations" v-show="!unavailable" :key="station.name"
        :ref="element => { if (element) { if (!staff.has(id)) staff.set(id, { button: element as HTMLButtonElement }) } else staff.delete(id) }"
        type="button" class="staff-marker" :class="{ reception: id === 0, delivery: id === 5 && hasResult }"
        :aria-label="station.name + ', ' + actions[id]" aria-controls="boss-phone"
        @focus="revealStaff(id)" @click="emit('staff', id, $event.currentTarget as HTMLElement)"
      >
        <span class="staff-badge" aria-hidden="true">
          <UIcon :name="id === 5 && hasResult ? 'i-lucide-package-check' : 'i-lucide-message-square-more'" />
        </span>
        <span class="staff-tooltip" aria-hidden="true"><strong>{{ station.name }}</strong> {{ actions[id] }}</span>
      </button>
    </div>

    <div ref="staffRail" class="staff-rail">
      <OfficeStaffSidebar :open="panelOpen" :staff="details" :unavailable="unavailable" :still="paused || reduced"
        @toggle="panelOpen = !panelOpen"
      >
        <template #preview="{ id }">
          <canvas :ref="element => setFeed(id, element)" width="80" height="44" aria-hidden="true" />
        </template>
      </OfficeStaffSidebar>
    </div>

    <p v-if="unavailable || reduced" class="scene-notice">{{ unavailable ? 'Visual kantor tidak dapat dimuat.' : 'Gerakan dikurangi' }}</p>
    <p id="camera-help" class="sr-only">Geser untuk menjelajah. Gunakan roda mouse atau cubit untuk zoom. Dengan keyboard, gunakan tombol arah atau WASD, tombol plus dan minus, serta 0 untuk reset.</p>
    <div class="camera" role="group" aria-label="Kontrol kamera">
      <button type="button" aria-label="Perkecil" title="Perkecil" :disabled="zoom <= minZoom" @click="setZoom(zoom / 1.25)"><UIcon name="i-lucide-minus" /></button>
      <output class="zoom-value" aria-label="Tingkat zoom">{{ Math.round(zoom * 100) }}%</output>
      <button type="button" aria-label="Perbesar" title="Perbesar" :disabled="zoom >= maxZoom" @click="setZoom(zoom * 1.25)"><UIcon name="i-lucide-plus" /></button>
      <button type="button" class="camera-reset" aria-label="Reset kamera" title="Reset kamera" @click="reset"><UIcon name="i-lucide-maximize" /></button>
      <button type="button" :aria-label="animationLabel" :title="animationLabel" @click="paused = !paused"><UIcon :name="paused ? 'i-lucide-play' : 'i-lucide-pause'" /></button>
    </div>
  </div>
</template>
