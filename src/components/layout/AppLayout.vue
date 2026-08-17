<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useTheme } from '@/composables/useTheme'
import {
  LayoutDashboard,
  Users,
  Car,
  Route,
  MapPin,
  History,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  Truck,
} from 'lucide-vue-next'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const { isDark, toggle } = useTheme()

const sidebarOpen = ref(false)

const navItems = computed(() => {
  const items = [
    { name: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { name: 'vehiculos', label: 'Vehículos', icon: Car },
    { name: 'rutas', label: 'Rutas', icon: Route },
    { name: 'monitor', label: 'Monitor GPS', icon: MapPin },
    { name: 'historial', label: 'Historial', icon: History },
  ]
  if (auth.isAdmin) {
    items.splice(1, 0, { name: 'clientes', label: 'Clientes', icon: Users })
  }
  return items
})

async function handleSignOut() {
  await auth.signOut()
  router.push('/login')
}
</script>

<template>
  <div class="flex h-screen overflow-hidden bg-background">
    <!-- Sidebar -->
    <aside
      class="fixed inset-y-0 left-0 z-50 w-64 transform border-r bg-card transition-transform duration-200 md:relative md:translate-x-0"
      :class="sidebarOpen ? 'translate-x-0' : '-translate-x-full'"
    >
      <div class="flex h-16 items-center gap-2 border-b px-6">
        <div class="rounded-lg bg-primary p-1.5">
          <Truck class="h-6 w-6 text-primary-foreground" />
        </div>
        <div>
          <h1 class="font-bold text-sm">FleetGPS</h1>
          <p class="text-xs text-muted-foreground">Monitoreo vehicular</p>
        </div>
        <button @click="sidebarOpen = false" class="ml-auto md:hidden btn-ghost btn-icon">
          <X class="h-5 w-5" />
        </button>
      </div>

      <nav class="flex flex-col gap-1 p-4">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
          :class="route.name === item.name
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-accent/10 hover:text-foreground'"
          @click="sidebarOpen = false"
        >
          <component :is="item.icon" class="h-4 w-4" />
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="absolute bottom-0 left-0 right-0 border-t p-4">
        <div class="flex items-center gap-3 mb-3">
          <div class="rounded-full bg-primary/10 p-2">
            <span class="text-sm font-semibold text-primary">
              {{ auth.user?.nombre?.charAt(0).toUpperCase() || 'U' }}
            </span>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium truncate">{{ auth.user?.nombre }}</p>
            <p class="text-xs text-muted-foreground capitalize">{{ auth.user?.role }}</p>
          </div>
        </div>
        <button @click="handleSignOut" class="btn-outline w-full btn-sm">
          <LogOut class="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </aside>

    <!-- Overlay -->
    <div
      v-if="sidebarOpen"
      class="fixed inset-0 z-40 bg-black/50 md:hidden"
      @click="sidebarOpen = false"
    />

    <!-- Main content -->
    <div class="flex-1 flex flex-col overflow-hidden">
      <header class="flex h-16 items-center gap-4 border-b bg-card px-4 md:px-6">
        <button @click="sidebarOpen = true" class="md:hidden btn-ghost btn-icon">
          <Menu class="h-5 w-5" />
        </button>
        <h2 class="text-lg font-semibold flex-1">{{ route.meta.title as string || 'Dashboard' }}</h2>
        <button @click="toggle" class="btn-ghost btn-icon">
          <Sun v-if="isDark" class="h-5 w-5" />
          <Moon v-else class="h-5 w-5" />
        </button>
      </header>

      <main class="flex-1 overflow-y-auto p-4 md:p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>
