# Tournament platform (RAGE Tournaments, white-label ready)

An esports tournament site: players sign up, register, check in and follow live standings and brackets. Organizers run everything from an admin console. Arabic (RTL) and English. One codebase can run many differently branded copies: each copy has its own brand file, database, Vercel project, Discord bot and domain.

> Status: preview builds only. Branch `feat/white-label-brand-config` (built on `feat/home-redesign-broadcast`, with the Discord bot merged in). Nothing here is merged to the default branch or in production.
> Quick links: [new copy guide](docs/NEW_COPY_SETUP.md), [project notes for AI assistants](CLAUDE.md), other docs in `docs/`.

## ملخص سريع بالعربي
- الموقع: Next.js (واجهة + سيرفر في نفس المشروع) وقاعدة البيانات Supabase (Postgres + دخول المستخدمين + صلاحيات). مفيش سيرفر باك منفصل: المنطق كله دوال SQL في قاعدة البيانات، والموقع بينادي عليها.
- البوت (اختياري): برنامج Node منفصل بيقرا سكرين شوت النتايج من ديسكورد، وموجود في فولدر `bot/` (اتدمج في الفرع ده). اسم البوت وأمره بيتغيروا من `BRAND_NAME` و`BOT_COMMAND`.
- هوية الموقع (الاسم، اللوجو، الألوان، اللينكات، اللعبة): ملف واحد `src/brand/<اسم>.ts`، والصور في `public/brand`. الجدول الكامل في `docs/NEW_COPY_SETUP.md`.
- التشغيل المحلي: `npm install` ثم انسخ `.env.example` إلى `.env.local` واكتب مفاتيح Supabase ثم `npm run dev`.
- أي نسخة جديدة محتاجة: Supabase جديد، Vercel جديد، دومين، وبوت ديسكورد لو عايز. ومحدش يفتح حاجة منهم من غير موافقة صاحب المشروع.

## What you need
| Need | Why |
| --- | --- |
| Node.js 20.9 or newer (22 works) and npm | Next.js 16 and the tooling |
| A Supabase project | Database, login, row-level security, storage |
| A Vercel project (or any Node host) | Runs the Next.js site |
| A Discord application (optional) | Only for the results bot |
| A domain (optional) | Public address of one copy |

No keys are stored in the repo. `.env.example` has placeholders only. `.env.local` is git-ignored.

## How it is built (frontend and backend)
There is one Next.js app. There is no separate backend server.
- **Frontend**: Next.js 16 App Router, React 19, Tailwind CSS 4, `motion` for animation. Pages live in `src/app/[locale]/...`, components in `src/components/`.
- **Server side of the site**: server components, server actions (`src/app/[locale]/admin/actions.ts`) and two API routes: `/api/bracket` (public bracket data) and `/api/card` (shareable result image). `src/middleware.ts` refreshes the Supabase session.
- **Backend logic**: Postgres functions (RPCs) and row-level security in `supabase/migrations/`. Admin actions call RPCs that check the caller's role in the database, so the browser can never skip a rule.
- **Engine helpers** (`src/lib/engine/`): FFA rooms, groups, knockout bracket, seeding and tie-breakers, covered by unit tests.
- **i18n**: `src/lib/i18n/dictionaries.ts` (Arabic and English texts, with `{brand}`, `{game}`, `{wordmark}`, `{account}` placeholders filled from the brand file).

