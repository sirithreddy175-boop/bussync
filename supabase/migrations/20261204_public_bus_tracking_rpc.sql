-- Non-destructive migration: Public read access for active buses/trips
-- and a restricted RPC for rounded, 30-second-delayed passenger GPS locations.
-- Raw public.bus_locations remains inaccessible to anon users.

-- 1. Restrict anonymous SELECT on public.buses to non-sensitive columns only
-- (excludes driver_id so driver user UUIDs are not exposed to anon).
REVOKE SELECT ON public.buses FROM anon;
GRANT SELECT (id, bus_code, display_name, route_name, is_active)
  ON public.buses TO anon;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'buses'
      AND policyname = 'Public can read active buses'
  ) THEN
    CREATE POLICY "Public can read active buses"
      ON public.buses
      FOR SELECT
      TO anon
      USING (is_active = true);
  END IF;
END
$$;

-- 2. Restrict anonymous SELECT on public.trips to active trip columns
REVOKE SELECT ON public.trips FROM anon;
GRANT SELECT (id, bus_id, status, started_at, ended_at)
  ON public.trips TO anon;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trips'
      AND policyname = 'Public can read active trips'
  ) THEN
    CREATE POLICY "Public can read active trips"
      ON public.trips
      FOR SELECT
      TO anon
      USING (status = 'active');
  END IF;
END
$$;

-- 3. Restricted RPC returning rounded GPS coordinates with a genuine 30-second delay
-- for active buses and active trips only.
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
    pg_catalog.round(bl.latitude::pg_catalog.numeric, 3)::double precision AS latitude,
    pg_catalog.round(bl.longitude::pg_catalog.numeric, 3)::double precision AS longitude,
    pg_catalog.round(bl.accuracy_m::pg_catalog.numeric, 0)::double precision AS accuracy_m,
    bl.updated_at
  FROM public.bus_locations AS bl
  INNER JOIN public.buses AS b
    ON b.id = bl.bus_id
   AND b.is_active = true
  INNER JOIN public.trips AS t
    ON t.id = bl.trip_id
   AND t.bus_id = bl.bus_id
   AND t.status = 'active'
  WHERE bl.updated_at <= pg_catalog.now() - interval '30 seconds';
$$;

REVOKE ALL ON FUNCTION public.get_public_bus_locations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_bus_locations() TO anon, authenticated;
