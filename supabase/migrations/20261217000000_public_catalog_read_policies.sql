DO $migration$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'categories'
        AND policyname = 'Active categories visible'
    ) THEN
        EXECUTE $policy$
            CREATE POLICY "Active categories visible" ON public.categories
            FOR SELECT TO anon, authenticated
            USING (is_active = true)
        $policy$;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'product_variants'
        AND policyname = 'Active variants of public products visible'
    ) THEN
        EXECUTE $policy$
            CREATE POLICY "Active variants of public products visible" ON public.product_variants
            FOR SELECT TO anon, authenticated
            USING (
                is_active = true
                AND EXISTS (
                            SELECT 1 FROM public.products
                            WHERE products.id = product_variants.product_id
                            AND products.is_active = true
                            AND products.visibility = 'public'
                )
            )
        $policy$;
    END IF;
END;
$migration$;
