select id, email, role, username from public.users_profiles where email = 'admin@fleet.com';
select id, email, role, username from public.users_profiles where username = 'admin';
select id, email from auth.users where email = 'admin@fleet.com';
select id, matricula, cliente_id from public.vehiculos where matricula in ('P-123456','P-2345678');