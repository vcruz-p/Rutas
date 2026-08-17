<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/authStore'
import { fetchLatestGpsPositions, subscribeToGpsPositions, fetchGpsLog } from '@/services/gpsService'
import VehicleMap from '@/components/maps/VehicleMap.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { timeAgo } from '@/services/consumoService'
import { Navigation, ParkingCircle, Car, Route, Activity } from 'lucide-vue-next'
import type { GpsPositionWithVehicle, Vehiculo, Ruta } from '@/types'

const auth = useAuthStore()
const loading = ref(true)
const positions = ref<GpsPositionWithVehicle[]>([])
const vehiculos = ref<Vehiculo[]>([])
const rutas = ref<Ruta[]>([])
const showRoutes = ref(true)
const gpsLog = ref<GpsPositionWithVehicle[]>([])
let unsubscribe: (() => void) | null = null

const enMovimiento = computed(() => positions.value.filter(p => p.velocidad > 0).length)
const detenidos = computed(() => positions.value.filter(p => p.velocidad <= 0).length)
const rutasActivas = computed(() => rutas.value.filter(r => r.estado === 'pendiente' || r.estado === 'en_progreso'))

async function loadData() {
  loading.value = true
  let query = supabase.from('vehiculos').select('id, matricula, marca, modelo, cliente_id, estado')
  if (auth.clienteId) {
    query = query.eq('cliente_id', auth.clienteId)
  }
  const { data: vehData } = await query
  vehiculos.value = vehData as Vehiculo[]

  positions.value = await fetchLatestGpsPositions()

  let rutaQuery = supabase
    .from('rutas')
    .select(`
      *,
      vehiculo:vehiculo_id ( id, matricula, marca, modelo ),
      cliente:cliente_id ( id, nombre, empresa )
    `)
    .order('created_at', { ascending: false })
  if (auth.clienteId) {
    rutaQuery = rutaQuery.eq('cliente_id', auth.clienteId)
  }
  const { data: rutaData } = await rutaQuery
  rutas.value = (rutaData as unknown as Ruta[]) || []

  loading.value = false

  gpsLog.value = await fetchGpsLog(30)

  unsubscribe = subscribeToGpsPositions(async () => {
    positions.value = await fetchLatestGpsPositions()
    gpsLog.value = await fetchGpsLog(30)
  })
}

const vehiculoMap = computed(() => new Map(vehiculos.value.map(v => [v.id, v])))

