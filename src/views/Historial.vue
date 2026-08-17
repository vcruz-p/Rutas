<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/authStore'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { formatCurrency, formatNumber, formatDate } from '@/services/consumoService'
import { History, Filter } from 'lucide-vue-next'
import type { Cliente, Vehiculo, Ruta, ConsumoCombustible } from '@/types'

const auth = useAuthStore()
const loading = ref(true)
const rutas = ref<Ruta[]>([])
const consumos = ref<ConsumoCombustible[]>([])
const clientes = ref<Cliente[]>([])
const vehiculos = ref<Vehiculo[]>([])

const filters = ref({
  clienteId: '',
  vehiculoId: '',
  estado: '',
  fechaDesde: '',
  fechaHasta: '',
})

async function fetchData() {
  loading.value = true
  let rQuery = supabase
    .from('rutas')
    .select(`
      *,
      vehiculo:vehiculo_id ( id, matricula, marca, modelo ),
      cliente:cliente_id ( id, nombre, empresa )
    `)
    .order('created_at', { ascending: false })
  let cQuery = supabase
    .from('consumo_combustible')
    .select(`
      *,
      vehiculo:vehiculo_id ( id, matricula, marca, modelo )
    `)
    .order('created_at', { ascending: false })

  if (auth.clienteId) {
    rQuery = rQuery.eq('cliente_id', auth.clienteId)
    cQuery = cQuery.eq('cliente_id', auth.clienteId)
  }

  const [rRes, cRes] = await Promise.all([rQuery, cQuery])
  rutas.value = rRes.data as unknown as Ruta[]
  consumos.value = cRes.data as unknown as ConsumoCombustible[]

  let cliQuery = supabase.from('clientes').select('*').order('nombre')
  if (auth.clienteId) cliQuery = cliQuery.eq('id', auth.clienteId)
  const { data: cliData } = await cliQuery
  clientes.value = cliData as Cliente[]

  let vQuery = supabase.from('vehiculos').select('*').order('matricula')
  if (auth.clienteId) vQuery = vQuery.eq('cliente_id', auth.clienteId)
  const { data: vehData } = await vQuery
  vehiculos.value = vehData as Vehiculo[]
  loading.value = false
}

const filteredRutas = computed(() => {
  let result = rutas.value
  if (filters.value.clienteId) {
    result = result.filter(r => r.cliente_id === filters.value.clienteId)
  }
  if (filters.value.vehiculoId) {
    result = result.filter(r => r.vehiculo_id === filters.value.vehiculoId)
  }
  if (filters.value.estado) {
    result = result.filter(r => r.estado === filters.value.estado)
  }
  if (filters.value.fechaDesde) {
    const from = new Date(filters.value.fechaDesde).getTime()
    result = result.filter(r => r.fecha_inicio && new Date(r.fecha_inicio).getTime() >= from)
  }
  if (filters.value.fechaHasta) {
    const to = new Date(filters.value.fechaHasta).getTime()
    result = result.filter(r => r.fecha_fin && new Date(r.fecha_fin).getTime() <= to)
  }
  return result
})

const filteredConsumos = computed(() => {
  let result = consumos.value
  if (filters.value.clienteId) {
    result = result.filter(c => c.cliente_id === filters.value.clienteId)
  }
  if (filters.value.vehiculoId) {
    result = result.filter(c => c.vehiculo_id === filters.value.vehiculoId)
  }
  return result
})

const totales = computed(() => ({
  rutas: filteredRutas.value.length,
  km: filteredRutas.value.reduce((s, r) => s + (r.distancia_km || 0), 0),
  litros: filteredConsumos.value.reduce((s, c) => s + (c.litros_consumidos || 0), 0),
  costoCup: filteredConsumos.value.reduce((s, c) => s + (c.costo_cup || 0), 0),
  costoUsd: filteredConsumos.value.reduce((s, c) => s + (c.costo_usd || 0), 0),
}))

const estadoBadge = (estado: string) => ({
  'bg-warning/10 text-warning': estado === 'pendiente',
  'bg-primary/10 text-primary': estado === 'en_progreso',
  'bg-success/10 text-success': estado === 'terminada',
  'bg-destructive/10 text-destructive': estado === 'cancelada',
})

