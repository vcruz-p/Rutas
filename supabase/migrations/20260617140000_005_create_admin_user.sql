-- Migration para crear usuario admin por defecto
-- Usuario: admin, Contraseña: admin

DO $$
DECLARE
  admin_user_id UUID;
BEGIN
  -- Verificar si ya existe el usuario admin
  IF NOT EXISTS (SELECT 1 FROM user_profiles WHERE username = 'admin') THEN
    -- Crear usuario en auth.users usando la función signup de Supabase
    -- Esto asegura que el id se genere correctamente y todos los triggers se ejecuten
    admin_user_id := (
      SELECT id FROM auth.users 
      WHERE email = 'admin@cubarouteplanner.com'
    );
    
    -- Si no existe, crearlo
    IF admin_user_id IS NULL THEN
      -- Insertar en auth.users dejando que PostgreSQL genere el UUID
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
    END IF;
    
    -- Crear perfil de usuario admin (si no existe)
    IF NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE id = admin_user_id) THEN
      INSERT INTO public.user_profiles (id, username, email, role, full_name)
      VALUES (
        admin_user_id,
        'admin',
        'admin@cubarouteplanner.com',
        'admin',
        'Administrador'
      );
    END IF;
  END IF;
END $$;
