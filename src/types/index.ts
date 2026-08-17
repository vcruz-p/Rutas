export type UserRole = 'admin' | 'cliente'

export type ClienteEstado = 'activo' | 'inactivo'
export type VehiculoEstado = 'activo' | 'inactivo' | 'mantenimiento'
export type RutaEstado = 'pendiente' | 'en_progreso' | 'terminada' | 'cancelada'
export type TipoCombustible = 'gasolina' | 'diesel' | 'gas' | 'electrico' | 'hibrido'

export interface UserProfile {
  id: string
  email: string
  nombre: string | null
  role: UserRole
  cliente_id: string | null
  created_at: string
}

export interface Cliente {
  id: string
  nombre: string
  empresa: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  estado: ClienteEstado
  created_at: string
}

export interface Vehiculo {
  id: string
  cliente_id: string
  matricula: string
  marca: string | null
  modelo: string | null
  ano: number | null
  tipo_combustible: TipoCombustible
  capacidad_tanque: number
  km_x_litro: number
  precio_combustible_cup: number
  precio_combustible_usd: number
  gps_id: string | null
  estado: VehiculoEstado
  created_at: string
  cliente?: Cliente | null
}

export interface LatLng {
  lat: number
  lng: number
}

export interface Ruta {
  id: string
  cliente_id: string
  vehiculo_id: string
  nombre: string
  origen: string | null
  destino: string | null
  distancia_km: number
  tiempo_estimado: string | null
  estado: RutaEstado
  fecha_programada: string | null
  fecha_inicio: string | null
  fecha_fin: string | null
  coordenadas: number[][] | null
  origen_coords: LatLng | null
  destino_coords: LatLng | null
  created_at: string
  vehiculo?: Pick<Vehiculo, 'id' | 'matricula' | 'marca' | 'modelo'> | null
  cliente?: Pick<Cliente, 'id' | 'nombre' | 'empresa'> | null
}

export interface GpsPosition {
  id: string
  vehiculo_id: string
  latitud: number
  longitud: number
  velocidad: number
  direccion: string | null
  timestamp: string
}

export interface RutaTracking {
  id: string
  ruta_id: string
  vehiculo_id: string
  latitud: number
  longitud: number
  porcentaje_avance: number
  timestamp: string
}

export interface ConsumoCombustible {
  id: string
  ruta_id: string | null
  vehiculo_id: string
  cliente_id: string
  litros_consumidos: number
  costo_cup: number
  costo_usd: number
  km_recorridos: number
  created_at: string
  vehiculo?: Pick<Vehiculo, 'id' | 'matricula' | 'marca' | 'modelo'> | null
}

export interface GpsPositionWithVehicle extends GpsPosition {
  vehiculo?: Pick<Vehiculo, 'id' | 'matricula' | 'cliente_id'> & {
    cliente?: Pick<Cliente, 'id' | 'nombre'> | null
  } | null
}

export interface DashboardStats {
  clientesActivos: number
  vehiculosRegistrados: number
  vehiculosEnMovimiento: number
  vehiculosDetenidos: number
  rutasPendientes: number
  rutasCompletadas: number
  consumoTotalLitros: number
  costoTotalCup: number
  costoTotalUsd: number
}

export interface ConsumoCalculation {
  litrosConsumidos: number
  costoCup: number
  costoUsd: number
}
