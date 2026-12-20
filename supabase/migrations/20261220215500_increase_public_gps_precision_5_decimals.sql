-- Increase public.get_public_bus_locations() coordinate rounding from 3 to 5 decimal places
-- so smaller bus movements are visible on the passenger map.
-- Preserves function signature, active bus/trip filtering, SECURITY DEFINER,
-- empty search_path, and restricted anon execute permissions.

CREATE OR REPLACE FUNCTION public.get_public_bus_locations()
RETURNS TABLE (
  bus_id uuid,
  trip_id uuid,
  latitude double precision,
  longitude double precision,
  accuracy_m double precision,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    bl.bus_id,
    bl.trip_id,
    pg_catalog.round(bl.latitude::pg_catalog.numeric, 5)::double precision AS latitude,
    pg_catalog.round(bl.longitude::pg_catalog.numeric, 5)::double precision AS longitude,
    pg_catalog.round(bl.accuracy_m::pg_catalog.numeric, 0)::double precision AS accuracy_m,
    bl.updated_at
  FROM public.bus_locations AS bl
  INNER JOIN public.buses AS b
    ON b.id = bl.bus_id
   AND b.is_active = true
  INNER JOIN public.trips AS t
    ON t.id = bl.trip_id
   AND t.bus_id = bl.bus_id
   AND t.status = 'active';
$$;

REVOKE ALL ON FUNCTION public.get_public_bus_locations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_bus_locations() TO anon, authenticated;
