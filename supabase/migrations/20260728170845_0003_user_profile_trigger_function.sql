/*
# Auto-create user profile on signup

## Changes
1. Creates a trigger function `handle_new_user()` that inserts a row into
   `users_profiles` whenever a new user signs up via Supabase Auth.
2. Attaches the trigger to `auth.users` on INSERT.
*/

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.users_profiles (id, email, nombre, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'cliente')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
