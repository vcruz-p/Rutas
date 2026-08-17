<script setup lang="ts">
import { Inbox } from 'lucide-vue-next'

defineProps<{
  title?: string
  message?: string
}>()
</script>

<template>
  <div class="flex flex-col items-center justify-center py-16 text-center">
    <div class="rounded-full bg-muted p-4 mb-4">
      <Inbox class="h-8 w-8 text-muted-foreground" />
    </div>
    <h3 class="font-semibold">{{ title || 'Sin resultados' }}</h3>
    <p class="text-sm text-muted-foreground mt-1">{{ message || 'No hay datos para mostrar.' }}</p>
  </div>
</template>
