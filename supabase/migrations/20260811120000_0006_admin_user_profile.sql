/*
# Seed admin user profile

## Changes
1. Creates or updates the public.users_profiles row for the auth user with email
   admin@fleet.local, assigning the admin role and username 'admin'.
2. This migration is idempotent and safe to run more than once.

## Note
- The actual auth user must already exist in Supabase Auth.
- If you want to create the auth user too, use the existing Edge Function
  in supabase/functions/create-admin/index.ts.
*/

DO $$
DECLARE
  admin_user_id uuid;
BEGIN
  -- Buscar el usuario admin en auth.users
  SELECT id INTO admin_user_id
  FROM auth.users
  WHERE email = 'admin@fleet.com'
  LIMIT 1;

  -- Si existe, crear o actualizar su perfil
  IF admin_user_id IS NOT NULL THEN
    INSERT INTO public.users_profiles (id, email, nombre, role, username, created_at)
    VALUES (
      admin_user_id,
      'admin@fleet.com',
      'Administrador',
      'admin',
      'admin',
      now()
    )
    ON CONFLICT (id) DO UPDATE
    SET
      email = 'admin@fleet.com',
      nombre = 'Administrador',
      role = 'admin',
      username = 'admin'
    WHERE users_profiles.id = admin_user_id;
    
    RAISE NOTICE 'Admin user profile created/updated for ID: %', admin_user_id;
  ELSE
    RAISE WARNING 'Admin user with email admin@fleet.com not found in auth.users';
  END IF;
END $$;
