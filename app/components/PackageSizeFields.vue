<script setup lang="ts">
import type { Category } from '../lib/generation'
import type { PackageSize } from '../lib/package'

const props = defineProps<{ category: Category, prefix: string, disabled: boolean }>()
const size = defineModel<PackageSize>({ required: true })
const label = (field: string) => `${props.prefix}-${field}`
</script>

<template>
  <div class="package-fields">
    <template v-if="category === 'binary'">
      <ValueSlider v-model="size.amount" label="Ukuran per file" :max="256" :disabled="disabled" class="package-wide">
        <USelect v-model="size.unit" :items="['B', 'KB', 'MB', 'KiB', 'MiB']" :disabled="disabled" aria-label="Satuan" />
      </ValueSlider>
    </template>
    <ValueSlider v-if="category === 'audio' || category === 'video'" v-model="size.duration" label="Durasi (detik)"
      :min="category === 'video' ? .1 : 0" :max="30" :limit="category === 'video' ? 30 : undefined"
      :slider-step=".1" :disabled="disabled" class="package-wide" />
    <template v-if="category === 'image' || category === 'video'">
      <UFormField label="Lebar (px)" :name="label('width')">
        <UInput v-model.number="size.width" type="number" :min="category === 'video' ? 16 : 1" class="control" />
      </UFormField>
      <UFormField label="Tinggi (px)" :name="label('height')">
        <UInput v-model.number="size.height" type="number" :min="category === 'video' ? 16 : 1" class="control" />
      </UFormField>
    </template>
    <UFormField v-if="category === 'document'" label="Jumlah karakter" :name="label('characters')" class="package-wide">
      <UInput v-model.number="size.characters" type="number" min="0" class="control" />
    </UFormField>
    <UFormField v-if="category === 'dataset'" label="Baris data" :name="label('rows')" class="package-wide">
      <UInput v-model.number="size.rows" type="number" min="0" class="control" />
    </UFormField>
  </div>
</template>
