<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/composables/useToast'
import { calculateConsumo, formatCurrency, formatNumber } from '@/services/consumoService'
import BaseModal from '@/components/ui/BaseModal.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Fuel,
  Calculator,
} from 'lucide-vue-next'
import type { Cliente, Vehiculo, TipoCombustible, VehiculoEstado } from '@/types'

const auth = useAuthStore()
const toast = useToast()
const loading = ref(true)
const vehiculos = ref<Vehiculo[]>([])
const clientes = ref<Cliente[]>([])
const search = ref('')
const modalOpen = ref(false)
const editing = ref<Vehiculo | null>(null)
const saving = ref(false)
const calcOpen = ref(false)
const calcKm = ref(100)

const errors = ref<Record<string, string>>({})

const form = reactive({
  cliente_id: '',
  matricula: '',
  marca: '',
  modelo: '',
  ano: new Date().getFullYear(),
  tipo_combustible: 'gasolina' as TipoCombustible,
  capacidad_tanque: 0,
  km_x_litro: 0,
  precio_combustible_cup: 156,
  precio_combustible_usd: 1.25,
  gps_id: '',
  estado: 'activo' as VehiculoEstado,
})

const filteredVehiculos = computed(() => {
  if (!search.value) return vehiculos.value
  const q = search.value.toLowerCase()
  return vehiculos.value.filter(v =>
    v.matricula.toLowerCase().includes(q) ||
    (v.marca || '').toLowerCase().includes(q) ||
    (v.modelo || '').toLowerCase().includes(q)
  )
})

const clienteMap = computed(() => new Map(clientes.value.map(c => [c.id, c])))

const calcResult = computed(() => {
  if (!editing.value) return null
  return calculateConsumo(calcKm.value, editing.value)
})

async function fetchData() {
  loading.value = true
  let query = supabase
    .from('vehiculos')
    .select('*, cliente:cliente_id ( id, nombre, empresa )')
    .order('created_at', { ascending: false })
  if (auth.clienteId) {
    query = query.eq('cliente_id', auth.clienteId)
  }
  const { data, error } = await query
  if (error) {
    toast.error('Error al cargar vehículos')
  } else {
    vehiculos.value = data as unknown as Vehiculo[]
  }

  if (auth.isAdmin) {
    const { data: cliData } = await supabase.from('clientes').select('*').order('nombre')
    clientes.value = cliData as Cliente[]
  }
  loading.value = false
}

function openCreate() {
  editing.value = null
  Object.assign(form, {
    cliente_id: clientes.value[0]?.id || '',
    matricula: '',
    marca: '',
    modelo: '',
    ano: new Date().getFullYear(),
    tipo_combustible: 'gasolina',
    capacidad_tanque: 0,
    km_x_litro: 0,
    precio_combustible_cup: 156,
    precio_combustible_usd: 1.25,
    gps_id: '',
    estado: 'activo',
  })
  errors.value = {}
  modalOpen.value = true
}

function openEdit(v: Vehiculo) {
  editing.value = v
  Object.assign(form, {
    cliente_id: v.cliente_id,
    matricula: v.matricula,
    marca: v.marca || '',
    modelo: v.modelo || '',
    ano: v.ano || new Date().getFullYear(),
    tipo_combustible: v.tipo_combustible,
    capacidad_tanque: v.capacidad_tanque,
    km_x_litro: v.km_x_litro,
    precio_combustible_cup: v.precio_combustible_cup,
    precio_combustible_usd: v.precio_combustible_usd,
    gps_id: v.gps_id || '',
    estado: v.estado,
  })
  errors.value = {}
  modalOpen.value = true
}

function validate() {
  errors.value = {}
  if (!form.cliente_id) errors.value.cliente_id = 'Selecciona un cliente'
  if (!form.matricula) errors.value.matricula = 'La matrícula es obligatoria'
  if (!form.km_x_litro || form.km_x_litro <= 0) errors.value.km_x_litro = 'Debe ser mayor a 0'
  return Object.keys(errors.value).length === 0
}

