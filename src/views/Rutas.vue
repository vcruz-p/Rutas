<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/composables/useToast'
import { useRouteStore } from '@/stores/routeStore'
import { formatNumber, formatDate } from '@/services/consumoService'
import BaseModal from '@/components/ui/BaseModal.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import RouteMapPicker from '@/components/maps/RouteMapPicker.vue'
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Route,
  Play,
  CheckCircle,
  XCircle,
} from 'lucide-vue-next'
import type { Cliente, Vehiculo, Ruta, RutaEstado, LatLng } from '@/types'

const auth = useAuthStore()
const toast = useToast()
const routeStore = useRouteStore()
const loading = ref(true)
const clientes = ref<Cliente[]>([])
const vehiculos = ref<Vehiculo[]>([])
const search = ref('')
const filterEstado = ref<string>('')
const modalOpen = ref(false)
const editing = ref<Ruta | null>(null)
const saving = ref(false)
const errors = ref<Record<string, string>>({})

const form = reactive({
  cliente_id: '',
  vehiculo_id: '',
  nombre: '',
  origen: '',
  destino: '',
  distancia_km: 0,
  tiempo_estimado: '',
  estado: 'pendiente' as RutaEstado,
  fecha_programada: '',
  fecha_inicio: null as string | null,
  fecha_fin: null as string | null,
  coordenadas: null as number[][] | null,
  origen_coords: null as LatLng | null,
  destino_coords: null as LatLng | null,
})
const routeMapRef = ref<InstanceType<typeof RouteMapPicker> | null>(null)

const filteredRutas = computed(() => {
  let result = routeStore.rutas
  if (search.value) {
    const q = search.value.toLowerCase()
    result = result.filter(r =>
      r.nombre.toLowerCase().includes(q) ||
      (r.origen || '').toLowerCase().includes(q) ||
      (r.destino || '').toLowerCase().includes(q)
    )
  }
  if (filterEstado.value) {
    result = result.filter(r => r.estado === filterEstado.value)
  }
  return result
})

const vehiculoMap = computed(() => new Map(vehiculos.value.map(v => [v.id, v])))

async function fetchData() {
  loading.value = true
  const filter = auth.clienteId ? { clienteId: auth.clienteId } : undefined
  await routeStore.fetchRutas(filter)

  let cQuery = supabase.from('clientes').select('*').order('nombre')
  if (auth.clienteId) cQuery = cQuery.eq('id', auth.clienteId)
  const { data: cliData } = await cQuery
  clientes.value = cliData as Cliente[]

  let vQuery = supabase.from('vehiculos').select('*').order('matricula')
  if (auth.clienteId) vQuery = vQuery.eq('cliente_id', auth.clienteId)
  const { data: vehData } = await vQuery
  vehiculos.value = vehData as Vehiculo[]
  loading.value = false
}

function openCreate() {
  editing.value = null
  Object.assign(form, {
    cliente_id: clientes.value[0]?.id || '',
    vehiculo_id: '',
    nombre: '',
    origen: '',
    destino: '',
    distancia_km: 0,
    tiempo_estimado: '',
    estado: 'pendiente',
    fecha_programada: '',
    coordenadas: null,
    origen_coords: null,
    destino_coords: null,
  })
  errors.value = {}
  modalOpen.value = true
  setTimeout(() => routeMapRef.value?.clearRoute(), 50)
}

function openEdit(r: Ruta) {
  editing.value = r
  Object.assign(form, {
    cliente_id: r.cliente_id,
    vehiculo_id: r.vehiculo_id,
    nombre: r.nombre,
    origen: r.origen || '',
    destino: r.destino || '',
    distancia_km: r.distancia_km,
    tiempo_estimado: r.tiempo_estimado || '',
    estado: r.estado,
    fecha_programada: r.fecha_programada ? new Date(r.fecha_programada).toISOString().slice(0, 16) : '',
    fecha_inicio: r.fecha_inicio,
    fecha_fin: r.fecha_fin,
    coordenadas: r.coordenadas || null,
    origen_coords: r.origen_coords || null,
    destino_coords: r.destino_coords || null,
  })
  errors.value = {}
  modalOpen.value = true
}

function validate() {
  errors.value = {}
  if (!form.cliente_id) errors.value.cliente_id = 'Selecciona un cliente'
  if (!form.vehiculo_id) errors.value.vehiculo_id = 'Selecciona un vehículo'
  if (!form.nombre) errors.value.nombre = 'El nombre es obligatorio'
  return Object.keys(errors.value).length === 0
}

