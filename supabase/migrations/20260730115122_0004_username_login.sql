/*
# Username-based login

## Changes
1. Adds a `username` column (unique) to `users_profiles` so users can log in
   with a short username instead of their email.
2. Sets the existing admin user's username to `admin`.
3. Creates a `security definer` function `get_email_by_username` that maps a
   username to the corresponding auth email. This is callable by `anon`
   (unauthenticated) so the login screen can resolve the email before calling
   `signInWithPassword`. Supabase Auth fundamentally requires an email, so this
   function bridges username → email without exposing any other profile data.
4. Grants execute on the function to the `anon` and `authenticated` roles.

## Security
- The function only returns the email column, nothing else.
- Password verification still happens inside Supabase Auth — the username
  lookup merely resolves which auth account to authenticate against.
*/

alter table public.users_profiles
  add column if not exists username text;

create unique index if not exists idx_users_profiles_username
  on public.users_profiles (username)
  where username is not null;

update public.users_profiles
  set username = 'admin'
  where role = 'admin' and username is null;

create or replace function public.get_email_by_username(p_username text)
returns text
language sql
security definer
stable
as $$
  select email from public.users_profiles where username = p_username;
$$;

grant execute on function public.get_email_by_username(text) to anon, authenticated;
