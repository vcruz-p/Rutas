import { createPool, Pool, RowDataPacket, OkPacket } from 'mysql2/promise'

interface Vehicle {
  id?: number
  name: string
  consumption: number
  fuelType: string
  tracker_id?: string | null
  phone_number?: string | null
  use_phone_gps?: boolean
}

interface RouteHistory {
  id?: number
  vehicle_id?: number | null
  vehicle_name: string
  origin_lat: number
  origin_lng: number
  origin_label?: string | null
  dest_lat: number
  dest_lng: number
  dest_label?: string | null
  waypoints?: any[]
  distance_km: number
  duration_seconds: number
  fuel_consumed: number
  fuel_price: number
  total_cost: number
  created_at?: string
}

let pool: Pool | null = null
let poolInitializing = false

async function getPool(): Promise<Pool> {
  if (pool) return pool
  
  if (poolInitializing) {
    while (poolInitializing && !pool) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    if (pool) return pool
  }
  
  poolInitializing = true
  
  try {
    pool = createPool({
      host: '192.168.2.28',
      port: 3306,
      user: 'root',
      password: 'root',
      database: 'route_tracker',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    })
    
    console.log('Pool de MySQL inicializado correctamente')
    
    return pool
  } catch (error) {
    console.error('Error fatal al inicializar el pool de MySQL:', error)
    poolInitializing = false
    throw error
  } finally {
    poolInitializing = false
  }
}

export async function loadVehicles(): Promise<Vehicle[]> {
  const pool = await getPool()
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM vehicles ORDER BY created_at DESC')
  
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    consumption: row.consumption,
    fuelType: row.fuel_type,
    tracker_id: row.tracker_id,
    phone_number: row.phone_number,
    use_phone_gps: row.use_phone_gps === 1
  }))
}

export async function saveVehicle(vehicle: Vehicle): Promise<Vehicle & { id: number }> {
  const pool = await getPool()
  const [result] = await pool.query<OkPacket>(
    'INSERT INTO vehicles (name, consumption, fuel_type, tracker_id, phone_number, use_phone_gps) VALUES (?, ?, ?, ?, ?, ?)',
    [vehicle.name, vehicle.consumption, vehicle.fuelType, vehicle.tracker_id || null, vehicle.phone_number || null, vehicle.use_phone_gps ? 1 : 0]
  )
  
  const id = result.insertId
  const vehicleData = { ...vehicle, id } as Vehicle & { id: number }
  return vehicleData
}

export async function deleteVehicle(id: number): Promise<void> {
  const pool = await getPool()
  await pool.query('DELETE FROM vehicles WHERE id = ?', [id])
}

export async function loadRouteHistory(): Promise<RouteHistory[]> {
  const pool = await getPool()
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM route_history ORDER BY created_at DESC LIMIT 50')
  
  return rows.map(row => {
    const route: RouteHistory = {
      id: row.id,
      vehicle_id: row.vehicle_id,
      vehicle_name: row.vehicle_name,
      origin_lat: row.origin_lat,
      origin_lng: row.origin_lng,
      origin_label: row.origin_label,
      dest_lat: row.dest_lat,
      dest_lng: row.dest_lng,
      dest_label: row.dest_label,
      distance_km: row.distance_km,
      duration_seconds: row.duration_seconds,
      fuel_consumed: row.fuel_consumed,
      fuel_price: row.fuel_price,
      total_cost: row.total_cost,
      created_at: row.created_at
    }
    
    // Parse waypoints from JSON string
    if (row.waypoints) {
      try {
        route.waypoints = typeof row.waypoints === 'string' ? JSON.parse(row.waypoints) : row.waypoints
      } catch (e) {
        route.waypoints = []
      }
    }
    
    return route
  })
}

export async function saveRoute(routeData: RouteHistory): Promise<void> {
  const pool = await getPool()
  
  console.log('Guardando ruta:', routeData)
  
  // Validar datos requeridos
  if (!routeData.origin_lat || !routeData.origin_lng || !routeData.dest_lat || !routeData.dest_lng) {
    throw new Error('Datos de origen/destino inválidos')
  }
  
  if (typeof routeData.distance_km !== 'number' || routeData.distance_km <= 0) {
    throw new Error('Distancia inválida')
  }
  
  // Asegurar que waypoints sea un array válido antes de convertir a JSON
  const waypointsArray = Array.isArray(routeData.waypoints) ? routeData.waypoints : []
  const waypointsJson = JSON.stringify(waypointsArray)
  
  try {
    // Iniciar transacción explícita
    const connection = await pool.getConnection()
    
    try {
      await connection.beginTransaction()
      
      await connection.query(
        `INSERT INTO route_history (
          vehicle_id, vehicle_name, origin_lat, origin_lng, origin_label,
          dest_lat, dest_lng, dest_label, waypoints,
          distance_km, duration_seconds, fuel_consumed, fuel_price, total_cost
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          routeData.vehicle_id ?? null,
          routeData.vehicle_name,
          routeData.origin_lat,
          routeData.origin_lng,
          routeData.origin_label ?? null,
          routeData.dest_lat,
          routeData.dest_lng,
          routeData.dest_label ?? null,
          waypointsJson,
          routeData.distance_km,
          routeData.duration_seconds ?? 0,
          routeData.fuel_consumed ?? 0,
          routeData.fuel_price ?? 0,
          routeData.total_cost ?? 0
        ]
      )
      
      await connection.commit()
      console.log('Ruta guardada exitosamente')
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
  } catch (error) {
    console.error('Error al guardar la ruta:', error)
    throw error
  }
}

export async function deleteRoute(id: number): Promise<void> {
  const pool = await getPool()
  await pool.query('DELETE FROM route_history WHERE id = ?', [id])
}