async function save() {
  if (!validate()) return
  saving.value = true
  const payload = {
    cliente_id: form.cliente_id,
    matricula: form.matricula,
    marca: form.marca || null,
    modelo: form.modelo || null,
    ano: form.ano || null,
    tipo_combustible: form.tipo_combustible,
    capacidad_tanque: form.capacidad_tanque,
    km_x_litro: form.km_x_litro,
    precio_combustible_cup: form.precio_combustible_cup,
    precio_combustible_usd: form.precio_combustible_usd,
    gps_id: form.gps_id || null,
    estado: form.estado,
  }
  try {
    if (editing.value) {
      const { error } = await supabase.from('vehiculos').update(payload).eq('id', editing.value.id)
      if (error) throw error
      toast.success('Vehículo actualizado')
    } else {
      const { error } = await supabase.from('vehiculos').insert(payload)
      if (error) throw error
      toast.success('Vehículo creado')
    }
    modalOpen.value = false
    await fetchData()
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al guardar')
  } finally {
    saving.value = false
  }
}

async function remove(v: Vehiculo) {
  if (!confirm(`¿Eliminar el vehículo "${v.matricula}"?`)) return
  try {
    const { error } = await supabase.from('vehiculos').delete().eq('id', v.id)
    if (error) throw error
    toast.success('Vehículo eliminado')
    await fetchData()
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar')
  }
}

function openCalc(v: Vehiculo) {
  editing.value = v
  calcKm.value = 100
  calcOpen.value = true
}

