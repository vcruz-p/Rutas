import { supabase, Vehicle, RouteHistory, getUserProfile, getCurrentUser } from './useAuth'

export async function loadVehicles(userId?: string): Promise<Vehicle[]> {
  let query = supabase.from('vehicles').select('*')
  
  // Si userId es proporcionado, filtrar por user_id (para clientes)
  // Si no se proporciona userId, el admin ve todos los vehículos
  if (userId) {
    query = query.eq('user_id', userId)
  }
  
  query = query.order('created_at', { ascending: false })
  
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function saveVehicle(vehicle: Omit<Vehicle, 'id' | 'created_at'> & { id?: number }): Promise<Vehicle & { id: number }> {
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  // Convert number id to string if present for Supabase compatibility
  const vehicleData = {
    name: vehicle.name,
    consumption: vehicle.consumption,
    fuel_type: vehicle.fuelType,
    tracker_id: vehicle.tracker_id || null,
    phone_number: vehicle.phone_number || null,
    use_phone_gps: vehicle.use_phone_gps ?? false,
    // Si es admin y no se especifica user_id, permitir que sea null (vehículo global)
    // Si es cliente, siempre asignar su user_id
    user_id: vehicle.user_id || (isAdmin ? null : user.id)
  } as any
  
  let result
  if (vehicle.id) {
    // Update existing - verificar permisos
    const existingVehicle = await supabase.from('vehicles').select('user_id').eq('id', String(vehicle.id)).single()
    
    if (existingVehicle.data && !isAdmin && existingVehicle.data.user_id !== user.id) {
      throw new Error('No tienes permiso para editar este vehículo')
    }
    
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
    // Insert new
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
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  // Si no es admin, verificar que el vehículo le pertenezca
  if (!isAdmin) {
    const vehicle = await supabase.from('vehicles').select('user_id').eq('id', String(id)).single()
    if (vehicle.data && vehicle.data.user_id !== user.id) {
      throw new Error('No tienes permiso para eliminar este vehículo')
    }
  }
  
  const { error } = await supabase
    .from('vehicles')
    .delete()
    .eq('id', String(id))
  
  if (error) throw error
}

export async function loadRouteHistory(userId?: string): Promise<RouteHistory[]> {
  let query = supabase.from('route_history').select('*')
  
  // Si userId es proporcionado, filtrar por user_id (para clientes)
  // Si no se proporciona userId, el admin ve todo el historial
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
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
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
    total_cost: routeData.total_cost ?? 0,
    // Si es admin y no se especifica user_id, permitir que sea null (ruta global)
    // Si es cliente, siempre asignar su user_id
    user_id: routeData.user_id || (isAdmin ? null : user.id)
  }
  
  if (routeData.id) {
    // Update existing - verificar permisos
    if (!isAdmin) {
      const existingRoute = await supabase.from('route_history').select('user_id').eq('id', String(routeData.id)).single()
      if (existingRoute.data && existingRoute.data.user_id !== user.id) {
        throw new Error('No tienes permiso para editar esta ruta')
      }
    }
    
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
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  // Si no es admin, verificar que la ruta le pertenezca
  if (!isAdmin) {
    const route = await supabase.from('route_history').select('user_id').eq('id', String(id)).single()
    if (route.data && route.data.user_id !== user.id) {
      throw new Error('No tienes permiso para eliminar esta ruta')
    }
  }
  
  const { error } = await supabase
    .from('route_history')
    .delete()
    .eq('id', String(id))
  
  if (error) throw error
}
