<script setup lang="ts">
import { stations } from '../lib/office'
import { durationLabel } from '../lib/office-status'

defineProps<{
  open: boolean
  staff: { activity: string, duration: number, process?: string, processDuration?: number, progress?: number }[]
  unavailable: boolean
  still: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <div class="staff-sidebar">
    <button
      type="button" class="staff-sidebar-toggle" :aria-expanded="open" aria-controls="office-staff"
      @click="emit('toggle')"
    >
      <UIcon name="i-lucide-cctv" aria-hidden="true" /> CCTV
      <UIcon :name="open ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" aria-hidden="true" />
    </button>

    <aside v-show="open" id="office-staff" class="staff-panel" aria-label="CCTV maskot">
      <p class="staff-feed-status" :class="{ live: !still && !unavailable }">
        {{ unavailable ? 'Kamera tidak tersedia' : still ? 'Kamera dijeda' : 'Siaran langsung' }}
      </p>
      <ul class="staff-list" aria-label="Daftar kamera" tabindex="0">
        <li v-for="(station, id) in stations" :key="station.name">
          <figure class="staff-feed" :aria-label="'CCTV ' + station.name" :title="station.role">
            <div v-if="!unavailable" class="staff-feed-view">
              <slot name="preview" :id="id" />
              <span class="staff-channel" aria-hidden="true">CAM {{ id + 1 }}</span>
            </div>
            <figcaption>
              <div class="staff-feed-name">
                <span class="staff-color" :style="{ backgroundColor: station.outfit }" aria-hidden="true" />
                <strong>{{ station.name }}</strong>
              </div>
              <p v-if="!unavailable" class="staff-activity">
                {{ staff[id]?.activity || 'Siaga' }}
                <span class="staff-time">{{ durationLabel(staff[id]?.duration ?? 0) }}</span>
              </p>
              <p v-if="staff[id]?.process" class="staff-process">
                {{ staff[id]?.process }}
                <span class="staff-time">
                  {{ durationLabel(staff[id]?.processDuration ?? 0) }}<template v-if="staff[id]?.progress !== undefined"> · {{ staff[id]?.progress }}%</template>
                </span>
              </p>
            </figcaption>
          </figure>
        </li>
      </ul>
    </aside>
  </div>
</template>

<style scoped>
.staff-sidebar { display: flex; flex-direction: column; align-items: start; min-height: 0; gap: 6px; }
.staff-sidebar-toggle {
  display: inline-flex; align-items: center; gap: 7px; min-height: 36px; flex: none; padding: 5px 9px;
  background: var(--hud-bg); color: var(--world-text); border: 1px solid var(--hud-border); border-radius: 3px;
  font: 700 .8rem var(--font-mono); box-shadow: 2px 2px #1c1528;
}
.staff-sidebar-toggle:hover { background: #514362; }
.staff-sidebar-toggle span { font-size: 1rem; }
.staff-panel {
  display: flex; flex-direction: column; width: 100%; min-height: 0; padding: 7px;
  color: var(--world-text); background: var(--hud-bg); border: 1px solid var(--hud-border);
  border-radius: 3px; box-shadow: 3px 3px #1c1528;
}
.staff-feed-status {
  display: flex; flex: none; align-items: center; gap: 6px; margin: 0 0 6px; color: var(--world-muted); font-size: .75rem;
}
.staff-feed-status::before { content: ''; width: 6px; height: 6px; background: #b6a1c7; }
.staff-feed-status.live::before { background: #bfe8a9; }
.staff-list {
  display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 6px;
  max-height: 22rem; min-height: 0; margin: 0; padding: 0 3px 0 0;
  overflow-y: auto; overscroll-behavior-y: contain; touch-action: pan-y;
  scrollbar-width: thin; scrollbar-color: #927caa #251e32; list-style: none;
}
.staff-list:focus-visible { outline-offset: -2px; }
.staff-feed {
  display: flex; align-items: center; gap: 6px; min-height: 3.75rem; padding: 4px;
  border: 1px solid #61516e; border-radius: 3px; background: #211a2d;
}
.staff-feed-view {
  position: relative; flex: none; width: 5.5rem; aspect-ratio: 80 / 44; overflow: hidden; background: #30263f;
}
.staff-feed-view :deep(canvas) { display: block; width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; }
.staff-channel {
  position: absolute; inset: 3px auto auto 3px; padding: 2px 4px;
  color: #e7f4dd; background: #17131e; font: 700 .62rem/1 var(--font-mono);
}
.staff-feed figcaption { display: grid; flex: 1; min-width: 0; gap: 2px; padding-inline-end: 2px; line-height: 1.2; }
.staff-feed-name { display: flex; align-items: center; gap: 5px; font-size: .81rem; }
.staff-color { width: 6px; height: 6px; flex: none; }
.staff-activity, .staff-process { margin: 0; overflow-wrap: anywhere; font-size: .75rem; }
.staff-activity { color: var(--world-muted); }
.staff-process { color: #ead3ff; border-top: 1px solid #554460; padding-top: 3px; }
.staff-time { display: block; font: .7rem/1.3 var(--font-mono); font-variant-numeric: tabular-nums; }
</style>
