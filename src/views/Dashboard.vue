<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/authStore'
import StatCard from '@/components/ui/StatCard.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import BarChart from '@/components/ui/BarChart.vue'
import PieChart from '@/components/ui/PieChart.vue'
import { formatCurrency, formatNumber } from '@/services/consumoService'
import {
  Users,
  Car,
  Navigation,
  ParkingCircle,
  Clock,
  CheckCircle,
  Fuel,
  DollarSign,
} from 'lucide-vue-next'
import type { DashboardStats } from '@/types'

const auth = useAuthStore()
const loading = ref(true)
const stats = ref<DashboardStats>({
  clientesActivos: 0,
  vehiculosRegistrados: 0,
  vehiculosEnMovimiento: 0,
  vehiculosDetenidos: 0,
  rutasPendientes: 0,
  rutasCompletadas: 0,
  consumoTotalLitros: 0,
  costoTotalCup: 0,
  costoTotalUsd: 0,
})

const consumoPorVehiculo = ref<Record<string, unknown>[]>([])
const rutasPorEstado = ref<{ name: string; value: number; color: string }[]>([])

async function loadDashboard() {
  loading.value = true
  try {
    const clienteFilter = auth.clienteId

    const [clientesRes, vehiculosRes, rutasRes, consumosRes, gpsRes] = await Promise.all([
      supabase.from('clientes').select('id, estado').eq('estado', 'activo'),
      supabase.from('vehiculos').select('id, estado, matricula, marca, modelo').eq('cliente_id', clienteFilter || ''),
      supabase.from('rutas').select('id, estado').eq('cliente_id', clienteFilter || ''),
      supabase.from('consumo_combustible').select('litros_consumidos, costo_cup, costo_usd, vehiculo_id, vehiculo:vehiculo_id ( matricula )').eq('cliente_id', clienteFilter || ''),
      supabase.from('gps_positions').select('vehiculo_id, velocidad').order('timestamp', { ascending: false }).limit(50),
    ])

    const vehiculos = vehiculosRes.data || []
    const rutas = rutasRes.data || []
    const consumos = consumosRes.data || []
    const gpsData = gpsRes.data || []

    const vehiculoIds = new Set(vehiculos.map(v => v.id))
    const latestGps = new Map<string, number>()
    for (const g of gpsData) {
      if (!latestGps.has(g.vehiculo_id) && vehiculoIds.has(g.vehiculo_id)) {
        latestGps.set(g.vehiculo_id, g.velocidad)
      }
    }
    let enMovimiento = 0
    let detenidos = 0
    for (const v of vehiculos) {
      if (v.estado !== 'activo') continue
      const vel = latestGps.get(v.id)
      if (vel && vel > 0) enMovimiento++
      else detenidos++
    }

    stats.value = {
      clientesActivos: auth.isAdmin ? (clientesRes.data || []).length : 1,
      vehiculosRegistrados: vehiculos.length,
      vehiculosEnMovimiento: enMovimiento,
      vehiculosDetenidos: detenidos,
      rutasPendientes: rutas.filter(r => r.estado === 'pendiente').length,
      rutasCompletadas: rutas.filter(r => r.estado === 'terminada').length,
      consumoTotalLitros: consumos.reduce((s, c) => s + (c.litros_consumidos || 0), 0),
      costoTotalCup: consumos.reduce((s, c) => s + (c.costo_cup || 0), 0),
      costoTotalUsd: consumos.reduce((s, c) => s + (c.costo_usd || 0), 0),
    }

    const consumoMap = new Map<string, { litros: number; matricula: string }>()
    for (const c of consumos) {
      const matricula = (c.vehiculo as unknown as { matricula: string })?.matricula || 'N/A'
      const existing = consumoMap.get(c.vehiculo_id)
      if (existing) {
        existing.litros += c.litros_consumidos || 0
      } else {
        consumoMap.set(c.vehiculo_id, { litros: c.litros_consumidos || 0, matricula })
      }
    }
    consumoPorVehiculo.value = Array.from(consumoMap.entries()).map(([, val]) => ({
      name: val.matricula,
      litros: Math.round(val.litros * 100) / 100,
    }))

    rutasPorEstado.value = [
      { name: 'Pendientes', value: rutas.filter(r => r.estado === 'pendiente').length, color: 'hsl(38 92% 50%)' },
      { name: 'En progreso', value: rutas.filter(r => r.estado === 'en_progreso').length, color: 'hsl(199 89% 48%)' },
      { name: 'Terminadas', value: rutas.filter(r => r.estado === 'terminada').length, color: 'hsl(142 71% 45%)' },
      { name: 'Canceladas', value: rutas.filter(r => r.estado === 'cancelada').length, color: 'hsl(0 72% 51%)' },
    ].filter(r => r.value > 0)
  } catch (err) {
    console.error('Dashboard error:', err)
  } finally {
    loading.value = false
  }
}

