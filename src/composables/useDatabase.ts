import { supabase, Vehicle, RouteHistory } from './useAuth'

export async function loadVehicles(userId?: string): Promise<Vehicle[]> {
  let query = supabase.from('vehicles').select('*')
  
  // If userId is provided and user is not admin, filter by user_id
  if (userId) {
    query = query.eq('user_id', userId)
  }
  
  query = query.order('created_at', { ascending: false })
  
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function saveVehicle(vehicle: Omit<Vehicle, 'id' | 'created_at'> & { id?: number }): Promise<Vehicle & { id: number }> {
  // Convert number id to string if present for Supabase compatibility
  const vehicleData = {
    name: vehicle.name,
    consumption: vehicle.consumption,
    fuel_type: vehicle.fuelType,
    tracker_id: vehicle.tracker_id || null,
    phone_number: vehicle.phone_number || null,
    use_phone_gps: vehicle.use_phone_gps ?? false
  } as any
  
  let result
  if (vehicle.id) {
    // Update existing - convert id to string for Supabase
    const { data, error } = await supabase
      .from('vehicles')
      .update({
        ...vehicleData,
        updated_at: new Date().toISOString()
      })
      .eq('id', String(vehicle.id))
      .select()
      .single()
    
    if (error) throw error
    result = data
  } else {
    // Insert new - will get user_id from auth context in useAuth
    const { data, error } = await supabase
      .from('vehicles')
      .insert(vehicleData)
      .select()
      .single()
    
    if (error) throw error
    result = data
  }
  
  // Convert string id back to number for compatibility with existing code
  return { ...result, id: Number(result.id) } as Vehicle & { id: number }
}

export async function deleteVehicle(id: number): Promise<void> {
  const { error } = await supabase
    .from('vehicles')
    .delete()
    .eq('id', String(id))
  
  if (error) throw error
}

export async function loadRouteHistory(userId?: string): Promise<RouteHistory[]> {
  let query = supabase.from('route_history').select('*')
  
  // If userId is provided, filter by user_id
  if (userId) {
    query = query.eq('user_id', userId)
  }
  
  query = query.order('created_at', { ascending: false }).limit(50)
  
  const { data, error } = await query
  if (error) throw error
  
  // Parse waypoints from JSON
  return (data || []).map(route => ({
    ...route,
    id: Number(route.id),
    vehicle_id: route.vehicle_id ? Number(route.vehicle_id) : null,
    waypoints: route.waypoints ? (typeof route.waypoints === 'string' ? JSON.parse(route.waypoints) : route.waypoints) : []
  }))
}

export async function saveRoute(routeData: Omit<RouteHistory, 'id' | 'created_at'> & { id?: number }): Promise<void> {
  const route = {
    vehicle_id: routeData.vehicle_id ? String(routeData.vehicle_id) : null,
    vehicle_name: routeData.vehicle_name,
    origin_lat: routeData.origin_lat,
    origin_lng: routeData.origin_lng,
    origin_label: routeData.origin_label ?? null,
    dest_lat: routeData.dest_lat,
    dest_lng: routeData.dest_lng,
    dest_label: routeData.dest_label ?? null,
    waypoints: Array.isArray(routeData.waypoints) ? JSON.stringify(routeData.waypoints) : '[]',
    distance_km: routeData.distance_km,
    duration_seconds: routeData.duration_seconds ?? 0,
    fuel_consumed: routeData.fuel_consumed ?? 0,
    fuel_price: routeData.fuel_price ?? 0,
    total_cost: routeData.total_cost ?? 0
  }
  
  if (routeData.id) {
    // Update existing - convert id to string for Supabase
    const { error } = await supabase
      .from('route_history')
      .update(route)
      .eq('id', String(routeData.id))
    
    if (error) throw error
  } else {
    // Insert new
    const { error } = await supabase
      .from('route_history')
      .insert(route)
    
    if (error) throw error
  }
}

export async function deleteRoute(id: number): Promise<void> {
  const { error } = await supabase
    .from('route_history')
    .delete()
    .eq('id', String(id))
  
  if (error) throw error
}
