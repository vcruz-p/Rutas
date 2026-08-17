import { defineStore } from 'pinia'
import { supabase } from '@/services/supabase'
import type { Vehiculo, Cliente } from '@/types'

interface VehicleState {
  vehiculos: Vehiculo[]
  loading: boolean
  error: string | null
}

export const useVehicleStore = defineStore('vehicle', {
  state: (): VehicleState => ({
    vehiculos: [],
    loading: false,
    error: null,
  }),

  getters: {
    activeVehiculos: (state) => state.vehiculos.filter(v => v.estado === 'activo'),
    vehiculosByCliente: (state) => (clienteId: string) =>
      state.vehiculos.filter(v => v.cliente_id === clienteId),
  },

  actions: {
    async fetchVehiculos(clienteId?: string) {
      this.loading = true
      this.error = null
      let query = supabase
        .from('vehiculos')
        .select('*, cliente:cliente_id ( id, nombre, empresa )')
        .order('created_at', { ascending: false })
      if (clienteId) {
        query = query.eq('cliente_id', clienteId)
      }
      const { data, error } = await query
      if (error) {
        this.error = error.message
        this.loading = false
        throw error
      }
      this.vehiculos = data as unknown as Vehiculo[]
      this.loading = false
    },

    async createVehiculo(vehiculo: Omit<Vehiculo, 'id' | 'created_at' | 'cliente'>): Promise<Vehiculo> {
      const { data, error } = await supabase
        .from('vehiculos')
        .insert(vehiculo)
        .select('*, cliente:cliente_id ( id, nombre, empresa )')
        .single()
      if (error) throw error
      const newVehiculo = data as unknown as Vehiculo
      this.vehiculos.unshift(newVehiculo)
      return newVehiculo
    },

    async updateVehiculo(id: string, updates: Partial<Vehiculo>): Promise<void> {
      const { data, error } = await supabase
        .from('vehiculos')
        .update(updates)
        .eq('id', id)
        .select('*, cliente:cliente_id ( id, nombre, empresa )')
        .single()
      if (error) throw error
      const updated = data as unknown as Vehiculo
      const idx = this.vehiculos.findIndex(v => v.id === id)
      if (idx !== -1) this.vehiculos[idx] = updated
    },

    async deleteVehiculo(id: string): Promise<void> {
      const { error } = await supabase
        .from('vehiculos')
        .delete()
        .eq('id', id)
      if (error) throw error
      this.vehiculos = this.vehiculos.filter(v => v.id !== id)
    },

    async fetchClientes(): Promise<Cliente[]> {
      const { data, error } = await supabase
        .from('clientes')
        .select('*')
        .order('nombre', { ascending: true })
      if (error) throw error
      return data as Cliente[]
    },
  },
})
