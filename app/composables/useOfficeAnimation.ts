import { Office } from '../lib/office'
import { createOfficeRenderer } from '../lib/office-art'
import type { JobEvent } from '../lib/generation'

export function useOfficeAnimation(
  canvas: Ref<HTMLCanvasElement | undefined>,
  paused: Ref<boolean>,
  subscribe: (listener: (event: JobEvent) => void) => () => void,
  category: () => string,
  particles: () => boolean,
  onRender: (office: Office) => void,
) {
  const reduced = ref(false)
  const unavailable = ref(false)
  const office = new Office('filegen-office-14')
  let raf = 0
  let previous = 0
  let render: ReturnType<typeof createOfficeRenderer> | undefined
  let media: MediaQueryList | undefined
  const unsubscribe = subscribe(event => office.onJob(event, category()))

  function frame(now: number) {
    const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0
    previous = now
    office.tick(dt)
    render?.(office, particles())
    onRender(office)
    raf = requestAnimationFrame(frame)
  }
  function configure() {
    cancelAnimationFrame(raf)
    previous = 0
    reduced.value = media?.matches ?? false
    if (render && !paused.value && !reduced.value && !document.hidden) raf = requestAnimationFrame(frame)
  }
  watch(paused, configure)
  watch(particles, value => render?.(office, value))
  onMounted(() => {
    if (!canvas.value?.getContext('2d')) { unavailable.value = true; return }
    try {
      render = createOfficeRenderer(canvas.value)
      render(office, particles())
      onRender(office)
    } catch {
      unavailable.value = true
      return
    }
    media = matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change', configure)
    document.addEventListener('visibilitychange', configure)
    configure()
  })
  onBeforeUnmount(() => {
    unsubscribe()
    cancelAnimationFrame(raf)
    media?.removeEventListener('change', configure)
    document.removeEventListener('visibilitychange', configure)
    render = undefined
  })
  return { reduced, unavailable }
}
