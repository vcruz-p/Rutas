import { createClient } from '@supabase/supabase-js'

// Use environment variables from .env file
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://fsfsvnqhpwwewpyqafgo.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_nKhXbf_kBiOPoKrWRNBhMw_Qp23tf1b'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export interface UserProfile {
  id: string
  username: string
  role: 'admin' | 'client'
  full_name?: string
  created_at?: string
  updated_at?: string
}

export interface Vehicle {
  id?: string
  user_id?: string
  name: string
  consumption: number
  fuel_type: string
  tracker_id?: string | null
  phone_number?: string | null
  use_phone_gps?: boolean
  created_at?: string
}

export interface RouteHistory {
  id?: string
  user_id?: string
  vehicle_id?: string | null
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

// Auth functions
export async function signIn(username: string, password: string) {
  // First authenticate with Supabase auth using a placeholder email format
  // We'll use username@localhost as a workaround since we store username in metadata
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: `${username}@cubarouteplanner.com`,
    password
  })
  
  if (authError || !authData.user) {
    console.error('Sign in error:', authError)
    throw new Error('Usuario o contraseña incorrectos')
  }
  
  // Then verify the user profile exists and get the role
  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', authData.user.id)
    .single()
  
  if (profileError || !profile) {
    console.error('Profile lookup error:', profileError)
    await supabase.auth.signOut()
    throw new Error('Perfil de usuario no encontrado')
  }
  
  // Return both auth data and profile
  return {
    ...authData,
    profile
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) throw error
  return user
}

export async function getUserProfile(userId?: string): Promise<UserProfile | null> {
  const id = userId || (await getCurrentUser())?.id
  if (!id) return null
  
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', id)
    .single()
  
  if (error) {
    if (error.code === 'PGRST116') return null // Row not found
    throw error
  }
  return data
}

export async function updateUserProfile(updates: Partial<UserProfile>) {
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select()
    .single()
  
  if (error) throw error
  return data
}

// Admin functions - only accessible by admins
export async function getAllUsers(): Promise<UserProfile[]> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .order('created_at', { ascending: false })
  
  if (error) throw error
  return data
}

export async function updateUserRole(userId: string, role: 'admin' | 'client') {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ role, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select()
    .single()
  
  if (error) throw error
  return data
}

export async function deleteUser(userId: string) {
  // Note: This will cascade delete related data due to ON DELETE CASCADE
  const { error } = await supabase
    .from('user_profiles')
    .delete()
    .eq('id', userId)
  
  if (error) throw error
}

// Vehicle functions with user context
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

export async function saveVehicle(vehicle: Omit<Vehicle, 'id' | 'created_at'> & { id?: string }): Promise<Vehicle> {
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  const vehicleData = {
    ...vehicle,
    // Si es admin y no se especifica user_id, permitir que sea null (vehículo global)
    // Si es cliente, siempre asignar su user_id
    user_id: vehicle.user_id || (isAdmin ? null : user.id),
    updated_at: new Date().toISOString()
  }
  
  let result
  if (vehicle.id) {
    // Update existing - verificar permisos
    const existingVehicle = await supabase.from('vehicles').select('user_id').eq('id', vehicle.id).single()
    
    if (existingVehicle.data && !isAdmin && existingVehicle.data.user_id !== user.id) {
      throw new Error('No tienes permiso para editar este vehículo')
    }
    
    const { data, error } = await supabase
      .from('vehicles')
      .update(vehicleData)
      .eq('id', vehicle.id)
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
  
  return result
}

export async function deleteVehicle(id: string): Promise<void> {
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  // Si no es admin, verificar que el vehículo le pertenezca
  if (!isAdmin) {
    const vehicle = await supabase.from('vehicles').select('user_id').eq('id', id).single()
    if (vehicle.data && vehicle.data.user_id !== user.id) {
      throw new Error('No tienes permiso para eliminar este vehículo')
    }
  }
  
  const { error } = await supabase
    .from('vehicles')
    .delete()
    .eq('id', id)
  
  if (error) throw error
}

// Route history functions with user context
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
    waypoints: route.waypoints ? (typeof route.waypoints === 'string' ? JSON.parse(route.waypoints) : route.waypoints) : []
  }))
}

export async function saveRoute(routeData: Omit<RouteHistory, 'id' | 'created_at'> & { id?: string }): Promise<void> {
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  const route = {
    ...routeData,
    // Si es admin y no se especifica user_id, permitir que sea null (ruta global)
    // Si es cliente, siempre asignar su user_id
    user_id: routeData.user_id || (isAdmin ? null : user.id),
    waypoints: Array.isArray(routeData.waypoints) ? JSON.stringify(routeData.waypoints) : '[]'
  }
  
  if (routeData.id) {
    // Update existing - verificar permisos
    if (!isAdmin) {
      const existingRoute = await supabase.from('route_history').select('user_id').eq('id', routeData.id).single()
      if (existingRoute.data && existingRoute.data.user_id !== user.id) {
        throw new Error('No tienes permiso para editar esta ruta')
      }
    }
    
    const { error } = await supabase
      .from('route_history')
      .update(route)
      .eq('id', routeData.id)
    
    if (error) throw error
  } else {
    // Insert new
    const { error } = await supabase
      .from('route_history')
      .insert(route)
    
    if (error) throw error
  }
}

export async function deleteRoute(id: string): Promise<void> {
  const user = await getCurrentUser()
  if (!user) throw new Error('No authenticated user')
  
  // Verificar si el usuario es admin
  const profile = await getUserProfile(user.id)
  const isAdmin = profile?.role === 'admin'
  
  // Si no es admin, verificar que la ruta le pertenezca
  if (!isAdmin) {
    const route = await supabase.from('route_history').select('user_id').eq('id', id).single()
    if (route.data && route.data.user_id !== user.id) {
      throw new Error('No tienes permiso para eliminar esta ruta')
    }
  }
  
  const { error } = await supabase
    .from('route_history')
    .delete()
    .eq('id', id)
  
  if (error) throw error
}

// Helper to check if current user is admin
export async function isAdmin(): Promise<boolean> {
  try {
    const profile = await getUserProfile()
    return profile?.role === 'admin'
  } catch {
    return false
  }
}
