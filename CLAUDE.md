# CLAUDE.md: project notes for AI assistants

Read README.md first, then docs/NEW_COPY_SETUP.md for brand and new-copy work.

## What this is
A Next.js 16 + Supabase tournament site. FFA rooms, groups, multi-stage, SD teams, 1v1 duels (Sniper variant), BO1/BO3, check-in. Arabic RTL and English. White-label: identity comes from `src/brand/`.

## Rules
- Work on a feature branch. Never merge to the default branch or deploy to production without an explicit instruction from the owner.
- Preview only. Check the Vercel status of every push before reporting.
- Fake data only in tests. Delete every test user, team and tournament afterwards. Never touch real tournaments, real users or other projects.
- No secrets in files, commits, logs or messages. `.env.local` is git-ignored. The service role key is server only.
- Do not create Supabase, Vercel, domain or Discord resources without the owner's approval. A new copy always gets its own.
- Keep the repo public, so double-check nothing sensitive is committed.

## Identity and design
- Never hardcode brand colors, names, links or image paths. Use `BRAND` from `@/brand` and the `brand-*` Tailwind classes (`bg-brand-accent`, `text-brand-ink`, `bg-brand-surface`, `bg-brand-bg`, `bg-brand-elevated`, `text-brand-gold`) or CSS variables (`--accent-primary`, `--accent-rgb`).
- Rage look: lime #e5ed43 on #0d0e10. Gold is for prizes only. Keep the PREVIEW banner while it is a preview.
- Texts live in `src/lib/i18n/dictionaries.ts` (use `{brand}`, `{game}`, `{wordmark}`, `{account}`) or inline with `tr(locale, ar, en)`. Every user-visible text needs Arabic and English. Placeholder content (points, dates, prizes) must be marked as placeholder in the UI.

## Data and logic
- All business rules live in Postgres RPCs and RLS in `supabase/migrations/`. Add a new numbered migration for any change. Never edit an applied migration.
- Final standing sums points and kills across all stages.
- Duels reuse the team bracket code through `stages.participant_mode = 'solo'`. BO1/BO3 live in `stages.semi_best_of` and `stages.final_best_of`. FFA draws are private by RLS, knockout brackets are public.
- Tournament delete order (FKs): match_results, match_participants, stage_qualifications, group_participants, matches, groups, stages, tournament_admins, tournament_scoring_rules, prize_rewards and prize_pools, bonuses, issues, checkins, registrations, tournaments.
- The Discord bot is in `bot/` (separate Node program) with site routes in `src/app/api/bot/*` and `src/lib/bot/*`. Its identity comes from `BRAND_NAME` and `BOT_COMMAND` in the bot env. Bot secrets and the service role key stay in env only. Do not point a bot at another copy's site.

## Commands
`npm run dev`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Reporting style
The owner reads short, plain Egyptian Arabic. Avoid technical words, show screenshots for visual changes, and compare to GB Arena when it helps.
