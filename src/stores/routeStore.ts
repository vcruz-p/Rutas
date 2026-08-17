import { defineStore } from 'pinia'
import { supabase } from '@/services/supabase'
import type { Ruta, ConsumoCombustible, Vehiculo } from '@/types'
import { calculateConsumo } from '@/services/consumoService'

interface RouteState {
  rutas: Ruta[]
  consumos: ConsumoCombustible[]
  loading: boolean
  error: string | null
}

export const useRouteStore = defineStore('route', {
  state: (): RouteState => ({
    rutas: [],
    consumos: [],
    loading: false,
    error: null,
  }),

  getters: {
    rutasPendientes: (state) => state.rutas.filter(r => r.estado === 'pendiente'),
    rutasEnProgreso: (state) => state.rutas.filter(r => r.estado === 'en_progreso'),
    rutasTerminadas: (state) => state.rutas.filter(r => r.estado === 'terminada'),
    rutasCanceladas: (state) => state.rutas.filter(r => r.estado === 'cancelada'),
  },

  actions: {
    async fetchRutas(filters?: { clienteId?: string; vehiculoId?: string; estado?: string }) {
      this.loading = true
      this.error = null
      let query = supabase
        .from('rutas')
        .select(`
          *,
          vehiculo:vehiculo_id ( id, matricula, marca, modelo ),
          cliente:cliente_id ( id, nombre, empresa )
        `)
        .order('created_at', { ascending: false })
      if (filters?.clienteId) query = query.eq('cliente_id', filters.clienteId)
      if (filters?.vehiculoId) query = query.eq('vehiculo_id', filters.vehiculoId)
      if (filters?.estado) query = query.eq('estado', filters.estado)
      const { data, error } = await query
      if (error) {
        this.error = error.message
        this.loading = false
        throw error
      }
      this.rutas = data as unknown as Ruta[]
      this.loading = false
    },

    async createRuta(ruta: Omit<Ruta, 'id' | 'created_at' | 'vehiculo' | 'cliente'>): Promise<Ruta> {
      const { data, error } = await supabase
        .from('rutas')
        .insert(ruta)
        .select(`
          *,
          vehiculo:vehiculo_id ( id, matricula, marca, modelo ),
          cliente:cliente_id ( id, nombre, empresa )
        `)
        .single()
      if (error) throw error
      const newRuta = data as unknown as Ruta
      this.rutas.unshift(newRuta)
      return newRuta
    },

    async updateRuta(id: string, updates: Partial<Ruta>): Promise<void> {
      const { data, error } = await supabase
        .from('rutas')
        .update(updates)
        .eq('id', id)
        .select(`
          *,
          vehiculo:vehiculo_id ( id, matricula, marca, modelo ),
          cliente:cliente_id ( id, nombre, empresa )
        `)
        .single()
      if (error) throw error
      const updated = data as unknown as Ruta
      const idx = this.rutas.findIndex(r => r.id === id)
      if (idx !== -1) this.rutas[idx] = updated
    },

    async deleteRuta(id: string): Promise<void> {
      const { error } = await supabase
        .from('rutas')
        .delete()
        .eq('id', id)
      if (error) throw error
      this.rutas = this.rutas.filter(r => r.id !== id)
    },

    async completeRuta(rutaId: string, vehiculo: Vehiculo, kmRecorridos: number): Promise<void> {
      const calc = calculateConsumo(kmRecorridos, vehiculo)
      await this.updateRuta(rutaId, {
        estado: 'terminada',
        fecha_fin: new Date().toISOString(),
      })
      const { error } = await supabase
        .from('consumo_combustible')
        .insert({
          ruta_id: rutaId,
          vehiculo_id: vehiculo.id,
          cliente_id: vehiculo.cliente_id,
          litros_consumidos: calc.litrosConsumidos,
          costo_cup: calc.costoCup,
          costo_usd: calc.costoUsd,
          km_recorridos: kmRecorridos,
        })
      if (error) throw error
    },

    async fetchConsumos(clienteId?: string) {
      let query = supabase
        .from('consumo_combustible')
        .select(`
          *,
          vehiculo:vehiculo_id ( id, matricula, marca, modelo )
        `)
        .order('created_at', { ascending: false })
      if (clienteId) query = query.eq('cliente_id', clienteId)
      const { data, error } = await query
      if (error) throw error
      this.consumos = data as unknown as ConsumoCombustible[]
    },
  },
})
