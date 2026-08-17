<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/composables/useToast'
import ToastContainer from '@/components/ui/ToastContainer.vue'

const auth = useAuthStore()
const toast = useToast()

onMounted(async () => {
  await auth.init()
  if (auth.error) {
    toast.error(auth.error)
  }
})
</script>

<template>
  <RouterView />
  <ToastContainer />
</template>
