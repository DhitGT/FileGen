<script setup lang="ts" generic="T extends string | number">
const props = defineProps<{
  label: string
  items: readonly (T | { label: string, value: T, disabled?: boolean })[]
  disabled?: boolean
}>()
const value = defineModel<T>({ required: true })
const name = useId()
const choices = computed(() => props.items.map(item => typeof item === 'object'
  ? item : { label: String(item), value: item, disabled: false }))
</script>

<template>
  <fieldset :disabled="disabled" class="choice-field">
    <legend>{{ label }}</legend>
    <div class="choice-grid">
      <label v-for="item in choices" :key="item.value" class="choice-card">
        <input v-model="value" type="radio" :name="name" :value="item.value" :disabled="item.disabled">
        <span class="choice-label">{{ item.label }}</span>
      </label>
    </div>
  </fieldset>
</template>
