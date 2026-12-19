-- Allow authenticated drivers to read all trips (active and completed)
-- for their own assigned bus so UPDATE ... RETURNING succeeds when completing a trip.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trips'
      AND policyname = 'Assigned driver can read own bus trips'
  ) THEN
    CREATE POLICY "Assigned driver can read own bus trips"
      ON public.trips
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.buses AS b
          WHERE b.id = trips.bus_id
            AND b.driver_id = auth.uid()
            AND b.is_active = true
        )
      );
  END IF;
END
$$;
