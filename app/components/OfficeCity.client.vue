<script setup lang="ts">
import { drawOfficeCity } from '../lib/office-city'

const props = defineProps<{ panX: number, panY: number, zoom: number, still: boolean }>()
const viewport = ref<HTMLElement>()
const gutter = { x: 128, y: 96 }
const layers = [
  { name: 'sky', depth: .07 },
  { name: 'city', depth: .34 },
] as const
let observer: ResizeObserver | undefined

function motion(depth: number) {
  const x = Math.max(-gutter.x + 2, Math.min(gutter.x - 2, props.panX * depth))
  const y = Math.max(-gutter.y + 2, Math.min(gutter.y - 2, props.panY * depth))
  const scale = 1 + Math.max(0, props.zoom - 1) * depth / 2
  return { translate: `${x}px ${y}px`, scale }
}

onMounted(() => {
  const element = viewport.value!
  const art = layers.map(({ name }) => ({
    name,
    ctx: element.querySelector<HTMLCanvasElement>(`[data-layer="${name}"]`)?.getContext('2d'),
  }))
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const { width, height } = entry.contentRect
    if (!width || !height) return
    const pixelScale = Math.max(1, width / 1000, height / 660)
    for (const { name, ctx } of art) {
      if (!ctx) continue
      ctx.canvas.width = Math.ceil((width + gutter.x * 2) / pixelScale)
      ctx.canvas.height = Math.ceil((height + gutter.y * 2) / pixelScale)
      drawOfficeCity(ctx, name, { x: gutter.x / pixelScale, y: gutter.y / pixelScale }, width / pixelScale, height / pixelScale)
    }
  })
  observer.observe(element)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="viewport" class="office-city" aria-hidden="true"
    :style="{ '--city-gutter-x': gutter.x + 'px', '--city-gutter-y': gutter.y + 'px' }"
  >
    <canvas v-for="{ name, depth } in layers" :key="name" :data-layer="name" :style="motion(depth)" />
    <div class="cloud-belt" :class="{ still }" :style="motion(.46)">
      <i class="cloud" />
      <i class="cloud" />
      <i class="cloud" />
    </div>
  </div>
</template>

<style scoped>
.office-city {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}
.office-city canvas {
  position: absolute;
  inset: calc(-1 * var(--city-gutter-y)) auto auto calc(-1 * var(--city-gutter-x));
  width: calc(100% + 2 * var(--city-gutter-x));
  height: calc(100% + 2 * var(--city-gutter-y));
  max-width: none;
  image-rendering: pixelated;
}
.cloud-belt {
  position: absolute;
  inset: 0;
}
.cloud {
  position: absolute;
  top: 57%;
  left: 2%;
  width: clamp(210px, 39vw, 600px);
  height: clamp(44px, 8vw, 98px);
  opacity: .48;
  background:
    radial-gradient(ellipse at 50% 60%, #e5cbdca6 0%, #cfb5ce69 34%, transparent 68%) 7% 8% / 38% 89% no-repeat,
    radial-gradient(ellipse at 50% 58%, #efd5e2c7 0%, #d4b7cc7a 37%, transparent 67%) 45% 0 / 48% 100% no-repeat,
    radial-gradient(ellipse at 56% 52%, #d4b7ccab 0%, #b9a5c55c 34%, transparent 69%) 100% 66% / 52% 64% no-repeat,
    radial-gradient(ellipse at 50% 52%, #c7b1cd80 0%, #b5a4c461 38%, transparent 68%) 0 82% / 100% 49% no-repeat;
  filter: blur(4px);
  animation: cloud-drift 54s -14s ease-in-out infinite alternate;
}
.cloud:nth-child(2) {
  top: 68%;
  left: 59%;
  width: clamp(240px, 45vw, 700px);
  opacity: .48;
  animation-duration: 68s;
  animation-delay: -38s;
}
.cloud:nth-child(3) {
  top: 79%;
  left: 21%;
  width: clamp(260px, 53vw, 800px);
  opacity: .34;
  animation-duration: 85s;
  animation-delay: -48s;
}
.still .cloud { animation-play-state: paused; }
@keyframes cloud-drift {
  from { transform: translateX(-24vw); }
  to { transform: translateX(22vw); }
}
@media (prefers-reduced-motion: reduce) {
  .cloud { animation-play-state: paused; }
}
</style>
