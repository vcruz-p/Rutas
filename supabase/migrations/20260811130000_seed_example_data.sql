/*
# Seed example data for FleetGPS

This migration inserts sample rows into the application tables.
It is idempotent and can be run multiple times without duplicating data.
It also seeds profiles when matching auth users already exist.
*/

-- 1. Seed sample cliente
WITH client AS (
  SELECT id FROM public.clientes WHERE email = 'cliente@fleet.com' LIMIT 1
)
INSERT INTO public.clientes (nombre, empresa, telefono, email, direccion, estado)
SELECT
  'Cliente Demo',
  'Demo Inc.',
  '+53 555 0000',
  'cliente@fleet.com',
  'Calle Falsa 123, La Habana',
  'activo'
WHERE NOT EXISTS (SELECT 1 FROM client);

-- 2. Seed sample vehicles
WITH client AS (
  SELECT id FROM public.clientes WHERE email = 'cliente@fleet.com' LIMIT 1
)
INSERT INTO public.vehiculos (cliente_id, matricula, marca, modelo, ano, tipo_combustible, estado)
SELECT client.id, 'P-123456', 'Toyota', 'Hilux', 2021, 'diesel', 'activo'
FROM client
WHERE NOT EXISTS (
  SELECT 1 FROM public.vehiculos WHERE matricula = 'P-123456'
);

WITH client AS (
  SELECT id FROM public.clientes WHERE email = 'cliente@fleet.com' LIMIT 1
)
INSERT INTO public.vehiculos (cliente_id, matricula, marca, modelo, ano, tipo_combustible, estado)
SELECT client.id, 'P-2345678', 'Hyundai', 'H100', 2022, 'gasolina', 'activo'
FROM client
WHERE NOT EXISTS (
  SELECT 1 FROM public.vehiculos WHERE matricula = 'P-2345678'
);

-- 3. Seed sample routes
WITH client AS (
  SELECT id FROM public.clientes WHERE email = 'cliente@fleet.com' LIMIT 1
),
vehicle1 AS (
  SELECT id FROM public.vehiculos WHERE matricula = 'P-123456' LIMIT 1
),
vehicle2 AS (
  SELECT id FROM public.vehiculos WHERE matricula = 'P-2345678' LIMIT 1
)
INSERT INTO public.rutas (cliente_id, vehiculo_id, nombre, origen, destino, distancia_km, tiempo_estimado, estado, fecha_programada)
SELECT client.id, vehicle1.id, 'Reparto Centro', 'Almacén Central', 'Playa', 18.5, '45 minutos', 'pendiente', now() + interval '2 hours'
FROM client, vehicle1
WHERE NOT EXISTS (
  SELECT 1 FROM public.rutas
  WHERE cliente_id = client.id
    AND vehiculo_id = vehicle1.id
    AND nombre = 'Reparto Centro'
);

WITH client AS (
  SELECT id FROM public.clientes WHERE email = 'cliente@fleet.com' LIMIT 1
),
vehicle2 AS (
  SELECT id FROM public.vehiculos WHERE matricula = 'P-2345678' LIMIT 1
)
INSERT INTO public.rutas (cliente_id, vehiculo_id, nombre, origen, destino, distancia_km, tiempo_estimado, estado, fecha_programada)
SELECT client.id, vehicle2.id, 'Servicio de Entrega', 'Depósito Norte', 'Centro Histórico', 25.0, '1 hora', 'pendiente', now() + interval '3 hours'
FROM client, vehicle2
WHERE NOT EXISTS (
  SELECT 1 FROM public.rutas
  WHERE cliente_id = client.id
    AND vehiculo_id = vehicle2.id
    AND nombre = 'Servicio de Entrega'
);

-- 4. Seed sample GPS positions
WITH v1 AS (
  SELECT id FROM public.vehiculos WHERE matricula = 'P-123456' LIMIT 1
)
INSERT INTO public.gps_positions (vehiculo_id, latitud, longitud, velocidad, direccion)
SELECT v1.id, 23.11359, -82.36659, 32, 'Noreste'
FROM v1
WHERE NOT EXISTS (
  SELECT 1 FROM public.gps_positions
  WHERE vehiculo_id = v1.id
    AND latitud = 23.11359
    AND longitud = -82.36659
    AND velocidad = 32
    AND direccion = 'Noreste'
);

WITH v2 AS (
  SELECT id FROM public.vehiculos WHERE matricula = 'P-2345678' LIMIT 1
)
INSERT INTO public.gps_positions (vehiculo_id, latitud, longitud, velocidad, direccion)
SELECT v2.id, 23.13709, -82.35119, 14, 'Oeste'
FROM v2
WHERE NOT EXISTS (
  SELECT 1 FROM public.gps_positions
  WHERE vehiculo_id = v2.id
    AND latitud = 23.13709
    AND longitud = -82.35119
    AND velocidad = 14
    AND direccion = 'Oeste'
);

-- 5. Seed sample route tracking
WITH route1 AS (
  SELECT id, vehiculo_id FROM public.rutas WHERE nombre = 'Reparto Centro' LIMIT 1
)
INSERT INTO public.ruta_tracking (ruta_id, vehiculo_id, latitud, longitud, porcentaje_avance)
SELECT route1.id, route1.vehiculo_id, 23.11800, -82.36700, 25
FROM route1
WHERE NOT EXISTS (
  SELECT 1 FROM public.ruta_tracking
  WHERE ruta_id = route1.id
    AND vehiculo_id = route1.vehiculo_id
    AND latitud = 23.11800
    AND longitud = -82.36700
    AND porcentaje_avance = 25
);

-- 6. Seed sample fuel consumption
WITH route1 AS (
  SELECT id, cliente_id, vehiculo_id FROM public.rutas WHERE nombre = 'Reparto Centro' LIMIT 1
)
INSERT INTO public.consumo_combustible (ruta_id, vehiculo_id, cliente_id, litros_consumidos, costo_cup, costo_usd, km_recorridos)
SELECT route1.id, route1.vehiculo_id, route1.cliente_id, 4.8, 1200, 11.5, 18.5
FROM route1
WHERE NOT EXISTS (
  SELECT 1 FROM public.consumo_combustible
  WHERE ruta_id = route1.id
    AND vehiculo_id = route1.vehiculo_id
    AND cliente_id = route1.cliente_id
);

-- 7. Seed admin and demo profiles when auth users exist
WITH admin_user AS (
  SELECT id, email FROM auth.users WHERE email = 'admin@fleet.com' LIMIT 1
)
INSERT INTO public.users_profiles (id, email, nombre, role, username)
SELECT id, email, 'Administrador', 'admin', 'admin'
FROM admin_user
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email,
    nombre = EXCLUDED.nombre,
    role = EXCLUDED.role,
    username = EXCLUDED.username;

WITH demo_user AS (
  SELECT id, email FROM auth.users WHERE email = 'cliente@fleet.com' LIMIT 1
),
client AS (
  SELECT id FROM public.clientes WHERE email = 'cliente@fleet.com' LIMIT 1
)
INSERT INTO public.users_profiles (id, email, nombre, role, username, cliente_id)
SELECT demo_user.id, demo_user.email, 'Cliente Demo', 'cliente', 'cliente1', client.id
FROM demo_user, client
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email,
    nombre = EXCLUDED.nombre,
    role = EXCLUDED.role,
    username = EXCLUDED.username,
    cliente_id = EXCLUDED.cliente_id;
