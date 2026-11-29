-- For a NEW copy of the site (white label): rename the game that migration 0001 seeds.
-- Run once in the new Supabase project's SQL editor, after all migrations. Edit the 4 values first.
UPDATE public.games
SET slug = 'valorant',
    name_en = 'Valorant',
    name_ar = 'فالورانت',
    default_team_size = 5
WHERE slug = 'crossfire-rage';
-- Check: SELECT * FROM public.games;
