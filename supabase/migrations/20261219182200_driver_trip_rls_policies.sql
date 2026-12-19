-- Non-destructive migration: Allow authenticated drivers to start and complete
-- trips only for their own assigned active bus in public.buses.

GRANT INSERT, UPDATE ON public.trips TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trips'
      AND policyname = 'Assigned driver can start trip for own bus'
  ) THEN
    CREATE POLICY "Assigned driver can start trip for own bus"
      ON public.trips
      FOR INSERT
      TO authenticated
      WITH CHECK (
        status = 'active'
        AND EXISTS (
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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trips'
      AND policyname = 'Assigned driver can complete active trip'
  ) THEN
    CREATE POLICY "Assigned driver can complete active trip"
      ON public.trips
      FOR UPDATE
      TO authenticated
      USING (
        status = 'active'
        AND EXISTS (
          SELECT 1
          FROM public.buses AS b
          WHERE b.id = trips.bus_id
            AND b.driver_id = auth.uid()
            AND b.is_active = true
        )
      )
      WITH CHECK (
        status = 'completed'
        AND ended_at IS NOT NULL
        AND EXISTS (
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