function calcTiempo(r: Ruta): string {
  if (!r.fecha_inicio || !r.fecha_fin) return '—'
  const diff = new Date(r.fecha_fin).getTime() - new Date(r.fecha_inicio).getTime()
  const min = Math.round(diff / 60000)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${m}m`
}

function clearFilters() {
  Object.assign(filters.value, { clienteId: '', vehiculoId: '', estado: '', fechaDesde: '', fechaHasta: '' })
}

onMounted(fetchData)
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold">Historial</h1>
      <p class="text-muted-foreground">Consulta de rutas realizadas y consumo de combustible</p>
    </div>

    <div class="card p-4">
      <div class="flex items-center gap-2 mb-3">
        <Filter class="h-4 w-4 text-muted-foreground" />
        <h3 class="font-medium text-sm">Filtros</h3>
        <button @click="clearFilters" class="btn-ghost btn-sm ml-auto text-xs">Limpiar</button>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <select v-model="filters.clienteId" class="input text-sm">
          <option value="">Todos los clientes</option>
          <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
        </select>
        <select v-model="filters.vehiculoId" class="input text-sm">
          <option value="">Todos los vehículos</option>
          <option v-for="v in vehiculos" :key="v.id" :value="v.id">{{ v.matricula }}</option>
        </select>
        <select v-model="filters.estado" class="input text-sm">
          <option value="">Todos los estados</option>
          <option value="pendiente">Pendiente</option>
          <option value="en_progreso">En progreso</option>
          <option value="terminada">Terminada</option>
          <option value="cancelada">Cancelada</option>
        </select>
        <input v-model="filters.fechaDesde" type="date" class="input text-sm" />
        <input v-model="filters.fechaHasta" type="date" class="input text-sm" />
      </div>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
      <div class="card p-4">
        <p class="text-xs text-muted-foreground">Rutas</p>
        <p class="text-xl font-bold">{{ totales.rutas }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs text-muted-foreground">Km totales</p>
        <p class="text-xl font-bold">{{ formatNumber(totales.km) }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs text-muted-foreground">Litros</p>
        <p class="text-xl font-bold">{{ formatNumber(totales.litros) }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs text-muted-foreground">Costo CUP</p>
        <p class="text-xl font-bold">{{ formatCurrency(totales.costoCup, 'CUP') }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs text-muted-foreground">Costo USD</p>
        <p class="text-xl font-bold">{{ formatCurrency(totales.costoUsd, 'USD') }}</p>
      </div>
    </div>

    <LoadingSpinner v-if="loading" text="Cargando historial..." />

    <EmptyState
      v-else-if="filteredRutas.length === 0"
      title="Sin registros"
      message="No hay rutas que coincidan con los filtros seleccionados."
    />

    <div v-else class="overflow-x-auto rounded-lg border">
      <table class="w-full text-sm">
        <thead class="bg-muted/50">
          <tr class="text-left">
            <th class="p-3 font-medium">Ruta</th>
            <th class="p-3 font-medium">Vehículo</th>
            <th class="p-3 font-medium">Cliente</th>
            <th class="p-3 font-medium">Distancia</th>
            <th class="p-3 font-medium">Tiempo</th>
            <th class="p-3 font-medium">Estado</th>
            <th class="p-3 font-medium">Inicio</th>
            <th class="p-3 font-medium">Fin</th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <tr v-for="r in filteredRutas" :key="r.id" class="hover:bg-muted/30">
            <td class="p-3 font-medium">{{ r.nombre }}</td>
            <td class="p-3">{{ r.vehiculo?.matricula || '—' }}</td>
            <td class="p-3">{{ r.cliente?.nombre || '—' }}</td>
            <td class="p-3">{{ formatNumber(r.distancia_km) }} km</td>
            <td class="p-3">{{ calcTiempo(r) }}</td>
            <td class="p-3">
              <span class="badge" :class="estadoBadge(r.estado)">{{ r.estado.replace('_', ' ') }}</span>
            </td>
            <td class="p-3">{{ formatDate(r.fecha_inicio) }}</td>
            <td class="p-3">{{ formatDate(r.fecha_fin) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="filteredConsumos.length > 0" class="space-y-3">
      <h3 class="font-semibold flex items-center gap-2"><History class="h-4 w-4" /> Registros de consumo</h3>
      <div class="overflow-x-auto rounded-lg border">
        <table class="w-full text-sm">
          <thead class="bg-muted/50">
            <tr class="text-left">
              <th class="p-3 font-medium">Vehículo</th>
              <th class="p-3 font-medium">Km recorridos</th>
              <th class="p-3 font-medium">Litros</th>
              <th class="p-3 font-medium">Costo CUP</th>
              <th class="p-3 font-medium">Costo USD</th>
              <th class="p-3 font-medium">Fecha</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="c in filteredConsumos" :key="c.id" class="hover:bg-muted/30">
              <td class="p-3 font-medium">{{ c.vehiculo?.matricula || '—' }}</td>
              <td class="p-3">{{ formatNumber(c.km_recorridos) }} km</td>
              <td class="p-3">{{ formatNumber(c.litros_consumidos) }} L</td>
              <td class="p-3">{{ formatCurrency(c.costo_cup, 'CUP') }}</td>
              <td class="p-3">{{ formatCurrency(c.costo_usd, 'USD') }}</td>
              <td class="p-3">{{ formatDate(c.created_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
