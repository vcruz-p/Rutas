import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}
  return Object.fromEntries(
    fs.readFileSync(filePath, 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [key, ...rest] = line.split('=')
        return [key.trim(), rest.join('=').trim()]
      })
  )
}

const envFile = path.resolve(process.cwd(), '.env')
const env = loadEnvFile(envFile)
const SUPABASE_URL = process.env.SUPABASE_URL ?? env.SUPABASE_URL ?? env.VITE_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Error: falta SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el entorno o en .env')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
const adminEmail = 'admin@fleet.com'
const adminPassword = 'Admin123!'
const adminUsername = 'admin'

async function main() {
  console.log('Iniciando seed de admin y vehículos...')

  let userId

  const { data: userList, error: listError } = await supabase.auth.admin.listUsers({ query: adminEmail })
  if (listError) {
    console.error('Error al listar usuarios:', listError.message)
    process.exit(1)
  }

  const existingUser = userList?.users?.find((user) => user.email === adminEmail)
  if (existingUser) {
    userId = existingUser.id
    console.log('Usuario admin ya existe:', userId)
  } else {
    const { data, error: createError } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { nombre: 'Administrador', role: 'admin' },
    })

    if (createError) {
      console.error('Error al crear usuario admin:', createError.message)
      process.exit(1)
    }

    userId = data.user.id
    console.log('Usuario admin creado:', userId)
  }

  const { error: profileError } = await supabase.from('users_profiles').upsert({
    id: userId,
    email: adminEmail,
    nombre: 'Administrador',
    role: 'admin',
    username: adminUsername,
  })

  if (profileError) {
    console.error('Error al insertar/actualizar users_profiles:', profileError.message)
    process.exit(1)
  }

  console.log('Perfil admin actualizado.')

  const { data: existingClient, error: clientError } = await supabase
    .from('clientes')
    .select('id')
    .eq('email', adminEmail)
    .maybeSingle()

  if (clientError) {
    console.error('Error al buscar cliente admin:', clientError.message)
    process.exit(1)
  }

  let clientId = existingClient?.id
  if (!clientId) {
    const { data: clientData, error: clientInsertError } = await supabase
      .from('clientes')
      .insert({
        nombre: 'Cliente Admin',
        empresa: 'Administración',
        telefono: '',
        email: adminEmail,
        direccion: '',
        estado: 'activo',
      })
      .select('id')
      .single()

    if (clientInsertError) {
      console.error('Error al insertar cliente admin:', clientInsertError.message)
      process.exit(1)
    }

    clientId = clientData.id
    console.log('Cliente admin creado:', clientId)
  } else {
    console.log('Cliente admin ya existe:', clientId)
  }

  const vehiclePlates = ['P-123456', 'P-2345678']
  const createdVehicles = []

  for (const matricula of vehiclePlates) {
    const { data: existingVehicle, error: vehicleQueryError } = await supabase
      .from('vehiculos')
      .select('id, matricula')
      .eq('matricula', matricula)
      .maybeSingle()

    if (vehicleQueryError) {
      console.error('Error al buscar vehículo', matricula, vehicleQueryError.message)
      process.exit(1)
    }

    if (existingVehicle) {
      console.log('Vehículo ya existe:', matricula)
      createdVehicles.push(existingVehicle)
      continue
    }

    const { data: newVehicle, error: vehicleInsertError } = await supabase
      .from('vehiculos')
      .insert({
        cliente_id: clientId,
        matricula,
        estado: 'activo',
      })
      .select('id, matricula')
      .single()

    if (vehicleInsertError) {
      console.error('Error al crear vehículo', matricula, vehicleInsertError.message)
      process.exit(1)
    }

    createdVehicles.push(newVehicle)
    console.log('Vehículo creado:', matricula)
  }

  console.log('Seed completada con éxito.')
  console.log({ userId, clientId, vehicles: createdVehicles })
}

main().catch((error) => {
  console.error('Error inesperado:', error)
  process.exit(1)
})
