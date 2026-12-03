<script lang="ts">
export type PhoneApp = 'home' | 'order' | 'package' | 'progress' | 'storage' | 'settings' | 'team'
</script>

<script setup lang="ts">
const props = defineProps<{
  screen: PhoneApp
  open: boolean
  compact: boolean
  busy: boolean
  hasResult: boolean
  status: string
}>()
const emit = defineEmits<{ navigate: [screen: PhoneApp], close: [] }>()
const apps = [
  { id: 'order', title: 'Pesan file', icon: 'i-lucide-file-plus', color: 'lilac' },
  { id: 'package', title: 'Paket', icon: 'i-lucide-package', color: 'blue' },
  { id: 'progress', title: 'Progres', icon: 'i-lucide-activity', color: 'mint' },
  { id: 'storage', title: 'Storage', icon: 'i-lucide-folder-open', color: 'gold' },
  { id: 'team', title: 'Staf', icon: 'i-lucide-users-round', color: 'blue' },
  { id: 'settings', title: 'Pengaturan', icon: 'i-lucide-settings-2', color: 'rose' },
] as const
const heading = ref<HTMLElement>()
const content = ref<HTMLElement>()
const current = computed(() => apps.find(app => app.id === props.screen))
const clock = ref('')
const viewportLandscape = ref(false)
const landscapeOverride = ref<boolean>()
const landscape = computed(() => landscapeOverride.value ?? (props.compact && viewportLandscape.value))
let orientation: MediaQueryList | undefined
let clockTimer: ReturnType<typeof setInterval> | undefined

function updateClock() {
  clock.value = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace('.', ':')
}

function updateOrientation() {
  viewportLandscape.value = orientation?.matches ?? false
  landscapeOverride.value = undefined
}

onMounted(() => {
  orientation = matchMedia('(orientation: landscape)')
  updateOrientation()
  orientation.addEventListener('change', updateOrientation)
  updateClock()
  clockTimer = setInterval(updateClock, 15_000)
})
onBeforeUnmount(() => {
  orientation?.removeEventListener('change', updateOrientation)
  clearInterval(clockTimer)
})
watch(() => props.screen, () => content.value?.scrollTo(0, 0), { flush: 'post' })

function focusScreen() {
  heading.value?.focus({ preventScroll: true })
}
function keepFocus(event: KeyboardEvent) {
  if (!props.compact || !props.open || event.defaultPrevented) return
  const panel = event.currentTarget as HTMLElement
  const controls = Array.from(panel.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href], [tabindex]'))
    .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && control.getClientRects().length)
  const first = controls[0]
  const last = controls.at(-1)
  if (document.activeElement !== (event.shiftKey ? first : last)) return
  const next = event.shiftKey ? last : first
  if (!next) return
  event.preventDefault()
  next.focus()
}
defineExpose({ focusScreen })
</script>

<template>
  <div class="phone-rail" :class="{ 'phone-open': open, 'phone-landscape': landscape }">
    <button v-if="compact && open" type="button" class="phone-backdrop" tabindex="-1" aria-hidden="true" @click="emit('close')" />
    <aside
      id="boss-phone" class="boss-phone" :class="{ 'phone-home': screen === 'home' }"
      :role="compact ? 'dialog' : undefined" :aria-modal="compact && open ? true : undefined"
      aria-label="HP bos" @keydown.esc="compact && !$event.defaultPrevented && emit('close')" @keydown.tab="keepFocus"
    >
      <div class="phone-statusbar">
        <span>{{ clock || '–:–' }}</span>
        <span class="phone-speaker" aria-hidden="true" />
        <div class="phone-status-actions">
          <button type="button" aria-label="Mode landscape" :aria-pressed="landscape"
            :title="landscape ? 'Kembali ke portrait' : 'Perlebar HP ke landscape'" @click="landscapeOverride = !landscape"
          >
            <UIcon :name="landscape ? 'i-lucide-smartphone' : 'i-lucide-rectangle-horizontal'" aria-hidden="true" />
          </button>
          <button v-if="compact" type="button" aria-label="Tutup HP" @click="emit('close')">
            <UIcon name="i-lucide-x" aria-hidden="true" />
          </button>
          <UIcon v-else name="i-lucide-battery-full" aria-hidden="true" />
        </div>
      </div>

      <header v-if="current" class="phone-app-header">
        <button type="button" aria-label="Kembali ke layar utama" @click="emit('navigate', 'home')">
          <UIcon name="i-lucide-chevron-left" aria-hidden="true" />
        </button>
        <h2 ref="heading" tabindex="-1">{{ current.title }}</h2>
      </header>

      <div ref="content" class="phone-content">
        <template v-if="screen === 'home'">
          <h2 ref="heading" class="phone-greeting" tabindex="-1">HP Bos</h2>
          <nav class="phone-apps" aria-label="Aplikasi HP">
            <button v-for="app in apps" :key="app.id" type="button" @click="emit('navigate', app.id)">
              <span class="phone-app-icon" :class="app.color"><UIcon :name="app.icon" aria-hidden="true" /></span>
              <span>{{ app.title }}</span>
            </button>
          </nav>
          <button class="phone-activity-card" type="button" @click="emit('navigate', hasResult ? 'storage' : busy ? 'progress' : 'order')">
            <UIcon :name="hasResult ? 'i-lucide-package-check' : busy ? 'i-lucide-activity' : 'i-lucide-message-square'" aria-hidden="true" />
            <span><strong>{{ busy || hasResult ? status : 'Pesanan baru' }}</strong><small>{{ hasResult ? 'Buka Storage' : busy ? 'Lihat progres' : 'Kirim tugas ke Mochi' }}</small></span>
          </button>
        </template>
        <div v-else :key="screen">
          <slot :name="screen" />
        </div>
      </div>

      <footer class="phone-footer">
        <button type="button" aria-label="Layar utama HP" @click="emit('navigate', 'home')"><span /></button>
      </footer>
    </aside>
  </div>