async function save() {
  if (!validate()) return
  saving.value = true
  const payload = {
    cliente_id: form.cliente_id,
    vehiculo_id: form.vehiculo_id,
    nombre: form.nombre,
    origen: form.origen || null,
    destino: form.destino || null,
    distancia_km: form.distancia_km,
    tiempo_estimado: form.tiempo_estimado || null,
    estado: form.estado,
    fecha_programada: form.fecha_programada ? new Date(form.fecha_programada).toISOString() : null,
    fecha_inicio: form.fecha_inicio,
    fecha_fin: form.fecha_fin,
    coordenadas: form.coordenadas,
    origen_coords: form.origen_coords,
    destino_coords: form.destino_coords,
  }
  try {
    if (editing.value) {
      await routeStore.updateRuta(editing.value.id, payload)
      toast.success('Ruta actualizada')
    } else {
      await routeStore.createRuta(payload)
      toast.success('Ruta creada')
    }
    modalOpen.value = false
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al guardar')
  } finally {
    saving.value = false
  }
}

async function remove(r: Ruta) {
  if (!confirm(`¿Eliminar la ruta "${r.nombre}"?`)) return
  try {
    await routeStore.deleteRuta(r.id)
    toast.success('Ruta eliminada')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar')
  }
}

async function changeEstado(r: Ruta, estado: RutaEstado) {
  try {
    if (estado === 'terminada') {
      const vehiculo = vehiculoMap.value.get(r.vehiculo_id)
      if (vehiculo) {
        await routeStore.completeRuta(r.id, vehiculo, r.distancia_km)
        toast.success('Ruta completada. Consumo registrado.')
      }
    } else {
      const updates: Partial<Ruta> = { estado }
      if (estado === 'en_progreso') updates.fecha_inicio = new Date().toISOString()
      await routeStore.updateRuta(r.id, updates)
      toast.success(`Estado actualizado: ${estado}`)
    }
    await fetchData()
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al actualizar')
  }
}

const estadoBadge = (estado: string) => ({
  'bg-warning/10 text-warning': estado === 'pendiente',
  'bg-primary/10 text-primary': estado === 'en_progreso',
  'bg-success/10 text-success': estado === 'terminada',
  'bg-destructive/10 text-destructive': estado === 'cancelada',
})

const filteredVehiculos = computed(() => {
  if (!form.cliente_id) return vehiculos.value
  return vehiculos.value.filter(v => v.cliente_id === form.cliente_id)
})

