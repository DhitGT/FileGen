<script setup lang="ts">
import { automaticName, catalog, type Category } from '../lib/generation'
import { formatKey, maxPackageFiles, packageCategories, packageRequest, packageRow, planPackage, templateFormats, type CanUseFormat, type PackageDraft, type PackageRequest, type PackageRow } from '../lib/package'

const props = defineProps<{ disabled: boolean, unavailable: string | null, supported: CanUseFormat }>()
const draft = defineModel<PackageDraft>({ required: true })
const emit = defineEmits<{ generate: [request: PackageRequest] }>()

const categories = packageCategories.map(value => ({ label: catalog[value].label, value }))
const presets = [
  { label: 'Campuran kustom', value: 'custom' },
  { label: 'Semua kategori', value: 'all' },
  ...categories.map(item => ({ ...item, label: `Khusus ${item.label.toLowerCase()}` })),
]
const modes = [
  { label: 'Pilih satu format', value: 'choose' },
  { label: 'Format acak', value: 'random' },
  { label: 'Semua format tersedia', value: 'all' },
]
const formats = computed(() => templateFormats(draft.value.preset, props.supported))
const choices = computed(() => formats.value.map(format => ({
  label: draft.value.preset === 'all' ? `${catalog[format.category].label} · ${format.format}` : format.format,
  value: formatKey(format),
})))
watch(choices, options => {
  if (options.length && !options.some(item => item.value === draft.value.choice)) draft.value.choice = options[0]!.value
}, { immediate: true })
const sizeCategories = computed(() => {
  const selected = draft.value.mode === 'choose' ? formats.value.filter(format => formatKey(format) === draft.value.choice) : formats.value
  return [...new Set(selected.map(format => format.category))]
})
const plan = computed(() => planPackage(draft.value, props.supported))
const error = computed(() => props.unavailable || plan.value.error)
const rowFormats = (category: Category) => catalog[category].formats.map(format => ({
  label: format, value: format, disabled: !props.supported(category, format),
}))

function changeCategory(row: PackageRow, category: Category) {
  row.category = category
  row.format = catalog[category].formats.find(format => props.supported(category, format)) ?? catalog[category].formats[0]!
}
function addRow() {
  const id = Math.max(...draft.value.rows.map(row => row.id), -1) + 1
  draft.value.rows.push(packageRow(id))
}
function submit() {
  if (props.disabled || error.value) return
  emit('generate', packageRequest(plan.value.groups, automaticName('paket')))
}
</script>

<template>
  <form class="config" @submit.prevent="submit">
    <fieldset :disabled="disabled" class="package-config">
      <UFormField label="Template paket" name="package-preset">
        <USelect v-model="draft.preset" :items="presets" :disabled="disabled" class="control" />
      </UFormField>

      <template v-if="draft.preset === 'custom'">
        <section v-for="(row, index) in draft.rows" :key="row.id" class="phone-card package-card" :aria-label="`Item ${index + 1}`">
          <div class="package-fields">
            <UFormField label="Kategori" :name="`package-category-${row.id}`">
              <USelect :model-value="row.category" :items="categories" :disabled="disabled" class="control" @update:model-value="changeCategory(row, $event)" />
            </UFormField>
            <UFormField label="Format" :name="`package-format-${row.id}`">
              <USelect v-model="row.format" :items="rowFormats(row.category)" :disabled="disabled" class="control" />
            </UFormField>
          </div>
          <UFormField v-if="row.format === 'Kustom'" label="Ekstensi" :name="`package-extension-${row.id}`">
            <UInput v-model="row.extension" maxlength="33" class="control" />
          </UFormField>
          <PackageSizeFields v-model="row.size" :category="row.category" :prefix="`package-row-${row.id}`" :disabled="disabled" />
          <div class="package-fields package-row-actions">
            <UFormField label="Jumlah file" :name="`package-count-${row.id}`">
              <UInput v-model.number="row.count" type="number" min="1" :max="maxPackageFiles" class="control" />
            </UFormField>
            <UButton v-if="draft.rows.length > 1" type="button" color="neutral" variant="ghost" icon="i-lucide-trash-2"
              :aria-label="`Hapus item ${index + 1}`" :disabled="disabled" @click="draft.rows.splice(index, 1)" />
          </div>
        </section>
        <UButton type="button" variant="outline" color="neutral" icon="i-lucide-plus"
          :disabled="disabled || draft.rows.length >= maxPackageFiles" @click="addRow">Tambah item</UButton>
      </template>
      <template v-else>
        <UFormField label="Pilihan format" name="package-mode">
          <USelect v-model="draft.mode" :items="modes" :disabled="disabled" class="control" />
        </UFormField>
        <UFormField v-if="draft.mode === 'choose'" label="Format" name="package-template-format">
          <USelect v-model="draft.choice" :items="choices" :disabled="disabled || !choices.length" class="control" />
        </UFormField>
        <UFormField :label="draft.mode === 'all' ? 'Jumlah per format' : 'Jumlah file'" name="package-template-count">
          <UInput v-model.number="draft.count" type="number" min="1" :max="maxPackageFiles" class="control" />
        </UFormField>
        <USwitch v-model="draft.randomSize" label="Acak ukuran" :disabled="disabled" />
        <section v-for="category in draft.randomSize ? [] : sizeCategories" :key="category" class="phone-card package-card">
          <strong v-if="sizeCategories.length > 1">{{ catalog[category].label }}</strong>
          <PackageSizeFields v-model="draft.sizes[category]" :category="category" :prefix="`package-template-${category}`" :disabled="disabled" />
        </section>
      </template>
    </fieldset>
    <p v-if="error" class="form-error" role="status"><UIcon name="i-lucide-circle-alert" /> {{ error }}</p>
    <p v-else class="size-note">{{ plan.count }} file dalam ZIP · Maks. 64 MiB</p>
    <UButton type="submit" icon="i-lucide-package" :disabled="disabled || Boolean(error)" class="generate-button">Buat ZIP</UButton>
  </form>
</template>