onMounted(loadData)
onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-2xl font-bold">Monitor GPS en tiempo real</h1>
      <p class="text-muted-foreground">Seguimiento de vehículos activos</p>
    </div>

    <div class="grid grid-cols-3 gap-4">
      <div class="card p-4 flex items-center gap-3">
        <Car class="h-5 w-5 text-primary" />
        <div>
          <p class="text-xs text-muted-foreground">Total</p>
          <p class="text-lg font-bold">{{ positions.length }}</p>
        </div>
      </div>
      <div class="card p-4 flex items-center gap-3">
        <Navigation class="h-5 w-5 text-success" />
        <div>
          <p class="text-xs text-muted-foreground">En movimiento</p>
          <p class="text-lg font-bold">{{ enMovimiento }}</p>
        </div>
      </div>
      <div class="card p-4 flex items-center gap-3">
        <ParkingCircle class="h-5 w-5 text-warning" />
        <div>
          <p class="text-xs text-muted-foreground">Detenidos</p>
          <p class="text-lg font-bold">{{ detenidos }}</p>
        </div>
      </div>
      <div class="card p-4 flex items-center gap-3">
        <Route class="h-5 w-5 text-primary" />
        <div>
          <p class="text-xs text-muted-foreground">Rutas activas</p>
          <p class="text-lg font-bold">{{ rutasActivas.length }}</p>
        </div>
      </div>
    </div>

    <LoadingSpinner v-if="loading" text="Cargando posiciones GPS..." />

    <template v-else>
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="lg:col-span-2 card overflow-hidden" style="height: 500px;">
          <VehicleMap :positions="positions" :rutas="rutas" :show-routes="showRoutes" />
        </div>

        <div class="card p-4 overflow-y-auto" style="max-height: 500px;">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-semibold">Vehículos en seguimiento</h3>
            <label class="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input type="checkbox" v-model="showRoutes" class="accent-primary" />
              <Route class="h-3.5 w-3.5" />
              Ver rutas
            </label>
          </div>
          <div v-if="showRoutes && rutasActivas.length > 0" class="mb-3 pb-3 border-b border-border">
            <p class="text-xs font-medium text-muted-foreground mb-2">Rutas activas ({{ rutasActivas.length }})</p>
            <div class="space-y-1.5">
              <div
                v-for="ruta in rutasActivas"
                :key="ruta.id"
                class="rounded-md border p-2 bg-muted/20"
              >
                <div class="flex items-center justify-between">
                  <span class="font-medium text-xs">{{ ruta.nombre }}</span>
                  <span
                    class="badge text-[10px]"
                    :class="ruta.estado === 'en_progreso' ? 'bg-primary/10 text-primary' : 'bg-warning/10 text-warning'"
                  >
                    {{ ruta.estado === 'en_progreso' ? 'En progreso' : 'Pendiente' }}
                  </span>
                </div>
                <p class="text-[10px] text-muted-foreground mt-0.5">
                  {{ ruta.vehiculo?.matricula || 'N/A' }} · {{ ruta.distancia_km }} km
                </p>
              </div>
            </div>
          </div>
          <EmptyState v-if="positions.length === 0" title="Sin vehículos" message="No hay posiciones GPS registradas." />
          <div v-else class="space-y-2">
            <div
              v-for="pos in positions"
              :key="pos.id"
              class="rounded-md border p-3 hover:bg-muted/30 transition-colors"
            >
              <div class="flex items-center justify-between mb-1">
                <span class="font-medium text-sm">
                  {{ vehiculoMap.get(pos.vehiculo_id)?.matricula || pos.vehiculo?.matricula || 'N/A' }}
                </span>
                <span
                  class="badge"
                  :class="pos.velocidad > 0 ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'"
                >
                  {{ pos.velocidad > 0 ? 'En movimiento' : 'Detenido' }}
                </span>
              </div>
              <div class="text-xs text-muted-foreground space-y-0.5">
                <p>Velocidad: {{ pos.velocidad }} km/h</p>
                <p>Actualizado: {{ timeAgo(pos.timestamp) }}</p>
                <p>Posición: {{ pos.latitud.toFixed(4) }}, {{ pos.longitud.toFixed(4) }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card p-4">
        <div class="flex items-center gap-2 mb-3">
          <Activity class="h-4 w-4 text-primary" />
          <h3 class="font-semibold text-sm">Log de coordenadas recibidas</h3>
          <span class="badge bg-primary/10 text-primary text-[10px] ml-auto">{{ gpsLog.length }}</span>
        </div>
        <div v-if="gpsLog.length === 0" class="text-xs text-muted-foreground text-center py-4">
          No se han recibido coordenadas todavía.
        </div>
        <div v-else class="space-y-1.5 max-h-64 overflow-y-auto">
          <div
            v-for="entry in gpsLog"
            :key="entry.id"
            class="flex items-center gap-3 rounded-md border p-2 bg-muted/20 text-xs"
          >
            <span
              class="inline-block w-2 h-2 rounded-full shrink-0"
              :class="entry.velocidad > 0 ? 'bg-success' : 'bg-warning'"
            />
            <div class="flex-1 min-w-0">
              <span class="font-medium">{{ entry.vehiculo?.matricula || 'N/A' }}</span>
              <span class="text-muted-foreground ml-2">
                {{ entry.latitud.toFixed(5) }}, {{ entry.longitud.toFixed(5) }}
              </span>
            </div>
            <span class="text-muted-foreground shrink-0">{{ entry.velocidad }} km/h</span>
            <span class="text-muted-foreground shrink-0 text-[10px]">{{ timeAgo(entry.timestamp) }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