onMounted(fetchData)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold">Vehículos</h1>
        <p class="text-muted-foreground">Gestión de vehículos de la flota</p>
      </div>
      <button v-if="auth.isAdmin" @click="openCreate" class="btn-primary">
        <Plus class="h-4 w-4" />
        Nuevo vehículo
      </button>
    </div>

    <div class="relative max-w-md">
      <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input v-model="search" class="input pl-9" placeholder="Buscar por matrícula, marca..." />
    </div>

    <LoadingSpinner v-if="loading" text="Cargando vehículos..." />

    <EmptyState
      v-else-if="filteredVehiculos.length === 0"
      title="Sin vehículos"
      message="No se encontraron vehículos."
    />

    <div v-else class="overflow-x-auto rounded-lg border">
      <table class="w-full text-sm">
        <thead class="bg-muted/50">
          <tr class="text-left">
            <th class="p-3 font-medium">Matrícula</th>
            <th class="p-3 font-medium">Cliente</th>
            <th class="p-3 font-medium">Marca / Modelo</th>
            <th class="p-3 font-medium">Combustible</th>
            <th class="p-3 font-medium">Km/L</th>
            <th class="p-3 font-medium">Estado</th>
            <th class="p-3 font-medium text-right">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <tr v-for="v in filteredVehiculos" :key="v.id" class="hover:bg-muted/30">
            <td class="p-3 font-medium">{{ v.matricula }}</td>
            <td class="p-3">{{ clienteMap.get(v.cliente_id)?.nombre || v.cliente?.nombre || '—' }}</td>
            <td class="p-3">{{ v.marca }} {{ v.modelo }}</td>
            <td class="p-3 capitalize">{{ v.tipo_combustible }}</td>
            <td class="p-3">{{ formatNumber(v.km_x_litro) }}</td>
            <td class="p-3">
              <span class="badge" :class="{
                'bg-success/10 text-success': v.estado === 'activo',
                'bg-warning/10 text-warning': v.estado === 'mantenimiento',
                'bg-muted text-muted-foreground': v.estado === 'inactivo',
              }">{{ v.estado }}</span>
            </td>
            <td class="p-3">
              <div class="flex justify-end gap-1">
                <button @click="openCalc(v)" class="btn-ghost btn-icon btn-sm" title="Calcular consumo">
                  <Calculator class="h-4 w-4" />
                </button>
                <button v-if="auth.isAdmin" @click="openEdit(v)" class="btn-ghost btn-icon btn-sm" title="Editar">
                  <Pencil class="h-4 w-4" />
                </button>
                <button v-if="auth.isAdmin" @click="remove(v)" class="btn-ghost btn-icon btn-sm text-destructive" title="Eliminar">
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Create/Edit Modal -->
  <BaseModal
    v-if="auth.isAdmin"
    :open="modalOpen"
    :title="editing ? 'Editar vehículo' : 'Nuevo vehículo'"
    description="Información del vehículo y configuración de consumo"
    max-width="600px"
    @close="modalOpen = false"
  >
    <form @submit.prevent="save" class="space-y-4">
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">Cliente *</label>
          <select v-model="form.cliente_id" class="input" :class="errors.cliente_id ? 'border-destructive' : ''">
            <option value="">Seleccionar...</option>
            <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
          </select>
          <p v-if="errors.cliente_id" class="text-xs text-destructive mt-1">{{ errors.cliente_id }}</p>
        </div>
        <div>
          <label class="label mb-1.5 block">Matrícula *</label>
          <input v-model="form.matricula" class="input" :class="errors.matricula ? 'border-destructive' : ''" />
          <p v-if="errors.matricula" class="text-xs text-destructive mt-1">{{ errors.matricula }}</p>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-4">
        <div>
          <label class="label mb-1.5 block">Marca</label>
          <input v-model="form.marca" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Modelo</label>
          <input v-model="form.modelo" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Año</label>
          <input v-model.number="form.ano" type="number" class="input" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">Tipo de combustible</label>
          <select v-model="form.tipo_combustible" class="input">
            <option value="gasolina">Gasolina</option>
            <option value="diesel">Diésel</option>
            <option value="gas">Gas</option>
            <option value="electrico">Eléctrico</option>
            <option value="hibrido">Híbrido</option>
          </select>
        </div>
        <div>
          <label class="label mb-1.5 block">Capacidad tanque (L)</label>
          <input v-model.number="form.capacidad_tanque" type="number" step="0.1" class="input" />
        </div>
      </div>
      <div class="grid grid-cols-3 gap-4">
        <div>
          <label class="label mb-1.5 block">Km por litro *</label>
          <input v-model.number="form.km_x_litro" type="number" step="0.1" class="input" :class="errors.km_x_litro ? 'border-destructive' : ''" />
          <p v-if="errors.km_x_litro" class="text-xs text-destructive mt-1">{{ errors.km_x_litro }}</p>
        </div>
        <div>
          <label class="label mb-1.5 block">Precio CUP/L</label>
          <input v-model.number="form.precio_combustible_cup" type="number" step="0.01" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Precio USD/L</label>
          <input v-model.number="form.precio_combustible_usd" type="number" step="0.01" class="input" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label mb-1.5 block">GPS ID</label>
          <input v-model="form.gps_id" class="input" placeholder="GPS-001" />
        </div>
        <div>
          <label class="label mb-1.5 block">Estado</label>
          <select v-model="form.estado" class="input">
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
            <option value="mantenimiento">Mantenimiento</option>
          </select>
        </div>
      </div>
      <div class="flex gap-3 justify-end pt-2">
        <button type="button" @click="modalOpen = false" class="btn-outline">Cancelar</button>
        <button type="submit" class="btn-primary" :disabled="saving">{{ saving ? 'Guardando...' : 'Guardar' }}</button>
      </div>
    </form>
  </BaseModal>

  <!-- Calculator Modal -->
  <BaseModal
    :open="calcOpen"
    title="Calculadora de consumo"
    :description="editing ? `${editing.marca} ${editing.modelo} — ${editing.matricula}` : ''"
    @close="calcOpen = false"
  >
    <div v-if="editing && calcResult" class="space-y-4">
      <div>
        <label class="label mb-1.5 block">Kilómetros de la ruta</label>
        <input v-model.number="calcKm" type="number" step="0.1" class="input" />
      </div>
      <div class="rounded-lg border p-4 space-y-2 bg-muted/30">
        <div class="flex justify-between">
          <span class="text-muted-foreground flex items-center gap-2"><Fuel class="h-4 w-4" /> Litros consumidos</span>
          <span class="font-semibold">{{ formatNumber(calcResult.litrosConsumidos) }} L</span>
        </div>
        <div class="flex justify-between">
          <span class="text-muted-foreground">Costo en CUP</span>
          <span class="font-semibold">{{ formatCurrency(calcResult.costoCup, 'CUP') }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-muted-foreground">Costo en USD</span>
          <span class="font-semibold">{{ formatCurrency(calcResult.costoUsd, 'USD') }}</span>
        </div>
      </div>
      <div class="text-xs text-muted-foreground">
        Fórmula: litros = km ÷ {{ formatNumber(editing.km_x_litro) }} km/L
      </div>
    </div>
  </BaseModal>
</template>
