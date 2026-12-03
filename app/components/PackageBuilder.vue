<script setup lang="ts">
import { automaticName, catalog, type Category } from '../lib/generation'
import { formatKey, maxPackageFiles, packageCategories, packageRequest, packageRow, planPackage, templateFormats, type CanUseFormat, type PackageDraft, type PackageRequest, type PackageRow } from '../lib/package'

const props = defineProps<{ disabled: boolean, unavailable: string | null, checking: string | null, supported: CanUseFormat }>()
const draft = defineModel<PackageDraft>({ required: true })
const emit = defineEmits<{ generate: [request: PackageRequest] }>()
const id = useId()
const openRowId = ref(draft.value.rows[0]?.id)
const rowButtonId = (row: PackageRow) => `${id}-item-${row.id}`
const rowContentId = (row: PackageRow) => `${rowButtonId(row)}-content`

const categories = packageCategories.map(value => ({ label: catalog[value].label, value }))
const presets = [
  { label: 'Semua kategori', value: 'all', icon: 'i-lucide-folders' },
  { label: 'Satu kategori', value: 'category', icon: 'i-lucide-folder' },
  { label: 'Campuran kustom', value: 'custom', icon: 'i-lucide-folder-plus' },
] as const
const selectedCategory = ref<Category>(draft.value.preset === 'custom' || draft.value.preset === 'all' ? 'image' : draft.value.preset)
const preset = computed({
  get: () => draft.value.preset === 'all' || draft.value.preset === 'custom' ? draft.value.preset : 'category',
  set: (value: typeof presets[number]['value']) => {
    draft.value.preset = value === 'category' ? selectedCategory.value : value
  },
})
function selectTemplateCategory(category: Category) {
  selectedCategory.value = category
  draft.value.preset = category
}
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
const folders = computed(() => {
  const selected = draft.value.mode === 'choose' ? formats.value.filter(format => formatKey(format) === draft.value.choice) : formats.value
  return packageCategories.flatMap(category => {
    const available = selected.filter(format => format.category === category).map(format => format.format)
      .sort((first, second) => first.localeCompare(second, 'id'))
    return available.length ? [{ category, formats: available }] : []
  })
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
  const row = packageRow(id)
  draft.value.rows.push(row)
  openRow(row)
}
function removeRow(index: number) {
  draft.value.rows.splice(index, 1)
  openRow(draft.value.rows[Math.min(index, draft.value.rows.length - 1)]!)
}
function openRow(row: PackageRow) {
  openRowId.value = row.id
  void nextTick(() => document.getElementById(rowButtonId(row))?.focus())
}
function submit() {
  if (props.disabled || props.checking || error.value) return
  emit('generate', packageRequest(plan.value.groups, automaticName('paket')))
}
</script>

<template>
  <form class="config" @submit.prevent="submit">
    <fieldset :disabled="disabled" class="package-config">
      <fieldset class="choice-field">
        <legend>Template paket</legend>
        <div class="package-preset-grid">
          <label v-for="item in presets" :key="item.value" class="choice-card package-preset-card">
            <input v-model="preset" type="radio" :name="`${id}-preset`" :value="item.value">
            <UIcon :name="item.icon" aria-hidden="true" />
            <span class="choice-label">{{ item.label }}</span>
          </label>
        </div>
      </fieldset>

      <template v-if="draft.preset === 'custom'">
        <section v-for="(row, index) in draft.rows" :key="row.id" class="package-disclosure" :aria-label="`Item ${index + 1}`">
          <button :id="rowButtonId(row)" type="button" class="package-card-heading" :aria-expanded="openRowId === row.id"
            :aria-controls="rowContentId(row)" @click="openRowId = openRowId === row.id ? undefined : row.id">
            <span class="package-card-icon"><UIcon :name="`i-lucide-${catalog[row.category].icon}`" aria-hidden="true" /></span>
            <span class="package-card-copy">
              <strong>Item {{ index + 1 }} · {{ catalog[row.category].label }}</strong>
              <span>{{ row.format === 'Kustom' && row.extension.trim() ? row.extension.trim() : row.format }} · {{ row.count || 0 }} file</span>
            </span>
            <UIcon name="i-lucide-chevron-down" class="package-card-chevron" aria-hidden="true" />
          </button>
          <div :id="rowContentId(row)" :hidden="openRowId !== row.id">
            <div v-if="openRowId === row.id" class="package-card-content">
              <div class="package-fields">
                <UFormField label="Kategori" :name="`package-category-${row.id}`">
                  <USelect :model-value="row.category" :items="categories" class="control" @update:model-value="changeCategory(row, $event)" />
                </UFormField>
                <UFormField label="Format" :name="`package-format-${row.id}`">
                  <USelect v-model="row.format" :items="rowFormats(row.category)" class="control" />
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
                  :aria-label="`Hapus item ${index + 1}`" :disabled="disabled" @click="removeRow(index)">Hapus item</UButton>
              </div>
            </div>
          </div>
        </section>
        <UButton type="button" variant="outline" color="neutral" icon="i-lucide-plus"
          :disabled="disabled || draft.rows.length >= maxPackageFiles" @click="addRow">Tambah item</UButton>
      </template>
      <template v-else>
        <UFormField v-if="preset === 'category'" label="Kategori" name="package-template-category">
          <USelect :model-value="selectedCategory" :items="categories" class="control" @update:model-value="selectTemplateCategory" />
        </UFormField>
        <div class="package-folder-grid" aria-label="Folder dalam paket" role="group">
          <PackageFolderCard v-for="folder in folders" :key="folder.category" :title="catalog[folder.category].label"
            :description="`${folder.formats.length} format${draft.mode === 'random' ? ' tersedia' : ''}`">
            <div class="package-card-content">
              <ul class="package-format-list" :aria-label="`Format ${catalog[folder.category].label}`">
                <li v-for="format in folder.formats" :key="format">{{ format }}</li>
              </ul>
              <PackageSizeFields v-if="!draft.randomSize" v-model="draft.sizes[folder.category]" :category="folder.category"
                :prefix="`package-template-${folder.category}`" :disabled="disabled" />
            </div>
          </PackageFolderCard>
        </div>
        <details class="package-disclosure package-settings">
          <summary class="package-card-heading">
            <UIcon name="i-lucide-sliders-horizontal" aria-hidden="true" />
            <span class="package-card-copy"><strong>Pengaturan paket</strong><span>{{ modes.find(mode => mode.value === draft.mode)?.label }}</span></span>
            <UIcon name="i-lucide-chevron-down" class="package-card-chevron" aria-hidden="true" />
          </summary>
          <div class="package-card-content">
            <UFormField label="Pilihan format" name="package-template-mode">
              <USelect v-model="draft.mode" :items="modes" class="control" />
            </UFormField>
            <UFormField v-if="draft.mode === 'choose'" label="Format" name="package-template-format">
              <USelect v-model="draft.choice" :items="choices" :disabled="!choices.length" class="control" />
            </UFormField>
            <UFormField :label="draft.mode === 'all' ? 'Jumlah per format' : 'Jumlah file'" name="package-template-count">
              <UInput v-model.number="draft.count" type="number" min="1" :max="maxPackageFiles" class="control" />
            </UFormField>
            <USwitch v-model="draft.randomSize" label="Acak ukuran" :disabled="disabled" />
          </div>
        </details>
      </template>
    </fieldset>
    <div class="form-actions package-form-actions">
      <p v-if="checking && !unavailable" class="size-note" role="status">{{ checking }}</p>
      <p v-else-if="error" class="form-error" role="status"><UIcon name="i-lucide-circle-alert" /> {{ error }}</p>
      <p v-else class="size-note">{{ plan.count }} file dalam ZIP · Maks. 64 MiB</p>
      <UButton type="submit" icon="i-lucide-package" :disabled="disabled || Boolean(checking || error)" class="generate-button">Buat ZIP</UButton>
    </div>
  </form>
</template>
