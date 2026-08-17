import { supabase } from './supabase'
import type { GpsPosition, GpsPositionWithVehicle } from '@/types'

export async function fetchLatestGpsPositions(): Promise<GpsPositionWithVehicle[]> {
  const { data, error } = await supabase
    .from('gps_positions')
    .select(`
      *,
      vehiculo:vehiculo_id (
        id, matricula, cliente_id,
        cliente:cliente_id ( id, nombre )
      )
    `)
    .order('timestamp', { ascending: false })
    .limit(100)

  if (error) throw error

  const seen = new Set<string>()
  const latest: GpsPositionWithVehicle[] = []
  for (const row of (data || []) as unknown as GpsPositionWithVehicle[]) {
    if (!seen.has(row.vehiculo_id)) {
      seen.add(row.vehiculo_id)
      latest.push(row)
    }
  }
  return latest
}

export async function insertGpsPosition(
  position: Omit<GpsPosition, 'id' | 'timestamp'>
): Promise<GpsPosition | null> {
  const { data, error } = await supabase
    .from('gps_positions')
    .insert(position)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function fetchGpsLog(limit = 30): Promise<GpsPositionWithVehicle[]> {
  const { data, error } = await supabase
    .from('gps_positions')
    .select(`
      id, vehiculo_id, latitud, longitud, velocidad, timestamp,
      vehiculo:vehiculo_id ( id, matricula )
    `)
    .order('timestamp', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data || []) as unknown as GpsPositionWithVehicle[]
}

export function subscribeToGpsPositions(
  callback: (payload: { eventType: string; newData: GpsPositionWithVehicle | null; oldData: GpsPositionWithVehicle | null }) => void
) {
  const channel = supabase
    .channel('gps_positions_changes')
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'gps_positions' },
      (payload) => {
        callback({
          eventType: payload.eventType,
          newData: (payload.new as GpsPositionWithVehicle) || null,
          oldData: (payload.old as GpsPositionWithVehicle) || null,
        })
      }
    )
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}