Packages (installed by `npm install`): next, react, react-dom, @supabase/ssr, @supabase/supabase-js, motion, zod. Dev: typescript, tailwindcss and @tailwindcss/postcss, eslint and eslint-config-next, vitest, @types/*. The bot has its own `package.json` (discord.js 14, tsx, typescript).

## Environment variables (site)
| Name | Where | Meaning |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | site | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | site | Public anon key (safe in the browser, protected by RLS) |
| `NEXT_PUBLIC_SITE_URL` | site | Public address of this copy, no trailing slash |
| `NEXT_PUBLIC_BRAND` | site | Brand file to use: `rage` (default) or your own id |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Needed only by the bot routes. Never in the browser, never in a file in git |
| `BOT_SHARED_SECRET`, `BOT_OWNER_DISCORD_ID`, `VISION_PROVIDER`, `VISION_MODEL`, `GEMINI_API_KEY` or `OPENAI_API_KEY` | server only | Bot only, see the bot section |

## Run it locally, step by step
1. Install Node 20.9+ and run `npm install`.
2. In Supabase, create a project. Open the SQL editor and run every file in `supabase/migrations/` in file-name order (the numbering has gaps, that is fine; the bot migrations 0019, 0021, 0024 and 0060 are included).
3. Run `supabase/scripts/new_copy_game.sql` only for a copy of another game. For Rage, the seeded game is already CrossFire - RAGE.
4. `cp .env.example .env.local` and fill the Supabase URL and anon key. Optionally add `NEXT_PUBLIC_BRAND=sample` to see the rebranded sample.
5. `npm run dev` and open http://localhost:3000 (it redirects to the default language).
6. Sign up on the site, then make yourself organizer by editing the email in `supabase/scripts/promote_organizer.sql` and running it in the SQL editor.
7. Open `/ar/admin` or `/en/admin`, create a tournament, and try the flow with fake accounts. Delete test data afterwards.

Checks before pushing: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Make it look like another server (identity)
- **Brand file**: `src/brand/rage.ts` is the live look. Copy `src/brand/sample.ts` to a new file, edit it, register it in `src/brand/index.ts`, and set `NEXT_PUBLIC_BRAND`.
- It controls: name, top-bar word, tagline, registration code prefix, colors, links (website, Discord, Facebook), game name, which tournament types are on, and languages.
- **Images** (all in `public/brand/`, favicon in `public/`): wide logo, optional top-bar logo, hero and default cover, share image, favicon. Sizes and where each shows are in the table in `docs/NEW_COPY_SETUP.md`. Tournament covers, team logos and player avatars are uploaded inside the site, not in code.
- Colors reach the whole UI through CSS variables written by `src/brand/index.ts`. Do not hardcode hex colors in components: use `bg-brand-accent`, `text-brand-ink` and the other `brand-*` classes.

## The systems (what the site can run)
**Tournament types** (chosen when creating a tournament, `/admin/new`):
- **FFA (solo, rooms)**: players are split into rooms (groups). In each room match, the organizer enters placement and kills. Points = placement points + kills points from the scoring table (default table is a placeholder until the organizer saves their own).
- **Groups**: several rooms per stage, with names. Group names follow the page language.
- **Stages**: a tournament has one or more stages. Final standing = total points and kills of all stages summed. The admin stage page shows 3 steps: enter results, points are added automatically, choose who advances.
- **Advance**: Top N overall, Top N per group, or a total N decided when advancing. The qualifier list is shown before you confirm. The last stage has no qualify settings.
- **SD teams (search and destroy)**: teams of 5 players plus 2 subs, single elimination or double elimination (with grand final), best-of per round.
- **1v1 duels**: solo knockout reusing the team bracket code (`stages.participant_mode = 'solo'`), single or double elimination.
- **Sniper variant**: 1v1 with snipers only (CrossFire specific, switch off with `modes.sniperVariant`).
- **BO1 / BO3**: the semi-final and the final can each be best of 1 or best of 3 (`stages.semi_best_of`, `stages.final_best_of`).
- **Check-in**: opens automatically 40 minutes before the start time (organizer can override). Only checked-in players are placed in rooms.
- **Rooms**: the organizer can show a room code and room link (`tournaments.room_code`, `room_link`) to players in that room. Drag and drop moves players between rooms until results exist.
- **Standings and leaderboards**: live standings per tournament, final results reveal, global player leaderboard (test tournaments are excluded), shareable result card image.
- **Draw visibility**: FFA draws are private to the organizer and the players in the room (RLS). Knockout brackets are public.
- **Roles**: player, moderator, super_admin, owner. Owner can grant admin, admins can grant moderators. Per-tournament admins also exist.
- **Also built**: registration approval, bans, prizes and prize claims, rules editor (Arabic and English), issues and support, notifications bell, audit log, test tournaments.

## Database (Supabase)
- Tables, RLS policies and RPCs are all in `supabase/migrations/` (numbered; run in order). Highlights: 0001 games and profiles, 0004 tournaments and stages, 0007 groups, matches and results, 0008 RLS and RPCs, 0010 stages, advance and drag and drop, 0014 SD teams, 0041 double elimination, 0047 1v1 duels, 0048 best-of, 0061 room code and link, 0062 public duel brackets.
- Every table has RLS on. A unit test (`tests/unit/security-migrations.test.ts`) checks the migrations for security rules.
- Auth: email and password, plus Google and Discord login if you enable them in Supabase. Set the Site URL and redirect URLs to the copy's domain. Before launch turn "Confirm email" on with real SMTP.
- Use a separate Supabase project per copy.

## Discord results bot (optional, included)
The bot reads result screenshots posted in linked Discord channels, stores them as pending on the site, and an organizer approves with a button or a check-mark reaction (or from `/admin/<slug>/bot`). Nothing is auto-approved. It can also post notices (check-in open, check-in expired) and announce new tournaments in one channel.
- Parts: the bot program in `bot/` (discord.js, runs anywhere Node runs), the site routes `src/app/api/bot/*`, helpers `src/lib/bot/*`, the admin page `/admin/<slug>/bot`, and migrations 0019, 0021, 0024 and 0060.
- Run steps:
  1. Create a Discord application and bot. Turn on Message Content Intent.
  2. On the site (Vercel env): `BOT_SHARED_SECRET` (24+ characters), `BOT_OWNER_DISCORD_ID` (your Discord user id, can approve), `SUPABASE_SERVICE_ROLE_KEY`, and the vision settings `VISION_PROVIDER`, `VISION_MODEL` plus `GEMINI_API_KEY` or `OPENAI_API_KEY`. Optional `NOTIFY_SLUGS`.
  3. In `bot/`: `cp .env.example .env`, fill `DISCORD_BOT_TOKEN`, `DISCORD_APP_ID`, `RAGE_API_URL` (or `SITE_API_URL`, the site address) and the same `BOT_SHARED_SECRET`. Then `npm install`, `npm run build`, `npm start` (or deploy the `Dockerfile` on Railway, Fly or Render). Local dev: `npm run dev`.
  4. Invite the bot with View Channels, Send Messages, Embed Links, Add Reactions, Read Message History.
  5. In a channel run `/<command> link tournament:<slug>` (`/rage` by default). `/<command> help` explains the rest.
- Identity of the bot: `BRAND_NAME` (footer and texts, default "RAGE Tournaments") and `BOT_COMMAND` (slash command name, default `rage`) in the bot's env. Site-side notice texts use the brand file.
- Each copy needs its own Discord application, token and secret. Never put the token or the service role key in git.

## Deploy (Vercel)
1. Import the repo as a new Vercel project.
2. Set the environment variables from the table above.
3. Every push to a branch gives a preview URL. Production is a separate decision and is not done here.
4. Add the domain in Vercel and in Supabase Auth redirect URLs.

## Tests
`npm test` runs Vitest: engine tests (rooms, groups, knockout, tie-breakers) and migration security checks. Test with fake data only and delete it afterwards.

## Folder map
```
src/brand/           brand files (identity)        src/app/[locale]/   pages and admin console
src/components/      UI pieces                     src/lib/engine/     tournament logic helpers
src/lib/i18n/        Arabic and English texts      src/lib/supabase/   Supabase clients
bot/                 Discord results bot           src/lib/bot/        bot logic used by the site routes
supabase/migrations/ database                      supabase/scripts/   one-off SQL helpers
public/brand/        images                        docs/               product and design docs
tests/unit/          Vitest tests
```
