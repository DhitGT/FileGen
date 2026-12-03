<script setup lang="ts">
const props = withDefaults(defineProps<{
  label: string
  min?: number
  max: number
  limit?: number
  inputStep?: number | 'any'
  sliderStep?: number
  disabled?: boolean
}>(), { min: 0, inputStep: 'any', sliderStep: 1 })
const model = defineModel<number>({ required: true })
const sliderValue = computed(() => Math.max(props.min, Math.min(props.max, Number(model.value) || 0)))
const fill = computed(() => 100 * (sliderValue.value - props.min) / (props.max - props.min))

function slide(event: Event) {
  model.value = (event.target as HTMLInputElement).valueAsNumber
}
</script>

<template>
  <div class="slider-card">
    <div class="slider-top">
      <UFormField :label="label" class="slider-field">
        <UInput v-model.number="model" type="number" :min="min" :max="limit" :step="inputStep" :disabled="disabled" class="slider-number" />
      </UFormField>
      <slot />
    </div>
    <input class="slider-track" type="range" :aria-label="'Geser ' + label.toLowerCase()" :disabled="disabled"
      :min="min" :max="max" :step="sliderStep" :value="sliderValue" :style="{ '--slider-fill': fill + '%' }" @input="slide"
    >
    <div class="slider-endpoints" aria-hidden="true"><span>{{ min }}</span><span>{{ max }}</span></div>
  </div>
</template>
