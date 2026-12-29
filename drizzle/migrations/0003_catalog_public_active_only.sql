ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.catalog_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.catalog_items TO authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.catalog_items FROM anon;

DROP POLICY IF EXISTS catalog_items_anon_active_read
  ON public.catalog_items;
CREATE POLICY catalog_items_anon_active_read
  ON public.catalog_items
  FOR SELECT
  TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS catalog_items_anon_active_read_guard
  ON public.catalog_items;
CREATE POLICY catalog_items_anon_active_read_guard
  ON public.catalog_items
  AS RESTRICTIVE
  FOR SELECT
  TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS catalog_items_authenticated_active_read
  ON public.catalog_items;
CREATE POLICY catalog_items_authenticated_active_read
  ON public.catalog_items
  FOR SELECT
  TO authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS catalog_items_authenticated_read_guard
  ON public.catalog_items;
CREATE POLICY catalog_items_authenticated_read_guard
  ON public.catalog_items
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_owner());

DROP POLICY IF EXISTS catalog_items_owner_all
  ON public.catalog_items;
CREATE POLICY catalog_items_owner_all
  ON public.catalog_items
  FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS catalog_items_authenticated_insert_guard
  ON public.catalog_items;
CREATE POLICY catalog_items_authenticated_insert_guard
  ON public.catalog_items
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS catalog_items_authenticated_update_guard
  ON public.catalog_items;
CREATE POLICY catalog_items_authenticated_update_guard
  ON public.catalog_items
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS catalog_items_authenticated_delete_guard
  ON public.catalog_items;
CREATE POLICY catalog_items_authenticated_delete_guard
  ON public.catalog_items
  AS RESTRICTIVE
  FOR DELETE
  TO authenticated
  USING (public.is_owner());