onMounted(fetchData)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold">Rutas</h1>
        <p class="text-muted-foreground">Planificación y gestión de rutas</p>
      </div>
      <button v-if="auth.isAdmin" @click="openCreate" class="btn-primary">
        <Plus class="h-4 w-4" />
        Nueva ruta
      </button>
    </div>

    <div class="flex flex-col sm:flex-row gap-3">
      <div class="relative flex-1">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input v-model="search" class="input pl-9" placeholder="Buscar ruta..." />
      </div>
      <select v-model="filterEstado" class="input sm:w-48">
        <option value="">Todos los estados</option>
        <option value="pendiente">Pendiente</option>
        <option value="en_progreso">En progreso</option>
        <option value="terminada">Terminada</option>
        <option value="cancelada">Cancelada</option>
      </select>
    </div>

    <LoadingSpinner v-if="loading" text="Cargando rutas..." />

    <EmptyState
      v-else-if="filteredRutas.length === 0"
      title="Sin rutas"
      message="No se encontraron rutas con los filtros aplicados."
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div v-for="r in filteredRutas" :key="r.id" class="card p-5">
        <div class="flex items-start justify-between mb-3">
          <div class="flex items-center gap-3">
            <div class="rounded-lg bg-primary/10 p-2">
              <Route class="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 class="font-semibold">{{ r.nombre }}</h3>
              <p class="text-sm text-muted-foreground">{{ r.vehiculo?.matricula || 'N/A' }}</p>
            </div>
          </div>
          <span class="badge" :class="estadoBadge(r.estado)">{{ r.estado.replace('_', ' ') }}</span>
        </div>

        <div class="space-y-1 text-sm text-muted-foreground mb-4">
          <p><span class="font-medium text-foreground">Origen:</span> {{ r.origen || '—' }}</p>
          <p><span class="font-medium text-foreground">Destino:</span> {{ r.destino || '—' }}</p>
          <p><span class="font-medium text-foreground">Distancia:</span> {{ formatNumber(r.distancia_km) }} km</p>
          <p v-if="r.tiempo_estimado"><span class="font-medium text-foreground">Tiempo estimado:</span> {{ r.tiempo_estimado }}</p>
          <p><span class="font-medium text-foreground">Programada:</span> {{ formatDate(r.fecha_programada) }}</p>
        </div>

        <div v-if="auth.isAdmin" class="flex flex-wrap gap-2">
          <button v-if="r.estado === 'pendiente'" @click="changeEstado(r, 'en_progreso')" class="btn-outline btn-sm">
            <Play class="h-3.5 w-3.5" /> Iniciar
          </button>
          <button v-if="r.estado === 'en_progreso'" @click="changeEstado(r, 'terminada')" class="btn-outline btn-sm text-success">
            <CheckCircle class="h-3.5 w-3.5" /> Finalizar
          </button>
          <button v-if="r.estado === 'pendiente' || r.estado === 'en_progreso'" @click="changeEstado(r, 'cancelada')" class="btn-outline btn-sm text-destructive">
            <XCircle class="h-3.5 w-3.5" /> Cancelar
          </button>
          <button @click="openEdit(r)" class="btn-ghost btn-icon btn-sm">
            <Pencil class="h-4 w-4" />
          </button>
          <button @click="remove(r)" class="btn-ghost btn-icon btn-sm text-destructive">
            <Trash2 class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  </div>

  <BaseModal
    v-if="auth.isAdmin"
    :open="modalOpen"
    :title="editing ? 'Editar ruta' : 'Nueva ruta'"
    description="Planificación de ruta del vehículo"
    max-width="600px"
    @close="modalOpen = false"
  >
    <form @submit.prevent="save" class="space-y-4">
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">Cliente *</label>
          <select v-model="form.cliente_id" class="input" :class="errors.cliente_id ? 'border-destructive' : ''" @change="form.vehiculo_id = ''">
            <option value="">Seleccionar...</option>
            <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
          </select>
          <p v-if="errors.cliente_id" class="text-xs text-destructive mt-1">{{ errors.cliente_id }}</p>
        </div>
        <div>
          <label class="label mb-1.5 block">Vehículo *</label>
          <select v-model="form.vehiculo_id" class="input" :class="errors.vehiculo_id ? 'border-destructive' : ''" :disabled="!form.cliente_id">
            <option value="">Seleccionar...</option>
            <option v-for="v in filteredVehiculos" :key="v.id" :value="v.id">{{ v.matricula }} — {{ v.marca }} {{ v.modelo }}</option>
          </select>
          <p v-if="errors.vehiculo_id" class="text-xs text-destructive mt-1">{{ errors.vehiculo_id }}</p>
        </div>
      </div>
      <div>
        <label class="label mb-1.5 block">Nombre de la ruta *</label>
        <input v-model="form.nombre" class="input" :class="errors.nombre ? 'border-destructive' : ''" />
        <p v-if="errors.nombre" class="text-xs text-destructive mt-1">{{ errors.nombre }}</p>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">Origen</label>
          <input v-model="form.origen" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Destino</label>
          <input v-model="form.destino" class="input" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">Distancia (km)</label>
          <input v-model.number="form.distancia_km" type="number" step="0.1" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Tiempo estimado</label>
          <input v-model="form.tiempo_estimado" class="input" placeholder="45 min" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">Fecha programada</label>
          <input v-model="form.fecha_programada" type="datetime-local" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Estado</label>
          <select v-model="form.estado" class="input">
            <option value="pendiente">Pendiente</option>
            <option value="en_progreso">En progreso</option>
            <option value="terminada">Terminada</option>
            <option value="cancelada">Cancelada</option>
          </select>
        </div>
      </div>
      <div>
        <label class="label mb-1.5 block">Ruta en el mapa</label>
        <RouteMapPicker
          ref="routeMapRef"
          :coordenadas="form.coordenadas"
          :origen-coords="form.origen_coords"
          :destino-coords="form.destino_coords"
          @update:coordenadas="form.coordenadas = $event"
          @update:origen-coords="form.origen_coords = $event"
          @update:destino-coords="form.destino_coords = $event"
          @update:distancia="form.distancia_km = $event"
          @update:origen="form.origen = $event"
          @update:destino="form.destino = $event"
        />
      </div>
      <div class="flex gap-3 justify-end pt-2">
        <button type="button" @click="modalOpen = false" class="btn-outline">Cancelar</button>
        <button type="submit" class="btn-primary" :disabled="saving">{{ saving ? 'Guardando...' : 'Guardar' }}</button>
      </div>
    </form>
  </BaseModal>
</template>
