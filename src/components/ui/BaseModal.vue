<script setup lang="ts">
import { X } from 'lucide-vue-next'

defineProps<{
  open: boolean
  title: string
  description?: string
  maxWidth?: string
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="fixed inset-0 z-[9998] flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/50 backdrop-blur-sm" @click="emit('close')" />
        <div
          class="relative w-full bg-card rounded-lg border shadow-xl max-h-[90vh] overflow-y-auto"
          :style="{ maxWidth: maxWidth || '500px' }"
        >
          <div class="flex items-center justify-between p-6 border-b">
            <div>
              <h2 class="text-lg font-semibold">{{ title }}</h2>
              <p v-if="description" class="text-sm text-muted-foreground mt-1">{{ description }}</p>
            </div>
            <button @click="emit('close')" class="btn-ghost btn-icon">
              <X class="h-5 w-5" />
            </button>
          </div>
          <div class="p-6">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
