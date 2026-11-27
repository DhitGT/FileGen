<script setup lang="ts">
import type { Stage } from '../lib/generation'
import { stations } from '../lib/office'
import { drawStaffHead } from '../lib/office-art'
import { stageOwners } from '../lib/office-status'

const props = defineProps<{
  stage: Stage
  reached: readonly Stage[]
  progress: number | null
  status: string
  detail: string
}>()

const milestones = [
  { id: 'validating', label: 'Validasi' },
  { id: 'generating', label: 'Buat file' },
  { id: 'encoding', label: 'Encoding' },
  { id: 'verifying', label: 'Verifikasi' },
  { id: 'completed', label: 'Siap' },
] as const
const portraits = ref<HTMLCanvasElement[]>([])
onMounted(() => {
  for (const canvas of portraits.value) drawStaffHead(canvas, Number(canvas.dataset.staff))
})

const activeIndex = computed(() => milestones.findIndex(step => step.id === props.stage))
type StepState = 'pending' | 'active' | 'done' | 'skipped'

const timeline = computed(() => milestones.map((step, index) => {
  let state: StepState = 'pending'
  if (step.id === props.stage) state = 'active'
  else if (props.reached.includes(step.id)) state = 'done'
  else if (index < activeIndex.value) state = 'skipped'
  const owner = stageOwners[step.id]
  const staff = owner ? [owner.id] : [2, 5]
  return { ...step, state, staff, staffNames: staff.map(id => stations[id]!.name).join(' dan ') }
}))
const stateLabels: Record<StepState, string> = {
  pending: 'Menunggu', active: 'Sedang berjalan', done: 'Selesai', skipped: 'Dilewati',
}
</script>

<template>
  <section class="job-timeline" aria-label="Timeline progres file">
    <div class="timeline-heading">
      <h2>Progres file</h2>
      <slot name="action" />
    </div>

    <ol class="timeline-track" aria-label="Tahapan pembuatan file">
      <li v-for="step in timeline" :key="step.id" :class="step.state"
        :aria-current="step.state === 'active' ? 'step' : undefined"
      >
        <span class="timeline-portraits" aria-hidden="true">
          <span v-for="id in step.staff" :key="id" class="timeline-portrait">
            <canvas ref="portraits" :data-staff="id" width="24" height="24" />
          </span>
          <span v-if="step.state === 'done' || step.state === 'skipped'" class="timeline-mark">
            <UIcon :name="step.state === 'done' ? 'i-lucide-check' : 'i-lucide-minus'" />
          </span>
        </span>
        <span>{{ step.label }}<span class="sr-only"> · {{ step.staffNames }} · {{ stateLabels[step.state] }}</span></span>
      </li>
    </ol>

    <div class="timeline-status" role="status" aria-live="polite">
      <div>
        <strong>{{ status }}</strong>
        <p>{{ detail }}</p>
      </div>
      <span v-if="progress !== null" class="timeline-percent">{{ progress }}%</span>
    </div>
    <UProgress :model-value="progress" aria-label="Progres tahap aktif" class="timeline-meter" />
  </section>
</template>

<style scoped>
.job-timeline {
  width: min(100%, 490px);
  min-width: 0;
  padding: 9px 12px;
  border: 1px solid var(--hud-border);
  border-radius: 4px;
  background: var(--hud-bg);
  box-shadow: 3px 3px #1c1528;
}
.timeline-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 24px; }
.timeline-heading h2 { margin: 0; font: 800 .86rem var(--font-mono); }
.timeline-track { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); margin: 7px 0; padding: 0; list-style: none; }
.timeline-track li { position: relative; display: grid; justify-items: center; gap: 3px; color: var(--world-muted); font-size: .75rem; text-align: center; }
.timeline-track li:not(:last-child)::after { content: ""; position: absolute; top: 14px; left: 50%; width: 100%; height: 2px; background: #665575; }
.timeline-track .done:not(:last-child)::after { background: #81ae91; }
.timeline-track .skipped:not(:last-child)::after { height: 0; border-top: 2px dashed #9681a7; background: none; }
.timeline-portraits { position: relative; z-index: 1; display: flex; justify-content: center; }
.timeline-portrait {
  display: grid; place-items: center; width: 30px; height: 30px;
  border: 1px solid #927fa7; border-radius: 6px; background: #4b3d5d;
}
.timeline-portrait + .timeline-portrait { margin-left: -10px; }
.timeline-portrait canvas { image-rendering: pixelated; }
.pending .timeline-portrait canvas, .skipped .timeline-portrait canvas { opacity: .65; }
.timeline-track .active { color: #fff4df; font-weight: 800; }
.active .timeline-portrait { border-color: #ebcbff; background: #765689; box-shadow: 0 0 0 2px #e1bffc6b; }
.timeline-mark {
  position: absolute; right: -4px; bottom: -2px; display: grid; place-items: center;
  width: 13px; height: 13px; border-radius: 50%; color: #20392d; background: #b8e0bd; font-size: 10px;
}
.skipped .timeline-mark { color: #3f2752; background: #d9c4e7; }
.timeline-status { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-width: 0; }
.timeline-status strong { display: block; font-size: .8rem; }
.timeline-status p { margin: 0; color: var(--world-muted); font-size: .75rem; overflow-wrap: anywhere; }
.timeline-percent { color: #eed3ff; font: 700 .78rem var(--font-mono); }
.timeline-meter { margin-top: 5px; --ui-primary: #cda4fb; }
</style>
