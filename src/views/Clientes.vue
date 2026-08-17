<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { supabase } from '@/services/supabase'
import { useToast } from '@/composables/useToast'
import BaseModal from '@/components/ui/BaseModal.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Users,
  Phone,
  Mail,
  Building2,
  Car,
} from 'lucide-vue-next'
import type { Cliente, Vehiculo } from '@/types'

const toast = useToast()
const loading = ref(true)
const clientes = ref<Cliente[]>([])
const search = ref('')
const modalOpen = ref(false)
const editing = ref<Cliente | null>(null)
const saving = ref(false)
const vehiculosPorCliente = ref<Map<string, Vehiculo[]>>(new Map())
const detailsOpen = ref(false)
const selectedCliente = ref<Cliente | null>(null)

const form = reactive({
  nombre: '',
  empresa: '',
  telefono: '',
  email: '',
  direccion: '',
  estado: 'activo' as 'activo' | 'inactivo',
})

const errors = ref<Record<string, string>>({})

const filteredClientes = computed(() => {
  if (!search.value) return clientes.value
  const q = search.value.toLowerCase()
  return clientes.value.filter(c =>
    c.nombre.toLowerCase().includes(q) ||
    (c.empresa || '').toLowerCase().includes(q) ||
    (c.email || '').toLowerCase().includes(q)
  )
})

async function fetchClientes() {
  loading.value = true
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    toast.error('Error al cargar clientes')
    loading.value = false
    return
  }
  clientes.value = data as Cliente[]

  const { data: vehData } = await supabase
    .from('vehiculos')
    .select('id, matricula, marca, modelo, cliente_id, estado')
  if (vehData) {
    const map = new Map<string, Vehiculo[]>()
    for (const v of vehData as Vehiculo[]) {
      const arr = map.get(v.cliente_id) || []
      arr.push(v)
      map.set(v.cliente_id, arr)
    }
    vehiculosPorCliente.value = map
  }
  loading.value = false
}

function openCreate() {
  editing.value = null
  Object.assign(form, { nombre: '', empresa: '', telefono: '', email: '', direccion: '', estado: 'activo' })
  errors.value = {}
  modalOpen.value = true
}

function openEdit(c: Cliente) {
  editing.value = c
  Object.assign(form, {
    nombre: c.nombre,
    empresa: c.empresa || '',
    telefono: c.telefono || '',
    email: c.email || '',
    direccion: c.direccion || '',
    estado: c.estado,
  })
  errors.value = {}
  modalOpen.value = true
}

function validate() {
  errors.value = {}
  if (!form.nombre) errors.value.nombre = 'El nombre es obligatorio'
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.value.email = 'Email inválido'
  }
  return Object.keys(errors.value).length === 0
}

async function save() {
  if (!validate()) return
  saving.value = true
  const payload = {
    nombre: form.nombre,
    empresa: form.empresa || null,
    telefono: form.telefono || null,
    email: form.email || null,
    direccion: form.direccion || null,
    estado: form.estado,
  }
  try {
    if (editing.value) {
      const { error } = await supabase.from('clientes').update(payload).eq('id', editing.value.id)
      if (error) throw error
      toast.success('Cliente actualizado')
    } else {
      const { error } = await supabase.from('clientes').insert(payload)
      if (error) throw error
      toast.success('Cliente creado')
    }
    modalOpen.value = false
    await fetchClientes()
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al guardar')
  } finally {
    saving.value = false
  }
}

async function remove(c: Cliente) {
  if (!confirm(`¿Eliminar el cliente "${c.nombre}"? Esta acción no se puede deshacer.`)) return
  try {
    const { error } = await supabase.from('clientes').delete().eq('id', c.id)
    if (error) throw error
    toast.success('Cliente eliminado')
    await fetchClientes()
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar')
  }
}

function viewDetails(c: Cliente) {
  selectedCliente.value = c
  detailsOpen.value = true
}

const selectedVehiculos = computed(() => {
  if (!selectedCliente.value) return []
  return vehiculosPorCliente.value.get(selectedCliente.value.id) || []
})