</template>

<style scoped>
.phone-rail {
  grid-row: 1 / -1; grid-column: 2; display: grid; grid-template-rows: minmax(0, 1fr); align-items: center;
  padding: 15px 16px 15px 0; min-height: 0; z-index: 3;
}
.boss-phone {
  --phone-screen: #fffbf6;
  container: boss-phone / inline-size;
  display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto;
  width: 100%; height: min(100%, 504px); min-height: 0;
  border: 6px solid #1a1424; border-radius: 27px;
  box-shadow: 0 0 0 1px #80688f, 4px 5px #1a1424;
  background: var(--phone-screen); color: #2d2440;
}
.boss-phone.phone-home {
  color: #fff1df;
  background: radial-gradient(#ebc6f23e 1px, transparent 1px) 0 0 / 15px 15px, linear-gradient(165deg, #50406e, #302344 66%, #1f172b);
}
.phone-statusbar {
  position: relative; display: flex; align-items: center; justify-content: space-between;
  padding: 0 13px; min-height: 37px; font: 700 .8rem var(--font-mono);
}
.phone-status-actions { display: flex; align-items: center; font-size: 1rem; }
.phone-speaker {
  position: absolute; top: 9px; left: 50%; translate: -50%;
  width: 53px; height: 12px; border-radius: 8px; background: #1a1424;
}
.phone-status-actions button, .phone-app-header button { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 6px; font-size: 1.25rem; }
.phone-status-actions button:hover, .phone-app-header button:hover { background: #80688f33; }
.phone-app-header { min-height: 42px; display: flex; align-items: center; gap: 2px; padding: 0 8px; border-bottom: 1px solid #ded2e5; }
.phone-app-header h2 { font-size: 1rem; font-weight: 800; }
.phone-content { grid-row: 3; min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 14px 12px; scrollbar-width: thin; }
.phone-home .phone-content { padding: 17px 12px 12px; }
.phone-greeting { font: 800 1.7rem/1.12 var(--font-mono); text-shadow: 2px 2px #21172e; }
.phone-greeting:focus, .phone-app-header h2:focus { outline: none; }
.phone-apps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 4px; margin-top: 17px; }
.phone-apps button { display: grid; justify-items: center; align-content: start; gap: 6px; color: #fff1df; font-size: .78rem; font-weight: 700; line-height: 1.15; text-align: center; }
.phone-app-icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; color: #32233e; font-size: 1.3rem; box-shadow: 2px 3px #21172e; }
.phone-apps button:hover .phone-app-icon { translate: 0 -2px; }
.phone-app-icon.lilac { background: #ead4ff; }
.phone-app-icon.mint { background: #bce7cb; }
.phone-app-icon.gold { background: #ffe2a2; }
.phone-app-icon.blue { background: #c6d8ff; }
.phone-app-icon.rose { background: #f5c8d8; }
.phone-activity-card {
  display: flex; align-items: center; gap: 10px; width: 100%; margin-top: 22px; padding: 10px;
  color: #fcebd8; text-align: start; background: #291e3a;
  border: 1px solid #8a75a2; border-radius: 10px;
}
.phone-activity-card:hover { background: #48375d; }
.phone-activity-card > span:first-child { color: #ddc3fa; flex: none; font-size: 1.16rem; }
.phone-activity-card strong, .phone-activity-card small { display: block; }
.phone-activity-card strong { font-size: .88rem; }
.phone-activity-card small { color: #ddd0e8; font-size: .75rem; }
.phone-footer { grid-row: 4; display: grid; justify-items: center; padding: 1px 0 2px; }
.phone-footer button { display: grid; place-items: center; width: 96px; height: 22px; border-radius: 8px; }
.phone-footer span { width: 67px; height: 4px; border-radius: 4px; background: #7c6989; }
.phone-home .phone-footer span { background: #e5cee7; }
.boss-phone:not(.phone-home) :focus-visible { outline-color: #73449d; }
.phone-landscape .boss-phone { height: min(100%, 560px); }

@container boss-phone (min-width: 460px) {
  .phone-apps { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}

@media (max-width: 1099px) {
  .phone-rail { display: none; position: fixed; z-index: 8; inset: 0; padding: 12px; justify-items: end; }
  .phone-rail.phone-open { display: grid; }
  .phone-backdrop { position: absolute; inset: 0; background: #1b142bb8; }
  .boss-phone { position: relative; width: min(100%, 258px); }
  .phone-landscape { justify-items: center; }
  .phone-landscape .boss-phone { width: min(100%, 680px); }
}
</style>
