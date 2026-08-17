<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/composables/useToast'
import { Truck, User, Lock, Loader2, Eye, EyeOff } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()
const toast = useToast()

const form = reactive({
  username: '',
  password: '',
})

const showPassword = ref(false)
const loading = ref(false)
const errors = ref<{ username?: string; password?: string }>({})

function validate() {
  errors.value = {}
  if (!form.username) {
    errors.value.username = 'El usuario es obligatorio'
  } else if (form.username.length < 3) {
    errors.value.username = 'Mínimo 3 caracteres'
  }
  if (!form.password) {
    errors.value.password = 'La contraseña es obligatoria'
  } else if (form.password.length < 6) {
    errors.value.password = 'Mínimo 6 caracteres'
  }
  return Object.keys(errors.value).length === 0
}

async function handleSubmit() {
  if (!validate()) return
  loading.value = true
  try {
    await auth.signIn(form.username, form.password)
    toast.success('Bienvenido al sistema')
    router.push('/')
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error al iniciar sesión'
    if (msg.includes('Invalid login credentials')) {
      toast.error('Usuario o contraseña incorrectos')
    } else {
      toast.error(msg)
    }
  } finally {
    loading.value = false
  }
}

function fillAdmin() {
  form.username = 'admin'
  form.password = 'Admin123!'
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background to-muted">
    <div class="w-full max-w-md">
      <div class="text-center mb-8">
        <div class="inline-flex rounded-xl bg-primary p-3 mb-4">
          <Truck class="h-8 w-8 text-primary-foreground" />
        </div>
        <h1 class="text-2xl font-bold">FleetGPS</h1>
        <p class="text-muted-foreground mt-1">Sistema de monitoreo vehicular GPS</p>
      </div>

      <div class="card p-6 md:p-8">
        <h2 class="text-xl font-semibold mb-1">Iniciar sesión</h2>
        <p class="text-sm text-muted-foreground mb-6">Ingresa tus credenciales para continuar</p>

        <form @submit.prevent="handleSubmit" class="space-y-4">
          <div>
            <label class="label mb-1.5 block">Usuario</label>
            <div class="relative">
              <User class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                v-model="form.username"
                type="text"
                autocomplete="username"
                class="input pl-9"
                placeholder="admin"
                :class="errors.username ? 'border-destructive' : ''"
              />
            </div>
            <p v-if="errors.username" class="text-xs text-destructive mt-1">{{ errors.username }}</p>
          </div>

          <div>
            <label class="label mb-1.5 block">Contraseña</label>
            <div class="relative">
              <Lock class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                class="input pl-9 pr-9"
                placeholder="••••••••"
                :class="errors.password ? 'border-destructive' : ''"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <Eye v-if="!showPassword" class="h-4 w-4" />
                <EyeOff v-else class="h-4 w-4" />
              </button>
            </div>
            <p v-if="errors.password" class="text-xs text-destructive mt-1">{{ errors.password }}</p>
          </div>

          <button type="submit" class="btn-primary w-full" :disabled="loading">
            <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
            {{ loading ? 'Ingresando...' : 'Iniciar sesión' }}
          </button>
        </form>

        <div class="mt-6 pt-6 border-t">
          <p class="text-xs text-muted-foreground text-center mb-2">Cuenta de demostración:</p>
          <button
            @click="fillAdmin"
            class="btn-outline w-full btn-sm text-xs"
          >
            Administrador — admin / Admin123!
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
