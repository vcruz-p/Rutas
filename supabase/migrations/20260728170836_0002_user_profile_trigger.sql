/*
# Auto-create user profile on signup + seed admin user

## Changes
1. Creates a trigger function `handle_new_user()` that inserts a row into
   `users_profiles` whenever a new user signs up via Supabase Auth.
   The profile defaults to role = 'cliente' and cliente_id = null.
2. Attaches the trigger to `auth.users` on INSERT.
3. Seeds a demo admin account by creating an auth user with email
   admin@fleet.local and role = 'admin' in users_profiles.

## Notes
1. The trigger runs AFTER INSERT on auth.users so the profile is created
   automatically — the frontend does not need to insert it manually.
2. For admin users, the role must be set manually in users_profiles after
   signup, OR seeded directly (as done here for the demo admin).
*/
