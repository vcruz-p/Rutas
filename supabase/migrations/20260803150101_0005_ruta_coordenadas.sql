/*
# Add route coordinates column

## Changes
1. Adds `coordenadas` (jsonb) column to `rutas` table to store an array of
   [lat, lng] points that define the planned route path on the map.
2. Adds `origen_coords` and `destino_coords` (jsonb) columns to store the
   start and end coordinates as { lat, lng } objects.

## Security
- No RLS policy changes needed; existing policies on `rutas` already cover
  the new columns since they are on the same table.
*/

alter table public.rutas
  add column if not exists coordenadas jsonb,
  add column if not exists origen_coords jsonb,
  add column if not exists destino_coords jsonb;
