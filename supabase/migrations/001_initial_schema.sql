-- Migración completa para Cuba Route Planner
-- Ejecutar en Supabase SQL Editor o con: supabase db push

-- ============================================
-- 1. Tabla de vehículos
-- ============================================
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  consumption DECIMAL(5,2) NOT NULL,
  fuel_type TEXT NOT NULL DEFAULT 'Gasolina',
  user_id UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 2. Tabla de historial de rutas
-- ============================================
CREATE TABLE IF NOT EXISTS route_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  vehicle_name TEXT,
  user_id UUID,
  origin_lat DECIMAL(10,7) NOT NULL,
  origin_lng DECIMAL(10,7) NOT NULL,
  origin_label TEXT,
  dest_lat DECIMAL(10,7) NOT NULL,
  dest_lng DECIMAL(10,7) NOT NULL,
  dest_label TEXT,
  waypoints JSONB,
  distance_km DECIMAL(10,2) NOT NULL,
  duration_seconds INTEGER NOT NULL,
  fuel_consumed DECIMAL(10,2) NOT NULL,
  fuel_price DECIMAL(10,2) NOT NULL,
  total_cost DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3. Tabla de perfiles de usuario
-- ============================================
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('admin', 'client')),
  full_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 4. Índices para mejorar rendimiento
-- ============================================
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON vehicles(user_id);
CREATE INDEX IF NOT EXISTS idx_route_history_user_id ON route_history(user_id);

-- ============================================
-- 5. Habilitar RLS en todas las tablas
-- ============================================
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 6. Políticas RLS para user_profiles
-- ============================================
DROP POLICY IF EXISTS "users_can_view_own_profile" ON user_profiles;
DROP POLICY IF EXISTS "admins_can_insert_profiles" ON user_profiles;
DROP POLICY IF EXISTS "users_can_update_own_profile" ON user_profiles;
DROP POLICY IF EXISTS "admins_can_delete_profiles" ON user_profiles;

CREATE POLICY "users_can_view_own_profile" ON user_profiles FOR SELECT 
  TO authenticated 
  USING (auth.uid() = id OR EXISTS (
    SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "admins_can_insert_profiles" ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "users_can_update_own_profile" ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR EXISTS (
    SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin'
  ))
  WITH CHECK (auth.uid() = id OR EXISTS (
    SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "admins_can_delete_profiles" ON user_profiles FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin'
  ));

-- ============================================
-- 7. Políticas RLS para vehicles
-- ============================================
DROP POLICY IF EXISTS "select_vehicles" ON vehicles;
DROP POLICY IF EXISTS "insert_vehicles" ON vehicles;
DROP POLICY IF EXISTS "update_vehicles" ON vehicles;
DROP POLICY IF EXISTS "delete_vehicles" ON vehicles;

CREATE POLICY "select_vehicles" ON vehicles FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

CREATE POLICY "insert_vehicles" ON vehicles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

CREATE POLICY "update_vehicles" ON vehicles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

CREATE POLICY "delete_vehicles" ON vehicles FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

-- ============================================
-- 8. Políticas RLS para route_history
-- ============================================
DROP POLICY IF EXISTS "select_routes" ON route_history;
DROP POLICY IF EXISTS "insert_routes" ON route_history;
DROP POLICY IF EXISTS "delete_routes" ON route_history;

CREATE POLICY "select_routes" ON route_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

CREATE POLICY "insert_routes" ON route_history FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

CREATE POLICY "delete_routes" ON route_history FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
    OR user_id = auth.uid()
    OR user_id IS NULL
  );

-- ============================================
-- 9. Función para crear perfil automáticamente
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, username, email, role, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'client'),
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para crear perfil automáticamente
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 10. Función para obtener el rol del usuario
-- ============================================
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role FROM user_profiles WHERE id = auth.uid();
  RETURN user_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 11. Datos iniciales - Vehículos por defecto
-- ============================================
INSERT INTO vehicles (name, consumption, fuel_type) VALUES
  ('Auto Compacto', 6.5, 'Gasolina'),
  ('Auto Sedan', 8.0, 'Gasolina'),
  ('SUV', 10.5, 'Gasolina'),
  ('Camioneta', 12.0, 'Diesel'),
  ('Motocicleta', 3.5, 'Gasolina'),
  ('Microbus', 14.0, 'Diesel')
ON CONFLICT DO NOTHING;

-- ============================================
-- 12. Crear usuario admin por defecto
-- Usuario: admin@cubarouteplanner.com
-- Contraseña: admin
-- ============================================
DO $$
DECLARE
  admin_user_id UUID;
BEGIN
  -- Verificar si ya existe el usuario admin
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'admin@cubarouteplanner.com') THEN
    -- Insertar en auth.users dejando que PostgreSQL genere el UUID automáticamente
    INSERT INTO auth.users (
      instance_id, 
      aud, 
      role, 
      email, 
      encrypted_password, 
      email_confirmed_at, 
      recovery_sent_at, 
      last_sign_in_at, 
      raw_app_meta_data, 
      raw_user_meta_data, 
      created_at, 
      updated_at, 
      confirmation_token, 
      email_change, 
      email_change_token_new, 
      recovery_token
    )
    VALUES (
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'admin@cubarouteplanner.com',
      crypt('admin', gen_salt('bf')),
      NOW(),
      NOW(),
      NOW(),
      '{"provider": "email", "providers": ["email"]}',
      '{"username": "admin", "role": "admin", "full_name": "Administrador"}',
      NOW(),
      NOW(),
      '',
      '',
      '',
      ''
    )
    RETURNING id INTO admin_user_id;
    
    -- El trigger handle_new_user creará automáticamente el perfil en user_profiles
  END IF;
END $$;