onMounted(fetchClientes)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold">Clientes</h1>
        <p class="text-muted-foreground">Gestión de clientes de la flota</p>
      </div>
      <button @click="openCreate" class="btn-primary">
        <Plus class="h-4 w-4" />
        Nuevo cliente
      </button>
    </div>

    <div class="relative max-w-md">
      <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input v-model="search" class="input pl-9" placeholder="Buscar cliente..." />
    </div>

    <LoadingSpinner v-if="loading" text="Cargando clientes..." />

    <EmptyState
      v-else-if="filteredClientes.length === 0"
      title="Sin clientes"
      message="No se encontraron clientes. Crea uno nuevo para comenzar."
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="c in filteredClientes"
        :key="c.id"
        class="card p-5 hover:shadow-md transition-shadow"
      >
        <div class="flex items-start justify-between mb-3">
          <div class="flex items-center gap-3">
            <div class="rounded-lg bg-primary/10 p-2">
              <Users class="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 class="font-semibold">{{ c.nombre }}</h3>
              <p v-if="c.empresa" class="text-sm text-muted-foreground flex items-center gap-1">
                <Building2 class="h-3 w-3" /> {{ c.empresa }}
              </p>
            </div>
          </div>
          <span
            class="badge"
            :class="c.estado === 'activo' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'"
          >
            {{ c.estado }}
          </span>
        </div>

        <div class="space-y-1.5 text-sm text-muted-foreground mb-4">
          <p v-if="c.telefono" class="flex items-center gap-2"><Phone class="h-3.5 w-3.5" /> {{ c.telefono }}</p>
          <p v-if="c.email" class="flex items-center gap-2"><Mail class="h-3.5 w-3.5" /> {{ c.email }}</p>
          <p class="flex items-center gap-2">
            <Car class="h-3.5 w-3.5" />
            {{ vehiculosPorCliente.get(c.id)?.length || 0 }} vehículo(s)
          </p>
        </div>

        <div class="flex gap-2">
          <button @click="viewDetails(c)" class="btn-outline btn-sm flex-1">Ver detalles</button>
          <button @click="openEdit(c)" class="btn-ghost btn-icon btn-sm">
            <Pencil class="h-4 w-4" />
          </button>
          <button @click="remove(c)" class="btn-ghost btn-icon btn-sm text-destructive hover:text-destructive">
            <Trash2 class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Create/Edit Modal -->
    <BaseModal
      :open="modalOpen"
      :title="editing ? 'Editar cliente' : 'Nuevo cliente'"
      description="Completa la información del cliente"
      @close="modalOpen = false"
    >
      <form @submit.prevent="save" class="space-y-4">
        <div>
          <label class="label mb-1.5 block">Nombre *</label>
          <input v-model="form.nombre" class="input" :class="errors.nombre ? 'border-destructive' : ''" />
          <p v-if="errors.nombre" class="text-xs text-destructive mt-1">{{ errors.nombre }}</p>
        </div>
        <div>
          <label class="label mb-1.5 block">Empresa</label>
          <input v-model="form.empresa" class="input" />
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="label mb-1.5 block">Teléfono</label>
            <input v-model="form.telefono" class="input" />
          </div>
          <div>
            <label class="label mb-1.5 block">Email</label>
            <input v-model="form.email" type="email" class="input" :class="errors.email ? 'border-destructive' : ''" />
            <p v-if="errors.email" class="text-xs text-destructive mt-1">{{ errors.email }}</p>
          </div>
        </div>
        <div>
          <label class="label mb-1.5 block">Dirección</label>
          <input v-model="form.direccion" class="input" />
        </div>
        <div>
          <label class="label mb-1.5 block">Estado</label>
          <select v-model="form.estado" class="input">
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </div>
        <div class="flex gap-3 justify-end pt-2">
          <button type="button" @click="modalOpen = false" class="btn-outline">Cancelar</button>
          <button type="submit" class="btn-primary" :disabled="saving">
            {{ saving ? 'Guardando...' : 'Guardar' }}
          </button>
        </div>
      </form>
    </BaseModal>

    <!-- Details Modal -->
    <BaseModal
      :open="detailsOpen"
      :title="selectedCliente?.nombre || ''"
      description="Detalles del cliente y vehículos asociados"
      @close="detailsOpen = false"
    >
      <div v-if="selectedCliente" class="space-y-4">
        <div class="grid grid-cols-2 gap-4 text-sm">
          <div><span class="text-muted-foreground">Empresa:</span> {{ selectedCliente.empresa || '—' }}</div>
          <div><span class="text-muted-foreground">Teléfono:</span> {{ selectedCliente.telefono || '—' }}</div>
          <div><span class="text-muted-foreground">Email:</span> {{ selectedCliente.email || '—' }}</div>
          <div><span class="text-muted-foreground">Dirección:</span> {{ selectedCliente.direccion || '—' }}</div>
        </div>
        <div class="pt-4 border-t">
          <h4 class="font-medium mb-3">Vehículos asociados ({{ selectedVehiculos.length }})</h4>
          <div v-if="selectedVehiculos.length === 0" class="text-sm text-muted-foreground">Sin vehículos asignados.</div>
          <div v-else class="space-y-2">
            <div v-for="v in selectedVehiculos" :key="v.id" class="flex items-center gap-3 rounded-md border p-3">
              <Car class="h-5 w-5 text-primary" />
              <div class="flex-1">
                <p class="font-medium text-sm">{{ v.matricula }}</p>
                <p class="text-xs text-muted-foreground">{{ v.marca }} {{ v.modelo }}</p>
              </div>
              <span class="badge" :class="{
                'bg-success/10 text-success': v.estado === 'activo',
                'bg-warning/10 text-warning': v.estado === 'mantenimiento',
                'bg-muted text-muted-foreground': v.estado === 'inactivo',
              }">{{ v.estado }}</span>
            </div>
          </div>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