const welcomeName = computed(() => auth.user?.nombre || 'Usuario')

onMounted(loadDashboard)
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold">Hola, {{ welcomeName }}</h1>
      <p class="text-muted-foreground">Resumen general del sistema de flota</p>
    </div>

    <LoadingSpinner v-if="loading" text="Cargando datos del dashboard..." />

    <template v-else>
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <StatCard
          v-if="auth.isAdmin"
          title="Clientes activos"
          :value="stats.clientesActivos"
          :icon="Users"
          color="primary"
        />
        <StatCard
          title="Vehículos registrados"
          :value="stats.vehiculosRegistrados"
          :icon="Car"
          color="primary"
        />
        <StatCard
          title="En movimiento"
          :value="stats.vehiculosEnMovimiento"
          :icon="Navigation"
          color="success"
        />
        <StatCard
          title="Detenidos"
          :value="stats.vehiculosDetenidos"
          :icon="ParkingCircle"
          color="warning"
        />
        <StatCard
          title="Rutas pendientes"
          :value="stats.rutasPendientes"
          :icon="Clock"
          color="warning"
        />
        <StatCard
          title="Rutas completadas"
          :value="stats.rutasCompletadas"
          :icon="CheckCircle"
          color="success"
        />
        <StatCard
          title="Consumo total (L)"
          :value="formatNumber(stats.consumoTotalLitros)"
          :icon="Fuel"
          color="primary"
        />
        <StatCard
          title="Costo total CUP"
          :value="formatCurrency(stats.costoTotalCup, 'CUP')"
          :icon="DollarSign"
          color="destructive"
        />
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="card p-6">
          <h3 class="font-semibold mb-4">Consumo por vehículo (litros)</h3>
          <BarChart
            v-if="consumoPorVehiculo.length > 0"
            :data="consumoPorVehiculo"
            x-key="name"
            :bars="[{ key: 'litros', name: 'Litros', color: 'hsl(199 89% 48%)' }]"
          />
          <p v-else class="text-sm text-muted-foreground text-center py-8">Sin datos de consumo</p>
        </div>

        <div class="card p-6">
          <h3 class="font-semibold mb-4">Cumplimiento de rutas</h3>
          <PieChart
            v-if="rutasPorEstado.length > 0"
            :data="rutasPorEstado"
          />
          <p v-else class="text-sm text-muted-foreground text-center py-8">Sin rutas registradas</p>
        </div>
      </div>

      <div class="card p-6">
        <h3 class="font-semibold mb-4">Resumen de costos</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="rounded-lg border p-4">
            <p class="text-sm text-muted-foreground">Costo total en CUP</p>
            <p class="text-2xl font-bold mt-1">{{ formatCurrency(stats.costoTotalCup, 'CUP') }}</p>
          </div>
          <div class="rounded-lg border p-4">
            <p class="text-sm text-muted-foreground">Costo total en USD</p>
            <p class="text-2xl font-bold mt-1">{{ formatCurrency(stats.costoTotalUsd, 'USD') }}</p>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
