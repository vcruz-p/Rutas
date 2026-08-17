<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'

defineProps<{
  text?: string
  fullscreen?: boolean
}>()
</script>

<template>
  <div
    class="flex flex-col items-center justify-center gap-3"
    :class="fullscreen ? 'min-h-screen' : 'py-12'"
  >
    <Loader2 class="h-8 w-8 text-primary animate-spin" />
    <p v-if="text" class="text-sm text-muted-foreground">{{ text }}</p>
  </div>
</template>
