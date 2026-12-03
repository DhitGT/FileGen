<script setup lang="ts">
defineProps<{ title: string, description: string }>()
</script>

<template>
  <details class="package-disclosure package-folder-card">
    <summary class="package-card-heading">
      <span class="package-card-icon"><UIcon name="i-lucide-folder" aria-hidden="true" /></span>
      <span class="package-card-copy"><strong>{{ title }}</strong><span>{{ description }}</span></span>
      <UIcon name="i-lucide-chevron-down" class="package-card-chevron" aria-hidden="true" />
    </summary>
    <slot />
  </details>
</template>
